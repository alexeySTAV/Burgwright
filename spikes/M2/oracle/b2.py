#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle B2, diagnostic ceiling). Cuts runs of real OSM buildings (leave-one-town-out) and pastes them along
# the street edges of the gen windows. Pasted geometry -> scratch/B2-in/<window>.out.json (not committed); catalogue stats -> out/B2/catalogue.json.
# Real geometry (c) OpenStreetMap contributors (ODbL), spike use only.  Usage: b2.py
import json, math, os, random, sys, time, zlib, heapq
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from osm_to_graph import TOWN, TOWNS, GROUP, WID, raster, reserved_shapes, area, cen, ROOT, OUT as INDIR, HERE, pip

GRP = ['primary', 'secondary', 'tertiary', 'residential', 'pedestrian', 'service', 'footway', 'path']
TGT_ALIAS = {'primary': 'secondary', 'pedestrian': 'residential', 'path': 'footway'}   # targets.json lacks these groups
LIM, DEPTHCAP, REAR_GAP = 600, 45.0, 12.0
res = 0.5


def rng(*k): return random.Random(zlib.crc32('|'.join(map(str, k)).encode()))


def samples(T):
    """street samples every 2 m: x y tx ty way s dist grp hw ; dist = graph distance to the market (nan if unreachable)."""
    xy, adj = {}, {}
    for s in T['streets']:
        for i, p in zip(s['ids'], s['pl']): xy[i] = p
        for a, b in zip(s['ids'], s['ids'][1:]):
            if a != b: d = math.dist(xy[a], xy[b]); adj.setdefault(a, {})[b] = d; adj.setdefault(b, {})[a] = d
    comp, big = {}, []
    for i0 in sorted(adj):
        if i0 in comp: continue
        st = [i0]; comp[i0] = i0; mem = [i0]
        while st:
            u = st.pop()
            for v in adj[u]:
                if v not in comp: comp[v] = i0; st.append(v); mem.append(v)
        if len(mem) > len(big): big = mem
    src = min(big, key=lambda i: math.dist(xy[i], T['market'])); dist = {src: 0.0}; pq = [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, 1e18): continue
        for v, w in adj.get(u, {}).items():
            if d + w < dist.get(v, 1e18): dist[v] = d + w; heapq.heappush(pq, (d + w, v))
    S = []; s0 = 0
    for wi, s in enumerate(T['streets']):
        acc = 0.0; g = GRP.index(GROUP[s['osm']]); hw = WID[s['cls']] / 2
        for k, (a, b) in enumerate(zip(s['pl'], s['pl'][1:])):
            L = math.dist(a, b)
            if L < 0.3: continue
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; da, db = dist.get(s['ids'][k], np.nan), dist.get(s['ids'][k + 1], np.nan)
            n = max(1, int(L // 2))
            for i in range(n):
                t = (i + .5) / n; S.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ux, uy, wi, acc + L * t, da + (db - da) * t, g, hw))
            acc += L
    S = np.array(S)
    sel = (S[:, 7] <= GRP.index('service')) & ~np.isnan(S[:, 6]) & (np.abs(S[:, 0]) <= LIM) & (np.abs(S[:, 1]) <= LIM)
    d = np.sort(S[sel, 6]); br = [float(np.percentile(d, q)) for q in (25, 50, 75)]
    return S, br


def rank_of(d, br): return 4 if np.isnan(d) else 1 + int(d > br[0]) + int(d > br[1]) + int(d > br[2])


def obstacle_mask(streets, reserved, landmarks, x0, y0, x1, y1, paths=True):
    sh = [('line', s['pl'], WID[s['cls']]) for s in streets if paths or s['cls'] != 'path'] + reserved_shapes(reserved) + [('poly', l['p'], []) for l in landmarks]
    return np.asarray(raster(sh, x0, y0, x1, y1, res)) > 0


def ray(mask, x0, y1, px, py, nx, ny, start):
    """distance from (px,py) along (nx,ny), from `start`, to the first obstacle cell (cap 60)."""
    H, W = mask.shape
    for t in np.arange(start, 60, 0.5):
        i = int((px + nx * t - x0) / res); j = int((y1 - (py + ny * t)) / res)
        if not (0 <= i < W and 0 <= j < H): return 60.0
        if mask[j, i]: return t
    return 60.0


def catalogue(name):
    T = json.load(open(f'{TOWN}/{name}.json')); S, br = samples(T)
    x0, y0, x1, y1 = [math.floor(v) for v in T['bounds']]
    m_all = obstacle_mask(T['streets'], T['reserved'], T['landmarks'], x0, y0, x1, y1, True)
    m_blk = obstacle_mask([s for s in T['streets']], T['reserved'], T['landmarks'], x0, y0, x1, y1, False)
    rp = [r for r in T['reserved'] if 'poly' in r]; tree = cKDTree(S[:, :2]); items = {}
    for b in T['buildings']:
        c = cen(b)
        if abs(c[0]) > LIM or abs(c[1]) > LIM or area(b) < 8: continue
        if any(pip(c, r['poly']) and not any(pip(c, h) for h in r['holes']) for r in rp): continue
        d, k = tree.query(c); hw = S[k, 8]
        if d > hw + DEPTHCAP or math.isnan(S[k, 6]) and False: continue
        tx, ty = S[k, 2], S[k, 3]; side = 1 if tx * (c[1] - S[k, 1]) - ty * (c[0] - S[k, 0]) > 0 else -1
        loc = [((v[0] - c[0]) * tx + (v[1] - c[1]) * ty, side * (-(v[0] - c[0]) * ty + (v[1] - c[1]) * tx)) for v in b]
        vd, _ = tree.query(b); gap = float(vd.min() - hw)
        items.setdefault((int(S[k, 4]), side), []).append({'u': S[k, 5], 'v': float(d), 'poly': loc, 'gap': gap, 'ha': (max(p[0] for p in loc) - min(p[0] for p in loc)) / 2, 'k': int(k), 'w': 0.0})
    runs = []
    for (wi, side), it in sorted(items.items()):
        it.sort(key=lambda r: r['u']); R = rng('cut', name, wi, side); i = 0
        while i < len(it):
            tgt = R.uniform(20, 60); grp = [it[i]]; lo, hi = it[i]['u'] - it[i]['ha'], it[i]['u'] + it[i]['ha']; i += 1
            while i < len(it) and it[i]['u'] - it[i]['ha'] - hi <= REAR_GAP and it[i]['u'] + it[i]['ha'] - lo <= tgt:
                hi = max(hi, it[i]['u'] + it[i]['ha']); grp.append(it[i]); i += 1
            fr = [g for g in grp if g['gap'] <= 6.0]
            if not fr or hi - lo < 12: continue
            mid = grp[len(grp) // 2]['k']; k = int(min((g['k'] for g in grp), key=lambda q: abs(S[q, 5] - (lo + hi) / 2)))
            ok = [kk for kk in range(len(S)) if False]
            hw = S[k, 8]; nx, ny = -S[k, 3] * side, S[k, 2] * side
            av = float(np.median([ray(m_blk, x0, y1, S[k, 0], S[k, 1], nx, ny, hw + 1.0)] ))
            fill = sum((max(p[0] for p in g['poly']) - min(p[0] for p in g['poly'])) for g in fr) / (hi - lo)
            runs.append({'town': name, 'grp': GRP[int(S[k, 7])], 'rank': rank_of(S[k, 6], br), 'len': hi - lo, 'avail': av, 'depth': max(g['v'] + max(p[1] for p in g['poly']) - 0 for g in grp) * 0 + max(max(p[1] for p in g['poly']) + g['v'] for g in grp) - hw,
                         'fill': min(fill, 1.0), 'b': [{'cu': g['u'] - lo, 'cv': g['v'], 'poly': g['poly']} for g in grp]})
    return runs


def edge_geom(pl):
    s = [0.0]
    for a, b in zip(pl, pl[1:]): s.append(s[-1] + math.dist(a, b))
    return s


def at(pl, cum, u):
    u = min(max(u, 0), cum[-1] - 1e-6)
    j = max(0, min(len(pl) - 2, int(np.searchsorted(cum, u, 'right')) - 1)); L = cum[j + 1] - cum[j]
    t = (u - cum[j]) / L if L > 0 else 0; tx, ty = (pl[j + 1][0] - pl[j][0]) / L, (pl[j + 1][1] - pl[j][1]) / L
    return pl[j][0] + (pl[j + 1][0] - pl[j][0]) * t, pl[j][1] + (pl[j + 1][1] - pl[j][1]) * t, tx, ty


def paste(wid, town, cat, tgt, fillmean):
    W = json.load(open(f'{INDIR}/{wid}.json')); win = [w for w in json.load(open(f'{HERE}/out/B0/windows.json'))['windows'] if w['id'] == wid][0]
    cx, cy = win['centre_m']; T = json.load(open(f'{TOWN}/{town}.json')); S, br = samples(T); tree = cKDTree(S[:, :2])
    H = 450; X0 = -H; msk_blk = obstacle_mask(W['streets'], W['reserved'], W['landmarks'], -H, -H, H, H, False)
    obst = obstacle_mask(W['streets'], W['reserved'], W['landmarks'], -H, -H, H, H, False); occ = np.zeros_like(obst); N = obst.shape[0]
    pool = [r for r in cat if r['town'] != town]; placed = []; own = 0
    st = {'yes_len': 0.0, 'nomatch_len': 0.0, 'placed_len': 0.0, 'edge_len': 0.0, 'b_pasted': 0, 'b_dropped': 0, 'runs': 0}
    for ei, e in enumerate(W['streets']):
        pl = e['pl']; cum = edge_geom(pl); L = cum[-1]; g = GROUP[e['osm']]; hw = WID[e['cls']] / 2
        for side in (1, -1):
            R = rng('paste', wid, ei, side); s = R.uniform(0, 15); st['edge_len'] += L
            while s < L - 8:
                px, py, tx, ty = at(pl, cum, s); d, k = tree.query((px + cx, py + cy)); rk = rank_of(S[k, 6], br)
                gt = TGT_ALIAS.get(g, g); tt = tgt.get(gt) or tgt['residential']; p = tt.get(f'rank{rk}')
                if p is None: p = np.mean([v for v in tt.values()])
                q = min(1.0, p / fillmean)
                if R.random() > q: s += R.uniform(20, 60); continue
                nx, ny = -ty * side, tx * side
                avail = ray(msk_blk, X0, H, px, py, nx, ny, hw + 1.0)
                cand = [r for r in pool if r['grp'] == g or (TGT_ALIAS.get(r['grp'], r['grp']) == gt and r['grp'] not in ('primary',) and r['grp'] != g and False)]
                if not cand: cand = [r for r in pool if TGT_ALIAS.get(r['grp'], r['grp']) == gt]
                cand = [r for r in cand if r['depth'] <= avail + 2.0 and s + r['len'] <= L + 10]
                cand.sort(key=lambda r: (abs(r['rank'] - rk) * 2 + abs(r['avail'] - avail) / 10 + R.random() * 0.6))
                if avail < 6 or not cand:
                    st['yes_len'] += 30; st['nomatch_len'] += 30; s += R.uniform(20, 40); continue
                best = None
                for r in cand[:30]:
                    assert r['town'] != town; ok = []; nb = 0; nd = 0
                    tmp = np.zeros_like(occ) if False else None; taken = []
                    for b in r['b']:
                        qx, qy, qtx, qty = at(pl, cum, s + b['cu']); qnx, qny = -qty * side, qtx * side
                        cxp, cyp = qx + qnx * b['cv'], qy + qny * b['cv']
                        poly = [[cxp + a * qtx + bb * qnx, cyp + a * qty + bb * qny] for a, bb in b['poly']]; nb += 1
                        if abs(cxp) > H - 5 or abs(cyp) > H - 5: nd += 1; continue
                        xs = [v[0] for v in poly]; ys = [v[1] for v in poly]; bx0, by0, bx1, by1 = min(xs), min(ys), max(xs), max(ys)
                        m = np.asarray(raster([('poly', poly, [])], math.floor(bx0 * 2) / 2, math.floor(by0 * 2) / 2, math.ceil(bx1 * 2) / 2 + res, math.ceil(by1 * 2) / 2 + res, res)) > 0
                        i0 = int((math.floor(bx0 * 2) / 2 + H) / res); j1 = int((H - math.floor(by0 * 2) / 2) / res); hh, ww = m.shape; j0 = j1 - hh
                        if i0 < 0 or j0 < 0 or i0 + ww > N or j1 > N: nd += 1; continue
                        if (m & obst[j0:j1, i0:i0 + ww]).sum() * res * res > 1.0: nd += 1; continue
                        if (m & occ[j0:j1, i0:i0 + ww]).sum() * res * res > 1.0: nd += 1; continue
                        if any((m & tm[1][j0 - tm[0][0]:j1 - tm[0][0], i0 - tm[0][1]:i0 - tm[0][1] + ww]).any() if False else False for tm in []): pass
                        ok.append((poly, m, i0, j0, j1, ww))
                    surv = len(ok) / max(nb, 1)
                    if best is None or surv > best[0] + 1e-9: best = (surv, r, ok, nb, nd)
                    if surv >= 0.9: break
                surv, r, ok, nb, nd = best
                if surv < 0.5:
                    st['yes_len'] += 30; st['nomatch_len'] += 30; s += R.uniform(20, 40); continue
                st['yes_len'] += r['len']; st['placed_len'] += r['len']; st['runs'] += 1; st['b_dropped'] += nd
                for poly, m, i0, j0, j1, ww in ok:
                    if (m & occ[j0:j1, i0:i0 + ww]).sum() * res * res > 1.0: st['b_dropped'] += 1; continue
                    occ[j0:j1, i0:i0 + ww] |= m; placed.append([[round(v[0], 2), round(v[1], 2)] for v in poly]); st['b_pasted'] += 1
                s += r['len'] + R.uniform(0, 3)
    return placed, st


def main():
    t = json.load(open(f'{HERE}/out/B0/targets.json'))['exemplar_pooled']['by_class_rank']
    tgt = {g: {rk: v['frontage_per_side_share'] for rk, v in d.items()} for g, d in t.items()}
    cat = []; ct = {}
    for n in TOWNS: c = catalogue(n); cat += c; ct[n] = c; print('catalogue', n, len(c), flush=True)
    summ = {n: {} for n in TOWNS}
    for n, c in ct.items():
        for r in c: summ[n][r['grp']] = summ[n].get(r['grp'], 0) + 1
    fillmean = float(np.mean([r['fill'] for r in cat if r['grp'] in ('residential', 'secondary', 'tertiary', 'service')]))
    wins = [w for w in json.load(open(f'{HERE}/out/B0/windows.json'))['windows'] if w['label'] == 'gen']; rep = {}
    for w in wins:
        t0 = time.time(); pl, st = paste(w['id'], w['town'], cat, tgt, fillmean); dt = time.time() - t0
        json.dump({'buildings': pl}, open(f"{ROOT}/scratch/B2-in/{w['id']}.out.json", 'w'))
        st['empty_share_no_match'] = round(st['nomatch_len'] / max(st['yes_len'], 1), 3); st['seconds'] = round(dt, 1)
        st['placed_run_towns_exclude'] = w['town']; rep[w['id']] = {k: (round(v, 1) if isinstance(v, float) else v) for k, v in st.items()}
        print(w['id'], rep[w['id']], flush=True)
    json.dump({'catalogue_runs_per_town_and_group': summ, 'run_total': len(cat), 'fillmean': round(fillmean, 3), 'panels': rep, 'leave_one_town_out': True,
               'own_town_runs_placed': 0}, open(f'{HERE}/out/B2/catalogue.json', 'w'), indent=1, sort_keys=True)


if __name__ == '__main__': main()
