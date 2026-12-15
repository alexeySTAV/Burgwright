#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle C1). Scores 20 OSM town extracts for building quality on the historic core, splits the usable
# ones into a held-out lineup pool and fragment sources. OSM geometry stays in scratch/osm-ref; only catalogue.json (scores, ids) is written.
# Data (c) OpenStreetMap contributors (ODbL), spike use only. Usage: catalogue.py
import json, math, os, random
import numpy as np
from scipy import ndimage
import osm_to_graph as O

HERE = O.HERE
# town -> (country, region). Order fixed; the 6 on disk first.
TOWNS = {'Alnwick': ('GB', 'english'), 'Ludlow': ('GB', 'english'), 'Salisbury': ('GB', 'english'), 'York': ('GB', 'english'),
         'Shrewsbury': ('GB', 'english'), 'Stamford': ('GB', 'english'), 'Ledbury': ('GB', 'english'), 'Thame': ('GB', 'english'),
         'Bridgnorth': ('GB', 'english'), 'Hexham': ('GB', 'english'), 'Totnes': ('GB', 'english'), 'Lavenham': ('GB', 'english'),
         'Beverley': ('GB', 'english'), 'Richmond': ('GB', 'english'), 'Rothenburg': ('DE', 'continental'), 'Dinkelsbuehl': ('DE', 'continental'),
         'Noerdlingen': ('DE', 'continental'), 'Telc': ('CZ', 'continental'), 'CeskyKrumlov': ('CZ', 'continental'), 'Monpazier': ('FR', 'continental'),
         'Tabor': ('CZ', 'continental'), 'Prachatice': ('CZ', 'continental'), 'KutnaHora': ('CZ', 'continental'), 'Freistadt': ('AT', 'continental'),
         'SteinamRhein': ('CH', 'continental'), 'Murten': ('CH', 'continental')}
REF = ['Ludlow', 'Salisbury', 'York']        # usable iff no score is worse than the worst of these on that measure
EXEMPLARS = ['Alnwick', 'Ludlow']            # B1 was fitted on these: never in the lineup pool
SEED = 37
HALF = 300                                   # core = 600 x 600 m square on the market point
ORDER = ['primary', 'secondary', 'tertiary', 'pedestrian', 'residential', 'service']


def rect_like(r):
    p = [tuple(v) for v in r]; n = len(p)
    keep = []
    for i in range(n):  # drop near-collinear vertices
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        v1 = (b[0] - a[0], b[1] - a[1]); v2 = (c[0] - b[0], c[1] - b[1])
        l = math.hypot(*v1) * math.hypot(*v2)
        if l == 0: continue
        if abs(math.degrees(math.acos(max(-1, min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / l))))) > 8: keep.append(b)
    if len(keep) != 4: return False
    for i in range(4):
        a, b, c = keep[i - 1], keep[i], keep[(i + 1) % 4]
        v1 = (a[0] - b[0], a[1] - b[1]); v2 = (c[0] - b[0], c[1] - b[1])
        ang = math.degrees(math.acos(max(-1, min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (math.hypot(*v1) * math.hypot(*v2))))))
        if abs(ang - 90) > 12: return False
    return True


def score(T):
    mx, my = T['market']; x0, y0, x1, y1 = mx - HALF, my - HALF, mx + HALF, my + HALF
    inc = lambda p: x0 <= p[0] <= x1 and y0 <= p[1] <= y1
    blds = [b for b in T['buildings'] if inc(O.cen(b)) and O.area(b) >= 15]
    q1 = sum(1 for b in blds if not rect_like(b)) / max(1, len(blds))
    bm = O.raster([('poly', b, []) for b in T['buildings']] + [('poly', l['p'], []) for l in T['landmarks']], x0, y0, x1, y1)
    B = np.asarray(bm) > 0
    # q2: blocks = free cells between streets (main/street/lane) and reserved land; urban = 150..40000 m2
    st = [('line', s['pl'], O.WID[s['cls']]) for s in T['streets'] if s['cls'] != 'path']
    blk = np.asarray(O.raster(st + O.reserved_shapes(T['reserved']), x0, y0, x1, y1)) > 0
    lab, n = ndimage.label(~blk)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); bs = ndimage.sum(B, lab, range(1, n + 1))
    ok = [i for i in range(n) if 150 <= sizes[i] <= 40000]
    q2 = float(sum(bs[i] for i in ok) / max(1, sum(sizes[i] for i in ok)))
    # q3: top-class street length (accumulate classes until >= 400 m in core) with a building within 5 m
    dist = ndimage.distance_transform_edt(~B)
    samp = {}
    for s in T['streets']:
        g = O.GROUP[s['osm']]; pl = s['pl']
        for a, b in zip(pl, pl[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); k = max(1, int(L // 5))
            for i in range(k):
                t = (i + .5) / k; p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
                if inc(p):
                    ix, iy = int(p[0] - x0), int(y1 - p[1]); ix = min(max(ix, 0), 599); iy = min(max(iy, 0), 599)
                    samp.setdefault(g, []).append(dist[iy, ix] <= 5.0)
    use = []; tot = 0
    for g in ORDER:
        if g in samp: use.append(g); tot += len(samp[g]) * 5
        if tot >= 400: break
    v = [x for g in use for x in samp[g]]
    q3_old = sum(v) / len(v) if v else 0.0
    # amendment 38: q3 = every non-path street (footway, path, cycleway, bridleway, steps, track excluded; GROUP maps those to footway/path)
    v = [x for g in samp if g not in ('footway', 'path') for x in samp[g]]
    q3 = sum(v) / len(v) if v else 0.0
    return {'q1': round(q1, 3), 'q2': round(q2, 3), 'q3': round(q3, 3)}, {'q3_top_class_old': round(q3_old, 3), 'n_buildings_core': len(blds), 'top_class': use, 'top_len_m': tot, 'n_blocks': len(ok), 'market_m': T['market']}


def latlon(T, c): return [round(T['latlon0'][0] + c[1] / 110540, 5), round(T['latlon0'][1] + c[0] / (111320 * math.cos(math.radians(T['latlon0'][0]))), 5)]


def main():
    towns, sc, info, fail = {}, {}, {}, []
    for n in TOWNS:
        p = os.path.join(O.SCR, 'osm-ref', n + '.osm')
        if not os.path.exists(p): fail.append(n); continue
        towns[n] = O.load_town(n); sc[n], info[n] = score(towns[n])
    thr = {q: min(sc[t][q] for t in REF) for q in ('q1', 'q2', 'q3')}
    usable = {n: all(sc[n][q] >= thr[q] for q in ('q1', 'q2')) for n in sc}   # amendment 39: q3 reported, not a gate
    # retired windows: B0 catalogue (all sheets and gen) + the O1 centre crops
    ret = {}
    for w in json.load(open(f'{HERE}/out/B0/windows.json'))['windows']: ret.setdefault(w['town'], []).append(w['centre_m'])
    for t in ('Alnwick', 'Ludlow', 'Salisbury'): ret.setdefault(t, []).append([0, 0])
    rng = random.Random(SEED)
    cand = sorted(n for n in sc if usable[n] and n not in EXEMPLARS)
    rng.shuffle(cand)
    wins = {}
    def wins_of(n):
        T = towns[n]; out = []
        for c in O.pick(T, 4):
            if any(O.ovl(c, r) > 0 for r in ret.get(n, [])): continue
            x, y = T['market']
            if max(abs(x - c[0]) - 300, abs(y - c[1]) - 300, 0) > 150: continue
            out.append(c)
        return out
    pool = []
    nusable = sum(usable.values())
    # amendment 39: stratified by region; shuffle each stratum, alternate continental/english until >=4 towns and >=9 windows
    strat = {r: [n for n in cand if TOWNS[n][1] == r] for r in ('continental', 'english')}
    queues = {r: list(v) for r, v in strat.items()}
    turn = ['continental', 'english']; i = 0
    while queues['continental'] or queues['english']:
        if len(pool) >= 4 and sum(len(v) for v in wins.values()) >= 9 and all(sum(1 for t in pool if TOWNS[t][1] == r) >= 2 for r in queues): break
        r = turn[i % 2]; i += 1
        if not queues[r]: continue
        n = queues[r].pop(0); w = wins_of(n)[:3]
        if len(w) < 2: continue
        pool.append(n); wins[n] = w
    allw = sum(len(v) for v in wins.values())
    # sheets: 3 sheets x 3 windows, round-robin over towns so a sheet mixes towns
    flat = []
    for i in range(3):
        for n in pool:
            if i < len(wins[n]): flat.append((n, wins[n][i]))
    sheet = {}
    for k, (n, c) in enumerate(flat): sheet[(n, tuple(c))] = f'P{k % 3 + 1}' if k < 9 else 'spare'
    cat = []
    for n in TOWNS:
        if n not in sc: cat.append({'town': n, 'country': TOWNS[n][0], 'region': TOWNS[n][1], 'fetched': False}); continue
        role = 'pool' if n in pool else ('source' if usable[n] else 'unusable')
        if usable[n] and n not in pool: role = 'source'
        e = {'town': n, 'country': TOWNS[n][0], 'region': TOWNS[n][1], 'scores': sc[n], 'info': info[n], 'usable': usable[n], 'role': role, 'windows': []}
        for c in wins.get(n, []):
            W = O.window_input(towns[n], c[0], c[1]); st = O.crop_stats(W)
            e['windows'].append({'id': f'{n}-P{len(e["windows"]) + 1}', 'centre_m': c, 'centre_latlon': latlon(towns[n], c), 'size_m': 600, 'slot': sheet[(n, tuple(c))], 'cover': st['cover'], 'reserved_m2': st['reserved_m2']})
        cat.append(e)
    src = [e for e in cat if e.get('role') == 'source']
    checks = {'usable': nusable, 'pool_towns': len(pool), 'pool_continental': sum(1 for t in pool if TOWNS[t][1] == 'continental'), 'pool_windows': allw,
              'slots': {s: sum(1 for v in sheet.values() if v == s) for s in ('P1', 'P2', 'P3')},
              'source_towns': len(src), 'source_continental': sum(1 for e in src if e['region'] == 'continental'),
              'max_overlap_with_retired': max([O.ovl(w['centre_m'], r) for e in cat for w in e.get('windows', []) for r in ret.get(e['town'], [])] + [0]),
              'max_overlap_within_pool_town': max([O.ovl(a['centre_m'], b['centre_m']) for e in cat for a in e.get('windows', []) for b in e.get('windows', []) if a is not b] + [0]),
              'fetch_failures': fail}
    checks['meets_minima'] = (checks['pool_towns'] >= 4 and checks['pool_continental'] >= 1 and checks['pool_windows'] >= 9 and all(v == 3 for v in checks['slots'].values())
                              and checks['source_towns'] >= 6 and checks['source_continental'] >= 2 and checks['max_overlap_with_retired'] == 0)
    os.makedirs(f'{HERE}/out/C1', exist_ok=True)
    json.dump({'thresholds_worst_of_ref': thr, 'ref': REF, 'seed': SEED, 'split_rule': 'usable = q1,q2 not worse than worst of ref (q3 report-only); shuffle usable non-exemplar towns with random.Random(seed); alternate continental/english strata until >=4 pool towns, >=2 per stratum and >=9 windows; rest sources',
               'towns': cat, 'checks': checks}, open(f'{HERE}/out/C1/catalogue.json', 'w'), indent=1, sort_keys=True)
    for e in cat: print(e['town'], e.get('scores'), e.get('usable'), e.get('role'), len(e.get('windows', [])))
    print(thr); print(json.dumps(checks))


if __name__ == '__main__': main()
