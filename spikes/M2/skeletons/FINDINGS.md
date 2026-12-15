# K1a findings: skeleton format, fitter, linear market street

Question: does the format + fitter work: one hand-drafted plan type, four era stages, fitted to 3 sites, valid StreetInputs?
Answer: yes. Sheet: `out/K1/linear-market.png` (rows = town / walled-town / river-town s0, columns = skeleton + 1250/1600/1850/1930, 600 m windows; red = edge new since previous column).

Format: `types/linear-market.json` (edges with cls, since, until, widenedAt; anchors; optional groups; vertices `[x,y]` or `[x,y,"anchor"]`).
Fitter (`fit.ts`): spine = the two leaf routes of the product street graph with the widest bearing separation, extended straight to 450 m,
Chaikin + moving-average smoothed; skeleton (x,y) maps to spine arclength x and normal offset y (a smooth curvilinear warp, no separate similarity step);
orientation (flip x/y) chosen to minimise church/castle residual; church and castle anchors then pull nearby vertices (Gaussian) or pinned vertices fully;
free vertices are bent away from water (10 m) and landmark footprints (5 m); edges are cut where they touch water; crossings drop the later/lower-class edge;
pieces not connected to the market are dropped. Optional groups switch off by hash (p 0.25; castle group needs a castle).

Numbers (all from out/K1/linear-market/report.json)
- Hard validity on all 12 StreetInputs: planar issues 0, nothing on water 0, era nesting violations 0, two runs identical md5 (896ca52b... over all inputs).
- Edges / length m per era 1250, 1600, 1850, 1930: town 17/1087, 30/2208, 37/2857, 38/3411; walled-town 18/1401, 29/2459, 36/3242, 35/3180 (courtS `until` 1930);
  river-town 15/943, 28/1980, 33/2453, 34/2783.
- Fit residual (m, mapped skeleton anchor vs site feature before the pull): church 20 / 159 / 32; castle (walled only) 244; market 0 by construction.
  Real route support at gate:W / gate:E: town 140/450, walled 172/450, river 333/450; the rest is straight extrapolation (310, 278, 117 m).
- Drops: town 1 (backNE.b vs infillN); walled 2 (backNW.a crosses main, churchSt crosses market); river-town: east gate end (mE.c-d), subE1/2, part of infillS are
  cut off by the river (the main road ends at the bank; no bridge, that is K1b's bridge-town).
- Optional groups fired: town/river all but castle; walled all but infill-N/S.

What the sheet shows: the market spindle and a believable main street with back lanes, market-corner streets and the church close read as a plan;
stages add streets where frontage exists. Weak: walled-town church is 159 m from where the skeleton wants it, so the close is stretched and churchSt was dropped
(the close floats in 1250); infill loops are blobby and read as arbitrary ring roads (1930); lane spacing is regular (ladder-like parallel back lanes);
the main street runs out to gates with no side lanes beyond 1600 except the suburb pair; the river-town spine ends at the bank.

Not shown: burgage fill (plots/buildings), real gates and walls, the site's own townhall/hospital landmarks (only church, castle, water are emitted),
choice of orientation by anything but church/castle, bridge handling. Era filtering is done in fit.ts (34e fields emitted anyway).

Recommendation: promote the format and fitter; the spine-warp idea is the load-bearing part. Before K1b fix: church placement (use a church-side lane
without hard pins when the residual is > 100 m), irregular lane offsets, infill shape. Files worth promoting if chosen: `skeleton.ts`, `fit.ts`, `types/linear-market.json`.
Probes in scratch/ (gitignored) not committed.

# K1b findings: Y-fork with funnel market, bridge town (+ church-pin fix, K0 density)

Sheets: `out/K1/y-fork.png` (5 sites), `out/K1/bridge-town.png` (600 m) and `out/K1/bridge-town-w1000.png` (1000 m, so the bridge is in view). Measures: `out/K1/measures-k1b.md`.
Types: `types/y-fork.json` (420 edges), `types/bridge-town.json` (258 edges); both written by `draft_k1b.py`: hand-placed primitives (routes, market, church close, quay, bridge, spurs)
plus rows of back lanes / ginnels generated along each route with a seeded RNG (irregular offsets 27-43 m, wavy, jittered stations; era by distance + row rank, so the outer rows
are the late extensions along the routes; 1850/1930 spurs with cul-de-sacs). Bridge types also set `fit.bridge` and a `bridge:true` edge. Fitter changes: `fit.ts [type] [5]` (5 = also town s1, s2),
`bridge` edges exempt from the water cut; piecewise x-warp so the skeleton bridge span lands on the spine's real water crossing (+-40 m margin), main edges subdivided to 12 m for that;
planarity-drop id parsing bug fixed (piece ids with `~`).

K1a fix (church pin): pin weight 0.5 instead of 1 when the anchor residual > 100 m. Linear-market: 4 of 12 StreetInputs change (all walled-town s0); the close is still dropped there
(now `close` crosses `mW.e`, `churchSt` ok), so the fix only partly helps; re-rendered `out/K1/linear-market.png`. linear-market.json untouched.

Numbers (edges / metres, all hard checks: planar 0, on water 0 (bridge span exempt), era nesting 0, two runs byte-identical: y-fork md5 9f243d22.., bridge-town 82eb848f..)
- y-fork 1250/1600/1850/1930: town-s0 35/1628, 120/4422, 277/9786, 392/13589; walled-s0 36/1502, 127/4573, 276/9911, 387/13777; river-s0 31/1343, 119/4122, 239/7944, 329/10852;
  town-s1 35/1453, 118/4204, 271/9441, 389/13408; town-s2 35/1467, 120/4317, 274/9462, 392/13319. Church residual 131-211 m (church lands near the market corner, not in the crotch), castle 230 m.
- bridge-town: applicable only on river-town-s0 (the other four sites' route graphs never cross water within 440 m): 27/1604, 82/3716, 138/5601, 185/7127. Warp: bridge at spine s = 236..396 m (river ~120 m wide at an
  oblique angle), church residual 33 m.
- K0 measures (600 m window; real: len 222-511 m/ha p50 320, foot 0.40, junc 14.6/km, faces 51, face p50 1078 m2):
  y-fork 1600: len 115-125, foot 0.24-0.29, junc 7.9-10.0, faces 13-25, p50 770-1260; y-fork 1850: len 246-263, foot 0.31-0.33, junc 11.2-12.3, faces 57-73, p50 970-1120.
  bridge-town 1600: len 98, foot 0.16, junc 7.6, faces 15; 1850: len 149, foot 0.24, junc 8.9, faces 29, p50 1031 (the bridge window is half empty: river + sparse far bank).
- Optional groups fired (y-fork): town-s0 crotch+kerb+spurs; walled-s0 castle+kerb; river-s0 crotch+kerb+spurs; s1/s2 kerb+spurs (castle needs a castle; others by hash).
  bridge-town river-s0: far-bank, quay-rows, late-spur on, castle off (no castle on site).

What the sheets show: y-fork reads as a funnel market with two diverging routes and fanned back-lane blocks; the 1850 stage is the first within the real density envelope (len, faces, block p50), 1600 is about 40% too sparse
because the row maturity thresholds put most rows at 1850 (a tuning knob in draft_k1b.py). Foot share (0.31) and junction rate (11-12/km) are still low: connectors are 55% probable, lanes dominate.
The Y geometry is lost in the fit: the spine is the two real routes with widest separation, so on every site the funnel sits at a bend of one road and the "crotch" church close is mapped by the same warp, ending up at the market (residual > 130 m).
Rows still look like ladders/fans (parallel rows at near-regular spacing); gaps in the fan where rows conflict with the spurs. Bridge town: bridge, bridge street, near-bank market and quay are in place on river-town s0
but the far bank is mostly dropped (farE cut by the winding river after the crossing, 92-127 drops per site) and the near-bank quay rows are not visible in the 600 m window.

Not shown: bridge town on any site without a crossing in the route graph (needs a site generator that places the market at a ford); real bridge classes in StreetInput (bridge:true is my own flag); plots; wall and gate.
Recommendation: promote the format, rows generator idea and fitter; before the next type the fitter needs (1) a per-type spine choice (Y: stem plus the two branches, not two leaves) and (2) a site-aware re-routing for far-bank pieces.
Density must be set by row/connector parameters of the type (foot share and junctions are the shortfall), not by the fitter. Files: `skeleton.ts`, `fit.ts`, `draft_k1b.py`, `k1b_measure.py`, `types/y-fork.json`, `types/bridge-town.json`.
