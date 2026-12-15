#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/skeletons L1). K0 measures (k0_measure.py functions) on the L1 before/after StreetInputs -> out/L1/measures.md
import json, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import k0_measure as K
OSM = {'main': 'secondary', 'market': 'residential', 'street': 'residential', 'lane': 'service', 'path': 'footway'}
O = os.path.join(HERE, 'out/L1'); S = json.load(open(O + '/summary.json'))
keys = ['len_total', 'len_veh', 'foot_share', 'junctions_per_km', 'faces_all_n', 'face_all_p50', 'face_all_cv', 'deg3_share', 'deadends_per_km']
rows = ['| graph | state | ' + ' | '.join(keys) + ' | built cover | bldgs | market front m | edges by class (n) |', '|' + '---|' * (len(keys) + 6)]
for n in S:
    for st in ('before', 'after'):
        inp = json.load(open(f'{O}/inputs/{n}.{st}.json'))
        streets = [{'osm': OSM[e['cls']], 'pl': e['path']} for e in inp['edges']]
        m = K.measure(K.edges_of(streets, (0, 0)))
        cl = S[n]['classesBefore' if st == 'before' else 'classesAfter']; r = S[n][st]
        rows.append(f'| {n} | {st} | ' + ' | '.join(f'{m[k]:.2f}' for k in keys) + f" | {r['cover']:.3f} | {r['buildings']} | {r['marketFrontM']:.0f} | " + ', '.join(f'{c}:{v["n"]}' for c, v in cl.items()) + ' |')
open(O + '/measures.md', 'w').write('Real K0 ranges: len_total 222-511 (p50 320), foot_share 0.27-0.89 (0.40), junctions_per_km 11-21 (14.6), faces_all_n 30-128 (51), face_all_p50 375-2298 (1078)\n\n' + '\n'.join(rows) + '\n')
print('\n'.join(rows))
