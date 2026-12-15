#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Provenance: original (spike M2/oracle O2a helper). Geometry for fragments: clip, split at crossings, planarity check.
import math

def clip(a, b, h):
    """Liang-Barsky: segment a-b clipped to [-h,h]^2 or None."""
    t0, t1 = 0.0, 1.0; dx, dy = b[0] - a[0], b[1] - a[1]
    for p, q in ((-dx, a[0] + h), (dx, h - a[0]), (-dy, a[1] + h), (dy, h - a[1])):
        if p == 0:
            if q < 0: return None
        else:
            r = q / p
            if p < 0:
                if r > t1: return None
                t0 = max(t0, r)
            else:
                if r < t0: return None
                t1 = min(t1, r)
    if t1 <= t0: return None
    return ((round(a[0] + t0 * dx, 2), round(a[1] + t0 * dy, 2)), (round(a[0] + t1 * dx, 2), round(a[1] + t1 * dy, 2)))

def seg_x(a, b, c, d):
    """proper interior intersection point of ab and cd, or None."""
    r = (b[0] - a[0], b[1] - a[1]); s = (d[0] - c[0], d[1] - c[1])
    den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-9: return None
    t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den
    u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
    e = 1e-6
    if e < t < 1 - e and e < u < 1 - e: return (round(a[0] + t * r[0], 2), round(a[1] + t * r[1], 2))
    return None

def build_graph(segs):
    """segs: list of (a, b, osm, cls). Returns (verts, edges[(i,j,osm,cls)]) planar: split at crossings, shared vertices by coordinate."""
    segs = [s for s in segs if s[0] != s[1]]
    cuts = [[] for _ in segs]
    for i in range(len(segs)):
        for j in range(i + 1, len(segs)):
            p = seg_x(segs[i][0], segs[i][1], segs[j][0], segs[j][1])
            if p: cuts[i].append(p); cuts[j].append(p)
    vid, verts, edges = {}, [], {}
    def V(p):
        if p in vid: return vid[p]
        for q in verts:
            if abs(q[0] - p[0]) < 0.15 and abs(q[1] - p[1]) < 0.15: vid[p] = vid[tuple(q)]; return vid[p]
        vid[p] = len(verts); verts.append(list(p))
        return vid[p]
    for s, c in zip(segs, cuts):
        a = s[0]
        pts = sorted(set(c), key=lambda p: (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2)
        chain = [s[0]] + pts + [s[1]]
        for p, q in zip(chain, chain[1:]):
            if p == q: continue
            i, j = V(p), V(q)
            if i == j: continue
            k = (min(i, j), max(i, j))
            if k not in edges: edges[k] = (k[0], k[1], s[2], s[3])
    return verts, [edges[k] for k in sorted(edges)]

def planar_ok(verts, edges, tol=0.05):
    """no proper crossings; no vertex inside another edge's interior."""
    n = len(edges)
    for i in range(n):
        a, b = verts[edges[i][0]], verts[edges[i][1]]
        for j in range(i + 1, n):
            c, d = verts[edges[j][0]], verts[edges[j][1]]
            if seg_x(a, b, c, d): return False
        for v, p in enumerate(verts):
            if v in edges[i][:2]: continue
            dx, dy = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dy * dy
            t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2
            if 0 < t < 1 and math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < tol: return False
    return True

def streets_of(verts, edges):
    """merge edges through degree-2 vertices into chains; returns [(bearing deg mod 180 end to end, length)] (closed loops skipped)."""
    adj = {}
    for k, e in enumerate(edges): adj.setdefault(e[0], []).append(k); adj.setdefault(e[1], []).append(k)
    used = set(); out = []
    L = lambda k: math.hypot(verts[edges[k][0]][0] - verts[edges[k][1]][0], verts[edges[k][0]][1] - verts[edges[k][1]][1])
    def walk(v, k):
        chain = [k]; used.add(k)
        while True:
            e = edges[k]; w = e[1] if e[0] == v else e[0]
            if len(adj[w]) != 2: return chain, w
            nk = [x for x in adj[w] if x != k][0]
            if nk in used: return chain, w
            chain.append(nk); used.add(nk); v, k = w, nk
    for v in sorted(adj):
        if len(adj[v]) == 2: continue
        for k in sorted(adj[v]):
            if k in used: continue
            chain, end = walk(v, k)
            a, b = verts[v], verts[end]
            if a != b: out.append((math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) % 180, sum(L(c) for c in chain)))
    return out

def grid_share(verts, edges, tol=15, minlen=12):
    """length-weighted share of streets (merged chains >= minlen m, end-to-end bearing) within tol deg of an orthogonal axis pair;
    also the weaker family's share and the street count of the weaker family (guard: >= 3)."""
    es = [(x, L) for x, L in streets_of(verts, edges) if L >= minlen]
    tot = sum(L for _, L in es)
    if len(es) < 6 or tot < 100: return 0.0, 0.0, 0
    dd = lambda x, y: min(abs(x - y) % 180, 180 - abs(x - y) % 180)
    best = None
    for th in range(90):
        fa = [L for x, L in es if dd(x, th) <= tol]; fb = [L for x, L in es if dd(x, th + 90) <= tol]
        if min(len(fa), len(fb)) < 3: continue
        sc = (sum(fa) + sum(fb)) / tot
        if best is None or sc > best[0]: best = (sc, min(sum(fa), sum(fb)) / tot, min(len(fa), len(fb)))
    return best if best else (0.0, 0.0, 0)
