# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1a): approach-road shape on the cached OSM. usage: python3 -I refroutes.py ../../../scratch/osm-ref > out/W1a/refroutes.json
import sys, math, json, statistics as st
import xml.etree.ElementTree as ET
sys.path.insert(0, '../plan-units'); sys.path.insert(0, '.')
import metrics as M, shape as S
R = 300.0
def towns(refdir):
    for n, (la, lo) in M.REFS.items():
        root = ET.parse(f'{refdir}/{n}.osm').getroot()
        kx = 111320*math.cos(math.radians(la)); ky = 110540
        nodes = {x.get('id'): ((float(x.get('lon'))-lo)*kx, (float(x.get('lat'))-la)*ky) for x in root.iter('node')}
        ways = []
        for w in root.iter('way'):
            t = {x.get('k'): x.get('v') for x in w.findall('tag')}
            if t.get('highway') in M.STREET and t.get('area') != 'yes' and t.get('tunnel') != 'yes':
                ids = [r.get('ref') for r in w.findall('nd') if r.get('ref') in nodes]
                if len(ids) > 1: ways.append(ids)
        yield n, nodes, ways
def routes(nodes, ways):
    adj = {}
    for ids in ways:
        for a, b in zip(ids, ids[1:]):
            if a != b: adj.setdefault(a, set()).add(b); adj.setdefault(b, set()).add(a)
    P = lambda u: nodes[u]; rad = lambda u: math.hypot(*nodes[u])
    # exits: nodes with r>=R that neighbour a node with r<R (the first node beyond the circle)
    exits = sorted({v for u in adj if rad(u) < R for v in adj[u] if rad(v) >= R}, key=lambda v: math.atan2(nodes[v][1], nodes[v][0]))
    out = []; used = []
    for e in exits:
        # walk inward choosing the straightest continuation (smallest heading change) at each node
        path = [e]; prev = None; cur = e; ok = True
        inner = [u for u in adj[e] if rad(u) < R]
        if not inner: continue
        nxt = min(inner, key=lambda u: rad(u))
        path.append(nxt); seen = {e, nxt}
        while rad(path[-1]) > 40:
            a, b = path[-2], path[-1]; h = S.hd(P(a), P(b))
            c = [u for u in adj[b] if u not in seen and rad(u) < R+1 and rad(u) < rad(b) + 6]
            if not c: break
            # prefer straight; but never take a turn >100 deg (side lane)
            u = min(c, key=lambda u: S.adiff(h, S.hd(P(b), P(u))))
            if S.adiff(h, S.hd(P(b), P(u))) > 100: break
            path.append(u); seen.add(u)
        if rad(path[-1]) > 90 or S.plen([P(u) for u in path]) < 200: continue
        # drop if it shares >= half its nodes with an earlier kept route (dual carriageways, branching)
        s = set(path)
        if any(len(s & u)/len(s) >= 0.4 for u in used): continue
        used.append(s); out.append([P(u) for u in reversed(path)])
    return out
res = {}
for n, nodes, ways in towns(sys.argv[1]):
    rs = routes(nodes, ways); per = []
    for pl in rs:
        # clip at R
        c = [pl[0]]
        for a, b in zip(pl, pl[1:]):
            if math.hypot(*b) <= R: c.append(b)
            else:
                d = b[0]-a[0], b[1]-a[1]; A = d[0]**2+d[1]**2; B = 2*(a[0]*d[0]+a[1]*d[1]); C = a[0]**2+a[1]**2-R*R
                t = (-B+math.sqrt(max(0, B*B-4*A*C)))/(2*A); c.append((a[0]+d[0]*t, a[1]+d[1]*t)); break
        m = S.measure(c); q = next((v for v in c if math.hypot(*v) >= 100), c[-1]); m['bearing'] = math.degrees(math.atan2(q[1]-c[0][1], q[0]-c[0][0])); m['pl'] = [[round(x, 1), round(y, 1)] for x, y in c]; per.append(m)
    b = sorted(m['bearing'] for m in per)
    gaps = [(b[(i+1) % len(b)]-b[i]) % 360 for i in range(len(b))] if len(b) > 1 else [360]
    res[n] = {'n': len(per), 'min_gap': min(gaps), 'routes': per}
json.dump(res, open('out/W1a/refroutes.json', 'w'))
keys = ['sin_run', 'sin_100_max', 'sharp50', 'doubleback']
print('| town | roads | min angle | max sin_run | max sin_100 | max sharp50 | doubleback total | nearloop routes |'); print('|---|---|---|---|---|---|---|---|')
allr = []
for n, r in res.items():
    rs = r['routes']; allr += rs
    print(f"| {n} | {r['n']} | {r['min_gap']:.0f} | " + ' | '.join(f"{max(x[k] for x in rs):.2f}" if k.startswith('sin') else f"{max(x[k] for x in rs):.0f}" for k in keys[:3]) + f" | {sum(x['doubleback'] for x in rs)} | {sum(1 for x in rs if x['nearloop_pts'])} |")
print(f"| pooled max | median {st.median(r['n'] for r in res.values())} | min {min(r['min_gap'] for r in res.values()):.0f} | " + ' | '.join(f"{max(x[k] for x in allr):.2f}" for k in keys[:3]) + f" | {max(x['doubleback'] for x in allr)} | {sum(1 for x in allr if x['nearloop_pts'])} |")
