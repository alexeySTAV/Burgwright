#!/bin/sh
# usage: runall.sh  (renders s0-s4 and river-town s0 with f3b.ts; numbers to out/F3b/numbers.jsonl)
cd "$(dirname "$0")/../../.."
: > spikes/M2/frontage-first/out/F3b/numbers.jsonl
for c in "town s0" "town s1" "town s2" "town s3" "town s4" "river-town s0"; do
  set -- $c
  timeout 60 node spikes/M2/frontage-first/f3b.ts $1 $2 >> spikes/M2/frontage-first/out/F3b/numbers.jsonl 2>&1
  rsvg-convert -w 800 spikes/M2/frontage-first/out/F3b/$1-$2.svg -o spikes/M2/frontage-first/out/F3b/$1-$2.png
done
node -e '
for (const l of require("fs").readFileSync("spikes/M2/frontage-first/out/F3b/numbers.jsonl","utf8").trim().split("\n")){try{const r=JSON.parse(l);console.log(r.preset,r.seed,"ms",r.totalMs,"lots",r.lots,r.target,"r90",r.r90,"R0",r.R0,"lanes",r.lanes,"prom",r.promoted,r.promShare,"d1",r.rank1DepthMed,"par",r.parallelPct,"hk",r.hooks,"st",r.stubs,"m2/inh",r.m2PerInh,"d200",r.dens200.streets,"RC",r.RCfinal,"quay",JSON.stringify(r.quay))}catch(e){console.log(l.slice(0,200))}}'
