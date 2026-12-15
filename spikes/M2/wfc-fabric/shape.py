# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1a): route-shape measures shared by the OSM reference and the armature. Run from this dir.
import math, sys, json
sys.path.insert(0, '../plan-units'); sys.path.insert(0, '.')
dist = math.dist
def resample(pl, step=5.0):
    out = [tuple(pl[0])]; carry = 0.0
    for a, b in zip(pl, pl[1:]):
        L = dist(a, b)
        if L == 0: continue
        t = step - carry
        while t <= L + 1e-9:
            out.append((a[0]+(b[0]-a[0])*t/L, a[1]+(b[1]-a[1])*t/L)); t += step
        carry = L - (t - step)
    if dist(out[-1], pl[-1]) > 1: out.append(tuple(pl[-1]))
    return out
def plen(pl): return sum(dist(a, b) for a, b in zip(pl, pl[1:]))
def hd(a, b): return math.atan2(b[1]-a[1], b[0]-a[0])
def adiff(h1, h2):
    d = abs(h1-h2) % (2*math.pi); return math.degrees(min(d, 2*math.pi-d))
def at(pl, cum, s):
    # point at arc length s
    s = max(0, min(cum[-1], s)); lo, hi = 0, len(cum)-1
    while hi-lo > 1:
        m = (lo+hi)//2
        if cum[m] <= s: lo = m
        else: hi = m
    L = cum[hi]-cum[lo]; t = 0 if L == 0 else (s-cum[lo])/L
    return (pl[lo][0]+(pl[hi][0]-pl[lo][0])*t, pl[lo][1]+(pl[hi][1]-pl[lo][1])*t)
def measure(pl):
    """pl: one route polyline, centre -> edge. Returns dict of shape measures."""
    p = resample(pl, 5.0); cum = [0.0]
    for a, b in zip(p, p[1:]): cum.append(cum[-1]+dist(a, b))
    Ltot = cum[-1]; r = {'len': Ltot, 'sin_run': Ltot/max(1e-9, dist(p[0], p[-1]))}
    w100 = []; s = 0.0
    while s + 100 <= Ltot + 1e-9:
        a, b = at(p, cum, s), at(p, cum, s+100); w100.append(100/max(1e-9, dist(a, b))); s += 10
    r['sin_100_max'] = max(w100) if w100 else r['sin_run']
    sharp = 0.0; s = 0.0
    while s + 50 <= Ltot + 1e-9:
        a, m, b = at(p, cum, s), at(p, cum, s+25), at(p, cum, s+50)
        sharp = max(sharp, adiff(hd(a, m), hd(m, b))); s += 5
    r['sharp50'] = sharp
    # doubling back: heading of chord [s, s+20] vs [s+80, s+100] > 120 deg; count distinct stretches
    n = 0; inside = False; s = 0.0
    while s + 100 <= Ltot + 1e-9:
        bad = adiff(hd(at(p, cum, s), at(p, cum, s+20)), hd(at(p, cum, s+80), at(p, cum, s+100))) > 120
        if bad and not inside: n += 1
        inside = bad; s += 5
    r['doubleback'] = n
    # near-loop: two points < 40 m apart, > 150 m apart along the route
    nl = 0
    for i in range(len(p)):
        for j in range(i+1, len(p)):
            if cum[j]-cum[i] > 150 and dist(p[i], p[j]) < 40: nl += 1; break
    r['nearloop_pts'] = nl
    return r
