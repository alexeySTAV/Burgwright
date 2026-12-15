# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (G-AP1): gate table. usage: python3 -I gap1_gates.py <dir with graph-*.json + numbers.jsonl>
import sys, json, glob, os
sys.path.insert(0, '.')
import metrics as M, lattice as L
d = sys.argv[1]
nums = {}
for l in open(f'{d}/numbers.jsonl'):
    try: j = json.loads(l); nums[f"{j['preset']}-{j['seed']}"] = j
    except Exception: pass
rows = []
for f in sorted(glob.glob(f'{d}/graph-*.json')):
    k = os.path.basename(f)[6:-5]; tw = M.load_json(f); n = nums.get(k, {})
    mA = M.metrics(tw['streets'], tw['plots'], 200, lambda s: True)
    mS = M.metrics(tw['streets'], tw['plots'], 200, lambda s: s['main'])
    lat = L.lattice(tw['streets'])
    inv = n.get('invented', [])
    rows.append(dict(case=k, allm=mA['street_m_ha'], strm=mS['street_m_ha'], blk_cv=lat['blk_cv'], blk_n=lat['blk_n'], rect=lat['rect_share'], dom10=mA['share_dom10'], ent=mA['entropy'], jgs=mA['junc_gap_std'],
        lots=n.get('lots'), target=n.get('target'), r90R0=n.get('r90R0'), back30=mA.get('backland30'), back20=mA.get('backland20'), nsite=n.get('nSiteRoutes'), ninv=len(inv), merged=sum(1 for i in inv if i['mergedAt']), kinds=[i['kind'] for i in inv], arc=bool(n.get('arc')), ms=n.get('totalMs'), side=n.get('sideStreets'), gap=n.get('gapMade')))
print(json.dumps(rows))
