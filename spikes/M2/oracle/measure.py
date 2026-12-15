#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle B0). Measures real OSM buildings against the street graph, per street class and demand rank.
# Input scratch/oracle-in/town/<T>.json (osm_to_graph.py). Output out/B0/targets.json. Exemplar = Alnwick, Ludlow (targets);
# Salisbury, York, Shrewsbury, Stamford = held out, report-only. (c) OpenStreetMap contributors (ODbL) - only statistics are committed.
import heapq, json, math, os, sys
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from osm_to_graph import TOWN, GROUP, WID, EXEMPLAR, TOWNS, raster, reserved_shapes, area, cen, HERE

R = 1.0            # raster resolution, m
LIM = 600          # measure inside +-600 m of the town centre (extract is +-700): no clipped-data edge effects
STEP = 5.0         # sampling step along edges
GRP = ['primary', 'secondary', 'tertiary', 'residential', 'pedestrian', 'service', 'footway', 'path']


def quant(a, ps=(10, 50, 90, 99)): return {f'p{p}': round(float(np.percentile(a, p)), 1) for p in ps} if len(a) else None


def measure(T):
    x0, y0, x1, y1 = [math.floor(v) for v in T['bounds']]
    W, H = int(x1 - x0), int(y1 - y0)
    toI = lambda x, y: ((x - x0) / R, (y1 - y) / R)
    bmask = np.asarray(raster([('poly', b, []) for b in T['buildings'] + [l['p'] for l in T['landmarks']]], x0, y0, x1, y1, R)) > 0
    # street masks: all classes (ray stop) and split-capable classes (blocks)
    smask_all = np.asarray(raster([('line', s['pl'], WID[s['cls']]) for s in T['streets']], x0, y0, x1, y1, R)) > 0
    smask_blk = np.asarray(raster([('line', s['pl'], WID[s['cls']]) for s in T['streets'] if s['cls'] != 'path'], x0, y0, x1, y1, R)) > 0
    rmask = np.asarray(raster(reserved_shapes(T['reserved']), x0, y0, x1, y1, R)) > 0
    # graph on OSM node ids
    xy = {}; adj = {}
    for s in T['streets']:
        for i, p in zip(s['ids'], s['pl']): xy[i] = p
        for a, b in zip(s['ids'], s['ids'][1:]):
            if a == b: continue
            d = math.dist(xy[a], xy[b]); adj.setdefault(a, {})[b] = d; adj.setdefault(b, {})[a] = d
    mk = T['market']; comp = {}; big = None
    for i0 in sorted(adj):
        if i0 in comp: continue
        st = [i0]; comp[i0] = i0; mem = [i0]
        while st:
            u = st.pop()
            for v in adj[u]:
                if v not in comp: comp[v] = i0; st.append(v); mem.append(v)
        if big is None or len(mem) > len(big): big = mem
    src = min(big, key=lambda i: math.dist(xy[i], mk))
    dist = {src: 0.0}; pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e18): continue
        for v, w in adj.get(u, {}).items():
            if d + w < dist.get(v, 1e18): dist[v] = d + w; heapq.heappush(pq, (d + w, v))
    # samples along street ways
    S = []  # x, y, nx, ny, hw, group, mdist, way index, seg length weight
    for wi, s in enumerate(T['streets']):
        g = GROUP[s['osm']]; hw = WID[s['cls']] / 2
        for k, (a, b) in enumerate(zip(s['pl'], s['pl'][1:])):
            L = math.dist(a, b)
            if L < 0.5: continue
            da, db = dist.get(s['ids'][k], np.nan), dist.get(s['ids'][k + 1], np.nan)
            n = max(1, int(L // STEP)); ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            for i in range(n):
                t = (i + .5) / n; px, py = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                if abs(px) > LIM or abs(py) > LIM or np.isnan(da) or np.isnan(db): continue
                S.append((px, py, -uy, ux, hw, GRP.index(g), da + (db - da) * t, wi, L / n))
    S = np.array(S)
    # ranks: length-weighted quartiles of market distance over non-path streets
    sel = S[:, 5] <= GRP.index('service')
    order = np.argsort(S[sel, 6]); cw = np.cumsum(S[sel, 8][order]) / S[sel, 8].sum()
    br = [float(S[sel, 6][order][np.searchsorted(cw, q)]) for q in (.25, .5, .75)]
    rank = 1 + (S[:, 6] > br[0]).astype(int) + (S[:, 6] > br[1]) + (S[:, 6] > br[2])
    # rays on both sides
    n = len(S); T0 = 1.0; MAXD = 60
    fr = np.zeros((n, 2), bool); dep = np.full((n, 2), np.nan); depT = np.full((n, 2), np.nan); rear = np.zeros((n, 2), bool)
    for side in (0, 1):
        sg = 1 if side == 0 else -1
        run = np.zeros(n, int); state = np.zeros(n, int)  # state 0 searching, 1 in first run, 2 gap after run, 3 in later run, 9 done
        gap = np.zeros(n); last_end = np.zeros(n); first_end = np.zeros(n); started = np.zeros(n, bool); hit_t = np.zeros(n)
        for t in np.arange(S[0, 4] * 0 + T0, MAXD + 10, 1.0):
            off = S[:, 4] + t - T0 + 0.5  # distance from the centreline: starts just outside the kerb
            xs = S[:, 0] + sg * S[:, 2] * off; ys = S[:, 1] + sg * S[:, 3] * off
            ix = np.clip(((xs - x0) / R).astype(int), 0, W - 1); iy = np.clip(((y1 - ys) / R).astype(int), 0, H - 1)
            inb = bmask[iy, ix]; st = smask_all[iy, ix] & ~inb
            act = state != 9
            # first hit within 5 m of the kerb
            new = act & (state == 0) & inb
            ok = new & (t - T0 <= 5.0)
            state[ok] = 1; fr[ok, side] = True; started[ok] = True
            state[new & ~ok] = 9
            state[act & (state == 0) & (t - T0 > 5.0)] = 9
            cur = act & (state == 1) & inb; last_end[cur] = t - T0 + 0.5; first_end[cur] = t - T0 + 0.5
            gp = act & (state == 1) & ~inb; state[gp] = 2; gap[gp] = 1
            gp2 = act & (state == 2) & ~inb & ~gp; gap[gp2] += 1
            re = act & (state == 2) & inb; ok2 = re & (gap >= 3); rear[ok2, side] = True
            state[ok2] = 3; last_end[ok2] = t - T0 + 0.5
            state[re & ~ok2] = 1; first_end[re & ~ok2] = t - T0 + 0.5; last_end[re & ~ok2] = t - T0 + 0.5
            c3 = act & (state == 3) & inb; last_end[c3] = t - T0 + 0.5
            state[act & (state == 2) & (gap > 12)] = 9
            state[act & st & (state >= 1)] = 9  # another street
            if (state == 9).all(): break
        dep[started, side] = first_end[started]; depT[started, side] = np.maximum(last_end[started], first_end[started])
    # buildings -> nearest street sample (class, rank)
    tree = cKDTree(S[:, :2])
    allb = [b for b in T['buildings']]; cb = np.array([cen(b) for b in allb]); ab = np.array([area(b) for b in allb])
    keep = (np.abs(cb[:, 0]) <= LIM) & (np.abs(cb[:, 1]) <= LIM) & (ab >= 8)
    dd, ii = tree.query(cb[keep]); nb = dd <= 40
    bcls = S[ii, 5].astype(int)[nb]; brk = rank[ii][nb]; bar = ab[keep][nb]
    # corners: nodes of degree >= 3 over classes up to service; the two wedge cells 10 m out along each of two neighbouring edges
    ways = {}
    for wi, s in enumerate(T['streets']):
        if GROUP[s['osm']] not in GRP[:GRP.index('service') + 1]: continue
        for k, i in enumerate(s['ids']): ways.setdefault(i, []).append((wi, k))
    cnt = {'n': 0, 'both': 0}; cn_rank = {}
    def along(s, k, direction, L):
        pts = s['pl']; acc = 0.0; j = k
        while 0 <= j + direction < len(pts):
            a, b = pts[j], pts[j + direction]; d = math.dist(a, b)
            if acc + d >= L: t = (L - acc) / d; return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            acc += d; j += direction
        return None
    for nid, occ in ways.items():
        legs = []
        for wi, k in occ:
            s = T['streets'][wi]
            for dr in (-1, 1):
                p = along(s, k, dr, 12.0)
                if p: legs.append((math.atan2(p[1] - xy[nid][1], p[0] - xy[nid][0]), p, WID[s['cls']] / 2))
        if len(legs) < 3 or abs(xy[nid][0]) > LIM or abs(xy[nid][1]) > LIM: continue
        legs.sort(key=lambda l: l[0])
        mr = int(rank[tree.query(xy[nid])[1]])
        for a, b in zip(legs, legs[1:] + legs[:1]):
            gap = (b[0] - a[0]) % (2 * math.pi)
            if gap < math.radians(25) or gap > math.radians(165): continue
            bis = (a[0] + gap / 2); ok = []
            for l in (a, b):
                # point on the leg's wedge-side kerb strip, 3 m outside the kerb toward the bisector
                dx, dy = l[1][0] - xy[nid][0], l[1][1] - xy[nid][1]; L = math.hypot(dx, dy); ux, uy = dx / L, dy / L
                nx, ny = (-uy, ux) if (math.sin(bis - l[0]) > 0) else (uy, -ux)
                px, py = l[1][0] + nx * (l[2] + 3.0), l[1][1] + ny * (l[2] + 3.0)
                ix, iy = int((px - x0) / R), int((y1 - py) / R)
                ok.append(0 <= ix < W and 0 <= iy < H and bool(bmask[iy, ix]))
            cnt['n'] += 1; cnt['both'] += all(ok)
            c = cn_rank.setdefault(mr, [0, 0]); c[0] += 1; c[1] += all(ok)
    # chains (junction to junction) with frontage share
    deg = {i: len(adj[i]) for i in adj}; chain_of = {}
    chains = []; seen = set()
    sid = {}
    for wi, s in enumerate(T['streets']):
        for k, (a, b) in enumerate(zip(s['ids'], s['ids'][1:])): sid[(a, b)] = (wi, k); sid[(b, a)] = (wi, k)
    for u in adj:
        if deg[u] == 2: continue
        for v in adj[u]:
            if (u, v) in seen: continue
            path = [u, v]; seen.add((u, v)); seen.add((v, u))
            while deg[path[-1]] == 2:
                nxt = [w for w in adj[path[-1]] if w != path[-2]]
                if not nxt or (path[-1], nxt[0]) in seen: break
                seen.add((path[-1], nxt[0])); seen.add((nxt[0], path[-1])); path.append(nxt[0])
            chains.append(path)
    return dict(S=S, rank=rank, br=br, fr=fr, dep=dep, depT=depT, rear=rear, bcls=bcls, brk=brk, bar=bar, cnt=cnt, cn_rank=cn_rank, bmask=bmask,
                smask_blk=smask_blk, rmask=rmask, x0=x0, y0=y0, y1=y1, chains=chains, adj=adj, T=T, tree=tree, sid=sid, wsamples=None)


def summarise(Ms, name):
    """Pool one or more measured towns (list of dicts) into the target table."""
    out = {}
    for g in range(len(GRP)):
        for rk in (1, 2, 3, 4):
            L = 0.0; fa = fs = 0.0; deps = []; depTs = []; rear = []; nS = 0
            for M in Ms:
                S = M['S']; m = (S[:, 5] == g) & (M['rank'] == rk)
                if not m.any(): continue
                w = S[m, 8]; L += w.sum(); nS += m.sum()
                fa += (w * (M['fr'][m].any(1))).sum(); fs += (w * M['fr'][m].sum(1) / 2).sum()
                for side in (0, 1):
                    f = M['fr'][m, side]; deps += list(M['dep'][m, side][f]); depTs += list(M['depT'][m, side][f]); rear += list(M['rear'][m, side][f])
            if L < 100: continue
            b_a = np.concatenate([M['bar'][(M['bcls'] == g) & (M['brk'] == rk)] for M in Ms])
            out.setdefault(GRP[g], {})[f'rank{rk}'] = {
                'length_m': round(L), 'frontage_any_side_share': round(fa / L, 3), 'frontage_per_side_share': round(fs / L, 3),
                'built_depth_front_m': {'p25': round(float(np.percentile(deps, 25)), 1), 'p50': round(float(np.percentile(deps, 50)), 1), 'p75': round(float(np.percentile(deps, 75)), 1)} if deps else None,
                'built_depth_total_p50_m': round(float(np.percentile(depTs, 50)), 1) if depTs else None,
                'rear_range_share_of_frontage_rays': round(float(np.mean(rear)), 3) if rear else None,
                'footprint_m2': quant(b_a), 'n_buildings_assigned': int(len(b_a))}
    cn = {'n': sum(M['cnt']['n'] for M in Ms), 'both_faces_built': sum(M['cnt']['both'] for M in Ms)}
    cn['share'] = round(cn['both_faces_built'] / max(cn['n'], 1), 3)
    byr = {}
    for M in Ms:
        for r_, (a, b) in M['cn_rank'].items(): c = byr.setdefault(f'rank{r_}', [0, 0]); c[0] += a; c[1] += b
    cn['by_rank'] = {k: {'n': v[0], 'share': round(v[1] / v[0], 3)} for k, v in sorted(byr.items())}
    return {'by_class_rank': out, 'corners_built_both_faces': cn, 'rank_breaks_m': [[round(b) for b in M['br']] for M in Ms]}


def blocks_and_chains(M):
    """block interior cover and no-frontage chains for one measured town."""
    x0, y0, y1 = M['x0'], M['y0'], M['y1']; free = ~M['smask_blk'] & ~M['rmask']
    lab, nl = ndimage.label(free)
    H, W = free.shape
    sizes = ndimage.sum(free, lab, range(1, nl + 1))
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    dt = ndimage.distance_transform_edt(free)  # distance to nearest non-block pixel (street, reserved land)
    ys, xs = np.mgrid[0:H, 0:W]
    lim = (np.abs(xs + 0.5 + x0) <= 560) & (np.abs(y1 - ys - 0.5) <= 560)
    good = np.zeros(nl + 1, bool)
    for i in range(1, nl + 1):
        if 150 <= sizes[i - 1] <= 60000 and i not in edge: good[i] = True
    inblk = good[lab] & lim
    cov_all = M['bmask'][inblk].mean() if inblk.any() else None
    inner = inblk & (dt > 15); band = inblk & (dt <= 15)
    # rank of each block pixel via nearest street sample
    px = np.argwhere(inblk)[::7]
    d, ii = M['tree'].query(np.c_[px[:, 1] + 0.5 + x0, y1 - px[:, 0] - 0.5])
    rk = M['rank'][ii]
    res = {'n_blocks': int(good.sum()), 'built_cover_block_all': round(float(cov_all), 3), 'built_cover_interior_gt15m': round(float(M['bmask'][inner].mean()), 3) if inner.any() else None,
           'built_cover_frontage_band_le15m': round(float(M['bmask'][band].mean()), 3) if band.any() else None, 'interior_share_of_block_area': round(float(inner.sum() / inblk.sum()), 3)}
    bm = M['bmask'][px[:, 0], px[:, 1]]; inn = dt[px[:, 0], px[:, 1]] > 15
    res['by_rank_cover_all'] = {f'rank{r}': round(float(bm[rk == r].mean()), 3) for r in (1, 2, 3, 4) if (rk == r).any()}
    res['by_rank_cover_interior'] = {f'rank{r}': round(float(bm[(rk == r) & inn].mean()), 3) for r in (1, 2, 3, 4) if ((rk == r) & inn).any()}
    # chains with no frontage: share of chains (>=20 m, non-path) whose samples have < 10 % frontage on both sides
    S = M['S']; T = M['T']; fr_any = M['fr'].any(1)
    nf = {}; ntot = {}
    for path in M['chains']:
        L = sum(M['adj'][a][b] for a, b in zip(path, path[1:]))
        if L < 20: continue
        wi = M['sid'][(path[0], path[1])][0]; g = GRP.index(GROUP[T['streets'][wi]['osm']])
        xy = [M['T']['streets'][M['sid'][(a, b)][0]]['pl'][M['sid'][(a, b)][1]] for a, b in zip(path, path[1:])]
        c = np.mean(xy, axis=0)
        if abs(c[0]) > 600 or abs(c[1]) > 600: continue
        # samples within 6 m of any chain vertex span: use samples of the same way(s) near the chain polyline
        rows = set()
        for a, b in zip(path, path[1:]):
            w2, k = M['sid'][(a, b)]
            p0 = np.array(M['T']['streets'][w2]['pl'][k]); p1 = np.array(M['T']['streets'][w2]['pl'][k + 1]); m_ = (p0 + p1) / 2
            for r_ in M['tree'].query_ball_point(m_, math.dist(p0, p1) / 2 + 1.0):
                if int(S[r_, 7]) == w2: rows.add(r_)
        if not rows: continue
        rows = sorted(rows); share = float(fr_any[rows].mean()); rk_ = int(np.bincount(M['rank'][rows]).argmax())
        key = (g, rk_); ntot[key] = ntot.get(key, 0) + 1; nf[key] = nf.get(key, 0) + (share < 0.10)
    res['chains_no_frontage'] = {f'{GRP[g]}/rank{r}': {'n': ntot[(g, r)], 'share': round(nf.get((g, r), 0) / ntot[(g, r)], 3)} for (g, r) in sorted(ntot)}
    allc = sum(ntot.values()); res['chains_no_frontage_all'] = {'n': allc, 'share': round(sum(nf.values()) / max(allc, 1), 3)}
    for cls in ('residential', 'service', 'footway'):
        gi = GRP.index(cls); n_ = sum(v for (g, r), v in ntot.items() if g == gi); f_ = sum(v for (g, r), v in nf.items() if g == gi)
        res['chains_no_frontage_all'][cls] = {'n': n_, 'share': round(f_ / max(n_, 1), 3)}
    return res


def main():
    res = {'meta': {'method': 'raster 1 m of OSM buildings (landmarks included, footprints >= 8 m2 for the area quantiles); samples every 5 m on street polylines inside +-600 m; '
                    'frontage = building within 5 m of the kerb (centreline +- half width), on either side (any) or per side; depth = along the normal from the kerb to the end of the first building run '
                    '(front) and of the last run (total, gaps < 12 m); rear range = a second run behind a gap >= 3 m on a ray with frontage (proxy: OSM has no plots); '
                    'rank = length-weighted quartile of graph distance to the market point (1 = nearest); corners = pairs of consecutive streets 25-165 degrees at a junction, built if a building covers '
                    'the cell 12 m out along each leg, 3 m outside the kerb; block = free land between street bands (footways/paths do not split) and reserved land, interior = > 15 m from the block edge. '
                    'Footprints are assigned to the nearest street sample within 40 m. Report-only for held-out towns.', 'exemplar': EXEMPLAR}, 'towns': {}}
    Ms = {}
    for t in TOWNS:
        T = json.load(open(f'{TOWN}/{t}.json')); M = measure(T); Ms[t] = M
        r = summarise([M], t); r['blocks'] = blocks_and_chains(M); r['rank_breaks_m'] = r['rank_breaks_m'][0]
        r['role'] = 'exemplar target' if t in EXEMPLAR else 'held out, report-only'
        res['towns'][t] = r
        print(t, 'samples', len(M['S']), 'blocks', r['blocks']['n_blocks'], 'cover', r['blocks']['built_cover_block_all'], flush=True)
    pooled = summarise([Ms[t] for t in EXEMPLAR], 'pooled'); res['exemplar_pooled'] = pooled
    json.dump(res, open(f'{HERE}/out/B0/targets.json', 'w'), indent=1, sort_keys=True)


if __name__ == '__main__': main()
