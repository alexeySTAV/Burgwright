#!/bin/bash
# usage: dev.sh TAG "Site:seed:,Site:seed:"   one batch <= 10 min
cd "$(dirname "$0")/../.."
timeout 590 julia --project=. targets.jl run $1 jobs "$2" 2>&1 | grep -E "^done|ERROR"
