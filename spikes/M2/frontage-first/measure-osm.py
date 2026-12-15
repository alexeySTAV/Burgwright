import sys, math, statistics as st
import xml.etree.ElementTree as ET
name, lat0, lon0 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
root = ET.parse(f"{sys.argv[4]}/{name}.osm").getroot()
kx = 111320*math.cos(math.radians(lat0)); ky = 110540
nodes = {n.get('id'): ((float(n.get('lon'))-lon0)*kx, (float(n.get('lat'))-lat0)*ky) for n in root.iter('node')}
ways = []
for w in root.iter('way'):
    tags = {t.get('k'): t.get('v') for t in w.findall('tag')}
    pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
    ways.append((tags, pts))
STREET = {'primary','secondary','tertiary','unclassified','residential','living_street','pedestrian','road','trunk'}
ALLEY = STREET | {'service','footway','path','steps'}
def inside(p, r): return p[0]**2+p[1]**2 <= r*r
def clipped_len(pts, r):
    L = 0.0
    for a, b in zip(pts, pts[1:]):
        d = math.dist(a, b); n = max(1, int(d))
        for i in range(n):
            t = (i+.5)/n
            if inside((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t), r): L += d/n
    return L
def area(pts):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(pts, pts[1:]+pts[:1])))/2
def obb(pts):
    best = None
    for k in range(0, 90, 2):
        c, s = math.cos(math.radians(k)), math.sin(math.radians(k))
        xs = [p[0]*c+p[1]*s for p in pts]; ys = [-p[0]*s+p[1]*c for p in pts]
        w, h = max(xs)-min(xs), max(ys)-min(ys)
        if best is None or w*h < best[0]: best = (w*h, min(w, h), max(w, h))
    return best[1], best[2]
out = {}
for r in (200, 300):
    A = math.pi*r*r/1e4
    street = sum(clipped_len(p, r) for t, p in ways if t.get('highway') in STREET and t.get('area') != 'yes')
    alley = sum(clipped_len(p, r) for t, p in ways if t.get('highway') in ALLEY and t.get('area') != 'yes' and t.get('footway') not in ('sidewalk','crossing') and t.get('service') != 'driveway')
    bs = []
    for t, p in ways:
        if 'building' in t and len(p) >= 4 and p[0] == p[-1]:
            cx = sum(q[0] for q in p)/len(p); cy = sum(q[1] for q in p)/len(p)
            if inside((cx, cy), r): bs.append((area(p),)+obb(p))
    cover = sum(b[0] for b in bs)/(A*1e4)
    shorts = [b[1] for b in bs if b[0] >= 40]
    out[r] = dict(ha=round(A,1), street_m_ha=round(street/A,1), alley_m_ha=round(alley/A,1), bldgs=len(bs), bldg_per_ha=round(len(bs)/A,1), cover=round(cover,2), median_short_side_m=round(st.median(shorts),1) if shorts else None, q1q3=[round(x,1) for x in st.quantiles(shorts, n=4)[::2]] if len(shorts) > 4 else None)
sq = []
for t, p in ways:
    if (t.get('place') == 'square' or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes')) and len(p) >= 4:
        sq.append((t.get('name', '?'), round(area(p))))
print(name, out, 'squares', sorted(sq, key=lambda x: -x[1])[:6])
# F3c: compactness. r90 of the N buildings (>= 40 m2, centroid) nearest the market centre, N = the spike's lot target (593 at P 4000);
# ratio to R0 = 242 m (sizePlan builtDiameterM / 2 at P 4000, the same R0 f3b.ts uses).
N, R0 = 593, 242.0
bd = sorted(math.hypot(sum(q[0] for q in p)/len(p), sum(q[1] for q in p)/len(p)) for t, p in ways if 'building' in t and len(p) >= 4 and p[0] == p[-1] and area(p) >= 40)
if len(bd) >= N:
    r90 = bd[int(N*0.9)]
    print('R90', name, 'bldgs>=40m2 in bbox', len(bd), 'r90(nearest %d)' % N, round(r90), 'ratio', round(r90/R0, 2))
else:
    print('R90', name, 'only', len(bd), 'buildings')
