#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/skeletons K0). Street-graph morphometrics: 15 usable C1 towns vs 5 S1 product graphs.
# Window: 600 m square centred on the market. Data (c) OpenStreetMap contributors (ODbL); only statistics are committed.
import json, math, os, sys, csv
import numpy as np
from collections import defaultdict
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes/M2/oracle'))
import osm_to_graph as O
H = 300.0; AREA_HA = (2 * H) ** 2 / 1e4
REAL = ['Ludlow', 'Salisbury', 'York', 'Shrewsbury', 'Stamford', 'Totnes', 'Beverley', 'Richmond', 'Telc', 'CeskyKrumlov', 'Tabor', 'Prachatice', 'KutnaHora', 'Freistadt', 'SteinamRhein']
OURS = ['S1-town', 'S1-walled-town', 'S1-river-town', 'S1-W2c', 'S1-F3c']
CLS = {'primary': 'major', 'secondary': 'major', 'tertiary': 'major', 'residential': 'resid', 'unclassified': 'resid', 'living_street': 'resid', 'service': 'service', 'pedestrian': 'ped', 'footway': 'foot', 'path': 'foot', 'track': 'foot', 'steps': 'foot', 'cycleway': 'foot'}
VEH = ('major', 'resid', 'service')

def clip(a, b):  # Liang-Barsky to the window
    t0, t1 = 0.0, 1.0; dx, dy = b[0] - a[0], b[1] - a[1]
    for p, q in ((-dx, a[0] + H), (dx, H - a[0]), (-dy, a[1] + H), (dy, H - a[1])):
        if p == 0:
            if q < 0: return None
        else:
            r = q / p
            if p < 0: t0 = max(t0, r)
            else: t1 = min(t1, r)
    if t0 >= t1: return None
    return (a[0] + dx * t0, a[1] + dy * t0), (a[0] + dx * t1, a[1] + dy * t1)

def edges_of(streets, centre):
    E = {}  # (u,v) sorted -> class ; coordinates snapped to 0.2 m
    snap = lambda p: (round(p[0] / 0.2) * 0.2, round(p[1] / 0.2) * 0.2)
    for s in streets:
        c = CLS.get(s['osm'])
        if c is None: continue
        pl = [(p[0] - centre[0], p[1] - centre[1]) for p in s['pl']]
        for a, b in zip(pl, pl[1:]):
            r = clip(a, b)
            if not r: continue
            u, v = snap(r[0]), snap(r[1])
            if u == v: continue
            k = (u, v) if u < v else (v, u)
            if k not in E or c in VEH and E[k] not in VEH: E[k] = c
    return E

def faces(E):
    adj = defaultdict(list)
    for u, v in E: adj[u].append(v); adj[v].append(u)
    for u in adj: adj[u].sort(key=lambda w: math.atan2(w[1] - u[1], w[0] - u[0]))
    seen = set(); out = []
    for u in adj:
        for v in adj[u]:
            if (u, v) in seen: continue
            ring = []; a, b = u, v; ok = True
            while (a, b) not in seen:
                seen.add((a, b)); ring.append(a)
                nb = adj[b]; i = nb.index(a); c = nb[(i - 1) % len(nb)]  # next edge clockwise from reverse = left face
                a, b = b, c
            if len(ring) < 3: continue
            ar = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring, ring[1:] + ring[:1])) / 2
            edge = any(abs(abs(p[0]) - H) < .5 or abs(abs(p[1]) - H) < .5 for p in ring)
            if ar > 1 and not edge: out.append(ar)
    return out

def measure(E):
    r = {}
    L = defaultdict(float)
    for (u, v), c in E.items(): L[c] += math.dist(u, v)
    tot = sum(L.values())
    for c in ('major', 'resid', 'service', 'ped', 'foot'): r['len_' + c] = L[c] / AREA_HA / 1000 * 1000  # m per ha
    r['len_total'] = tot / AREA_HA; r['len_veh'] = sum(L[c] for c in VEH) / AREA_HA
    r['foot_share'] = (L['foot'] + L['ped']) / tot if tot else 0
    for name, sub in (('all', E), ('veh', {k: c for k, c in E.items() if c in VEH})):
        f = np.array(faces(sub))
        r[f'faces_{name}_n'] = len(f)
        for q in (10, 50, 90): r[f'face_{name}_p{q}'] = float(np.percentile(f, q)) if len(f) else float('nan')
        r[f'face_{name}_cv'] = float(f.std() / f.mean()) if len(f) else float('nan')
    # topology on the all-class graph
    adj = defaultdict(list)
    for (u, v) in E: adj[u].append(v); adj[v].append(u)
    deg = {u: len(w) for u, w in adj.items()}
    inner = {u for u in adj if abs(abs(u[0]) - H) > .5 and abs(abs(u[1]) - H) > .5}
    nj = [u for u in inner]
    n = len(nj)
    for d in (1, 2, 3, 4): r[f'deg{d}_share'] = sum(1 for u in nj if deg[u] == d) / n
    r['deg5p_share'] = sum(1 for u in nj if deg[u] >= 5) / n
    r['deadends_per_km'] = sum(1 for u in nj if deg[u] == 1) / (tot / 1000)
    r['junctions_per_km'] = sum(1 for u in nj if deg[u] >= 3) / (tot / 1000)
    # junction angles: consecutive edge bearings at degree>=3 nodes, bearing from the edge's first point >=8 m away along the straight chord
    angs = []
    for u in nj:
        if deg[u] < 3: continue
        b = sorted(math.degrees(math.atan2(w[1] - u[1], w[0] - u[0])) for w in adj[u])
        angs += [(b[(i + 1) % len(b)] - b[i]) % 360 for i in range(len(b))]
    angs = np.array(angs)
    r['junc_angle_sd'] = float(angs.std()); r['junc_angle_near90_share'] = float(np.mean(abs(angs - 90) < 15))
    r['junc_angle_p10'] = float(np.percentile(angs, 10)); r['junc_angle_p90'] = float(np.percentile(angs, 90))
    # strokes: pair edges at each node by min deflection (<30 deg) ; union-find on edges
    ed = list(E); idx = {e: i for i, e in enumerate(ed)}; par = list(range(len(ed)))
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    key = lambda a, b: (a, b) if a < b else (b, a)
    for u, ws in adj.items():
        if len(ws) < 2: continue
        brg = {w: math.atan2(w[1] - u[1], w[0] - u[0]) for w in ws}
        cand = sorted(((abs((brg[a] - brg[b] + math.pi) % (2 * math.pi) - math.pi), a, b) for i, a in enumerate(ws) for b in ws[i + 1:]), key=lambda t: -t[0])
        used = set()
        for dev, a, b in cand:  # dev = angle between the two edges; straight = pi
            if a in used or b in used or math.pi - dev > math.radians(30): continue
            used |= {a, b}; par[f(idx[key(u, a)])] = f(idx[key(u, b)])
    run = defaultdict(float)
    for e, i in idx.items(): run[f(i)] += math.dist(*e)
    rl = np.array(list(run.values()))
    r['stroke_mean_m'] = float(rl.mean()); r['stroke_len_weighted_m'] = float((rl ** 2).sum() / rl.sum())
    # mean segment (junction-to-junction link) length
    return r

def main():
    rows = []
    for t in REAL:
        T = O.load_town(t); E = edges_of(T['streets'], T['market']); r = measure(E); rows.append(dict(name=t, kind='real', **r))
    for t in OURS:
        T = json.load(open(os.path.join(ROOT, 'scratch/oracle-in', t + '.json'))); E = edges_of(T['streets'], (0, 0)); r = measure(E); rows.append(dict(name=t, kind='ours', **r))
    keys = [k for k in rows[0] if k not in ('name', 'kind')]
    out = os.path.join(HERE, 'out/K0'); os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'table.csv'), 'w', newline='') as fh:
        w = csv.writer(fh); w.writerow(['name', 'kind'] + keys)
        for r in rows: w.writerow([r['name'], r['kind']] + [f'{r[k]:.3f}' for k in keys])
    R = [r for r in rows if r['kind'] == 'real']; S = [r for r in rows if r['kind'] == 'ours']
    md = ['# K0 morphometrics (600 m window centred on market; lengths m/ha; faces m2, closed faces not touching the window edge)', '']
    md += ['## Summary: real range (min / median / max of 15 towns) vs ours (min / median / max of 5 graphs), plus ours-median position', '',
           '| measure | real min | real p50 | real max | ours min | ours p50 | ours max | ours p50 in real range? | ours p50 / real p50 |', '|---|---|---|---|---|---|---|---|---|']
    dist = {}
    for k in keys:
        a = np.array([r[k] for r in R], float); b = np.array([r[k] for r in S], float)
        a, b = a[~np.isnan(a)], b[~np.isnan(b)]
        if not len(b): continue
        inr = a.min() <= np.median(b) <= a.max()
        sd = a.std() or 1
        dist[k] = (np.median(b) - np.median(a)) / sd if not inr else 0
        md.append(f'| {k} | {a.min():.2f} | {np.median(a):.2f} | {a.max():.2f} | {b.min():.2f} | {np.median(b):.2f} | {b.max():.2f} | {"yes" if inr else "NO"} | {np.median(b) / np.median(a) if np.median(a) else float("nan"):.2f} |')
    md += ['', '## Per graph', '', '| name | ' + ' | '.join(keys) + ' |', '|' + '---|' * (len(keys) + 1)]
    for r in rows: md.append(f'| {r["name"]} | ' + ' | '.join(f'{r[k]:.2f}' for k in keys) + ' |')
    open(os.path.join(out, 'table.md'), 'w').write('\n'.join(md) + '\n')
    # strip plots
    PL = ['len_total', 'len_veh', 'foot_share', 'face_veh_p50', 'face_veh_cv', 'face_all_p50', 'junc_angle_sd', 'junc_angle_near90_share', 'deg1_share', 'deg3_share', 'deg4_share', 'deadends_per_km', 'junctions_per_km', 'stroke_mean_m', 'stroke_len_weighted_m']
    cols, cw, rh = 3, 330, 110; rws = math.ceil(len(PL) / cols)
    im = Image.new('RGB', (cols * cw, rws * rh), 'white'); d = ImageDraw.Draw(im)
    for i, k in enumerate(PL):
        x0, y0 = (i % cols) * cw + 15, (i // cols) * rh
        vals = [r[k] for r in rows if not math.isnan(r[k])]; lo, hi = min(vals), max(vals); sp = (hi - lo) or 1
        X = lambda v: x0 + 10 + (v - lo) / sp * (cw - 50)
        d.text((x0, y0 + 5), k, fill='black'); d.line([X(lo), y0 + 60, X(hi), y0 + 60], fill='#bbb')
        d.text((x0 + 10, y0 + 90), f'{lo:.2f}', fill='#666'); d.text((x0 + cw - 90, y0 + 90), f'{hi:.2f}', fill='#666')
        for j, r in enumerate(rows):
            v = r[k]
            if math.isnan(v): continue
            y = y0 + 40 + (j * 7) % 40
            if r['kind'] == 'real': d.ellipse([X(v) - 3, y - 3, X(v) + 3, y + 3], fill='#3070c0')
            else: d.rectangle([X(v) - 4, y - 4, X(v) + 4, y + 4], fill='#d03030')
    d.text((5, rws * rh - 12), 'blue circle = real (15), red square = ours S1 (5)', fill='black')
    im.save(os.path.join(out, 'plots.png'))
    far = sorted(dist.items(), key=lambda t: -abs(t[1]))[:6]
    print('furthest (z of ours median beyond real range):', [(k, round(v, 2)) for k, v in far])

if __name__ == '__main__': main()
