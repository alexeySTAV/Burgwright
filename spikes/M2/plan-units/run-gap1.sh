#!/bin/sh
# throwaway: G-AP1, s0-s4 + river-town s0 -> out/G-AP1/numbers.jsonl, sheets
cd /home/alexey/probe/Burgwright
: > spikes/M2/plan-units/out/G-AP1/numbers.jsonl
for c in "town s0" "town s1" "town s2" "town s3" "town s4" "river-town s0"; do
  set -- $c
  timeout 60 node spikes/M2/plan-units/gap1.ts $1 $2 2>/dev/null >> spikes/M2/plan-units/out/G-AP1/numbers.jsonl
done
cd spikes/M2/plan-units
timeout 100 python3 -I render_gap1.py /home/alexey/probe/Burgwright/scratch/osm-ref out/G-AP1 && for s in sheetA sheetB; do rsvg-convert -w 1560 out/G-AP1/$s.svg -o out/G-AP1/$s.png; done
ls -la out/G-AP1/*.png
