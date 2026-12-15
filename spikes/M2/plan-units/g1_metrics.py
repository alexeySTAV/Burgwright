# throwaway: G1 gate table. usage: python3 -I g1_metrics.py out/G1 > out/G1/gates-g1.md  (also writes out/G1/metrics-g1.json)
import sys, json, glob, os
dirp = sys.argv[1]; sys.argv = ['x']; sys.path.insert(0, '.')
import metrics as M
RANGE = {'junc_gap_std': {200: (27.4, 35.6), 300: (24.5, 36.1)}, 'T_perp_share': {200: (0.445, 0.678), 300: (0.476, 0.712)},
         'cells': {200: (26, 46), 300: (50, 88)}, 'junc_per_ha': {200: (4.7, 9.7), 300: (5.1, 9.1)}, 'block_cover': {200: (0.76, 1.3), 300: (0.59, 1.02)}}
ONE = {'share_dom10': ('max', 0.45), 'entropy': ('min', 2.6)}
res = {}; names = []
for f in sorted(glob.glob(f'{dirp}/graph-*.json')):
    n = os.path.basename(f)[6:-5]; names.append(n); tw = M.load_json(f)
    for r in (200, 300): res[f'{n}|{r}'] = M.metrics(tw['streets'], tw['plots'], r, lambda s: True)
json.dump(res, open(f'{dirp}/metrics-g1.json', 'w'))
print('| metric | r | ' + ' | '.join(names) + ' | target |'); print('|---|---|' + '---|'*(len(names)+1))
ok = {}
for k in list(RANGE) + list(ONE):
    for r in (200, 300):
        row = []
        for n in names:
            v = res[f'{n}|{r}'].get(k)
            if v is None: row.append('-'); continue
            if k in RANGE: lo, hi = RANGE[k][r]; good = lo <= v <= hi
            else: g, t = ONE[k]; good = v <= t if g == 'max' else v >= t
            ok.setdefault((k, r), []).append(good)
            row.append(f'{v:.3g}{"" if good else " X"}')
        t = f'{RANGE[k][r][0]}..{RANGE[k][r][1]}' if k in RANGE else f'{ONE[k][0]} {ONE[k][1]}'
        print(f'| {k} | {r} | ' + ' | '.join(row) + f' | {t} |')
for k in ('street_m_ha', 'backland20', 'no_frontage_share'):
    for r in (200, 300): print(f'| {k} | {r} | ' + ' | '.join(f'{res[f"{n}|{r}"].get(k, 0):.3g}' for n in names) + ' | report |')
