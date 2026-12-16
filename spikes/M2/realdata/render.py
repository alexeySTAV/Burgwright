#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/restart R0); panel style follows spikes/M2/oracle/lineup.py (Y3). One renderer for real and generated fabrics.
# Usage: render.py fabric.json panel.png [--scale 1.0] [--label A] [--no-label]
# 600 m window centred on fabric.view_centre, else the centroid of the first market polygon, else the origin. Draws water, market land,
# streets, buildings (church/castle in the landmark style). Nothing else: no plots, no entry marks, no text but the scale bar and label.
import json, os, subprocess, sys
WID = {'main': 8.5, 'street': 6.5, 'lane': 3.5, 'path': 2.0}
COL = {'water': '#b9cdd6', 'market': '#ece1c4', 'ground': '#efe9da', 'edge': '#7d7360', 'road': '#fbf8ee', 'house': '#b7a48e', 'lm': '#8e7a68'}
CROP = 600


def centre_of(F):
    if F.get('view_centre'): return F['view_centre']
    if F.get('markets'):
        p = F['markets'][0]['poly']; return [sum(v[0] for v in p) / len(p), sum(v[1] for v in p) / len(p)]
    return [0.0, 0.0]


def panel_svg(F, x0=0, y0=0, scale=1.0, label=None, cid='p'):
    cx, cy = centre_of(F); P = int(CROP * scale)
    X = lambda x: f'{(x - cx + CROP / 2) * scale:.1f}'; Y = lambda y: f'{(CROP / 2 - (y - cy)) * scale:.1f}'
    pl = lambda pts: ' '.join(f'{X(p[0])},{Y(p[1])}' for p in pts)
    lim = CROP / 2 + 60
    near = lambda pts: any(abs(p[0] - cx) < lim and abs(p[1] - cy) < lim for p in pts)
    o = [f'<g transform="translate({x0} {y0})"><clipPath id="c{cid}"><rect width="{P}" height="{P}"/></clipPath><g clip-path="url(#c{cid})"><rect width="{P}" height="{P}" fill="{COL["ground"]}"/>']
    w = F.get('water') or {}
    for r in w.get('polygons', []):
        d = ' '.join('M' + ' L'.join(f'{X(p[0])},{Y(p[1])}' for p in ring) + 'Z' for ring in [r['ring']] + r.get('holes', []))
        o.append(f'<path d="{d}" fill="{COL["water"]}" fill-rule="evenodd" stroke="#a89f8a" stroke-width="0.6"/>')
    for r in w.get('rivers', []):
        o.append(f'<polyline points="{pl(r["pl"])}" fill="none" stroke="{COL["water"]}" stroke-width="{r["width"] * scale:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for m in F.get('markets', []):
        o.append(f'<polygon points="{pl(m["poly"])}" fill="{COL["market"]}" stroke="#a89f8a" stroke-width="0.6"/>')
    order = ['path', 'lane', 'street', 'main']
    sw = lambda s: s.get('width') or WID[s['class']]
    ss = [s for s in F['streets'] if near(s['pl'])]
    for cls in order:
        for s in ss:
            if s['class'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="{COL["edge"]}" stroke-width="{(sw(s) + 1.6) * scale:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for cls in order:
        for s in ss:
            if s['class'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="{COL["road"]}" stroke-width="{sw(s) * scale:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for b in F['buildings']:
        if not near(b['poly']): continue
        lm = b['kind'] in ('church', 'castle')
        o.append(f'<polygon points="{pl(b["poly"])}" fill="{COL["lm"] if lm else COL["house"]}" stroke="{"#3a2f27" if lm else "#4d3f33"}" stroke-width="{0.7 if lm else 0.5}" stroke-linejoin="round"/>')
    o.append('</g>')
    bx, by = 14, P - 16
    o.append(f'<rect x="{bx}" y="{by}" width="{100 * scale:.1f}" height="4" fill="#222"/><text x="{bx}" y="{by - 3}" font-size="11" font-family="sans-serif" fill="#222">100 m</text>')
    o.append(f'<rect x="0" y="0" width="{P}" height="{P}" fill="none" stroke="#222" stroke-width="1.5"/>')
    if label: o.append(f'<rect x="6" y="6" width="26" height="26" fill="#fff" stroke="#222"/><text x="19" y="26" font-size="20" font-weight="bold" text-anchor="middle" font-family="sans-serif" fill="#111">{label}</text>')
    o.append('</g>')
    return ''.join(o)


def render(F, out, scale=1.0, label=None):
    P = int(CROP * scale)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{P}" height="{P}" viewBox="0 0 {P} {P}">{panel_svg(F, 0, 0, scale, label)}</svg>'
    sp = out[:-4] + '.tmp.svg'; open(sp, 'w').write(svg)
    subprocess.run(['rsvg-convert', '-o', out, sp], check=True); os.remove(sp)


if __name__ == '__main__':
    a = sys.argv[1:]; sc = float(a[a.index('--scale') + 1]) if '--scale' in a else 1.0
    lab = a[a.index('--label') + 1] if '--label' in a else None
    render(json.load(open(a[0])), a[1], sc, lab)
