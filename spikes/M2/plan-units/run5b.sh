#!/bin/sh
# throwaway: run s0..s4 and print one line each (env D1..D4, LAM0 pass through)
cd /home/alexey/probe/Burgwright
for s in s0 s1 s2 s3 s4; do timeout 60 node spikes/M2/plan-units/g1b.ts town $s 2>&1 | python3 -c "
import sys,json
for l in sys.stdin:
  try: j=json.loads(l)
  except: print(l[:300]); continue
  print(j['seed'],j['totalMs'],j['tGen'],j['form'][:6],'units',j['accepted'],'/',j['units'],'r',j['acceptRatio'],j['byPhase'],'free',j['freeEnds'],'dens',j['dens200'],j['dens300'],j['densR0'],j['len200'],j['len200_300'],j['meanUnitLen'],j['unitKinds'])"; done
cd spikes/M2/plan-units; timeout 200 python3 -I g1_metrics.py out/G1b | cut -c1-200 | head -${1:-12}
