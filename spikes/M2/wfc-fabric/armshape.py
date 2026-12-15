# SPDX-License-Identifier: GPL-3.0-or-later
# Throwaway (W1a): route-shape table for arm-*.json vs the reference targets. usage: python3 -I armshape.py out/W1 [tag]
import sys, json, math
sys.path.insert(0, '.')
import shape as S
T = dict(sin_run=1.43, sin_100_max=1.34, sharp50=80.7, doubleback=0, nearloop_pts=0)
d = sys.argv[1]; R = 300.0
print('| case | road | role | len r300 | sin run | sin100 | sharp50 | dback | nearloop |'); print('|---|---|---|---|---|---|---|---|---|')
print(f"| target (ref max) | | | | {T['sin_run']} | {T['sin_100_max']} | {T['sharp50']:.0f} | 0 | 0 |")
tot = {}
for c in ['town-s0', 'town-s1', 'town-s2', 'town-s3', 'town-s4', 'river-town-s0']:
    a = json.load(open(f'{d}/arm-{c}.json')); M = a['M']; nroad = 0; bad = 0; bearings = []
    for s in a['streets']:
        if s['role'] in ('quay',): continue
        pl = [(p[0]-M[0], p[1]-M[1]) for p in s['pl']]
        # start at the vertex nearest M, run to the end farther from M; clip to r300
        i0 = min(range(len(pl)), key=lambda i: math.hypot(*pl[i]))
        for seg in (pl[i0:], pl[:i0+1][::-1]):
            if len(seg) < 2 or math.hypot(*seg[-1]) < 120: continue
            out = [seg[0]]
            for p in seg[1:]:
                if math.hypot(*p) <= R: out.append(p)
                else: break
            if len(out) < 2: continue
            if len(out) < len(seg):
                p = seg[len(out)]; q = out[-1]; dd = (p[0]-q[0], p[1]-q[1]); A = dd[0]**2+dd[1]**2; B = 2*(q[0]*dd[0]+q[1]*dd[1]); C = q[0]**2+q[1]**2-R*R
                t = (-B+math.sqrt(max(0, B*B-4*A*C)))/(2*A); out.append((q[0]+dd[0]*t, q[1]+dd[1]*t))
            if S.plen(out) < 80: continue
            m = S.measure(out); nroad += 1
            ok = all(m[k] <= T[k] + 1e-9 for k in T); bad += (not ok)
            q = next((v for v in out if math.hypot(*v) >= 100), out[-1]); bearings.append(math.degrees(math.atan2(q[1]-out[0][1], q[0]-out[0][0])))
            print(f"| {c} | {s['id']} | {s['role']} | {m['len']:.0f} | {m['sin_run']:.2f}{'' if m['sin_run']<=T['sin_run'] else ' X'} | {m['sin_100_max']:.2f}{'' if m['sin_100_max']<=T['sin_100_max'] else ' X'} | {m['sharp50']:.0f}{'' if m['sharp50']<=T['sharp50'] else ' X'} | {m['doubleback']}{'' if not m['doubleback'] else ' X'} | {m['nearloop_pts']}{'' if not m['nearloop_pts'] else ' X'} |")
    b = sorted(bearings); gaps = [(b[(i+1) % len(b)]-b[i]) % 360 for i in range(len(b))] if len(b) > 1 else [360]
    print(f"| {c} | SUMMARY | | | roads {nroad} | min angle {min(gaps):.0f} | out-of-target {bad} | | |")
