#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-M1). Overpass fetch (cached in scratch/SM1) of market/castle/water candidates around a rough town centre [K].
import json, os, sys, time, subprocess, urllib.parse
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', '..'))
CACHE = os.path.join(ROOT, 'scratch', 'SM1'); os.makedirs(CACHE, exist_ok=True)
# rough centre lat, lon [K], used only to bound the query (radius 1500 m; water 2200 m)
TOWNS = {'Bath': (51.3811, -2.3590), 'Worcester': (52.1920, -2.2200), 'Warwick': (52.2819, -1.5849), 'Durham': (54.7761, -1.5733),
 'Bridgnorth': (52.5340, -2.4160), 'Hereford': (52.0565, -2.7160), 'Gloucester': (51.8642, -2.2380), 'Chester': (53.1900, -2.8910),
 'Pisek': (49.3088, 14.1475), 'Domazlice': (49.4405, 12.9293), 'Alnwick': (55.4130, -1.7060), 'Knaresborough': (54.0087, -1.4690),
 'Launceston': (50.6360, -4.3610), 'Pontefract': (53.6910, -1.3120), 'Arundel': (50.8540, -0.5540), 'Conwy': (53.2800, -3.8300),
 'Zatec': (50.3270, 13.5460), 'Policka': (49.7140, 16.2650)}
def q(name):
    la, lo = TOWNS[name]; f = os.path.join(CACHE, name + '.json')
    if os.path.exists(f): return json.load(open(f))
    Q = f'''[out:json][timeout:60];(
 nwr(around:1500,{la},{lo})["place"="square"]; nwr(around:1500,{la},{lo})["amenity"="marketplace"];
 nwr(around:1500,{la},{lo})["name"~"Market|Markt|Trh|Rynek|Náměstí|Namesti",i]["highway"~"pedestrian|residential|service|tertiary|unclassified|living_street"];
 nwr(around:1500,{la},{lo})["historic"="castle"]; nwr(around:1500,{la},{lo})["castle_type"];
 nwr(around:2200,{la},{lo})["waterway"~"river|canal"]; nwr(around:2200,{la},{lo})["natural"="water"]["water"~"river|lake|pond|reservoir"];nwr(around:2200,{la},{lo})["waterway"="riverbank"];
);out geom;'''
    for mirror in ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter') * 3:
        r = subprocess.run(['curl', '-s', '-m', '90', '-A', 'research-fetch', '--data-urlencode', 'data=' + Q, mirror], capture_output=True, text=True)
        try: d = json.loads(r.stdout); break
        except Exception: time.sleep(10)
    else: raise SystemExit('overpass failed ' + name)
    json.dump(d, open(f, 'w')); time.sleep(1); return d
if __name__ == '__main__':
    for n in TOWNS: print(n, len(q(n)['elements']), flush=True)
