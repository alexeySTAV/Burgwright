#!/bin/bash
# S11i shard runner (cwd spikes/M2/society). arg1 = shard "pinfull@Site:seed,..." ; S_ALLON=1 S_PIN=full (diagnostic, never the model).
set -e
ABL=${1%%@*}; JOBS=${1#*@}; SEED=${JOBS##*:}; TAG="S11i_${ABL}_s${SEED}"
export S_ALLON=1
case "$ABL" in
  pinfull) export S_PIN=full ;;
  *) echo "unknown variant $ABL" >&2; exit 1 ;;
esac
S_JOBS="$JOBS" S_TAG="$TAG" julia --project=. out/S11i/run.jl
mkdir -p "${2:-out/S11i/runs}" && cp "out/S11i/res_$TAG.jls" "${2:-out/S11i/runs}/"
