---
doc: M2-water-organic-village
amendment: 55
date: 2026-12-17
kind: additive cards (perf, measurement) + batch rule + two dependency changes
status: approved (Alexey 2026-12-17: "draft, fold, dispatch, keep the work going"; CI runs are the fallback if the cards don't help), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): run time; calibration target set]
inputs: S10a (bf0706e: York half 2200 did not finish 1 seed in 590 s; Shrewsbury 2.9 min); S-R4 (5f22c88: market height above river and castle-to-market distance dropped, no source; candidate towns in docs/research/sim-society-mechanisms.md §5)
---

# M2 amendment 55: York run time, and the two location targets measured

**Strategy check (Phase 1b).** Neither change patches a failing mechanism. S10a2 is a speed-up with
byte-identical outputs; S-M1 measures two targets the protocol already lists. The wave's stop-rule
count (restarted at amendment 54) counts S10a2 as its first fix-type card.

## Change set

| # | Change | Kind |
|---|---|---|
| C1 | New card S10a2: speed up the sim at large boxes, outputs unchanged | additive |
| C2 | New card S-M1: measure market height above the river and castle-to-market distance on towns outside the dev and pool sets | additive |
| C3 | Batches may split one site's seeds | cross-cutting: changed protocol (Rules: Batches) |
| C4 | S10b depends on S10a2; S10g depends on S-M1 and reads its note | cross-cutting: changed lifecycle |
| C5 | Calibration protocol: the two location targets come from S-M1 | cross-cutting: changed data contract |

## Patches

P1 (header) `amendments 50–54 folded` → `amendments 50–55 folded`.

P2 (Rules, Batches) after `` `chain.sh` (S9d) in site batches, each ≤ 10 min. `` insert
`A batch may hold a subset of one site's seeds (amendment 55: York). `

P3 (§Calibration protocol, Target set) `market height above the river for
river towns outside the dev and pool sets; castle-to-market distance at planted towns outside the sets;`
→ `market height above the river for
river towns outside the dev and pool sets; castle-to-market distance at planted towns outside the sets
(both measured by S-M1, docs/research/sim-society-location-targets.md);`

P4 (S10b) `depends: S10a · Amendment 54` → `depends: S10a2 · Amendment 54`.

P5 (S10g) `depends: S10f · Amendment 54` → `depends: S10f, S-M1 · Amendment 54`;
`docs/research/sim-society-mechanisms.md (targets)` → `docs/research/sim-society-mechanisms.md (targets),
docs/research/sim-society-location-targets.md`.

P6 (§Cards) insert S10a2 and S-M1 after S10a (Re-issue list).

## Impact table

| Consumer | Resolution |
|---|---|
| Rules: Batches (≤ 10 min per batch) | UPDATE P2. The 10-min bound stays; only the batch content changes. |
| S10b Done-check "per-batch minutes ≤ 10" | UNAFFECTED: holds with P2 and S10a2. |
| S10b depends | UPDATE P4. |
| S10c–S10f (check trio Ludlow, Prachatice, SteinamRhein; half 1100/1000/800) | UNAFFECTED: trio runs ≤ 1 min/seed already; S10a2 keeps outputs identical. |
| S10g depends, Read | UPDATE P5. |
| S10h (loss over S10g's targets) | UNAFFECTED: reads targets through targets.jl. |
| S10i "Dev 11 × 10 twice through chain.sh" | UNAFFECTED with P2 (York seeds split). |
| S10j ablation | UNAFFECTED (same batches). |
| Calibration protocol target list, leakage rule | UPDATE P3; leakage rule unchanged and binding on S-M1. |
| Gate v4 | UNAFFECTED: S-M1 measures no dev or pool site; nothing gate-side reads its values. |

## Contradiction check

S-M1's height must match the sim's measure, or S10h fits one definition against another. Pair:
S-M1 height ↔ S9c measure (`out/S9c/height.jl`: market height above nearest water, search to 600 m).
S-M1 card uses that definition; S10g's targets.jl reads the sim value the same way. Castle-to-market:
straight-line metres from castle centroid to market-place centroid, both sides. No contradiction left.

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| York minutes per seed ≤ 3 | dev 11 × 10 fits in chain.sh batches of ≤ 10 min with York's 10 seeds in ≤ 4 batches, and S10h's dev 11 × 3 fits its turn budget | measured by S10a2; if missed, fallback below |
| S-M1 sample ≥ 6 towns per target | a range from fewer is an anecdote | towns that can't be located from OSM are dropped and named |

**Fallback (Alexey 2026-12-17).** If S10a2 can't reach the bound without changing outputs, York's dev
batches move to CI (a workflow card, orchestrator-written), not to a model change.

## Re-issue list

NEW (in order): S10a2 ∥ S-M1. Then S10b as written. No CHANGED or DELTA cards.

### S10a2 — York run time, outputs unchanged (amendment 55)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-M1) · depends: S10a · Amendment 55
Goal: one York seed (half 2200) in ≤ 3 min with committed params, every output byte-identical.
Read: this file (Rules); FINDINGS.md `## S10a`; the src files the profile names (only those).
Do:
- Profile York, 1 seed, committed params, under `timeout 590` (per-era timers or Julia `Profile`); if it
  can't finish, profile the eras it reaches.
- Speed up the hot spots without changing the model: no constant, cell size, domain or rule change. A
  speed-up that changes outputs (coarser cells, a cropped domain) is reported, not taken.
- Identity: output md5 before vs after on Ludlow and SteinamRhein seed 1, and on York (full run, or
  the eras the old code reaches in 590 s).
- Time York, Shrewsbury, Ludlow 1 seed after; write the dev 11 × 10 batch plan for chain.sh (York's
  seeds split, every batch ≤ 10 min).
Files: code ≤ 3 (src/*.jl the profile names), chain.sh or batch.sh if the plan needs it, FINDINGS.md.
Done-check: md5 identical on all three comparisons; York minutes measured.
Reports: minutes per site before → after; top 3 hot spots and the change to each; the batch plan. If
York > 3 min: the measured minutes and the remaining hot spots (orchestrator moves York to CI).
Hand back ≤ 8 lines. Commit `M2: spike society S10a2`.

### S-M1 — the two location targets, measured outside the sets (amendment 55)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S10a2) · depends: S-R4 · Amendment 55
Goal: ranges for market height above the river and castle-to-market distance from ≥ 6 towns each, none a dev or pool site.
Read: this file (## Calibration protocol, leakage rule); docs/research/sim-society-mechanisms.md §5;
FINDINGS.md `## S9c` (height measure); out/S9c/height.jl; ref/dem.py.
Do:
- Towns: §5's lists (river towns; planted castle towns). Never a dev site or Beverley, Freistadt,
  Richmond, Telč. Add towns of the same kind if fewer than 6 locate; name every town dropped and why.
- Locate from OSM (Overpass, cached under scratch/): the historic market place (`place=square`/
  `amenity=marketplace`/named Market Place), castle (`historic=castle`), rivers. One line per town in
  a TSV with the OSM ids used.
- Height: the S9c definition (market height above nearest water, search to 600 m) on the DEM ref/dem.py
  uses. Distance: castle centroid to market centroid, metres.
- Per target: n, min, median, max, and the range S10h fits (min–max, tag `[M-S-M1]`).
Files: docs/research/sim-society-location-targets.md (method, table, range), out/S-M1/ (TSV, script), FINDINGS.md.
Done-check: ≥ 6 towns per target, or the target marked dropped with the count; script reruns identical.
Reports: per-target n and range; dropped towns.
Hand back ≤ 8 lines. Commit `M2: spike society S-M1` (explicit paths).

## Downstream contracts

None: the spike doc's contracts are internal to spikes/M2/society.

## Open questions

None.
