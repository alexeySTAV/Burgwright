# Frontage-first spike: retrospective (F1 to F3c)

Date: 2026-12-15. Internal review, no web. Input to the M2 strategy review. Advisory only.
Read: generation-approach.md (§3, §4, §5.1, §6), SPIKE.md, REPORT.md, renders F2/F3/F3b/F3c s0 and F3c s2, f3c.ts at 473-482, 622-630, 683-730, 766-775.

## Verdict

Structural, not local. The frontage-first idea (plot series first, back lanes follow) held, and F2 shows it works at market scale. What failed is the growth loop wrapped around it. It is one greedy loop with one global score (distance to the market), no plan units with a time or date, and a street network that has no hierarchy. Each fix card added a new street-making rule to a loop that has no way to decide what kind of street to make. So each card traded one artefact for the next.

## 1. Mechanism per failure

**F3 ladder and fingers.**
- Score is `exp(-dM/(SCALE*R0)) - 0.8*slope - water` plus a promotion bonus of 0.12 minus 0.03 per generation (f3c.ts:622-627; the F3 version had no tier penalty).
- Every back lane is a candidate "backstreet" face, and each promotion lays a series one shallow depth beyond. The bonus makes promotion beat outward ribbon chunks that are far from the market. Result: a street every plot depth (REPORT F3 "interior regular ladders").
- Fingers: the only outward candidates are ribbon chunks along the 1-2 routes (REPORT F3b, "only 1-2 routes"). Distance-to-market decay then grows along the routes. Nothing else produces frontage, so the shape is arms with empty land between them (F3 render: five separate blocks).

**F3b ladder one block deeper.**
- The fix was a tier penalty `TIERB=10` and a radius gate `RC` (f3c.ts:627-629, 774). Promotion was changed to a mirror street 76 m away with a series back to back.
- This only changed the unit of the ladder from "lane" to "two-row block". The generator still has exactly two street-making actions, promotion and ribbon. The radius gate then grew RC to 1.5-2.2 R0 because no candidate could fill the gaps (r90 1.5-2.0 x R0; street density 54-93 m/ha).
- Traded: shallow ladder for deep ladder plus the same fingers plus low density.

**F3c regular lattice, long parallel side streets running past the last plot.**
- The new side-street unit (f3c.ts:473-482, `marchSide`) is launched from each cross lane at a lane end, so it inherits the lane's normal. It marches up to 250 m along that normal (`SIDE_MAX`) into free land. Spacing is a fixed 40 m (`SIDE_SP`).
- Lane ends are placed by the back-line geometry, so side streets are parallel by construction. They are straight by construction (marched along one normal). They are regular because spacing is a constant.
- Reason for "runs into open country past the last plot": the street is built before its series, and the series are then truncated by the lot budget (lines 766, 782 `budget`). Streets are only trimmed afterwards ("unused tails are trimmed", REPORT F3c). A street whose plots are not placed because the target is reached stays as a road to nowhere.
- Gap filling (f3c.ts:683-730) launches a side street at the best street point toward the widest hole. It is a second street-maker with the same straight-march geometry, so the holes become filled by more parallel streets.
- Shallow blocks, little backland: each side street gets plots on both sides at rank 2/3 depth, with 40 m spacing. A block between two side streets is about one plot row deep per side. Backland (gardens) only occurs where a lane fails.
- Traded: the compactness number (r90/R0 0.98-1.26, in the 1.09-1.32 reference range) was bought with a lattice. The metric rewards filling the disc, not how it is filled. F3c s2 shows the cost: a rectangular grid inside a narrow shape.

Common root: the score contains no term for **what the street is for** (market-street ribbon, cross lane, access to backland, precinct) and no term for **irregularity or form**. All numbers asked of cards (r90, street m/ha, gap width, parallelism, hooks) are met by a regular grid.

## 2. Assumptions of generation-approach.md §4

Held:
- Plot series first, back line follows, plots square to frontage: F2 shows it (F2 s0 render, 128 plots, 96-100% parallel, zero plots without frontage). This is the part of the spike that reads as medieval.
- Market as widening with rows facing it: market faced 97-100% (REPORT F2). Funnel area must be shrunk to the reference range (done in F3, 0.5 m2/inh).
- Corners by construction (clipped corner plots, 0-3 per seed), lot count exact with no calibration rerun, no footprint raster (D4 fixed), spatial index fixes speed.
- The §4.1 data model (frontage, series, unit) is usable.

Did not hold:
- §4.2 step 4: "score candidate units by land value, distance... deterministic" assumed a rich candidate set (ribbon, parallel street, cross lane, precinct, quay row). Only ribbons and promotion actually exist; cross lane is "a by-product of lane ends" (REPORT F3). Distance-to-market as the only real term gives fingers along routes.
- §4.1 "plan unit ... owns its series and streets, records its date (phase)". The spike has `PlanUnit` in F2 types but the loop works on faces, not units. No unit has a date, template or intent, so no mosaic (D7 unsolved). The result is one homogeneous gradient again.
- §4.2 step 4 "compactness pressure so growth fills between ribbons": spec'd without saying how. It was patched as an RC radius gate and a gap raster. Both are global post-hoc corrections, the same species as the strip-floor correctors criticised in D2.
- §4.3 "towns of 4 000: 3-8 further units" implied several nuclei or routes. Seeds have 1-2 routes (REPORT F3b). Gap-fill needs streets, but there is nothing to hang them on.
- §5.1 numeric success list rewarded the wrong thing again (D6 repeated): r90, street density, gap width, parallelism can all be passed by a grid. It had no regularity, length-of-straight, junction-angle or backland-fraction measures.
- Ribbon-only extension leaves the problem that real towns (Alnwick, Ludlow, Salisbury) have a primary market street, a few parallel back streets from earlier burgage plots, and a street hierarchy that arises from route geometry (approach routes, gates, fords), not from the plot depth.

## 3. Local or structural

Local pieces (tunable): spacing constants, SIDE_MAX, jitter on side-street normals, curvature, trimming tails before series are laid, a backland-fraction target. These make F3c look less regular but do not remove the cause.

Structural (will recur whatever the constants):
1. **Greedy loop with one global objective** (f3c.ts:766-775, "pick the best-scoring face"). There is no way to express "this region is one plan unit, built at one time, with one orientation". Greedy argmax over distance gives growth that is locally optimal and globally featureless; every added street-maker adds more lattice.
2. **No time/plan-unit history.** Units have no date, so there is no "earlier unit's back line sets the orientation of the later one", no fringe belt, no polyfocal growth. Orientation always comes from the parent street normal (marchSide), hence parallel everywhere.
3. **Geometry before hierarchy.** Streets are placed by marching along normals and then given plots; plots are then trimmed to the lot budget. The street class (route, side street, lane) is decided by how the street came into being, not by the network need (what it connects and how much traffic). Real towns: a few through streets chosen first (route, gates, market), then lanes that follow plot ends. The spike has the lanes but not the through streets: with 1-2 routes the only through streets are the routes themselves.
4. **Stop by lot target mid-unit** leaves infrastructure without plots (roads to nowhere). A unit should be atomic (street plus series) and accepted or refused as a whole.

My read: this is mostly (1)+(3). Medium confidence on (2); the spike did not test it.

## 4. Candidate directions

**A. Plan-unit growth with a street hierarchy (recommended to evaluate).**
Keep F2 market unit, series model, quay row, lot funnel, spatial index, precinct. Replace the face-argmax loop with: (i) a first hierarchy step that adds a few through streets (ring or parallel to the main street, links between the 2 routes, a back street), chosen from the land and route geometry before any plots; (ii) units that are atomic (street plus series plus lane), each with its own orientation (a parent's back line, a route's normal, or a bend-following ribbon), a date, and a template. Accept a unit only if it fills a gap or connects two streets. Score by form, not only distance. Cost: new orchestration, medium (about 4-6 cards). Risk: still must show irregularity; needs a spike gate on irregularity metrics.

**B. Voronoi/cell-first skeleton for the macro layout, frontage-first inside.**
Keep the series, market, quay row, funnel. Lay out the street skeleton by a looser method (e.g. a relaxed organic graph from routes, gates, market, and a few random nuclei joined by shortest paths with land-value cost, bending around terrain), then fill each face by series from its edges, with unreached cores typed backland. Streets are not marched normals, so no lattice. Cost: skeleton generator is new but small; series code reusable almost as is. Risk: it moves back toward block-first (blocks arise from the skeleton, series must fit them), the D1 problem returns for irregular faces. Mitigate by series-first inside each face with backland allowed.

**C. Fall back to land-first minimal path with F2 as the market (review row 11) plus F2 market-series code for rank 1-2 only.**
Keep the existing macro skeleton and block splitter. Use the spike's market funnel and front rows for the core, drop the ring-plot rules, make built depth grow with V. Cost: lowest, quality ceiling lowest (triangles and remainders remain). Choose only if A and B are refused.

Suggested evaluation order: a one-card spike of A's hierarchy step only (through streets plus 2-3 atomic units on s0, s2), judged on the render against Alnwick or Ludlow and on irregularity metrics: share of street length within 10 degrees of the dominant bearing, junction angle spread, backland fraction, and parallel-run length.

## Open uncertainties
- Why did the real-town reference r90/R0 range only measure 4 towns, with Ludlow excluded as under-mapped; the 1.45 limit may be too loose.
- I did not test how much of the lattice comes from marchSide's fixed normal versus from fixed spacing. Both are likely.
- The F3c images were viewed at 640 px; fine details (corner plots, strip gaps) not assessed.

## Sources (repository, read 2026-12-15)
- docs/research/generation-approach.md §3, §4, §5.1, §6
- spikes/M2/frontage-first/SPIKE.md; REPORT.md (F1 to F3c)
- spikes/M2/frontage-first/f3c.ts lines 470-482, 618-630, 683-730, 764-775
- Renders out/F2/town-s0.png, out/F3/town-s0.png, out/F3b/town-s0.png, out/F3c/town-s0.png, out/F3c/town-s2.png
