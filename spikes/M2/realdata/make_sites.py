#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/restart R0). Builds site JSONs (contract: sites/README.md) from the C1 OSM extracts in scratch/osm-ref,
# reading them with spikes/M2/oracle/osm_to_graph.load_town. Data (c) OpenStreetMap contributors (ODbL), spike use only.
# Usage: make_sites.py   -> sites/<11 source towns>.json, pool/<4 pool towns>.json
import json, math, os, sys
import xml.etree.ElementTree as ET
import numpy as np
from scipy import ndimage
from scipy.spatial import ConvexHull
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes', 'M2', 'oracle'))
import osm_to_graph as O

SOURCE = ['Ludlow', 'Salisbury', 'York', 'Shrewsbury', 'Stamford', 'Totnes', 'CeskyKrumlov', 'Tabor', 'Prachatice', 'KutnaHora', 'SteinamRhein']
POOL = ['Beverley', 'Richmond', 'Telc', 'Freistadt']
# approximate population c. 1930 (1931 census or national census of 1930/31), recalled by the author, not verified: +-25 %
POP = {'Ludlow': 5800, 'Salisbury': 26000, 'York': 84000, 'Shrewsbury': 32000, 'Stamford': 9000, 'Totnes': 4500, 'CeskyKrumlov': 8000,
       'Tabor': 19000, 'Prachatice': 6000, 'KutnaHora': 15500, 'SteinamRhein': 2100,
       'Beverley': 15000, 'Richmond': 5500, 'Telc': 4300, 'Freistadt': 6000}
MAIN = {'primary', 'secondary', 'trunk', 'primary_link', 'secondary_link'}
STREETC = {'tertiary', 'tertiary_link'}
CELL, DENS, CLIP = 50, 0.10, 600
BOX = 690          # extracts are 1.4 km squares: the ring must fit inside


def sh(o):
    return lambda p: [round(p[0] - o[0], 1), round(p[1] - o[1], 1)]


def extent(T, o, CLIP=CLIP, cells_out=None):
    """dense building fabric near the centre -> polygon (convex hull of the grid cells of the component holding the centre).
    CLIP = half-width of the grid window (600 m for built_extent_1930; the extract's half-width for built_extent_uncapped, amendment 53).
    cells_out (a list) receives the component's cell centres."""
    n = 2 * CLIP // CELL; cov = np.zeros((n, n))
    for b in T['buildings']:
        a = O.area(b)
        if a < 15: continue
        c = O.cen(b); i = int((c[0] - o[0] + CLIP) // CELL); j = int((c[1] - o[1] + CLIP) // CELL)
        if 0 <= i < n and 0 <= j < n: cov[i, j] += a / CELL ** 2
    m = ndimage.binary_closing(cov >= DENS, iterations=2); m = ndimage.binary_fill_holes(m)
    lab, k = ndimage.label(m)
    if k == 0: return None
    cx = n // 2
    near = [(abs(i - cx) + abs(j - cx), l) for l in range(1, k + 1) for i, j in [tuple(np.argwhere(lab == l)[np.argmin(np.abs(np.argwhere(lab == l) - cx).sum(1))])]]
    l = min(near)[1]; cells = np.argwhere(lab == l)
    pts = np.array([[(i + dx) * CELL - CLIP, (j + dy) * CELL - CLIP] for i, j in cells for dx in (0, 1) for dy in (0, 1)], float)
    if cells_out is not None: cells_out.extend([[(i + .5) * CELL - CLIP, (j + .5) * CELL - CLIP] for i, j in cells])
    h = ConvexHull(pts); poly = [[round(float(x), 1), round(float(y), 1)] for x, y in pts[h.vertices][::-1]]
    return poly, len(cells) * CELL ** 2


def own_pass(name, T, o):
    """bridges and fords from the raw OSM (load_town drops the tags)."""
    root = ET.parse(os.path.join(ROOT, 'scratch', 'osm-ref', name + '.osm')).getroot()
    b = root.find('bounds'); lat0 = (float(b.get('minlat')) + float(b.get('maxlat'))) / 2; lon0 = (float(b.get('minlon')) + float(b.get('maxlon'))) / 2
    kx = 111320 * math.cos(math.radians(lat0)); ky = 110540
    P = lambda n: (round((float(n.get('lon')) - lon0) * kx, 2) - o[0], round((float(n.get('lat')) - lat0) * ky, 2) - o[1])
    nodes, ford_nodes = {}, []
    for n in root.iter('node'):
        nodes[n.get('id')] = P(n)
        for t in n.findall('tag'):
            if (t.get('k') == 'ford' and t.get('v') == 'yes') or (t.get('k') == 'highway' and t.get('v') == 'ford'): ford_nodes.append(nodes[n.get('id')])
    out = []
    for w in root.iter('way'):
        t = {x.get('k'): x.get('v') for x in w.findall('tag')}; hw = t.get('highway')
        if hw not in O.DRAW or O.DRAW[hw] == 'path': continue
        br = t.get('bridge') not in (None, 'no') and t.get('bridge') != 'no'
        fd = t.get('ford') == 'yes' or hw == 'ford'
        if not (br or fd): continue
        pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
        if len(pts) < 2: continue
        L = sum(math.dist(a, c) for a, c in zip(pts, pts[1:])); half = L / 2; acc = 0
        for a, c in zip(pts, pts[1:]):
            s = math.dist(a, c)
            if acc + s >= half:
                f = (half - acc) / s if s else 0; mid = (a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f); brg = math.degrees(math.atan2(c[0] - a[0], c[1] - a[1])) % 180; break
            acc += s
        out.append({'kind': 'bridge' if br else 'ford', 'point': [round(mid[0], 1), round(mid[1], 1)], 'bearing_deg': round(brg), 'road_class': O.DRAW[hw], 'length_m': round(L)})
    for p in ford_nodes: out.append({'kind': 'ford', 'point': [round(p[0], 1), round(p[1], 1)], 'bearing_deg': None, 'road_class': None, 'length_m': None})
    return out


def entries(T, o, rho):
    S = sh(o); res = []
    ws = [(s, 'main' if s['osm'] in MAIN else 'street') for s in T['streets'] if s['osm'] in MAIN | STREETC]
    par = {}
    def f(x):
        par.setdefault(x, x)
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    allst = [s for s in T['streets'] if O.DRAW[s['osm']] != 'path']   # connectivity through every non-path street
    for s in allst:
        for p in s['pl'][1:]: par[f(tuple(p))] = f(tuple(s['pl'][0]))
    dmin = {}
    for s in allst:
        for p in s['pl']:
            r = f(tuple(p)); dmin[r] = min(dmin.get(r, 1e9), math.hypot(p[0] - o[0], p[1] - o[1]))
    for s, c in ws:
        if dmin[f(tuple(s['pl'][0]))] > 0.5 * rho: continue   # component must reach inside half the ring
        pl = [S(p) for p in s['pl']]
        for a, b in zip(pl, pl[1:]):
            da, db = math.hypot(*a), math.hypot(*b)
            if (da - rho) * (db - rho) >= 0 or da == db: continue
            # solve |a + t(b-a)| = rho
            dx, dy = b[0] - a[0], b[1] - a[1]; A = dx * dx + dy * dy; B = 2 * (a[0] * dx + a[1] * dy); C = a[0] ** 2 + a[1] ** 2 - rho * rho
            disc = B * B - 4 * A * C
            if disc < 0: continue
            for t in ((-B - math.sqrt(disc)) / (2 * A), (-B + math.sqrt(disc)) / (2 * A)):
                if 0 <= t <= 1:
                    p = (a[0] + t * dx, a[1] + t * dy); inw = (-dx, -dy) if db > da else (dx, dy)
                    res.append({'point': [round(p[0], 1), round(p[1], 1)], 'bearing_deg': round(math.degrees(math.atan2(inw[0], inw[1])) % 360), 'class': c, 'osm': s['osm']})
    res.sort(key=lambda e: (e['class'] != 'main', e['point']))
    keep = []
    for e in res:
        if all(math.dist(e['point'], k['point']) > 60 for k in keep): keep.append(e)
    keep.sort(key=lambda e: (math.degrees(math.atan2(e['point'][0], e['point'][1])) % 360))
    for e in keep: e.pop('osm')
    return keep


SRC = {'York': 'York-wide'}   # the C1 York extract is only 660 m square: re-fetched 1.5 km square around the same market (Overpass, 2026-12-16)


def add_uncapped(name, outdir):
    """amendment 53 (S9a): patch built_extent_uncapped into an existing site JSON (same proxy, no 600 m clip, within the extract)."""
    T = O.load_town(SRC.get(name, name)); o = T['market']; bx = T['bounds']
    clip = int(min(o[0] - bx[0], bx[2] - o[0], o[1] - bx[1], bx[3] - o[1]) // CELL * CELL)
    cells = []; poly, area = extent(T, o, clip, cells)
    p = f'{outdir}/{name}.json'; site = json.load(open(p))
    site['built_extent_uncapped'] = {'polygon': poly, 'area_m2': int(area), 'radius_m': round(math.sqrt(area / math.pi)), 'clip_m': clip,
        'cells_xy': [[round(a, 1), round(b, 1)] for a, b in cells], 'cell_m': CELL,
        'source': 'same proxy as built_extent_1930 without the 600 m clip: grid window = the extract (half-width clip_m), cells_xy = centres of the component cells (frame origin = real market)'}
    json.dump(site, open(p, 'w'), indent=1, sort_keys=True)
    print(f"{name:13s} clip {clip} capped {site['built_extent_1930']['area_m2']} uncapped {int(area)} cells {len(cells)}")


def make(name, outdir, pool):
    T = O.load_town(SRC.get(name, name)); o = T['market']; S = sh(o)
    ex = extent(T, o)
    poly, area = ex; R = math.sqrt(area / math.pi); bx = T['bounds']; box = min(o[0] - bx[0], bx[2] - o[0], o[1] - bx[1], bx[3] - o[1]) - 10; rho = float(round(min(1.5 * R, box), 0))
    water = {'rivers': [{'pl': [S(p) for p in r['line']], 'width': r['w'], 'kind': {10.0: 'river', 6.0: 'canal', 2.5: 'stream'}[r['w']]} for r in T['reserved'] if r['kind'] == 'water' and 'line' in r],
             'polygons': [{'ring': [S(p) for p in r['poly']], 'holes': [[S(p) for p in h] for h in r['holes']]} for r in T['reserved'] if r['kind'] == 'water' and 'poly' in r]}
    cr = [c for c in own_pass(SRC.get(name, name), T, o) if math.hypot(*c['point']) <= rho]
    cr.sort(key=lambda c: (c['kind'], c['point']))
    ent = entries(T, o, rho)
    site = {'name': name, 'frame': 'metres, x east, y north, origin = the real market point (town centre); no terrain',
            'population': POP[name], 'population_source': 'approximate c. 1930 census figure recalled by the author, +-25 %, unverified',
            'built_extent_1930': {'polygon': poly, 'area_m2': int(area), 'radius_m': round(R), 'source': 'proxy: dense present-day OSM building fabric (>= 10 % footprint cover in 50 m cells, closed, component at the centre, within 600 m), convex hull'},
            'ring_radius_m': rho, 'ring_source': 'min(1.5 x built radius, distance from the centre to the nearest edge of the OSM extract minus 10 m)',
            'entries': ent, 'crossings': cr, 'water': water,
            'osm_source': f'scratch/osm-ref/{SRC.get(name, name)}.osm (c) OpenStreetMap contributors (ODbL), spike use only'}
    if pool: site['held_out'] = True
    json.dump(site, open(f'{outdir}/{name}.json', 'w'), indent=1, sort_keys=True)
    print(f"{name:13s} box {box:4.0f} pop {POP[name]:6d} R {R:4.0f} ring {rho:4.0f} entries {len(ent)} (main {sum(e['class']=='main' for e in ent)}) crossings {len(cr)} rivers {len(water['rivers'])} polys {len(water['polygons'])}")


def make_bc(name, outdir, pool):
    """amendment 53 (S9b1): re-extract around box_center. Frame origin stays the real market; built_extent_* copied from the existing JSON; ring, entries, crossings, water re-derived from the 2 km extract centred on box_center."""
    import fetch_bc as FB
    p = f'{outdir}/{name}.json'; old = json.load(open(p))
    op = f'{HERE}/out/S9b1/orig/{name}.json'   # pre-S9b1 site JSON (origin-centred extract), kept for old -> new reports and reruns
    if os.path.exists(op): old = json.load(open(op))
    else: os.makedirs(os.path.dirname(op), exist_ok=True); json.dump(old, open(op, 'w'), indent=1, sort_keys=True)
    T0 = O.load_town(SRC.get(name, name)); la0, lo0 = T0['latlon0']; mk = T0['market']
    T = O.load_town(name + '-bc'); lb, lob = T['latlon0']
    kx0 = 111320 * math.cos(math.radians(la0)); ky = 110540; kxb = 111320 * math.cos(math.radians(lb))
    o = [(lo0 + mk[0] / kx0 - lob) * kxb, (la0 + mk[1] / ky - lb) * ky]     # real market in the new extract's frame
    (bcx, bcy), ang = FB.box_center(name); c = [o[0] + bcx, o[1] + bcy]; bx = T['bounds']
    box = min(c[0] - bx[0], bx[2] - c[0], c[1] - bx[1], bx[3] - c[1]) - 10; R = old['built_extent_1930']['radius_m']; rho = float(round(min(1.5 * R, box), 0))
    S = sh(o)
    water = {'rivers': [{'pl': [S(q) for q in r['line']], 'width': r['w'], 'kind': {10.0: 'river', 6.0: 'canal', 2.5: 'stream'}[r['w']]} for r in T['reserved'] if r['kind'] == 'water' and 'line' in r],
             'polygons': [{'ring': [S(q) for q in r['poly']], 'holes': [[S(q) for q in h] for h in r['holes']]} for r in T['reserved'] if r['kind'] == 'water' and 'poly' in r]}
    cr = []
    for x in own_pass(name + '-bc', T, o):
        if math.hypot(x['point'][0] - bcx, x['point'][1] - bcy) <= rho: cr.append(x)
    cr.sort(key=lambda x: (x['kind'], x['point']))
    ent = entries(T, c, rho)
    for e in ent: e['point'] = [round(e['point'][0] + bcx, 1), round(e['point'][1] + bcy, 1)]   # entries() works in the ring-centred frame; shift back to the market frame
    site = dict(old); site.update({'box_center': [bcx, bcy], 'box_center_source': f'origin + 300 m, bearing {ang} deg clockwise from north = 360 x (first 4 bytes of sha256(site name) / 2^32); sim box = box_center +-800 m',
        'ring_radius_m': rho, 'ring_source': 'min(1.5 x built radius, distance from box_center to the nearest edge of the OSM extract minus 10 m); ring centred on box_center',
        'entries': ent, 'crossings': cr, 'water': water, 'extract_half_m': 1000,
        'osm_source': f'scratch/osm-ref/{name}-bc.osm, 2 km square around box_center (c) OpenStreetMap contributors (ODbL), spike use only'})
    site['frame'] = 'metres, x east, y north, origin = the real market point (town centre); no terrain; box_center is 300 m away (amendment 53)'
    json.dump(site, open(p, 'w'), indent=1, sort_keys=True)
    print(f"{name:13s} bc ({bcx:6.1f},{bcy:6.1f}) ring {rho:4.0f} entries {len(old['entries'])} -> {len(ent)} crossings {len(old['crossings'])} -> {len(cr)} origin-to-edge {box + 10 - 300:.0f}")
    return old, site


# ---- amendment 54 (S10a): per-site box half-size ----
ENG = {'Ludlow', 'Salisbury', 'York', 'Shrewsbury', 'Stamford', 'Totnes', 'Beverley', 'Richmond'}
def m2pp(name):
    """1930 gross m2/person by nation x size class (docs/research/sim-society-m2pp-1930.md); mirrors params.toml [gate] m2pp_*."""
    p = POP[name]
    if name in ENG: return 140 if p < 10000 else 120 if p < 30000 else 100
    return 120 if p < 8000 else 100
def half_for(name):
    r = math.sqrt(POP[name] * m2pp(name) / math.pi)
    return max(800, int(math.ceil((300 + r + 200) / 100.0)) * 100)


def make_half(name, outdir, pool):
    """S10a: set half_m; where half > 800 re-extract (half + 100 m square, scratch/osm-ref/<name>-bh.osm) around the unchanged box_center and
    re-derive ring (same rule), entries, crossings, water. built_extent_* and box_center are kept."""
    import fetch_bc as FB, xml.etree.ElementTree as ET
    p = f'{outdir}/{name}.json'; old = json.load(open(p)); op = f'{HERE}/out/S10a/orig/{name}.json'
    if os.path.exists(op): old = json.load(open(op))
    else: os.makedirs(os.path.dirname(op), exist_ok=True); json.dump(old, open(op, 'w'), indent=1, sort_keys=True)
    hf = half_for(name); site = dict(old); site['half_m'] = hf
    site['half_source'] = 'max(800, 300 + r_1930 + 200 m, up to 100 m); r_1930 = sqrt(pop1930 x m2pp(size class)/pi), amendment 54'
    if hf > 800:
        out = f'{ROOT}/scratch/osm-ref/{name}-bh.osm'
        T0 = O.load_town(SRC.get(name, name)); la0, lo0 = T0['latlon0']; mk = T0['market']
        kx0 = 111320 * math.cos(math.radians(la0)); ky = 110540; (bcx, bcy), ang = FB.box_center(name)
        lat = la0 + (mk[1] + bcy) / ky; lon = lo0 + (mk[0] + bcx) / kx0; hb = hf + 100.0; dl, dn = hb / ky, hb / kx0
        if not (os.path.exists(out) and os.path.getsize(out) > 10000):
            trees = FB.get((lon - dn, lat - dl, lon + dn, lat + dl)); root = ET.Element('osm', version='0.6')
            ET.SubElement(root, 'bounds', minlat='%.7f' % (lat - dl), minlon='%.7f' % (lon - dn), maxlat='%.7f' % (lat + dl), maxlon='%.7f' % (lon + dn))
            seen = set()
            for kind in ('node', 'way', 'relation'):
                for t in trees:
                    for e in t.findall(kind):
                        k = (kind, e.get('id'))
                        if k not in seen: seen.add(k); root.append(e)
            ET.ElementTree(root).write(out, encoding='utf-8', xml_declaration=True)
        T = O.load_town(name + '-bh'); lb, lob = T['latlon0']; kxb = 111320 * math.cos(math.radians(lb))
        o = [(lo0 + mk[0] / kx0 - lob) * kxb, (la0 + mk[1] / ky - lb) * ky]; c = [o[0] + bcx, o[1] + bcy]; bx = T['bounds']
        edge = min(c[0] - bx[0], bx[2] - c[0], c[1] - bx[1], bx[3] - c[1]) - 10; R = old['built_extent_1930']['radius_m']; rho = float(round(min(1.5 * R, edge), 0))
        S = sh(o)
        water = {'rivers': [{'pl': [S(q) for q in r['line']], 'width': r['w'], 'kind': {10.0: 'river', 6.0: 'canal', 2.5: 'stream'}[r['w']]} for r in T['reserved'] if r['kind'] == 'water' and 'line' in r],
                 'polygons': [{'ring': [S(q) for q in r['poly']], 'holes': [[S(q) for q in h] for h in r['holes']]} for r in T['reserved'] if r['kind'] == 'water' and 'poly' in r]}
        cr = [x for x in own_pass(name + '-bh', T, o) if math.hypot(x['point'][0] - bcx, x['point'][1] - bcy) <= rho]
        cr.sort(key=lambda x: (x['kind'], x['point']))
        ent = entries(T, c, rho)
        for e in ent: e['point'] = [round(e['point'][0] + bcx, 1), round(e['point'][1] + bcy, 1)]
        site.update({'ring_radius_m': rho, 'entries': ent, 'crossings': cr, 'water': water, 'extract_half_m': hb,
            'osm_source': f'scratch/osm-ref/{name}-bh.osm, square of half-width {hb:.0f} m around box_center (c) OpenStreetMap contributors (ODbL), spike use only'})
    json.dump(site, open(p, 'w'), indent=1, sort_keys=True)
    print(f"{name:13s} half {hf} ring {old['ring_radius_m']:.0f} -> {site['ring_radius_m']:.0f} entries {len(old['entries'])} -> {len(site['entries'])} crossings {len(old['crossings'])} -> {len(site['crossings'])}", flush=True)


if __name__ == '__main__':
    if '--half' in sys.argv:
        names = [a for a in sys.argv[1:] if not a.startswith('--')]
        for n in SOURCE:
            if not names or n in names: make_half(n, f'{HERE}/sites', False)
        for n in POOL:
            if not names or n in names: make_half(n, f'{HERE}/pool', True)
        sys.exit(0)
    if '--bc' in sys.argv:
        for n in SOURCE: make_bc(n, f'{HERE}/sites', False)
        for n in POOL: make_bc(n, f'{HERE}/pool', True)
        sys.exit(0)
    if '--uncapped' in sys.argv:
        for n in SOURCE: add_uncapped(n, f'{HERE}/sites')
        for n in POOL: add_uncapped(n, f'{HERE}/pool')
        sys.exit(0)
    for n in SOURCE: make(n, f'{HERE}/sites', False)
    for n in POOL: make(n, f'{HERE}/pool', True)
