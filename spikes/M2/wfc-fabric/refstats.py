# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1): reference statistics from OSM, built on metrics.py / lattice.py (no new metric definitions; the extra counts below
# are read off the same build_graph output). usage: python3 -I refstats.py <refdir> > out/W1/refstats.json  (run from this dir)
import sys, json, math, statistics as st
sys.path.insert(0, '../plan-units')
import metrics as M, lattice as L
refdir = sys.argv[1]; res = {}
def q(a, p):
    a = sorted(a); return a[min(len(a)-1, int(p*len(a)))] if a else None
for n, (la, lo) in M.REFS.items():
    tw = M.load_osm(f'{refdir}/{n}.osm', la, lo); r = {}
    mA = M.metrics(tw['streets'], tw['plots'], 200, lambda s: True); mS = M.metrics(tw['streets'], tw['plots'], 200, lambda s: s['main'])
    lat = L.lattice(tw['streets'])
    r['streets_only_m_ha'] = mS['street_m_ha']; r['with_paths_m_ha'] = mA['street_m_ha']
    r['junc_spread_A'] = mA['junc_gap_std']; r['junc_spread_S'] = mS['junc_gap_std']; r['blk_cv_r300'] = lat['blk_cv']; r['blk_n'] = lat['blk_n']
    # degree / T-Y-X / edge length between junctions / dead ends on the streets+paths graph at r200 (same graph metrics() uses)
    for tag, sel in (('A', lambda s: True), ('S', lambda s: s['main'])):
        _, pos, adj = M.build_graph([s['pl'] for s in tw['streets'] if sel(s)], 350)
        inside = [u for u in adj if math.hypot(*pos[u]) <= 200]
        deg = {}
        for u in inside: deg[len(adj[u])] = deg.get(len(adj[u]), 0) + 1
        nj = sum(v for k, v in deg.items() if k >= 3)
        r[f'deg_hist_{tag}'] = dict(sorted(deg.items()))
        r[f'dead_end_share_{tag}'] = deg.get(1, 0)/len(inside)
        r[f'T_share_{tag}'] = deg.get(3, 0)/nj; r[f'X_share_{tag}'] = deg.get(4, 0)/nj; r[f'Y5plus_share_{tag}'] = sum(v for k, v in deg.items() if k >= 5)/nj
        # edge length between junctions (deg != 2), chains through deg-2 nodes
        seen = set(); lens = []
        for u in inside:
            if len(adj[u]) == 2: continue
            for v in adj[u]:
                if (u, v) in seen: continue
                L_ = 0; a, b = u, v; ok = True
                while True:
                    L_ += math.dist(pos[a], pos[b]); seen.add((a, b))
                    if len(adj[b]) != 2: seen.add((b, a)); break
                    nx = [w for w in adj[b] if w != a][0]; a, b = b, nx
                    if b == u: break
                lens.append(L_)
        r[f'edge_len_med_{tag}'] = st.median(lens); r[f'edge_len_p25_{tag}'] = q(lens, .25); r[f'edge_len_p75_{tag}'] = q(lens, .75)
    # lane share: length of non-main (service/footway/path/steps) in the streets+paths graph at r200
    r['lane_share'] = 1 - mS['street_m_ha']/mA['street_m_ha']
    # building-to-street distance: nearest street+path polyline from each building centroid within r200
    g = M.Grid(55); segs = []
    for s in tw['streets']:
        for a, b in zip(s['pl'], s['pl'][1:]):
            segs.append((a, b, s['main'])); g.add_box(min(a[0], b[0])-1, min(a[1], b[1])-1, max(a[0], b[0])+1, max(a[1], b[1])+1, len(segs)-1)
    dA, dS = [], []
    for p in tw['plots']:
        c = (sum(v[0] for v in p)/len(p), sum(v[1] for v in p)/len(p))
        if math.hypot(*c) > 200: continue
        ds = [(M.project(c, segs[i][0], segs[i][1])[2], segs[i][2]) for i in g.near(c[0], c[1], 120)]
        if not ds: continue
        dA.append(min(d for d, _ in ds)); dm = [d for d, m in ds if m]
        if dm: dS.append(min(dm))
    r['bldg_n'] = len(dA)
    for tag, a in (('A', dA), ('S', dS)): r[f'bldg_dist_{tag}'] = {'p50': q(a, .5), 'p75': q(a, .75), 'p90': q(a, .9), 'p95': q(a, .95)}
    res[n] = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in r.items()}
    print(n, file=sys.stderr)
json.dump(res, sys.stdout, indent=1)
