#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-M1). Reads sel.tsv (town, kind, market OSM ref, castle OSM ref) + cached Overpass json (scratch/SM1);
# canals excluded (not the river). market height above nearest water (S9c definition: rings 15..600 m step 15, 24 bearings, first wet point; wet = within 8 m of OSM river/canal/water edge or inside a water polygon)
# on Copernicus GLO-30 via ref/dem.py; castle-to-market centroid distance in metres. Writes results.tsv. usage: python3 measure.py
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes', 'M2', 'society', 'ref')); import dem as D
CACHE = os.path.join(ROOT, 'scratch', 'SM1')
def pts(e):   # list of (lat, lon) of an element's geometry
    if e['type'] == 'node': return [(e['lat'], e['lon'])]
    if e['type'] == 'way': return [(p['lat'], p['lon']) for p in e['geometry']]
    return [(p['lat'], p['lon']) for m in e['members'] if m.get('geometry') for p in m['geometry']]
def cen(e): p = pts(e); return (sum(a for a, b in p) / len(p), sum(b for a, b in p) / len(p))
def H(town, la, lo):
    t = D.tid(la, lo); return float(D.sample(np.array([lo]), np.array([la]), t)[0])
def run():
    out = ['town\tkind\tmarket_ref\tmarket_lat\tmarket_lon\tcastle_ref\tcastle_lat\tcastle_lon\tcastle_market_m\tmarket_h_m\twater_dist_m\tn_water_pts\tnote']
    for l in open(os.path.join(HERE, 'sel.tsv')).read().splitlines()[1:]:
        if not l.strip() or l.startswith('#'): continue
        town, kind, mref, cref, note = (l.split('\t') + [''] * 5)[:5]
        els = {e['type'][0] + str(e['id']): e for e in json.load(open(os.path.join(CACHE, town + '.json')))['elements']}
        mla, mlo = cen(els[mref]); kx = 111320 * math.cos(math.radians(mla)); ky = 110540
        loc = lambda la, lo: ((lo - mlo) * kx, (la - mla) * ky)
        cla = clo = cd = ''
        if cref and cref in els: cla, clo = cen(els[cref]); x, y = loc(cla, clo); cd = '%.0f' % math.hypot(x, y)
        wl = []; polys = []
        for e in els.values():
            g = e.get('tags', {})
            if e['type'] == 'way' and (g.get('waterway') in ('river', 'riverbank') or (g.get('natural') == 'water' and g.get('water') in ('river', 'lake', 'reservoir', 'pond'))):
                p = [loc(a['lat'], a['lon']) for a in e['geometry']]
                for a, b in zip(p, p[1:]):
                    n = max(1, int(math.dist(a, b) / 5))
                    wl += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]
                if g.get('waterway') != 'river' and p[0] == p[-1] and len(p) > 3: polys.append(np.array(p))
        W = np.array(wl) if wl else np.zeros((0, 2))
        def inside(q, P):
            x, y = q; c = False
            for (x1, y1), (x2, y2) in zip(P, P[1:]):
                if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
            return c
        def wet(q): return len(W) and (np.min(np.hypot(W[:, 0] - q[0], W[:, 1] - q[1])) <= 8 or any(inside(q, P) for P in polys))
        h0 = H(town, mla, mlo); hh = wd = ''
        if wet((0, 0)): hh, wd = 0.0, 0.0
        else:
            done = False
            for r in np.arange(15.0, 601, 15.0):
                for k in range(24):
                    a = k * math.pi / 12; q = (r * math.cos(a), r * math.sin(a))
                    if wet(q): hh = h0 - H(town, mla + q[1] / ky, mlo + q[0] / kx); wd = r; done = True; break
                if done: break
        out.append('\t'.join(str(v) for v in (town, kind, mref, '%.5f' % mla, '%.5f' % mlo, cref, cla if cla == '' else '%.5f' % cla, clo if clo == '' else '%.5f' % clo, cd, hh if hh == '' else '%.1f' % hh, wd, len(W), note)))
    open(os.path.join(HERE, 'results.tsv'), 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
if __name__ == '__main__': run()
