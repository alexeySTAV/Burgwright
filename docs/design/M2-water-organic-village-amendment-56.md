---
doc: M2-water-organic-village
amendment: 56
date: 2026-12-17
kind: additive card (perf continuation)
status: approved (Alexey 2026-12-17: "one more optimisation card is fine"), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): run time]
inputs: S10a2 WIP (260f53e: York 5.6 min/seed, target ≤ 3 missed; untried exact options named)
---

# M2 amendment 56: one more exact speed-up (S10a3)

Strategy check: run-time card 2 in this wave (S10a2 was 1). No further perf card after this one:
if York stays > 3 min/seed, its dev batches go to CI (amendment 55 fallback).

Change: NEW card S10a3 after S10b, before S10c (src must not change while S10b's batches run; S10b's
outputs are the identity baseline). S10c depends on S10a3. Impact: S10c depends (UPDATE); S10b,
S10d1–S10j (UNAFFECTED, outputs identical by construction).

## Re-issue list

### S10a3 — York run time, second pass, outputs unchanged (amendment 56)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10b · Amendment 56
Goal: York ≤ 3 min per seed with committed params, every output byte-identical to S10b.
Read: this file (Rules); FINDINGS.md `## S10a2`; src/trade.jl, src/traffic.jl (the Dijkstra and heap code only).
Do:
- Re-time York 1 seed first (S10a2's 5.6 min predates its last edit).
- Exact speed-ups only, from S10a2's list: share one Dijkstra per source between a review and the next
  `tstep!` when T is unchanged; a bucket (radix/Dial) heap if costs allow it exactly; else the next profile hot spot.
  No constant, cell size, domain, tie-break or rule change.
- Identity: md5 of out/S10b outputs for Ludlow, SteinamRhein, Shrewsbury and York, seed 1, re-run after.
- Time all four 1 seed; update the chain.sh batch plan (every batch ≤ 10 min).
Files: code ≤ 2 (src/trade.jl, src/traffic.jl), chain.sh if the plan changes, out/S10a3/, FINDINGS.md.
Done-check: md5 identical on all four; York minutes measured.
Reports: minutes per site before → after; what changed; batch plan. York > 3 min → measured minutes (orchestrator moves York to CI).
Hand back ≤ 8 lines. Commit `M2: spike society S10a3`. By two thirds of your turns, commit what is verified and hand back.
