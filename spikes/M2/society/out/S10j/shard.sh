#!/bin/bash
# S10j shard runner (cwd spikes/M2/society). arg1 = shard string "ABL@Site:seed,..." ; ABL in none|nuclei_lv|nuclei_hh|hinterland|money|old_core|founding|flood|ALLOFF
# none = calibrated model all on (S_ALLON=1); X = all on, X off; ALLOFF = params.toml defaults (what S10i ran).
set -e
ABL=${1%%@*}; JOBS=${1#*@}; SEED=${JOBS##*:}; TAG="S10j_${ABL}_s${SEED}"
case "$ABL" in ALLOFF) export S_ALLON=0 ;; none) export S_ALLON=1 ;; *) export S_ALLON=1 S_OFF=$ABL ;; esac
S_JOBS="$JOBS" S_TAG="$TAG" julia --project=. out/S10j/run.jl
mkdir -p "${2:-out/S10j/runs}" && cp "out/S10j/res_$TAG.jls" "${2:-out/S10j/runs}/"
