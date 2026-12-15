#!/bin/sh
# usage: sh run5cs.sh   (from repo root or anywhere) -> out/G1c-split/graph-town-sN.json + run.jsonl
cd /home/alexey/probe/Burgwright
: > spikes/M2/plan-units/out/G1c-split/run.jsonl
for s in s0 s1 s2 s3 s4; do timeout 150 node spikes/M2/plan-units/g1cs.ts town $s 2>&1 | tail -1 >> spikes/M2/plan-units/out/G1c-split/run.jsonl; done
