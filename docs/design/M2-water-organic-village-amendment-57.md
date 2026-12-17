---
doc: M2-water-organic-village
amendment: 57
date: 2026-12-18
kind: cross-cutting (changed data contract: rent) + batched additive notes
status: approved (Alexey 2026-12-18; York local 2 seeds/batch; UKDS not now; CE sources skipped), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): money/housing; calibration protocol]
inputs: S10e1 (fb21a54) housing shares; docs/research/sim-society-housing-by-class.md (710e1f6); S10d2 (56443f6); S10a3 (6cc2200); S10c (9acb368); orchestrator finding (shares.tsv)
---

# M2 amendment 57: rent per band before the budget binds

**Strategy check.** Money/housing component: amendment 54 created it; this is its first amendment and
no fix card exists for it. Wave stop-rule count stays at 2: the change rides on the not-yet-run S10e2
(CHANGED card), no fix card is added.

## Change set

| # | Change | Kind |
|---|---|---|
| C1 | Rent per band: `rent = rate(land value) × floor_b × q_b`, floor area and quality per band and era from the housing research, both stand-ins calibrated at S10h. Replaces one rate per m² with near-flat floor area (S10e1: 1850 shares 4/10/16/25/60 %, rising with income; research and S-R4 say flat to falling, 8-15 %). | cross-cutting, changed data contract |
| C2 | The floor area a household pays for is the floor area it takes from the parcel's capacity under `[money] bind`. | cross-cutting, changed invariant (S10e2 only, not yet built) |
| C3 | `src/actors.jl` writes `shares.tsv` only when `S6_OUT` is set (today it appends to the committed `out/S6b1b/shares.tsv`; S7b's run did, 12.5k rows, reverted 2026-12-18). | additive (bug, log path only) |
| C4 | Stand-in ledger: `[hinterland] sup_k` row (S10d2 [proxy]). Rural turnover share was dropped as a target, so no target constrains it: stays [proxy], counted at S10h. | additive |
| C5 | S10h also reports the nuclei land-value peak ratio to the agglomeration term after calibration (S10c started it ≤ 1). | additive |
| C6 | S10d2's one-line `Trade.YR[] = y` hook in src/society.jl ratified (the era table needs the year). | additive (ratification) |

## Patches (spikes/M2/society/SPIKE.md)

**P1 — Model, amendment 54 switches.** Old: "`[money]` rent and building cost paid from band budgets (`instrument` logs only; …"
New: "`[money]` rent and building cost paid from band budgets, rent per band = rate(land value) × floor area × quality, per band and era (amendment 57; docs/research/sim-society-housing-by-class.md) (`instrument` logs only; …"

**P2 — Calibration protocol, stand-in ledger.** Add rows:

| `[money] floor_b`, `q_b` (per band, era) | housing quality and size by class | [I] from the housing research; calibrated (S10h) on housing share by band |
| `[hinterland] sup_k` | rural supply weight | no target constrains it (rural turnover share dropped): stays [proxy], counted |

**P3 — S10d2 Files line.** Append: "(+ one-line `Trade.YR[]` hook in src/society.jl, ratified by amendment 57)".

**P4 — S10e2** replaced by the card in the Re-issue list.

**P5 — S10h Reports.** Append: "; nuclei land-value peak ratio to the agglomeration term after the fit (S10c: ≤ 1 at start; a ratio > 1 is a finding, not a fail)".

## Impact table (consumers of "rent")

| Consumer | Decision |
|---|---|
| S10e1 logs (done) | UNAFFECTED: history; its numbers are the "before" in S10e2's report |
| S10e2 bind (not run) | UPDATE (P4): budget check uses per-band rent; capacity uses per-band floor (C2) |
| S10f inherited cores | UNAFFECTED: places cores and churches; reads land value, not rent |
| S10g targets / free.tsv | UNAFFECTED in text: "stand-in ledger + to be calibrated tags" picks up floor_b, q_b and sup_k via P2 |
| S10h calibration | UPDATE (P5); housing share by band target already in the target set |
| Gate v4 (S10i) | UNAFFECTED: gate never reads rent |
| S10j ablation (`[money]` back to the cap) | UNAFFECTED: switch-level |
| `[density] max`, `min_ratio`, `garden_cap` | UNAFFECTED: S10e2's ceiling × 2 and tags as before |
| m2pp / persons-per-ha target | UNAFFECTED in text; C2 makes rich bands use more capacity, so persons/ha may fall: S10e2 already reports it vs target |

**Contradiction check.** Rent (pays for floor_b) vs capacity (takes floor_b): paired by C2, consistent. Location
premium: research puts it on rent, not area; the sim's rent already scales with land value, so no new
multiplier (no double counting). Housing-share target 8-15 % (S-R4) and research shape (gentle fall) agree.
None open.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| floor_b (m² per household; 1850 starting 20/45/85/160/300, earlier eras smaller per the research table) | monotone non-decreasing in band; 1850 housing share inside 8-15 % per band and non-increasing with income at S10h | S10e2 reports instrument and bind shares; S10h fits |
| q_b (1.0/1.0/1.1/1.25/1.5 at 1850; B5 1.3 medieval) | ≥ 1, non-decreasing in band; same target as floor_b | as above |

Starting values are [I] (research confidence medium on shape, low-medium on B1/B5 and the location premium).

## Re-issue list

CHANGED (not yet run):

### S10e2 — rent per band; the budget binds; the density cap retires (amendments 54, 57)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10e1 · Amendments 54, 57
Goal: density set by rent and building cost, rent per band from research; the density cap only a safety ceiling.
Read: this file (Model switches; ## Calibration protocol, stand-in ledger); docs/research/sim-society-housing-by-class.md
(per-band table only); src/society.jl (allocation), src/drivers.jl (rent) only; FINDINGS.md `## S10e1`.
Do:
- Rent per band: rent = rate(land value) × floor_b × q_b, per band and era from the research table, in params.toml
  `[money]`, tagged [I] "to be calibrated (S10h)". No separate location multiplier (land value carries it).
  Variant 1: `[money] instrument`, log the housing share per band.
- Variant 2, `[money] bind`: a household takes a parcel only if its band budget covers the rent, and takes its band's
  floor area out of the parcel's capacity; landowners subdivide or add capacity when rent covers the build cost.
  `[density] max` → ceiling × 2, logged whenever it binds; `min_ratio`, `garden_cap` tagged "to be calibrated (S10h)".
- src/actors.jl: write shares.tsv only when `S6_OUT` is set (no default path into out/S6b1b).
- Check trio: housing share per band (both variants) vs S-R4 8-15 %; persons/ha by era vs the S-R4 range;
  ceiling-bind share in 1850; households priced out per band.
Files: code ≤ 3 (src/society.jl, src/drivers.jl, src/actors.jl one line), params.toml, out/S10e2/, FINDINGS.md.
Done-check: trio twice identical; population still matches anchors (as before).
Reports: 1850 housing share per band, instrument and bind; persons/ha vs target; ceiling binds > 5 % at which sites (a finding);
bands 4-5 priced out anywhere (a finding).
Hand back ≤ 8 lines. Commit `M2: spike society S10e2`. By two thirds of your turns, commit what is verified and hand back.

CHANGED: S10h (Reports line only, P5). No DELTA cards. No re-pin.

## Downstream contracts

None (spike-internal; no Section 0 restates the society sim).

## Open questions (Alexey)

1. **York batches at S10h/S10i** (York 4.2 min/seed after S10a3). Recommendation: local, York alone, 2 seeds per
   batch (≈ 8.4 min, inside the 10-min batch rule; amendment 55 already allows seed subsets); CI only if S10h's
   batch minutes overrun its deadline. Blocks S10h, not S10e2.
2. **Satchell & MacKenzie 1891-1912 built-up polygons** (UK Data Service, needs your account): would turn the
   recalled m² per person constants into sourced ones. Recommendation: not now; revisit if CP-A-sim1 v4 fails on G2.
3. **Central-European housing sources** (Basel, Bamberg, Eberstadt; PDFs the researcher couldn't read).
   Recommendation: skip; floor_b and q_b are calibrated at S10h on the housing-share target anyway.
