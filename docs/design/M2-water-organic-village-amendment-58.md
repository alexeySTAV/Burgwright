---
doc: M2-water-organic-village
amendment: 58
date: 2026-12-18
kind: additive (new switch [safety], CI infrastructure, diagnostic card) + changed lifecycle (long runs on CI; S10h split) + batched notes
status: approved (Alexey 2026-12-18: "Draft, fold, dispatch"), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society): founding/market location; new [safety] switch; calibration protocol; run infrastructure]
inputs: S10g (9745108, FINDINGS ## S10g); docs/research/sim-safety-castle.md (6e17893); Alexey 2026-12-18 (long runs on CI via ci-runner; safety hypothesis); batched S10e2 (ac363a0) / S10f (67bd14f) findings
---

# M2 amendment 58: safety switch, founding diagnostic, long runs on CI

**Strategy check.** The society sim is one component with amendments 48–57 and no passed checkpoint, so the
literal Phase 1b count is past its threshold. Amendment 54 already fixed the route for this wave: build the
outline (c) mechanisms, calibrate once, validate with gate v4, and a v4 fail goes to S10j then a strategy review.
This amendment stays inside that route (one new mechanism, one diagnostic, infrastructure); Alexey chose it
knowing the alternative (founding diagnostic only). No fix card is added: wave stop-rule count stays at 2.

## Change set

| # | Change | Kind |
|---|---|---|
| C1 | Long runs (> ~10 min) run on GitHub Actions: a Sonnet card writes and commits code; a Haiku `ci-runner` card pushes, triggers, watches, downloads. Local runs only for ≤ 10-min checks. DEM is fetched on the runner (actions/cache), never committed or uploaded (public repo). | changed lifecycle (Rules: Batches) |
| C2 | Card S-CI (workflow) + S-CI2 (ci-runner: cross-machine identity check against S10g's committed rows). | additive |
| C3 | Card S10g2: diagnostic: why planted-town markets sit 840–1680 m from the castle (target 97–685 m), why `founding.w_rev`/`n_seats` move no target, whether `money.q_b` and `money.build_frac` share one parameter path. Fixes only a constant that is read nowhere or read in place of another (wiring), else reports. | additive (diagnostic) |
| C4 | Switch `[safety]` (docs/research/sim-safety-castle.md): a minor additive desire term for households and traders, protection decaying with distance from the castle (strength from its garrison) and later from town walls, faded by era. Cards S10k1 (code + trio check) and S10k2 (ci-runner, dev 11 × 3 on vs off). Default on only by the rule in S10k1. | additive (new switch) |
| C5 | S10h split for CI: S10h1 (fit driver + workflow, Sonnet), S10h2 (ci-runner runs the passes). Content of the fit unchanged. | changed lifecycle |
| C6 | S10i and S10j run on CI (ci-runner); York's local 2-seed rule (amendment 57) retires. | changed lifecycle |
| C7 | Batched notes: S10e2 (1850 persons/ha 74–83 vs 170–320 at Bohemian sites; b5 priced out/unplaced; [proxy] cover, payback, storey_cost, yield) are all constrained targets/constants in free.tsv → S10h fits them, no card. S10f: inherited core is not a distinct parcel set (accepted); church→market feedback (Shrewsbury s1, ~1.07 km jump) is reported by G1c at S10i; church positions in renders → stage 2 outline. | additive (notes) |

## Patches (spikes/M2/society/SPIKE.md)

**P1 — Status line.** "amendments 50–56 folded" → "amendments 50–58 folded".

**P2 — Rules, Batches.** Replace the "**Batches** (amendment 54): …" bullet with:
"**Batches and CI** (amendments 54, 58): runs over ~10 min go to GitHub Actions (`.github/workflows/society.yml`,
S-CI): the card's agent writes and commits code and hands back the exact `gh workflow run` command; a `ci-runner`
card pushes, runs and fetches. Local runs are ≤ 10-min checks through `chain.sh` in site batches. A card runs at most
2 variants; mechanism cards use the **check trio** (Ludlow, Prachatice, SteinamRhein; 3 seeds), not the gate; only
S10i and S10j run the gate on dev, and only S10i reads the pool. Determinism per card: one batch run twice, outputs
identical; S10i runs the whole dev set twice. CI and local outputs of the same run must be byte-identical (S-CI2)."

**P3 — Rules, historic maps.** Append: "DEM grids and tiles likewise: CI fetches them with `ref/dem.py` into a cache
(actions/cache), never commits or uploads them as artifacts (the repo is public; amendment 58)."

**P4 — Model, amendment 54 switches.** Append after the `[old_core]` clause: "; `[safety]` (amendment 58): a protection
amenity in household and trader desires, strength from the castle garrison (later town walls), decaying with distance,
faded by era (docs/research/sim-safety-castle.md)".

**P5 — Calibration protocol, stand-in ledger.** Add row:
| `[safety]` L, class weights, era multipliers, strength scale | protection near the castle/walls | [I] from the safety research; in free.tsv only if S10k2 keeps the switch on; calibrated (S10h) on castle-to-market distance |

**P6 — Cards.** Insert S-CI, S-CI2, S10g2, S10k1, S10k2 after S10g; replace S10h by S10h1 and S10h2; S10i and S10j as
in the Re-issue list (CHANGED).

**P7 — Wave outline, stage 2.** Append: "Renders draw church positions from the ops log (S10f note, amendment 58)."

## Impact table

| Consumer | Decision |
|---|---|
| Rules: Batches (York local 2 seeds, amendment 57) | UPDATE (P2) |
| Rules: historic maps / DEM out of git | UPDATE (P3) |
| Model switches | UPDATE (P4) |
| Stand-in ledger | UPDATE (P5) |
| Target set | UNAFFECTED: castle-to-market (planted, non-dev towns) already a target; safety research measured no new distance |
| S10g targets.jl / free.tsv (done) | UNAFFECTED in text; S10k1 appends safety rows to free.tsv only if kept; S10g2 may change rows if it fixes wiring (it re-runs `report`) |
| S10h fit | UPDATE (split S10h1/S10h2; content same; reads S10g2/S10k2 results) |
| S10i gate run | UPDATE (CI; York rule retired) |
| S10j ablation | UPDATE (`[safety]` in the switch list if on; CI) |
| Gate v4 | UNAFFECTED: gate never reads safety; leakage rule unchanged (safety reads castle/walls the sim built, never origin) |
| Rule "no placement rule on top of the simulation" | UNAFFECTED: safety is a desire term, not a placement; it never names the market site |
| [founding] | UNAFFECTED unless S10g2 finds a wiring bug (fix logged in DECISIONS) |

**Contradiction check.** (1) Safety vs garrison demand: research says customers dominate; both terms stay, safety is
additive and small; S10k1 reports both components so double counting is visible. (2) Safety vs [money] rent: no
separate rent multiplier; any premium emerges from competition through land value (same rule as amendment 57).
(3) On/off decision uses a calibration target on dev sites, not the gate: consistent with the protocol. (4) CI
identity: amendment 48's determinism rule extends to machines; S-CI2 checks it before any CI result is used. None open.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| L (decay length; start 250 m, range 150–500) | protection at the market of a castle-gate town ≥ 0.5 of its maximum; at 1 km ≤ 0.1 | S10k1 reports the term at the trio's markets |
| class weights (start 1.0 elite+merchants, 0.6 craft/victual, 0.2 labourers, 0 clergy/lord) | non-decreasing with band wealth; clergy/lord 0 | code check |
| era multiplier (1.0 ≤1200, 0.8 1300, 0.6 1400 (Bohemia 0.8), 0.4 1500, 0.2 1650, 0.05 ≥1800) | non-increasing after the regional peak | code check |
| strength G/(G+30), G = garrison + household persons | in [0,1), increasing in G | code check |
| safety weight vs other desires | the safety term ≤ the garrison-demand pull at the castle in 1300 at the trio (research: customers dominate) | S10k1 reports both |
| on/off rule | on iff planted castle_market in-range runs rise by ≥ 2 (of 12) and no other target's in-range count falls by > 2 runs | S10k2's script prints the verdict |

## Re-issue list

NEW: S-CI, S-CI2, S10g2, S10k1, S10k2, S10h1, S10h2. CHANGED: S10i, S10j. Retired: S10h (split). Order: S-CI ∥ S10g2 →
S-CI2 → S10k1 → S10k2 → S10h1 → S10h2 → S10i → CP-A-sim1 v4. No re-pin.

### S-CI — society runs on GitHub Actions (amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S10g2) · depends: S10g · Amendment 58
Goal: any society run (targets.jl jobs, chain batches, later the fit and gate) can run on CI, sharded, with results as artifacts.
Read: this file (## Rules); spikes/M2/society/ref/dem.py (header); targets.jl (CLI); out/S10g/chain.sh; .github/workflows/sweep.yml (pattern only).
Do:
- `.github/workflows/society.yml`, `workflow_dispatch` only, inputs: `script` (a command run from spikes/M2/society, e.g. `julia --project=. targets.jl run d`), `shards` (JSON list of job ranges or site names, one matrix job each), `out` (artifact path).
- Setup: Julia 1.13.5 exactly (julia-actions/setup-julia pinned by tag), depot cache, `Pkg.instantiate()` from the committed Manifest; Python + numpy + Pillow; `ref/dem.py` for the dev sites into `ref/cache/dem` cached by `actions/cache` keyed on `ref/dem_index.json` + dem.py hash. DEM never uploaded as artifact, never committed. `permissions: contents: read`. Each matrix job uploads only its `out` path; a final job merges the TSVs into one artifact.
- Matrix `fail-fast: false`; per-job `timeout-minutes` from an input (default 120).
- No change to sim code. Hand back the exact `gh workflow run society.yml --ref society-sim -f …` command that reproduces S10g's dev rows for Ludlow and Totnes seed 1 (S-CI2 runs it).
Files: .github/workflows/society.yml; out/S-CI/README.md (how to call it).
Done-check: `actionlint` if installed, else YAML parses (`python3 -c "import yaml…"`); a local dry run of the exact script line for one shard ≤ 10 min gives the committed S10g rows.
Reports: workflow inputs; cache keys; the command for S-CI2.
Hand back ≤ 8 lines. Commit `M2: spike society S-CI`.

### S-CI2 — CI run identical to local (amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S-CI · Amendment 58
Goal: CI results are byte-identical to local ones before any CI result is used.
Do: push `society-sim`; run the command from S-CI's hand-back (in out/S-CI/README.md); download to `spikes/M2/society/out/S-CI/ci/`; `cmp` the Ludlow and Totnes seed 1 rows against `out/S10g/runs/` (command in the README). Commit the downloaded TSVs only.
Deadline: 45 min. Reports: run id, minutes per shard, identical yes/no (first differing line if no). A difference blocks S10k2: report it.
Hand back ≤ 10 lines. Commit `M2: spike society S-CI2`.

### S10g2 — founding and market distance, inert constants (diagnostic, amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-CI) · depends: S10g · Amendment 58
Goal: why planted towns put the market 840–1680 m from the castle (target 97–685 m), why `founding.w_rev` and `founding.n_seats` move no target, and whether `money.q_b` and `money.build_frac` are one parameter path.
Read: this file (Model; ## Calibration protocol); FINDINGS.md `## S10g`; src/actors.jl; the `[founding]` and `[money]` blocks of params.toml; grep for each constant's reads in src/.
Do:
- For the four planted runs out of range (CeskyKrumlov, Ludlow, Salisbury, Prachatice seed 1): log per snapshot the castle (manor) point, the market point and their distance, the founder's chosen seat/market and the utility components at founding, and each later market move with its cause. Probes in scratch/; ≤ 10-min local runs.
- Trace where `w_rev`, `n_seats`, `q_b`, `build_frac` are read; say for each why the S10g sweep saw no effect (or identical effects).
- Fix only wiring (a constant read nowhere, or read in place of another): ≤ 3 lines each, DECISIONS.md line each; then re-run `targets.jl report` on the affected rows. Anything else is reported, not fixed.
Files: code ≤ 2 (only for wiring fixes), FINDINGS.md `## S10g2`, out/S10g2/.
Done-check: each of the four constants explained (with file:line); per-site distance timeline table; if code changed, trio seed 1 twice identical.
Reports: when the market leaves the castle (founding vs later moves) and why; the four constants' verdicts; wiring fixes made.
Hand back ≤ 10 lines. Commit `M2: spike society S10g2`.

### S10k1 — safety near the castle and walls (switch, amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10g2, S-CI2 · Amendment 58
Goal: `[safety]` as a minor additive desire term; code, trio check, and the on/off comparison script for S10k2.
Read: this file (Model; ## Calibration protocol); docs/research/sim-safety-castle.md §5 only; FINDINGS.md `## S10g2`; src/society.jl (desires) and src/actors.jl (trader/market utility) only.
Do:
- `[safety]` in params.toml, tag [I] "to be calibrated (S10h)": strength = G/(G+30) per castle (G = garrison + household persons from [nuclei_hh]); walls, where the sim has them, give an interior value (if it has none, log "walls: not modelled" and use castles only); protection(d) = strength·exp(−d/L), L 250 m; class weights b5 1.0, b4 1.0, b3 0.6, b1–b2 0.2 (non-decreasing with wealth), clergy/lord households 0; era multipliers per the research table (Bohemia peak 1250–1420).
- Add `w_safety · protection` to household desire and to trader/market location utility, w_safety set so the safety term at the castle in 1300 is ≤ the garrison-demand pull there (research: customers dominate). No rent multiplier. Switch off = outputs byte-identical to before (check).
- Trio 3 seeds on/off locally (≤ 10-min batches): report the safety term vs the garrison-demand pull at the castle in 1300.
- `out/S10k/compare.jl`: reads two targets.tsv and prints per target in-range counts, deltas and the verdict (on iff planted castle_market in-range rises by ≥ 2 runs and no other target falls by > 2 runs). Write the S10k2 `gh workflow run` command into out/S10k/README.md.
- Append `[safety]` rows to free.tsv marked "if kept (S10k2)".
Files: code ≤ 3 (src/society.jl, src/actors.jl, out/S10k/compare.jl), params.toml, out/S10k/, FINDINGS.md.
Done-check: off identical to pre-change on the trio seed 1; on twice identical; compare.jl runs on S10g's targets.tsv against itself (zero deltas).
Reports: trio castle_market and housing share on vs off; safety term vs garrison pull; walls modelled or not.
Hand back ≤ 10 lines. Commit `M2: spike society S10k1`.

### S10k2 — safety on vs off on dev (CI, amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10k1 · Amendment 58
Goal: the on/off verdict on dev 11 × 3.
Do: push; run both variants with the command in out/S10k/README.md; download to out/S10k/{off,on}/; run `julia --project=. out/S10k/compare.jl out/S10k/off/targets.tsv out/S10k/on/targets.tsv > out/S10k/verdict.txt`; set `[safety] on` in params.toml to the verdict (the only edit allowed); commit out/S10k/ and params.toml.
Deadline: 3 h. Reports: the verdict line; planted castle_market in-range off → on; any target that fell.
Hand back ≤ 10 lines. Commit `M2: spike society S10k2`.

### S10h1 — fit driver for CI (amendment 58; content of amendment 54's S10h)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10k2 · Amendments 54, 58
Goal: a fit driver that runs amendment 54's one calibration on CI in passes, and a measured cost estimate.
Read: this file (## Calibration protocol; ## Rules: Batches and CI); FINDINGS.md `## S10g`, `## S10g2`, `## S10k`; out/S10g/free.tsv; out/S-CI/README.md; targets.jl.
Do:
- `fit.jl` with subcommands: `plan k` (writes the candidate parameter vectors of pass k: coordinate search over free.tsv's constrained constants, grouped by the targets they move; within a pass, candidates around the current point are independent so they run in parallel), `score k` (reads the pass's targets.tsv, loss = summed normalised distance of targets outside their ranges, 0 inside, dev 11 × 3; picks the new point), `finish` (tags `[cal-S10h]` with targets in params.toml, writes the targets table before → after, the count sourced/calibrated/proxy, and the nuclei land-value peak ratio, into out/S10h/ and FINDINGS.md `## S10h`). No gate measure in the loss. World constants never change. ≤ 3 passes.
- Sharding for society.yml: shards = (candidate × site) chunks so each job ≤ 90 min (York chunks smaller). Measure one small pass slice locally (≤ 10 min) and write the estimate (jobs, minutes per pass) into out/S10h/README.md with the exact ci-runner command sequence per pass (push, run, download, `fit.jl score k`, commit, next).
Files: code ≤ 1 (fit.jl), out/S10h/README.md.
Done-check: `fit.jl plan 1` and `score` on a fake 2-candidate × 1-site table locally; deterministic.
Reports: candidates per pass; estimated CI hours per pass; the command sequence.
Hand back ≤ 10 lines. Commit `M2: spike society S10h1`.

### S10h2 — run the calibration on CI (amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10h1 · Amendment 58
Goal: amendment 54's calibration result.
Do: follow out/S10h/README.md exactly, pass by pass (≤ 3), then `fit.jl finish`; commit params.toml, out/S10h/, FINDINGS.md. Then one final dev 11 × 3 run twice on CI (identical).
Deadline: 1.5 × the README estimate. Reports: targets in range before → after; constants moved (count, and the 5 largest old → new); the sourced/calibrated/proxy count; any constant at its range edge; nuclei land-value peak ratio; CI hours.
Hand back ≤ 15 lines. Commit `M2: spike society S10h`.

### S10i — the CP-A-sim1 v4 run (CHANGED: CI)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10h2 · Amendments 54, 58
Goal: the validation gate on the calibrated model.
Read: this file (gate table v4, pass and fail rules); out/S-CI/README.md.
Do:
- No code or params change. Dev 11 × 10 twice on CI (gate files identical); pool once.
- Render 3 sites (one per country) at 1850 with render_s9e.jl into out/S10i/ (locally, ≤ 10 min), for the record (not judged).
Files: out/S10i/, FINDINGS.md `## S10i`.
Done-check: dev twice identical; pool table.
Reports: dev and pool gate tables (v4; G1b and G3 reported; G1c per site, Shrewsbury noted); whole-site pass counts.
Hand back ≤ 10 lines. Commit `M2: spike society S10i`. Then **CP-A-sim1 v4**.

### S10j (CHANGED)

Switch list adds `[safety]` if S10k2 kept it on; runs on CI (spike-runner writes the shard list, ci-runner runs it).

## Downstream contracts

None (spike-internal).

## Open questions

None. (Satchell & MacKenzie data stays "not now"; Czech historic maps skipped for good.)

## Doc fix 2026-12-18 (Alexey: "A for both")

- S-CI2 failed in setup (run 50295675070): dem.py needs the gitignored OSM extracts. Decision A: the derived DEM grids
  `ref/cache/dem/*.bin` (5.9 MB) are committed with the Copernicus attribution; the CI workflow no longer fetches DEM.
  Replaces P3's "never commits".
- S10g2 (a0f8c15) found Ludlow's founder has no route within 921 m of his seat. Decision A: new card S10g3 (founder lays
  a road to his market, cost netted in revenue), before S10k1; S10k1 depends on S10g3.
- Orchestrator (calibration/measurement): castle_market scored only for lay-lord castle founders (Salisbury = bishop: info);
  S10h1 freezes `money.build_frac`, drops `founding.n_seats`, keeps `w_rev` only if S10g3 makes it active.
- Workflow `society.yml` also committed on main (496ef0b) so `workflow_dispatch` resolves.
