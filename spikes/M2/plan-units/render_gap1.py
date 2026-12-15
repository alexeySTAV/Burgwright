# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (G-AP1): contact sheets, ours vs Alnwick/Ludlow at one scale. usage: python3 -I render_gap1.py <refdir> <outdir>
import sys, os
sys.path.insert(0, '.')
import metrics as M
refdir, out = sys.argv[1], sys.argv[2]
H = 400; PW = 520
def panel(tw, ox, oy, title):
    o = [f'<g transform="translate({ox},{oy})"><clipPath id="c{ox}_{oy}"><rect x="0" y="0" width="{PW}" height="{PW+20}"/></clipPath><g clip-path="url(#c{ox}_{oy})"><rect width="{PW}" height="{PW+20}" fill="#f4f0e4"/><g transform="translate({PW/2},{PW/2+20}) scale({PW/(2*H)},{-PW/(2*H)})">']
    for p in tw['plots']:
        o.append('<path d="M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in p)+'Z" fill="#c9b99a" stroke="#8a7a5a" stroke-width="0.3"/>')
    for s in tw['streets']:
        role = s.get('role'); big = s['cls'] in ('avenue', 'highway', 'primary', 'secondary', 'tertiary', 'trunk')
        w = 7 if big else (5 if s['main'] else 2.5)
        d = 'M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in s['pl'])
        o.append(f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{w}" stroke-linecap="round"/>')
        col = '#d2691e' if role == 'local-road' else ('#7b2fbf' if role == 'precinct-arc' else '#6b5d47')
        o.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{1.2 if role in ("local-road","precinct-arc") else 0.5}"/>')
    o.append(f'<circle r="200" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="6 4"/><circle r="300" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="3 6"/></g></g><text x="6" y="15" font-size="14" font-family="sans-serif">{title}</text></g>')
    return ''.join(o)
aln = M.load_osm(refdir+'/Alnwick.osm', *M.REFS['Alnwick']); lud = M.load_osm(refdir+'/Ludlow.osm', *M.REFS['Ludlow'])
ours = {k: M.load_json(f'{out}/graph-{k}.json') for k in ['town-s0','town-s1','town-s2','town-s3','town-s4','river-town-s0']}
import json
for k in ours:
    j = json.load(open(f'{out}/graph-{k}.json'))
    for s, r in zip(ours[k]['streets'], j['streets']): s['role'] = r.get('role')
def sheet(name, items, cols):
    rows = (len(items)+cols-1)//cols
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*PW}" height="{rows*(PW+20)}">' + ''.join(panel(t, (i%cols)*PW, (i//cols)*(PW+20), n) for i, (n, t) in enumerate(items)) + '</svg>'
    open(f'{out}/{name}.svg', 'w').write(svg)
sheet('sheetA', [('Alnwick (OSM)', aln), ('G-AP1 town s0', ours['town-s0']), ('G-AP1 town s1', ours['town-s1']), ('Ludlow (OSM)', lud), ('G-AP1 town s2', ours['town-s2']), ('G-AP1 town s3', ours['town-s3'])], 3)
sheet('sheetB', [('Alnwick (OSM)', aln), ('G-AP1 town s4', ours['town-s4']), ('G-AP1 river-town s0', ours['river-town-s0'])], 3)
