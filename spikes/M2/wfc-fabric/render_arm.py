# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1a): routes-only contact sheet, old armature (out/W1) next to new (out/W1a). usage: python3 -I render_arm.py out/W1a/routes.svg
import sys, json, math
H = 330; PW = 440
COL = {'route': '#d2691e', 'trunk': '#d2691e', 'local-road': '#2a8a2a'}
cases = ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']
def panel(path, label, ox, oy):
    a = json.load(open(path)); cx, cy = a['M']; k = PW/(2*H)
    T = lambda p: f'{(p[0]-cx)*k+PW/2:.1f},{PW/2-(p[1]-cy)*k:.1f}'
    o = [f'<g transform="translate({ox},{oy})"><clipPath id="c{ox}_{oy}"><rect width="{PW}" height="{PW}"/></clipPath><g clip-path="url(#c{ox}_{oy})"><rect width="{PW}" height="{PW}" fill="#f4f0e4"/>']
    for w in a['water']: o.append('<path d="M'+'L'.join(T(p) for p in w['outer'])+'Z" fill="#9cc7e8" stroke="#1f77b4" stroke-width="1"/>')
    o.append(f'<circle cx="{PW/2}" cy="{PW/2}" r="{300*k:.1f}" fill="none" stroke="#bbb" stroke-dasharray="4 3"/>')
    o.append('<path d="M'+'L'.join(T(p) for p in a['mRing'])+'Z" fill="#e8dcf5" stroke="#7b2fbf" stroke-width="1"/>')
    for s in a['streets']:
        o.append('<path d="M'+'L'.join(T(p) for p in s['pl'])+f'" fill="none" stroke="{COL.get(s["role"], "#000")}" stroke-width="2"/>')
    o.append(f'</g><text x="6" y="16" font-size="13" font-family="sans-serif">{label}</text></g>')
    return ''.join(o)
body = []
for i, c in enumerate(cases):
    r, col = i//3, i % 3
    body.append(panel(f'out/W1/arm-{c}.json', f'{c} OLD', col*2*PW, r*PW)); body.append(panel(f'out/W1a/arm-{c}.json', f'{c} NEW', (col*2+1)*PW, r*PW))
open(sys.argv[1], 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{6*PW}" height="{2*PW}">'+''.join(body)+'</svg>')
