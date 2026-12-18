#!/bin/bash
# usage: batch.sh on|off TAG -> trio x seeds 1-3 + S10g3 planted runs, 4 parallel (<= 590 s)
cd "$(dirname "$0")/../.."
{ for s in 1 2 3; do for n in Ludlow Prachatice SteinamRhein; do echo "$n $s"; done; done; echo "CeskyKrumlov 1"; echo "Salisbury 1"; } | timeout 580 xargs -P4 -L1 sh -c 'julia --project=. out/S10m/job.jl $0 $1 '"$1 $2" 2>&1 | grep -v "Activating" | sort
