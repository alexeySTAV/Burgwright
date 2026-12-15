#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O1). Street graphs (+ OSM building footprints for the real panels)
# into scratch/oracle-in/*.json (gitignored: OSM-derived geometry is never committed).
# Data (c) OpenStreetMap contributors (ODbL), spike use only.
import json, math, re, sys, os
import xml.etree.ElementTree as ET
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
OUT = os.path.join(ROOT, 'scratch', 'oracle-in'); os.makedirs(OUT, exist_ok=True)
CROP, MARGIN = 600, 150
HALF = CROP / 2 + MARGIN
MAIN = {'primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link'}
STREET = {'residential', 'unclassified', 'living_street', 'pedestrian', 'road'}
LANE = {'service', 'footway', 'path', 'steps', 'track', 'cycleway', 'bridleway'}

def osm(name):
    root = ET.parse(os.path.join(ROOT, 'scratch', 'osm-ref', name + '.osm')).getroot()
    b = root.find('bounds')
    lat0 = (float(b.get('minlat')) + float(b.get('maxlat'))) / 2
    lon0 = (float(b.get('minlon')) + float(b.get('maxlon'))) / 2
    kx = 111320 * math.cos(math.radians(lat0)); ky = 110540
    nodes = {n.get('id'): (round((float(n.get('lon')) - lon0) * kx, 2), round((float(n.get('lat')) - lat0) * ky, 2)) for n in root.iter('node')}
    streets, blds = [], []
    inside = lambda p, h: abs(p[0]) <= h and abs(p[1]) <= h
    for w in root.iter('way'):
        t = {x.get('k'): x.get('v') for x in w.findall('tag')}
        pts = [nodes[r.get('ref')] for r in w.findall('nd') if r.get('ref') in nodes]
        if len(pts) < 2: continue
        hw = t.get('highway')
        if hw and t.get('area') != 'yes':
            if t.get('footway') in ('sidewalk', 'crossing') or t.get('service') in ('driveway', 'parking_aisle', 'drive-through') or t.get('tunnel') in ('yes', 'culvert'): continue
            cls = 'main' if hw in MAIN else 'street' if hw in STREET else ('path' if hw in ('footway', 'path', 'steps', 'cycleway', 'bridleway') else 'lane') if hw in LANE else None
            if cls is None: continue
            run = []
            for p in pts:
                if inside(p, HALF): run.append(p)
                else:
                    if len(run) > 1: streets.append({'cls': cls, 'pl': run})
                    run = []
            if len(run) > 1: streets.append({'cls': cls, 'pl': run})
        elif 'building' in t and len(pts) >= 4 and pts[0] == pts[-1]:
            if any(inside(p, CROP / 2 + 30) for p in pts): blds.append(pts[:-1])
    return {'name': name, 'streets': streets, 'buildings': blds}

def w2c():
    g = json.load(open(os.path.join(ROOT, 'spikes/M2/wfc-fabric/out/W2c/graph-town-s0.json')))
    return {'name': 'W2c', 'streets': [{'cls': 'main' if s['role'] == 'route' else s['cls'], 'pl': s['pl']} for s in g['streets']], 'buildings': None}

def f3c():
    # no graph JSON exists for F3c: take the street centre-lines from the svg (casing paths, stroke #6b5d47)
    txt = open(os.path.join(ROOT, 'spikes/M2/frontage-first/out/F3c/town-s0.svg')).read()
    cl = {'5.2': 'lane', '7.7': 'street', '9.7': 'main'}
    st = []
    for m in re.finditer(r'<path d="([^"]*)" fill="none" stroke="#6b5d47" stroke-width="([\d.]+)"', txt):
        nums = [float(x) for x in re.findall(r'-?\d+\.?\d*', m.group(1))]
        pl = [[nums[i], nums[i + 1]] for i in range(0, len(nums) - 1, 2)]
        if len(pl) > 1: st.append({'cls': cl[m.group(2)], 'pl': pl})
    return {'name': 'F3c', 'streets': st, 'buildings': None}

for d in [osm('Alnwick'), osm('Ludlow'), osm('Salisbury'), w2c(), f3c()]:
    json.dump(d, open(os.path.join(OUT, d['name'] + '.json'), 'w'))
    print(d['name'], len(d['streets']), 'streets', len(d['buildings'] or []), 'buildings')
