# throwaway: one render, F3c town s0 | Alnwick | Ludlow street graphs (+ plots/buildings) at the same scale (metres)
import sys, json, math
sys.argv = ['x']; sys.path.insert(0, '.')
import metrics as M
R = sys.argv[0] and '/tmp/claude-1000/-home-alexey-probe-Burgwright/25b82996-8ea3-44c4-a329-dbe27724f211/scratchpad/ref'
H = 330; PW = 520
def panel(tw, ox, title):
    o = [f'<g transform="translate({ox},0)"><clipPath id="c{ox}"><rect x="0" y="0" width="{PW}" height="{PW+20}"/></clipPath><g clip-path="url(#c{ox})"><rect width="{PW}" height="{PW+20}" fill="#f4f0e4"/><g transform="translate({PW/2},{PW/2+20}) scale({PW/(2*H)},{-PW/(2*H)})">']
    for p in tw['plots']:
        o.append('<path d="M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in p)+'Z" fill="#c9b99a" stroke="#8a7a5a" stroke-width="0.3"/>')
    for s in tw['streets']:
        w = 7 if s['cls'] in ('avenue', 'highway', 'primary', 'secondary', 'tertiary', 'trunk') else (5 if s['main'] else 2.5)
        o.append('<path d="M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in s['pl'])+f'" fill="none" stroke="#fff" stroke-width="{w}" stroke-linecap="round"/>')
        o.append('<path d="M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in s['pl'])+f'" fill="none" stroke="#6b5d47" stroke-width="0.5"/>')
    o.append(f'<circle r="200" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="6 4"/><circle r="300" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="3 6"/></g></g><text x="6" y="15" font-size="14" font-family="sans-serif">{title}</text></g>')
    return ''.join(o)
tws = [('F3c town s0 (control)', M.load_json('out/G0/graph-town-s0.json')), ('Alnwick (OSM)', M.load_osm(R+'/Alnwick.osm', *M.REFS['Alnwick'])), ('Ludlow (OSM, by eye only)', M.load_osm(R+'/Ludlow.osm', *M.REFS['Ludlow']))]
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{3*PW}" height="{PW+20}">' + ''.join(panel(t, i*PW, n) for i, (n, t) in enumerate(tws)) + '</svg>'
open('out/G0/refs-vs-s0.svg', 'w').write(svg)
