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


## W1a — armature fix: routes shaped like real approach roads (2026-12-15)

Files: `shape.py` (measures), `refroutes.py` (OSM reference), `armshape.py` (armature table), `armature.ts` (rebuilt; output now `out/W1a/`),
`mesh_w1a.ts` (= `mesh.ts` with the output folder changed to `out/W1a/`, nothing else), `render_arm.py`, `render_mesh.py` (adds amber for out-of-band cells).
PNGs: `out/W1a/W1a-routes.png` (routes only, old left / new right, same scale, dashed ring = r300), `W1a-s0-s4-river.png`, `W1a-contact.png` (mesh).

### Reference targets (fixed before the armature was touched; main-road class of refstats.py, followed inward from each exit of the r300 circle by the straightest continuation, no outward steps, ending within 90 m of the centre)
| town | roads | min angle | max sin_run | max sin_100 | max sharp50 | doubleback total | nearloop routes |
|---|---|---|---|---|---|---|---|
| Alnwick | 3 | 58 | 1.32 | 1.32 | 79 | 0 | 0 |
| Salisbury | 4 | 10 | 1.01 | 1.00 | 9 | 0 | 0 |
| York | 4 | 33 | 1.24 | 1.28 | 65 | 0 | 0 |
| Ludlow | 3 | 32 | 1.43 | 1.34 | 81 | 0 | 0 |
| pooled max | median 3.5 | min 10 | 1.43 | 1.34 | 80.68 | 0 | 0 |

Measures: sinuosity = length / chord, over the r300 run and over every 100 m window (max); sharp50 = heading change between the two 25 m halves of any 50 m stretch (max, degrees);
doubling back = chord heading at s..s+20 vs s+80..s+100 differs > 120 deg; near-loop = two points < 40 m apart and > 150 m apart along the road.
**Targets (pooled reference max, median for count):** sinuosity run <= 1.43, per 100 m <= 1.34, sharp50 <= 81 deg, doubling back 0, near-loop 0, approach roads 3-4 (median 3.5),
smallest angle between neighbours >= 10 deg (pooled min; per-town 10-58, typical ~33). Caveat: 3-4 roads per town is what the straightest-continuation walk finds after dropping
branches that share >= 40% of their nodes; Salisbury (1.00 sinuosity, 9 deg) is a Roman-straight road, Ludlow/Alnwick set the ceiling.

### What changed in armature.ts
- Routes: 10 m resample, heat-flow smoothing (ends and points within 8 m of water pinned, so bridge crossings and entries stay; drift from the input <= 60 m; at least 24 passes, more until every 50 m stretch turns <= 40 deg). Routes 0 and 1 keep the shared trunk.
- Invented local roads: the cost-grid Dijkstra roads to invented fields/mills/fords are gone. Only (a) one **link** route A (~110 m out) -> route B (~270 m out) across a gap of 50-130 deg between neighbouring approach roads, cubic bulging away from the market, rejected if it crosses any street, water or turns > 45 deg; (b) a **quay road** from the market ring to the nearest bank point where water lies within R0 (straight, shaped Dijkstra as fallback).
- Kept: entries, route endpoints at the market, bridge crossings, market polygon construction, water.

### Route-shape table, new armature (r300 run from the market; X = outside target)
| case | road | role | len r300 | sin run | sin100 | sharp50 | dback | nearloop |
|---|---|---|---|---|---|---|---|---|
| target (ref max) | | | | 1.43 | 1.34 | 81 | 0 | 0 |
| town-s0 | trunk | trunk | 165 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s0 | armL | route | 308 | 1.04 | 1.01 | 8 | 0 | 0 |
| town-s0 | armR | route | 303 | 1.02 | 1.01 | 7 | 0 | 0 |
| town-s0 | inv0 | local-road | 241 | 1.01 | 1.00 | 3 | 0 | 0 |
| town-s0 | SUMMARY | | | roads 4 | min angle 35 | out-of-target 0 | | |
| town-s1 | main | route | 300 | 1.00 | 1.00 | 4 | 0 | 0 |
| town-s1 | main | route | 300 | 1.00 | 1.00 | 2 | 0 | 0 |
| town-s1 | SUMMARY | | | roads 2 | min angle 168 | out-of-target 0 | | |
| town-s2 | main | route | 301 | 1.00 | 1.00 | 5 | 0 | 0 |
| town-s2 | main | route | 300 | 1.00 | 1.00 | 5 | 0 | 0 |
| town-s2 | SUMMARY | | | roads 2 | min angle 172 | out-of-target 0 | | |
| town-s3 | trunk | trunk | 165 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s3 | armL | route | 296 | 1.00 | 1.00 | 2 | 0 | 0 |
| town-s3 | armR | route | 301 | 1.01 | 1.01 | 8 | 0 | 0 |
| town-s3 | inv0 | local-road | 243 | 1.01 | 1.00 | 3 | 0 | 0 |
| town-s3 | SUMMARY | | | roads 4 | min angle 89 | out-of-target 0 | | |
| town-s4 | trunk | trunk | 166 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s4 | armL | route | 300 | 1.01 | 1.01 | 8 | 0 | 0 |
| town-s4 | armR | route | 301 | 1.02 | 1.01 | 8 | 0 | 0 |
| town-s4 | inv0 | local-road | 242 | 1.01 | 1.00 | 3 | 0 | 0 |
| town-s4 | SUMMARY | | | roads 4 | min angle 45 | out-of-target 0 | | |
| river-town-s0 | trunk | trunk | 166 | 1.00 | 1.00 | 0 | 0 | 0 |
| river-town-s0 | armL | route | 314 | 1.05 | 1.16 | 61 | 0 | 0 |
| river-town-s0 | armR | route | 296 | 1.00 | 1.00 | 1 | 0 | 0 |
| river-town-s0 | route2 | route | 300 | 1.00 | 1.00 | 1 | 0 | 0 |
| river-town-s0 | inv0 | local-road | 282 | 1.01 | 1.00 | 3 | 0 | 0 |
| river-town-s0 | inv1 | local-road | 127 | 1.00 | 1.00 | 0 | 0 | 0 |
| river-town-s0 | SUMMARY | | | roads 6 | min angle 1 | out-of-target 0 | | |

Old armature, same measure (for the record):
| case | road | role | len r300 | sin run | sin100 | sharp50 | dback | nearloop |
|---|---|---|---|---|---|---|---|---|
| target (ref max) | | | | 1.43 | 1.34 | 81 | 0 | 0 |
| town-s0 | trunk | trunk | 168 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s0 | armL | route | 307 | 1.03 | 1.02 | 17 | 0 | 0 |
| town-s0 | armR | route | 313 | 1.05 | 1.01 | 10 | 0 | 0 |
| town-s0 | inv0 | local-road | 278 | 1.29 | 1.79 X | 77 | 1 X | 0 |
| town-s0 | inv1 | local-road | 139 | 1.19 | 1.26 | 62 | 0 | 0 |
| town-s0 | inv2 | local-road | 218 | 1.14 | 1.18 | 41 | 0 | 0 |
| town-s0 | SUMMARY | | | roads 6 | min angle 5 | out-of-target 1 | | |
| town-s1 | main | route | 302 | 1.01 | 1.01 | 9 | 0 | 0 |
| town-s1 | main | route | 300 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s1 | inv0 | local-road | 240 | 1.05 | 1.10 | 36 | 0 | 0 |
| town-s1 | inv1 | local-road | 269 | 1.18 | 1.24 | 53 | 0 | 0 |
| town-s1 | inv2 | local-road | 188 | 1.13 | 1.16 | 40 | 0 | 0 |
| town-s1 | SUMMARY | | | roads 5 | min angle 18 | out-of-target 0 | | |
| town-s2 | main | route | 303 | 1.00 | 1.01 | 8 | 0 | 0 |
| town-s2 | main | route | 299 | 1.00 | 1.00 | 7 | 0 | 0 |
| town-s2 | inv0 | local-road | 236 | 1.01 | 1.01 | 13 | 0 | 0 |
| town-s2 | inv1 | local-road | 259 | 1.16 | 1.30 | 45 | 0 | 0 |
| town-s2 | inv2 | local-road | 225 | 1.24 | 1.47 X | 85 X | 0 | 0 |
| town-s2 | SUMMARY | | | roads 5 | min angle 24 | out-of-target 1 | | |
| town-s3 | trunk | trunk | 168 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s3 | armL | route | 303 | 1.02 | 1.02 | 18 | 0 | 0 |
| town-s3 | armR | route | 298 | 1.00 | 1.00 | 2 | 0 | 0 |
| town-s3 | inv0 | local-road | 165 | 1.44 X | 1.19 | 40 | 0 | 0 |
| town-s3 | inv1 | local-road | 101 | 1.02 | 1.02 | 15 | 0 | 0 |
| town-s3 | inv1 | local-road | 170 | 1.02 | 1.02 | 23 | 0 | 0 |
| town-s3 | inv2 | local-road | 144 | 1.02 | 1.03 | 29 | 0 | 0 |
| town-s3 | SUMMARY | | | roads 7 | min angle 0 | out-of-target 1 | | |
| town-s4 | trunk | trunk | 168 | 1.00 | 1.00 | 0 | 0 | 0 |
| town-s4 | armL | route | 302 | 1.01 | 1.02 | 21 | 0 | 0 |
| town-s4 | armR | route | 308 | 1.03 | 1.03 | 18 | 0 | 0 |
| town-s4 | inv0 | local-road | 243 | 1.15 | 1.11 | 52 | 0 | 0 |
| town-s4 | inv1 | local-road | 289 | 1.27 | 1.22 | 42 | 0 | 0 |
| town-s4 | inv2 | local-road | 155 | 1.07 | 1.08 | 37 | 0 | 0 |
| town-s4 | SUMMARY | | | roads 6 | min angle 37 | out-of-target 0 | | |
| river-town-s0 | trunk | trunk | 165 | 1.00 | 1.00 | 0 | 0 | 0 |
| river-town-s0 | armL | route | 314 | 1.06 | 1.11 | 46 | 0 | 0 |
| river-town-s0 | armR | route | 297 | 1.00 | 1.00 | 4 | 0 | 0 |
| river-town-s0 | route2 | route | 300 | 1.00 | 1.00 | 6 | 0 | 0 |
| river-town-s0 | inv0 | local-road | 290 | 1.05 | 1.05 | 30 | 0 | 0 |
| river-town-s0 | SUMMARY | | | roads 5 | min angle 22 | out-of-target 0 | | |

Reading: every route and local road of the new armature is inside all five targets (no X). Exceptions to name, none outside the targets but inside by little: river-town armL sharp50 61 deg / sin100 1.16 (the bend at its bridge pin; site input, kept).
Two things the card asked that the table cannot hide: (1) **town-s1 and s2 have two collinear site routes (168 and 172 deg apart) so no gap in 50-130 deg exists: no link is added; they stay at 2 approach roads** (target 3-4). (2) **river-town: site route2 runs 1 deg from the trunk at 100 m** (a third entry arriving from the same side; it is a site input, kept; smallest angle 1 vs target >= 10). The quay road starts 18 deg from armL. Approach-road count: s0/s3/s4 4 (incl. the link), s1/s2 2, river 5.
The old table is close to passing at r300: the damage in the old armature was in the invented roads (3 of 15 outside: sinuosity to 1.79 per 100 m, a hairpin 85 deg) and in the staircase/wiggle beyond what the r300 numbers show; it was the routes' pictured wiggle, which the render shows, that this card removed.

### Mesh gate, W1 (old armature) vs W1a (new), mesh.ts unchanged
W1:
| case | ms | cells | band% | inv | dev m (/s) | cell side core/mid/edge | mesh angle spread r200 | junctions |
|---|---|---|---|---|---|---|---|---|
| town-s0 | 241 | 1144 | 95.1 | 18 | 6.33 (0.333) | 13/21.3/23.2 | 22.7 | 408 |
| town-s1 | 288 | 1140 | 93.1 | 31 | 53.09 (3.438) | 14.8/21.2/23.1 | 30.6 | 490 |
| town-s2 | 249 | 1130 | 94.6 | 20 | 13.46 (0.548) | 13.9/21.5/23.5 | 24.1 | 401 |
| town-s3 | 265 | 1140 | 92.7 | 34 | 18.88 (0.755) | 12.7/21.3/23.5 | 29.8 | 446 |
| town-s4 | 270 | 1144 | 95.3 | 23 | 9.9 (0.707) | 12.9/21.1/23.6 | 23.9 | 440 |
| river-town-s0 | 763 | 1498 | 90.6 | 54 | 11.05 (0.783) | 13.5/18.4/20.6 | 21.1 | 551 |

W1a:
| case | ms | cells | band% | inv | dev m (/s) | cell side core/mid/edge | mesh angle spread r200 | junctions |
|---|---|---|---|---|---|---|---|---|
| town-s0 | 228 | 1144 | 95.5 | 22 | 8.63 (0.452) | 12.9/21.3/23 | 24.9 | 412 |
| town-s1 | 202 | 1140 | 95.6 | 17 | 4.39 (0.269) | 14.2/21.3/22.9 | 28.5 | 454 |
| town-s2 | 224 | 1130 | 93.9 | 27 | 14.08 (1.006) | 14/21.4/23.4 | 36.8 | 517 |
| town-s3 | 203 | 1140 | 94.8 | 20 | 17.57 (1.255) | 14.1/21.2/23.5 | 29.6 | 455 |
| town-s4 | 220 | 1144 | 96.2 | 21 | 9.76 (0.697) | 13.2/21.2/23.5 | 22.3 | 430 |
| river-town-s0 | 733 | 1496 | 89.9 | 69 | 6.41 (0.451) | 13.2/18.6/20.5 | 26.5 | 606 |

Reading: **the smoother armature did not fix the mesh.** Inverted cells 18-54 -> 17-69 (river-town worse, 54 -> 69), band share 90.6-95.3% -> 89.9-96.2%, chain deviation s1 53 m -> 4.4 m (that one jump was an old-armature artifact) but s2/s3 now 14-18 m (1.0-1.25 s, still > s/4), spread 22.3-36.8 (all >= 22 incl. river-town 26.5), build time unchanged (<= 0.23 s, river 0.73 s). Still failing the 98% / 0 inverted lines.
Where the inverted (red) and out-of-band (amber) cells sit in the render: (1) at the market polygon corners and funnel mouths (thin spindle in s1/s2 gives a fan of amber), (2) at forks/trunk splits, (3) in runs along a route where the route curves and the chain pinned to it is shorter than the lattice step (flaps beside the road, e.g. s0 east, s4 centre-left), (4) along the river bank (river-town lower right: red triangles in a row, shore chain vs routes crossing it). None of them sit on the new link/quay roads in particular; flaps persist on the straight s3 north road, so the cause is the mesh's chain/cell handling, not the curve shape. That is W1b's question (untangle step / diagonal cut / chain anchor), not decided here.

## W1b — mesh fix: chains first, conforming triangulation, size field (2026-12-15)

Files: `mesh.ts` (rewritten; `mesh_w1a.ts` kept only as the W1a record; `node mesh.ts <preset> <seed> [outdir=out/W1b]`, env LEVEL 1-4), `runb.sh`, `render_mesh.py` (triangles green, 5+-gons lilac, out-of-band amber, inverted red), `mesh_gate.py`.
Output `out/W1b/` (JSON, `gate-W1b.md`, `steps/gate-L1..L3.md`, `W1b-s0-s4-river.png`, `W1b-contact.png`). Input: W1a armature, unchanged.
Not a patch of the old mesh: the old lattice-then-pin-by-Dijkstra design is gone. New order: (1) chains resampled at s with shared vertices at forks/crossings/market corners/route corners (junction snap radius max(16 m, 0.7 s);
route vertices closer than 0.34 s to an earlier chain are cut, so a fork starts where the branch is 0.34 s clear; the circle at RM is a chain too); (2) polar lattice (isotropic spacing, jittered 0.3) kept >= 1.3 s from chains;
(3) conforming Delaunay (splits of missing chain edges: 0 needed); (4) random pairing, never across a chain, 80% of triangles left unpaired (-> 3 quads) for irregularity; (5) subdivide with chain midpoints on the polyline; (6) relax; (7) untangle.
Size field: s = 18.5 + 19.5 * clamp((d/R0 - 0.1)/0.8)^1.6 (distance to market).

### Final gate W1 -> W1a -> W1b (W1/W1a from the tables above)
| case | band% W1 / W1a / W1b | inverted | route dev m (/s) W1b | cell side core/mid/edge W1b | spread W1 / W1a / W1b | tri | 5+gon | ms |
|---|---|---|---|---|---|---|---|---|
| town-s0 | 95.1 / 95.5 / 98.6 | 18 / 22 / 1 | 9.51 (0.252) | 15/27.3/32 | 22.7 / 24.9 / 25.4 | 3 | 1 | 470 |
| town-s1 | 93.1 / 95.6 / 98.7 | 31 / 17 / 1 | 4.02 (0.189) | 14.6/27.4/32.3 | 30.6 / 28.5 / 25.5 | 0 | 0 | 432 |
| town-s2 | 94.6 / 93.9 / 99.3 | 20 / 27 / 0 | 4.14 (0.194) | 14.3/27.4/32 | 24.1 / 36.8 / 24.3 | 0 | 0 | 414 |
| town-s3 | 92.7 / 94.8 / 98.8 | 34 / 20 / 2 | 9.15 (0.293) | 14.6/26.7/32.1 | 29.8 / 29.6 / 25.8 | 0 | 0 | 460 |
| town-s4 | 95.3 / 96.2 / 100.0 | 23 / 21 / 0 | 7.47 (0.219) | 14.9/28.5/33.1 | 23.9 / 22.3 / 22.7 | 0 | 0 | 271 |
| river-town-s0 | 90.6 / 89.9 / 99.6 | 54 / 69 / 0 | 6.94 (0.216) | 16.2/23.8/32.8 | 21.1 / 26.5 / 22.9 | 0 | 2 | 689 |
(W1/W1a cell side was 13/21/23.) Band: quads/n-gons [35,145], triangles [30,120] (60 ideal). Cells 625-792 (W1: 1130-1500; the cells are larger now, in the doc's range).

### What each step bought (cumulative, same final knobs; band% / inverted per case s0 s1 s2 s3 s4 river)
| step | band% | inverted | notes |
|---|---|---|---|
| 1 chains + size field (no shore chain, no triangle collapse, Laplacian untangle only) | 97.1 97.0 96.8 96.1 99.2 95.5 | 1 1 0 1 0 0 | the big win: 17-69 inverted -> 0-1. Pinned lines are no longer a shortest path through a lattice. |
| 2 + apex triangles (collapse of acute corners, accepted only if it lowers the bad-cell count) | 97.1 97.2 97.0 96.6 99.2 95.8 | 1 1 0 1 0 0 | 2-4 triangles in 5 cases; +0.1-0.5 points |
| 3 + shore chain + sliver merge | 97.1 97.2 97.0 96.6 99.2 97.2 | 1 1 0 1 0 0 | shore as a chain only matters for river-town (95.8 -> 97.2); 0 slivers < s^2/4 were left by the chain-first build in 5 cases; merge accepted only if the merged cell is in band |
| 4 + untangle (pattern-search vertex re-placement on bad cells' free vertices, collapse, merge, 3 passes) | 98.6 98.7 99.3 98.8 100 99.6 | 1 1 0 2 0 0 | +1.2-3.3 points; the pattern search did most of it |
Note the shore step comes after the others in the table only because the shore chain is off below LEVEL 3; with it off the bank is cut by centroid, as in W1.

### Done-check
- mesh < 1 s: yes (0.27-0.69 s).
- >= 98% in band: yes, all 6 (98.6-100). **0 inverted: NO. town-s0 1, s1 1, s3 2; s2, s4, river 0.** They sit at fork/trunk apexes next to the market corner where the cell has 2-3 pinned vertices (e.g. market corner 22 deg interior; link road meeting the trunk); collapse is refused when it does not improve the count or both vertices are pinned. Not fixed in this card.
- route chains within s/4: **NO, marginally: worst 0.252 s (s0), 0.293 s (s3), the other four 0.19-0.22 s** (9.5 m / 9.2 m). The worst point is a raw route point 0.34 s from the trunk at a fork (the branch is cut until it is 0.34 s clear, as the card's "s/3" rule asks; the two rules conflict by 0.09 s). Away from forks the chain is on the polyline.
- cell side within 14-36, core <= 16, edge >= 30: yes except river-town core 16.2 (>16 by 0.2); core 14.3-16.2, edge 32-33.1, median 24-28.
- spread >= 22 on >= 4 of 5 towns: yes, 5 of 5 (22.7-25.8); river 22.9. Held up only by leaving 80% of triangles unpaired + 0.3 jitter; with fewer (pair-everything, no jitter) the spread was 16-19 and fails. The kill line therefore measures how irregular the mesh is allowed to be; the cleaner the mesh the lower it goes.
- chain vertices within s/3 of an unjoined chain: 1 (town-s3), 0 elsewhere.

### Reading
The look (W1b-s0-s4-river.png): quads flow around the routes and the bank, the polar lattice leaves a visible ring structure around the market (centre) and the 80%-unpaired triangles give many 3/5-valent vertices; remaining marked cells are all at junctions (red = inverted, amber, green triangles, lilac 5-gons). The core looks denser than the edge as asked.
Couldn't show: unpaired-heavy meshes may look too irregular for W2a tile fitting; ring structure around the market; quality at the 20 km scale; whether a chain that stops 0.34 s short of a fork matters visually.

## W2a — edge CSP solver (2026-12-15)

Files: `solve.ts` (`node solve.ts <preset> <seed> [out/W2a]`, input `out/W1b` mesh), `runw2a.sh`, `w2a_gates.py` (metrics.py/lattice.py gates + ring check), `render_solve.py`. Output `out/W2a/` (graph/sol/nums JSON, `numbers.jsonl`, `gates.json`, `sheetA.png`); `out/W2a_pre/` = state before the one weight edit (`sheetPre.png`).
Solver: variables = free mesh edges {none, lane, street}; fixed route/market-edge = street, waterfront = bounded non-street, outer = none, inverted cells' free edges = none, edges inside market or between open cells (centroid > 1.3 R0) = none. Table constraints by propagation: street vertex degree != 1 (exempt at outer/waterfront/route ends), no cell with all edges bounded (= no 1-cell block, covers the 4-street rule), min run: no two junctions (street+lane degree >= 3) within 2 edges (fixed pairs exempt). Growth order: pending street ends first, else frontier edges (touching the network) by (BFS level from routes, hash rank); weighted choice, weights: street = lambda * (0.3+0.7 rho) * run-length ramp (30 m to 100-35 rho m) , lane only where the block max depth >= D=2, straight-through weight at street/lane ends, merge bonus. Contradiction ladder as in the card; counters in nums. Depth rule D=2 (cells beyond 1.3 R0 open): by weights, then a lane-path backstop (counted `forcedLanes`). Density: log-bisection on lambda, 6 trials, then up to 6 more at the bracket midpoint with the next PRNG attempt (**deviation**: density is not monotone in lambda; one long street flips it 130 to 290 m/ha), stop within 10% of 206.
Interpretations: "minimum straight run of 3" = junction spacing >= 3 edges (not a geometric straightness test). Draws are hashed per (edge, attempt, retry), not a sequential PRNG.
Tuning log (one round): (1) bug fix, not a weight: a street may only start at a vertex already on a street (lanes first started streets, 149 orphan edges); (2) the extra-attempt trials above; (3) weight edit 1: pending-path merge bonus 5 to 12 (touching a street-adjacent vertex 1.5 to 2.5), open-region factor 0.5 to 0.1. No other edits. Before/after in the tables.

### Kill test, per case (final state; gates from metrics.py, density/angles r200, blk_cv r300)
| case | 1 streets-only m/ha [171,242] | 2 jgs all / streets-only (>=27) | 3 blk_cv [0.99,1.46] (n blocks) | 5 valid | 6 ms (trials) |
|---|---|---|---|---|---|
| town-s0 | 194 ok | 33.4 / 29.0 ok | 0.81 NO (14) | yes | 259 (1) |
| town-s1 | 207 ok | 32.3 / 33.9 ok | 0.74 NO (12) | yes | 769 (3) |
| town-s2 | 209 ok | 32.0 / 32.1 ok | 0.96 NO (18) | yes | 479 (2) |
| town-s3 | 188 ok | 27.8 / 23.4 ok (all) | 0.93 NO (17) | yes | 1576 (9) |
| town-s4 | 211 ok | 30.5 / 31.3 ok | 0.77 NO (23) | yes | 595 (3) |
| river-town-s0 | 182 ok | 27.9 / 23.7 | 1.31 ok (20) | yes* | 4484 (12) |
Item 1: 5/5 in band (188-211), none outside 150-270. Item 2: spread (all streets, the gate's definition) 27.8-33.4, 5/5 >= 27, median 32.0 (hard kill < 20: no). Item 3: **0 of 5 towns in band** (0.74-0.96), median 0.81 (hard kill < 0.80: **not fired, by 0.01**), river 1.31. Item 3 FAILS (not a hard kill). Item 4 (r90/R0) is W2b (needs plots).
Same table before the weight edit (`out/W2a_pre`; that state also had the waterfront-lane bug): density 194/194/209/190/274/215 (s4 274 > 270), spread 34.7/31.5/29.5/27.5/25.4 (s4 < 27), blk_cv 0.84/0.94/0.82/0.87/1.04/1.25 (median 0.87, 1 of 5 in band), s2 one depth violation. The edit fixed density and validity and moved blk_cv down.

### Item 5 validity and item 6 (final state)
| case | components (street+lane) | orphan edges | street dead ends | depth violations | 1-cell blocks | min-run violations | contradictions: window / region / snapshot / left-none / invalid | unresolved cells | forced lanes | lookahead rejections |
|---|---|---|---|---|---|---|---|---|---|---|
| s0 | 1 | 0 | 0 | 0 | 0 | 0 | 5 / 0 / 0 / 0 / 0 | 0 | 52 | 290 |
| s1 | 1 | 0 | 0 | 0 | 0 | 0 | 3 / 0 / 0 / 0 / 0 | 0 | 2 | 267 |
| s2 | 1 | 0 | 0 | 0 | 0 | 0 | 2 / 0 / 0 / 0 / 0 | 0 | 3 | 305 |
| s3 | 1 | 0 | 0 | 0 | 0 | 0 | 6 / 0 / 0 / 0 / 0 | 0 | 2 | 356 |
| s4 | 1 | 0 | 0 | 0 | 0 | 0 | 11 / 0 / 0 / 0 / 0 | 0 | 7 | 606 |
| river | 2 (= the 2 input route pieces) | 0 | 0 | 0 | 0 | 0 | 4 / 0 / 0 / 0 / 0 | 0 | 20 | 414 |
\* river-town: the input has two disjoint route pieces (the second is across the water); the solver does not bridge them, so "one connected network" holds per input component, not overall. Input one-cell blocks (all edges fixed): 0 in all cases; inverted cells pre-collapsed: s0 1, s1 1, s3 2. All contradictions were resolved by rung 1 (4x4 window); rungs 2-4 never fired.
Item 6: total fabric time incl. bisection 0.26-1.6 s (towns), 4.5 s river-town (12 trials; < 5 s, close). Two runs byte-identical (md5 of all six graph JSONs): yes. Shuffled input order: not run.
**What the numbers hide: the 'lookahead rejections' (150-600 per case) are propagation failures caught before commit by trying the next value; if they count as contradictions, items 5 "0 contradictions that leave an invalid state" still holds (none left a state invalid).**

### Ring check (concentric share, 50-250 m annulus round the market centroid, street+lane length within 30 deg of tangential; routes and market-edges excluded)
| | s0 | s1 | s2 | s3 | s4 | river | Alnwick | Ludlow | Salisbury* | York* |
|---|---|---|---|---|---|---|---|---|---|---|
| final | 0.380 | 0.375 | 0.344 | 0.385 | 0.354 | 0.297 | 0.372 | 0.236 | 0.386 | 0.353 |
| before weight edit | 0.343 | 0.381 | 0.385 | 0.331 | 0.265 | 0.274 | | | | |
Refs exclude primary/secondary/tertiary/trunk as the proxy for "routes" (including them: Alnwick 0.359, Ludlow 0.255, Salisbury 0.360, York 0.331). A uniformly random direction gives 0.333. Refs max 0.386: no case above it; against the refs-including-all measure (max 0.360) s0, s1, s3 would be flagged. Report only. (*held out, not tuned on.)

### Reading the picture (`out/W2a/sheetA.png`; `out/W2a_pre/sheetPre.png`)
Honest reading: it does **not** read as Alnwick or Ludlow and I expect a veto at item 7. The graph is meandering worm-like closed loops (zigzag mesh paths, no smoothing yet) wrapping large irregular lumps, with dead-end lanes sprouting radially from them; Alnwick/Ludlow have long straight streets, T-junctions at near-right angles and small tight blocks. Before the weight edit the streets traced a wobbly ring near the open-zone boundary (a concentric artefact, aggravated by the mesh's own ring structure); after it the ring is mostly gone but blocks are bigger (blk_cv down) and lanes fan out radially. The density, angle-spread and validity gates pass while the shape is wrong: the gates are satisfiable by wiggly paths (jgs counts every mesh bend; density does not care about straightness). Not shown: geometry polish (corner-preserving smoothing could straighten some meanders), plots, how the blocks subdivide, the ablation. Ref lane share is 33-53% of path+street length vs 40-45% here (lanes 113-188 edges vs streets 134-243), fine.
Hard kills: none fired (median spread 32 > 20; median blk_cv 0.81 > 0.80, by 0.01). Item 3 fails 0 of 5, so per the decision rules this is not a pass; W2b is not blocked by a hard kill, but Alexey should look at the sheet before dispatching it.

## W2c0 — street-shape gate: measured and pinned (2026-12-15)

`shape_gate.py` (run from this dir, `python3 -I shape_gate.py > out/W2c0/shape_gate.json`). Graph = `metrics.build_graph` of the street class (non-lane in JSON; `main` in OSM, routes included), r300 round the centre. Through-street = greedy pairing of edges at each node by smallest deviation from straight (<= 30 deg; 20/40 as sensitivity), maximal chains, length clipped at r300. Sinuosity: chord ratio over every 100 m window (10 m step, 5 m resample, `shape.py` helpers) on 30-deg chains >= 100 m, pooled; sharp50 = heading change over a 50 m window (25 m halves), pooled p90. Near-right T: deg-3 nodes (r < 290) whose two straightest edges are within 30 deg of straight and the third meets their axis at 70-110 deg, over all deg-3 nodes. Interpretation choices: windows pooled per case; chains of the whole disc, including short stubs.

| measure | Alnwick | Ludlow | Salisbury | York | W2a s0 | s1 | s2 | s3 | s4 | river | G-AP1 s0..s4, river |
|---|---|---|---|---|---|---|---|---|---|---|---|
| through-street median m (30) | 59 | 53 | 31 | 45 | 31 | 28 | 29 | 34 | 41 | 30 | 164 146 172 154 186, 250 |
| through-street p90 m (30) | 317 | 257 | 350 | 247 | 118 | 84 | 75 | 124 | 116 | 105 | 320 240 259 317 314, 465 |
| through median / p90 at 20 deg | 53/237 | 41/203 | 29/331 | 41/168 | 31/79 | 27/73 | 28/72 | 31/120 | 36/86 | 25/85 | (med 134 146 148 120 147, 233) |
| through median / p90 at 40 deg | 71/337 | 62/266 | 45/375 | 49/247 | 33/137 | 33/84 | 32/110 | 37/133 | 40/132 | 34/110 | (med 164 171 172 154 226, 250) |
| sinuosity 100 m, p90 | 1.07 | 1.01 | 1.00 | 1.10 | 1.02 | 1.02 | 1.01 | 1.02 | 1.01 | 1.02 | 1.20 1.02 1.02 1.06 1.08, 1.03 |
| sinuosity 100 m, max | 1.24 | 1.22 | 1.28 | 1.30 | 1.08 | 1.04 | 1.02 | 1.08 | 1.04 | 1.03 | 1.80 1.10 1.46 1.22 1.33, 1.13 |
| sharpest turn in 50 m, p90 deg | 21.5 | 8.8 | 6.2 | 19.3 | 15.1 | 11.7 | 11.1 | 13.0 | 11.3 | 8.7 | 28 10 10 16 14, 15 |
| near-right T share | 0.77 | 0.60 | 0.66 | 0.76 | 0.58 | 0.47 | 0.59 | 0.55 | 0.60 | 0.48 | 1.00 x6 |
| deg-3 junctions / through-streets (30) | 39/46 | 25/41 | 38/55 | 49/67 | 19/76 | 19/93 | 17/83 | 22/87 | 20/80 | 25/92 | 1-6 / 10-16 |

Pinned bands (smallest band holding the 4 refs, widened 10% of ref range each side), and validity (rejects W2a on >= 4 of 5 town seeds):
| measure | band | W2a towns rejected | valid | G-AP1 towns rejected (report only) |
|---|---|---|---|---|
| through-street median | [27.9, 62.3] m | 0/5 | NO | 5/5 (too long) |
| **through-street p90** | **[237, 360] m** | **5/5** (all 75-124, river too) | **YES** | 0/5 |
| sinuosity 100 m p90 | [0.996, 1.104] | 0/5 | NO | 1/5 |
| **sinuosity 100 m max** | **[1.215, 1.313]** | **5/5** (1.02-1.08, all below) | **YES** | 4/5 |
| sharpest turn 50 m p90 | [4.7, 23.0] deg | 0/5 | NO | 1/5 |
| near-right T share | [0.583, 0.786] | 3/5 (s1 0.47, s3 0.55, s0 0.58 rejected; s2, s4 pass) | NO | 5/5 (all 1.00) |

Result: 2 valid measures, including through-street length (the p90, not the median): the gate passes the "at least 2" check. What it shows: the W2a graph is broken into short chains (median 28-41 m, p90 75-124 m vs refs 247-350 m): fewer, longer streets are the real signal. The medians are NOT discriminating (refs 31-59 m vs W2a 28-41 m, because every graph has many short stubs); only the tail separates. The three wiggle measures (sinuosity p90, sharp turn p90) do not separate W2a: it is not more sinuous per 100 m than the refs (its chains are too short to hold 100 m windows: n_win is small, W2a has few chains >= 100 m); sin100_max is "valid" only because W2a is too straight/short-chained (rejects on the low side), so it is a weak twin of the through-length test, and it needs enough chains >= 100 m to mean anything. Near-right T passes only 3/5 (not valid; use as a report-only line). The 20/40 sensitivity check keeps the ordering: at 40 deg W2a p90 84-137 vs ref min 247; at 20 deg W2a max 120 vs ref min 168. Lattice control: G-AP1 passes the through-p90 band (0/5 rejected), fails the T-share (all 1.00, a pure lattice) and the median (too long): the gate does not reject a lattice by length, so pair with the near-right-T upper bound 0.79 (report) or block/ring gates for that. Not shown: only 4 refs (bands are narrow-sample; Salisbury and York were not held out here), the 30 deg pairing at nodes with short mesh-zigzag edges, and no rendering of the chains.

## W2c — field-aligned mesh and line continuation (2026-12-15)

Files: `mesh_field.ts` (the `--field` mode, kept as its own file because `mesh.ts` is one monolithic script; W1b mode untouched; `node mesh_field.ts <preset> <seed> out/W2c`, `runw2c_mesh.sh`), `solve.ts` (env `CONT=1` adds the continuation rules; `RELAX`, `NOL` switch two of them soft, see below), `runw2c.sh`, `w2c_gates.py` (mesh table + item 7), `render_solve.py` (now takes `MESHDIR`). Output `out/W2c/` (mesh/graph/sol/nums JSON, `numbers.jsonl`, `mesh_shape_tables.md`, `shape_gate.json`, `sheetW2c.png`).
Mesh: cross field (4-fold angle fixed within 5 m of routes, market ring, shore, outer circle; Shepard-weighted initial guess then 150 Gauss-Seidel sweeps on a 6 m grid) -> Jobard-Lefer streamlines (s from the size field, now 14 -> 36 m; a seed is accepted at 0.85 s from any parallel line, a trace stops at 0.5 s from one or after leaving the domain/water/market) seeded from the pinned lines outward, inside-out -> planar arrangement of pinned lines + streamlines (1.2 m snap) -> spurs pruned -> faces under s^2/4 merged across a free edge -> straight degree-2 vertices contracted -> faces are the cells. 58-94 streamlines per case (very long ones).

### Mesh table, W1b vs W2c (`out/W2c/mesh_shape_tables.md`; band, inverted, valence over land cells; corners within 15 deg of straight are not counted as corners)
| case | mesh | ms | cells | band% | inv | route dev max m (p95) | valence 2/3/4/5/6 | edge lines n / median / p90 / max m | length in lines >=100 m |
|---|---|---|---|---|---|---|---|---|---|
| s0 | W1b / W2c | 470 / 1373 | 644 / 580 | 98.9 / 97.6 | 1 / 8 | 9.5 / 2.5 (0.47) | 0/236/361/35/33 / 35/132/536/0/0 | 682/48/96/265 / 209/74/425/2205 | 17% / 86% |
| s1 | | 432 / 1235 | 656 / 616 | 100 / 99.0 | 0 / 6 | 4.0 / 2.0 (0.51) | 0/246/373/29/43 / 19/126/563/0/0 | 696/49/93/181 / 198/61/531/1559 | 13% / 88% |
| s2 | | 414 / 1220 | 673 / 569 | 99.7 / 98.2 | 0 / 7 | 4.1 / 2.5 (0.84) | 0/248/377/38/44 / 38/128/551/0/0 | 703/48/92/191 / 200/76/404/1601 | 14% / 89% |
| s3 | | 460 / 1349 | 658 / 604 | 98.8 / 97.7 | 2 / 7 | 9.2 / 6.0 (0.78) | 0/245/367/33/50 / 21/124/558/0/0 | 698/48/96/214 / 193/90/461/2632 | 19% / 87% |
| s4 | | 271 / 1298 | 615 / 576 | 100 / 97.9 | 0 / 7 | 7.5 / 16 (0.74) | 0/217/354/37/43 / 30/124/538/0/0 | 615/50/97/315 / 193/64/429/1977 | 20% / 89% |
| river | | 689 / 3490 | 776 / 746 | 99.9 / 97.5 | 0 / 10 | 6.9 / 2.0 (0.72) | 3/300/443/52/35 / 66/208/691/0/0 | 830/45/92/314 / 327/46/375/1038 | 18% / 81% |
Reading: the field mesh has what W1b lacked: edge lines are long (median 46-90 m, p90 375-531 m, 81-89% of edge length in lines >= 100 m vs 13-20%), no 5/6-valent vertices (only 3 and 4), pinned lines are met to 2-6 m (s4: 16 m, one route piece pruned). It misses the old mesh gate: band 97.5-99.0% (< 98% on 4 of 6), inverted 6-10 (reflex cells at stream ends; target 0), 1.2-5 s to build (< 1 s missed on all). The 4-valent grid also has no irregularity left: it is a rotated lattice in the core (the market's two routes fix the field) turning to concentric rings toward the rim.

### Kill test per case (CONT=1, RELAX=1, NOL=1, see below; gates as W2a)
| case | 1 streets-only m/ha [171,242] | 2 jgs all / streets-only (>=27) | 3 blk_cv [0.99,1.46] (n) | 5 dead ends / orphan / minrun viol / sharp-turn verts / lane-off-lane | 6 total ms (trials) | ring share |
|---|---|---|---|---|---|---|
| s0 | 207 ok | 12.9 / 14.9 NO | 1.03 ok (16) | 0 / 0 / 2 / 21 / 5 | 25078 (12) | 0.379 |
| s1 | 224 ok | 26.4 / 28.1 NO (by 0.6) | 0.54 NO (8) | 4 / 0 / 0 / 23 / 0 | 20876 (8) | 0.304 |
| s2 | 200 ok | 22.8 / 25.8 NO | 0.80 NO (14) | 1 / 0 / 3 / 25 / 1 | 17205 (8) | 0.295 |
| s3 | 201 ok | 15.7 / 17.7 NO | 0.79 NO (12) | 0 / 0 / 0 / 36 / 1 | 11684 (6) | 0.343 |
| s4 | 200 ok | 15.7 / 21.0 NO | 0.62 NO (12) | 0 / 0 / 0 / 12 / 5 | 1432 (2) | 0.312 |
| river | 204 ok | 27.6 / 30.7 ok | 0.91 NO (14) | 6 / 4 / 0 / 27 / 5 | 6394 (3) | 0.325 |
Item 1: 6/6 in band. Item 2: towns 12.9 / 26.4 / 22.8 / 15.7 / 15.7, 0 of 5 >= 27, **median 15.7 < 20: HARD KILL fires** (W2a: median 32). Item 3: 1 of 5 in band, towns 1.03 / 0.54 / 0.80 / 0.79 / 0.62, **median 0.79 < 0.80: HARD KILL fires** (W2a: 0.81). Item 5: not clean: dead ends 5, orphan edges 4 (river), min-run violations 5, plus the soft rules' violations in the last two columns. Item 6: 1.4-25 s with bisection (W2a 0.3-4.5 s), 4 of 6 over 5 s; contradictions at rung 4 (forced none) 30-4683 per case (W2a: none past rung 1).
**Item 7 (gated: through p90 [237,360], sinuosity max [1.215,1.313]) FAILS**: through p90 201 / 324 / 224 / 260 / 273 / 222 (3 of 6 inside), sinuosity-100 m max 1.01-1.03 on all six (band needs >= 1.215: all too straight, 0 of 6 inside). Report-only: through median 57-121 m (band 28-62), sin p90 1.00-1.01, sharpest 50 m turn p90 4.2-6.8 deg, near-right T share 0.81-0.96 (band upper 0.79: lattice-like, as G-AP1's 1.00).

### The continuation rules, as built, and what did not work
- Built in `solve.ts` (CONT=1): a vertex with two used edges (street or lane, waterfront excluded, both-fixed pairs exempt) needs turn <= 30 deg else a third edge is forced when only one candidate is left; a junction with no street edge is refused (lane off lane); street-end extension weights: straight x3 / sharp x0.3 / branch off a through street x0.7, pending-end sharp x0.1; lane-on-lane branching weight x0.05; dead street end now retreats one edge.
- **Hard versions fail.** With both rules hard the solver thrashes at every lambda tried (town s0, lambda 1: 0 solved streets; lambda 5: 7549 rung-4 events, 20000-step guard hit). With CONT off the same mesh solves in 0.2 s at lambda 5 with density 229 and no contradictions. Final runs use `RELAX=1` (a sharp two-edge vertex with no third candidate is allowed, then counted) and `NOL=1` (lane-off-lane is a weight, not a rule), both reported as violations in the table. So "a line may turn only at a junction" and "a lane may not branch off a lane" are NOT enforced; they are tendencies: 12-36 sharp-turn vertices and 0-5 lane-off-lane per case remain.
### Verdict (`out/W2c/sheetW2c.png`, six cases + Alnwick + Ludlow, same scale)
Not Alnwick, not F3c, not foam: it reads as **an estate**. The solver spends its street budget on long ring-and-spoke streets near the open-zone boundary (hugging the field's concentric lines) and on a few straight stripes through the middle; the core, where the mesh is finest, is mostly empty grid with blocks 100-250 m across, and lanes are rare stubs. Streets are long and nearly dead straight (hence sinuosity max 1.01-1.03 and near-right T 0.9+), but the blocks are far too big and the town is not dense in its centre; Alnwick/Ludlow are small tight blocks everywhere. The field itself looks like a rotated lattice with polar rings (grid-like) once the cross field is dominated by two routes and the circle.
Stop per the card: hard kills (items 2 and 3), item 7 failing. W2b not to be dispatched. What this suggests for a strategy review: the mesh now has the edge lines (that part worked: 81-89% of edge length in lines >= 100 m); the failure is the selection layer (street budget goes to the rim because the weights, density target and ring-shaped field reward it) and the irregularity (a 4-valent lattice has no 3-valent junction variety, so jgs and block CV fall). Worth testing next: street weight driven by land value (core first) rather than lambda alone, mesh irregularity as W1b's unpaired triangles on top of the field edge lines, and soft-rule penalties inside the lookahead rather than propagation.
Not shown: plots (item 4), the ablation, any seed beyond the six, the 20 km scale; the 1.2-5 s field-mesh build was not optimised; shuffled-input determinism not run.
