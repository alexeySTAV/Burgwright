---
doc: M2-water-organic-village
amendment: 50
date: 2026-12-17
kind: strategy review outcome (decided by Alexey) + wave 2
status: approved (Alexey 2026-12-17), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: S3 (1dbe6d0) verdict architecture; docs/research/society-stage1-strategy-brief.md; blind reviews docs/research/society-stage1-blind-a.md, -b.md; null check (orchestrator script on the site JSONs: entries' centroid ≤ 150 m on 4/11, nearest crossing 3/11)
---

# M2 amendment 50: terrain and co-evolving routes and market (society sim, wave 2)

**Strategy review.** S3 failed CP-A-sim1, and the cause is the architecture. Two blind reviewers
agree on four points:
- G1 can't be met from the current inputs (the best null reaches 4/11).
- G3 mixes a missing mechanism with a measuring artefact.
- G2 is a constants problem (net vs gross density).
- The co-evolution of routes and market is the main architectural change.

Terrain is the only option that adds location information. Reviewer B's portability worry doesn't
hold, because product sites have a height map (FR-13). Alexey chose **terrain + co-evolution**, and
his rule line: a market that follows simulated traffic is emergent, while a formula picking a spot
from geometry up front is not.

## Change set
1. Gate v2 (changed protocol): G1 is judged against the null and the seed spread, G3 gets a relative
   step threshold, a null and "not evaluable", and G5 needs at least 5 parcels. This is not a
   relaxation: G1b keeps the 150 m bar, on ≥ 6/11 sites.
2. Terrain in the site data (changed contract, spike-only): Copernicus GLO-30 for 15 sites.
3. Routes grow from traffic; nuclei come from actors; the market follows traffic with hysteresis;
   land value follows built mass (changed architecture).
4. A terrain kill test (S5) before any mechanism is built.
5. Cards S4, S-DEM, S5, S6a, S6b, S7 → CP-A-sim1 v2 (spikes/M2/society/SPIKE.md, Wave 2).

## Patches
- SPIKE.md: the amendment 49 gate block is marked failed; the Wave 2 section with rules, cards and
  gate v2 (done).
- M2 doc header: entry 50. §4b Organic core layout Checkpoint cell: `CP-A-sim1 v2 (automatic
  gate, amendment 50: terrain + co-evolution), then CP-A-sim2 (Alexey's eye + blind lineup, stage 2)`.
  §10 society wave paragraph: add "Wave 2 (amendment 50): S4, S-DEM, S5, S6a, S6b, S7 →
  CP-A-sim1 v2".
- Index README: M2 row, amendment 50.

## Impact table
| Consumer | Resolution |
|---|---|
| SPIKE.md Model: Routes, market (S0b/S1 wording) | UPDATE by Wave 2 rules (routes from traffic, market follows traffic); the S0–S3 text is kept as history |
| SPIKE.md Rules: "never reads the frame origin" | UNAFFECTED (only gate.jl reads it) |
| SPIKE.md Rules: no placement rule | UPDATE (Alexey's line, Wave 2 rules) |
| amendment 49 gate | UPDATE (gate v2) |
| §4b checkpoint cell, §10 paragraph, index | UPDATE |
| Stage 2–4 outline | UNAFFECTED |
| M2 FR-13 terrain (product) | UNAFFECTED (cited as the portability argument only) |

## Contradiction check
- "No placement rule" vs S5's terrain argmax: S5 is a diagnostic and never enters the sim (Rules).
- Actor site choices vs "no placement rule": allowed by Alexey's line (choices by actors' desires,
  logged); the market itself only follows traffic.
- G1a/G1b use the origin, and the sim doesn't: unchanged.

## Re-issue list
NEW: S4 and S-DEM (parallel), S5, then S6a, S6b and S7 in order. S5 can stop the wave (terrain kill).

## Open questions
1. Approve amendment 50 (Alexey).
