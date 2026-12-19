---
doc: M2-water-organic-village
amendment: 60
date: 2026-12-20
kind: strategy review outcome (Phase 1b) — changed invariant (placement rule: fixed assets) + changed contract (gate v5) + additive (wave 3 cards S11a–S11f, CP-S11)
status: approved (Alexey 2026-12-20), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): founder seat and market; gate; site inputs; route net]
inputs: S10i2 + S10j (FINDINGS ## S10i2, ## S10j, 162b772); strategy review docs/research/society-v4-blind-a.md, society-v4-blind-b.md, society-v4-red-team.md (5bc30c4); Alexey 2026-12-20: (a) plan yes, (b) gate fix yes, (c) fixed assets as site data yes, (d) deferred
---

# M2 amendment 60: seat before market, gate v5, dated fixed assets

**Strategy check.** This amendment *is* the strategy review's outcome. Gate v4 failed on the calibrated model
(S10i2: dev 0/11, pool 0/4; S10i had run with the amendment-54 switches off, see FINDINGS ## S10i2). The three
reviews agree independently:
1. The founder picks his seat from the 12 best parcels by **seat desire alone** (actors.jl:104, `n_seats`); revenue
   is weighed only among those 12. At planted sites the seat lands ~1 km from the box centre, outside the entry
   ring; the founder's road (929–1313 m) then makes the market a dead end and the charter (amendment 59) pins it.
   The model's own trade peak is 7–300× the market's score. `[nuclei_lv]`, `[nuclei_hh]`, `[old_core]` act relative
   to the misplaced seat and so change nothing (S10j).
2. G4 and G5 pass by construction (society.jl:417 class layout by land-value rank; :395 noxious by water
   proximity); G2 follows a calibrated constant. G1a cannot be passed from these inputs (S4, S5, S9b2, S10j).
3. No actor lays out streets and plots; urban plots are 5–12 ha field faces (cadastre.jl:221, :257–261) →
   the owner's "Voronoi cells". Entry spurs are straight radial stubs to the box edge (routes.jl `net_from_cells`).

The stop-rule count for the component resets with this review. New mechanisms enter as variants of one CI batch
judged at CP-S11, not as fix cards.

## Change set

| # | Change | Kind |
|---|---|---|
| C1 | Dated fixed assets that predate or found the town (castle, burh, minster, bridge) may be site data | changed invariant (Rules: placement) |
| C2 | Gate v5: G1a reported only; G4, G5 must beat a random-allocation null; tables print the switch state; G6 in the summary row | changed contract (gate) |
| C3 | Seat fix: the founder ranks seat candidates by his full utility (seat desire + revenue), not desire first | changed lifecycle (founding) |
| C4 | Switches for the batch: charter off, founder's road off, assets on/off, pin test (diagnostic) | additive |
| C5 | Entry spurs follow their own least-cost path to the box edge, no radial stub | correction (routes) |
| C6 | Wave 3 cards S11a–S11f and checkpoint CP-S11; planned-town spike in the wave outline | additive |
| C7 | (d) deferred: note only | additive (note) |

## Patches (SPIKE.md)

**P1 — Rules, placement (C1, C4).** Old:
> - **No placement rule on top of the simulation:** market, manor and town site emerge from its
>   mechanisms and constants (Alexey 2026-12-17). Only `src/gate.jl` reads the frame origin or
>   `built_extent_1930`.

New:
> - **No placement rule on top of the simulation:** market, manor and town site emerge from its
>   mechanisms and constants (Alexey 2026-12-17). Only `src/gate.jl` reads the frame origin or
>   `built_extent_1930`; the one exception is the S11 **pin test** (`S_PIN=1`), a diagnostic variant that is never
>   selectable as the model.
> - **Dated fixed assets** (amendment 60, Alexey 2026-12-20): a structure that predates or founded the town — castle,
>   burh, minster/abbey, bridge — may be site data (`fixed_assets` in the site JSON: kind, position, date, source).
>   It exists from its date; actors react to it (a lord whose seat predates the town takes the castle position;
>   a bridge is a crossing from its date). What lords, founders and households *do* stays simulated. The market
>   is never site data.

**P2 — Gate table, header and rows (C2).** `**CP-A-sim1 v4 — automatic gate (amendments 50, 52, 53, 54).**` →
`**CP-A-sim1 v5 — automatic gate (amendments 50, 52, 53, 54, 60).**`. Rows:
- G1a: Pass column `yes` → `reported, not gated (amendment 60: not passable from the site inputs, S4/S5/S9b2/S10j)`.
- G4: Pass `≥ 2` → `≥ 2 **and** above the null's 95th percentile (null: the same class counts placed uniformly at random
  over the same 1850 urban parcels, 20 keyed draws; amendment 60)`.
- G5: Pass `≥ 0.6` → `≥ 0.6 **and** above the null's 95th percentile (null: the same number of noxious parcels drawn
  uniformly from the same urban parcels, 20 keyed draws; amendment 60)`.
- New line under the table: `Every gate table's first line lists the switch state of the run (each [section].on /
  bind / env override) and its summary row has a pass/evaluable count for every gated column (G6a–G6c included).`

**P3 — Pass rule (C2).** `G1a, G1c, G2, G4, G5, G6a, G6b, G6c (each of evaluable; …) on ≥ 8 of 11` →
`G1c, G2, G4, G5, G6a, G6b, G6c (each of evaluable; …) on ≥ 8 of 11`; `G1b and G3 reported` →
`G1a, G1b and G3 reported`. Fail branch: `**A v4 fail → S10j …**` kept as history; add
`A v5 fail → strategy review with Alexey (amendment 60 route).`

**P4 — Model, founding (C3).** In `## Model (stage 1)`, the founding bullet (S9d/S10g3) gains:
> Amendment 60 (S11c, switch `[founding] rank_full`): the founder ranks *all* eligible seat parcels by
> U = seat desire + w_rev × revenue, revenue read from the market candidates within reach of each seat's gate
> (the S×D trade field), instead of pre-selecting `n_seats` by desire. A `fixed` seat takes the castle position from
> `fixed_assets` when the site has one (`[assets]` on).

**P5 — Cards (C4–C6).** Insert `## Wave 3 (amendment 60): seat before market` after S10j with S11a–S11f below, then
CP-S11.

**P6 — Wave outline (C6, C7).** Add as first bullets:
> - **Planned-town spike (Alexey 2026-12-20, step 2 of amendment 60):** a lord lays out a street with burgage strips
>   across it as one act (strip width/depth from sourced burgage constants, oriented to the street tangent),
>   rendered as building footprints for Ludlow and Salisbury on one side-by-side page; judged by eye at a CP-A.
>   Cards written at CP-S11 with the seat that S11 selects.
> - **Note, not decided (Alexey 2026-12-20, (d) deferred):** orchestrator's recommendation — if the seat fix fails
>   but the pin test passes, allow the market as an input to the fast generator (stage 4). No card, no plan.

## Cards (Wave 3)

### S11a — gate v5 (null, switch state, G6 summary)
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11b) · depends: — · Amendment 60
Goal: gate tables that cannot pass by construction and say which model they judged.
Read: this file (gate v5, Rules); src/gate.jl; out/S10i/merge.jl.
Do:
- G4 and G5 nulls in src/gate.jl as the gate v5 rows say (keyed draws from the site and seed, never draw order).
- G1a out of SITE_PASS; reported.
- First line of every gate/compare table: switch state; summary row counts every gated column incl. G6a–G6c.
- Rescore the local S10i2 dev A results (out/S10i2/resA) with v5 → `gate_S10i2A_v5.tsv`.
Files: src/gate.jl, out/S10i/merge.jl, out/S10j/merge.jl, FINDINGS.md `## S11a`.
Done-check: S10i2A rescored under v5; null values per site in the table.
Reports: v5 pass counts for S10i2A; G4/G5 sim vs null per site.
Hand back ≤ 10 lines. Commit `M2: spike society S11a`.

### S11b — fixed assets research
agent: researcher · model: sonnet · parallel-ok: yes · depends: — · Amendment 60
Goal: dated structures that predate or founded each town, with positions.
Read: this file (Rules: dated fixed assets); spikes/M2/realdata/sites/*.json (`name`, `box_center`) for the 11 dev and 4 pool sites.
Do:
- Per site: castle/burh/minster/abbey/bridge that predates or founded the town: kind, date (first record), position
  (lat/lon or OSM id), source. Only what the record supports; "none" is an answer.
- No market positions.
Files: docs/research/sim-fixed-assets.md.
Done-check: all 15 sites covered, each row sourced.
Hand back ≤ 10 lines.

### S11c — assets in the sites, seat ranked by full utility
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S11b · Amendment 60
Goal: C1 and C3 as switches.
Read: this file (Rules; Model: founding, amendment 60); docs/research/sim-fixed-assets.md; src/actors.jl (`found!`); spikes/M2/realdata/make_sites.py.
Do:
- `fixed_assets` in the site JSONs (make_sites.py from the research table; frame coordinates).
- `[assets] on`: a fixed seat takes the castle position; a dated bridge becomes a crossing from its date.
- `[founding] rank_full` (C3, P4).
- Check trio × 1 seed locally per switch: output hash differs from all-on; ops log shows the new seat.
Files: src/actors.jl, src/drivers.jl, params.toml, spikes/M2/realdata/make_sites.py (+ regenerated site JSONs).
Done-check: four switch checks pass; S_ALLON run with both switches off is byte-identical to before.
Reports: per check-trio site the seat position, seat–market distance, founder road length, all-on vs each switch.
Hand back ≤ 10 lines. Commit `M2: spike society S11c`.

### S11d — entry spurs follow their path
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11c) · depends: — · Amendment 60
Goal: no straight radial stubs (routes.jl `net_from_cells`).
Read: this file (C5); src/routes.jl (`net_from_cells`, `finish_net`, `proj_box`).
Do:
- An entry whose route ends inside the box is joined to the box edge along its own least-cost path (gdijkstra on the
  route grid), not a radial segment; no edge may run straight across fields it never crossed.
- Render Ludlow 1850 (render_s9e.jl) before/after, one small PNG each.
Files: src/routes.jl, FINDINGS.md `## S11d`.
Done-check: Ludlow render shows no straight radial line on the east; check trio runs; determinism (one site twice identical).
Hand back ≤ 10 lines. Commit `M2: spike society S11d`.

### S11e — the S11 batch (CI prep)
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S11a, S11c, S11d · Amendment 60
Goal: one CI batch answering: does the seat fix move the core, and does a correct market fix G6?
Read: this file (Wave 3, gate v5); out/S10j/README.md; src/drivers.jl.
Do:
- `S_OFF` accepts `charter`, `founder_road`; `S_PIN=1` (diagnostic: market at the site origin from founding on, never moved).
- Variants, all on S_ALLON=1, dev 11 × seeds 1–3: none; rank_full; assets; rank_full+assets; pin; charter off; founder_road off.
- shards.json + out/S11/README.md (S10j shape; merge writes v5 tables per variant and compare.tsv). One shard checked locally.
- No CI run (the orchestrator triggers; a ci-runner post-processes).
Files: src/drivers.jl, src/society.jl (pin hook only), out/S11/{shards.json,README.md,merge.jl}.
Done-check: local shard passes; pin variant's 1850 market = origin at one site.
Hand back ≤ 10 lines with the exact trigger command. Commit `M2: spike society S11e`.

### S11f — S11 tables (post-processing)
agent: ci-runner · model: haiku · parallel-ok: no · depends: S11e + the orchestrator's CI run · Amendment 60
Do: out/S11/README.md post-processing; commit only tables. Reports: compare.tsv as-is.

**CP-S11 — owner review (amendment 60).** Alexey sees the compare table (v5) and the Ludlow/Salisbury 1850 renders of
the best non-pin variant beside the pin variant, one page. Questions: does a mechanism variant beat all-on on
G1c/G6a/G6b/G6c; how close does it come to the pin ceiling. Then: planned-town spike cards (wave outline), or the
(d) question.

## Impact table

| Consumer | Decision |
|---|---|
| Rules: placement (l. 43) | UPDATE P1 |
| Rules: Batches (≤ 2 variants per card) | UNAFFECTED: S11e runs on CI (amendment 58 route), as S10j (Alexey 2026-12-20) |
| Gate table header, G1a, G4, G5 rows; pass rule | UPDATE P2, P3 |
| G1b, G1c, G2, G3, G6a–c rows | UNAFFECTED: measures unchanged; only the pass rule's list changes |
| Model: founding bullet | UPDATE P4 |
| Model: amendment 54 switches | UNAFFECTED: still on in S_ALLON; S11e varies only the new switches |
| Calibration protocol | UNAFFECTED: no recalibration in S11 (new switches are judged as variants first; a selected variant is recalibrated by a later card, named at CP-S11) |
| params.toml `[founding] n_seats` | UNAFFECTED with rank_full off; ignored with it on (documented in the tag by S11c) |
| `[charter]` (amendment 59) | UNAFFECTED as a rule; ablated as a variant |
| src/gate.jl as sole origin reader | UPDATE P1 (pin exception) |
| Site JSON contract (make_sites.py) | UPDATE (S11c adds `fixed_assets`; other fields unchanged) |
| S10j card | UNAFFECTED (done) |
| Wave outline | UPDATE P6 |
| Downstream docs | none: stage 1 consumers are outline only |

## Contradiction check
- Pin test vs "market never site data" (P1): the pin is a diagnostic variant, excluded from selection; consistent.
- G4/G5 null vs determinism: draws keyed by site and seed (Rules: determinism); consistent.
- `fixed` seat (society.jl:304, castle predates the town) vs `[assets]`: with assets off the old behaviour stands
  (one candidate by desire); with assets on the castle position is used. No other consumer reads the seat choice.

## Invariant ledger
- Null percentile 95 % over 20 draws: invariant — a sim value that random allocation reaches in 1 of 20 draws is no
  evidence of a mechanism. 20 draws keep the gate within the 10-min local merge; S11a reports the null spread.
- No new tunable constants in S11c (rank_full reuses w_rev and the trade field).

## Re-issue list
NEW: S11a, S11b (parallel), S11c, S11d (parallel with S11c), S11e, [orchestrator CI run], S11f → CP-S11.
CHANGED/DELTA: none.

## Open questions
- (d) deferred by Alexey; recorded in the wave outline as a note only.
