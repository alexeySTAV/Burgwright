# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1): mesh over routes and water. usage: python3 -I render_mesh.py <out/W1> <sheet|one> case...
import sys, json, math
out = sys.argv[1]; cases = sys.argv[2:]
import os
H = float(os.environ.get('H', 330)); PW = 640
CX = float(os.environ.get('CX', 0)); CY = float(os.environ.get('CY', 0))
COL = {'route': '#d2691e', 'market-edge': '#7b2fbf', 'waterfront': '#1f77b4', 'outer': '#bbb', 'free': '#555'}
def panel(case, ox, oy):
    m = json.load(open(f'{out}/mesh-{case}.json')); a = json.load(open(f'{out}/arm-{case}.json'))
    cx, cy = (CX, CY) if 'CX' in os.environ else m['M']; k = PW/(2*H)
    T = lambda p: f'{(p[0]-cx)*k+PW/2:.1f},{PW/2-(p[1]-cy)*k:.1f}'
    o = [f'<g transform="translate({ox},{oy})"><clipPath id="c{ox}_{oy}"><rect width="{PW}" height="{PW}"/></clipPath><g clip-path="url(#c{ox}_{oy})"><rect width="{PW}" height="{PW}" fill="#f4f0e4"/>']
    for w in a['water']:
        o.append('<path d="M'+'L'.join(T(p) for p in w['outer'])+'Z" fill="#9cc7e8" stroke="#1f77b4" stroke-width="1"/>')
    v = m['v']
    for ci, c in enumerate(m['cells']):
        pts = [v[i] for i in c]
        bad = False; oob = False; n = len(pts)
        lo, hi = (30, 120) if n == 3 else (35, 145)
        for q in range(n):
            pa, b, d = pts[q-1], pts[q], pts[(q+1)%n]
            ux, uy, wx, wy = pa[0]-b[0], pa[1]-b[1], d[0]-b[0], d[1]-b[1]
            ang = math.degrees(math.atan2(wx*uy-wy*ux, ux*wx+uy*wy))
            if ang <= 0: bad = True; break
            if ang < lo or ang > hi: oob = True
        fill = '#f55' if bad else ('#fc8' if oob else '#8d8' if n == 3 else '#c9d' if n > 4 else '#e8dcf5' if m['cellLab'][ci]=='market' else 'none')
        o.append('<path d="M'+'L'.join(T(p) for p in pts)+'Z" fill="'+fill+'"/>')
    for e in m['edges']:
        if e['label'] == 'free': o.append(f'<path d="M{T(v[e["a"]])}L{T(v[e["b"]])}" stroke="#777" stroke-width="0.6"/>')
    for e in m['edges']:
        if e['label'] != 'free': o.append(f'<path d="M{T(v[e["a"]])}L{T(v[e["b"]])}" stroke="{COL[e["label"]]}" stroke-width="2"/>')
    for s in a['streets']:
        o.append('<path d="M'+'L'.join(T(p) for p in s['pl'])+'" fill="none" stroke="#000" stroke-width="0.6" stroke-dasharray="3 2"/>')
    o.append('<path d="M'+'L'.join(T(p) for p in a['mRing'])+'Z" fill="none" stroke="#7b2fbf" stroke-width="0.6" stroke-dasharray="3 2"/>')
    o.append(f'</g><text x="6" y="16" font-size="14" font-family="sans-serif">{case}  cells {m["cells"] if isinstance(m["cells"],int) else len(m["cells"])}  band {m["angleBandShare"]*100:.1f}%  inv {m["inverted"]}  tri {m.get("triangles",0)}  dev {m["devMaxM"]}m</text></g>')
    return ''.join(o)
n = len(cases); cols = min(3, n); rows = (n+cols-1)//cols
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*PW}" height="{rows*PW}">' + ''.join(panel(c, (i%cols)*PW, (i//cols)*PW) for i, c in enumerate(cases)) + '</svg>'
open(f'{out}/render-{os.environ.get("NAME", "-".join(cases) if n<3 else "sheet")}.svg', 'w').write(svg)
