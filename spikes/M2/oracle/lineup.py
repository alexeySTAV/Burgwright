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


def panel_svg(W, blds, x0, y0, label, cap=None, widen=False, hull=None):
    cid = label.replace("'", 'p')
    # widen: market polygons drawn as street area (X1); hull: panel clipped to this polygon (X1 crop sheet), rest left white
    S = SC; X = lambda x: f'{(x + CROP / 2) * S:.1f}'; Y = lambda y: f'{(CROP / 2 - y) * S:.1f}'
    pl = lambda pts: ' '.join(f'{X(p[0])},{Y(p[1])}' for p in pts)
    o = [f'<g transform="translate({x0} {y0})"><clipPath id="c{cid}"><rect width="{P}" height="{P}"/></clipPath><g clip-path="url(#c{cid})"><rect width="{P}" height="{P}" fill="{'#ffffff' if hull else '#efe9da'}"/>']
    if hull:
        o.append(f'<clipPath id="h{cid}"><polygon points="{pl(hull)}"/></clipPath><polygon points="{pl(hull)}" fill="#efe9da"/><g clip-path="url(#h{cid})">')
    for kind in ('green', 'yard', 'market', 'castle', 'worship', 'water'):
        for r in W['reserved']:
            if r['kind'] != kind or (widen and kind == 'market'): continue
            if 'poly' in r:
                d = ' '.join('M' + ' L'.join(f'{X(p[0])},{Y(p[1])}' for p in ring) + 'Z' for ring in [r['poly']] + r['holes'])
                o.append(f'<path d="{d}" fill="{COL[kind]}" fill-rule="evenodd" stroke="#a89f8a" stroke-width="0.6"/>')
            else:
                o.append(f'<polyline points="{pl(r["line"])}" fill="none" stroke="{COL[kind]}" stroke-width="{r["w"] * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    order = ['path', 'lane', 'street', 'main']
    mk = [r for r in W['reserved'] if r['kind'] == 'market' and 'poly' in r] if widen else []
    for r in mk: o.append(f'<polygon points="{pl(r["poly"])}" fill="#7d7360" stroke="#7d7360" stroke-width="{1.6 * S:.2f}" stroke-linejoin="round"/>')
    for cls in order:
        for s in W['streets']:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#7d7360" stroke-width="{(WID[cls] + 1.6) * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for r in mk: o.append(f'<polygon points="{pl(r["poly"])}" fill="#fbf8ee"/>')
    for cls in order:
        for s in W['streets']:
            if s['cls'] == cls: o.append(f'<polyline points="{pl(s["pl"])}" fill="none" stroke="#fbf8ee" stroke-width="{WID[cls] * S:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    for b in blds:
        if max(abs(v[0]) for v in b) < CROP / 2 + 40 and max(abs(v[1]) for v in b) < CROP / 2 + 40:
            o.append(f'<polygon points="{pl(b)}" fill="#b7a48e" stroke="#4d3f33" stroke-width="0.5" stroke-linejoin="round"/>')
    for l in W['landmarks']:  # given buildings, one style, same in every panel
        o.append(f'<polygon points="{pl(l["p"])}" fill="#8e7a68" stroke="#3a2f27" stroke-width="0.7" stroke-linejoin="round"/>')
    if hull: o.append('</g>')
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


# ---- X1 (cogrowth): size sheet A and crop sheet B, see spikes/M2/cogrowth/FINDINGS.md
X1_CTRL = {'A': ['Beverley-P1', 'Richmond-P2', 'Telc-P1', 'Freistadt-P1'], 'B': ['Beverley-P2', 'Richmond-P1', 'Telc-P3', 'Freistadt-P2']}
X1_DEGR = {'A': 'Telc-P2', 'B': 'Freistadt-P3'}
X1_GEN = {'A': [f'X1A-{x}' for x in ('t15-s0', 't18-s1', 't21-s2', 't24-s3', 't27-s4', 't30-s5')],
          'B': ['S1-town', 'S1-walled-town', 'S1-river-town', 'S1-W2c', 'S1-F3c', 'X1B-town-s1', 'X1B-walled-s1']}


def hull_of(blds, buf=20, half=CROP / 2):
    """convex hull of buildings with centre in the window, each vertex buffered by 20 m (8 offsets), clipped to the window."""
    pts = []
    for b in blds:
        c = cen(b)
        if abs(c[0]) > half or abs(c[1]) > half: continue
        for v in b:
            for dx, dy in ((buf, 0), (-buf, 0), (0, buf), (0, -buf), (buf * .7, buf * .7), (-buf * .7, buf * .7), (buf * .7, -buf * .7), (-buf * .7, -buf * .7)): pts.append((v[0] + dx, v[1] + dy))
    pts = sorted(set(pts))
    if len(pts) < 3: return None
    def half_(ps):
        h = []
        for p in ps:
            while len(h) >= 2 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    hull = half_(pts) + half_(pts[::-1])
    for ax, lim, sg in ((0, half, 1), (0, half, -1), (1, half, 1), (1, half, -1)):  # Sutherland-Hodgman against the window
        out = []
        for i, p in enumerate(hull):
            q = hull[(i + 1) % len(hull)]; pi, qi = sg * p[ax] <= lim, sg * q[ax] <= lim
            if pi: out.append(p)
            if pi != qi:
                t = (sg * lim - p[ax]) / (q[ax] - p[ax]) if q[ax] != p[ax] else 0
                out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
        hull = out
    return [[round(x, 1), round(y, 1)] for x, y in hull]


def x1(step):
    from osm_to_graph import window_input, load_town
    cat = json.load(open(f'{HERE}/out/C1/catalogue.json'))
    pool = {w['id']: (t['town'], w) for t in cat['towns'] if t['role'] == 'pool' for w in t['windows']}
    if step == 'X1prep':  # pool windows (real streets, reserved, landmarks) -> scratch/oracle-in/X1c-<id>.json; degraded copies drop footways/paths
        towns = {}
        for sh in 'AB':
            for wid in X1_CTRL[sh] + [X1_DEGR[sh]]:
                tn, w = pool[wid]
                if tn not in towns: towns[tn] = load_town(tn)
                W = window_input(towns[tn], *w['centre_m'])
                if wid == X1_DEGR[sh]:
                    W['streets'] = [s for s in W['streets'] if s['cls'] != 'path']; wid = 'X1d-' + wid
                else: wid = 'X1c-' + wid
                W['buildings'] = []
                json.dump(W, open(f'{INDIR}/{wid}.json', 'w'))
                print(wid, len(W['streets']), 'street runs')
        return
    global SC, P
    SC = 0.5; P = int(CROP * SC)
    outd = f'{HERE}/../cogrowth/out/X1'; os.makedirs(outd, exist_ok=True)
    key, nums = {}, []
    for sh, seed, crop in (('A', 41, False), ('B', 42, True)):
        pan = []  # (id, kind, W, blds)
        for pid in X1_GEN[sh]:
            if sh == 'A':
                W = json.load(open(f'{ROOT}/scratch/X1-in/{pid}.json')); b = json.load(open(f'{ROOT}/scratch/X1-in/{pid}.out.json'))['buildings']
            else:
                W = ld(pid); b = json.load(open(f'{ROOT}/scratch/B1-in/{pid}.out.json'))['buildings']
            pan.append((pid, 'gen', W, b))
        for pid in X1_CTRL[sh] + [X1_DEGR[sh]]:
            deg = pid == X1_DEGR[sh]; n = ('X1d-' if deg else 'X1c-') + pid
            pan.append((pid, 'degraded' if deg else 'control', ld(n), json.load(open(f'{ROOT}/scratch/B1-in/{n}.out.json'))['buildings']))
        order = list(range(len(pan))); random.Random(seed).shuffle(order)
        svg, rows = [], {}
        for slot, idx in enumerate(order):
            pid, kind, W, b = pan[idx]; L = 'ABCDEFGHIJKL'[slot]
            h = hull_of(b); win = [[-300, -300], [300, -300], [300, 300], [-300, 300]]
            hp = lambda poly: abs(sum(p[0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * p[1] for i, p in enumerate(poly))) / 2
            inw = [x for x in b if abs(cen(x)[0]) <= 300 and abs(cen(x)[1]) <= 300]
            ba = sum(area(x) for x in inw); ha = hp(h) if h else 0
            gen_like = kind == 'gen'
            pw = {**W, 'landmarks': [l for l in W['landmarks'] if kind != 'gen' or True]}
            wid = (2 * P + GAP)
            x0 = GAP + (slot % 3) * (wid + GAP); y0 = GAP + (slot // 3) * (P + GAP)
            hh = h if crop else None
            svg.append(panel_svg(pw, b, x0, y0, L, widen=gen_like, hull=hh))
            svg.append(panel_svg({**pw, 'landmarks': []}, [], x0 + P + GAP, y0, L + '\'', widen=gen_like, hull=hh))
            rows[L] = {'panel': pid, 'kind': kind, 'sheet': sh, 'buildings_in_window': len(inw), 'built_cover_of_window': round(ba / 360000, 3),
                       'hull_fill_of_window': round(ha / 360000, 3), 'built_cover_of_hull': round(ba / ha, 3) if ha else None, **({'P': W['P']} if 'P' in W else {})}
        W_ = 3 * (2 * P + GAP) + 4 * GAP; H_ = 4 * P + 5 * GAP + FOOT
        png(''.join(svg), f'{outd}/{"size" if sh == "A" else "crop"}.png', W_, H_)
        key[sh] = {'seed': seed, 'panels': rows}
    json.dump(key, open(f'{outd}/key.json', 'w'), indent=1, sort_keys=True)
    L_ = ['# X1 numbers: open only after the picks are written (kinds are named here, slots are not) (built cover = footprint area of buildings with centre in the 600 m window / 360 000 m2; hull fill = buffered convex hull of the buildings, clipped to the window / window)', '']
    for sh in 'AB':
        L_ += [f'## Sheet {sh} ({"size: window filled, no crop" if sh == "A" else "crop: panels masked to the hull"})', '', '| panel | kind | P | bldgs | cover of window | hull fill | cover of hull |', '|---|---|---|---|---|---|---|']
        for r in sorted(key[sh]['panels'].values(), key=lambda r: (r['kind'], r['panel'])): L_.append(f"| {r['panel']} | {r['kind']} | {r.get('P', '')} | {r['buildings_in_window']} | {r['built_cover_of_window']} | {r['hull_fill_of_window']} | {r['built_cover_of_hull']} |")
        L_.append('')
    open(f'{outd}/numbers.md', 'w').write('\n'.join(L_))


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


# ---- Y3 (cogrowth): held-out pool lineup. 8 grown (scratch/y3-in/<town>-<a|b>.json from y3_lineup.ts), 4 controls (real streets + B1),
# 1 degraded (X2 step d), 2 real streets + real buildings. All panels draw the same reserved kinds (water, castle, worship, market) and landmarks.
Y3_CTRL = ['Beverley-P3', 'Richmond-P3', 'Telc-P1', 'Freistadt-P1']; Y3_DEGR = 'Richmond-P1'; Y3_REAL = ['Beverley-P2', 'Freistadt-P3']
Y3_GEN = [f'{t}-{s}' for t in ('Beverley', 'Richmond', 'Telc', 'Freistadt') for s in 'ab']
KEEP = ('water', 'castle', 'worship', 'market')


def y3():
    from osm_to_graph import window_input, load_town
    sys.path.insert(0, f'{HERE}/../cogrowth'); sys.path.insert(0, f'{HERE}/../skeletons')
    import x2_ablate as X, k0_measure as K
    global SC, P
    SC = 0.5; P = int(CROP * SC)
    outd = f'{HERE}/../cogrowth/out/Y3'; os.makedirs(outd, exist_ok=True)
    cat = json.load(open(f'{HERE}/out/C1/catalogue.json'))
    pool = {w['id']: (t['town'], w) for t in cat['towns'] if t['role'] == 'pool' for w in t['windows']}
    towns = {}; pan = []  # (id, source, W, blds)
    flt = lambda W: {**W, 'reserved': [r for r in W['reserved'] if r['kind'] in KEEP], 'landmarks': [l for l in W['landmarks'] if l['kind'] in ('worship', 'castle')]}
    for wid in Y3_CTRL + [Y3_DEGR] + Y3_REAL:
        tn, w = pool[wid]
        if tn not in towns: towns[tn] = load_town(tn)
        W = flt(window_input(towns[tn], *w['centre_m']))
        if wid == Y3_DEGR:
            W['streets'] = [s for s in W['streets'] if s['cls'] != 'path']
            W['streets'] = X.drop_chords(W['streets'])[0]; W['streets'] = X.straighten(W['streets'])
        if wid in Y3_REAL: pan.append((wid, 'real-with-buildings', W, W['buildings'])); continue
        n = 'Y3-' + wid; W = dict(W); real_b = W['buildings']; W['buildings'] = []
        json.dump(W, open(f'{INDIR}/{n}.json', 'w'))
        pan.append((wid, 'degraded' if wid == Y3_DEGR else 'control', W, n))
    ids = [p[3] for p in pan if isinstance(p[3], str)]
    subprocess.run(['node', 'spikes/M2/oracle/b1.ts'] + ids, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    pan = [(a, k, W, json.load(open(f'{ROOT}/scratch/B1-in/{b}.out.json'))['buildings']) if isinstance(b, str) else (a, k, W, b) for a, k, W, b in pan]
    for g in Y3_GEN:
        W = json.load(open(f'{ROOT}/scratch/y3-in/{g}.json')); pan.append((g, 'grown', W, W['buildings']))
    order = list(range(len(pan))); random.Random(77).shuffle(order)
    svg, key, rows = [], {}, []
    hp = lambda c: abs(c)
    for slot, idx in enumerate(order):
        pid, kind, W, b = pan[idx]; Lb = 'ABCDEFGHIJKLMNO'[slot]; gen = kind == 'grown'
        x0 = GAP + (slot % 3) * (2 * P + 2 * GAP); y0 = GAP + (slot // 3) * (P + GAP)
        svg.append(panel_svg(W, b, x0, y0, Lb, widen=gen))
        svg.append(panel_svg({**W, 'landmarks': []}, [], x0 + P + GAP, y0, Lb + "'", widen=gen))
        inw = [x for x in b if abs(cen(x)[0]) <= 300 and abs(cen(x)[1]) <= 300]
        m = {'cover': round(sum(area(x) for x in inw) / 360000, 3), 'bldgs': len(inw)}
        try: m.update({k: round(v, 2) for k, v in K.measure(K.edges_of(W['streets'], (0, 0))).items() if k in ('len_total', 'foot_share', 'faces_all_n', 'face_all_cv', 'deadends_per_km', 'junctions_per_km', 'stroke_mean_m')})
        except Exception as e: m['err'] = str(e)
        key[Lb] = {'panel': pid, 'source': kind, **m}
    png(''.join(svg), f'{outd}/lineup.png', 3 * (2 * P + 2 * GAP) + GAP - GAP, 5 * P + 6 * GAP + FOOT)
    json.dump({'seed': 77, 'panels': key}, open(f'{outd}/key.json', 'w'), indent=1, sort_keys=True)
    cols = ['source', 'cover', 'bldgs', 'len_total', 'foot_share', 'faces_all_n', 'face_all_cv', 'deadends_per_km', 'junctions_per_km', 'stroke_mean_m']
    L_ = ['# Y3 numbers (opens the key; read only after the picks). K0 on the 600 m panel window centred on the panel, length in m/ha.', '',
          '| slot | panel | ' + ' | '.join(cols) + ' |', '|---|---|' + '---|' * len(cols)]
    for Lb in sorted(key): L_.append(f"| {Lb} | {key[Lb]['panel']} | " + ' | '.join(str(key[Lb].get(c, '')) for c in cols) + ' |')
    from collections import Counter
    L_ += ['', 'panel counts by source: ' + ', '.join(f'{k} {v}' for k, v in sorted(Counter(v['source'] for v in key.values()).items()))]
    info = json.load(open(f'{ROOT}/scratch/y3-in/info.json'))
    L_ += ['', 'grown window centre shift from the market (m) and cover: ' + '; '.join(f"{k} {v['shift']} {v['coverWindow']}" for k, v in sorted(info.items())), '']
    open(f'{outd}/numbers.md', 'w').write('\n'.join(L_))
    # era sheet: two grown towns x 4 eras, same window per town
    svg = []
    for r, al in enumerate(('Beverley-a', 'Telc-b')):
        for c, y in enumerate((1250, 1600, 1850, 1930)):
            W = json.load(open(f'{ROOT}/scratch/y3-in/{al}-{y}.json'))
            svg.append(panel_svg(W, W['buildings'], GAP + c * (P + GAP), GAP + r * (P + GAP), 'ab'[r] + str(c + 1), f'era {y}', widen=True))
    png(''.join(svg), f'{outd}/era.png', 4 * P + 5 * GAP, 2 * P + 3 * GAP + FOOT)


def main():
    if sys.argv[1] == 'G-era': return era_sheet()
    if sys.argv[1] in ('X1prep', 'X1'): return x1(sys.argv[1])
    if sys.argv[1] == 'Y3': return y3()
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
