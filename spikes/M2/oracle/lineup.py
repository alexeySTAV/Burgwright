#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O1, v2 for B0). Blind lineup renderer: one style for all panels; reserved land and
# landmark footprints are inputs, drawn identically in real and generated panels (amendment 35 D2).
# Usage: lineup.py <candidate> <sheet seed>
#   o1          O1's 8 panels re-rendered, unshuffled  -> out/B0/o1-v2.png, o1-v2-key.json, o1-v2-pairs.png
#   B1 | B2     sheet 1 | 2: its 3 real windows + the 5 gen windows (scratch/<cand>-in/<window>.out.json has "buildings": [[x,y]...])
#               shuffled with the seed -> out/<cand>/lineup.png, key.json, pairs.png
# Real-panel geometry (c) OpenStreetMap contributors (ODbL).
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from osm_to_graph import raster, reserved_shapes, area, cen, ROOT, OUT as INDIR

HERE = os.path.dirname(os.path.abspath(__file__))
WID = {'main': 8.5, 'street': 6.5, 'lane': 3.5, 'path': 2.0}
CROP, SC, GAP, FOOT = 600, 0.95, 10, 22
P = int(CROP * SC)
COL = {'water': '#b9cdd6', 'green': '#d3dcbc', 'yard': '#cbd6b6', 'castle': '#d8cdbd', 'market': '#ece1c4', 'worship': '#e0d6c4'}
ld = lambda n: json.load(open(f'{INDIR}/{n}.json'))


def violations(W, blds):
    """generated houses (centre in crop) overlapping reserved land or landmark footprints by more than 1 m2."""
    R = 0.5; B = 340
    m = raster(reserved_shapes(W['reserved']) + [('poly', l['p'], []) for l in W['landmarks']], -B, -B, B, B, R)
    from PIL import ImageFilter
    px = m.filter(ImageFilter.MinFilter(3)).load(); n = 0; tot = 0  # eroded 0.5 m: a house abutting the boundary is not an intrusion
    for b in blds:
        c = cen(b)
        if abs(c[0]) > CROP / 2 or abs(c[1]) > CROP / 2: continue
        tot += 1
        x0, y0 = min(p[0] for p in b), min(p[1] for p in b); x1, y1 = max(p[0] for p in b), max(p[1] for p in b)
        bm = raster([('poly', b, [])], x0, y0, x1, y1, R).load()
        ov = 0
        for j in range(int((y1 - y0) / R)):
            for i in range(int((x1 - x0) / R)):
                if bm[i, j]:
                    X = int((x0 + i * R + B) / R); Y = int((B - (y1 - j * R)) / R)
                    if 0 <= X < 2 * B / R and 0 <= Y < 2 * B / R and px[X, Y]: ov += 1
        if ov * R * R > 1.0: n += 1
    return n, tot


def panel_svg(W, blds, x0, y0, label, cap=None):
    S = SC; X = lambda x: f'{(x + CROP / 2) * S:.1f}'; Y = lambda y: f'{(CROP / 2 - y) * S:.1f}'
    pl = lambda pts: ' '.join(f'{X(p[0])},{Y(p[1])}' for p in pts)
    o = [f'<g transform="translate({x0} {y0})"><clipPath id="c{label}"><rect width="{P}" height="{P}"/></clipPath><g clip-path="url(#c{label})"><rect width="{P}" height="{P}" fill="#efe9da"/>']
    for kind in ('green', 'yard', 'market', 'castle', 'worship', 'water'):
        for r in W['reserved']:
            if r['kind'] != kind: continue
            if 'poly' in r:
                d = ' '.join('M' + ' L'.join(f'{X(p[0])},{Y(p[1])}' for p in ring) + 'Z' for ring in [r['poly']] + r['holes'])
                o.append(f'<path d="{d}" fill="{COL[kind]}" fill-rule="evenodd" stroke="#a89f8a" stroke-width="0.6"/>')
            else:
                o.append(f'<polyline points="{pl(r["line"])}" fill="none" stroke="{COL[kind]}" stroke-width="{r["w"] * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    order = ['path', 'lane', 'street', 'main']
    for cls in order:
        for s in W['streets']:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#7d7360" stroke-width="{(WID[cls] + 1.6) * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for cls in order:
        for s in W['streets']:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#fbf8ee" stroke-width="{WID[cls] * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for b in blds:
        if max(abs(v[0]) for v in b) < CROP / 2 + 40 and max(abs(v[1]) for v in b) < CROP / 2 + 40:
            o.append(f'<polygon points="{pl(b)}" fill="#b7a48e" stroke="#4d3f33" stroke-width="0.5" stroke-linejoin="round"/>')
    for l in W['landmarks']:  # given buildings, one style, same in every panel
        o.append(f'<polygon points="{pl(l["p"])}" fill="#8e7a68" stroke="#3a2f27" stroke-width="0.7" stroke-linejoin="round"/>')
    o.append('</g>')
    bx, by = 14, P - 16
    o.append(f'<rect x="{bx}" y="{by}" width="{100 * S:.1f}" height="4" fill="#222"/><text x="{bx}" y="{by - 3}" font-size="11" font-family="sans-serif" fill="#222">100 m</text>')
    o.append(f'<rect x="0" y="0" width="{P}" height="{P}" fill="none" stroke="#222" stroke-width="1.5"/>')
    o.append(f'<rect x="6" y="6" width="26" height="26" fill="#fff" stroke="#222"/><text x="19" y="26" font-size="20" font-weight="bold" text-anchor="middle" font-family="sans-serif" fill="#111">{label}</text>')
    if cap: o.append(f'<rect x="38" y="6" width="{len(cap) * 7 + 10}" height="26" fill="#fff" stroke="#222"/><text x="43" y="24" font-size="13" font-family="sans-serif" fill="#111">{cap}</text>')
    o.append('</g>')
    return ''.join(o)


def png(svg, path, w, h):
    sp = path[:-4] + '.svg'
    open(sp, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="#ffffff"/>{svg}'
                        f'<text x="8" y="{h - 7}" font-size="12" font-family="sans-serif" fill="#444">&#169; OpenStreetMap contributors</text></svg>')
    subprocess.run(['rsvg-convert', '-o', path, sp], check=True); os.remove(sp)


def era_sheet():
    # G-era: 2 rows (town s0, walled-town s0) x 4 eras from scratch/G-era-in (era_sheet.ts), + a real York window as reference. -> out/G-era/era.png
    outd = f'{HERE}/out/G-era'; os.makedirs(outd, exist_ok=True)
    jl = lambda f: json.load(open(f'{ROOT}/scratch/G-era-in/{f}'))
    svg = []
    for r, pre in enumerate(('town', 'walled-town')):
        for c, era in enumerate((1250, 1600, 1850, 1930)):
            i = f'G-{pre}-{era}'
            svg.append(panel_svg(jl(i + '.json'), jl(i + '.out.json')['buildings'], GAP + c * (P + GAP), GAP + r * (P + GAP), 'ab'[r] + str(c + 1), f'{pre} s0, era.to {era}'))
    Y = ld('York-1'); svg.append(panel_svg(Y, Y['buildings'], GAP, GAP + 2 * (P + GAP), 'R', 'York (OSM, today): reference'))
    W_ = 4 * P + 5 * GAP; H_ = 3 * P + 4 * GAP + FOOT
    png(''.join(svg), f'{outd}/era.png', W_, H_)


def main():
    if sys.argv[1] == 'G-era': return era_sheet()
    cand, seed = sys.argv[1], int(sys.argv[2])
    panels = []  # (id, window dict, buildings, kind)
    if cand == 'o1':
        outd = f'{HERE}/out/B0'; pref = 'o1-v2'
        for t, i in (('Alnwick', 1), ('Ludlow', 2), ('Salisbury', 3)):
            W = ld('o1-' + t); panels.append((f'R{i}', t, W, W['buildings'], 'real'))
        for t, i in (('Alnwick', 1), ('Ludlow', 2), ('Salisbury', 3), ('W2c', 4), ('F3c', 5)):
            n = 'o1-' + t if i <= 3 else t; W = ld(n); o = ld(n + '.out'); panels.append((f'G{i}', t, W, o['buildings'], 'gen'))
    elif cand == 'S1':  # S1: B1's sheet-1 real windows (catalogue has none unused) + 5 S1 gen panels (scratch/S1-in/*.out.json)
        outd = f'{HERE}/out/S1'; pref = ''
        wins = json.load(open(f'{HERE}/out/B0/windows.json'))['windows']
        for w in [w for w in wins if w['label'] == 'real' and w['sheet'] == 1]:
            W = ld(w['id']); panels.append((w['id'], w['town'], W, W['buildings'], 'real'))
        for p in json.load(open(f'{ROOT}/scratch/S1-in/panels.json')):
            W = ld(p['id']); o = json.load(open(f"{ROOT}/scratch/B1-in/{p['id']}.out.json")); panels.append((p['id'], p['source'], W, o['buildings'], 'gen'))
    else:
        sheet = int(cand[1:]); outd = f'{HERE}/out/{cand}'; pref = ''
        wins = json.load(open(f'{HERE}/out/B0/windows.json'))['windows']
        for w in [w for w in wins if w['label'] == 'real' and w['sheet'] == sheet]:
            W = ld(w['id']); panels.append((w['id'], w['town'], W, W['buildings'], 'real'))
        for w in [w for w in wins if w['label'] == 'gen']:
            W = ld(w['id']); o = json.load(open(f"{ROOT}/scratch/{cand}-in/{w['id']}.out.json")); panels.append((w['id'], w['town'], W, o['buildings'], 'gen'))
    os.makedirs(outd, exist_ok=True)
    order = list(range(len(panels)))
    if cand != 'o1': random.Random(seed).shuffle(order)
    W_ = 4 * P + 5 * GAP; H_ = 2 * P + 3 * GAP + FOOT
    svg, key = [], {}
    for slot, idx in enumerate(order):
        pid, town, W, bl, kind = panels[idx]; L = 'ABCDEFGH'[slot]
        svg.append(panel_svg(W, bl, GAP + (slot % 4) * (P + GAP), GAP + (slot // 4) * (P + GAP), L))
        v, tot = violations(W, bl) if kind == 'gen' else (None, None)
        key[L] = {'panel': pid, 'town': town, 'kind': kind, 'houses_in_crop': tot, 'houses_on_reserved_or_landmark': v}
    base = f'{outd}/o1-v2' if cand == 'o1' else f'{outd}/lineup'
    png(''.join(svg), base + '.png', W_, H_)
    # unblinded pairs: real_i | gen_i
    reals = [p for p in panels if p[4] == 'real']; gens = [p for p in panels if p[4] == 'gen']
    sv = []
    for i, r in enumerate(reals):
        g = gens[i]
        for j, pn in enumerate((r, g)): sv.append(panel_svg(pn[2], pn[3], GAP + j * (P + GAP), GAP + i * (P + GAP), pn[0][:2]))
    png(''.join(sv), f'{outd}/{pref + "-" if pref else ""}pairs.png', 2 * P + 3 * GAP, len(reals) * P + (len(reals) + 1) * GAP + FOOT)
    json.dump({'seed': seed, 'panels': key}, open(f'{outd}/{pref + "-" if pref else ""}key.json', 'w'), indent=1, sort_keys=True)
    print('violations (gen houses on reserved/landmark):', sum(k['houses_on_reserved_or_landmark'] or 0 for k in key.values()), 'of', sum(k['houses_in_crop'] or 0 for k in key.values()))


if __name__ == '__main__': main()
