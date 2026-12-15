#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original. Spike Y1 (throwaway): armature from the C1 OSM extracts + era-sheet renderer.
# Usage: y_armature.py arm            -> out/Y1/armatures/<town>.json (4 source + 4 pool towns)
#        y_armature.py render <town>  -> out/Y1/era-<town>.png from scratch/y1/<town>-<year>.json
import json, math, os, sys
import xml.etree.ElementTree as ET
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes', 'M2', 'oracle'))
import osm_to_graph as O
TAGD = os.environ.get('Y_TAG', 'Y1')  # Y2a: Y_TAG=Y2a reads scratch/y2a, writes out/Y2a
OUT = os.path.join(HERE, 'out', TAGD); SCR = os.path.join(ROOT, 'scratch', TAGD.lower() if TAGD != 'Y1' else 'y1')
os.makedirs(os.path.join(HERE, 'out', 'Y1', 'armatures'), exist_ok=True); os.makedirs(OUT, exist_ok=True); os.makedirs(SCR, exist_ok=True)
SOURCE = ['Ludlow', 'Salisbury', 'York', 'Shrewsbury']
POOL = ['Beverley', 'Richmond', 'Telc', 'Freistadt']
CLS = {'primary': 'main', 'secondary': 'main', 'trunk': 'main', 'primary_link': 'main', 'secondary_link': 'main',
       'tertiary': 'street', 'tertiary_link': 'street'}
BRIDGE_OK = {'residential', 'unclassified', 'living_street', 'pedestrian', 'road'}
YEARS = [1250, 1600, 1850, 1930]

def streets_of(name, mk):
    HALF = 700
    root = ET.parse(os.path.join(ROOT, 'scratch', 'osm-ref', name + '.osm')).getroot()
    b = root.find('bounds')
    lat0 = (float(b.get('minlat')) + float(b.get('maxlat'))) / 2; lon0 = (float(b.get('minlon')) + float(b.get('maxlon'))) / 2
    kx = 111320 * math.cos(math.radians(lat0)); ky = 110540
    nodes = {n.get('id'): (round((float(n.get('lon')) - lon0) * kx, 2), round((float(n.get('lat')) - lat0) * ky, 2)) for n in root.iter('node')}
    ways = []
    for w in root.iter('way'):
        t = {x.get('k'): x.get('v') for x in w.findall('tag')}; hw = t.get('highway')
        if not hw or t.get('area') == 'yes' or t.get('tunnel') in ('yes', 'culvert', 'building_passage'): continue
        br = t.get('bridge') not in (None, 'no')
        if hw not in CLS and not (br and hw in BRIDGE_OK): continue
        ids = [r.get('ref') for r in w.findall('nd') if r.get('ref') in nodes]
        run = []
        for i in ids:
            p = nodes[i]
            if abs(p[0] - mk[0]) <= HALF and abs(p[1] - mk[1]) <= HALF: run.append(i)
            else:
                if len(run) >= 2: ways.append((int(w.get('id')), hw, br, run))
                run = []
        if len(run) >= 2: ways.append((int(w.get('id')), hw, br, run))
    ways.sort()
    use = {}
    for _, _, _, ids in ways:
        for i in ids: use[i] = use.get(i, 0) + 1
    edges = []
    for wid, hw, br, ids in ways:
        cur = [ids[0]]
        for i in ids[1:]:
            cur.append(i)
            if use[i] >= 2 or i == ids[-1]:
                if len(cur) >= 2 and cur[0] != cur[-1] or len(cur) > 3:
                    edges.append({'osm': hw, 'cls': CLS.get(hw, 'street'), 'bridge': br, 'way': wid, 'path': [list(nodes[k]) for k in cur]})
                cur = [i]
    return edges

def dist_market(path, m):
    best = 1e18
    for a, b in zip(path, path[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dy) / L))
        best = min(best, math.hypot(a[0] + t * dx - m[0], a[1] + t * dy - m[1]))
    return best

def since_of(e, m):
    # spike-side dating: distance of the edge's nearest point to the market, rings 300/550/800 m; through routes one ring earlier
    d = dist_market(e['path'], m) - (300 if e['osm'] in ('primary', 'secondary', 'trunk') else 0)
    return 1100 if d < 300 else 1600 if d < 550 else 1850 if d < 800 else 1930

def build(name):
    T = O.load_town(name); m = T['market']
    edges = streets_of(name, m)
    for i, e in enumerate(edges):
        e['id'] = f'{name}-{i:04d}'; e['since'] = since_of(e, m)
    keep = {'water', 'market', 'castle', 'worship'}
    res = []
    for r in T['reserved']:
        if r['kind'] not in keep: continue
        if 'poly' in r: res.append({'kind': r['kind'], 'poly': {'outer': r['poly'], 'holes': r['holes']}})
        else: res.append({'kind': r['kind'], 'line': r['line'], 'width': r['w']})
    lms = [{'kind': l['kind'], 'footprint': l['p']} for l in T['landmarks'] if l['kind'] in ('worship', 'castle')]
    return {'name': name, 'bounds': T['bounds'], 'market': m, 'edges': edges, 'reserved': res, 'landmarks': lms}

def arm():
    for n in SOURCE + POOL:
        A = build(n)
        from collections import Counter
        print(n, len(A['edges']), dict(Counter(e['osm'] for e in A['edges'])), 'bridges', sum(e['bridge'] for e in A['edges']), 'since', dict(Counter(e['since'] for e in A['edges'])), 'res', len(A['reserved']), 'lm', len(A['landmarks']))
        json.dump(A, open(os.path.join(OUT, 'armatures', n + '.json'), 'w'), sort_keys=True, separators=(',', ':'))

def render(name):
    from PIL import Image, ImageDraw
    A = json.load(open(os.path.join(HERE, 'out', 'Y1', 'armatures', name + '.json')))
    mx, my = A['market']; H = 550; S = 0.42; W = int(2 * H * S)
    sheet = Image.new('RGB', (2 * W + 6, 2 * W + 6), 'white')
    for k, y in enumerate(YEARS):
        St = json.load(open(os.path.join(SCR, f'{name}-{y}.json')))
        im = Image.new('RGB', (W, W), (250, 248, 242)); d = ImageDraw.Draw(im)
        f = lambda p: ((p[0] - mx + H) * S, (my + H - p[1]) * S)
        for r in A['reserved']:
            if r['kind'] == 'water':
                if 'line' in r: d.line([f(p) for p in r['line']], fill=(170, 200, 230), width=max(1, int(r['width'] * S)))
                else: d.polygon([f(p) for p in r['poly']['outer']], fill=(170, 200, 230))
        if St.get('market'): d.polygon([f(q) for q in St['market']['outer']], fill=(214, 206, 190))
        for p in St['plots']: d.polygon([f(q) for q in p['ring']], fill=(232, 222, 205), outline=(200, 185, 160))
        for e in St['edges']:
            if e['cls'] == 'market': continue
            w = {'main': 3, 'street': 2, 'lane': 2, 'path': 1}.get(e['cls'], 2)
            col = (150, 90, 40) if e['bridge'] else {'path': (200, 60, 60), 'lane': (60, 90, 190)}.get(e['cls'], (90, 90, 90)) if os.environ.get('Y_COLOR') else (90, 90, 90)
            d.line([f(q) for q in e['path']], fill=col, width=w)
        for b in St['buildings']: d.polygon([f(q) for q in b['ring']], fill=(70, 60, 60))
        for l in A['landmarks']: d.polygon([f(q) for q in l['footprint']], fill=(160, 40, 40))
        d.text((6, 4), f'{name} {y}  e{len(St["edges"])} p{len(St["plots"])} b{len(St["buildings"])}', fill=(0, 0, 0))
        sheet.paste(im, ((k % 2) * (W + 6), (k // 2) * (W + 6)))
    sheet.save(os.path.join(OUT, f'era-{name}.png'))

if __name__ == '__main__':
    if sys.argv[1] == 'arm': arm()
    else:
        for n in sys.argv[2:]: render(n)
