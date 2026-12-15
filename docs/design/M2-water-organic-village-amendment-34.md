---
doc: M2-water-organic-village
amendment: 34
date: 2026-12-15
kind: strategy-review
status: decided (Alexey 2026-12-15: oracle first and alone; OSM fragments allowed in the spike only; blind lineup decides; authored/Claude-proposed skeleton is the agreed exit); approved, folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/wfc-fabric → spikes/M2/oracle)]
trigger: W2c (9381318) failed, fix card 3 on the WFC fabric → stop rule; Alexey's look "alien, drifting back to streets-first-then-fill"
evidence:
  - spikes/M2/wfc-fabric/REPORT.md (W2a, W2c0, W2c)
  - docs/research/fabric-red-team.md (b30171f; blind red-team, partly blind: see its own note)
---
# M2 Amendment 34: strategy review of the organic core fabric after WFC

Phase 1b stop: the WFC fabric spike has had two amendments (32, 33) and three fix cards (W1a, W1b,
W2c) since its last passed checkpoint. No fix card 4. Alexey asked for a blind red-team before the
review (docs/research/fabric-red-team.md); this review uses it and the orchestrator's own reading.

## Strategy review: organic core fabric

**Assumed (WFC):** the look of the fabric comes from local legality rules on a good irregular
mesh. A solver picks street and lane edges to meet density and shape gates; plots come afterwards
(W2b).

**Evidence against:**
- W2a: no hard kill, but worm-like loops and dendritic lanes; vetoed by Alexey's look.
- W2c: hard kills on junction-angle spread (median 15.7°) and block-size CV (median 0.79);
  street-shape gate fails (sinuosity max 1.01–1.03); hard continuation rules make the solver
  thrash. The picture: ring and rectangle streets at the rim, an empty core. Alexey: "alien".
- The field-aligned mesh of W2c is a tensor-field street layout, the "warped grid" recipe that
  amendment 30 had already rejected. With plots deferred to W2b, the spike had drifted back to
  streets-first-then-fill (Alexey's reading).

**Across all six approaches** (streets-first, land-first, frontage-first, plan-units, G-AP, WFC),
per the red-team:
- Each builds a street graph in one pass, fitted to marginal statistics, in an empty, featureless
  domain. Time is a parameter, not a process.
- Nothing in the outputs is explained by anything. In Alnwick and Ludlow each kink and wedge block
  has a cause (castle, burn, precinct, planted extension): they are patches of different character
  meeting at seams. Ours are evenly irregular, with a rim street and one plot species.
- The numeric gates are one-point statistics fitted to 3–4 towns, each written after the last
  failure, judging the bare graph while Alexey judges the drawn town. They were never checked to
  separate held-out real towns from our outputs, and they passed while the look failed (F3c,
  G1c-split, W2a).
- **No oracle test was ever run**: the real Alnwick street graph through our own plot, building and
  render stack. If that does not read as Alnwick, no fabric work could have passed.

**Cost so far:** WFC: amendments 32–33, cards W1, W1a, W1b, W2a, W2c0, W2c. Since cp7 (2026-12-11):
amendments 29–33, five approaches, about 20 spike cards, most of them on 2026-12-15.

**Options:**
1. **Keep and fix WFC.** One card W2d: land-value street weights (core first), W1b triangles over the
   field lines, soft-rule penalties in lookahead. Not recommended: it would be fix card 4, the
   failure is in street selection, and it keeps the streets-first structure.
2. **Oracle first, then example-based fragments.** Card O1: run the real street graphs of Alnwick,
   Ludlow and Salisbury through our plot and building layer; judge by a blind lineup. If ours on
   real streets reads as real, the fabric alone is the problem, and the next spike is fragment
   synthesis (Aliaga-style: fragments of street plus plots cut from Alnwick and Ludlow, placed along
   the fixed routes and market; seams between differently oriented fragments give the wedge blocks).
   If ours on real streets is picked out, the plot/building layer is the blocker and fabric spikes
   pause until it is fixed.
3. **Stop the generator search for the medieval core:** a street skeleton drawn by a person or
   proposed by Claude, with our generated plots and buildings on it.

**Recommendation and decision: option 2, with option 3 as the pre-agreed exit.**

## Decisions (Alexey, 2026-12-15)
- D1. O1 (oracle) runs first and alone. No fabric spike card until its lineup is judged.
- D2. OSM-derived fragments are allowed **inside the spike only** (not committed as product data).
  Whether the product may ship them (ODbL share-alike next to GPL code) is decided only if the
  fragment spike passes.
- D3. A **blind lineup** decides every fabric spike from now on. Numeric gates become report-only;
  hard validity (planar graph, no broken geometry, determinism) stays required.
- D4. The authored or Claude-proposed street skeleton with generated plots is the **agreed exit**:
  if the fragment spike fails its lineup, M2's medieval core goes that way. No new fabric approach
  without a new strategy review.

## Patches
- **§4b row**, organic core layout: Status `JUDGED: spike running`; Proof becomes
  `spikes/M2/oracle/SPIKE.md` (O1 oracle; O2 fragment synthesis outline; wfc-fabric closed by
  amendment 34, W2b superseded); Checkpoint `CP-A-M2-1 (blind lineup)`; Reference `Alnwick, Ludlow
  (exemplars); Salisbury, York core (held out)`.
- **§4b note** after the table: add "Exit (amendment 34): if O2 fails its lineup, the medieval core
  uses an authored or Claude-proposed street skeleton with generated plots."
- **Doc header:** append amendment 34.
- **spikes/M2/wfc-fabric/SPIKE.md:** status line → `CLOSED by amendment 34 (W2c failed, stop rule;
  W2b superseded)`.
- **spikes/M2/oracle/SPIKE.md:** new, with card O1, the lineup protocol and the O2 outline.
- **docs/design/README.md:** M2 status notes amendment 34.

## Impact
| Consumer | Resolution |
|---|---|
| §4b organic-core row and note | UPDATE (above) |
| wfc-fabric kill test, W2b, CP-A-M2-1 wording | UPDATE: closed; CP-A-M2-1 is now the lineup in oracle/SPIKE.md |
| plan-units / wfc-fabric metric scripts | UNAFFECTED: reused, report-only |
| §6 product contracts, §10 build cards, parked queue | UNAFFECTED: spike only, no product code |
| Downstream docs (M3a Section 0) | UNAFFECTED: no contract changes |

**Contradiction check:** D3 removes numeric kills; amendment 32's density/angle/CV bands stay as
report lines only, so no rule now requires both a lineup pass and a gate pass. D2 keeps OSM data out
of committed product code; renders of OSM data carry "© OpenStreetMap contributors". No conflicts.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Lineup: 3 real + 5 generated panels | Enough panels that guessing cannot pass by chance; same renderer, scale and crop for all | O1 builds it; Alexey judges |
| Pass: ≤ 2 of 5 generated named, or a real one named as generated | Generated panels are not reliably told apart from real | Alexey's answers against the key |
| Crop 600 × 600 m inside a larger generated area | No rim street or disc edge visible in any panel | O1 reports the margin |

## Re-issue list
- NEW: **O1** (spike-runner, sonnet), in spikes/M2/oracle/SPIKE.md. Alone.
- O2 stays an outline until Alexey judges O1's lineup.
- No product-code cards. The parked queue stays parked.

## Open questions
None blocking O1.
