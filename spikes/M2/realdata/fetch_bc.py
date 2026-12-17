#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S9b1). Fetches a 2 km square OSM extract around each site's box_center into scratch/osm-ref/<site>-bc.osm.
# Data (c) OpenStreetMap contributors (ODbL), spike use only.
import math, os, sys, time, subprocess, hashlib
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, HERE); import make_sites as M
HALFB = 1000.0
def box_center(name):
    """origin + 300 m in direction theta = 2 pi * (first 4 bytes of sha256(site name) / 2^32); x east, y north, theta clockwise from north."""
    h = int.from_bytes(hashlib.sha256(name.encode()).digest()[:4], 'big') / 2 ** 32; th = 2 * math.pi * h
    return (round(300 * math.sin(th), 1), round(300 * math.cos(th), 1)), round(math.degrees(th), 1)
API = 'https://api.openstreetmap.org/api/0.6/map?bbox=%.6f,%.6f,%.6f,%.6f'   # Overpass mirrors were down 2026-12-17: tile the OSM API map call (<= 50000 nodes per call)
import xml.etree.ElementTree as ET
def get(bb, depth=0):
    r = subprocess.run(['curl', '-sS', '-m', '100', '-A', 'Mozilla/5.0 (compatible; research-fetch)', API % bb], capture_output=True)
    d = r.stdout
    if b'<osm' in d[:300]: return [ET.fromstring(d)]
    if depth < 3 and (b'too many nodes' in d or b'50000' in d or b'limit' in d.lower()):
        x0, y0, x1, y1 = bb; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        return sum([get(b, depth + 1) for b in [(x0, y0, mx, my), (mx, y0, x1, my), (x0, my, mx, y1), (mx, my, x1, y1)]], [])
    raise RuntimeError(d[:200])
if __name__ == '__main__':
    for n in sys.argv[1:] or M.SOURCE + M.POOL:
        out = f'{ROOT}/scratch/osm-ref/{n}-bc.osm'
        if os.path.exists(out) and os.path.getsize(out) > 10000: continue
        T = M.O.load_town(M.SRC.get(n, n)); la0, lo0 = T['latlon0']; mx, my = T['market']; kx = 111320 * math.cos(math.radians(la0)); ky = 110540
        (bx, by), _ = box_center(n); lat = la0 + (my + by) / ky; lon = lo0 + (mx + bx) / kx
        dl, dn = HALFB / ky, HALFB / kx
        # the bounds element: exact requested box (tiles are merged below)
        trees = get((lon - dn, lat - dl, lon + dn, lat + dl))
        root = ET.Element('osm', version='0.6'); ET.SubElement(root, 'bounds', minlat='%.7f' % (lat - dl), minlon='%.7f' % (lon - dn), maxlat='%.7f' % (lat + dl), maxlon='%.7f' % (lon + dn))
        seen = set()
        for kind in ('node', 'way', 'relation'):
            for t in trees:
                for e in t.findall(kind):
                    k = (kind, e.get('id'))
                    if k in seen: continue
                    seen.add(k); root.append(e)
        ET.ElementTree(root).write(out, encoding='utf-8', xml_declaration=True); print(n, 'ok', os.path.getsize(out), len(trees), 'tiles', flush=True); time.sleep(2)
