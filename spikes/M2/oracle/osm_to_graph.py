#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O1, v2 for B0). OSM extracts -> per-town data (streets with OSM class, buildings,
# reserved land, landmarks, market), the window catalogue (out/B0/windows.json) and per-window inputs.
# All OSM-derived geometry goes to scratch/ (gitignored). Data (c) OpenStreetMap contributors (ODbL), spike use only.
# Usage: osm_to_graph.py            (towns, windows, window inputs, o1 inputs)
import json, math, re, os, sys
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SCR = os.path.join(ROOT, 'scratch')
OUT = os.path.join(SCR, 'oracle-in'); TOWN = os.path.join(OUT, 'town')
for d in (OUT, TOWN): os.makedirs(d, exist_ok=True)
CROP, MARGIN = 600, 150
HALF = CROP / 2 + MARGIN
TOWNS = ['Alnwick', 'Ludlow', 'Salisbury', 'York', 'Shrewsbury', 'Stamford']
EXEMPLAR = ['Alnwick', 'Ludlow']
DRAW = {  # OSM highway -> draw class (main, street, lane, path)
    'primary': 'main', 'secondary': 'main', 'tertiary': 'main', 'trunk': 'main', 'primary_link': 'main', 'secondary_link': 'main', 'tertiary_link': 'main',
    'residential': 'street', 'unclassified': 'street', 'living_street': 'street', 'pedestrian': 'street', 'road': 'street',
    'service': 'lane', 'track': 'lane',
    'footway': 'path', 'path': 'path', 'steps': 'path', 'cycleway': 'path', 'bridleway': 'path'}
GROUP = {'primary': 'primary', 'trunk': 'primary', 'primary_link': 'primary', 'secondary': 'secondary', 'secondary_link': 'secondary',
         'tertiary': 'tertiary', 'tertiary_link': 'tertiary', 'residential': 'residential', 'unclassified': 'residential',
         'living_street': 'residential', 'road': 'residential', 'pedestrian': 'pedestrian', 'service': 'service', 'track': 'path',
         'footway': 'footway', 'steps': 'footway', 'path': 'path', 'cycleway': 'path', 'bridleway': 'path'}
WID = {'main': 8.5, 'street': 6.5, 'lane': 3.5, 'path': 2.0}
WATERLINE = {'river': 10.0, 'canal': 6.0, 'stream': 2.5}
LM_BUILDING = {'church', 'cathedral', 'chapel', 'abbey', 'monastery', 'temple', 'mosque', 'synagogue', 'castle', 'keep', 'townhall', 'market_hall'}


def reserved_kind(t):
    if t.get('historic') in ('castle', 'fort') or t.get('castle_type'): return 'castle'
    if t.get('amenity') == 'place_of_worship' or t.get('building') in ('church', 'cathedral', 'chapel', 'abbey', 'monastery'): return 'worship'
    if t.get('landuse') in ('cemetery', 'religious') or t.get('amenity') == 'grave_yard': return 'yard'
    if t.get('amenity') == 'marketplace': return 'market'
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') == 'reservoir': return 'water'
    if t.get('leisure') == 'garden' and (t.get('garden:type') == 'residential' or t.get('access') in ('private', 'no')): return None
    if t.get('leisure') in ('park', 'garden', 'recreation_ground', 'common', 'nature_reserve', 'golf_course') or t.get('landuse') in ('village_green', 'recreation_ground', 'allotments'): return 'green'
    return None


def landmark_kind(t):
    if t.get('amenity') == 'place_of_worship' or t.get('building') in ('church', 'cathedral', 'chapel', 'abbey', 'monastery', 'temple', 'mosque', 'synagogue'): return 'worship'
    if t.get('building') in ('castle', 'keep') or (t.get('historic') in ('castle', 'fort') and 'building' in t): return 'castle'
    if t.get('amenity') in ('townhall', 'market_hall') or t.get('building') in ('townhall', 'market_hall'): return 'hall'
    return None


def area(p): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2
def cen(p): return (sum(v[0] for v in p) / len(p), sum(v[1] for v in p) / len(p))


def pip(pt, ring):
    x, y = pt; c = False; n = len(ring)
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c


def join_rings(ways):
    pool = [list(w) for w in ways if len(w) > 1]; rings = []
    while pool:
        cur = pool.pop(0)
        while cur[0] != cur[-1]:
            for i, w in enumerate(pool):
                if w[0] == cur[-1]: cur += w[1:]
                elif w[-1] == cur[-1]: cur += w[::-1][1:]
                elif w[-1] == cur[0]: cur = w[:-1] + cur
                elif w[0] == cur[0]: cur = w[::-1][:-1] + cur
                else: continue
                pool.pop(i); break
            else: break
        if cur[0] == cur[-1] and len(cur) >= 4: rings.append(cur)
    return rings


def load_town(name):
    root = ET.parse(os.path.join(SCR, 'osm-ref', name + '.osm')).getroot()
    b = root.find('bounds')
    lat0 = (float(b.get('minlat')) + float(b.get('maxlat'))) / 2; lon0 = (float(b.get('minlon')) + float(b.get('maxlon'))) / 2
    kx = 111320 * math.cos(math.radians(lat0)); ky = 110540
    P = lambda n: (round((float(n.get('lon')) - lon0) * kx, 2), round((float(n.get('lat')) - lat0) * ky, 2))
    nodes = {n.get('id'): P(n) for n in root.iter('node')}
    bx = [(float(b.get('minlon')) - lon0) * kx, (float(b.get('maxlon')) - lon0) * kx]; by = [(float(b.get('minlat')) - lat0) * ky, (float(b.get('maxlat')) - lat0) * ky]
    ways = {}
    for w in root.iter('way'):
        ways[w.get('id')] = ({x.get('k'): x.get('v') for x in w.findall('tag')}, [r.get('ref') for r in w.findall('nd') if r.get('ref') in nodes])
    inb = lambda p: bx[0] - 5 <= p[0] <= bx[1] + 5 and by[0] - 5 <= p[1] <= by[1] + 5
    streets, blds, reserved, lms = [], [], [], []
    for wid in sorted(ways, key=int):
        t, ids = ways[wid]
        if len(ids) < 2: continue
        pts = [nodes[i] for i in ids]
        if not any(inb(p) for p in pts): continue
        hw = t.get('highway'); closed = ids[0] == ids[-1] and len(ids) >= 4
        if hw and t.get('area') != 'yes':
            if t.get('footway') in ('sidewalk', 'crossing') or t.get('service') in ('driveway', 'parking_aisle', 'drive-through') or t.get('tunnel') in ('yes', 'culvert') or hw not in DRAW: continue
            streets.append({'osm': hw, 'cls': DRAW[hw], 'pl': [list(p) for p in pts], 'ids': ids})
            continue
        if t.get('waterway') in WATERLINE and t.get('tunnel') not in ('yes', 'culvert'):
            reserved.append({'kind': 'water', 'line': [list(p) for p in pts], 'w': WATERLINE[t['waterway']]}); continue
        if not closed: continue
        ring = [list(p) for p in pts[:-1]]
        if 'building' in t:
            lk = landmark_kind(t)
            if lk: lms.append({'kind': lk, 'p': ring})
            else: blds.append(ring)
        k = reserved_kind(t)
        if k and not ('building' in t and k != 'worship'): reserved.append({'kind': k, 'poly': ring, 'holes': []})
    for r in root.iter('relation'):
        t = {x.get('k'): x.get('v') for x in r.findall('tag')}
        if t.get('type') != 'multipolygon': continue
        k = reserved_kind(t)
        if not k or 'building' in t: continue
        mem = lambda role: [[nodes[i] for i in ways[m.get('ref')][1]] for m in r.findall('member') if m.get('type') == 'way' and m.get('role') == role and m.get('ref') in ways]
        id_mem = lambda role: [ways[m.get('ref')][1] for m in r.findall('member') if m.get('type') == 'way' and m.get('role') == role and m.get('ref') in ways]
        outs = [[nodes[i] for i in rg[:-1]] for rg in join_rings(id_mem('outer'))]
        ins = [[nodes[i] for i in rg[:-1]] for rg in join_rings(id_mem('inner'))]
        for o in outs:
            if not any(inb(p) for p in o): continue
            reserved.append({'kind': k, 'poly': [list(p) for p in o], 'holes': [[list(p) for p in h] for h in ins if pip(h[0], o)]})
    # market point: marketplace area, else hall landmark, else worship landmark nearest the building centroid
    allb = [cen(b) for b in blds if abs(cen(b)[0]) < 600 and abs(cen(b)[1]) < 600]
    mc = (sum(c[0] for c in allb) / len(allb), sum(c[1] for c in allb) / len(allb))
    cand = [cen(r['poly']) for r in reserved if r['kind'] == 'market' and 'poly' in r] or [cen(l['p']) for l in lms if l['kind'] == 'hall'] or [cen(l['p']) for l in lms if l['kind'] == 'worship'] or [mc]
    mk = min(cand, key=lambda c: math.hypot(c[0] - mc[0], c[1] - mc[1]))
    return {'name': name, 'bounds': [round(bx[0], 1), round(by[0], 1), round(bx[1], 1), round(by[1], 1)], 'latlon0': [lat0, lon0], 'streets': streets,
            'buildings': blds, 'reserved': reserved, 'landmarks': lms, 'market': [round(mk[0], 1), round(mk[1], 1)]}


def raster(shapes, x0, y0, x1, y1, res=1.0):
    """shapes: list of ('poly', ring, holes) | ('line', pts, width). Returns PIL 'L' mask (y up flipped) of the box at res m/px."""
    W, H = int((x1 - x0) / res), int((y1 - y0) / res)
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    f = lambda p: ((p[0] - x0) / res, (y1 - p[1]) / res)
    for s in shapes:
        if s[0] == 'poly':
            d.polygon([f(p) for p in s[1]], fill=255)
            for h in s[2]: d.polygon([f(p) for p in h], fill=0)
        else:
            pts = [f(p) for p in s[1]]; w = max(1, int(round(s[2] / res)))
            d.line(pts, fill=255, width=w, joint='curve')
            for p in pts: d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=255)
    return im


def reserved_shapes(rs): return [('poly', r['poly'], r['holes']) if 'poly' in r else ('line', r['line'], r['w']) for r in rs]


def window_input(T, cx, cy, half=HALF):
    """town data cut to a window centred (cx, cy), translated so the centre is the origin."""
    sh = lambda p: [round(p[0] - cx, 2), round(p[1] - cy, 2)]
    ins = lambda p, h: abs(p[0]) <= h and abs(p[1]) <= h
    streets = []
    for s in T['streets']:
        run = []
        for p in s['pl']:
            q = sh(p)
            if ins(q, half): run.append(q)
            else:
                if len(run) > 1: streets.append({'osm': s['osm'], 'cls': s['cls'], 'pl': run})
                run = []
        if len(run) > 1: streets.append({'osm': s['osm'], 'cls': s['cls'], 'pl': run})
    near = lambda ring, h: any(ins(p, h) for p in ring)
    reserved = []
    for r in T['reserved']:
        if 'poly' in r:
            o = [sh(p) for p in r['poly']]
            if min(p[0] for p in o) <= half and max(p[0] for p in o) >= -half and min(p[1] for p in o) <= half and max(p[1] for p in o) >= -half:
                reserved.append({'kind': r['kind'], 'poly': o, 'holes': [[sh(p) for p in h] for h in r['holes']]})
        else:
            l = [sh(p) for p in r['line']]
            if any(ins(p, half) for p in l): reserved.append({'kind': r['kind'], 'line': l, 'w': r['w']})
    lms = [{'kind': l['kind'], 'p': [sh(p) for p in l['p']]} for l in T['landmarks'] if near([sh(p) for p in l['p']], CROP / 2 + 30)]
    rsh = reserved_shapes(reserved)
    # ordinary real buildings: drop those whose centre lies on reserved land (same rule the generated panels obey by construction)
    blds, dropped = [], 0
    rp = [r for r in reserved if 'poly' in r]
    for b in T['buildings']:
        q = [sh(p) for p in b]
        if not near(q, CROP / 2 + 30): continue
        c = cen(q)
        if any(pip(c, r['poly']) and not any(pip(c, h) for h in r['holes']) for r in rp): dropped += 1; continue
        blds.append(q)
    return {'streets': streets, 'buildings': blds, 'reserved': reserved, 'landmarks': lms, 'market': sh(T['market']), 'dropped_on_reserved': dropped}


def crop_stats(W):
    m = raster(reserved_shapes(W['reserved']), -300, -300, 300, 300)
    res = sum(1 for v in m.getdata() if v)
    lm = sum(area(l['p']) for l in W['landmarks'] if abs(cen(l['p'])[0]) <= 300 and abs(cen(l['p'])[1]) <= 300)
    cover = sum(area(b) for b in W['buildings'] if abs(cen(b)[0]) <= 300 and abs(cen(b)[1]) <= 300) / 360000
    return {'reserved_m2': res, 'landmark_m2': round(lm), 'cover': round(cover, 3), 'n_buildings': sum(1 for b in W['buildings'] if abs(cen(b)[0]) <= 300 and abs(cen(b)[1]) <= 300), 'n_landmarks': len(W['landmarks'])}


def pick(T, n):
    """greedy windows: score = building cover near the core; window must contain the core point or lie within 150 m of it."""
    x0, y0, x1, y1 = T['bounds']; marg = 80 if (x1 - x0) > 1000 else 0
    cs = [(x, y) for x in range(int(x0 + 300 + marg + 9) // 20 * 20, int(x1 - 300 - marg), 20) for y in range(int(y0 + 300 + marg + 9) // 20 * 20, int(y1 - 300 - marg), 20)]
    if not cs: cs = [(0, 0)]
    bm = raster([('poly', b, []) for b in T['buildings']], x0, y0, x1, y1, 4.0)
    import numpy as np
    A = (np.asarray(bm) > 0).astype(float); Wd, Hd = A.shape[1], A.shape[0]
    mx, my = T['market']
    def score(c):
        i0, i1 = int((c[0] - 300 - x0) / 4), int((c[0] + 300 - x0) / 4); j0, j1 = int((y1 - c[1] - 300) / 4), int((y1 - c[1] + 300) / 4)
        cov = A[max(j0, 0):j1, max(i0, 0):i1].mean()
        d = max(abs(mx - c[0]) - 300, abs(my - c[1]) - 300, 0)
        return (min(cov / 0.28, 1) * 0.6 + max(0, 1 - d / 300) * 0.4) - (10 if d > 150 else 0) - (5 if cov < 0.1 else 0)
    chosen = []
    for _ in range(n):
        ok = [c for c in cs if all(max(0, 600 - abs(c[0] - o[0])) * max(0, 600 - abs(c[1] - o[1])) / 360000 <= 0.30 for o in chosen)]
        if not ok: break
        chosen.append(max(ok, key=lambda c: (round(score(c), 6), -c[0], -c[1])))
    return chosen


def ovl(a, b): return max(0, 600 - abs(a[0] - b[0])) * max(0, 600 - abs(a[1] - b[1])) / 360000


# (town, which, label, sheet): which = index of pick() result (0 = best core window)
PLAN = [('Alnwick', 0, 'real', 1), ('Salisbury', 0, 'real', 1), ('York', 0, 'real', 1),
        ('Ludlow', 1, 'real', 2), ('Shrewsbury', 0, 'real', 2), ('Stamford', 1, 'real', 2),
        ('Alnwick', 1, 'gen', None), ('Ludlow', 0, 'gen', None), ('Salisbury', 1, 'gen', None), ('Shrewsbury', 1, 'gen', None), ('Stamford', 0, 'gen', None)]


def main():
    towns = {}
    for n in TOWNS:
        T = load_town(n); towns[n] = T
        json.dump(T, open(f'{TOWN}/{n}.json', 'w'))
        print(n, 'streets', len(T['streets']), 'bld', len(T['buildings']), 'reserved', len(T['reserved']), 'landmarks', len(T['landmarks']), 'market', T['market'])
    picks = {n: pick(towns[n], 2) for n in TOWNS}
    wins = []
    cnt = {}
    for town, which, label, sheet in PLAN:
        c = picks[town][which]; cnt[(label, sheet)] = cnt.get((label, sheet), 0) + 1
        wid = f'{town}-{which + 1}'
        W = window_input(towns[town], c[0], c[1]); st = crop_stats(W)
        json.dump(W, open(f'{OUT}/{wid}.json', 'w'))
        wins.append({'id': wid, 'town': town, 'centre_m': list(c), 'centre_latlon': [round(towns[town]['latlon0'][0] + c[1] / 110540, 5), round(towns[town]['latlon0'][1] + c[0] / (111320 * math.cos(math.radians(towns[town]['latlon0'][0]))), 5)],
                     'size_m': CROP, 'label': label, 'sheet': sheet, 'held_out': town not in EXEMPLAR, **st, 'dropped_real_on_reserved': W['dropped_on_reserved']})
    # rules
    mx = 0.0
    for a in wins:
        for b in wins:
            if a['label'] == 'real' and b['label'] == 'gen' and a['town'] == b['town']:
                mx = max(mx, ovl(a['centre_m'], b['centre_m']))
    chk = {'real_per_sheet': {s: sum(1 for w in wins if w['label'] == 'real' and w['sheet'] == s) for s in (1, 2)}, 'gen': sum(1 for w in wins if w['label'] == 'gen'),
           'gen_held_out': sum(1 for w in wins if w['label'] == 'gen' and w['held_out']), 'max_real_gen_overlap': round(mx, 3), 'distinct': len({w['id'] for w in wins}) == 11}
    os.makedirs(f'{HERE}/out/B0', exist_ok=True)
    json.dump({'windows': wins, 'checks': chk, 'overpass_fetched': open(f'{SCR}/osm-ref/QUERIES.txt').read().splitlines()}, open(f'{HERE}/out/B0/windows.json', 'w'), indent=1, sort_keys=True)
    print(json.dumps(chk))
    # O1 panels (centre windows, same crops as O1)
    for t in ('Alnwick', 'Ludlow', 'Salisbury'):
        json.dump(window_input(towns[t], 0, 0), open(f'{OUT}/o1-{t}.json', 'w'))
    for d in (w2c(), f3c()): json.dump(d, open(f"{OUT}/{d['name']}.json", 'w'))


def w2c():
    g = json.load(open(os.path.join(ROOT, 'spikes/M2/wfc-fabric/out/W2c/graph-town-s0.json')))
    return {'streets': [{'osm': None, 'cls': 'main' if s['role'] == 'route' else s['cls'], 'pl': s['pl']} for s in g['streets']], 'buildings': [], 'reserved': [], 'landmarks': [], 'market': [0, 0], 'name': 'W2c'}


def f3c():
    txt = open(os.path.join(ROOT, 'spikes/M2/frontage-first/out/F3c/town-s0.svg')).read()
    cl = {'5.2': 'lane', '7.7': 'street', '9.7': 'main'}; st = []
    for m in re.finditer(r'<path d="([^"]*)" fill="none" stroke="#6b5d47" stroke-width="([\d.]+)"', txt):
        nums = [float(x) for x in re.findall(r'-?\d+\.?\d*', m.group(1))]
        pl = [[nums[i], nums[i + 1]] for i in range(0, len(nums) - 1, 2)]
        if len(pl) > 1: st.append({'osm': None, 'cls': cl[m.group(2)], 'pl': pl})
    return {'streets': st, 'buildings': [], 'reserved': [], 'landmarks': [], 'market': [0, 0], 'name': 'F3c'}


if __name__ == '__main__': main()
