import glob,collections,subprocess
# housing share per band at 1850 (sum rent / sum income over seeds), cap/budget bind share of urban parcels at 1850; cmp on vs off
sites=["Ludlow","Prachatice","SteinamRhein"]
print("site\tband\tshare1850\t | shares per year b1..b5 at 1350 / 1850")
bs={}
for s in sites:
    for y in (1350,1850):
        R=collections.defaultdict(float);I=collections.defaultdict(float)
        for f in glob.glob(f"money-band-{s}-*.tsv"):
            for l in open(f).read().split("\n")[1:]:
                p=l.split("\t")
                if len(p)<8 or int(p[2])!=y: continue
                R[p[3]]+=float(p[5]);I[p[3]]+=float(p[6])
        print(s,y,"\t".join(f"{R[b]/I[b]:.3f}" if I[b] else "NA" for b in "12345"))
print("bind share of urban parcels (use=urban), 1850 / 1350")
for s in sites:
    for y in (1350,1850):
        c=collections.Counter()
        for f in glob.glob(f"money-par-{s}-*.tsv"):
            for l in open(f).read().split("\n")[1:]:
                p=l.split("\t")
                if len(p)<12 or int(p[2])!=y or p[4]!="urban": continue
                c[p[8]]+=1
        t=sum(c.values()); print(s,y,t,{k:round(v/t,3) for k,v in c.items()})
print("cmp on/off")
for s in sites:
    for sd in (1,2,3):
        r=subprocess.run(["cmp",f"res-{s}-{sd}-on.txt",f"res-{s}-{sd}-off.txt"],capture_output=True); print(s,sd,"identical" if r.returncode==0 else "DIFF")
