#!/bin/sh
# throwaway: W2a, six cases -> out/W2a/numbers.jsonl
cd /home/alexey/probe/Burgwright/spikes/M2/wfc-fabric
: > out/W2a/numbers.jsonl
for c in "town s0" "town s1" "town s2" "town s3" "town s4" "river-town s0"; do timeout 100 node solve.ts $c out/W2a >> out/W2a/numbers.jsonl || echo FAIL $c; done
