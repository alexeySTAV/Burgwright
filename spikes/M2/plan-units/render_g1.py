# throwaway: render G1 street graphs (and the reference) at the same scale. usage: render_g1.py <out.svg> <graph.json | ref:Name> [more...]
import sys, json
sys.argv_ = sys.argv; sys.argv = ['x']; sys.path.insert(0, '.')
import metrics as M
REF = '/tmp/claude-1000/-home-alexey-probe-Burgwright/724204a9-a655-4b3c-b170-a04d941b31ea/scratchpad/ref'
H = 450; PW = 800
COL = {0: '#222', 1: '#a33', 2: '#27a', 3: '#2a6', 4: '#a72', 5: '#709'}
def panel(tw, ox, title, ph=True):
    o = [f'<g transform="translate({ox},0)"><clipPath id="c{ox}"><rect width="{PW}" height="{PW+24}"/></clipPath><g clip-path="url(#c{ox})"><rect width="{PW}" height="{PW+24}" fill="#f4f0e4"/><g transform="translate({PW/2},{PW/2+24}) scale({PW/(2*H)},{-PW/(2*H)})">']
    if tw.get('ring'): o.append('<path d="M'+'L'.join(f'{v[0]-tw["c"][0]:.1f} {v[1]-tw["c"][1]:.1f}' for v in tw['ring'])+'Z" fill="#e0cfa0" stroke="#8a7a5a" stroke-width="0.8"/>')
    for p in tw['plots']:
        o.append('<path d="M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in p)+'Z" fill="#c9b99a" stroke="#8a7a5a" stroke-width="0.3"/>')
    for s in tw['streets']:
        w = 7 if s['cls'] in ('avenue', 'highway', 'primary', 'secondary', 'tertiary', 'trunk') else (5 if s['main'] else 3)
        d = 'M'+'L'.join(f'{v[0]:.1f} {v[1]:.1f}' for v in s['pl'])
        o.append(f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{w}" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{COL.get(s.get("phase",0),"#222") if ph else "#6b5d47"}" stroke-width="{1.6 if ph else 0.6}"/>')
    o.append(f'<circle r="200" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="6 4"/><circle r="300" fill="none" stroke="#c00" stroke-width="0.8" stroke-dasharray="3 6"/></g></g><text x="6" y="16" font-size="15" font-family="sans-serif">{title}</text></g>')
    return ''.join(o)
def load(a):
    if a.startswith('ref:'):
        n = a[4:]; t = M.load_osm(f'{REF}/{n}.osm', *M.REFS[n]); t['c'] = (0, 0); return t, n + ' (OSM)', False
    j = json.load(open(a)); c = j['centre']
    sh = lambda p: [(v[0]-c[0], v[1]-c[1]) for v in p]
    st = [dict(s, main=s['cls'] != 'lane', pl=sh(s['pl'])) for s in j['streets']]
    return {'streets': st, 'plots': [] if '--nobands' in sys.argv_ else [sh(p) for p in j['plots']], 'ring': j.get('ring'), 'c': c}, j['name'] + ' (red=ph1 blue=ph2 green=ph3 orange=ph4, black=armature/routes, purple=division chords)', True
out = sys.argv_[1]; items = [a for a in sys.argv_[2:] if not a.startswith('--')]
ps = [load(a) for a in items]
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{len(ps)*PW}" height="{PW+24}">' + ''.join(panel(t, i*PW, n, ph) for i, (t, n, ph) in enumerate(ps)) + '</svg>'
open(out, 'w').write(svg)
