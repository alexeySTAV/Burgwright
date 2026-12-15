#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O1). Blind lineup renderer: one style for all panels.
# Input scratch/oracle-in/*.json (+ .out.json from oracle.ts). Output out/O1/{lineup.png,pairs.png,key.json}.
# Real-panel geometry (c) OpenStreetMap contributors (ODbL).
import json, math, os, random, statistics, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
IN = os.path.abspath(os.path.join(HERE, '..', '..', '..', 'scratch', 'oracle-in'))
OUT = os.path.join(HERE, 'out', 'O1'); os.makedirs(OUT, exist_ok=True)
WID = {'main': 8.5, 'street': 6.5, 'lane': 3.5, 'path': 2.0}
CROP, SC, GAP, FOOT = 600, 0.95, 10, 22
P = int(CROP * SC)
ld = lambda n: json.load(open(f'{IN}/{n}.json')); ldo = lambda n: json.load(open(f'{IN}/{n}.out.json'))
panels = []  # (id, streets, buildings, meta)
for t, i in (('Alnwick', 1), ('Ludlow', 2), ('Salisbury', 3)):
    o, r = ldo(t), ld(t)
    panels.append((f'R{i}', o['streets'], r['buildings'], o))
for t, i in (('Alnwick', 1), ('Ludlow', 2), ('Salisbury', 3)):
    o = ldo(t); panels.append((f'G{i}', o['streets'], o['buildings'], o))
for t, i in (('W2c', 4), ('F3c', 5)):
    o = ldo(t); panels.append((f'G{i}', o['streets'], o['buildings'], o))

def area(p): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])))/2
def cen(p): return (sum(v[0] for v in p)/len(p), sum(v[1] for v in p)/len(p))
def incrop(p): c = cen(p); return abs(c[0]) <= CROP/2 and abs(c[1]) <= CROP/2

def metrics(streets, blds, o, real):
    B = [b for b in blds if incrop(b)]
    built = sum(area(b) for b in B)
    # share of street length (class != path) with no building edge within w/2+10 m, sampled every 4 m
    cell = 20; g = {}
    for b in blds:
        for a, c in zip(b, b[1:]+b[:1]):
            for k in {(int(a[0]//cell), int(a[1]//cell)), (int(c[0]//cell), int(c[1]//cell))}: g.setdefault(k, []).append((a, c))
    def dseg(p, a, c):
        dx, dy = c[0]-a[0], c[1]-a[1]; L = dx*dx+dy*dy
        t = 0 if L == 0 else max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)); return math.hypot(a[0]+t*dx-p[0], a[1]+t*dy-p[1])
    tot = bare = 0.0
    for s in streets:
        if s['cls'] == 'path': continue
        w = WID[s['cls']]/2+10
        for a, c in zip(s['pl'], s['pl'][1:]):
            L = math.dist(a, c); n = max(1, int(L//4))
            for i in range(n):
                t = (i+.5)/n; p = (a[0]+(c[0]-a[0])*t, a[1]+(c[1]-a[1])*t)
                if abs(p[0]) > CROP/2 or abs(p[1]) > CROP/2: continue
                tot += L/n
                kx, ky = int(p[0]//cell), int(p[1]//cell)
                if not any(dseg(p, a2, c2) <= w for dx in (-1, 0, 1) for dy in (-1, 0, 1) for a2, c2 in g.get((kx+dx, ky+dy), [])): bare += L/n
    m = {'builtCoverOfBlockLandPct': round(100*built/o['blockAreaCrop'], 1), 'buildingsInCrop': len(B),
         'medianBuildingM2': round(statistics.median(area(b) for b in B), 1) if B else None,
         'streetLenNoBuildingWithin10mPct': round(100*bare/max(tot, 1), 1)}
    m.update({'plots': None, 'plotMedianWidthM': None, 'plotMedianDepthM': None} if real else {'plots': o['plots'], 'plotMedianWidthM': round(o['plotF'], 1), 'plotMedianDepthM': round(o['plotD'], 1)})
    return m

def panel_svg(pid, streets, blds, x0, y0, label):
    S = SC; X = lambda x: f'{(x+CROP/2)*S:.1f}'; Y = lambda y: f'{(CROP/2-y)*S:.1f}'
    pl = lambda pts: ' '.join(f'{X(p[0])},{Y(p[1])}' for p in pts)
    o = [f'<g transform="translate({x0} {y0})"><clipPath id="c{label}"><rect width="{P}" height="{P}"/></clipPath><g clip-path="url(#c{label})"><rect width="{P}" height="{P}" fill="#efe9da"/>']
    order = ['path', 'lane', 'street', 'main']
    for cls in order:
        for s in streets:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#7d7360" stroke-width="{(WID[cls]+1.6)*S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for cls in order:
        for s in streets:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#fbf8ee" stroke-width="{WID[cls]*S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for b in blds:
        if max(abs(v[0]) for v in b) < CROP/2+40 and max(abs(v[1]) for v in b) < CROP/2+40:
            o.append(f'<polygon points="{pl(b)}" fill="#b7a48e" stroke="#4d3f33" stroke-width="0.5" stroke-linejoin="round"/>')
    o.append('</g>')
    bx, by = 14, P-16
    o.append(f'<rect x="{bx}" y="{by}" width="{100*S:.1f}" height="4" fill="#222"/><text x="{bx}" y="{by-3}" font-size="11" font-family="sans-serif" fill="#222">100 m</text>')
    o.append(f'<rect x="0" y="0" width="{P}" height="{P}" fill="none" stroke="#222" stroke-width="1.5"/>')
    o.append(f'<rect x="6" y="6" width="26" height="26" fill="#fff" stroke="#222"/><text x="19" y="26" font-size="20" font-weight="bold" text-anchor="middle" font-family="sans-serif" fill="#111">{label}</text></g>')
    return ''.join(o)

def png(svg, path, w, h):
    sp = path[:-4] + '.svg'
    open(sp, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="#ffffff"/>{svg}'
                        f'<text x="8" y="{h-7}" font-size="12" font-family="sans-serif" fill="#444">&#169; OpenStreetMap contributors</text></svg>')
    subprocess.run(['rsvg-convert', '-o', path, sp], check=True); os.remove(sp)

order = list(range(8)); random.Random(20261215).shuffle(order)
letters = 'ABCDEFGH'
W = 4*P + 5*GAP; H = 2*P + 3*GAP + FOOT
svg = []; key = {}
for slot, idx in enumerate(order):
    pid, st, bl, o = panels[idx]; L = letters[slot]
    svg.append(panel_svg(pid, st, bl, GAP + (slot % 4)*(P+GAP), GAP + (slot//4)*(P+GAP), L))
    key[L] = {'panel': pid, 'source': ldo_name if (ldo_name := o['name']) else '', **metrics(st, bl, o, pid.startswith('R'))}
png(''.join(svg), f'{OUT}/lineup.png', W, H)
# unblinded pairs: R_i | G_i
sv = []
for i in range(3):
    for j, pid in enumerate((f'R{i+1}', f'G{i+1}')):
        pn = next(p for p in panels if p[0] == pid)
        sv.append(panel_svg(pid, pn[1], pn[2], GAP + j*(P+GAP), GAP + i*(P+GAP), pid))
png(''.join(sv), f'{OUT}/pairs.png', 2*P+3*GAP, 3*P+4*GAP+FOOT)
json.dump({'seed': 20261215, 'panels': key}, open(f'{OUT}/key.json', 'w'), indent=1, sort_keys=True)
print(json.dumps(key, indent=1))
