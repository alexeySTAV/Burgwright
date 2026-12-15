import json,sys
j=json.load(open('out/G0/metrics.json'))
keys=['street_m_ha','share_dom10','entropy','parallel_run_m','parallel_run_n','junctions','junc_gap_std','T_perp_share','T_share','cells','phi_med','phi_iqr','cell_area_med','backland20','backland30','backland40','block_cover','junc_per_ha','no_frontage_m','no_frontage_share']
for sname in sys.argv[2:]:
  r=sys.argv[1]
  print('== r',r,'set',sname)
  names=[k.split('|')[0] for k in j if k.endswith(f'|{r}|{sname}')]
  print('%-16s'%'', *['%7.7s'%k.replace('_','')[:7] for k in keys])
  for n in names:
    d=j[f'{n}|{r}|{sname}']
    print('%-16s'%n[:16], *['%7s'%('-' if d.get(k) is None else (round(d[k],2) if abs(d[k])<10 else round(d[k]))) for k in keys])
