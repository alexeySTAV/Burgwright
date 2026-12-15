#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O2a). Cuts 125 m street fragments from the C1 source towns, labels roles from measures.
# Output: scratch/oracle-in/fragments.json (gitignored), out/O2a/library.png, out/O2a/counts.json. OSM data (c) OpenStreetMap contributors (ODbL).
import json, math, os, sys, hashlib, statistics
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import osm_to_graph as O
import fraglib as F
from PIL import Image, ImageDraw

HERE = O.HERE; CELL = 125.0; H = CELL / 2; RADIUS = 520.0
CAP = 0.20
ROLES = ['market-side ribbon', 'back-lane block', 'riverside', 'edge', 'planted grid']
GRP = O.GROUP

def main():
    cat = json.load(open(os.path.join(HERE, 'out/C1/catalogue.json')))
    src = sorted(t['town'] for t in cat['towns'] if t['role'] == 'source')
    top = {t['town']: set(t['info']['top_class']) for t in cat['towns']}
    frags = []
    for name in src:
        T = O.load_town(name); mx, my = T['market']
        water_polys = [r for r in T['reserved'] if r['kind'] == 'water' and 'poly' in r]
        cands = []
        n = int(RADIUS // CELL) + 1
        for i in range(-n, n + 1):
            for j in range(-n, n + 1):
                cx, cy = mx + i * CELL, my + j * CELL
                d = math.hypot(cx - mx, cy - my)
                if d > RADIUS: continue
                segs = []
                for s in T['streets']:
                    pl = [(p[0] - cx, p[1] - cy) for p in s['pl']]
                    for a, b in zip(pl, pl[1:]):
                        c = F.clip(a, b, H)
                        if c: segs.append((c[0], c[1], s['osm'], s['cls']))
                verts, edges = F.build_graph(segs)
                L = sum(math.hypot(verts[e[0]][0] - verts[e[1]][0], verts[e[0]][1] - verts[e[1]][1]) for e in edges)
                if L < 100: continue
                cands.append(dict(town=name, cx=round(cx, 1), cy=round(cy, 1), d=d, verts=verts, edges=edges, L=L))
        med = statistics.median(c['L'] for c in cands)
        for c in cands:
            cx, cy = c['cx'], c['cy']
            inb = lambda p: abs(p[0] - cx) <= H and abs(p[1] - cy) <= H
            res = []
            for r in T['reserved']:
                if 'poly' in r:
                    xs = [p[0] for p in r['poly']]; ys = [p[1] for p in r['poly']]
                    if max(xs) < cx - H or min(xs) > cx + H or max(ys) < cy - H or min(ys) > cy + H: continue
                    res.append({'kind': r['kind'], 'poly': [[round(p[0] - cx, 1), round(p[1] - cy, 1)] for p in r['poly']], 'holes': [[[round(p[0] - cx, 1), round(p[1] - cy, 1)] for p in h] for h in r['holes']]})
                else:
                    segs = [F.clip((a[0] - cx, a[1] - cy), (b[0] - cx, b[1] - cy), H) for a, b in zip(r['line'], r['line'][1:])]
                    segs = [s for s in segs if s]
                    if segs: res.append({'kind': r['kind'], 'lines': [[list(s[0]), list(s[1])] for s in segs], 'w': r['w']})
            # measures
            pts = [(cx - H + (a + .5) * 5, cy - H + (b + .5) * 5) for a in range(25) for b in range(25)]
            def cover(kind):
                rs = [r for r in T['reserved'] if r['kind'] == kind and 'poly' in r]
                return sum(1 for p in pts if any(O.pip(p, r['poly']) and not any(O.pip(p, h) for h in r['holes']) for r in rs)) / len(pts)
            wpoly = cover('water'); mkt = cover('market')
            wline = sum(math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) for r in res if r['kind'] == 'water' and 'lines' in r for s in r['lines'])
            ev = lambda e: math.hypot(c['verts'][e[0]][0] - c['verts'][e[1]][0], c['verts'][e[0]][1] - c['verts'][e[1]][1])
            topL = sum(ev(e) for e in c['edges'] if GRP[e[2]] in top[name])
            laneL = sum(ev(e) for e in c['edges'] if e[3] == 'lane'); roadL = sum(ev(e) for e in c['edges'] if e[3] in ('main', 'street'))
            dbox = max(0, abs(mx - cx) - H, 0) ** 2 + max(0, abs(my - cy) - H, 0) ** 2
            dbox = math.sqrt(dbox)
            gs, gmin, ne = F.grid_share(c['verts'], c['edges'])
            m = dict(market_cover=round(mkt, 3), water_cover=round(wpoly, 3), water_line_m=round(wline, 1), top_len_m=round(topL, 1),
                     lane_share=round(laneL / c['L'], 3), dist_market_box_m=round(dbox, 1), street_len_m=round(c['L'], 1), grid_share=round(gs, 3), grid_min_family=round(gmin, 3), road_len_m=round(roadL, 1), min_family_streets=ne,
                     rel_density=round(c['L'] / med, 3))
            roles = []
            if mkt > 0 or (dbox <= 150 and topL >= 30): roles.append('market-side ribbon')
            if m['lane_share'] >= 0.4 and roadL >= 40 and 'market-side ribbon' not in roles: roles.append('back-lane block')
            if wpoly >= 0.05 or wline >= 40: roles.append('riverside')
            if c['d'] >= 300 and m['rel_density'] <= 0.6 and 'market-side ribbon' not in roles: roles.append('edge')
            if gs >= 0.70 and ne >= 3: roles.append('planted grid')
            c.update(roles=roles, measures=m, reserved=res)
            frags.append(c)
    # cap per town at 20% of library (thin deterministically by hash)
    def key(f): return hashlib.md5(f"{f['town']}{f['cx']}{f['cy']}".encode()).hexdigest()
    byt = {}
    for f in frags: byt.setdefault(f['town'], []).append(f)
    tot = len(frags)
    while True:
        mxn = max(byt, key=lambda t: len(byt[t])); total = sum(len(v) for v in byt.values())
        if len(byt[mxn]) <= CAP * total: break
        # drop the fragment with the most common role set first, deterministic
        byt[mxn].sort(key=key); byt[mxn].pop()
    out = []
    for t in sorted(byt):
        for f in sorted(byt[t], key=lambda f: (f['cx'], f['cy'])):
            out.append({'id': f"{t}_{int(f['cx'])}_{int(f['cy'])}", 'town': t, 'box': [f['cx'] - H, f['cy'] - H, f['cx'] + H, f['cy'] + H], 'size_m': CELL,
                        'roles': f['roles'], 'measures': f['measures'], 'verts': f['verts'], 'edges': [list(e) for e in f['edges']], 'reserved': f['reserved']})
    json.dump(out, open(os.path.join(O.OUT, 'fragments.json'), 'w'), sort_keys=True)
    bad = [f['id'] for f in out if not F.planar_ok(f['verts'], [tuple(e) for e in f['edges']])]
    pr = {r: sum(1 for f in out if r in f['roles']) for r in ROLES}; pr['(none)'] = sum(1 for f in out if not f['roles'])
    pt = {}
    for f in out: pt[f['town']] = pt.get(f['town'], 0) + 1
    pc = {t: {r: sum(1 for f in out if f['town'] == t and r in f['roles']) for r in ROLES} for t in pt}
    od = os.path.join(HERE, 'out/O2a'); os.makedirs(od, exist_ok=True)
    json.dump({'n': len(out), 'before_cap': tot, 'per_role': pr, 'per_town': pt, 'per_town_role': pc, 'nonplanar': bad,
               'max_town_share': round(max(pt.values()) / len(out), 3)}, open(os.path.join(od, 'counts.json'), 'w'), indent=1, sort_keys=True)
    sheet(out, os.path.join(od, 'library.png'))
    print(json.dumps({'n': len(out), 'per_role': pr, 'per_town': pt, 'nonplanar': bad, 'before_cap': tot}))

def sheet(out, path):
    # up to 48: round-robin over roles (primary role = first listed, else 'none'), deterministic
    pick, seen = [], set()
    groups = {r: [f for f in out if f['roles'] and f['roles'][0] == r] for r in ROLES}
    groups['riverside'] = [f for f in out if 'riverside' in f['roles'] and f['roles'][0] != 'riverside'] + groups['riverside']
    towns_used = {}
    for r in groups: groups[r].sort(key=lambda f: hashlib.md5(f['id'].encode()).hexdigest())
    k = 0
    while len(pick) < 48 and any(groups.values()):
        for r in ROLES:
            if groups[r] and len(pick) < 48:
                f = groups[r].pop(0)
                if f['id'] not in seen: seen.add(f['id']); pick.append((r, f))
    S, cols = 160, 8; rows = (len(pick) + cols - 1) // cols
    im = Image.new('RGB', (cols * S, rows * (S + 14)), 'white'); d = ImageDraw.Draw(im)
    sc = (S - 8) / CELL
    col = {'main': (200, 60, 40), 'street': (60, 60, 60), 'lane': (120, 120, 120), 'path': (170, 170, 170)}
    for n, (r, f) in enumerate(pick):
        ox, oy = (n % cols) * S + 4, (n // cols) * (S + 14) + 14
        d.text((ox, oy - 12), r, fill=(0, 0, 0))
        cell = Image.new('RGB', (int(CELL * sc) + 1, int(CELL * sc) + 1), 'white'); d0 = d; d = ImageDraw.Draw(cell)
        P = lambda p: ((p[0] + H) * sc, (H - p[1]) * sc)
        for q in f['reserved']:
            c = (150, 190, 235) if q['kind'] == 'water' else (200, 225, 190) if q['kind'] in ('green', 'yard') else (235, 215, 160)
            if 'poly' in q: d.polygon([P(p) for p in q['poly']], fill=c)
            else:
                for a, b in q['lines']: d.line([P(a), P(b)], fill=c, width=max(1, int(q['w'] * sc)))
        for e in f['edges']:
            cl = e[3]; d.line([P(f['verts'][e[0]]), P(f['verts'][e[1]])], fill=col[cl], width={'main': 3, 'street': 2}.get(cl, 1))
        d.rectangle([0, 0, cell.width - 1, cell.height - 1], outline=(180, 180, 180)); im.paste(cell, (ox, oy)); d = d0
    im.save(path)

if __name__ == '__main__': main()
