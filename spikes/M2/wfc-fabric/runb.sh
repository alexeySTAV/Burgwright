#!/bin/sh
# usage: runb.sh <level> <outdir>   (throwaway) runs the six cases
for c in "town s0" "town s1" "town s2" "town s3" "town s4" "river-town s0"; do LEVEL=$1 timeout 60 node mesh.ts $c $2 >/dev/null || echo FAIL $c; done
timeout 60 python3 -I mesh_gate.py $2 2>&1 | tail -8
