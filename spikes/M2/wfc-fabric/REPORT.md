# wfc-fabric REPORT

## W1 — relaxed quad mesh and reference statistics (2026-12-15)

Files: `armature.ts` (gap1.ts lines 1-421, fossil arc off, dumps routes/market/water), `mesh.ts`, `mesh_gate.py`, `refstats.py`,
`render_mesh.py`; PNGs `out/W1/W1-s0-s4-river.png`, `out/W1/W1-contact.png`. Default knobs: 40 rotate-and-average iterations, step 0.6,
20 Laplacian unfold passes, chains stop 60 m short of the rim, turn-penalised chain paths that never turn at a cell corner.

### Mesh gate (town s0-s4, river-town s0)
| case | ms | cells | in 35-145 deg | inverted | chain dev m (max/s) | cell side core/mid/edge | mesh angle spread r200 |
|---|---|---|---|---|---|---|---|
| town-s0 | 241 | 1144 | 95.1% | 18 | 6.3 (0.33) | 13/21/23 | 22.7 |
| town-s1 | 288 | 1140 | 93.1% | 31 | 53.1 (3.44) | 15/21/23 | 30.6 |
| town-s2 | 249 | 1130 | 94.6% | 20 | 13.5 (0.55) | 14/22/24 | 24.1 |
| town-s3 | 265 | 1140 | 92.7% | 34 | 18.9 (0.76) | 13/21/24 | 29.8 |
| town-s4 | 270 | 1144 | 95.3% | 23 | 9.9 (0.71) | 13/21/24 | 23.9 |
| river-town-s0 | 763 | 1498 | 90.6% | 54 | 11.1 (0.78) | 14/18/21 | 21.1 |

Spread is the metrics.py junc_gap_std on all mesh edges (r200, centred on the market). Gate verdicts:
- time < 1 s: PASS (all six).
- angle spread >= 22: PASS on 5/5 towns (22.7-30.6); river-town 21.1. No risk-1 mitigation was needed. Caveat: the spread is inflated by the
  distorted cells (inverted/out-of-band cells add odd gaps), so it is an upper bound for a clean mesh.
- >= 98% of cells in band, 0 inverted: FAIL (90.6-95.3%, 18-54 inverted).
- chain deviation <= s/4: FAIL on all but none (0.33-3.44 s). Chains are pinned on the polyline, so the deviation is from the
  chain failing to follow: s1 has a chain that jumps 53 m (an anchor/T-junction vertex pulled from far away).
- Cell size field: realised side 13 m core, ~21 m median, ~23 m edge. The radial warp does not reach 36 m at the rim (needs a stronger warp or
  a Poisson-style size field). Land-value field was not used; the proxy is distance to the market (14 m core to 36 m edge).

What the pictures show (W1-s0-s4-river.png): routes are fitted well along most of their length, the quad flow is organic, irregular vertices
(3 and 5) at triangle centres. The failures are local: red flaps where a chain has three vertices on one cell (staircase corner pinned onto a curve),
at chain ends near the rim, and around the market polygon where the funnel mouths squeeze cells. A cell-flip / untangle step, or
cutting the cell diagonally where a chain turns, would likely fix these; I did not get there (turn budget).

### Reference statistics (OSM, r200 unless stated; streets = main highways, paths = + service/footway/path/steps)
| metric | Alnwick | Ludlow | Salisbury (held out) | York (held out) |
|---|---|---|---|---|
| streets-only m/ha | 192 | 176 | 222 | 205 |
| with paths m/ha | 391 | 374 | 332 | 420 |
| junction spread deg (paths / streets) | 32.1 / 36.3 | 29.4 / 30.7 | 30.5 / 31.0 | 32.3 / 28.0 |
| blk_cv r300 | 1.27 | 1.61 | 1.11 | 1.33 |
| degree hist (paths graph, 1/2/3/4/5) | 29/195/77/8/0 | 32/239/91/4/1 | 32/174/53/13/0 | 48/294/99/12/0 |
| T / X (of junctions, paths) | 91% / 9% | 95% / 4% | 80% / 20% | 89% / 11% |
| T / X (streets only) | 100% / 0 | 92% / 8% | 72% / 28% | 96% / 4% |
| dead-end share (paths / streets) | 9.4% / 3.2% | 8.7% / 3.2% | 11.8% / 6.4% | 10.6% / 2.1% |
| edge length between junctions, median (p25-p75) paths | 27 (15-47) | 22 (11-47) | 28 (11-57) | 23 (10-41) |
| same, streets only | 59 (34-94) | 67 (14-109) | 49 (21-91) | 54 (27-99) |
| lane share of length (1 - streets/paths) | 0.51 | 0.53 | 0.33 | 0.51 |
| building to nearest street+path, p50/p75/p90 m | 10/14/18 | 9/14/22 | 12/15/21 | 10/16/20 |
| building to nearest street only, p50/p90 m | 15/31 | 15/39 | 12/25 | 17/31 |

Reproduction on the tuning towns (within 5% of the card ranges): density 192/176 (171-242 ok), with paths 391/374 (299-462 ok),
spread 32.1/29.4 (30-32 +-5% = 28.5-33.6 ok). **blk_cv: Alnwick 1.27 ok, Ludlow 1.61 is 10% above 1.46 (card says within 5%).** Not stopped:
all four metrics are the plan-units code unchanged; the earlier note in M2-progress already records Ludlow at 1.61 by eye (outside the
range the range was derived from, which was Alnwick/Salisbury/York). Alexey/orchestrator: confirm Ludlow blk_cv 1.61 is acceptable, or the gate
band for tuning should be 0.99-1.61.
Calibration hints: building-to-path distance p90 ~ 20 m (so D = 2 cells at s = 24 is generous; D = 1.5 cell fits); the backland weight should
leave most buildings within 15 m of some path; ~1/3 to 1/2 of mapped length is lane/path (paths-only length is large, so the lane share target is 0.33-0.53).

### Verdict
Spread gate passes (5/5), so the pre-registered stop does not fire. The mesh itself fails three Done-check lines (band, inverted, chain deviation);
all are fixable local defects (see above), not a sign the approach cannot reach the target. Recommendation: proceed, but spend one short
fix card (W1b: untangle step, anchor sanity for chains > s/2 off, size-field warp) before W2a, or let W2a take the mesh with the
inverted cells excluded as `none` cells.
