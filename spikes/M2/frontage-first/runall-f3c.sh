#!/bin/sh
# usage: runall.sh  (renders s0-s4 and river-town s0 with f3c.ts; numbers to out/F3c/numbers.jsonl)
cd "$(dirname "$0")/../../.."
: > spikes/M2/frontage-first/out/F3c/numbers.jsonl
for c in "town s0" "town s1" "town s2" "town s3" "town s4" "river-town s0"; do
  set -- $c
  timeout 60 node spikes/M2/frontage-first/f3c.ts $1 $2 >> spikes/M2/frontage-first/out/F3c/numbers.jsonl 2>&1
  rsvg-convert -w 640 spikes/M2/frontage-first/out/F3c/$1-$2.svg -o spikes/M2/frontage-first/out/F3c/$1-$2.png
done
node -e '
for (const l of require("fs").readFileSync("spikes/M2/frontage-first/out/F3c/numbers.jsonl","utf8").trim().split("\n")){try{const r=JSON.parse(l);console.log(r.preset,r.seed,"ms",r.totalMs,"lots",r.lots,r.target,"r90/R0",r.r90R0,"("+r.r90+"/"+r.R0+")","par",r.parallelPct,"hk/st",r.hooks,r.stubs,"m2/inh",r.m2PerInh,"gap",r.gapMaxM,"vs 2x",r.gapBlockDepth,"strips",r.stripN,r.stripLen,"run",r.maxParallelRun,"side",r.sideStreets,"gapfill",r.gapMade,"prom",r.promoted,"refused",r.promoRefused,"lanes",r.lanes,"d200",r.dens200.streets,r.dens200.withAlleys,"d300",r.dens300.streets,"quay",JSON.stringify(r.quay))}catch(e){console.log(l.slice(0,200))}}'
