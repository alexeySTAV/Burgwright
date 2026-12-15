# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W2a): gate table + ring check. usage: python3 -I w2a_gates.py <out/W2a> <osm-ref dir>
import sys, json, math
sys.path.insert(0, '../plan-units')
import metrics as M, lattice as L
d, refdir = sys.argv[1], sys.argv[2]
def ring(streets, excl, c=(0, 0)):
    tot = tan = 0.0
    for s in streets:
        if excl(s): continue
        for a, b in zip(s['pl'], s['pl'][1:]):
            mx, my = (a[0]+b[0])/2-c[0], (a[1]+b[1])/2-c[1]; r = math.hypot(mx, my); l = math.dist(a, b)
            if not (50 <= r <= 250) or l < 1e-6: continue
            tot += l
            ang = abs((math.degrees(math.atan2(b[1]-a[1], b[0]-a[0])) - math.degrees(math.atan2(my, mx)) + 90 + 180) % 180 - 90)  # angle to radial in 0..90
            if ang >= 60: tan += l   # within 30 deg of tangential
    return tan/tot if tot else None
rows = {}
for c in ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']:
    j = json.load(open(f'{d}/graph-{c}.json')); tw = M.load_json(f'{d}/graph-{c}.json')
    mA = M.metrics(tw['streets'], [], 200, lambda s: True); mS = M.metrics(tw['streets'], [], 200, lambda s: s['main'])
    lat = L.lattice(tw['streets']); n = json.load(open(f'{d}/nums-{c}.json'))
    ex = [s for s in j['streets']]; roles = {id(s): s for s in ex}
    # ring check needs roles; load_json drops them, so recompute on raw json
    raw = [{'pl': s['pl'], 'role': s['role']} for s in j['streets']]
    rg = ring(raw, lambda s: s['role'] in ('route', 'market-edge'))
    rows[c] = dict(strm=mS['street_m_ha'], allm=mA['street_m_ha'], jgsA=mA['junc_gap_std'], jgsS=mS['junc_gap_std'], blk_cv=lat['blk_cv'], blk_n=lat['blk_n'], ring=rg, ms=n['totalMs'], T=mS.get('T_share'), dead=mA.get('junctions'))
refs = {}
for nme, (la, lo) in M.REFS.items():
    tw = M.load_osm(f'{refdir}/{nme}.osm', la, lo)
    EXCL = {'primary', 'secondary', 'tertiary', 'trunk'}
    refs[nme] = dict(ring=ring(tw['streets'], lambda s: s['cls'] in EXCL), ring_all=ring(tw['streets'], lambda s: False))
    mS = M.metrics(tw['streets'], [], 200, lambda s: s['main']); refs[nme]['strm'] = mS['street_m_ha']
json.dump(dict(cases=rows, refs=refs), open(f'{d}/gates.json', 'w'), indent=1)
print('| case | streets-only m/ha | all m/ha | jgs all | jgs streets | blk_cv r300 (n) | ring share | ms |'); print('|---|---|---|---|---|---|---|---|')
for c, r in rows.items(): print(f"| {c} | {r['strm']:.0f} | {r['allm']:.0f} | {r['jgsA']:.1f} | {(r['jgsS'] or 0):.1f} | {r['blk_cv']:.2f} ({r['blk_n']}) | {r['ring']:.3f} | {r['ms']} |")
print('refs ring (excl primary..tertiary / all):', {k: (round(v['ring'], 3), round(v['ring_all'], 3)) for k, v in refs.items()})
