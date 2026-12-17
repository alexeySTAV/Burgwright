#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/society S10a). Mirrors society/src/gate.jl site_nulls (offsets from the frame origin = real market), old (out/S10a/orig) vs new site JSONs.
import json, math, os, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', '..')
S = ['CeskyKrumlov','KutnaHora','Ludlow','Prachatice','Salisbury','Shrewsbury','Stamford','SteinamRhein','Tabor','Totnes','York','Beverley','Freistadt','Richmond','Telc']
def nulls(d):
    E = [(e['point'][0], e['point'][1], e['bearing_deg']) for e in d['entries']]; ec = np.mean([[e[0], e[1]] for e in E], 0)
    C = [c['point'] for c in d['crossings']]; cx = min(C, key=lambda c: math.dist(c, ec)) if C else (float('nan'),) * 2
    A = np.zeros((2, 2)); b = np.zeros(2)
    for x, y, br in E:
        u = np.array([math.sin(math.radians(br)), math.cos(math.radians(br))]); P = np.eye(2) - np.outer(u, u); A += P; b += P @ [x, y]
    ray = np.linalg.solve(A, b) if abs(np.linalg.det(A)) > 1e-6 else (float('nan'),) * 2
    return len(E), len(C), ec, cx, ray
rows = ['site\tbox_center_x\tbox_center_y\thalf_m_new\tring_m_old\tring_m_new\tn_entries_old\tn_entries_new\tn_crossings_old\tn_crossings_new\tnull_ec_old\tnull_ec_new\tnull_crossing_old\tnull_crossing_new\tnull_ray_old\tnull_ray_new\tec_new_from_box_center\tec_centroid_x_new\tec_centroid_y_new']
f = lambda p: round(math.hypot(*p), 1)
for n in S:
    new = json.load(open(f'{R}/{"pool" if n in ("Beverley","Freistadt","Richmond","Telc") else "sites"}/{n}.json')); old = json.load(open(f'{H}/orig/{n}.json'))
    a = nulls(old); b = nulls(new); bc = new['box_center']
    rows.append('\t'.join(map(str, [n, bc[0], bc[1], new['half_m'], old['ring_radius_m'], new['ring_radius_m'], a[0], b[0], a[1], b[1], f(a[2]), f(b[2]), f(a[3]), f(b[3]), f(a[4]), f(b[4]), round(math.dist(b[2], bc), 1), round(b[2][0], 1), round(b[2][1], 1)])))
open(f'{H}/../../../society/out/S10a/nulls.tsv', 'w').write('\n'.join(rows) + '\n'); print('\n'.join(rows))
