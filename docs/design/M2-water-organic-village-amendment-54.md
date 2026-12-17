---
doc: M2-water-organic-village
amendment: 54
date: 2026-12-17
kind: wave expansion (outline (c), owner-ordered on a CP-A-sim1 v3 fail) + calibration protocol + gate change + site frame change
status: approved (Alexey 2026-12-17: calibrate-then-validate instead of an on/off keep rule; Q1 defer, Q2 G3 report-only, Q3 no UKDS now), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: S9d (d1225dd, CP-A-sim1 v3 FAIL dev 1/11, pool 0/4); FINDINGS.md `## S9a`–`## S9d`; docs/research/sim-society-m2pp-1930.md (eab31ba); STATUS 'STOP at CP-A-sim1 v3' in docs/design/M2-progress.md; params.toml tag census (126 constants: 16 sourced [F]/[S]/[P]/[R]/[K], 74 [I], 42 [proxy], several tuned by eye or toward an earlier gate)
---

# M2 amendment 54: outline (c) as a new model, calibrated on research targets, validated by the gate

**Strategy check (Phase 1b).** The component has gone through amendments 49–53 since its last passed checkpoint, so it
is over the threshold. Amendment 53 records Alexey's order: a v3 fail expands outline (c), and a fail
after (c) goes to a strategy review. This amendment carries out that order. Beyond (c) it adds only the
batched gate and frame findings and a calibration protocol.

**Why a calibration protocol (Alexey 2026-12-17).** Adding five mechanisms makes a new model. Its
constants are of two kinds:
- **World constants** (band shares, household sizes, populations, m² per person, dates) describe
  real towns. They stay as they are.
- **Stand-in constants** absorb the effect of a mechanism the model lacked: the density cap stands in for
  rent and building cost, and the agglomeration weight partly stands in for nuclei and hinterland pull.
  Flood and founding weights are untested proxies, and several stand-ins were set by eye or retuned toward an earlier gate.
  When their mechanism arrives they go stale and count the effect twice.

Judging mechanisms one at a time against the gate on top of those stand-ins is greedy and order-dependent.
The amendment therefore builds every mechanism, retires each stand-in explicitly, and calibrates
the remaining free constants **once, for the whole model, on research targets that are not gate
measures**. The gate is the validation; the pool stays held out.

**Evidence (S9b2, S9c, S9d).**
- v3 dev results (founding + flood), pass/evaluable: G1a 2, G1c 4, G2 11, G3 0/4, G4 9, G5 6/6, G6a 11,
  G6b 6, G6c 8/10. Whole site 1/11 (York); pool 0/4.
- The market does not follow the moved null (S9b2), and flood on trade pushes it further away (S9c: worse at 8/11).
- Founding fixes the planted seats (G6b 6 → 8). It does not help where the town does not grow
  around the seat (KutnaHora, Totnes, Stein).
- G3 has a reference vector of 0–33 m at 7/11 dev sites, i.e. no real direction to compare. It fails
  at all 4 evaluable sites in every variant.
- G2 passes 11/11 only because of the per-nation m2pp constants. Researched size-class values exist:
  Eng 3–10k 140, 10–30k 120, 30–90k 100; Boh 2–8k 120, 8–30k 100 m²/person, all [I] ±40 %.
- Ludlow 1850 is clipped by the ±800 m box (S9e).
- S9d needed 2 turn-limit continuations.

## Change set

1. **G3 report-only (changed protocol).** It is still computed and reported, but leaves the pass rule. The gate is renamed CP-A-sim1 v4. (Q2: yes.)
2. **G2 constants by size class (changed constant)**, [I], from sim-society-m2pp-1930.md. UK Data Service data
   is not used now (Q3).
3. **Per-site box size (changed data contract).** Each site JSON gains `half`, sized by an invariant on the 1930
   population; `box_center` is unchanged.
4. **Flood split (changed default).** `c_trade` and `c_route` become separate calibrated constants;
   neither is chosen by the gate.
5. **Outline (c) mechanisms as switches (additive, wave expansion):** `[nuclei_lv]`, `[nuclei_hh]`,
   `[hinterland]`, `[money]` (instrument, then bind), `[old_core]`. Each card checks its own
   mechanism against its research target on a short run. No card runs the gate.
6. **Calibration protocol (changed protocol, replaces "one tuning round" and the stand-ins):** a
   stand-in ledger, a calibration-target set disjoint from the gate, one calibration of free
   constants, then one validation gate run. If v4 fails, an ablation card diagnoses (it does not select), then a strategy review follows.
7. **Traffic and market review after 1850:** deferred to the stage 2 outline (Q1).

## Patches (spikes/M2/society/SPIKE.md unless stated)

P1. Rules, "The centre is not given": append `The box half-size `half` is per site, from the 1930
population only (amendment 54); it never moves `box_center`.`

P2. Rules, "No numeric gates" bullet, append: `From amendment 54 the model is calibrated once, for the
whole model, on research targets disjoint from the gate (§ Calibration protocol); the gate validates and is never a fitting target.`

P3. Rules, new bullet after "Runs are foreground": **Batches** (text in the fold).

P4. Model, new bullet after **Routes**: **Amendment 54 switches** (text in the fold).

P5. New section `## Calibration protocol (amendment 54)` before `## Cards`: the stand-in ledger,
the target set, and the leakage rule (text in the fold).

P6. Gate: header v4; G2 row by size class; G3 row report-only; pass rule without G3; fail rule
→ S10j ablation (diagnostic), then a strategy review.

P7. Wave outline: the (c) bullet is replaced by the deferred post-1850 traffic bullet.

P8. Cards S-R4, S10a–S10j are inserted after S9d. S9d's last line becomes `Then CP-A-sim1 v3 (failed;
amendment 54).` The gate table moves below S10i.

P9. Main doc §10 society list: `→ … S9d → CP-A-sim1 v3 (failed) → S-R4 ∥ S10a, S10b, S10c, S10d1, S10d2, S10e1, S10e2, S10f, S10g, S10h, S10i → **CP-A-sim1 v4** (fail → S10j → strategy review)`.

P10. Main doc §4b row: `CP-A-sim1 v4 (automatic gate; amendment 54: outline (c) mechanisms, calibration on research targets disjoint from the gate, G3 report-only, per-site box, m2pp by size class; v3 failed at S9d; amendment 53:`.

P11. Main doc header: add amendment 54. Index row M2: add amendment 54.

## Calibration protocol (folded as a SPIKE.md section)

**Stand-in ledger.** Each stand-in is retired by the card that brings its mechanism, or is moved into the
calibration set:

| Stand-in | Stands in for | Fate |
|---|---|---|
| `[density] max`, `min_ratio`, `garden_cap` (S7 retune toward G2) | rent and building cost | S10e2: `max` becomes a logged safety ceiling (× 2); the rest are calibrated |
| `[agglo] w_agg` | nuclei and hinterland pull, part of land value | calibrated (S10h) |
| `[flood] c_trade`, `c_route` | flood cost to trade and movement | calibrated (S10h) |
| `[founding] w_rev`, `reach_len`, `n_seats` | founder's revenue expectation | calibrated (S10h) |
| `[trade]`, `[actors]`, `[traffic]` constants tagged [proxy] or "by eye" | various | listed by S10g; calibrated if a target constrains them, else they stay tagged and are counted |
| new mechanism constants without [F]/[S]/[P]/[R]/[K] | — | calibrated (S10h) |

**Target set (calibration only).** These are general research figures, never measurements of a dev or
pool site's origin, `built_extent_*` or real market (**leakage rule**). The set:
- gross persons/ha of the urban fabric by era and town size;
- housing share of budget by band (1850);
- nuclei households per nucleus type and era;
- rural share of market turnover;
- the market's height above the river for river towns *outside* the dev and pool sets (S-R4);
- the castle-to-market distance at planted towns *outside* the sets (S-R4);
- a population check (sim population vs anchors).

S-R4 supplies each target with a range. A target without a source is dropped, not replaced by a proxy.
The calibrated values are tagged `[cal-S10h]` with the targets they fit.

**Counted.** S10h reports the share of constants that are sourced, calibrated, or still proxy. If v4
fails, the strategy review starts from that count.

## Impact table

| Consumer | Decision | Why |
|---|---|---|
| Rules: "The centre is not given" | UPDATE (P1) | per-site `half` from population only |
| Rules: "No numeric gates… one tuning round, in S2, by eye only" | UPDATE (P2) | calibration on research targets disjoint from the gate replaces it for the new model |
| Rules: calibration constants tagged | UNAFFECTED, extended | new tag `[cal-S10h]` |
| Rules: "Only src/gate.jl reads the origin / built_extent_*" | UNAFFECTED, consumed | leakage rule extends it to calibration |
| Rules: no placement rule on top | UNAFFECTED | every mechanism is a desire, a cost or a population |
| Rules: runs foreground ≤ 10 min | UPDATE (P3) | chain.sh batches, ≤ 2 variants per card |
| Model: Routes, Classes, Loop | UNAFFECTED text; switches in P4 | |
| Model: Cadastre, cores at 1100 | UNAFFECTED with `[old_core]` off | S10f |
| `[density]` cap | UPDATE via S10e2 | becomes a ceiling |
| Site JSONs, make_sites.py, DEM cache, readers of `HALF` | UPDATE via S10a | |
| `[gate]` m2pp | UPDATE via S10a | size class |
| Gate header, G2, G3, pass, fail | UPDATE (P6) | |
| G6b definition | UPDATE via S10d1 | counts only parcels with non-nuclei households, otherwise nuclei households pass it by construction |
| Wave outline (c) | UPDATE (P7) | |
| S9d last line, card order | UPDATE (P8) | |
| Renders (sheet.jl, frame.jl) | UNAFFECTED | they draw the whole box |
| src/sweep.jl (parameter sweep tool) | UNAFFECTED, reused | S10h runs it on target measures |
| Main doc §10, §4b, header, index | UPDATE (P9–P11) | |

## Contradiction check

- **`half` vs the centre rule.** `half` depends on population and m2pp alone, so it leaks no
  direction. Consistent.
- **Calibration vs the gate.** Targets and gate measures are disjoint by list. The two closest pairs
  are separated by source:
  - density per ha (target) vs G2/G6c (gate): the target is an era and size-class figure, while G2 is
    the 1930 in-box total and G6c a gradient ratio;
  - market height above the river and castle-to-market distance (targets) vs G1a/G6b (gate): the
    targets come only from towns outside the sets.
  So a fit can move the gate measures, but it never fits them. Consistent with "no numeric push".
- **Calibration on dev sites vs held-out pool.** The fitting runs on dev sites; the pool is first read
  in S10i. Consistent.
- **`[money] bind` vs the cap.** The cap stays only as a ceiling. If it binds on > 5 % of urban
  parcels in 1850, that is reported as a finding (the cap is still the limit).
- **`[hinterland]` vs the G1a null.** Demand is split by each entry's route rank (input data), never by
  distance to a centre. Consistent.
- **`[nuclei_hh]` vs G6b.** G6b is redefined in S10d1. Consistent.

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| `half` per site | `half` = max(800, ⌈300 + r_1930 + 200⌉₁₀₀ m), r_1930 = √(pop1930 × m2pp(size class)/π) | box holds the 1930 town wherever it lies around the origin; S10a reports `half` and timing |
| m2pp by size class | values and ±40 % bands of sim-society-m2pp-1930.md, [I] | S10a reports G2 at band edges |
| density ceiling (bind) | binds on ≤ 5 % of urban parcels in 1850, else a finding | S10e2 |
| calibrated constants | each fits ≥ 1 listed target within its research range on the dev runs; a constant no target constrains is not fitted and stays tagged | S10h |
| nuclei land-value term | peak ≤ agglomeration term's peak before calibration; recorded, not enforced, after | S10c |
| hinterland demand | sums to the S-R4 rural share of turnover | S10d2 |
| housing share | the median household per band is within the S-R4 range in 1850 after S10h | S10e1 logs it, S10h fits it |

## Re-issue list

All NEW. Order: S-R4 ∥ S10a → S10b → S10c → S10d1 → S10d2 → S10e1 → S10e2 → S10f → S10g → S10h →
S10i → **CP-A-sim1 v4** (fail → S10j → strategy review). The stop-rule count restarts here. Mechanism
cards S10c–S10f use the **check trio** (Ludlow, Prachatice, SteinamRhein; 3 seeds), not the gate.
Cards as folded in SPIKE.md.

## Downstream contracts

None.

## Open questions

None. Q1–Q4 were answered by Alexey on 2026-12-17: Q1 defer, Q2 G3 report-only, Q3 no UKDS now; Q4 was
replaced by the calibration protocol.
