# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W2a): solved graph over the mesh, plus OSM refs at the same scale. usage: python3 -I render_solve.py <out/W2a> <osmdir> NAME case|ref...
import sys, json, math
sys.path.insert(0, '../plan-units')
import metrics as MT
out, osmdir, name = sys.argv[1:4]; items = sys.argv[4:]
import os
MD = os.environ.get('MESHDIR', out + '/../W1b')
H = 400.0; PW = 400
def panel(it, ox, oy):
    k = PW/(2*H); o = [f'<g transform="translate({ox},{oy})"><clipPath id="c{ox}_{oy}"><rect width="{PW}" height="{PW}"/></clipPath><g clip-path="url(#c{ox}_{oy})"><rect width="{PW}" height="{PW}" fill="#f4f0e4"/>']
    if it in MT.REFS:
        la, lo = MT.REFS[it]; tw = MT.load_osm(f'{osmdir}/{it}.osm', la, lo); T = lambda p: f'{p[0]*k+PW/2:.1f},{PW/2-p[1]*k:.1f}'
        for s in tw['streets']:
            main = s['main']; o.append('<path d="M'+'L'.join(T(p) for p in s['pl'])+f'" fill="none" stroke="{"#222" if main else "#38c"}" stroke-width="{1.6 if main else 0.8}"/>')
        o.append(f'</g><text x="6" y="16" font-size="14" font-family="sans-serif">{it} (OSM)</text></g>'); return ''.join(o)
    m = json.load(open(f'{MD}/mesh-{it}.json')); a = json.load(open(f'{MD}/arm-{it}.json')); sol = json.load(open(f'{out}/sol-{it}.json'))['dom']; v = m['v']
    cx, cy = m['M']; T = lambda p: f'{(p[0]-cx)*k+PW/2:.1f},{PW/2-(p[1]-cy)*k:.1f}'
    for w in a['water']: o.append('<path d="M'+'L'.join(T(p) for p in w['outer'])+'Z" fill="#9cc7e8" stroke="#1f77b4" stroke-width="0.8"/>')
    for ci, c in enumerate(m['cells']):
        if m['cellLab'][ci] == 'market': o.append('<path d="M'+'L'.join(T(v[i]) for i in c)+'Z" fill="#e8dcf5"/>')
    for i, e in enumerate(m['edges']):
        if sol[i] == 1 and e['label'] == 'free': o.append(f'<path d="M{T(v[e["a"]])}L{T(v[e["b"]])}" stroke="#ccc" stroke-width="0.4"/>')
    for i, e in enumerate(m['edges']):
        d = sol[i]
        if e['label'] in ('route', 'market-edge'): col, w = '#d2691e', 2.0
        elif d == 4: col, w = '#222', 1.6
        elif d == 2 and e['label'] == 'waterfront': col, w = '#1f77b4', 0.8
        elif d == 2: col, w = '#38c', 0.9
        else: continue
        o.append(f'<path d="M{T(v[e["a"]])}L{T(v[e["b"]])}" stroke="{col}" stroke-width="{w}"/>')
    n = json.load(open(f'{out}/nums-{it}.json'))
    o.append(f'</g><text x="6" y="16" font-size="13" font-family="sans-serif">{it} WFC-CSP dens {n["density"]} lam {n["lambda"]}</text></g>'); return ''.join(o)
cols = 4; rows = (len(items)+cols-1)//cols
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*PW}" height="{rows*PW}">' + ''.join(panel(c, (i%cols)*PW, (i//cols)*PW) for i, c in enumerate(items)) + '</svg>'
open(f'{out}/{name}.svg', 'w').write(svg)
