#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# S10a: re-score out/S9d/both gate tables under v4 (G3 report-only; new m2pp by size class). Table-level: no sim re-run, so the box change is NOT in here.
# G2_new = G2_old_ratio x m2pp_old / m2pp_new  (ratio is gross area / (P x m2pp), linear in 1/m2pp). Band edges = the research note's ranges.
import csv, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'realdata')); import make_sites as M
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, '..', 'S9d', 'both')
RANGE = {('e','s'): (100, 140, 220), ('e','m'): (85, 120, 180), ('e','l'): (70, 100, 140), ('b','s'): (85, 120, 170), ('b','l'): (70, 100, 140)}
def cls(n):
    p = M.POP[n]
    if n in M.ENG: return ('e', 's' if p < 10000 else 'm' if p < 30000 else 'l')
    return ('b', 's' if p < 8000 else 'l')
rows = []
for t in 'A B1 B2 C'.split():
    rows += list(csv.DictReader(open(f'{D}/gate_{t}.tsv'), delimiter='\t'))
rows = [r for r in rows if r['site'] in M.POP]
ok = lambda v: v in ('pass', 'n/e', 'NaN', '')
def sp(r, g2ok, g3=False):
    ks = ['G1a', 'G1c', 'G4', 'G5', 'G6a', 'G6b', 'G6c'] + (['G3'] if g3 else [])
    return all(ok(r[k]) for k in ks) and g2ok
out = ['site\tm2pp_old\tm2pp_new\tclass\tG2_old\tG2_new\tG2_at_hi_density(m2pp_lo)\tG2_at_lo_density(m2pp_hi)\tG2_new_pass\tG2_edge_pass\tpass_S9d_rule\tpass_v4_G3_only\tpass_v4_m2pp_only\tpass_v4_both']
cnt = [0, 0, 0, 0]
for r in rows:
    n = r['site']; c = cls(n); lo, v, hi = RANGE[c]; old = 150.0 if c[0] == 'e' else 110.0
    g2o = float(r['G2_ratio(gross)']); g2n = g2o * old / v; e1 = g2o * old / lo; e2 = g2o * old / hi
    okn = 0.5 <= g2n <= 2.0; oke = 0.5 <= e1 <= 2.0 and 0.5 <= e2 <= 2.0
    p0 = r['SITE_PASS'] == 'pass'; pa = sp(r, r['G2'] == 'pass', False); pb = sp(r, okn, True); pc = sp(r, okn, False)
    for i, x in enumerate((p0, pa, pb, pc)): cnt[i] += x
    out.append('\t'.join(map(str, [n, old, v, ''.join(c), g2o, round(g2n, 2), round(e1, 2), round(e2, 2), okn, oke, p0, pa, pb, pc])))
out.append(f'sites passing (of {len(rows)})\t\t\t\t\t\t\t\t\t\t{cnt[0]}\t{cnt[1]}\t{cnt[2]}\t{cnt[3]}')
open(f'{H}/rescore_v4.tsv', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
