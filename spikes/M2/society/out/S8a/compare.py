import csv,statistics as st,collections
def rd(p): return list(csv.DictReader(open(p),delimiter='\t'))
def f(x): return float(x)
def line(v): v=sorted(v); return f"{st.mean(v):.0f} ({v[0]:.0f}/{st.median(v):.0f}/{v[-1]:.0f})"
for site in ("Ludlow","Prachatice"):
    s=rd(f"out/S8a/{site}/summary.tsv"); o=rd("out/S6b1b/summary.tsv"); o=[r for r in o if r['site']==site]
    print(site)
    for nm,rows,h in (("S8a",s,'mkt_placed_off'),("S6b1b",o,'mkt_placed_off')):
        print(" ",nm,"placed",line([f(r['mkt_placed_off']) for r in rows]),"1850",line([f(r['mkt1850_off']) for r in rows]),"moves",sum(int(r['moves']) for r in rows),"none",sum(r['moves']=='0' for r in rows),"max",max(int(r['moves']) for r in rows),"conn",sum(r['all_connected']=='true' for r in rows),"lord",line([f(r['lord_off']) for r in rows]),"church",line([f(r['church_off']) for r in rows]))
    print("  G6a seat share S8a",sum(r['g6a_seat']=='true' for r in s)/len(s))
    sh=[r for r in rd(f"out/S8a/{site}/shares.tsv")]
    last={}
    for r in sh: last[r['seed']]=r
    for k in ('supply_share','demand_share','trade_share'): print("  ",k,"final-gen mean",round(st.mean(f(r[k]) for r in last.values()),4),"all-gen mean",round(st.mean(f(r[k]) for r in sh),4))
    mv=rd(f"out/S8a/{site}/moves.tsv"); print("  median step",st.median([f(r['step_m']) for r in mv]) if mv else None)
