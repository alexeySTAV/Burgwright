# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W2c0): street-shape gate (kill-test item 7). usage: python3 -I shape_gate.py > out/W2c0/shape_gate.json  (run from this dir)
import sys, json, math, glob, statistics as st
sys.path.insert(0, '../plan-units'); sys.path.insert(0, '.')
import metrics as M, shape as S
R = 300.0; REF = '../../../scratch/osm-ref'
def pct(a, p):
    a = sorted(a); return a[min(len(a)-1, int(p*len(a)))] if a else None
def hd(a, b): return math.atan2(b[1]-a[1], b[0]-a[0])
def graph(streets):
    _, pos, adj = M.build_graph([s['pl'] for s in streets if s['main']], R)
    return pos, adj
def chains(pos, adj, thr):
    """pair edges at every node by straightness (greedy, smallest deviation first, <= thr); return list of ordered node chains."""
    partner = {}
    for u, ns in adj.items():
        ns = sorted(ns); c = []
        for i in range(len(ns)):
            for j in range(i+1, len(ns)):
                dev = 180 - S.adiff(hd(pos[u], pos[ns[i]]), hd(pos[u], pos[ns[j]]))
                if dev <= thr: c.append((dev, i, j))
        used = set()
        for dev, i, j in sorted(c):
            if i in used or j in used: continue
            used |= {i, j}; partner[(u, ns[i])] = ns[j]; partner[(u, ns[j])] = ns[i]
    seen = set(); out = []
    def walk(a, b):  # directed edge a->b, follow
        ch = [a, b]
        while True:
            seen.add(frozenset((ch[-2], ch[-1])))
            nx = partner.get((ch[-1], ch[-2]))
            if nx is None or frozenset((ch[-1], nx)) in seen: break
            ch.append(nx)
        return ch
    es = [(u, v) for u in sorted(adj) for v in sorted(adj[u]) if u < v]
    for u, v in es:   # chain starts: edges whose one end has no partner
        if frozenset((u, v)) in seen: continue
        if (u, v) not in partner and (v, u) in partner or True:
            # extend backwards to the start first
            a, b = u, v; guard = 0
            while True:
                p = partner.get((a, b))
                if p is None or p == v or guard > 100000: break
                a, b = p, a; guard += 1
                if frozenset((a, b)) in seen: break
            out.append(walk(a, b))
    return out
def clen(ch, pos): return sum(math.dist(pos[a], pos[b]) for a, b in zip(ch, ch[1:]))
def windows(ch, pos):
    pl = [pos[n] for n in ch]; L = S.plen(pl)
    if L < 100: return [], []
    p = S.resample(pl, 5.0); cum = [0.0]
    for a, b in zip(p, p[1:]): cum.append(cum[-1]+math.dist(a, b))
    sin = []; sh = []; s = 0.0
    while s + 100 <= cum[-1] + 1e-9:
        sin.append(100/max(1e-9, math.dist(S.at(p, cum, s), S.at(p, cum, s+100)))); s += 10
    s = 0.0
    while s + 50 <= cum[-1] + 1e-9:
        sh.append(S.adiff(hd(S.at(p, cum, s), S.at(p, cum, s+25)), hd(S.at(p, cum, s+25), S.at(p, cum, s+50)))); s += 5
    return sin, sh
def near_right_T(pos, adj):
    n3 = nr = 0
    for u, ns in adj.items():
        if len(ns) != 3 or math.hypot(*pos[u]) > R-10: continue
        n3 += 1; ns = sorted(ns); h = [hd(pos[u], pos[v]) for v in ns]; best = None
        for i, j in ((0, 1), (0, 2), (1, 2)):
            dev = 180 - S.adiff(h[i], h[j])
            if best is None or dev < best[0]: best = (dev, i, j)
        dev, i, j = best; k = 3-i-j
        if dev <= 30:
            ax = math.atan2(math.sin(h[i])-math.sin(h[j]), math.cos(h[i])-math.cos(h[j]))  # axis through the pair (direction i minus j)
            a = S.adiff(h[k], ax); a = min(a, 180-a)
            if 70 <= a <= 110: nr += 1
    return nr/n3 if n3 else None, n3
def measure(streets):
    pos, adj = graph(streets); r = {}
    for thr in (20, 30, 40):
        ls = [clen(c, pos) for c in chains(pos, adj, thr)]
        r[f'through_med_{thr}'] = st.median(ls); r[f'through_p90_{thr}'] = pct(ls, .9); r[f'through_n_{thr}'] = len(ls)
    sin = []; sh = []
    for c in chains(pos, adj, 30):
        a, b = windows(c, pos); sin += a; sh += b
    r['sin100_p90'] = pct(sin, .9); r['sin100_max'] = max(sin) if sin else None
    r['sharp50_p90'] = pct(sh, .9); r['n_win'] = len(sin)
    r['nrT'], r['n_deg3'] = near_right_T(pos, adj)
    return r
res = {'refs': {}, 'w2a': {}, 'gap1': {}}
for n, (la, lo) in M.REFS.items(): res['refs'][n] = measure(M.load_osm(f'{REF}/{n}.osm', la, lo)['streets'])
for c in ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']:
    res['w2a'][c] = measure(M.load_json(f'out/W2a/graph-{c}.json')['streets'])
    res['gap1'][c] = measure(M.load_json(f'../plan-units/out/G-AP1/graph-{c}.json')['streets'])
KEYS = ['through_med_30', 'through_p90_30', 'sin100_p90', 'sin100_max', 'sharp50_p90', 'nrT']
bands = {}
for k in KEYS:
    v = [r[k] for r in res['refs'].values()]; rg = max(v)-min(v); bands[k] = (min(v)-.1*rg, max(v)+.1*rg)
res['bands'] = bands; res['verdict'] = {}
for k, (lo, hi) in bands.items():
    ok = lambda r: lo <= r[k] <= hi
    w = [c for c in res['w2a'] if c.startswith('town') and not ok(res['w2a'][c])]
    g = [c for c in res['gap1'] if c.startswith('town') and not ok(res['gap1'][c])]
    res['verdict'][k] = dict(w2a_rejected=len(w), valid=len(w) >= 4, gap1_rejected=len(g), river_w2a_rejected=not ok(res['w2a']['river-town-s0']))
json.dump(res, sys.stdout, indent=1)
