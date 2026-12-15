#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/skeletons K1b). Drafts types/y-fork.json and types/bridge-town.json: hand-placed primitives
# (main routes, market, church close, spurs) plus rows of irregular back lanes / ginnels generated along routes with a seeded RNG.
import json, math, random, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
R1 = lambda v: round(v, 1)

class Route:
    def __init__(s, pts):
        s.P = pts; s.cum = [0.0]
        for a, b in zip(pts, pts[1:]): s.cum.append(s.cum[-1] + math.dist(a, b))
        s.L = s.cum[-1]
    def at(s, d, off=0.0):
        d = max(0, min(s.L, d)); i = 0
        while i < len(s.P) - 2 and s.cum[i + 1] < d: i += 1
        a, b = s.P[i], s.P[i + 1]; seg = s.cum[i + 1] - s.cum[i] or 1; t = (d - s.cum[i]) / seg
        dx, dy = (b[0] - a[0]) / seg, (b[1] - a[1]) / seg
        # smooth the normal over +-25 m
        j = s.dir(d - 25); k = s.dir(d + 25); nx, ny = -(j[1] + k[1]), (j[0] + k[0]); l = math.hypot(nx, ny) or 1
        return (a[0] + t * (b[0] - a[0]) + off * nx / l, a[1] + t * (b[1] - a[1]) + off * ny / l)
    def dir(s, d):
        d = max(0, min(s.L, d)); i = 0
        while i < len(s.P) - 2 and s.cum[i + 1] < d: i += 1
        a, b = s.P[i], s.P[i + 1]; l = math.dist(a, b) or 1; return ((b[0] - a[0]) / l, (b[1] - a[1]) / l)

def seg_dist(a, b, c, d):
    def px(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; l = dx * dx + dy * dy or 1; t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return math.dist(p, (a[0] + t * dx, a[1] + t * dy))
    def cr(a, b, c, d):
        o = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        return o(a, b, c) * o(a, b, d) < 0 and o(c, d, a) * o(c, d, b) < 0
    if cr(a, b, c, d): return 0
    return min(px(a, c, d), px(b, c, d), px(c, a, b), px(d, a, b))

def build(name, title, stages, anchors, primitives, routes, spurs, groups, fit=None, seed=1):
    rnd = random.Random(seed); edges = []; ids = {}
    def add(id, cls, since, path, **kw):
        e = dict(id=id, cls=cls, since=since, path=[[R1(p[0]), R1(p[1])] + ([p[2]] if len(p) > 2 else []) for p in path], **kw); edges.append(e); return e
    for p in primitives: add(*p[:4], **(p[4] if len(p) > 4 else {}))
    # route rows: each route = dict(id, pts, base (distance of station 0 from market), bump (era delay), sides {+1:rows,-1:rows}, s0,s1, main (id) )
    segs = []   # (a,b,eid, routeIdx) for conflict checks
    for r in routes:
        R = Route(r['pts']); L = R.L
        st = [0.0]
        while st[-1] < L - 20: st.append(st[-1] + rnd.uniform(26, 40))
        st.append(L); n = len(st)
        mainpts = [R.at(d) for d in st]; mainpts[0] = r['pts'][0]; mainpts[-1] = r['pts'][-1]
        r['main_vertices'] = mainpts
        if r.get('emit_main', True): add(r['id'], 'main', 1100, mainpts, **r.get('main_kw', {}))
        rows = {}
        for side, nrows in r['sides'].items():
            off = 0.0
            for k in range(1, nrows + 1):
                off += rnd.uniform(27, 43); ph = rnd.uniform(0, 6.28); amp = rnd.uniform(0.04, 0.12)
                row = []
                for i, d in enumerate(st):
                    if d < r.get('s_min', 0) + 5 * k and i > 0: row.append(None); continue
                    dd = d + rnd.uniform(-7, 7)
                    o = side * off * (1 + amp * math.sin(0.02 * d + ph)) + rnd.uniform(-2.5, 2.5)
                    score = r['base'] + d + 62 * (k - 1) + rnd.uniform(-35, 35) + r.get('bump', 0)
                    if score > r.get('maxscore', 600): row.append(None); continue
                    since = 1250 if score < 110 and k <= 2 else 1600 if score < 320 else 1850 if score < 470 else 1930
                    row.append((R.at(dd, o), since))
                rows[(side, k)] = row
        for (side, k), row in sorted(rows.items(), key=lambda kv: (kv[0][1], -kv[0][0])):
            tag = f"{r['id']}{'N' if side > 0 else 'S'}{k}"
            for i in range(n - 1):
                a, b = row[i], row[i + 1]
                if not a or not b: continue
                since = max(a[1], b[1]); cls = 'lane'
                segs.append((a[0], b[0], f"{tag}_{i}", 'lane', since, r['id'], k, side))
            # connectors to the previous row (row 0 = main route)
            for i in range(n):
                cur = row[i]
                if not cur: continue
                prev = (mainpts[i], 1100) if k == 1 else rows[(side, k - 1)][i]
                if not prev: continue
                if i % 3 == 0 or rnd.random() < 0.55:
                    j = i
                    cls = 'street' if (k == 1 and i % 4 == 0 and cur[1] <= 1600) else 'path'
                    if cls == 'path' and rnd.random() < 0.25: cls = 'lane'
                    segs.append((prev[0], cur[0], f"{tag}c{i}", cls, max(cur[1], prev[1]), r['id'], k, side))
    # spurs (priority just after primitives): street leaving a main vertex, with cul-de-sac lanes
    spursegs = []
    for sp in spurs:
        mv = [r for r in routes if r['id'] == sp['route']][0]['main_vertices']; v0 = mv[sp['i']]
        ang = math.radians(sp['ang']); pts = [v0]; L = sp['len']; x, y = v0; seg_n = max(3, int(L / 38))
        for q in range(seg_n):
            ang += math.radians(rnd.uniform(-9, 9)); x += 38 * math.cos(ang); y += 38 * math.sin(ang); pts.append((x, y))
        add(sp['id'], 'street', sp['since'], pts)
        for q in range(2, len(pts) - 1, 2):
            sgn = 1 if (q // 2) % 2 else -1; a = math.atan2(pts[q + 1][1] - pts[q][1], pts[q + 1][0] - pts[q][0]) + sgn * math.pi / 2
            ln = rnd.uniform(60, 110); e = (pts[q][0] + ln * math.cos(a) * 0.5, pts[q][1] + ln * math.sin(a) * 0.5); e2 = (pts[q][0] + ln * math.cos(a), pts[q][1] + ln * math.sin(a))
            add(f"{sp['id']}_cd{q}", 'lane', sp['since'] + 80 if sp['since'] < 1930 else 1930, [pts[q], e, e2])
    # conflict pruning against primitives, spurs and earlier-accepted segments (crossing or < 9 m without sharing an end)
    def vkey(p): return (round(p[0], 1), round(p[1], 1))
    solid = [(tuple(a[:2]), tuple(b[:2])) for e in edges for a, b in zip(e['path'], e['path'][1:])]
    # main routes also solid
    ends = {vkey(p) for e in edges for p in (e['path'][0], e['path'][-1])} | {vkey(p) for e in edges for p in e['path']}
    acc = []
    prio = {'street': 0, 'lane': 1, 'path': 2}
    segs.sort(key=lambda s: (s[6], prio[s[3]], s[2]))
    grid = {}
    def cells(a, b):
        for cx in range(int(min(a[0], b[0]) // 40) - 1, int(max(a[0], b[0]) // 40) + 2):
            for cy in range(int(min(a[1], b[1]) // 40) - 1, int(max(a[1], b[1]) // 40) + 2): yield (cx, cy)
    for a, b in solid:
        for c in cells(a, b): grid.setdefault(c, []).append((a, b))
    kept = []
    for s in segs:
        a, b = s[0], s[1]; ok = True; seen = set()
        for c in cells(a, b):
            for (p, q) in grid.get(c, []):
                if (p, q) in seen: continue
                seen.add((p, q))
                shared = {vkey(a), vkey(b)} & {vkey(p), vkey(q)}
                if shared and len(shared) == 1:
                    # only the shared endpoint may touch; reject if angle is tiny (sliver)
                    continue
                if seg_dist(a, b, p, q) < 9: ok = False; break
            if not ok: break
        if ok and math.dist(a, b) > 8:
            kept.append(s)
            for c in cells(a, b): grid.setdefault(c, []).append((a, b))
    # connectivity from the route main vertices: keep only segments reachable from edges
    adj = {}
    for e in edges:
        for p in e['path']: adj.setdefault(vkey(p), set())
    for s in kept:
        adj.setdefault(vkey(s[0]), set()).add(vkey(s[1])); adj.setdefault(vkey(s[1]), set()).add(vkey(s[0]))
    # primitive edges are one connected structure by construction; add their own connectivity
    for e in edges:
        for p, q in zip(e['path'], e['path'][1:]): adj[vkey(p)].add(vkey(q)); adj[vkey(q)].add(vkey(p))
    root = vkey(edges[0]['path'][0]); seen = {root}; q = [root]
    while q:
        u = q.pop()
        for v in adj[u]:
            if v not in seen: seen.add(v); q.append(v)
    nk = 0
    for s in kept:
        if vkey(s[0]) in seen and vkey(s[1]) in seen:
            add(s[2], s[3], s[4], [s[0], s[1]]); nk += 1
    byid = {e['id'] for e in edges}
    opt = []
    for g in groups:
        eids = [e['id'] for e in edges if any(e['id'].startswith(pre) for pre in g['prefix'])]
        o = dict(name=g['name'], edges=eids)
        if 'needs' in g: o['needs'] = g['needs']
        opt.append(o)
    doc = dict(id=name, name=title, note="Claude-drafted (K1b), normalised frame: market at the origin. Primitives hand-placed; lane rows / ginnels generated by draft_k1b.py (seeded) so edit the script or the JSON.",
               stages=stages, anchors=anchors, **({'fit': fit} if fit else {}), edges=edges, optional=opt)
    json.dump(doc, open(f"{HERE}/types/{name}.json", 'w'), indent=None, separators=(',', ':'))
    print(name, len(edges), 'edges; generated kept', nk, 'of', len(segs))

# ---------------- Y-fork with funnel market
stem = [(-70, 0), (-140, -6), (-220, 0), (-300, -4), (-380, 6), (-450, 10)]
neb = [(140, 42), (200, 70), (280, 100), (360, 128), (450, 160)]
seb = [(140, -42), (205, -62), (280, -88), (360, -120), (450, -150)]
prims = [
    ('mktN', 'market', 1200, [(-70, 0), (-20, 10), (40, 26), (100, 43), (140, 42), (168, 0)]),
    ('mktS', 'market', 1200, [(-70, 0), (-22, -11), (38, -27), (98, -40), (140, -42), (168, 0)]),
    ('churchSt', 'street', 1200, [(168, 0), (200, 3), (228, 8)]),
    ('close', 'lane', 1200, [(228, 8), (250, 35, 'church'), (285, 36, 'church'), (310, 8, 'church'), (285, -24, 'church'), (250, -22, 'church')]),
    ('crotchLn', 'lane', 1600, [(310, 8), (350, 10), (392, 4), (430, 2)]),
    ('crotchX', 'path', 1850, [(350, 10), (352, 52)]),   # ends on NE rows? pruned if nothing
    ('kerbX1', 'path', 1600, [(-20, 10), (-14, 38), (-8, 62)]),
    ('kerbX2', 'path', 1600, [(-22, -11), (-17, -40), (-10, -66)]),
    ('castleLn', 'lane', 1200, [(-220, 0), (-226, 60), (-232, 118), (-236, 160, 'castle')]),
]
routes = [
    dict(id='stem', pts=stem, base=70, sides={1: 7, -1: 7}, s_min=40, emit_main=True),
    dict(id='neb', pts=neb, base=140, sides={1: 7, -1: 2}, emit_main=True, main_kw=dict(widenedAt=1930)),
    dict(id='seb', pts=seb, base=140, sides={1: 2, -1: 7}, emit_main=True, main_kw=dict(widenedAt=1850)),
]
spurs = [dict(id='spurW', route='stem', i=9, ang=125, len=170, since=1850), dict(id='spurE', route='seb', i=9, ang=-70, len=150, since=1930)]
groups = [dict(name='castle', needs='castle', prefix=['castleLn']), dict(name='crotch-street', prefix=['crotchLn', 'crotchX']),
          dict(name='kerb-corner-streets', prefix=['kerbX']), dict(name='late-spurs', prefix=['spurW', 'spurE'])]
stages = {"1250": "stem route, funnel market (two kerb lines widening toward the fork), two branch routes, church close in the crotch",
          "1600": "back lanes both sides of stem and branches (irregular), ginnels, corner streets, crotch lane",
          "1850": "outer rows extend along the routes, spur street, cross ginnels fill blocks",
          "1930": "outer-row extensions and a late spur with cul-de-sacs"}
anchors = {"market": {"at": [0, 0]}, "gate:W": {"at": [-450, 10]}, "gate:NE": {"at": [450, 160]}, "gate:SE": {"at": [450, -150]},
           "church": {"at": [270, 6]}, "castle": {"at": [-236, 160], "optional": True}}
# dynamic mkt vertex alignment: crotchX/kerbX end at row vertices only if they happen to exist; kept simple
build('y-fork', 'Y-fork: stem route splits at a funnel market into two branch routes', stages, anchors, prims, routes, spurs, groups, seed=11)

# ---------------- Bridge town
mainW = [(-70, 0), (-140, 6), (-220, 0), (-300, -6), (-380, 2), (-450, 8)]
bridgeSt = [(70, 0), (100, 4), (130, 2), (160, 0)]
farE = [(210, 0), (260, 3), (330, 8), (400, 3), (450, 0)]
quayN = [(160, 0), (152, 60), (144, 150), (150, 260), (146, 330)]
quayS = [(160, 0), (150, -55), (146, -150), (141, -240), (147, -330)]
prims2 = [
    ('mktN', 'market', 1200, [(-70, 0), (-35, 19), (0, 20), (35, 19), (70, 0)]),
    ('mktS', 'market', 1200, [(-70, 0), (-35, -19), (0, -20), (35, -19), (70, 0)]),
    ('bridge', 'main', 1250, [(160, 0), (185, 2), (210, 0)], dict(bridge=True)),
    ('quayN', 'street', 1250, quayN), ('quayS', 'street', 1600, quayS),
    ('churchSt', 'street', 1200, [(-35, 19), (-48, 52), (-60, 78)]),
    ('close', 'lane', 1200, [(-60, 78), (-70, 100, 'church'), (-98, 122, 'church'), (-132, 112, 'church'), (-142, 84, 'church')]),
    ('fqN', 'street', 1600, [(210, 0), (232, 55), (240, 130), (236, 210), (242, 290)]),
    ('fqS', 'street', 1600, [(210, 0), (228, -50), (236, -130), (232, -220), (238, -300)]),
    ('castleLn', 'lane', 1200, [(-300, -6), (-306, -70), (-312, -130), (-316, -170, 'castle')]),
]
routes2 = [
    dict(id='mainW', pts=mainW, base=70, sides={1: 7, -1: 7}, s_min=40),
    dict(id='bridgeSt', pts=bridgeSt, base=70, sides={1: 3, -1: 3}),
    dict(id='farE', pts=farE, base=210, bump=60, sides={1: 5, -1: 5}, main_kw=dict(widenedAt=1930), maxscore=560),
    dict(id='qrowN', pts=quayN, base=100, sides={-1: 4}, emit_main=False),
    dict(id='qrowS', pts=quayS, base=100, sides={-1: 4}, emit_main=False),
]
spurs2 = [dict(id='spurW', route='mainW', i=8, ang=-120, len=170, since=1850), dict(id='spurF', route='farE', i=7, ang=60, len=140, since=1930)]
groups2 = [dict(name='castle', needs='castle', prefix=['castleLn']), dict(name='far-bank', prefix=['farE', 'fqN', 'fqS', 'spurF']),
           dict(name='quay-rows', prefix=['qrowN', 'qrowS']), dict(name='late-spur', prefix=['spurW'])]
stages2 = {"1250": "main route, street market on the near bank, bridge street and bridge, church close, north quay",
           "1600": "back lanes, south quay, far-bank lane and quay streets, ginnels",
           "1850": "outer rows along the route and quay, far-bank rows, spur street",
           "1930": "outer-row extensions, far-bank spur, widened far-bank main"}
anchors2 = {"market": {"at": [0, 0]}, "gate:W": {"at": [-450, 8]}, "gate:E": {"at": [450, 0]}, "church": {"at": [-100, 100]}, "castle": {"at": [-316, -170], "optional": True}}
build('bridge-town', 'Bridge town: route crosses a river by bridge, market on the near bank, bridge street', stages2, anchors2, prims2, routes2, spurs2, groups2, fit=dict(bridge=[160, 210]), seed=23)
