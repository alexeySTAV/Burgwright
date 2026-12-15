#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle B1). Per-window B0-style measures of real and generated panels, merged into out/B1/key.json.
# Usage: b1_measure.py [merge]   (prints a table; 'merge' writes key.json "measures")
import json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from osm_to_graph import raster, reserved_shapes, area, ROOT, OUT as INDIR, WID
HERE = os.path.dirname(os.path.abspath(__file__))
BR = [351, 542, 721]
def tcls(o):
    if o in ('primary', 'secondary', 'trunk'): return 'secondary'
    if o in ('residential', 'unclassified', 'living_street', 'road'): return 'residential'
    if o in ('service', 'track'): return 'service'
    return 'tertiary' if o == 'tertiary' else 'pedestrian' if o == 'pedestrian' else 'footway'
def measure(W, blds):
    R = 1.0; L = 300
    ras = lambda sh: np.asarray(raster(sh, -L, -L, L, L, R)) > 0
    bm = ras([('poly', b, []) for b in blds + [l['p'] for l in W['landmarks']]])
    sm = ras([('line', s['pl'], WID[s['cls']]) for s in W['streets']]); rm = ras(reserved_shapes(W['reserved']))
    land = ~sm & ~rm; cover = float((bm & land).sum() / max(1, land.sum()))
    ar = [area(b) for b in blds if abs(sum(p[0] for p in b) / len(b)) < L and abs(sum(p[1] for p in b) / len(b)) < L and area(b) >= 8]
    mk = W['market']; out = {'cover': round(cover, 3), 'n_buildings': len(ar), 'footprint_m2': {f'p{q}': round(float(np.percentile(ar, q)), 1) for q in (10, 50, 90, 99)}}
    # frontage share per class/rank (any side, building cell within 5 m of kerb), rank by euclid*1.3 distance to market (report-only proxy)
    acc = {}
    for s in W['streets']:
        hw = WID[s['cls']] / 2; tc = tcls(s['osm'])
        for a, b in zip(s['pl'], s['pl'][1:]):
            Ls = math.dist(a, b)
            for k in range(int(Ls // 5)):
                f = (k + .5) * 5 / Ls; p = (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
                if abs(p[0]) > L - 8 or abs(p[1]) > L - 8: continue
                d = math.dist(p, mk) * 1.3; r = 1 + sum(d >= x for x in BR); t = ((b[0] - a[0]) / Ls, (b[1] - a[1]) / Ls)
                hit = False
                for sd in (1, -1):
                    for off in (hw + 1, hw + 3, hw + 5):
                        x = p[0] - t[1] * sd * off; y = p[1] + t[0] * sd * off
                        i = int(x + L); j = int(L - y)
                        if 0 <= i < 2 * L and 0 <= j < 2 * L and bm[j, i]: hit = True
                v = acc.setdefault(f'{tc}/r{r}', [0, 0]); v[0] += hit; v[1] += 1
    out['frontage_any_side'] = {k: [round(v[0] / v[1], 2), v[1] * 5] for k, v in sorted(acc.items()) if v[1] >= 10}
    tot = sum(v[1] for v in acc.values()); out['no_frontage_share_all'] = round(1 - sum(v[0] for v in acc.values()) / max(1, tot), 3)
    return out
def main():
    cand = os.environ.get('CAND', 'B1'); kj = f'{HERE}/out/{cand}/key.json'; K = json.load(open(kj)); res = {}
    for L, e in K['panels'].items():
        W = json.load(open(f"{INDIR}/{e['panel']}.json"))
        b = W['buildings'] if e['kind'] == 'real' else json.load(open(f"{ROOT}/scratch/B1-in/{e['panel']}.out.json"))['buildings']
        res[L] = measure(W, b)
        m = res[L]; print(L, e['kind'][0], e['panel'], m['cover'], m['n_buildings'], m['footprint_m2'], m['no_frontage_share_all'])
    if 'merge' in sys.argv:
        for L in K['panels']: K['panels'][L]['measures'] = res[L]
        K['exemplar_targets_note'] = 'exemplar_pooled in out/B0/targets.json: cover 0.25-0.30 (interior 0.19-0.27); footprint rank1 41/93/309/1472, rank3 42/61/178/590; frontage any side residential .70/.44/.28/.35, service .57/.43/.27/.20; corners both faces .15'
        json.dump(K, open(kj, 'w'), indent=1, sort_keys=True)
main()
