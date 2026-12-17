#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-DEM). Copernicus GLO-30 DEM (public AWS bucket) -> 8 m height grid per site in the site frame.
# usage: python3 dem.py [site ...]   writes cache/dem/<site>.bin (float32 LE, row-major, row j = y0+8j, col i = x0+8i), dem_index.json,
# cache/dem/<site>.png (hillshade + water + entries; gitignored). Own TIFF decoder (deflate + float predictor 3); numpy + PIL only.
import json, math, os, sys, time, urllib.request, zlib
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
sys.path.insert(0, HERE); import fetch as F
UA = {'User-Agent': 'Mozilla/5.0 (compatible; research-fetch)'}
CACHE = os.path.join(HERE, 'cache', 'dem'); os.makedirs(os.path.join(CACHE, 'tiles'), exist_ok=True)
REAL = os.path.join(ROOT, 'spikes', 'M2', 'realdata')
DEV = ['CeskyKrumlov', 'KutnaHora', 'Ludlow', 'Prachatice', 'Salisbury', 'Shrewsbury', 'Stamford', 'SteinamRhein', 'Tabor', 'Totnes', 'York']
POOL = ['Beverley', 'Freistadt', 'Richmond', 'Telc']
EXTRACT = {'York': 'York-wide'}
HALF, CELL = 800.0, 8.0
BASE = 'https://copernicus-dem-30m.s3.amazonaws.com/%s/%s.tif'

def tid(lat, lon):
    return 'Copernicus_DSM_COG_10_%s%02d_00_%s%03d_00_DEM' % ('N' if lat >= 0 else 'S', abs(math.floor(lat)), 'E' if lon >= 0 else 'W', abs(math.floor(lon)))

def getfile(t):
    p = os.path.join(CACHE, 'tiles', t + '.tif')
    if not os.path.exists(p):
        d = urllib.request.urlopen(urllib.request.Request(BASE % (t, t), headers=UA), timeout=120).read(); open(p, 'wb').write(d); time.sleep(0.2)
    return p

TILES = {}
def tile(t):
    if t in TILES: return TILES[t]
    im = Image.open(getfile(t)); tg = im.tag_v2; W, H = im.size; tw, th = tg[322], tg[323]
    offs, cnts = tg[324], tg[325]; raw = open(im.fp.name, 'rb'); A = np.zeros((H, W), np.float32)
    nx = (W + tw - 1) // tw
    for k, (o, c) in enumerate(zip(offs, cnts)):
        raw.seek(o); b = np.frombuffer(zlib.decompress(raw.read(c)), np.uint8).reshape(th, tw * 4)
        b = np.cumsum(b.astype(np.uint32), axis=1).astype(np.uint8)          # predictor 3: byte-wise delta along the row
        b = b.reshape(th, 4, tw).transpose(0, 2, 1)                         # planes MSB..LSB -> big-endian float
        f = np.ascontiguousarray(b).view('>f4').reshape(th, tw).astype(np.float32)
        r, c0 = (k // nx) * th, (k % nx) * tw; h, w = min(th, H - r), min(tw, W - c0); A[r:r + h, c0:c0 + w] = f[:h, :w]
    sx, sy = tg[33550][0], tg[33550][1]; lon0, lat0 = tg[33922][3], tg[33922][4]
    TILES[t] = (A, lon0, lat0, sx, sy); return TILES[t]

def sample(lon, lat, t):
    A, lon0, lat0, sx, sy = tile(t); H, W = A.shape
    u = (lon - lon0) / sx - 0.5; v = (lat0 - lat) / sy - 0.5
    i0 = np.clip(np.floor(u).astype(int), 0, W - 2); j0 = np.clip(np.floor(v).astype(int), 0, H - 2)
    fu = np.clip(u - i0, 0, 1); fv = np.clip(v - j0, 0, 1)
    return A[j0, i0] * (1 - fu) * (1 - fv) + A[j0, i0 + 1] * fu * (1 - fv) + A[j0 + 1, i0] * (1 - fu) * fv + A[j0 + 1, i0 + 1] * fu * fv

def geo(name):
    T = F.O.load_town(EXTRACT.get(name, name)); la0, lo0 = T['latlon0']; mx, my = T['market']
    kx = 111320 * math.cos(math.radians(la0)); ky = 110540
    return lambda x, y: (lo0 + (x + mx) / kx, la0 + (y + my) / ky)

def build(name):
    sf = os.path.join(REAL, 'pool' if name in POOL else 'sites', name + '.json'); S = json.load(open(sf)); g = geo(name)
    global HALF; HALF = float(S.get('half_m', 800.0))   # S10a: per-site box half-size
    bc = S.get('box_center', [0, 0]); n = int(2 * HALF / CELL) + 1; xs = bc[0] - HALF + CELL * np.arange(n); ys = bc[1] - HALF + CELL * np.arange(n); H = np.zeros((n, n), np.float32); ids = set()   # S9b1: grid centred on box_center (amendment 53)
    for j in range(n):
        ll = np.array([g(x, ys[j]) for x in xs]); lon, lat = ll[:, 0], ll[:, 1]
        tl = np.array([tid(a, b) for a, b in zip(lat, lon)])
        for t in sorted(set(tl)):
            m = tl == t; H[j, m] = sample(lon[m], lat[m], t); ids.add(t)
    H.tofile(os.path.join(CACHE, name + '.bin'))
    # river check: mean height on river centrelines (lines only, resampled each 8 m) vs median over the box
    def h(x, y):
        i = min(n - 1, max(0, round((x - bc[0] + HALF) / CELL))); j = min(n - 1, max(0, round((y - bc[1] + HALF) / CELL))); return float(H[j, i])
    rv = []
    for r in S['water']['rivers']:
        if r.get('kind') == 'stream': pass
        p = r['pl']
        for a, b in zip(p, p[1:]):
            L = math.dist(a, b)
            for k in range(max(1, int(L / CELL))):
                t = k / max(1, int(L / CELL)); x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                if abs(x - bc[0]) <= HALF and abs(y - bc[1]) <= HALF: rv.append(h(x, y))
    med = float(np.median(H)); rm = float(np.mean(rv)) if rv else None
    c = float(np.mean(H[int(n / 2) - 3:int(n / 2) + 4, int(n / 2) - 3:int(n / 2) + 4]))
    hillshade(name, H, S, n, bc)
    return {'site': name, 'bounds': [bc[0] - HALF, bc[1] - HALF, bc[0] + HALF, bc[1] + HALF], 'box_center': bc, 'cell': CELL, 'nx': n, 'ny': n, 'min': round(float(H.min()), 1), 'max': round(float(H.max()), 1),
            'median': round(med, 1), 'river_mean': None if rm is None else round(rm, 1), 'river_samples': len(rv), 'centre': round(c, 1),
            'river_minus_median': None if rm is None else round(rm - med, 1), 'river_minus_centre': None if rm is None else round(rm - c, 1), 'tiles': sorted(ids)}

def hillshade(name, H, S, n, bc=(0, 0)):
    z = H.astype(float); gy, gx = np.gradient(z, CELL)  # rows = y north
    az, al = math.radians(315), math.radians(45); sl = np.arctan(np.hypot(gx, gy)); asp = np.arctan2(gx, -gy)
    hs = np.clip(np.sin(al) * np.cos(sl) + np.cos(al) * np.sin(sl) * np.cos(az - asp), 0, 1)
    im = Image.fromarray((hs * 255).astype(np.uint8)[::-1]).convert('RGB').resize((n * 2, n * 2)); d = ImageDraw.Draw(im)
    px = lambda p: ((p[0] - bc[0] + HALF) / CELL * 2, (bc[1] + HALF - p[1]) / CELL * 2)
    for r in S['water']['rivers']: d.line([px(p) for p in r['pl']], fill=(0, 80, 255), width=2)
    for w in S['water']['polygons']: d.line([px(p) for p in w['ring']], fill=(0, 160, 255), width=1)
    for e in S['entries']: x, y = px(e['point']); d.ellipse([x - 4, y - 4, x + 4, y + 4], outline=(255, 0, 0), width=2)
    x, y = px((0, 0)); d.line([x - 5, y, x + 5, y], fill=(255, 0, 255)); d.line([x, y - 5, x, y + 5], fill=(255, 0, 255))
    im.save(os.path.join(CACHE, name + '.png'))

if __name__ == '__main__':
    ip = os.path.join(HERE, 'dem_index.json'); idx = json.load(open(ip)) if os.path.exists(ip) else {}
    for nm in (sys.argv[1:] or DEV + POOL):
        r = build(nm); idx[nm] = r; print(nm, {k: r[k] for k in ('min', 'max', 'median', 'centre', 'river_mean', 'river_minus_median', 'river_minus_centre')}, flush=True)
    json.dump({k: idx[k] for k in sorted(idx)}, open(ip, 'w'), indent=1)
