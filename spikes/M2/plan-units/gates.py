import json
j=json.load(open('out/G0/metrics.json'))
keys=['street_m_ha','share_dom10','entropy','parallel_run_m','junc_gap_std','T_perp_share','T_share','cells','cells_per_ha','junc_per_ha','phi_med','phi_iqr','cell_area_med','backland20','backland30','block_cover','no_frontage_share']
refs=['Alnwick','Salisbury','York']; f3=[f'F3c-town-s{i}' for i in range(5)]; cp=[f'cp7-town-s{i}' for i in range(3)]
print('| metric | r | refs (Aln/Sal/York) | Ludlow | F3c s0-4 range | cp7 s0-2 range | ref range | F3c range | gate | target (ref +-10%) |')
print('|---|---|---|---|---|---|---|---|---|---|')
for k in keys:
  for r in (200,300):
    g=lambda n:j[f'{n}|{r}|A'].get(k)
    rv=[g(n) for n in refs]; fv=[g(n) for n in f3]; cv=[g(n) for n in cp]; lu=g('Ludlow')
    if None in rv+fv: continue
    sep = max(rv)<min(fv) or min(rv)>max(fv)
    t=f'{min(rv)*0.9:.3g}..{max(rv)*1.1:.3g}'
    f=lambda x:f'{x:.3g}'
    print(f'| {k} | {r} | {"/".join(map(f,rv))} | {f(lu)} | {f(min(fv))}..{f(max(fv))} | {f(min(cv))}..{f(max(cv))} | {f(min(rv))}..{f(max(rv))} | | {"YES" if sep else "no"} | {t} |')
