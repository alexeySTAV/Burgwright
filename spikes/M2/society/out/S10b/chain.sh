#!/bin/bash
# usage: chain.sh TAG JOBS   (JOBS = Site:seed,Site:seed; one batch <= 10 min; log log_TAG.txt)
cd "$(dirname "$0")/../.."
S_TAG=$1 S_JOBS=$2 timeout 590 julia --project=. out/S10b/run.jl > out/S10b/log_$1.txt 2>&1
echo "$1 $(grep -h '^done' out/S10b/log_$1.txt)"
