#!/bin/bash
# usage: chain.sh TAG I0 I1   (jobs I0..I1 of the plan in targets.jl; one batch <= 10 min)
cd "$(dirname "$0")/../.."
timeout 590 julia --project=. targets.jl run $1 $2:$3 2>&1 | grep -E "^done|ERROR" 
