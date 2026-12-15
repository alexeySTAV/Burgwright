#!/bin/sh
# throwaway: W2c solve on the field mesh. usage: runw2c.sh case:seed ... ; appends to out/W2c/numbers.jsonl. RELAX=1 NOL=1 are the settings the final table uses.
cd /home/alexey/probe/Burgwright/spikes/M2/wfc-fabric
for p in "$@"; do RELAX=${RELAX:-1} NOL=${NOL:-1} MESHDIR=out/W2c CONT=1 timeout 110 node solve.ts ${p%:*} ${p#*:} out/W2c >> out/W2c/numbers.jsonl || echo FAIL $p; done
