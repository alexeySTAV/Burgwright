#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S-REF). Mosaics cached web-mercator tiles and resamples them into the site frame
# (x east, y north, origin = market, 0.5 m/px, +-500 m) -> ref/cache/<site>.png (gitignored). Prints window coverage.
# usage: python3 warp.py [site ...]
import math, os, sys
import numpy as np
from PIL import Image
import fetch as F
PX = 0.5


def warp(site):
    ex, tpl, z, note = F.SRC[site]; xs, ys = F.window_tiles(ex, z); d = os.path.join(F.HERE, 'cache', 'tiles', site)
    W = len(xs) * 256; H = len(ys) * 256; mos = np.zeros((H, W, 4), np.uint8); have = np.zeros((H, W), bool)
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            p = os.path.join(d, f'{z}_{x}_{y}.png')
            if os.path.exists(p) and os.path.getsize(p) > 0:
                im = np.array(Image.open(p).convert('RGBA')); mos[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = im
                have[j * 256:(j + 1) * 256, i * 256:(i + 1) * 256] = True
    n = int(2 * F.HALF / PX); g = F.site_geo(ex)
    u = (np.arange(n) + .5) * PX - F.HALF; X, Y = np.meshgrid(u, u[::-1])
    lo = np.vectorize(lambda a, b: g(a, b)[0])(X[0:1, :], Y[0:1, :])[0] if False else None
    # flat projection is linear in x,y: evaluate lon/lat on the axes
    lon = np.array([g(a, 0)[0] for a in u]); lat = np.array([g(0, b)[1] for b in u[::-1]])
    n_ = 2 ** z
    tx = (lon + 180) / 360 * n_; ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n_
    px = np.clip(((tx - xs[0]) * 256).astype(int), 0, W - 1); py = np.clip(((ty - ys[0]) * 256).astype(int), 0, H - 1)
    out = mos[py[:, None], px[None, :]]; cov = have[py[:, None], px[None, :]] & (out[..., 3] > 0)
    rgb = out[..., :3].astype(float) * (out[..., 3:4] / 255.) + 255 * (1 - out[..., 3:4] / 255.)
    rgb[~cov] = (200, 200, 200)
    Image.fromarray(rgb.astype(np.uint8)).save(os.path.join(F.HERE, 'cache', site + '.png'))
    return cov.mean()


if __name__ == '__main__':
    for s in (sys.argv[1:] or F.SRC):
        print(s, 'coverage %.1f%%' % (100 * warp(s)), flush=True)
