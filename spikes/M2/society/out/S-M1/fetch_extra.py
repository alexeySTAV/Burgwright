#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-M1). Second pass: named market squares missed by the generic query; merged into scratch/SM1/<town>.json (once).
import json, os, subprocess, time, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fetch_osm as F
NAMES = {'Hereford': 'High Town|Commercial Street|Broad Street', 'Conwy': 'Lancaster Square|Castle Street|High Street', 'Arundel': 'Market Square|High Street|Maltravers', 'Launceston': 'Broad Street|Church Street|Southgate Place|Market House|Westgate Street',
         'Bath': 'Market|Abbey Churchyard|Abbey Green|Cheap Street|Upper Borough Walls|Orange Grove', 'Gloucester': 'Westgate Street|Southgate Street|Northgate Street', 'Worcester': 'The Cross|High Street|Broad Street'}
for t, rx in NAMES.items():
    f = os.path.join(F.CACHE, t + '.json'); d = json.load(open(f))
    if d.get('extra'): continue
    la, lo = F.TOWNS[t]; Q = f'[out:json][timeout:60];nwr(around:1000,{la},{lo})["name"~"^({rx})$"]["highway"];out geom;'
    for m in ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter') * 3:
        r = subprocess.run(['curl', '-s', '-m', '90', '-A', 'research-fetch', '--data-urlencode', 'data=' + Q, m], capture_output=True, text=True)
        try: x = json.loads(r.stdout); break
        except Exception: time.sleep(10)
    else: print('fail', t); continue
    d['elements'] += x['elements']; d['extra'] = 1; json.dump(d, open(f, 'w')); print(t, len(x['elements']), flush=True); time.sleep(1)
