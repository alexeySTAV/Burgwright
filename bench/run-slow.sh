#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# M3a Perf track, Step P1: the benchmark entries too slow for a step agent's foreground limit.
# Run on a quiet machine, from anywhere: bench/run-slow.sh [OUT_DIR]
# Default OUT_DIR: ~/.cache/burgwright-runs/bench-<HEAD>/ (same as the fast runs).
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HEAD="$(git -C "$ROOT" rev-parse --short HEAD)"
OUT="${1:-$HOME/.cache/burgwright-runs/bench-$HEAD}"
NODE="${NODE:-$HOME/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin/node}"
BUN="${BUN:-$HOME/.cache/burgwright-bun/bun-v1.4.4/bun}"
LIMIT="${LIMIT:-1800}" # seconds per run; hitting it is a finding (logged, the script goes on)
mkdir -p "$OUT"
cd "$ROOT" || exit 1

run() { # runtime-name binary preset seed [extra node flags…]
  local rt="$1" bin="$2" p="$3" s="$4"; shift 4
  local base="$OUT/$p-$s-$rt"
  echo "== $(date +%T) $rt $p $s $*"
  if timeout "$LIMIT" "$bin" "$@" bench/bench.ts --preset "$p" --seed "$s" --json "$base.json" > "$base.txt" 2>&1; then
    head -2 "$base.txt"
  else
    echo "   FAILED or timed out (rc $?), see $base.txt"
  fi
}

for rt in node bun; do
  bin="$NODE"; [ "$rt" = bun ] && bin="$BUN"
  run "$rt" "$bin" ring-city s0
  run "$rt" "$bin" ring-city s1
  run "$rt" "$bin" grid-port s0
  run "$rt" "$bin" planned-city s0
  run "$rt" "$bin" haussmann-city s0
  run "$rt" "$bin" haussmann-city s1
done

# CPU profile of the slowest entry (Node only); the .cpuprofile opens in Chrome DevTools.
mkdir -p "$OUT/cpuprof-haussmann-city-s0"
run node-cpuprof "$NODE" haussmann-city s0 --cpu-prof "--cpu-prof-dir=$OUT/cpuprof-haussmann-city-s0"
echo "done: $OUT"
