#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-REF). Downloads public historic-map tiles for the 11 development sites into
# ref/cache/tiles/<site>/ (gitignored, internal comparison only; never commit or redistribute the images).
# usage: python3 fetch.py [site ...]     (default: all English sites + Stein am Rhein)
import math, os, sys, time, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'spikes', 'M2', 'oracle'))
import osm_to_graph as O
UA = {'User-Agent': 'Mozilla/5.0 (compatible; research-fetch)'}
NLS = 'https://mapseries-tilesets.s3.amazonaws.com/%s/{z}/{x}/{y}.png'
SWT = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.hiks-siegfried/default/%s/3857/{z}/{x}/{y}.png'
# site -> (extract name, tile url template, zoom, layer note)
SRC = {
 'Ludlow': ('Ludlow', NLS % '25_inch/Shrop_Derby', 18, 'NLS OS 25-inch Shropshire (+Derbyshire) 1st ed.'),
 'Shrewsbury': ('Shrewsbury', NLS % '25_inch/Shrop_Derby', 18, 'NLS OS 25-inch Shropshire (+Derbyshire) 1st ed.'),
 'Salisbury': ('Salisbury', NLS % 'town_england/Salisbury', 18, 'NLS OS 1:500 town plan Salisbury'),
 'Stamford': ('Stamford', NLS % '25_inch/lincolnshire', 18, 'NLS OS 25-inch Lincolnshire'),
 'Totnes': ('Totnes', NLS % 'town_england/devon_towns', 18, 'NLS OS 1:500 Devon towns'),
 'York': ('York-wide', NLS % '25_inch/yorkshire', 18, 'NLS OS 25-inch Yorkshire'),
 'SteinamRhein': ('SteinamRhein', SWT % '1890', 17, 'swisstopo Siegfriedkarte 1:25000, edition 1890'),
}
HALF = 500.0   # window half-width, m, in the site frame


def site_geo(name):
    """site frame (x east, y north, origin = market) -> lon/lat, using the same flat projection as make_sites.py."""
    T = O.load_town(name); la0, lo0 = T['latlon0']; mx, my = T['market']
    kx = 111320 * math.cos(math.radians(la0)); ky = 110540
    return lambda x, y: (lo0 + (x + mx) / kx, la0 + (y + my) / ky)


def tile_of(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def window_tiles(name, z):
    g = site_geo(name); pts = [g(x, y) for x in (-HALF, HALF) for y in (-HALF, HALF)]
    t = [tile_of(lo, la, z) for lo, la in pts]
    return range(int(min(a for a, b in t)), int(max(a for a, b in t)) + 1), range(int(min(b for a, b in t)), int(max(b for a, b in t)) + 1)


def get(url, path):
    if os.path.exists(path): return os.path.getsize(path) > 0
    try:
        d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()
    except urllib.error.HTTPError:
        d = b''
    open(path, 'wb').write(d); time.sleep(0.05)
    return len(d) > 0


if __name__ == '__main__':
    for site in (sys.argv[1:] or SRC):
        ex, tpl, z, note = SRC[site]
        xs, ys = window_tiles(ex, z); d = os.path.join(HERE, 'cache', 'tiles', site); os.makedirs(d, exist_ok=True)
        ok = sum(get(tpl.format(z=z, x=x, y=y), os.path.join(d, f'{z}_{x}_{y}.png')) for x in xs for y in ys)
        print(site, note, 'z', z, 'tiles', len(xs) * len(ys), 'present', ok, flush=True)
