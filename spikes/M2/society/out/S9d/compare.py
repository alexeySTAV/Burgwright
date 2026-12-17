import sys,csv,glob,os
V={'off(S9b2)':['../S9b2/dev1/gate_%s.tsv'%t for t in 'ABC'],'flood(S9c)':['../S9c/on1/gate_%s.tsv'%t for t in 'ABC'],
   'found':['found1/gate_A.tsv','found/gate_B1.tsv','found/gate_B2.tsv','found/gate_C.tsv'],'both':['both/gate_%s.tsv'%t for t in ['A','B1','B2','C']],
   'found2':['found2/gate_%s.tsv'%t for t in ['A','B1','B2','C']],'both2':['both2/gate_%s.tsv'%t for t in ['A','B1','B2','C']]}
if len(sys.argv)>1: V={k:v for k,v in V.items() if k in sys.argv[1:]}
G=['G1a','G1c','G2','G3','G4','G5','G6a','G6b','G6c','SITE_PASS']
data={}
for k,fs in V.items():
    rows={}
    for f in fs:
        if not os.path.exists(f): continue
        for r in csv.DictReader(open(f),delimiter='\t'):
            if r['site'] and not r['site'].startswith('pass/'): rows[r['site']]=r
    data[k]=rows
print('pass/evaluable per variant (dev)')
print('variant\t'+'\t'.join(G))
for k,rows in data.items():
    out=[]
    for g in G:
        p=sum(r[g]=='pass' for r in rows.values()); e=sum(r[g] in('pass','FAIL') for r in rows.values()); out.append('%d/%d'%(p,e))
    print(k+'\t'+'\t'.join(out))
print('\nper site: market offset m (null) | manor_m/church_m (G6b) ')
sites=sorted(set().union(*[set(r) for r in data.values()]))
print('site\tnull\t'+'\t'.join(k+' off|manor|church' for k in data))
for s in sites:
    line=[s, next((r[s]['null_ec_m'] for r in data.values() if s in r),'')]
    for k,r in data.items():
        x=r.get(s); line.append('%s|%s|%s %s'%(x['med_off_m'],x['manor_m'],x['church_m'],x['G6b']) if x else '-')
    print('\t'.join(line))
