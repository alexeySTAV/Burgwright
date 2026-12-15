# B1 findings: rule-based frontage, plots and buildings

Question: can our own rules (demand-ranked frontage, burgage strips, main + rear range, wide plots, backland) pass the blind lineup on fixed real streets?
Sheet: out/B1/lineup.png (seed 7); unblinded out/B1/pairs.png; key and per-panel measures in key.json only.

## Rules (b1.ts, ~190 lines, no dependency on spikes/M2/buildings or product code)
- Demand: graph distance from the market over shared street vertices (fallback 1.3 x euclid when cut off); rank 1-4 at breaks 351/542/721 m (mean of Alnwick and Ludlow).
- Frontage: per street side, alternating fronted/unfronted runs (mean fronted run 80 m); fronted probability = exemplar per-side frontage share of (OSM class, rank) x 1.2.
  Unfronted edges simply get nothing. Footways/paths use their own (low) shares, so most remain back or side walls.
- Plots: strips walked along the kerb; width lognormal median 7.6 m (4.6-14); wide plots at 20% (x0.7 outside the core, x2-4 width), institutional 2.2% (22-48 m wide, deeper).
  Depth 12 m core / 9.5 m outer, backed off until free; reserved land, landmarks, streets and earlier footprints are an occupancy raster (0.5 m). Plots slide along the kerb until they fit (wraps corners).
  Core: setback ~0.25 m, mostly continuous; outer: 50% set back 1.5-6.5 m, 55% detached with 2-11 m gaps. No block geometry or back-lane: depth is cut by whatever is behind.
- Buildings: one footprint per plot; rear range (L or T union polygon) at 2.2 x the exemplar rear-range share; backland detached buildings (>= 5.5 x 6 m, area >= p10) behind core plots at 0.85/0.7/0.4/0.12 by rank.
- Fitted only to Alnwick + Ludlow targets (K_FRONT, AMALG, HUGE, BACKLAND, depth medians): tuned by hand over 3 iterations against built cover, footprint quantiles and no-frontage share.

## Numbers (gen panels, report-only; targets in out/B0/targets.json)
- Built cover of block land 0.19-0.28 (target 0.25-0.30); no-frontage share of edge length 0.45-0.68 (exemplars ~0.5-0.6).
- Footprint p10/p50/p90/p99 about 45 / 85-90 / 170-205 / 760-1030 m2 (rank-1 target 41/93/309/1472): the p90 and tail are short, there are no 60-100 m fused terraces.
- Time per panel: 0.1-0.2 s generation (whole sheet 0.9 s), lineup 2 s. Two runs identical md5 (lineup.png ace01a7a, key.json 5495b1b2, pairs.png 52244b14).
- Hard validity: 0 generated houses on reserved land or landmarks of 2193 in crop (lineup.py raster check).

## What the gallery shows / what the prototype cannot show
- Strips along streets, L/T footprints, corner wrapping, a mix of terraces and detached outer houses. Weak spots visible: backland and detached outer houses are uniformly small and rectangular and
  aligned to the frontage; no non-orthogonal or curved-street-following frontage; row ends and gaps look regular; the rear of blocks is emptier than OSM; large merged courtyard/terrace masses (as in the dense core panels) are absent.
- No plot cadastre, so plot-level validity (area, access) is untested. Whether it passes the lineup is for Alexey; the numbers do not decide it.

## Recommendation
If chosen, the part worth promoting is the pipeline shape (demand rank -> run state -> strip with slide-to-fit against an occupancy raster -> rear union) and the constants table; the raster collision test would
need replacing with block/plot geometry for the product. Next fit step if it nearly passes: fused terraces on rank-1 main streets, courtyards, and cover to 0.27.
Files: b1.ts, b1_measure.py (reuse lineup.py, osm_to_graph.py from B0).
