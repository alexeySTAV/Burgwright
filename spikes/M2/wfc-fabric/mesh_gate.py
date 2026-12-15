# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1): mesh gate table. usage: python3 -I mesh_gate.py <out/W1> [tag]; run from spikes/M2/wfc-fabric
import sys, json
sys.path.insert(0, '../plan-units')
import metrics as M
d = sys.argv[1]; tag = sys.argv[2] if len(sys.argv) > 2 else ''
print('| case | ms | cells | band% | inv | dev m (/s) | cell side core/mid/edge | mesh angle spread r200 | junctions | tri | 5+gon | chainViol |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
for c in ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']:
    m = json.load(open(f'{d}/mesh-{c}{tag}.json')); tw = M.load_json(f'{d}/graph-mesh-{c}{tag}.json')
    r = M.metrics(tw['streets'], [], 200, lambda s: True)
    print(f"| {c} | {m['buildMs']} | {len(m['cells'])} | {m['angleBandShare']*100:.1f} | {m['inverted']} | {m['devMaxM']} ({m['devMaxOverS']}) | {m['cellSideCore']}/{m['cellSideMid']}/{m['cellSideEdge']} | {r['junc_gap_std']:.1f} | {r['junctions']} | {m.get('triangles','-')} | {m.get('polygons5plus','-')} | {m.get('chainViol','-')} |")
