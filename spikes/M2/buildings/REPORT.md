# Spike M2/buildings — report, iteration 2 (continuous frontage)
Rerun: ./all.sh (metrics + it1->it2 via sum.ts), ./render-all.sh (PNGs). Node 22. Hashes identical over two runs: town s1 ad7cddc6…0e21, city s0 1de6dfb5…0066.
Zoom centres from centres.ts. Iteration 1 metrics: out/iter1-*.metrics.json.
(Written by the step agent; saved by the orchestrator because the agent's Write was refused.)

## Metrics it1 -> it2 (town s1 / city s0)
buildings 1281->1317 / 11444->11403; plots 826 / 7649
short<3 m not shed 0/0; aspect>5 not named 0/0 (max 4.5 / 4.87); orphan m² 0/0; plots <3.3 m 0/0
unbuilt plots 8 / 295 (it1: 296+19 city); retyped shallower 21 / 731
built frontage share rank 1-2: 97.3% / 98.3% (target >=85)
cover rank 1-2: 35.3% / 39.5% (target 35-50)
cover by rank 1/2/3/4 it1: town 34.9/27.4/26.5/15.6, city 34.1/30.7/26.9/22.6
cover by rank 1/2/3/4 it2: town 44.8/33.9/32.2/18.6, city 41.4/38.7/31.2/24.5
frontage share by rank: town 96.8/97.4/96.9/97.5; city 98.3/98.2/95.2/85.4
type mix (town/city): cottage 250/2659, row house 273/1989, shop house 144/1422, workshop 113/978, smithy 23/127, inn 8/78, merchant 6/58, hall 1/41; wings 318/2718, sheds 169/1222

## Changes
- Street range = band between frontage polyline and its mitred inward offset; follows curves, spans the whole plot frontage; side walls shared.
- Corner plots clipped by the bisector at the block corner (mitre joint).
- Passage: pend (no gap) for rank 1-2; gap passage only rank 3-4 (50% of eligible) or 6% of wide rank 1-2 plots.
- Rear wing attached along a side boundary away from a corner end; length solved from the per-rank cover target, capped 20 m total depth / 0.66 plot depth. Shed abuts wing end on same boundary; tail open.
- Shallow plots (D<7.5) take cottage/row house; range needs D>=4.6; clipped slivers <3.05 m dropped.
- Render: same world rectangle and scale in both panes.

## Decisions
- Cover solved per plot from a rank target (r1-2 40-52%, r3 33-42%, r4 17-28%); a placement rule, not deeper ranges.
- Pends in the core rather than gap passages (tagged), so the frontage target is honest.
- Plot ownership, series and rank unchanged from iteration 1.

## Could not handle (pictures in out/)
- Deep city blocks stay open mid-block (city-s0-zoom-core.png, west block under the top street).
- Star-shaped Voronoi cells make wings fail (town-s1-zoom-core.png, top right); town rank 2 alone 33.9%.
- City rank 4: 13.8% of frontage unbuilt (city-s0.png, northern and southern approach roads).
- Castle/green blocks skipped (7 blocks, 18 509 m²; hole north in city-s0.png).
- Wharf-fronted water edges not tested (city-s0-zoom-water.png shows only the suburb strip by the bridge).
- 1 m raster in the city makes the fit test noisy (10% tolerance).

# Iteration 3 (strip plots)
Rerun: ./all.sh (metrics, it2 -> it3 via sum.ts; it2 metrics kept in out/iter2-*.metrics.json), ./render-all.sh (PNGs). Hashes identical over two runs: town s1 6b3ca54e…8499, city s0 b4ca0076…64c6. Runtime 1.9 s / 16 s.

## What changed (spike.ts, partition only; street rank, series modules, types and the it2 building code kept)
- Plot = convex strip from its frontage piece, side lines along the street normal at each boundary (local normal, relaxed until neighbours differ <= 8 deg), depth to 60 m (shortened where converging sides narrow it below 60% of the frontage). Exact polygons: strip clipped to the block (minus sites, holes) with the repo's polygon-clipping gateway (packages/layers geom2/boolean.ts; no raster).
- Overlap of strips of different series: each point goes to the plot whose street line is nearer (mid-line between opposite series, bisector at block corners). No depth ray, no halfplane clip of the whole strip.
- Corner plot: a pair of shallow (mean depth < 6.5 m) touching plots of different series, or a shallow plot and its touching neighbour, merge into one plot with both frontages (owner = higher rank / longer front). Its second frontage gets a side-street house (kind S2) in the part not covered by the main range.
- Remainder (R minus all plots: corner gaps, beyond 60 m, irregular middle) goes whole to the plot with the longest shared boundary (garden extension); never its own parcel.
- Buildings are the band polygons clipped exactly to the plot polygon (no raster tolerance). A band is accepted if >= 82% of its nominal area survives the clip (60% as a last resort for shallow plots). Wing rule: tries both sides, wd >= 3.3.
- Built frontage is now measured geometrically (share of frontage line within 0.8 m of a building of that plot), so it2's 97-98% (counted from emitted widths, slivers included) is not comparable.

## Metrics it2 -> it3 (town s1 / city s0)
buildings 1316->1450 / 11400->12676; plots 826->924 / 7649->8541
short<3 m not shed 0/0 -> 0/0 (min short 1.75->2.88 / 2.07->2.85); aspect>5 not named 0/0 -> 0/0 (max 4.5 / 4.82); plots < 3.3 m 0/0
orphan area m2: 0 -> 42 / 446 (0.025% / 0.03% of plot area); overlap m2: - -> 16 / 122. Both are 0.1 m quantisation of the boolean gateway (per block |error| <= 5 m2 on ~5000); no block has an unowned piece.
cover by rank 1/2/3/4: 44.8/33.9/32.2/18.6 -> 57.3/33.8/36.8/21.9 (town); 41.4/38.7/31.2/24.5 -> 47.7/41.3/34.4/25.9 (city); rank 1-2 combined 35.3->36.7 / 39.5->43.2
built frontage rank 1/2/3: 93.1/93.5/96.9 / 92.4/94.3/94.7 (rank 4: 93.5 / 85.5); it2 values not comparable (see above)
wing share of eligible plots (type has a wing, frontage >= 5.5 m, depth for >= 3.4 m of wing under the 0.66 D cap): 97.8% (357/365) / 98.9% (city 2951/2985); fails all "fit". it2 ~60%. Eligible plots are 365 of 924 / 2985 of 8541: the rest are shallow, retyped to cottage or too narrow.
remainder-garden share of plot area: 6.1% (10 268 m2) / 6.9% (95 488 m2)
largest plot fan angle (between its two side lines): 9.2 deg / 11.2 deg (amalgamated plots; limit 15)
plot depth P10/P50/P90: 7.9/17.8/47.7 m (town), 5.6/16.1/37.8 m (city); corner plots with two frontages 110 / 975
unbuilt plots: shallow 15 / 402, no-fit 2 / 19 (city: 4.7% of plots, mostly corner remnants and plots beside sites)
type mix town: cottage 324, row house 328, shop house 152, workshop 114, smithy 24, inn 8, merchant 6, hall 1; city: cottage 3288, row house 2505, shop house 1488, workshop 1015, smithy 131, inn 77, merchant 59, hall 44

## Done criteria
Met: both render; short<3 m and aspect>5: 0; plots < 3.3 m: 0; deterministic; strips near-parallel (town-s1-zoom-core.png lower block, city-s0-zoom-core.png west of the road, city-s0-zoom-water.png: parallel rows, mid-line meeting, continuous fronts); wing share >= 85%; rank 1-3 frontage >= 90%; core cover 36.7% / 43.2%.
Missed or qualified: orphan/overlap are 0 only to the 0.1 m grid (see above); rank-2 cover alone is 33.8% in the town (rank 1-2 combined passes).

## What still fails
- Small, irregular or triangular blocks still give wedge plots meeting at a point (town-s1-zoom-core.png upper right and east edge; city-s0-zoom-core.png centre right). The 8 deg relaxation does not help where the block is a V or the street bends tightly.
- A remainder piece is given whole to one plot, so a few plots own a very deep tail (P90 depth 38-48 m) beside plots of 10-15 m.
- 402 city plots (4.7%) stay unbuilt: corner remnants under 4 m deep; rank 4 frontage in the city is 85.5%.
- 81 city plots are wider than 10 m without being merchant/inn (it2: 45): relaxed series where the block edge cannot be split into 6-10 m.
- Water edges: only the suburb strip by the bridge is shown (city-s0-zoom-water.png); wharf frontage is untested.
