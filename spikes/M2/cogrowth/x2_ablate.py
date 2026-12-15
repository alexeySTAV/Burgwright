#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/cogrowth X2). Perceptual ablation ladder on 3 real source-town windows, B1 buildings on every panel.
# Usage: x2_ablate.py [sheet seed]   -> out/X2/{sheet.png,key.json,numbers.md}.  OSM geometry (c) OpenStreetMap contributors (ODbL), spike use only.
import json, math, os, random, subprocess, sys, re
from collections import defaultdict
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes/M2/oracle')); sys.path.insert(0, os.path.join(ROOT, 'spikes/M2/skeletons'))
import lineup as L, k0_measure as K, osm_to_graph as O
from osm_to_graph import OUT as INDIR
OUTD = os.path.join(HERE, 'out/X2'); os.makedirs(OUTD, exist_ok=True)
WINS = ['Ludlow', 'Shrewsbury', 'Stamford']          # source towns; window = 900 m input, 600 m panel, centred on the town's market point
STEPS = 'abcdef'; RIMDIR = {'Ludlow': 0, 'Shrewsbury': 120, 'Stamford': 240}
pt = lambda p: (p[0], p[1])

def segs(streets):
    S = {}
    for s in streets:
        for a, b in zip(s['pl'], s['pl'][1:]):
            a, b = pt(a), pt(b)
            if a == b: continue
            k = (a, b) if a < b else (b, a)
            S.setdefault(k, (s['osm'], s['cls']))
    return S

def chains(S):
    adj = defaultdict(list)
    for (a, b), c in S.items(): adj[a].append((b, c)); adj[b].append((a, c))
    deg = {n: len(v) for n, v in adj.items()}
    seen = set(); out = []
    brk = lambda n, c_in, c_out: deg[n] != 2 or c_in != c_out
    for n in sorted(adj):
        if deg[n] == 2: continue
        for m, c in sorted(adj[n]):
            k = (n, m) if n < m else (m, n)
            if k in seen: continue
            ch = [n, m]; seen.add(k); prev, cur = n, m
            while not brk(cur, c, [x for x in adj[cur] if x[0] != prev][0][1] if deg[cur] == 2 else c):
                nx = [x for x in adj[cur] if x[0] != prev][0]
                kk = (cur, nx[0]) if cur < nx[0] else (nx[0], cur)
                if kk in seen: break
                seen.add(kk); ch.append(nx[0]); prev, cur = cur, nx[0]
            out.append({'nodes': ch, 'osm': c[0], 'cls': c[1]})
    for (a, b), c in sorted(S.items()):   # pure loops
        if (a, b) not in seen: seen.add((a, b)); out.append({'nodes': [a, b], 'osm': c[0], 'cls': c[1]})
    return out, deg

clen = lambda ch: sum(math.dist(a, b) for a, b in zip(ch['nodes'], ch['nodes'][1:]))
def drop_chords(streets, lim=120):
    ch, deg = chains(segs(streets)); ch.sort(key=lambda c: (clen(c), c['nodes'][0]))
    alive = list(ch); n = 0
    def conn(u, v, skip):
        adj = defaultdict(list)
        for c in alive:
            if c is skip: continue
            adj[c['nodes'][0]].append(c['nodes'][-1]); adj[c['nodes'][-1]].append(c['nodes'][0])
        st, vis = [u], {u}
        while st:
            x = st.pop()
            if x == v: return True
            for y in adj[x]:
                if y not in vis: vis.add(y); st.append(y)
        return False
    for c in ch:
        u, v = c['nodes'][0], c['nodes'][-1]
        if c['cls'] == 'main' or clen(c) >= lim or u == v or deg[u] < 3 or deg[v] < 3: continue
        if conn(u, v, c): alive.remove(c); deg[u] -= 1; deg[v] -= 1; n += 1
    return [{'osm': c['osm'], 'cls': c['cls'], 'pl': [list(p) for p in c['nodes']]} for c in alive], n

def straighten(streets):
    ch, _ = chains(segs(streets)); o = []
    for c in ch:
        u, v = c['nodes'][0], c['nodes'][-1]
        o.append({'osm': c['osm'], 'cls': c['cls'], 'pl': [list(u), list(v)] if u != v else [list(p) for p in c['nodes']]})
    return o

def outside_rect(pl, hx, hy, cx, cy):
    runs, cur = [], []
    inn = lambda p: abs(p[0] - cx) < hx and abs(p[1] - cy) < hy
    for a, b in zip(pl, pl[1:]):
        t0, t1 = 0.0, 1.0; dx, dy = b[0] - a[0], b[1] - a[1]; ok = True
        for p, q in ((-dx, a[0] - (cx - hx)), (dx, (cx + hx) - a[0]), (-dy, a[1] - (cy - hy)), (dy, (cy + hy) - a[1])):
            if p == 0:
                if q <= 0: ok = False
            else:
                r = q / p
                if p < 0: t0 = max(t0, r)
                else: t1 = min(t1, r)
        P = lambda t: [round(a[0] + dx * t, 2), round(a[1] + dy * t, 2)]
        if not ok or t0 >= t1: parts = [(0, 1)]
        else: parts = [x for x in ((0, t0), (t1, 1)) if x[1] - x[0] > 1e-6]
        if not cur and parts and parts[0][0] == 0 or not ok or t0 >= t1:
            pass
        for k, (s, e) in enumerate(parts):
            if s == 0 and cur: cur.append(P(e))
            else:
                if cur: runs.append(cur)
                cur = [P(s), P(e)]
            if e < 1 or (k < len(parts) - 1): runs.append(cur); cur = []
    if cur: runs.append(cur)
    return [r for r in runs if len(r) > 1 and not all(inn(p) for p in r)]

def ring_market(W):
    m = W['market']; hx, hy = 50, 36; W = json.loads(json.dumps(W))
    st = []
    for s in W['streets']:
        for r in outside_rect(s['pl'], hx, hy, m[0], m[1]): st.append({'osm': s['osm'], 'cls': s['cls'], 'pl': r})
    ring = [[m[0] - hx, m[1] - hy], [m[0] + hx, m[1] - hy], [m[0] + hx, m[1] + hy], [m[0] - hx, m[1] + hy], [m[0] - hx, m[1] - hy]]
    st.append({'osm': 'residential', 'cls': 'street', 'pl': ring}); W['streets'] = st
    W['reserved'] = [r for r in W['reserved'] if not (r['kind'] == 'market' and 'poly' in r and math.dist(L.cen(r['poly']), m) < 120)]
    W['reserved'].append({'kind': 'green', 'poly': [[m[0] - hx + 7, m[1] - hy + 7], [m[0] + hx - 7, m[1] - hy + 7], [m[0] + hx - 7, m[1] + hy - 7], [m[0] - hx + 7, m[1] + hy - 7]], 'holes': []})
    W['landmarks'] = [l for l in W['landmarks'] if not (abs(L.cen(l['p'])[0] - m[0]) < hx + 10 and abs(L.cen(l['p'])[1] - m[1]) < hy + 10)]
    return W

def rim(W, ang):
    m = W['market']; d = (math.cos(math.radians(ang)), math.sin(math.radians(ang))); n = (-d[1], d[0])
    edge = lambda p: 150 + 30 * math.sin(((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]) / 70)
    out = lambda p: (p[0] - m[0]) * d[0] + (p[1] - m[1]) * d[1] > edge(p)
    st = []
    for s in W['streets']:
        if s['cls'] == 'main': st.append(s); continue
        pts = []
        for a, b in zip(s['pl'], s['pl'][1:]):
            k = max(1, int(math.dist(a, b) / 4))
            pts += [[a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k] for i in range(k)]
        pts.append(s['pl'][-1]); run = []
        for p in pts:
            if out(p):
                if len(run) > 1: st.append({'osm': s['osm'], 'cls': s['cls'], 'pl': run})
                run = []
            else: run.append([round(p[0], 2), round(p[1], 2)])
        if len(run) > 1: st.append({'osm': s['osm'], 'cls': s['cls'], 'pl': run})
    W = dict(W); W['streets'] = st; return W

def ladder(wid):
    T = O.load_town(wid); mk = T['market']; W = O.window_input(T, mk[0], mk[1]); D = {'a': W}; info = {}
    W = dict(W); W['streets'] = [s for s in W['streets'] if s['cls'] != 'path']; D['b'] = W
    W = dict(W); W['streets'], info['chords_dropped'] = drop_chords(W['streets']); D['c'] = W
    W = dict(W); W['streets'] = straighten(W['streets']); D['d'] = W
    W = ring_market(W); D['e'] = W
    W = rim(W, RIMDIR[wid]); D['f'] = W
    return D, info

nm = lambda v: (lambda x: sum(x) / len(x) if x else float('nan'))([a for a in v if a == a])
def main():
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 11
    panels = []; ids = []
    for wid in WINS:
        D, info = ladder(wid)
        for s in STEPS:
            pid = f'X2-{wid}-{s}'; W = dict(D[s]); W['buildings'] = []
            json.dump(W, open(f'{INDIR}/{pid}.json', 'w')); ids.append(pid); panels.append((pid, wid, s, W))
    subprocess.run(['node', 'spikes/M2/oracle/b1.ts'] + ids, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    order = list(range(len(panels))); random.Random(seed).shuffle(order)
    L.SC = 0.6; L.P = int(L.CROP * L.SC); P, GAP = L.P, 8; cols = 6
    svg, key = [], {}
    for slot, i in enumerate(order):
        pid, wid, s, W = panels[i]; lab = 'ABCDEFGHIJKLMNOPQR'[slot]
        b = json.load(open(f'{ROOT}/scratch/B1-in/{pid}.out.json'))['buildings']
        svg.append(L.panel_svg(W, b, GAP + (slot % cols) * (P + GAP), GAP + (slot // cols) * (P + GAP), lab))
        key[lab] = {'panel': pid, 'window': wid, 'step': s, 'n_houses': len(b)}
    L.png(''.join(svg), f'{OUTD}/sheet.png', cols * P + (cols + 1) * GAP, 3 * P + 4 * GAP + L.FOOT)
    # K0 measures per panel (600 m window centred on the panel centre; real K0 table is market-centred)
    rows = {}
    for pid, wid, s, W in panels:
        E = K.edges_of(W['streets'], (0, 0))
        try: rows[(wid, s)] = K.measure(E)
        except Exception as e: rows[(wid, s)] = {'err': str(e)}
    tab = open(f'{ROOT}/spikes/M2/skeletons/out/K0/table.md').read()
    ref = {}
    for ln in tab.split('## Per graph')[0].splitlines():
        c = [x.strip() for x in ln.split('|')]
        if len(c) > 8 and c[1] and not c[1].startswith(('measure', '-')):
            try: ref[c[1]] = (float(c[3]), float(c[6]))
            except ValueError: pass
    M = ['len_total', 'foot_share', 'faces_all_n', 'face_all_p50', 'face_all_cv', 'junctions_per_km', 'deg3_share', 'stroke_mean_m', 'junc_angle_near90_share']
    o = ['# X2 K0 measures per step (600 m window centred on the panel; reference = K0 real p50 / ours p50)', '',
         'frac = (value - real p50) / (ours p50 - real p50): 0 = real median, 1 = our median. Per-window raw values first, then mean frac over the 3 windows.', '']
    o += ['| measure | real p50 | ours p50 | ' + ' | '.join(f'{w.split("-")[0]} {s}' for w in WINS for s in STEPS) + ' |', '|---|---|---|' + '---|' * 18]
    for m in M:
        o.append(f'| {m} | {ref[m][0]:.2f} | {ref[m][1]:.2f} | ' + ' | '.join(f'{rows[(w, s)].get(m, float("nan")):.2f}' for w in WINS for s in STEPS) + ' |')
    o += ['', '## Mean frac toward ours (mean over the windows where the measure is defined; nan = no closed face in any window)', '', '| measure | ' + ' | '.join(STEPS) + ' |', '|---|' + '---|' * 6]
    for m in M:
        r, u = ref[m]; f = lambda w, s: (rows[(w, s)].get(m, float('nan')) - r) / (u - r) if u != r else float('nan')
        o.append(f'| {m} | ' + ' | '.join(f'{nm([f(w, s) for w in WINS]):+.2f}' for s in STEPS) + ' |')
    o += ['', 'steps: a real; b no footway/path/steps; c + block-closing chords <120 m dropped; d + edges straightened to chords between junctions; e + market ring road round a lawn; f + town rim in view', '']
    open(f'{OUTD}/numbers.md', 'w').write('\n'.join(o))
    json.dump({'seed': seed, 'panels': key}, open(f'{OUTD}/key.json', 'w'), indent=1, sort_keys=True)
    print('ok')
if __name__ == '__main__': main()
