---
doc: M2-water-organic-village
amendment: 48
date: 2026-12-16
kind: strategy outcome (decided by Alexey) + new spike wave
status: approved (Alexey 2026-12-16: Q1 gitignored cache, Q2 spike-only pinned packages, Q3 8 of 11), folded
ready-to-apply: true
components: [organic core layout, plot and building layer]
inputs: DECISIONS.md 2026-12-16 (CP-A-cogrowth killed; society-sim choices); docs/research/sim-architectures.md, sim-morphometrics.md, sim-cadastre.md, sim-society-calibration.md (partial), sim-cadastral-maps.md
branch: society-sim (from main a38186d). Numbers 43–47 exist only on the archived branch fabric-restart and are not used here.
---

# M2 amendment 48: society simulation replaces the fabric approach

**Strategy check (Phase 1b).** The organic core layout has had amendments 29–42 and a killed
CP-A-cogrowth since its last passed checkpoint, far past the threshold. The strategy review
is already done: after the kill, Alexey rejected the 3b descope, archived the fabric-restart
bake-off and chose a **society simulation** (2026-12-16). This amendment records that outcome
and writes the first spike wave. It patches no algorithm.

## Change set

1. **Approach replaced** (cross-cutting, changed lifecycle). The town fabric (streets, plots,
   buildings) becomes the output of a simulated society: classes (wealth bands of households,
   not individuals) with desires and budgets, landowners who build, generations with path
   dependence, c. 1100–1930, on an owned-field cadastre. Run time doesn't matter. Its logged
   output feeds an invariant search, and after that a fast TypeScript generator that looks
   like it. Spikes are written in Julia, and invariants may later be checked in Coq.
2. **Reference** (changed protocol): real towns only, meaning the 11 development sites in
   `spikes/M2/realdata/sites` and the held-out pool for judging. No Watabou in any comparison.
   Historic plans (stable cadastre, OS) serve as plot-era references.
3. **Calibration** (additive): constants come from researcher cards and are tagged by source.
   They are never put to Alexey.
4. **Cogrowth spike closed** and the **burgage module parked** (no wiring wave yet). The
   land-first fix queue stays parked.
5. **New wave** (additive): spike `spikes/M2/society/SPIKE.md`, with cards S-R1, S-R2, S-REF,
   S0, S1 and S2, and checkpoint CP-A-sim1. Stage 1 covers who lives where, per era, with no
   detailed geometry.

## Patches (applied at fold)

P1 header: append to **Amendments:** `[48](M2-water-organic-village-amendment-48.md) (2026-12-16, branch society-sim: CP-A-cogrowth killed, society simulation replaces the fabric approach; Julia spike spikes/M2/society (S-R1, S-R2, S-REF, S0–S2), CP-A-sim1; cogrowth closed, burgage module parked; approved, folded in).`

P2 §4b row "Organic core layout", replace the Status, Proof, Checkpoint and Reference cells:
- Status: `JUDGED: society simulation, stage 1 (class and density per era on an owned-field cadastre), amendment 48; cogrowth closed (CP-A-cogrowth killed 2026-12-16), skeletons and O2 closed`
- Proof: `spikes/M2/society/SPIKE.md`
- Checkpoint: `CP-A-sim1 (era board beside historic plans), then CP-A-sim2 (blind lineup on the held-out pool, stage 2)`
- Reference: `11 development sites (spikes/M2/realdata/sites); historic plans c. 1830–1890 (docs/research/sim-cadastral-maps.md); held-out pool (Beverley, Freistadt, Richmond, Telč) for stage 2 only. No Watabou.`

P3 §4b row "Plot and building layer", replace the Checkpoint cell with `parked: the burgage module (34a–34e) stays standalone; whether stage 2 of the society simulation uses it is decided at CP-A-sim2`.

P4 §4b "Route (amendment 41)" paragraph: replace it with:
> Route (amendment 48): the town fabric is the output of a society simulation. Classes with
> desires and budgets live on an owned-field cadastre, landowners build, and each generation
> starts from the last one's town. It covers c. 1100–1930 and is written as Julia spikes, with
> no run-time limit. Stage 1 places classes and density per era (no detailed geometry). Stage 2
> adds construction acts (streets, plots, buildings as logged geometric operations). Stage 3
> searches the logged runs for invariants. Stage 4 is a fast TypeScript generator built from
> those invariants, written as an amendment. Calibration constants come from researcher cards.
> No numeric gates in judged spikes. The market is a widening of the through route, never a ring
> road round a bare place (Alexey, Q4, kept).

The following paragraph ("Cards 34a–34e build the burgage module standalone …") is kept, with
"Until CP-A-cogrowth" replaced by "Until CP-A-sim2".

P5 §10 "Wave: burgage module" intro line: replace "The current spike is
spikes/M2/cogrowth/SPIKE.md (X1, X2, Y0, Y1 done; Y2a, Y2b, Y3)." with "The cogrowth spike is
closed (CP-A-cogrowth killed 2026-12-16). The current spike is spikes/M2/society/SPIKE.md
(amendment 48)."

P6 §10 line after 34e: replace "Y3 (spikes/M2/cogrowth/SPIKE.md) renders the era sheet on grown
streets, reviewed with CP-A-cogrowth." with "Y3 ran; CP-A-cogrowth killed the cogrowth route
(amendment 48)."

P7 §10 "Wave outline (not dispatched): wire the burgage module": replace "After CP-A-cogrowth, the street source
(co-growth, or the descope 3b, amendment 41) is known." with "After CP-A-sim2 (amendment 48),
the street source is known."

P8 §10, new subsection after the burgage wave:
> ### Wave: society simulation, stage 1 (amendment 48)
>
> The cards and the checkpoint live in spikes/M2/society/SPIKE.md: S-R1 and S-R2 (research),
> S-REF (historic reference maps), S0 (harness, cadastre, routes), S1 (society loop), S2 (era
> board, one tuning round) → **CP-A-sim1** (Alexey). S-R1, S-R2, S-REF and S0 may run in
> parallel; S1 waits for S0, S-R1 and S-R2; S2 waits for S1 and S-REF. Stages 2–4 are a wave
> outline there.

P9 §12 Stack: append a bullet:
> - Spikes may be written in Julia (society simulation, amendment 48). Spike-only packages need
>   a DECISIONS.md line and are pinned in the spike's Manifest. Product code stays TypeScript, and
>   a winning approach is ported. Coq may later check invariants, by a separate decision.

P10 spikes/M2/cogrowth/SPIKE.md Status line: `CLOSED (CP-A-cogrowth killed 2026-12-16; amendment 48).`

P11 docs/design/README.md, M2 row status: append `; 48 (2026-12-16, branch society-sim): society simulation replaces the fabric approach, Julia spike spikes/M2/society S-R1/S-R2/S-REF/S0–S2 → CP-A-sim1`.

P12 spikes/M2/society/SPIKE.md: Status `DRAFT` → `OPEN (amendment 48, approved <date>)`; Rules
lines for Q1/Q2 per Alexey's answers.

## Impact table

| Consumer | Resolution |
|---|---|
| §4b row Organic core layout | UPDATE (P2) |
| §4b row Plot and building layer, checkpoint | UPDATE (P3) |
| §4b Route paragraph | UPDATE (P4) |
| §4b "Cards 34a–34e … until CP-A-cogrowth" | UPDATE (P4, checkpoint name) |
| §4b parked land-first fix queue sentence | UNAFFECTED (still parked, and only a descope revives it) |
| §10 burgage wave intro and Y3 line | UPDATE (P5, P6) |
| §10 wiring wave outline | UPDATE (P7, trigger checkpoint) |
| §10 cards 34a–34e | UNAFFECTED (done, standalone, no preset uses them) |
| §10 parked cards 31a5–33h | UNAFFECTED (parked) |
| §6.5.1 organic core (land-first) and §6.5.9 burgage contract | UNAFFECTED until stage 4: the shipped presets keep running the current code. Nothing is wired or retired here |
| §12 Stack | UPDATE (P9: Julia for spikes) |
| §13 Success criteria (organic town fabric) | UNAFFECTED for now. The by-eye bar plus real-fabric statistics enter §13 at stage 4, with the generator |
| §5 Constraints, Legal (TownGeneratorOS idea source) | UNAFFECTED (historical provenance of shipped code; no Watabou material enters the sim or the comparisons) |
| §6.1 checkpoints, water, crossings, villages, size, planner | UNAFFECTED (the change is to the town fabric only) |
| cogrowth SPIKE.md | UPDATE (P10) |
| Milestone index | UPDATE (P11) |
| M3a Section 0 | UNAFFECTED (it consumes no cogrowth or burgage contract; the plot contract changes at stage 4 at the earliest) |

## Contradiction check

- §4b says the burgage module is parked until CP-A-sim2, and §10's wiring outline waits for
  CP-A-sim2. Consistent.
- AGENTS.md stack rule ("TypeScript wherever code runs in a browser or must be importable") vs
  Julia spikes: spikes never run in the browser or get imported, and P9 keeps product code in
  TS. Consistent.
- The determinism rule (seeded sub-streams keyed by ids) is restated for Julia in SPIKE.md
  Rules. Consistent.
- Pool isolation: S-REF and S-R1 exclude the pool towns. The pool is read only at stage 2.
  Consistent with the realdata README.

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| Generation length ≈ 25 y | inheritance cycle; snapshots every 100 y + 1930 | spike choice; S1 reports sensitivity if it changes |
| Wealth-band shares | locked to the 1660s hearth distribution, back-extrapolated per S-R2 | researcher, tagged |
| Rent gradient best:worst | reported against Hull 1347 7.5:1 | a report, not a target |
| Stage 1 run ≤ 10 min for 11 sites | foreground rule (AGENTS.md §5) | exceeding it cuts eras or sites |
| CP-A-sim1 pass 8 of 11 sites | Alexey's eye; kill → strategy review | Alexey may change it at approval |

## Re-issue list

NEW (spike cards in spikes/M2/society/SPIKE.md, each to a fresh agent):
1. S-R1 site histories (researcher), S-R2 calibration gaps (researcher), S-REF reference maps
   (spike-runner) and S0 harness (spike-runner): parallel-ok, up to two at a time.
2. S1 society loop (after S0, S-R1, S-R2).
3. S2 era board (after S1, S-REF).
4. CP-A-sim1: stop, Alexey.

No CHANGED or DELTA cards. No golden pins move, since no product code changes.

## Downstream contracts

None. No consumed contract changes.

## Open questions (Alexey's decisions)

1. **Historic map licence.** NPÚ marks its stable cadastre "copyright ÚAZK" without naming a
   licence, and the NLS licence for our six towns is unverified. *Recommendation:* fetch them
   for internal comparison only, keep the images in a gitignored cache, commit only the
   fetch script and the source list, and never push the images.
2. **Julia packages for spikes.** Julia has no JSON stdlib. *Recommendation:* allow
   spike-only registered packages (JSON3 for site files, and only what rendering needs),
   pinned in the spike's Manifest with one DECISIONS line each. The product never depends on
   them.
3. **CP-A-sim1 pass bar.** *Recommendation:* the town sits and grows plausibly, and the
   class map reads right, on 8 of 11 sites beside the c. 1830–1890 reference.
4. **Approval** of this amendment. Then fold and dispatch S-R1, S-R2, S-REF and S0.
