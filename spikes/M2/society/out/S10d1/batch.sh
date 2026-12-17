#!/bin/bash
# usage: batch.sh TAG on|off  -> trio x seeds 1-3, 4 parallel, <= 590 s
cd "$(dirname "$0")/../.."
for s in 1 2 3; do for n in Ludlow Prachatice SteinamRhein; do echo "$n $s"; done; done | timeout 590 xargs -P4 -L1 sh -c 'julia --project=. out/S10d1/job.jl $0 $1 '"$2 $1" 2>&1 | grep -v "^$" | tail -12
