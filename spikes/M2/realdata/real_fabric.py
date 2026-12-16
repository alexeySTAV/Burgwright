#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/restart R0). Writes each held-out pool window's REAL streets and buildings as a fabric.json (same contract and
# renderer as generated output) plus the degraded control (X2 step d: footways dropped, chords < 120 m dropped, streets straightened; B1 buildings
# as in Y3 since real buildings would no longer sit on the straightened streets). Real geometry (c) OpenStreetMap contributors (ODbL), JUDGING MATERIAL:
# contenders must never read pool/. Usage: real_fabric.py -> pool/real/<window>.fabric.json, pool/real/degraded-<window>.fabric.json, out/R0/real-<window>.png
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
for p in ('oracle', 'cogrowth', 'skeletons'): sys.path.insert(0, os.path.join(ROOT, 'spikes', 'M2', p))
import osm_to_graph as O
import x2_ablate as X
sys.path.insert(0, HERE); import render as R
DEGR = 'Richmond-P1'; SC = 0.7
KINDLM = {'worship': 'church', 'castle': 'castle', 'hall': 'civic'}


def fabric(W, name, gen):
    water = {'rivers': [{'pl': r['line'], 'width': r['w'], 'kind': {10.0: 'river', 6.0: 'canal', 2.5: 'stream'}[r['w']]} for r in W['reserved'] if r['kind'] == 'water' and 'line' in r],
             'polygons': [{'ring': r['poly'], 'holes': r['holes']} for r in W['reserved'] if r['kind'] == 'water' and 'poly' in r]}
    streets = [{'id': f's{i}', 'class': s['cls'], 'width': O.WID[s['cls']], 'pl': s['pl']} for i, s in enumerate(W['streets'])]
    markets = [{'poly': r['poly']} for r in W['reserved'] if r['kind'] == 'market' and 'poly' in r]
    b = [{'poly': p, 'kind': 'house'} for p in W['buildings']] + [{'poly': l['p'], 'kind': KINDLM[l['kind']]} for l in W['landmarks']]
    return {'site': name, 'seed': 0, 'generator': gen, 'view_centre': [0, 0], 'water': water, 'streets': streets, 'markets': markets, 'plots': [], 'buildings': b}


def main():
    cat = json.load(open(f'{ROOT}/spikes/M2/oracle/out/C1/catalogue.json'))
    os.makedirs(f'{HERE}/pool/real', exist_ok=True); os.makedirs(f'{HERE}/out/R0', exist_ok=True)
    for t in cat['towns']:
        if t['role'] != 'pool': continue
        T = O.load_town(t['town'])
        for w in t['windows']:
            W = O.window_input(T, *w['centre_m'])
            W = {**W, 'reserved': [r for r in W['reserved'] if r['kind'] in ('water', 'market')], 'landmarks': [l for l in W['landmarks'] if l['kind'] in ('worship', 'castle')]}
            F = fabric(W, w['id'], 'real')
            json.dump(F, open(f'{HERE}/pool/real/{w["id"]}.fabric.json', 'w'), sort_keys=True)
            R.render(F, f'{HERE}/out/R0/real-{w["id"]}.png', SC)
            print(w['id'], 'streets', len(F['streets']), 'buildings', len(F['buildings']), 'markets', len(F['markets']))
            if w['id'] == DEGR:
                D = dict(W); st = [s for s in W['streets'] if s['cls'] != 'path']; st = X.drop_chords(st)[0]; D['streets'] = X.straighten(st)
                D['buildings'] = []; json.dump(D, open(f'{O.OUT}/R0-degr.json', 'w'))
                subprocess.run(['node', 'spikes/M2/oracle/b1.ts', 'R0-degr'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
                D['buildings'] = json.load(open(f'{ROOT}/scratch/B1-in/R0-degr.out.json'))['buildings']
                F = fabric(D, w['id'] + '-degraded', 'real-degraded')
                json.dump(F, open(f'{HERE}/pool/real/degraded-{w["id"]}.fabric.json', 'w'), sort_keys=True)
                R.render(F, f'{HERE}/out/R0/degraded-{w["id"]}.png', SC)
                print('degraded', len(F['streets']), 'streets', len(F['buildings']), 'buildings')


if __name__ == '__main__': main()
