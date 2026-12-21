#!/bin/bash
# S11 shard runner (cwd spikes/M2/society). arg1 = shard "VAR@Site:seed,..." ; VAR in none|rank_full|assets|rank_assets|pin|charter|founder_road. All on S_ALLON=1.
set -e
ABL=${1%%@*}; JOBS=${1#*@}; SEED=${JOBS##*:}; TAG="S11_${ABL}_s${SEED}"
export S_ALLON=1
case "$ABL" in
  none) ;;
  rank_full) export S_RANKFULL=1 ;;
  assets) export S_ASSETS=1 ;;
  rank_assets) export S_RANKFULL=1 S_ASSETS=1 ;;
  pin) export S_PIN=1 ;;
  charter) export S_OFF=charter ;;
  founder_road) export S_OFF=founder_road ;;
  *) echo "unknown variant $ABL" >&2; exit 1 ;;
esac
S_JOBS="$JOBS" S_TAG="$TAG" julia --project=. out/S11/run.jl
mkdir -p "${2:-out/S11/runs}" && cp "out/S11/res_$TAG.jls" "${2:-out/S11/runs}/"
