#!/bin/bash
# usage: batch.sh OUTDIR [POOL]  -> runs the 3 dev batches (or pool batch)
O=$1
cd "$(dirname "$0")"
if [ "$2" = "pool" ]; then
  POOL=1 S_SITEDIR=$PWD/../realdata/pool S_OUT=$O S_TAG=P timeout 590 julia --project=. -e 'include("run_s7.jl"); s7_main(["Beverley","Freistadt","Richmond","Telc"])' 2>&1 | tail -1
else
  S_OUT=$O S_TAG=${3:-A} timeout 590 julia --project=. -e 'include("run_s7.jl"); s7_main(split(ENV["SITES"], ","))' 2>&1 | tail -1
fi
