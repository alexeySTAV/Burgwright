#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/skeletons K1b). K0 measures on fitted K1b StreetInputs (1600 and 1850) -> out/K1/measures-k1b.md
import json, os, sys, glob
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import k0_measure as K
OSM = {'main': 'secondary', 'market': 'residential', 'street': 'residential', 'lane': 'service', 'path': 'footway'}
keys = ['len_total', 'foot_share', 'junctions_per_km', 'faces_all_n', 'face_all_p50']
rows = ['Real K0: len_total 222-511 (p50 320) m/ha, foot_share 0.27-0.89 (0.40), junctions_per_km 11-21 (14.6), faces_all_n 30-128 (51), face_all_p50 375-2298 (1078)', '', '| type | site | era | ' + ' | '.join(keys) + ' |', '|' + '---|' * (len(keys) + 3)]
for t in ('y-fork', 'bridge-town'):
    for f in sorted(glob.glob(f'{HERE}/out/K1/{t}/inputs/*-1[68]*.json')):
        b = os.path.basename(f)[:-5]; site, era = b.rsplit('-', 1)
        if era not in ('1600', '1850'): continue
        inp = json.load(open(f))
        m = K.measure(K.edges_of([{'osm': OSM[e['cls']], 'pl': e['path']} for e in inp['edges']], (0, 0)))
        rows.append(f'| {t} | {site} | {era} | ' + ' | '.join(f'{m[k]:.2f}' for k in keys) + ' |')
open(HERE + '/out/K1/measures-k1b.md', 'w').write('\n'.join(rows) + '\n'); print('\n'.join(rows))
