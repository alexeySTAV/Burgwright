# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway spike code (M2 plan-units G0). Extends the idea of ../frontage-first/measure-osm.py (OSM /map bbox, same
# STREET/ALLEY sets, metre frame at the centre). Pure python, no deps.
# usage: python3 -I metrics.py <refdir with <Name>.osm> <controldir with graph-*.json> > out/G0/metrics.json
import sys, math, json, glob, os, statistics as st
import xml.etree.ElementTree as ET
D_BURGAGE = 35.0     # fixed burgage depth used for the backland threshold (1.5 x D = 52 m); no plot depth is mapped in OSM
STREET = {'primary','secondary','tertiary','unclassified','residential','living_street','pedestrian','road','trunk'}
ALLEY = STREET | {'service','footway','path','steps'}
REFS = {'Alnwick': (55.4130, -1.7066), 'Salisbury': (51.0693, -1.7945), 'York': (53.9577, -1.0801), 'Ludlow': (52.3677, -2.7200)}
dist = math.dist
def area(p): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])))/2

# ---------------------------------------------------------------- loading
def load_osm(path, lat0, lon0):
    root = ET.parse(path).getroot()
    kx = 111320*math.cos(math.radians(lat0)); ky = 110540
    nodes = {n.get('id'): ((float(n.get('lon'))-lon0)*kx, (float(n.get('lat'))-lat0)*ky) for n in root.iter('node')}
    streets, plots = [], []
    for w in root.iter('way'):
        t = {x.get('k'): x.get('v') for x in w.findall('tag')}
        pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
        if len(pts) < 2: continue
        hw = t.get('highway')
        if hw in ALLEY and t.get('area') != 'yes' and t.get('footway') not in ('sidewalk', 'crossing') and t.get('service') != 'driveway' and t.get('tunnel') != 'yes':
            streets.append({'cls': hw, 'main': hw in STREET, 'pl': pts})
        elif 'building' in t and len(pts) >= 4 and pts[0] == pts[-1] and area(pts) >= 15:
            plots.append(pts)
    return {'streets': streets, 'plots': plots}
def load_json(path):
    j = json.load(open(path)); c = j['centre']
    sh = lambda p: [(v[0]-c[0], v[1]-c[1]) for v in p]
    return {'streets': [{'cls': s['cls'], 'main': s['cls'] != 'lane', 'pl': sh(s['pl'])} for s in j['streets']], 'plots': [sh(p) for p in j['plots']]}

# ---------------------------------------------------------------- geometry
def clip_seg(a, b, r):
    dx, dy = b[0]-a[0], b[1]-a[1]; A = dx*dx+dy*dy
    if A == 0: return None
    B = 2*(a[0]*dx+a[1]*dy); C = a[0]**2+a[1]**2-r*r; disc = B*B-4*A*C
    if disc <= 0: return None
    s = math.sqrt(disc); t0 = max(0.0, (-B-s)/(2*A)); t1 = min(1.0, (-B+s)/(2*A))
    if t1 <= t0: return None
    return ((a[0]+dx*t0, a[1]+dy*t0), (a[0]+dx*t1, a[1]+dy*t1))
def seg_isect(p, p2, q, q2):
    d1 = (p2[0]-p[0], p2[1]-p[1]); d2 = (q2[0]-q[0], q2[1]-q[1]); den = d1[0]*d2[1]-d1[1]*d2[0]
    if abs(den) < 1e-9: return None
    t = ((q[0]-p[0])*d2[1]-(q[1]-p[1])*d2[0])/den; u = ((q[0]-p[0])*d1[1]-(q[1]-p[1])*d1[0])/den
    if 1e-6 < t < 1-1e-6 and 1e-6 < u < 1-1e-6: return t, u
    return None
def project(pt, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]; L2 = dx*dx+dy*dy
    t = 0 if L2 == 0 else max(0, min(1, ((pt[0]-a[0])*dx+(pt[1]-a[1])*dy)/L2))
    q = (a[0]+dx*t, a[1]+dy*t); return t, q, dist(pt, q)
class Grid:
    def __init__(s, cell): s.c = cell; s.d = {}
    def key(s, x, y): return (int(math.floor(x/s.c)), int(math.floor(y/s.c)))
    def add_box(s, x0, y0, x1, y1, v):
        a, b = s.key(x0, y0), s.key(x1, y1)
        for i in range(a[0], b[0]+1):
            for j in range(a[1], b[1]+1): s.d.setdefault((i, j), []).append(v)
    def near(s, x, y, r):
        a, b = s.key(x-r, y-r), s.key(x+r, y+r); seen = set()
        for i in range(a[0], b[0]+1):
            for j in range(a[1], b[1]+1):
                for v in s.d.get((i, j), ()):
                    if v not in seen: seen.add(v); yield v

def build_graph(polys, R):
    """polys: list of polylines. Clip to disc R, snap way endpoints (<1.5 m) onto other ways (T joins), node all crossings.
    Returns segs [(a,b)] with exact node coords and adjacency over rounded node keys."""
    pls = []
    for pl in polys:
        cur = []
        for a, b in zip(pl, pl[1:]):
            c = clip_seg(a, b, R)
            if c is None:
                if len(cur) > 1: pls.append(cur)
                cur = []; continue
            if cur and dist(cur[-1], c[0]) < 1e-6: cur.append(c[1])
            else:
                if len(cur) > 1: pls.append(cur)
                cur = [c[0], c[1]]
        if len(cur) > 1: pls.append(cur)
    g = Grid(40)
    for i, pl in enumerate(pls):
        for k in range(len(pl)-1):
            a, b = pl[k], pl[k+1]; g.add_box(min(a[0], b[0])-2, min(a[1], b[1])-2, max(a[0], b[0])+2, max(a[1], b[1])+2, (i, k))
    # snap way endpoints
    for i, pl in enumerate(pls):
        for e in (0, -1):
            v = pl[e]; best = None
            for (j, k) in g.near(v[0], v[1], 2):
                if j == i and (k == 0 and e == 0 or k == len(pl)-2 and e == -1): continue
                a, b = pls[j][k], pls[j][k+1]; t, q, d = project(v, a, b)
                if d < 1.5 and (best is None or d < best[0]) and not (dist(v, a) < 0.3 or dist(v, b) < 0.3):
                    best = (d, j, k, q)
            if best: pl[e] = best[3]; snaps.setdefault((best[1], best[2]), []).append(best[3]) if False else None
    # recompute segments after snapping; then split at crossings and at snapped points that lie on a segment interior
    segs = []
    for pl in pls:
        for a, b in zip(pl, pl[1:]):
            if dist(a, b) > 1e-6: segs.append((a, b))
    g = Grid(40)
    for i, (a, b) in enumerate(segs): g.add_box(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), i)
    cuts = [[] for _ in segs]
    ends = set()
    for a, b in segs: ends.add((round(a[0]*2), round(a[1]*2))); ends.add((round(b[0]*2), round(b[1]*2)))
    for i, (a, b) in enumerate(segs):
        for j in g.near(*a, 0) if False else g.near((a[0]+b[0])/2, (a[1]+b[1])/2, max(abs(b[0]-a[0]), abs(b[1]-a[1]))/2+1):
            if j <= i: continue
            c, d = segs[j]; x = seg_isect(a, b, c, d)
            if x:
                pt = (a[0]+(b[0]-a[0])*x[0], a[1]+(b[1]-a[1])*x[0]); cuts[i].append((x[0], pt)); cuts[j].append((x[1], pt))
        for pt in ends:  # endpoints lying on the interior of this segment (snapped T joins)
            pass
    # endpoint-on-interior splits via grid
    pts_all = {}
    for a, b in segs:
        for v in (a, b): pts_all[(round(v[0]*2), round(v[1]*2))] = v
    pg = Grid(40)
    for k, v in pts_all.items(): pg.add_box(v[0], v[1], v[0], v[1], k)
    for i, (a, b) in enumerate(segs):
        for k in pg.near((a[0]+b[0])/2, (a[1]+b[1])/2, max(abs(b[0]-a[0]), abs(b[1]-a[1]))/2+1):
            v = pts_all[k]; t, q, d = project(v, a, b)
            if d < 0.6 and 1e-3 < t < 1-1e-3 and dist(v, a) > 0.6 and dist(v, b) > 0.6: cuts[i].append((t, v))
    out = []
    for i, (a, b) in enumerate(segs):
        ps = [(0.0, a)] + sorted(cuts[i], key=lambda x: x[0]) + [(1.0, b)]
        for (t0, p0), (t1, p1) in zip(ps, ps[1:]):
            if dist(p0, p1) > 0.3: out.append((p0, p1))
    key = lambda v: (round(v[0]*2), round(v[1]*2))
    pos = {}; adj = {}
    for a, b in out:
        ka, kb = key(a), key(b)
        if ka == kb: continue
        pos.setdefault(ka, a); pos.setdefault(kb, b)
        adj.setdefault(ka, set()).add(kb); adj.setdefault(kb, set()).add(ka)
    return out, pos, adj

def faces(pos, adj):
    nb = {}
    for u, vs in adj.items():
        nb[u] = sorted(vs, key=lambda v: math.atan2(pos[v][1]-pos[u][1], pos[v][0]-pos[u][0]))
    seen = set(); res = []
    for u in nb:
        for v in nb[u]:
            if (u, v) in seen: continue
            ring = []; a, b = u, v
            while (a, b) not in seen:
                seen.add((a, b)); ring.append(a)
                l = nb[b]; i = l.index(a); c = l[(i-1) % len(l)]   # next edge: first clockwise from the reverse edge
                a, b = b, c
            res.append([pos[k] for k in ring])
    return res
def signed(p): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1]))/2
def diameter(p):
    q = p if len(p) <= 120 else p[::len(p)//120+1]
    return max(dist(a, b) for a in q for b in q)
def pip(x, y, p):
    c = False; j = len(p)-1
    for i in range(len(p)):
        if (p[i][1] > y) != (p[j][1] > y) and x < (p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]: c = not c
        j = i
    return c
def bearing(a, b): return math.degrees(math.atan2(b[0]-a[0], b[1]-a[1])) % 180

# ---------------------------------------------------------------- metrics
def metrics(streets, plots, r, sel):
    polys = [s['pl'] for s in streets if sel(s)]
    Rg = r+150
    segs_g, pos, adj = build_graph(polys, Rg)
    segs = [s for s in (clip_seg(a, b, r) for a, b in segs_g) if s]
    L = sum(dist(a, b) for a, b in segs); ha = math.pi*r*r/1e4
    m = {'street_m_ha': L/ha}
    # bearings
    bl = [(bearing(a, b), dist(a, b)) for a, b in segs if dist(a, b) > 0.5]
    tot = sum(l for _, l in bl)
    best = (0, 0)
    for th in range(180):
        sh = sum(l for b, l in bl if min((b-th) % 180, (th-b) % 180) <= 10)/tot
        if sh > best[0]: best = (sh, th)
    m['share_dom10'] = best[0]; m['dom_bearing'] = best[1]
    hist = [0.0]*36
    for b, l in bl:
        for o in (b, b+180): hist[int(((o+5) % 360)//10)] += l
    p = [h/(2*tot) for h in hist]; m['entropy'] = -sum(x*math.log(x) for x in p if x > 0)
    # longest parallel run along scan lines
    sg = Grid(40)
    for i, (a, b) in enumerate(segs): sg.add_box(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), i)
    maxrun = (0, 0)
    for al in range(0, 180, 10):
        d = (math.sin(math.radians(al)), math.cos(math.radians(al))); n = (d[1], -d[0])
        for o in range(-int(r)+10, int(r)-9, 20):
            h = math.sqrt(max(0, r*r-o*o)); p0 = (n[0]*o-d[0]*h, n[1]*o-d[1]*h); p1 = (n[0]*o+d[0]*h, n[1]*o+d[1]*h)
            hits = []
            cand = set()
            for k in range(0, int(2*h)//30+2):
                t = min(1, k*30/(2*h) if h else 0); cand.update(sg.near(p0[0]+(p1[0]-p0[0])*t, p0[1]+(p1[1]-p0[1])*t, 30))
            for i in cand:
                a, b = segs[i]; x = seg_isect(p0, p1, a, b)
                if x is None: continue
                bb = bearing(a, b); ang = min((bb-al) % 180, (al-bb) % 180)
                if ang < 45: continue
                hits.append((x[0]*2*h, bb))
            hits.sort(); ded = []
            for t, bb in hits:
                if ded and t-ded[-1][0] < 3 and min((bb-ded[-1][1]) % 180, (ded[-1][1]-bb) % 180) < 30: continue
                ded.append((t, bb))
            run = []
            for t, bb in ded:
                if run and min((bb-run[0][1]) % 180, (run[0][1]-bb) % 180) <= 10 and t-run[-1][0] <= 100: run.append((t, bb))
                else:
                    run = [(t, bb)]
                if len(run) >= 2 and run[-1][0]-run[0][0] > maxrun[0]: maxrun = (run[-1][0]-run[0][0], len(run))
    m['parallel_run_m'] = maxrun[0]; m['parallel_run_n'] = maxrun[1]
    # junctions
    def out_dir(u, v):
        prev, cur, d = u, v, 0
        while dist(pos[u], pos[cur]) < 12 and len(adj[cur]) == 2:
            nx = [w for w in adj[cur] if w != prev][0]; prev, cur = cur, nx
            if cur == u: break
        return math.degrees(math.atan2(pos[cur][0]-pos[u][0], pos[cur][1]-pos[u][1])) % 360
    gaps, nj, nT, nTperp = [], 0, 0, 0
    for u, vs in adj.items():
        if len(vs) < 3 or math.hypot(*pos[u]) > r: continue
        b = sorted(out_dir(u, v) for v in vs); g = [(b[(i+1) % len(b)]-b[i]) % 360 for i in range(len(b))]
        nj += 1; gaps += [x for x in g if x < 170]
        if len(vs) == 3:
            nT += 1
            if max(g) >= 165 and all(75 <= x <= 105 for x in g if x < 165) and sum(1 for x in g if x < 165) == 2: nTperp += 1
    m['junctions'] = nj; m['junc_gap_std'] = st.pstdev(gaps) if len(gaps) > 3 else None
    m['T_perp_share'] = nTperp/nT if nT else None; m['T_share'] = nT/nj if nj else None
    # faces
    fs = []
    for f in faces(pos, adj):
        A = signed(f)
        if A <= 40 or A > 40000: continue
        cx = sum(v[0] for v in f)/len(f); cy = sum(v[1] for v in f)/len(f)
        if math.hypot(cx, cy) > r: continue
        fs.append((A, f))
    phis = [4*A/(math.pi*diameter(f)**2) for A, f in fs]
    m['cells'] = len(fs)
    if len(phis) >= 4:
        q = st.quantiles(phis, n=4); m['phi_med'] = st.median(phis); m['phi_iqr'] = q[2]-q[0]
    m['cell_area_med'] = st.median([A for A, _ in fs]) if fs else None
    # backland: block area (faces, centroid in r) farther than 1.5*D from any street
    sg2 = Grid(55)
    for i, (a, b) in enumerate(segs_g): sg2.add_box(min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1]), i)
    thr = 1.5*D_BURGAGE; tot_s = far = 0; fars = {20: 0, 30: 0, 40: 0}
    for A, f in fs:
        xs = [v[0] for v in f]; ys = [v[1] for v in f]
        x = min(xs)+2.5
        while x < max(xs):
            y = min(ys)+2.5
            while y < max(ys):
                if pip(x, y, f):
                    tot_s += 1
                    dm = min((project((x, y), *segs_g[i])[2] for i in sg2.near(x, y, thr)), default=1e9)
                    if dm > thr: far += 1
                    for q in fars:
                        if dm > q: fars[q] += 1
                y += 5
            x += 5
    m['backland'] = far/tot_s if tot_s else None
    m.update({f'backland{q}': (v/tot_s if tot_s else None) for q, v in fars.items()}); m['junc_per_ha'] = nj/ha; m['cells_per_ha'] = len(fs)/ha
    m['block_cover'] = tot_s*25/(math.pi*r*r)
    # street length with no frontage (no plot/building vertex or centroid within 20 m, sampled every 5 m)
    pg = Grid(20)
    for p in plots:
        pts = p + [(sum(v[0] for v in p)/len(p), sum(v[1] for v in p)/len(p))]
        for v in pts: pg.add_box(v[0], v[1], v[0], v[1], v)
    nof = 0.0
    for a, b in segs:
        n = max(1, int(dist(a, b)/5))
        for k in range(n):
            t = (k+.5)/n; x, y = a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t
            if not any(math.hypot(v[0]-x, v[1]-y) <= 20 for v in pg.near(x, y, 20)): nof += dist(a, b)/n
    m['no_frontage_m'] = nof; m['no_frontage_share'] = nof/L if L else None
    return m


# ---------------------------------------------------------------- G1c-split: three extra gates
def obb_aspect(f):
    """long/short side of the minimum-area bounding rectangle (edge-aligned, over the convex hull)."""
    pts = sorted(set(f))
    if len(pts) < 3: return None
    def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
    lo = []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    h = lo[:-1]+up[:-1]; best = None
    for a, b in zip(h, h[1:]+h[:1]):
        d = dist(a, b)
        if d < 1e-6: continue
        ux, uy = (b[0]-a[0])/d, (b[1]-a[1])/d
        xs = [(p[0]-a[0])*ux+(p[1]-a[1])*uy for p in h]; ys = [-(p[0]-a[0])*uy+(p[1]-a[1])*ux for p in h]
        w, hh = max(xs)-min(xs), max(ys)-min(ys)
        if best is None or w*hh < best[0]: best = (w*hh, max(w, hh), max(1e-6, min(w, hh)))
    return best[1]/best[2] if best else None
def hyper_streets(pos, adj, theta=18.0, look=12.0):
    """Courtat hypergraph: chain edges through nodes when the deflection (over >= look m each side) <= theta. Returns list of edge-sets."""
    def dirv(u, v):
        prev, cur = u, v
        while dist(pos[u], pos[cur]) < look and len(adj[cur]) == 2:
            nx = [w for w in adj[cur] if w != prev][0]; prev, cur = cur, nx
            if cur == u: break
        return (pos[cur][0]-pos[u][0], pos[cur][1]-pos[u][1])
    ekey = lambda a, b: (a, b) if a < b else (b, a)
    par = {}
    def find(x):
        while par.setdefault(x, x) != x: par[x] = par[par[x]]; x = par[x]
        return x
    for u, vs in adj.items():
        vs = list(vs); cands = []
        for i in range(len(vs)):
            for j in range(i+1, len(vs)):
                a, b = dirv(u, vs[i]), dirv(u, vs[j]); la, lb = math.hypot(*a), math.hypot(*b)
                if la < 1e-6 or lb < 1e-6: continue
                c = max(-1, min(1, (a[0]*b[0]+a[1]*b[1])/(la*lb))); defl = 180-math.degrees(math.acos(c))
                if defl <= theta: cands.append((defl, i, j))
        used = set()
        for defl, i, j in sorted(cands):
            if i in used or j in used: continue
            used.add(i); used.add(j); par[find(ekey(u, vs[i]))] = find(ekey(u, vs[j]))
    groups = {}
    for u, vs in adj.items():
        for v in vs: groups.setdefault(find(ekey(u, v)), set()).add(ekey(u, v))
    return list(groups.values())
def extra_metrics(streets, r_blk=300, r_st=200, r_x=100):
    polys = [s['pl'] for s in streets]; out = {}
    _, pos, adj = build_graph(polys, r_blk+150)
    asp = []
    for A, f in ((signed(f), f) for f in faces(pos, adj)):
        if A <= 40 or A > 40000: continue
        cx = sum(v[0] for v in f)/len(f); cy = sum(v[1] for v in f)/len(f)
        if math.hypot(cx, cy) > r_blk: continue
        a = obb_aspect(f)
        if a: asp.append(a)
    out['obb_n'] = len(asp)
    if len(asp) >= 4: out['obb_med'] = st.median(asp); out['obb_p75'] = st.quantiles(asp, n=4)[2]
    _, pos, adj = build_graph(polys, r_st+150)
    hs = hyper_streets(pos, adj); lens = []; crossing = 0; Ltot = 0
    for es in hs:
        L = 0; inside = False; x100 = False
        for a, b in es:
            mid = ((pos[a][0]+pos[b][0])/2, (pos[a][1]+pos[b][1])/2); l = dist(pos[a], pos[b])
            if math.hypot(*mid) <= r_st: inside = True; Ltot += l
            L += l
            if project((0, 0), pos[a], pos[b])[2] <= r_x: x100 = True
        if inside: lens.append(L)
        if x100: crossing += 1
    lens.sort(reverse=True)
    out['thr_top10_med'] = st.median(lens[:10]) if lens else 0
    out['thr_share150'] = sum(l for l in lens if l >= 150)/sum(lens) if lens else 0
    out['thr_n'] = len(lens); out['x100'] = crossing
    return out

if __name__ == '__main__':
    refdir, ctrldir = sys.argv[1], sys.argv[2]
    towns = {}
    for n, (la, lo) in REFS.items(): towns[n] = ('ref', load_osm(f'{refdir}/{n}.osm', la, lo))
    for f in sorted(glob.glob(f'{ctrldir}/graph-*.json')):
        n = os.path.basename(f)[6:-5]; n = n if n.startswith('cp7') else 'F3c-'+n; towns[n] = ('ctrl', load_json(f))
    res = {}
    for n, (kind, tw) in towns.items():
        for r in (200, 300):
            for sname, sel in (('A', lambda s: True), ('S', lambda s: s['main'])):
                res[f'{n}|{r}|{sname}'] = dict(kind=kind, **{k: (round(v, 3) if isinstance(v, float) else v) for k, v in metrics(tw['streets'], tw['plots'], r, sel).items()})
        print(n, file=sys.stderr)
    json.dump(res, sys.stdout, indent=0)
