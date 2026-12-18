---
doc: M2-water-organic-village
amendment: 59
date: 2026-12-18
kind: changed lifecycle (the market review after the charter) + additive (research card, switch cards) + batched notes
status: approved (Alexey 2026-12-18: "Fold, dispatch"), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): market location after the charter; calibration protocol]
inputs: S10g3 (dabc9b4, FINDINGS ## S10g3); S10k1/S10k2 (3638989, 74fb4f6: [safety] OFF, planted castle_market in range 1 of 9 both ways); Alexey 2026-12-18: option A, charter-bound market, researcher first
---

# M2 amendment 59: a chartered market stays on its charter site

**Strategy check.** The component is past the Phase 1b count, as at amendment 58. This change stays inside
amendment 54's route (new mechanism → one calibration → gate v4 validates; a v4 fail goes to S10j and a
strategy review). Alexey chose the mechanism (A over B review hysteresis and C market as a trip destination).
No fix card is added: the wave's stop-rule count stays at 2.

**Why.** S10g3: with the founder's road, every planted founder puts the market at the castle (2–100 m). The
first `Trade.review` after founding (Ludlow 1175, Český Krumlov 1325, Prachatice 1150) then moves it to the
through-traffic peak, because the founder's road is a dead end and carries no through trade. The final
castle-to-market distance is the review's work, not the founder's. Historically, a market right was granted
for a place, and the market moved only by a new grant or a refounding. The review moving the market whenever
trade elsewhere outweighs it by 1.25× for three generations is the missing constraint, not a missing pull.

**Rule line kept.** The market is still placed by the sim (founder's choice at planted sites, trade plus the
lord's toll at organic sites, at the charter date). Binding it to its site after that is a lifecycle
constraint on the review, not a geometry rule that picks a spot. Whether a bound market later sits off-centre,
off-route or outside the town is an emergent outcome that gate v4 reports (G6a, G1a).

## Change set

| # | Change | Kind |
|---|---|---|
| C1 | Research card S-R5: how often, and through which events, chartered markets moved in England, Bohemia and the Swiss/German lands 1100–1850; with sources and a rate per chartered market per generation. | additive (research) |
| C2 | Switch `[charter]`: from the charter date, `Trade.review` cannot move the market by trade alone. It moves only through a **relocation event** of a kind S-R5 sources (e.g. a re-grant or refounding, or rebuilding after a fire or war shock that the exogenous drivers already carry), at the rate S-R5 gives, decided by the keyed PRNG `(seed, "charter", site, year)`; when an event fires, the review's existing challenger rule (`hyst`, `hyst_gens`) decides whether the market moves and where to. Before the charter the review is unchanged. Card S10m1 (code + check). | changed lifecycle |
| C3 | Card S10m2 (ci-runner): dev 11 × 3 charter on vs off on CI; report-only comparison. `[charter]` stays on (Alexey's decision), unlike `[safety]`, which needed a verdict. A target that falls by more than 2 runs is a finding for CP-A-sim1, not a reason to turn it off. | additive |
| C4 | S10h1 CHANGED: depends on S10m2; the fit includes `[charter]` constants tagged [I] (not [S]) on the castle-to-market target; `[safety]` constants are out (OFF by S10k2); n_seats stays out. | changed (card) |
| C5 | Batched notes from S10g3/S10k: `[safety]` OFF → its free.tsv rows ("if kept") drop from the fit; calibration table row updated. `road_cost` was run at one value only → it stays in the fit as tagged. `n_seats` may matter at Salisbury's three-way seat tie (untested; Salisbury's castle_market is info only) → stays out of the fit, noted. | additive (notes) |

## Patches (spikes/M2/society/SPIKE.md)

P1, header Status line:
- old: `Status: OPEN (amendment 48, approved 2026-12-16; amendments 50–58 folded).`
- new: `Status: OPEN (amendment 48, approved 2026-12-16; amendments 50–59 folded).`

P2, ## Model (stage 1), Routes bullet:
- old: `The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged).`
- new: `The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged). With `[charter]` on (amendment 59), the market is bound to its site from the charter
  date: the review moves it only when a sourced relocation event fires (docs/research/sim-market-charter.md).`

P3, ## Model (stage 1), Amendment 54 switches bullet, append after the `[safety]` sentence:
- new: `` `[charter]` (amendment 59): a chartered market stays on its charter site; `Trade.review` may move it only in a generation where a relocation event fires (kinds and rate from S-R5), then by the existing challenger rule. Before the charter the review is unchanged. ``

P4, ## Calibration protocol, stand-in table: replace the `[safety]` row's Fate with
`off (S10k2, 74fb4f6): not in the fit; constants kept, tagged [I]`, and add the row:
`| `[charter]` relocation rate per generation, event kinds | how rarely chartered markets moved | [S] where S-R5 sources it (world constant, not fitted); else [I] and calibrated (S10h) on castle-to-market distance |`

P5, ## Cards: insert S-R5, S10m1, S10m2 (Re-issue list) after S10k2, and replace S10h1 with its CHANGED text.

## Impact table

| Consumer | Resolution |
|---|---|
| Model, Routes bullet ("placed and moved by the sim's trade") | UPDATE (P2) |
| Model, switches bullet | UPDATE (P3) |
| Rules: "No placement rule on top of the simulation" | UNAFFECTED: placement is still the sim's; binding constrains the review only (see Rule line above) |
| Rules: determinism | UNAFFECTED: events use the keyed PRNG; S10m1's Done-check proves it |
| Calibration protocol table | UPDATE (P4) |
| Target set (castle-to-market at planted towns outside the sets) | UNAFFECTED: the same target, now also constraining the charter rate if it is [I] |
| `[trade] hyst`, `hyst_gens` | UNAFFECTED in meaning: before the charter as now; after it, they apply only in a relocation-event generation (stated in P3) |
| `[trade] toll` (lord's utility at the charter) | UNAFFECTED: placement at the charter unchanged |
| `[founding]` founder's road (S10g3) | UNAFFECTED: the founder's market choice is now what persists |
| S10k1's `review(...; safe)` argument | UNAFFECTED: `[safety]` is off; S10m1 keeps the argument working |
| S10h1 | UPDATE (CHANGED card: depends, Read, fit membership) |
| S10h2 | UNAFFECTED: follows the README S10h1 writes |
| S10i (gate v4) | UNAFFECTED: no code or params change; G6a/G1a report what binding does |
| S10j ablation (only if v4 fails) | UNAFFECTED: ablations are listed per switch; `[charter]` becomes one more switch it may turn off (S10j's own rule) |
| Organic sites (charter = first generation with population) | UNAFFECTED in code path: binding applies there too; S10m1 reports trio G6a/market offset on vs off so an early, poorly placed bound market is visible |
| Wave outline: "Traffic and market review after 1850" | UNAFFECTED: the station era's market review is deferred to stage 2, where the event list can add "new market hall" |

## Contradiction check

- Placement vs review: placement at the charter (founder or trade + toll) is the only free choice of site;
  the review after the charter is event-gated. The two do not overlap, because the review never runs at the
  charter generation itself (S10m1 checks this in the ops log).
- `[charter]` off must equal the current review exactly (byte-identical outputs), so S10m2's off arm reproduces
  the S10k2 off run (same SHA inputs aside from the switch).
- Fit vs gate: the charter rate is fitted, if at all, only on castle-to-market distance at towns outside the
  dev and pool sets (leakage rule unchanged); the gate never fits it.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| relocation probability per chartered market per generation | equals the historical rate S-R5 sources for that country and era (a frequency over chartered markets, not over towns); if unsourced, [I] with S-R5's bound, calibrated on castle_market only | S-R5 states the rate with its denominator; S10m1 logs every event that fires (site, year, kind) |
| event kinds | each kind named by S-R5 with a source, and tied to a driver the sim already has (charter, fire, war, refounding) or flagged as needing a new driver (reported, not built) | S10m1 lists which kinds it wired |
| `hyst`, `hyst_gens` after the charter | unchanged meaning; applied only within event generations | S10m1: off arm byte-identical |

## Re-issue list

NEW S-R5, NEW S10m1, NEW S10m2, CHANGED S10h1. Order: S-R5 → S10m1 → S10m2 → S10h1 → S10h2 → S10i → CP-A-sim1 v4.

### S-R5 — how often chartered markets moved (research, amendment 59)

agent: researcher · model: sonnet · parallel-ok: no · depends: — · Amendment 59
Goal: the kinds of event that moved a chartered market, and how often, for the `[charter]` switch.
Read: this file (## Model; ## Calibration protocol); docs/research/sim-site-histories.md (headings, then what answers); docs/research/thirdparty/ first, then the web.
Do:
- Was a medieval market right tied to a place, and how was a move made legal (re-grant, new charter, refounding, licence)? England (charter rolls, Letters' Gazetteer of markets and fairs to 1516), Bohemia/Moravia (royal and seigneurial towns), Swiss/South German towns.
- Cases of markets that moved within a town, or whose town was refounded beside the old one, 1100–1850: ≥ 10 named, with cause (fire, war, bridge or river change, a lord's new town, a new market hall) and distance moved. Name dev/pool towns only as cases, never as a measured target (leakage rule).
- A rate: relocations per chartered market per 25 years (or per century), with its denominator and range, by country/era where the sources allow. Also how often markets lapsed or were added as second markets (report; not modelled now).
- Tag every value [F]/[S]/[K]/[I]. No source for the rate → an [I] bound with its reasoning, marked "to be calibrated (S10h)".
Files: docs/research/sim-market-charter.md.
Hand back ≤ 15 lines.

### S10m1 — a chartered market stays put (switch, amendment 59)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S-R5 · Amendment 59
Goal: `[charter]`: after the charter date, `Trade.review` moves the market only in a generation where a sourced relocation event fires.
Read: this file (## Model; ## Calibration protocol); docs/research/sim-market-charter.md (the rate and event-kind sections only); FINDINGS.md `## S10g3`; src/trade.jl (`review`); src/society.jl (the charter block ~270-310 and the review call); src/drivers.jl (shocks) only.
Do:
- `[charter]` in params.toml: `on` (default true, Alexey's decision), `rate` per generation (tag from S-R5), event kinds that exist as sim drivers. Per generation after the charter: event = keyed draw `(seed, "charter", site, year) < rate`, or a driver shock of a sourced kind (fire, war, refounding) that year. No event → the review logs its challenger but neither moves the market nor counts `hyst_gens`. Event → the existing challenger rule decides; log the event and the outcome in the ops log.
- Before the charter, and with `on = false`: outputs byte-identical to now (check on trio seed 1).
- Trio (3 seeds) + the S10g3 planted runs (CeskyKrumlov s1, Ludlow s1, Salisbury s1, Prachatice s1, s2) locally in ≤ 10-min batches, on vs off: castle_market, market offset, G6a-style "market on a route in town" (from targets.jl), events fired per run.
- free.tsv: append `[charter]` rows only if `rate` is [I].
Files: code ≤ 3 (src/trade.jl, src/society.jl, targets.jl only if a log column is needed), params.toml, out/S10m/, FINDINGS.md `## S10m1`.
Done-check: off identical to pre-change on trio seed 1; on twice identical; the ops log shows no review move in a generation without an event; write the S10m2 `gh workflow run` commands (off and on) into out/S10m/README.md.
Reports: castle_market per planted run before → after; events fired and how many moved; trio market offset and on-route-in-town on vs off; which event kinds were wired.
Hand back ≤ 10 lines. Commit `M2: spike society S10m1`.

### S10m2 — charter on vs off on dev (CI, amendment 59)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10m1 · Amendment 59
Goal: the dev-set effect of `[charter]`; the pre-fit baseline for S10h.
Do: push; run both variants with the commands in out/S10m/README.md; download to out/S10m/{off,on}/; run `julia --project=. out/S10k/compare.jl out/S10m/off/targets.tsv out/S10m/on/targets.tsv > out/S10m/compare.txt`. Change no params (`[charter]` stays on). Commit out/S10m/.
Deadline: 3 h. Reports: planted castle_market in range off → on; every target whose in-range count changed by more than 2 runs (a finding, not a revert).
Hand back ≤ 10 lines. Commit `M2: spike society S10m2`.

### S10h1 — fit driver for CI (CHANGED by amendment 59)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10m2 · Amendments 54, 58, 59
Goal: a fit driver that runs amendment 54's one calibration on CI in passes, and a measured cost estimate.
Read: this file (## Calibration protocol; ## Rules: Batches and CI); FINDINGS.md `## S10g`, `## S10g2`, `## S10g3`, `## S10m1`; out/S10m/compare.txt; out/S10g/free.tsv; out/S-CI/README.md; targets.jl.
Do:
- `fit.jl` with subcommands: `plan k` (writes the candidate parameter vectors of pass k: coordinate search over free.tsv's constrained constants, grouped by the targets they move; within a pass, candidates around the current point are independent so they run in parallel), `score k` (reads the pass's targets.tsv, loss = summed normalised distance of targets outside their ranges, 0 inside, dev 11 × 3; picks the new point), `finish` (tags `[cal-S10h]` with targets in params.toml, writes the targets table before → after, the count sourced/calibrated/proxy, and the nuclei land-value peak ratio, into out/S10h/ and FINDINGS.md `## S10h`). No gate measure in the loss. World constants never change. ≤ 3 passes. Out of the fit: `money.build_frac` frozen (fit only q_b's per-band shape), `founding.n_seats` (inert at fixed seats; Salisbury's tie is info only), `[safety]` (OFF, S10k2), `[charter] rate` if S-R5 sourced it ([S]). In the fit: `founding.w_rev` (moves Salisbury's choice, S10g3), `founding.road_cost`, `[charter] rate` if [I].
- Sharding for society.yml: shards = (candidate × site) chunks so each job ≤ 90 min (York chunks smaller). Measure one small pass slice locally (≤ 10 min) and write the estimate (jobs, minutes per pass) into out/S10h/README.md with the exact ci-runner command sequence per pass (push, run, download, `fit.jl score k`, commit, next).
Files: code ≤ 1 (fit.jl), out/S10h/README.md.
Done-check: `fit.jl plan 1` and `score` on a fake 2-candidate × 1-site table locally; deterministic.
Reports: candidates per pass; estimated CI hours per pass; the command sequence.
Hand back ≤ 10 lines. Commit `M2: spike society S10h1`.

## Downstream contracts

None. The society spike is not consumed by any other doc's Section 0 (stage 1 is throwaway Julia; the port is a later amendment).

## Open questions

None blocking. If S-R5 finds the market right was not place-bound in some country (e.g. Bohemian
seigneurial towns), S10m1 applies `[charter]` per country as S-R5 says and reports it; it does not invent a rule.

## Doc fix 2026-12-18 (Alexey, after S10m1)

S10m1 (c9cac4f, 3fd47da): with `hyst_gens` 3 and one-generation events, no event could move the market; war/fire
shocks had been wired as events though S-R5 sources neither. Alexey: (1) an event generation decides one-shot
(challenger > `hyst` × current, no generation count); (2) events = the keyed draw only. Model bullet updated; card
S10m1b added before S10m2 (S10m2 now depends on it). Wave stop-rule count: 3 (S10m1b is a fix card); a 4th
fix/continuation in this component needs a strategy review.

## Doc fix 2026-12-18 (Alexey, after S10m2)

S10m2 (b74d1bd): CI charter-on castle_market equals off (Ludlow 1215/1332/1208 m), contradicting local S10m1b
(~103 m). Card S10m2b (run check, spike-runner on Haiku per Alexey) finds the cause and fixes wiring only; then
S10m2 reruns to a fresh out path, committing only targets.tsv and compare.txt. Counted as a run check, not a fix
card (Alexey). S10h1 depends on the S10m2 rerun.

## Doc fix 2026-12-18 (after the S10m2 rerun and the S10k2 rescore)

S10m2 rerun (df470e0, CI SHA f21d2aa): planted castle_market in range off 1/9 → on 2/9; persons_per_ha +4 runs;
nothing fell by > 2. `[charter]` stays on. S10k2 rescore from its own artifacts without stale rows (4149e34): verdict
unchanged (OFF; castle_market identical on and off). S10h1's Read points at the S10m2 baseline and S10m2b; each
fit pass writes to a fresh S10G_OUT path.
