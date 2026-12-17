import glob,collections,subprocess,sys
sites=["Ludlow","Prachatice","SteinamRhein"]; modes=["inst","bind"]
def rows(f): return [l.split("\t") for l in open(f).read().split("\n")[1:] if l]
for md in modes:
    print("==",md)
    for s in sites:
        for y in (1350,1850):
            R=collections.defaultdict(float);I=collections.defaultdict(float);U=collections.defaultdict(float);PO=collections.defaultdict(float);N=collections.defaultdict(float)
            for f in glob.glob(f"money-band-{md}-{s}-*.tsv"):
                for p in rows(f):
                    if int(p[2])!=y: continue
                    R[p[3]]+=float(p[5]);I[p[3]]+=float(p[6]);N[p[3]]+=float(p[4])
                    if len(p)>9: U[p[3]]+=float(p[8]);PO[p[3]]+=float(p[9])
            print(s,y,"share b1-5:"," ".join(f"{R[b]/I[b]:.3f}" if I[b] else "NA" for b in "12345"),"| hh placed",[int(N[b]) for b in "12345"],"unplaced",[int(U[b]) for b in "12345"],"priced",[int(PO[b]) for b in "12345"])
    print("persons/ha (urban-use parcels, gross over parcel area), bind/ceiling share of urban parcels")
    for s in sites:
        for y in (1100,1350,1500,1850):
            pe=0;ar=0;c=collections.Counter()
            for f in glob.glob(f"money-par-{md}-{s}-*.tsv"):
                for p in rows(f):
                    if int(p[2])!=y or p[4]!="urban": continue
                    pe+=float(p[12]);ar+=float(p[13]);c[p[8]]+=1
            t=sum(c.values())
            if t: print(s,y,"p/ha",round(pe/ar,1),"parcels",t,{k:round(v/t,3) for k,v in c.items()})
print("cmp off vs inst (core outputs)")
for s in sites:
    for sd in (1,2,3):
        r=subprocess.run(["cmp",f"res-{s}-{sd}-off.txt",f"res-{s}-{sd}-inst.txt"],capture_output=True); print(s,sd,"identical" if r.returncode==0 else "DIFF")
print("devmax per run (bind)")
for s in sites:
    print(s,[open(f"res-{s}-{sd}-bind.txt").read().split("\n")[-2] for sd in (1,2,3)])
