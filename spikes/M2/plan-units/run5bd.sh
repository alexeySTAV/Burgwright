#!/bin/sh
cd /home/alexey/probe/Burgwright
for s in s0 s1 s2 s3 s4; do timeout 90 node spikes/M2/plan-units/g1bd.ts town $s 2>&1 | python3 -c "
import sys,json
for l in sys.stdin:
  try: j=json.loads(l)
  except: print(l[:300]); continue
  print(j['seed'],j['totalMs'],'units',j['accepted'],'/',j['units'],'r',j['acceptRatio'],'dens',j['dens200'],j['dens300'],j['refReasons'])"; done
