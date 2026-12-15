# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W2c): mesh table W1b vs W2c, shape gate (item 7) on W2c graphs. usage: python3 -I w2c_gates.py  (run from this dir)
import sys, json, math, statistics as st
sys.path.insert(0, '../plan-units'); sys.path.insert(0, '.')
import metrics as M
src = open('shape_gate.py').read().split("res = {'refs'")[0]; ns = {}; exec(compile(src, 'shape_gate', 'exec'), ns)
CASES = ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']
def ang(p, q, r):
    ux, uy, wx, wy = p[0]-q[0], p[1]-q[1], r[0]-q[0], r[1]-q[1]; return math.degrees(math.atan2(wx*uy-wy*ux, ux*wx+uy*wy))
def meshstats(m):
    v = m['v']; cells = m['cells']; land = [c for c, l in zip(cells, m['cellLab']) if l == 'land']; good = inv = 0
    for c in land:
        n = len(c); lo, hi = (30, 120) if n == 3 else (35, 145); bad = oob = False
        for q in range(n):
            a = ang(v[c[q-1]], v[c[q]], v[c[(q+1) % n]])
            if abs(a) >= 165: continue
            if a <= 0: bad = True
            elif a < lo or a > hi: oob = True
        if bad: inv += 1
        elif not oob: good += 1
    # valence histogram (edges at vertex), edge lines through 4-valent (or straight deg-2) vertices
    adj = {}
    for e in m['edges']: adj.setdefault(e['a'], []).append(e['b']); adj.setdefault(e['b'], []).append(e['a'])
    hist = {}
    for u, ns in adj.items(): hist[len(ns)] = hist.get(len(ns), 0) + 1
    par = {}
    def f(x):
        while par.setdefault(x, x) != x: par[x] = par[par[x]]; x = par[x]
        return x
    for u, ns in adj.items():
        if len(ns) not in (2, 4): continue
        ds = [(math.atan2(v[w][1]-v[u][1], v[w][0]-v[u][0]), w) for w in ns]
        pairs = []
        for i in range(len(ds)):
            for j in range(i+1, len(ds)):
                d = abs((ds[i][0]-ds[j][0]+math.pi) % (2*math.pi) - math.pi); dev = math.degrees(math.pi-d)
                pairs.append((dev, i, j))
        used = set()
        for dev, i, j in sorted(pairs):
            if dev > 30 or i in used or j in used: continue
            used |= {i, j}; par[f(frozenset((u, ds[i][1])))] = f(frozenset((u, ds[j][1])))
    L = {}
    for e in m['edges']:
        k = f(frozenset((e['a'], e['b']))); L[k] = L.get(k, 0) + math.dist(v[e['a']], v[e['b']])
    ls = sorted(L.values()); tot = sum(ls)
    return dict(n=len(land), band=100*good/len(land), inv=inv, hist=hist, nl=len(ls), med=ls[len(ls)//2], p90=ls[int(.9*len(ls))], long100=100*sum(x for x in ls if x >= 100)/tot, mx=ls[-1])
print('## mesh table'); print('| case | mesh | build ms | cells | band% | inverted | route dev max m (p95) | valence 2/3/4/5/6 | edge lines n / median / p90 / max m | length share in lines >=100 m |'); print('|---|---|---|---|---|---|---|---|---|---|')
for c in CASES:
    for tag, d in (('W1b', 'out/W1b'), ('W2c', 'out/W2c')):
        m = json.load(open(f'{d}/mesh-{c}.json')); s = meshstats(m); h = s['hist']
        dev = f"{m['devMaxM']} ({m.get('devP95M', '-')})"
        print(f"| {c} | {tag} | {m['buildMs']} | {s['n']} | {s['band']:.1f} | {s['inv']} | {dev} | {'/'.join(str(h.get(k, 0)) for k in (2, 3, 4, 5, 6))} | {s['nl']} / {s['med']:.0f} / {s['p90']:.0f} / {s['mx']:.0f} | {s['long100']:.0f}% |")
print('\n## shape gate (item 7 on W2c graphs; gated: thr_p90 [237,360], sin_max [1.215,1.313]; others report-only)')
print('| case | through p90 m | through med m | sin100 max | sin100 p90 | sharp50 p90 | near-right T | gate p90 | gate sinmax | n_win |'); print('|---|---|---|---|---|---|---|---|---|---|')
res = {}
for c in CASES:
    r = ns['measure'](M.load_json(f'out/W2c/graph-{c}.json')['streets']); res[c] = r
    smx = r['sin100_max']; ok1 = 237 <= r['through_p90_30'] <= 360; ok2 = smx is not None and 1.215 <= smx <= 1.313
    print(f"| {c} | {r['through_p90_30']:.0f} | {r['through_med_30']:.0f} | {smx if smx is None else round(smx,3)} | {r['sin100_p90'] if r['sin100_p90'] is None else round(r['sin100_p90'],3)} | {r['sharp50_p90'] if r['sharp50_p90'] is None else round(r['sharp50_p90'],1)} | {r['nrT'] if r['nrT'] is None else round(r['nrT'],2)} | {'ok' if ok1 else 'NO'} | {'ok' if ok2 else 'NO'} | {r['n_win']} |")
json.dump(res, open('out/W2c/shape_gate.json', 'w'), indent=1)
