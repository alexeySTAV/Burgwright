# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway spike code (M2 plan-units G-AP0): lattice metrics. usage: python3 -I lattice.py <refdir> > out/G0/lattice.json
import sys, math, json, glob, os, statistics as st
sys.path.insert(0, '.')
import metrics as M
dist = math.dist
def bear(a, b): return math.degrees(math.atan2(b[0]-a[0], b[1]-a[1])) % 180
def adiff(a, b): d = abs(a-b) % 180; return min(d, 180-d)
def corners(f, turn=30):
    n = len(f); c = []
    for i in range(n):
        a, b, d = f[i-1], f[i], f[(i+1) % n]
        if dist(a, b) < 1e-6 or dist(b, d) < 1e-6: continue
        h1 = math.atan2(b[0]-a[0], b[1]-a[1]); h2 = math.atan2(d[0]-b[0], d[1]-b[1])
        t = abs((math.degrees(h2-h1)+180) % 360-180)
        if t >= turn: c.append((i, t))
    return c
def near_rect(f):
    cs = corners(f)
    if len(cs) != 4: return False
    if any(abs(t-90) > 15 for _, t in cs): return False
    P = [f[i] for i, _ in cs]
    b = [bear(P[k], P[(k+1) % 4]) for k in range(4)]
    return adiff(b[0], b[2]) <= 15 and adiff(b[1], b[3]) <= 15
def lattice(streets, r_blk=300, r_st=200, par_d=120):
    out = {}
    _, pos, adj = M.build_graph([s['pl'] for s in streets], r_blk+150)
    A = []; nr = 0
    for f in M.faces(pos, adj):
        a = M.signed(f)
        if a <= 40 or a > 40000: continue
        cx = sum(v[0] for v in f)/len(f); cy = sum(v[1] for v in f)/len(f)
        if math.hypot(cx, cy) > r_blk: continue
        A.append(a); nr += near_rect(f)
    out['blk_n'] = len(A)
    out['blk_cv'] = st.pstdev(A)/st.mean(A) if len(A) > 3 else None
    out['rect_share'] = nr/len(A) if A else None
    _, pos, adj = M.build_graph([s['pl'] for s in streets], r_st+150)
    hs = M.hyper_streets(pos, adj)
    sin = []; segs = []  # segs: (a,b,streetid)
    for k, es in enumerate(hs):
        L = 0; ins = False; nodes = set()
        for a, b in es:
            mid = ((pos[a][0]+pos[b][0])/2, (pos[a][1]+pos[b][1])/2)
            if math.hypot(*mid) <= r_st:
                ins = True; segs.append((pos[a], pos[b], k))
            L += dist(pos[a], pos[b]); nodes.add(a); nodes.add(b)
        if ins and L >= 100:
            P = [pos[n] for n in nodes]
            ch = max(dist(p, q) for p in P for q in P)
            if ch > 1: sin.append((L, L/ch))
    out['sinuosity'] = sum(l*s for l, s in sin)/sum(l for l, _ in sin) if sin else None  # length-weighted
    out['sin_med'] = st.median(s for _, s in sin) if sin else None
    # parallel-pair share: street length with a different street within 10 deg, lateral 15..par_d, overlapping along axis
    tot = 0; par = 0
    for (a, b, k) in segs:
        l = dist(a, b)
        if l < 1: continue
        tot += l; ba = bear(a, b)
        m = ((a[0]+b[0])/2, (a[1]+b[1])/2); ux, uy = (b[0]-a[0])/l, (b[1]-a[1])/l
        hit = False
        for (c, d, k2) in segs:
            if k2 == k: continue
            if adiff(ba, bear(c, d)) > 10: continue
            mc = ((c[0]+d[0])/2, (c[1]+d[1])/2)
            lat = abs(-(mc[0]-m[0])*uy+(mc[1]-m[1])*ux); al = abs((mc[0]-m[0])*ux+(mc[1]-m[1])*uy)
            if 15 <= lat <= par_d and al <= (l+dist(c, d))/2+10: hit = True; break
        par += l if hit else 0
    out['par_share'] = par/tot if tot else None
    return out
if __name__ == '__main__':
    refdir = sys.argv[1]; res = {}
    for n, (la, lo) in M.REFS.items():
        res[n] = lattice(M.load_osm(f'{refdir}/{n}.osm', la, lo)['streets'])
    for tag, d in (('F3c', 'out/G0'), ('G1c-split', 'out/G1c-split'), ('G1b-d', 'out/G1b-d'), ('cp7', 'out/G0')):
        pat = 'graph-cp7-town-s*.json' if tag == 'cp7' else 'graph-town-s*.json'
        for f in sorted(glob.glob(f'{d}/{pat}')):
            res[f'{tag}-{os.path.basename(f)[:-5].split("-")[-1]}'] = lattice(M.load_json(f)['streets'])
    json.dump(res, sys.stdout, indent=0)
