# S0 findings: harness, cadastre and routes

Run: `julia --project=. run_s0.jl` (then `rsvg-convert -w 800 x.svg -o x.png` per site). 11 sites in ~12 s
wall including compile (limit 2 min). First-time install of JSON3: 36 s, once. Two runs, identical md5 on all
SVG/TSV/PNG. Box 1600 m x 1600 m for every site, one scale (0.6 px/m), renders in out/S0/<site>.png.

Per site (out/S0/report.tsv): parcels / peasant parcels / mean field area m2 / B strips / route m / market cands
| CeskyKrumlov 233/204/8557/48/4796/3 | KutnaHora 306/291/7431/40/4628/2 | Prachatice 280/267/8161/41/4449/3
| Tabor 216/178/8100/42/5751/3 | Ludlow 370/347/5684/-/4505/2 | Salisbury 360/343/6205/-/5528/6
| Shrewsbury 337/285/5292/-/5113/4 | Stamford 368/347/6129/-/6183/5 | SteinamRhein 268/239/6234/-/2695/1
| Totnes 319/297/6193/-/7090/6 | York 340/306/6250/-/7050/5
Gap and overlap: 0.0 m2 on all 11 (raster check, 2 m cells, centre points) and area sum minus box area |<0.001| m2.
Exact by construction: parcels come from convex splits that share intersection points, so no clipping errors.

What it does: A+C = 3 great fields (random grain), furlong blocks (5-12 ha), blocks owned as lord (first ~10% of
dry area nearest a sim-chosen manor), church (~4%), commons (>=15% wet), the rest cut into 18-36 m holding strips
with holder ids. B (Czech 4) = 95 m strips both sides of the longest main entry-to-entry axis, 300 m deep, A
outside. Water = rasterised mask (4 m); parcels >=60% wet become water, 15-60% commons. Routes: Dijkstra over the
conforming parcel-edge graph (T-junctions inserted), water edges blocked except within 25 m of a crossing, virtual
bridge edges from crossing bearings, MST over entries + crossing ends plus ring links. Market candidates = route
nodes of degree >= 3 ranked by degree + path load (6 max, 80 m apart), none chosen. Parcel ids = rank of a
path-hash key, so stable. PRNG: SplitMix64 mixer keyed (seed, stage, id, year, k).

Gallery shows: patchwork of grain by great field, lord/church blocks clustered near the manor, commons along
rivers, routes as black lines following field boundaries, red bridge edges. 

Limits (not shown or weak):
- Manor uses entries' centroid plus water proximity: central result is partly built in (as SPIKE.md warns).
  Offsets from origin not computed here.
- Some entries do not join the route tree (visible on Ludlow: triangles with no line): snapped to a vertex on a
  water-cut component or not within ring-link tolerance. Not fixed.
- Routes zigzag along block boundaries (long edges, 90-degree turns) and edge cost is length only; no preference
  for block over strip boundaries. Fords without bearing rely on the 25 m exemption.
- Parcels partly in water are kept whole (no clipping to the shoreline); no tofts/crofts, no town core at 1100.
- Strip widths are holding bundles (18-36 m), not selions. Method B is one axis per site, no lord's town block.
- Field/church block shapes are large convex quads; S1 may want finer church/lord subdivision.

Recommendation: usable as the S1 world as is; fix entry connectivity first (S1 card or a 1-hour patch).
Files worth promoting: src/rng.jl, src/cadastre.jl (splitline, graph build, dijkstra), src/Society.jl.

## S-REF

Historic reference images per site, c. 1880s, cached (gitignored) at `ref/cache/<site>.png`, site frame, 0.5 m/px, +-500 m. Sources and transform: `ref/SOURCES.md`.
- Ludlow, Shrewsbury: NLS OS 25-inch Shropshire, 100 %. Stamford: 25-inch Lincolnshire, 100 %. York: 25-inch Yorkshire, 100 %. Salisbury: 1:500 plan, 97.8 %. Totnes: 1:500 Devon towns, 80.2 % (pale, gaps).
- Stein am Rhein: swisstopo Siegfried 1890, 1:25000, 100 %; building blocks only, no plots. Best found; no 1:500 service located.
- Czech 4 (Cesky Krumlov, Kutna Hora, Prachatice, Tabor): NO image. NPU StabKat MapServer now returns "Token Required" and is no longer listed; the CUZK Archiv viewer uses a token service. Stopped per the card.
- English dates are from memory, not read from the tiles. The NLS website is behind a WAF; only the public S3 tile bucket was used.
- Question for Alexey: the Archiv viewer's anonymous token flow (or a manual export from the viewer, or ordering the scans) would give the Czech sheets. Recommendation: manual screenshot/export of the four windows from https://ags.cuzk.gov.cz/archiv/ for internal use, since scripting around the token is a gate-bypass.

## S0b — routes before fields
Run: `julia --project=. run_s0.jl` (+ rsvg-convert); 11 sites in ~15 s total, two runs identical md5 (svg/tsv/png).
Method: src/routes.jl. 8 m grid, water blocked, banks cost x1.6; Prim-style tree over entries and crossing
bridges (crossings within 20 m merged; bridge = straight segment between dry landings along bearing, or the
shortest wet run if no bearing; far landing joins by land if < 700 m cost, else the bridge carries the tree on and
dangling ends run to the box). Chains smoothed (20 passes), simplified (5 m), rolled back if they would cross
another chain. Entries extend radially to the box edge. Routes + box ring form a planar graph; its faces
(non-convex allowed, new splitline) are the cadastre regions: block carve and strip axis follow the nearest route
tangent; B strips (95 m slabs, normal = route tangent) run off the route inside 300 m of the longest entry axis.
Parcel keys: face key = min directed-edge hash of its route/box edges, then child keys; ids = rank of key.
Per site (route m / max turn deg per 100 m / parcels / market cands; entries ok; crossings ok):
CeskyKrumlov 6337/66/234/6; 5/5; 12/12 | KutnaHora 6518/73/258/6; 8/8; 4/4 | Ludlow 3841/95/363/3; 4/4; 3/3
Prachatice 5065/60/278/6; 9/9; 2/2 | Salisbury 7642/71/394/6; 7/7; 21/21 | Shrewsbury 6341/68/267/6; 7/7; 7/7
Stamford 7705/52/429/6; 11/11; 5/5 | SteinamRhein 3992/44/256/3; 5/5; 1/1 | Tabor 5729/77/253/6; 5/5; 6/6
Totnes 5786/48/334/6; 6/6; 5/5 | York 10407/52/322/6; 16/16; 19/19.
Gap/overlap 0.0 m2 on all 11 (area sum minus box < 0.002 m2); route self-crossings 0 on all (column route_xings).
Gallery: out/S0/<site>.png; routes black, bridges red, unconnected entry/crossing would be red (none).
Limits: "connected" = same route component by construction, crossing within 25 m of a bridge of the main component.
Max turn is the sum of turns in any 100 m window; 44-95 deg is mostly genuine right-angle bends from the grid
paths (no curvature or turn cost in the search), not zigzag. Routes still lean to grid axes/diagonals. The
radial entry extensions and dangling-end extensions cross water without a bridge where the box edge lies across a
river. Roads cut straight across furlong blocks at odd angles; no town/market placement. Face walks assume the
network touches the box (true: every leaf runs to the edge). Entry markers can sit up to ~6 m from the node.
Files worth promoting: src/routes.jl (grid tree, face extraction), splitline for non-convex polygons.

## S1 — society loop, class and density per era
Run: `julia --project=. src/society.jl [Site ...]` (22 s for 11 sites, limit 10 min); two runs identical md5 on all of out/S1 (json, tsv, svg, png). Files: src/society.jl, landvalue.jl, drivers.jl, params.toml (every constant tagged; proxies also in DECISIONS 2026-12-17). Output: out/S1/<site>/{1150..1850,1930}.json, ops.tsv (conversions with triggers), 1850.png (own-eye check, mean band per parcel); out/S1/{report,topband150,anchors}.tsv.
Done-check: 99 snapshots, no negative/NaN counts; households in box + outside box = household driver on all; persons within 1.2 % of the driver (rounding of households).
Model as run: 25-y steps; market chosen by the sim from route nodes (entry-pair betweenness + degree + lord's manor + nearest bridge; never the origin); land value = Hull d^-0.43 on route distance + node 2 (bridge / church) + frontage class (main street = used by >= 2 entry paths) + station after the railway year; households fill parcels core-first at era density x occupancy 0.92; band quotas from S-R2 shares, richest band first by location preference (LV rank and a centrality desire); field -> garden -> urban by relative bid vs an era threshold; lord land first at foundations, church land only after dissolution (1540 / 1785), commons after enclosure (1800 +-30 England, 1850 Bohemia); noxious (water, low rank) and industrial (station, water) labels; empty parcels revert after 2 generations.
Per site (market offset from origin / from entries centroid m; urban area 1850 and 1930 as ratio to built_extent_1930; top band share within 150 m of the market, 1350 -> 1930):
Krumlov 193/119; 0.43, 0.48; .05 -> .08 | KutnaHora 172/458; 0.67, 0.82; .10 -> .15 | Ludlow 428/317; 0.32, 0.37; .03 -> .06 | Prachatice 457/202; 0.20, 0.24; .06 -> .09
Salisbury 89/156; 0.55, 1.45; .11 -> .24 | Shrewsbury 383/232; 1.60, 2.68; .05 -> .20 | Stamford 215/260; 0.40, 0.63; .05 -> .07 | Stein 38/171; 0.09, 0.12; .11 -> .15
Tabor 556/359; 0.32, 0.68; - -> .15 | Totnes 372/313; 0.16, 0.22; .04 -> .06 | York 213/93; 1.76, 2.24; .40 -> .30 (York = box overflow, see below).
Population: drivers equal the S-R1 anchors at 1300/1800/1930; at 1500 they sit 1-4 % under (1471 plague dip, no site beyond +-5 %). Misses are capacity, not drivers: the 1.6 km box cannot hold York (1300 onward, 1930 53k persons outside), Salisbury 1930 (5k outside) and Shrewsbury 1930 (9k outside); reported as households_outside_box, counted in the driver sum. Urban area above 1 x extent for York/Shrewsbury/Salisbury is the same effect (box full, gardens cover the rest).
What the 1850 images show (Stamford, Salisbury viewed): a compact cluster at the market, strung along the main routes, with gardens at the fringe; poor and noxious parcels at the river and rim; but parcels are whole strips or blocks (0.3-10 ha), so classes are coarse and long strips convert as slabs.
Weaknesses seen:
- Market is 38-556 m from the origin (median 213), 5 of 11 beyond 300 m from the entries centroid: betweenness plus bridge pulls it to junctions on the route skeleton, not to a place a lord would pick; Tabor and Prachatice sit at the box edge.
- Class concentration at the market is weak: top band share within 150 m is 2-3x the town share at best (4-6 % -> 5-24 %), 0.03-0.06 for the English small towns. Bands are mixed per parcel (5 bands over 3-10 households per parcel); the "dominant band" map is dominated by poor (largest share).
- Vacancy chains, ageing of households, fires as building loss and class mobility are not modelled; abandonment only after 2 empty generations (590 ops in total, mostly in declining periods). Bohemian wall/commons events are proxies. Strips as parcels limit stage 2.
- Thresholds (garden vs urban) and centrality lengths are first guesses, untuned (S2 tunes by eye).
Recommendation: usable as the S2 world; first S2 tuning targets: market choice (manor weight, edge margin), band weighting (centrality), and parcel granularity (convert strips in groups).

## S2 — era sheet, measures, one tuning round
Run: `julia --project=. src/society.jl` from spikes/M2/society (about 20 s incl. 8 strip runs and 67 PNGs); two runs identical md5 over all of out/S2. Re-render sheets only: `julia --project=. src/sheet.jl`. Review page: `out/S2/board.html` (11 sites x 1250/1450/1650/1850/reference/1930, seed strip of 4 sites x seeds 1-3 at the bottom); per-site `out/S2/<site>/sheet.html`. Only PNG/HTML/TSV are committed (svg/json regenerate). Reference images link `../../ref/cache/<site>.png` (gitignored); Czech 4 show built_extent_1930 labelled "no historic reference (built_extent_1930 only)".
Maps: 1000 m box, 0.5 px/m, reference shown at the same scale (cropped box is +-500 m; the sim box is +-800 m). Colour = mean band of the parcel (not mode: mode is poor nearly everywhere), opacity = density, noxious brown/red outline, industrial dashed, institution/castle dark, garden green. Urban use is drawn as the route-frontage band only.
Tuning round (sites by eye: Ludlow, Tabor, Salisbury; before = S1 plus frontage band at S1 weights; one round, then frozen):
- Granularity: urban/garden use takes a band of depth 30/40/50/60/80/100 m (1100/1300/1500/1700/1850/1930) off the route, not the whole parcel (new params conversion.depth_*; capacity per parcel = band share of the parcel).
- Band weighting: top three bands weight parcels by frontage class^q, q = 3/2/1 (bands.front_pow, was none); cent_len 220/400/900 -> 120/220/450 m.
- Market: new rule choose_market2 in society.jl: candidates any route node of degree >= 2 (was >= 3, only 3-6 per site), + centrality term 3.0*exp(-d to entries centroid/400), edge margin 100 -> 300 m (box is +-800), crossing weight 0.5 -> 0.15. Tabor market 556 -> 356 m from the origin, Prachatice 457 -> 361; Ludlow, Shrewsbury, Salisbury, Stamford, KutnaHora, Krumlov did not move.
Measures after tuning (market offset from origin m / from entries centroid m; urban area ratio to built_extent_1930 at 1850 and 1930): Krumlov 193/119 .45 .52 | KutnaHora 172/458 .78 .90 | Ludlow 428/317 .37 .41 | Prachatice 361/114 .19 .22 | Salisbury 89/156 .64 1.10 | Shrewsbury 383/232 1.0 1.31 | Stamford 215/260 .39 .62 | Stein 191/27 .10 .13 | Tabor 356/138 .40 .82 | Totnes 266/225 .16 .22 | York 213/93 1.04 1.30. Top band share within 150 m of the market, 1850: Krumlov .12, KutnaHora .17, Ludlow .12, Prachatice .07, Salisbury .25, Shrewsbury .13, Stamford .12, Stein .04, Tabor .14, Totnes .22, York .25 (S1: .03-.20; the weighting roughly doubled English small towns, Stein and Prachatice stay flat). Full tables: out/S2/report.tsv, topband150.tsv.
Frontage rent ratio at 1350 (max/min among parcels with households; p95/p5; Hull 7.5:1, not a target): Krumlov 3.5/3.1, KutnaHora 5.6/2.4, Ludlow 2.1/1.7, Prachatice 2.7/2.5, Salisbury 4.6/2.3, Shrewsbury 6.8/2.9, Stamford 2.8/1.5, Stein 2.2/2.0, Totnes 2.8/1.9, York 4.5/2.3, Tabor n/a (no households at 1350).
Noxious within 50 m of water (parcel centre, 1850 / 1930): 8 of 11 sites 100 %; York .76/.52; Stamford 0 (1 parcel); Stein 0 (1 parcel at 1850). Share of all urban parcels within 50 m of water 1930: .0-.36. Noxious parcels are few (1-27), so these shares are coarse.
Growth bearing per century (urban centroid; deg clockwise from north / m): out/S2/growth.tsv. Shifts are 5-120 m per century; directions flip between centuries on most sites (Ludlow, Stamford, Totnes); York stays near north (337-4 deg) and Shrewsbury towards NW (275-315 deg) from 1450. Mostly noise from which strip converts next, not a trend, except those two.
What the sheets show: the urban fabric is now a band along the routes around the market (frontage bands, not slabs), gardens at the fringe; institutions/castle still whole dark parcels and large; far fewer overgrown blocks than S1. Compared with the Salisbury reference the sim has no grid of streets, no back lanes, and the built area is stringy where the real town is a dense block structure; the market sits 90 m off the real one. Ludlow market is still at the south bridge, away from the real centre (3 route nodes; the rule cannot reach a node not on the skeleton).
Not shown: the Czech sites against any historic map; whether the band depth, not a plot pattern, is what makes density read wrong; no seed-spread numbers beyond the strip (look at the board).
Recommendation: the model reads as a settlement along routes but classes are still gradient noise; the remaining problem is the route skeleton (too few junctions, no lanes) rather than the society rules. Do not spend a second tuning round on constants; decide at CP-A-sim1 whether S0b routes need lanes/back streets before the society sim is built on them.
Files worth promoting: src/sheet.jl (era render, board), src/measures.jl, choose_market2, the frontage-band capacity (fcapv).

## S3 — diagnosis: constants or architecture
Run: baseline `julia --project=. src/society.jl` (out/S3/base, S_OUT overrides; 40 s); sweep `julia --project=. src/sweep.jl 120` (121 sets = baseline + 120 uniform draws over 29 constants, 4 worker processes, 492 s wall, 11 sites each); one set's table `src/sweep.jl set K`. Two baseline runs + the stored one: identical md5 over all 450 files of out/S3/base. Files: src/gate.jl (G1-G5; the only reader of the frame origin and built_extent_1930), src/sweep.jl, src/society.jl; src/cadastre.jl: deleted the entries-centroid term of the manor score (manor now = dry unit nearest water; this also moves the cadastre's lord/church layout). `choose_market2` removed (S1's `choose_market` remains, edge margin kept).
Baseline gates (G1 market to origin <=150 m; G2 urban1930/built_extent 0.5-2.0, box-capped passes; G3 share of >50 m century steps turning <90 deg >=0.6, fewer than 2 qualifying steps = fail; G4 top band within 150 m / town share >=2; G5 noxious within 50 m of water >=0.6):
Krumlov 481 m F | .51 P | G3 n/a F | 2.3 P | 1.0 P ;; KutnaHora 232 F | .97 P | n/a F | 5.9 P | 1.0 P ;; Ludlow 428 F | .40 F | 1.0 P | 2.8 P | 0.0 F ;; Prachatice 457 F | .22 F | 0.0 F | 1.5 F | 1.0 P
Salisbury 89 P | 1.07 cap P | n/a F | 5.9 P | 1.0 P ;; Shrewsbury 383 F | 1.35 cap P | 1.0 P | 2.8 P | 1.0 P ;; Stamford 215 F | .68 P | 0.0 F | 3.1 P | .8 P ;; Stein 323 F | .13 F | 0.0 F | 1.6 F | 0.0 F
Tabor 300 F | .78 P | 0.0 F | 2.2 P | 1.0 P ;; Totnes 372 F | .22 F | 1.0 P | 2.5 P | .75 P ;; York 213 F | 1.32 cap P | 1.0 P | 5.0 P | .62 P.
Passes of 11: G1 1, G2 7, G3 4, G4 9, G5 9 (full table out/S3/base/gate.tsv).
Sweep (out/S3/sweep.tsv per set and site, sets.tsv per set): sets with a gate on >=8/11: G1 0 (max 1/11 in all 121), G2 34, G3 1 (max 8), G4 88, G5 97; G2+G4+G5 together 29 sets; all five 0. Best set 56 (out/S3/set_56.tsv): G1 1, G2 11, G3 8, G4 11, G5 11 (G2 11/11 by lowering density.max; market identical to baseline except York 213 -> 574 m).
**Verdict: architecture** (no set passes; G1 fails identically in every set).
Evidence per gate:
- G1 location (structural, not tunable): across 121 sets every site's market takes only 1-4 distinct positions (Salisbury, Stamford, Stein, Totnes: 1), so the constants do not move it; per-site best offset = median offset. Cause traced from the route skeleton: the 3-6 scored junctions per site (out/S0/routes-*.tsv) have a node within 150 m of the real market on only 4/11 sites even for a perfect pick (Krumlov 79, KutnaHora 148, Salisbury 89, Stein 38; Ludlow's route passes 12 m from it but with no junction, Prachatice's nearest route line is 355 m away, Totnes 183, Tabor 166). The tree is laid between the entries on a grid cost surface before and without any town, so roads cannot converge on a market; the market is then a pick among that skeleton's junctions by entry-pair betweenness, fixed at foundation (G1 at foundation = at 1850), and never moves. A pick can reach at most 4/11 < 8.
- G3 direction: the urban centroid moves > 50 m in only 1-5 of 8 century steps (1 step on Krumlov, KutnaHora, Salisbury = undefined); core-first filling around a fixed market pins the centroid, and the next strip converted decides the direction (noise); only thr_urban moves it (corr +0.5) and one set reaches 8/11. Nothing in the world pulls growth one way: no terrain (slope, flood, hills, the defensible spot), the station is a fixed route-distance rule, no growth along routes beyond the frontage band.
- G2 size: density.max (corr -0.88) trades it freely (34 sets); constants. Small English/Swiss towns (Ludlow .40, Stein .13, Totnes .22) fail because urban use is capacity at 110-320 persons/ha parcel-net density, while built_extent_1930 is gross (streets, plots, yards); that is a unit mismatch of the model, adjustable by constants in range.
- G4, G5: constants (depth_m and density.max for G4; water_reach_m, nox_share, edge_margin for G5); 97 sets pass G5, 88 G4. Whole-band-by-frontage classes read as a gradient at the market, which G4 accepts.
Ranking of missing mechanisms by evidence: (1) a route layer shaped by the town (roads converging on a market that is chosen first, or markets/junctions emerging where the route tree and a crossing/ford/fort meet, with a market that can move or be added: decides G1, 4/11 ceiling); (2) terrain (relief, flood plain, defensible or crossing site: it supplies both the town site and a direction for growth, G1 and G3); (3) growth along routes and edges that moves the centroid (ribbon development, rail station as an attractor placed by the sim): G3; (4) gross-vs-net density (plots, streets, yards: G2 for small towns). Copernicus GLO-30 DEM (approved, gitignored, spike-only) would serve (2); not fetched here.
Not shown: a candidate-set with finer routes (deg >= 2 nodes everywhere) might raise the 4/11 ceiling; shocks and driver tables were not swept (F-tagged, exogenous); G3 is strict by design (fewer than 2 qualifying steps fails) and the century steps are few, so G3 would also be noisy under a better model.
Files worth promoting: src/gate.jl (G1-G5), src/sweep.jl (process-parallel constant sweep with per-set PARAMS override).

## S-DEM

Copernicus GLO-30 (DSM, 30 m) resampled to 8 m, +-800 m, per site in the site frame: 15 grids (11 development + 4 pool). Code `ref/dem.py` (own TIFF decoder, numpy+PIL), loader `load_dem/height/slope` in `src/Society.jl` (no model use). Grids, tiles and hillshade PNGs are in gitignored `ref/cache/dem/`; index in `ref/dem_index.json`.
Check: mean height on river centre lines vs box median. Sampling is every 8 m along centre lines inside the box (streams and canals included).

| site | relief (m) | river - box median (m) | river - centre (m) | river below median |
|---|---|---|---|---|
| Beverley | 28 | None | None | n/a (no water in site JSON) |
| CeskyKrumlov | 132 | -24.1 | -8.2 | yes |
| Freistadt | 86 | -6.6 | -11.0 | yes |
| KutnaHora | 85 | -29.2 | -20.4 | yes |
| Ludlow | 117 | -13.9 | -28.8 | yes |
| Prachatice | 197 | -26.3 | -16.9 | yes |
| Richmond | 150 | -46.3 | -33.8 | yes |
| Salisbury | 45 | -1.4 | -4.9 | yes |
| Shrewsbury | 41 | -6.7 | -24.2 | yes |
| Stamford | 46 | -15.1 | -10.0 | yes |
| SteinamRhein | 202 | -9.1 | -8.7 | yes |
| Tabor | 75 | -22.5 | -45.7 | yes |
| Telc | 27 | -4.5 | -11.5 | yes |
| Totnes | 150 | -13.2 | -14.6 | yes |
| York | 24 | -6.6 | -9.9 | yes |

All 14 sites with a river lie in valleys (river below median; weakest Salisbury -1.4 m on a flat floodplain, Prachatice/Kutna Hora/Richmond/Krumlov -24..-46). Beverley's site JSON has no water, so the check does not apply. Hillshade of Ludlow checked by eye: river sits under the castle bluff, as expected.
Caveats: GLO-30 is a surface model (buildings, trees, bridges raised), 30 m native so cell-scale slopes are smooth; river height difference includes the town sitting on a terrace in several sites (Ludlow, Tabor, Shrewsbury: centre 24-46 m above the river). Centre values are reported only; the sim must not read the frame origin.

## S4 — gate v2 and null predictors
Run: `julia --project=. -e 'include("src/society.jl"); s4_main()'` (4 workers, 2 configs x 11 sites x 10 seeds = 220 runs, ~2.5 min wall). Out: out/S4/{nulls,gate_base,gate_set56}.tsv; two runs identical md5 (all three files). Code: src/gate.jl (v1 kept for society.jl/sweep.jl; v2 = gate2_*, site_nulls, s4_main), params.toml [gate] gross_net = 1.38 (cal-2 s2: plots 70-75 % net of streets, 1/0.725; applied to urban area in G2 only). No model change.
Choices where the table was silent: crossing null = crossing nearest the entries' centroid; ray null = least-squares point of the entries' bearing lines (compass bearing); "capped" = over-box households in > half the seeds; G3 per seed (step shift > 0.1 x sqrt(urban/pi) of the later snapshot, share of consecutive steps with dot > 0, null = 1000 shuffles of bearings with the same step lengths), pass = share >= 0.6 and >= null p95 (strict ">" cannot pass when 1-3 pairs make the null discrete); site G3 evaluable if > half the seeds have >= 2 qualifying steps, passes if > half of those pass; G5 evaluated only where median noxious parcels >= 5 (else n/e, shown as n/e not pass).
Sites passing (of 11; G3 and G5 of evaluable):
| Gate | baseline | set 56 |
|---|---|---|
| G1a offset < entries-centroid null | 0 | 0 |
| G1b <= 150 m | 1 (Salisbury) | 1 |
| G1c seed stability <= 150 m | 9 | 8 |
| G2 (gross_net 1.38) | 8 | 11 (10 box-capped) |
| G3 | 1/11 | 5/11 |
| G4 | 9 | 11 |
| G5 | 5/6 | 10/10 |
Null offsets (entries centroid / nearest crossing / bearing rays, m): Krumlov 290/197/280, KutnaHora 286/214/251, Ludlow 324/463/496, Prachatice 255/471/402, Salisbury 86/86/249, Shrewsbury 187/333/314, Stamford 64/240/288, Stein 208/135/291, Tabor 222/378/139, Totnes 60/294/195, York 141/254/237. The centroid null beats the sim on every site (sim 89-574 m); the sim's offset exceeds the null by 3 (Salisbury) to 440 m. Crossing and ray nulls are worse than the centroid on 7 of 11 each.
Seeds: the market is seed-stable (spread 0 m) on 7 sites; Tabor, York (baseline 213-496 m), KutnaHora (232-657) and Totnes (372-607) jump between 2 junctions; G1c fails Tabor and York in both configs, KutnaHora in set 56 (median pair distance 528 m). Set 56 moves the median market on KutnaHora 657->516 and York 461->574 vs baseline. G2 gross ratios baseline 0.18-1.79 (fails Prachatice .33, Stein .18, Totnes .29: the small towns); set 56 0.48-1.37, 10 of 11 sites capped (G2 "pass" there is the cap rule, so G2 on set 56 is weak evidence).
Not shown: the gate was not tuned; G3 sample is 2-7 steps per seed so p95 is coarse; the 10 seeds vary routes and cadastre but not the drivers.
Recommendation: keep v2 as the gate. G1a fails on both configs by construction (the sim cannot beat the centroid null without terrain), which is the point of wave 2.

## S5 (terrain zero-model test; diagnostic only)

Code `src/terrain_test.jl`, table `out/S5/table.tsv` (11 sites x 3 weightings, two runs md5 675cd784...). Score per 8 m cell = hard mask (not water, >= 2 m above mean water height within 300 m) x weighted sum of prominence (height over 250 m disc mean, /25 m), flatness (1 - slope/0.15), exp(-d_crossing/300), exp(-d_water/200). Weightings fixed up front: W1 crossing (.15/.15/.50/.20 prom/slope/cross/water), W2 defensible (.50/.20/.15/.15), W3 balanced (.25 each). Top-5% area is 129,344 m2 for every row (5% of the 1.6 km box).

| weighting | argmax <= 150 m | argmax <= 300 m | origin in top 5% |
|---|---|---|---|
| W1 crossing | 1/11 | 3/11 | 4/11 |
| W2 defensible | 0/11 | 3/11 | 2/11 |
| W3 balanced | 1/11 | 5/11 | 3/11 |

For comparison, S4 nulls (entries' centroid / nearest crossing / ray) within 300 m: 10/11, 7/11, 8/11; within 150 m: 4, 2, 1.
**Kill criterion met: best weighting 5/11 < 7/11 at 300 m, so terrain alone does not carry the location.** Stop; the wave continues without terrain only by Alexey's decision.
Reading: the crossing-only null already beats every terrain weighting. Defensible (prominence) is worst: it picks hills at the box edge (800-1000 m away). Hits are the crossing-rich flat sites (Steinam Rhein 51-87 m under W1/W3; York 240 m everywhere). Salisbury, Stamford, Totnes, Prachatice, Ludlow miss by 300-700 m.
Not shown: the DEM is a 30 m DSM (buildings/trees in it), flood level is a crude proxy, no weight search by design, and the score has no entries/routes (those are the S4 nulls). Terrain may still help as a secondary factor or a direction for growth, which this test does not measure.

## S6a — routes that grow from traffic

Question: can a route network that grows and hardens from simulated traffic (slope + water cost, 8 m grid) replace the pre-built tree and stay connected?
Prototype: `src/traffic.jl` (only file; routes.jl/society.jl untouched). Per 25 y generation 1100-1850: least-cost flow from every entry to every nucleus, entry to entry (through traffic) and nucleus to nucleus; traffic T per cell decays x0.85 and lowers cell cost (up to -65 %); route = cell with T >= 0.1. Water blocked except 45 m discs around crossings; slope cost 1+(s/0.1)^2. Nuclei: all crossings plus up to 4 emergent traffic hot spots (blurred-T maximum, >= 150 m apart, count from log2(P/150)). Per-cell cost noise keyed by seed.
Done-check: every entry and crossing in one 8-connected route component in every generation: Ludlow 20/20 seeds, Prachatice 20/20 (by construction: every generation's paths are added before testing). Two runs: gens.tsv, summary.tsv and an SVG md5-identical. 20 seeds x 2 sites: 143 s (limit 600 s).
Numbers (mean over 20 seeds, min-max):
- Route length (m, cells x 8 m): Ludlow 1100 5620, 1300 5990 (5290-7090), 1500 4770, 1700 4130, 1850 4090 (3860-4360). Prachatice 1100 12180, 1300 12470 (11890-13190), 1500 9340, 1700 5090, 1850 4990.
- Persistence 1300 -> 1850 (share of 1300 route cells still route cells in 1850): exact cell Ludlow 0.68 (0.59-0.78), Prachatice 0.40 (0.36-0.45); within 16 m: 0.86 and 0.57.
- Junctions (8-ring crossing number >= 3): Ludlow 1300 46 (17-83), 1850 17 (13-24); Prachatice 1300 111 (81-146), 1850 32 (25-46).
Gallery: out/S6a/gallery.html (seeds 1, 2 at 1300, 1850). Shows a trunk network linking entries and crossings that consolidates: 1300 still carries many faint parallel alternatives (width = traffic), by 1850 mostly the trunks remain, hardened ones get straighter. Emergent nuclei land on the long trunk between entries, not at the real centre (origin); no check was made (card has no position gate).
Not shown / not done: (1) cadastre coupling (laid against routes at 1100, new routes cut fields as logged acts) is NOT implemented; needs the cadastre rewrite and is a separate card. (2) Nuclei are a toy placeholder until S6b actors; the "market follows traffic" behaviour is only the hot-spot rule. (3) Length falls over time, the opposite of town street growth: there is no local/street-level trip generator (flows go only entry-nucleus, so no lanes into the settlement); length counts cells, not smoothed polylines; junction count inflated by faint 1-cell diagonals. (4) Crossing discs are generous (45 m); bearings unused.
Recommendation: promote the mechanism (grid dijkstra + hardening + decay) as the route layer; it meets connection and determinism and is cheap. It does not yet produce settlement streets, so S6b should add local trips between actors/plots and nuclei (which will add short lanes and raise junctions), and the 1300 faint-path clutter needs a higher THR or sharper hardening. Files worth promoting: src/traffic.jl (dijk, addpath!, hardened, comps_ok).

## S6a2 (WIP) — traffic routes inside the sim
Done: (1) society loop (run_site, traffic=true default) builds the 1100 net from 5 warm-up traffic generations (new routes.jl net_from_cells + finish_net) and calls Traffic.tstep! every generation to 1850; build_net stays only for run_s0. (2) cadastre laid on 1100 routes; later new route cells (not within 2 cells of any earlier route) crossing a parcel in >=2 cells are logged as ops "cut" (year, parcel, cells) and in out/S6a2/cuts.tsv. Parcel geometry is NOT actually split (logged and outlined only). (3) local trips: household parcel centroids walk to market, church, manor, weighted by households. (4) one-cell routes: dilate then Zhang-Suen thin, entries/crossings protected; thr 0.5 in params.toml [traffic] [proxy].
Not done / limits: land value, market and route_samples still use the fixed 1100 net (lanes do not feed back); cut parcels not split; "internal" length = route cells within 100 m of a household parcel centroid (proxy); trunk still wraps the river (S6a artefact); gallery out/S6a2/gallery.html built, only seed 1 Ludlow 1850 viewed by eye.
Numbers (20 seeds, mean): all entries/crossings connected every generation 20/20 on both sites; 40 runs in 180 s. Ludlow internal/inter-entry m: 1300 5810/1046, 1850 7100/2513; Prachatice 1300 4254/2163, 1850 5530/2126. Persistence 1300->1850 exact 0.84 / 0.91, within 16 m 0.98 / 0.98. Junctions 1300->1850 Ludlow 42->73, Prachatice 47->61. Field cuts per run Ludlow 100 (53-120) in 80 parcels, Prachatice 39 (19-86) in 33; max cuts on one parcel 2-4.
Determinism: second run in out/S6a2_b was still running at commit time; md5 compare: DIFF-or-pending DIFF-or-pending DIFF-or-pending DIFF-or-pending . Next step: cmp out/S6a2 vs out/S6a2_b, delete _b, then view renders and decide whether lanes should feed land value.

## S6a3 - current routes feed the sim; determinism
Done: society.jl `world!` (graph, market, route_samples, parcel_geo, frontage depth, node2, station, land value) is rebuilt on the current generation's net (`net_from_cells` after every traffic step); landvalue.jl `parcel_geo` reuses static centroid/water parts, `route_samples` drops vertices cut off from the market. Market is chosen once, at placement (first generation with P>0), on that generation's net; afterwards it stays at that spot and snaps to the entries' component of the current graph. Church/castle specials are fixed at placement. grep: the 1100 net is read only by `synth` (cadastre laying) and run_s0 (`build_net`). Cuts remain logged only. Frontage depth uses a 100 m hash (distances beyond 100 m capped; exact for depth_m <= 100). Output now out/S6a2/{Ludlow,Prachatice}/ (old out/S6a2 replaced; its gallery.html removed, not rebuilt).
Determinism: two full runs (20 seeds each site), all 14 output files identical (diff -r). Run time 122 s Ludlow, 161 s Prachatice per run. Connectivity of every entry and crossing every generation: 20/20 on both sites.
Numbers (20 seeds, mean), S6a2 (1100-net readers) in brackets: Ludlow internal/inter-entry m 1300 4850/1634 [5810/1046], 1850 4680/2819 [7100/2513]; Prachatice 1300 4177/2212 [4254/2163], 1850 4852/2365 [5530/2126]. Junctions 1300->1850 Ludlow 38->48 [42->73], Prachatice 48->58 [47->61]. Persistence 1300->1850 exact ~0.9, within 2 cells ~1.0. Field cuts per run Ludlow 62 in 52 parcels [100 in 80], Prachatice 34 in 29 [39 in 33]; max on one parcel ~2.6. Feedback makes lanes grow less on Ludlow (households follow the lanes rather than the old tree, so fewer new local routes).
Market offset from the old centre (m, mean; min/median/max of placed): Ludlow placed 326 (236/342/459), 1300 350, 1500 350, 1850 360; Prachatice placed 250 (230/235/385), 1300 221, 1500 222, 1850 240. 1300/1500/1850 values are diagnostics: the choice a fresh choose_market would make on that era's net (not adopted). It rarely moves, so the market is stable under the grown routes.
Limits: only a 3-way diagnostic of market movement, no relocation rule; the S6a2 gallery was not rebuilt (SVGs for seeds 1-2 at 1300/1850 are in out/S6a2/<site>/ and were not viewed by eye).

## S6b1 - nuclei by actor desire; market follows through traffic
Question: can manor, church and market come from actors and traffic, with a market that can move?
Done: `src/actors.jl` (new). Lord picks the parcel maximising 0.45 defensible (prominence over 125/250 m rings) + 0.25 dry (height above nearest water, slope) + 0.30 water-or-crossing; church 0.35 dry + 0.15 defensible + 0.20 water/crossing + 0.30 near the lord. Each choice and its top-3 utilities is logged (ops.tsv-style line in `out/S6b1/choices.tsv`). Roles are then re-dealt around the two choices (same area rule as the cadastre; unit geometry is not re-carved, so a lord parcel may be a strip). Market = maximum of entry-to-entry flow (decayed per generation, on the hardened cost surface) summed over route cells within 6 cells (48 m), among route cells outside the 300 m edge margin; it moves only if a new peak exceeds the current market's value x1.25 (`[actors]` in params.toml, all [I]/[proxy]); moves in `moves.tsv`. `choose_market` is no longer called (its definition stays in landvalue.jl, a third file I did not touch). Edge: church institution = the chosen parcel, not "nearest the market".
Checks: two full runs (20 seeds x 2 sites) identical on all outputs (diff -r; summary.tsv carried a timing column, dropped). Connectivity 20/20 both sites. 7.7 min per run (Ludlow ~7.5 s/seed, Prachatice ~13 s/seed, one run was moved to background by the harness, not a code issue).
Numbers (m, mean (min/median/max), 20 seeds, offset from the real market at the origin):
- Ludlow market placed 509 (418/494/569), 1300 472, 1500 471, 1850 471; moves 1 per seed (0-4), 8 seeds never move, 22 moves total, median step 332 m. Lord 379 (58/188/933), church 332 (21/188/808).
- Prachatice market placed 451 (358/436/529), 1300 470, 1500 471, 1850 470; moves 2 per seed (0-13), 6 seeds never move, 36 moves, median step 183 m. Lord 931 (111/978/1076), church 902 (137/972/1074).
- Internal route m 1300/1850: Ludlow 5068/4458, Prachatice 4106/5045 (S6a3: 4850/4680, 4177/4852). Junctions 1850 47 / 58.
Seed spread: Ludlow lord/church are bimodal (13 seeds within ~200 m of the origin, 6 at 730-930 m on another rise); Prachatice lord is on the NW hill (~1000 m out) in 16/20 seeds. Market offset spread is 150 m either side; seed 6 Prachatice moves 13 times (jitter: the 1.25 factor does not damp two near-equal junctions) and Ludlow seed 4 places the church 940 m from the lord.
What it shows / not: markets are 450-510 m from the real market, worse than S6a3's old formula (250-326 m): the through-traffic peak sits on the trunk between entries, not at the crossing. Through traffic here is entry-pair flow only (local flow and nuclei excluded, since traffic.jl was not editable), so it is close to betweenness on the current cost surface. Renders were generated (seeds 1-2, 1300/1850, `out/S6b1/index.html`) but not inspected by me. Lord at 1000 m from the market (Prachatice) is a seat on a hill outside the town box area, not a medieval-core pairing; terrain desires alone do not tie lord to market.
Recommendation: promote actors.jl as the mechanism (logged desires, traffic-following market with hysteresis); do not tune weights toward the origin. Open for the owner: whether the market should also draw on crossing proximity as a trader desire, and whether the lord's seat should include a trade/route term; a damping rule (minimum dwell generations) for seed-6-type jitter.

## S6b1b - market from all simulated traffic, damped
Done: `traffic.jl` `tstep!` now records this generation's flow per cell by kind, as the loop routes it: through (entry to entry), local (household cells to manor/church/market), nuclei (entry to nuclei incl. crossings, nucleus to nucleus). The loop had local and nuclei trips (S6a3), so no trip model was added. `actors.jl`: `through!` decays each kind like T and sums them into Q; market score = Q summed over route cells within 6 cells (48 m), unchanged otherwise (no geometry term). Damping: the challenger must beat current x1.25 for `hyst_gens` = 3 consecutive generations (75 y, params [I], DECISIONS.md). society.jl untouched (its log text still says "through-traffic peak"; the value is now all-traffic). Output `out/S6b1b/` (+ `shares.tsv`: flow share by kind at the market after each review).
Checks: two full runs identical (diff -r, all 12 files); connectivity 20/20 both sites; 342 s per run.
Market offset from the real market, m, mean (min/median/max) | S6b1 | S6a3:
- Ludlow placed 472 (354/476/569) | 509 | 326; 1300 428 | 472 | 350; 1500 413 | 471 | 350; 1850 394 (99/385/569) | 471 | 360.
- Prachatice placed 451 (388/431/529) | 451 | 250; 1300 444 | 470 | 221; 1500 446 | 471 | 222; 1850 424 (108/423/519) | 470 | 240.
Moves: Ludlow 16 total (0-2 per seed, 5 seeds none, worst seed 5: 2) vs 22 in S6b1; Prachatice 16 (0-3, 7 none, worst seed 11: 3) vs 36 and a worst of 13. Jitter is gone. Lord and church offsets identical to S6b1 (Ludlow lord 379, church 332; Prachatice 931/902): their choice does not read traffic.
Flow share by kind in the 48 m window at the market, 1850, mean of 20 seeds (through/local/nuclei): Ludlow 0.03/0.39/0.59; Prachatice 0.16/0.30/0.55. The score is dominated by trips to the nuclei, which include the market itself: the market is partly self-reinforcing (it keeps the traffic that made it), which is also why the offset hardly moves toward the origin (still 400-450 m, worse than S6a3's formula).
Renders (seeds 1-2, 1850, PNG beside SVG in out/S6b1b/; viewed once each): Ludlow s1 market (orange dot) sits at the south-east river edge by a crossing, a dense route tangle there, lord (red cross) and church (purple) on the west bank in the loop of the river; s2 the market, lord and church are all south of the river, the old north-west loop is empty and growth (tan) runs east and south. Prachatice s1/s2 the market is in the dense east cluster by the stream, but lord and church sit ~1000 m away in the far SW corner, linked by one long route; the built town and the seat are two separate places. Route nets look plausible and connected.
Not shown: whether a market near the old centre is wanted at all (offsets stay 400+ m); the seats are still not tied to the market.
Recommendation: promote the per-kind flow in traffic.jl and the consecutive-generation damping; keep hyst 1.25 x 3. The remaining problem (Prachatice lord/church 900 m from market) is the lord's desires, not the market rule.

## S6b2 - land value follows the town; terrain cost; views
Done: `landvalue` is now base x terrain cost x (1 + w_agg A) (society.jl `values!`, rerun every generation): A = built households pooled on 100 m cells, kernel exp(-1.2 d/250 m) (Euclid x 1.2 stands in for route distance: a limit), normalised by the town's maximum; w_agg 0.8. Terrain cost per parcel: slope (to 0.15) and flood (1 - height above nearest water within 300 m / 8 m), c_slope 0.6, c_flood 0.5. View: 24 rays, 90 m steps, eye +10 m, max-angle visibility, sight radius 5 km clipped to the 1600 m sim box (every box here is 1.6 km, so the view is local); cell weights water 1 / open 0.3 / built 0 (built = parcel holding households last generation), decay exp(-d/2500), times (0.25 + 0.75 elevation over 1 km ring, 0-50 m); rank 0-1 among household-holding parcels; band weight exp(w_b x rank), w by S-R3 eras (1700 top band 3.0; 1800 +upper-mid 2.0; 1880 +mid 1.0; Bohemia +100 y). `[agglo] [tcost] [view]` in params.toml, all [I]/[proxy]. Code: landvalue.jl untouched (the product is in society.jl; actors/traffic untouched). Driver `s6b2_main(sites)` in society.jl; output out/S6b2/{gate,report}_{A,B,C}.tsv (A = CeskyKrumlov KutnaHora Ludlow Prachatice; B = Salisbury Shrewsbury Stamford SteinamRhein; C = Tabor Totnes York), 10 seeds each, ~6 / 6 / 4 min per batch.
Determinism: all 6 files (gate and report, fields 1-14; col 15 is wall time) identical on a second full run (out/S6b2r, same md5 for gate_*.tsv).
Gate v2 (gate.jl as is; pass/evaluable of 11): G1a 1/11 (CeskyKrumlov only), G1b 0/11, G1c 3/11 (Stamford, Totnes, York), G2 8/11 (fail Prachatice 0.33, SteinamRhein 0.17, Totnes 0.28; box-capped = pass still in force), G3 2/10 evaluable (CeskyKrumlov, KutnaHora; Salisbury n/e), G4 9/11 (fail Tabor 1.61, Totnes 1.57), G5 4/4 evaluable. Per-site table: out/S6b2/gate_{A,B,C}.tsv.
Market (median offset from origin, m, 1850; seeds 10): Cesky 274, Kutna 411, Ludlow 412, Prachatice 426, Salisbury 186, Shrewsbury 431, Stamford 194, SteinamRhein 503, Tabor 414, Totnes 380, York 420. Moves per site over 10 seeds (max in one seed): 3(2) 8(2) 8(2) 6(1) 1(1) 7(1) 0 8(1) 1(1) 1(1) 2(1) in the order above. report col `market_off_placed` is the final market (1930), equal to the 1850 one (traffic stops at 1850); the placed value was not logged.
Nuclei offset from origin (m, mean of 10): lord/church Cesky 795/796, Kutna 637/652, Ludlow 405/310, Prachatice 983/942, Salisbury 530/520, Shrewsbury 918/892, Stamford 747/761, SteinamRhein 784/778, Tabor 398/473, Totnes 702/671, York 352/394. Unchanged by this card (desires only).
Top-band households on parcels in the top view decile (mean of 10 seeds; 10 % = no preference; all-household share in brackets, 1850): 1650/1750/1850/1930: Cesky 0.01/0.00/0.00/0.00 (0.04); Kutna 0.09/0.04/0.23/0.20 (0.10); Ludlow 0.07/0.16/0.16/0.17 (0.11); Prachatice 0.12/0.10/0.21/0.30 (0.10); Salisbury 0.03/0.05/0.05/0.05 (0.10); Shrewsbury 0.19/0.28/0.23/0.22 (0.10); Stamford 0.07/0.13/0.13/0.09 (0.12); SteinamRhein 0.10/0.27/0.26/0.22 (0.10); Tabor 0.01/0.02/0.08/0.09 (0.05); Totnes 0.03/0.08/0.08/0.10 (0.13); York 0.03/0.06/0.10/0.11 (0.09). Bohemian sites are 0 weight before 1800 (lag): their 1750 value is the unweighted level. Where top-band exceeds all-household (Kutna, Ludlow, Prachatice, Shrewsbury, SteinamRhein) the view pulls the rich; where not (Cesky, Salisbury, Tabor, Totnes, York, Stamford late) it does not move them.
Not shown: no control run with views off (S_VIEW=0 is wired, not run: turn budget), so the share vs the all-household share stands in for it; agglomeration and terrain cost were not isolated either (gate moved little vs S4: G1b 0/11, markets still 190-500 m out); the weight 3.0 was set once after a 1.5 / 4.0 probe on Prachatice, not tuned; renders were not made or viewed. Parcel view uses centroids; sight is limited to the 1.6 km box, so "views" are of the near town and water only. Agglomeration is not a route-distance measure.
Recommendation: keep `[tcost]` and the per-generation `values!` (cheap, deterministic); view works as a rank desire and is visible on 5 of 11 sites; do not tune it toward the decile. The market and G1 are not helped by land value (market comes from traffic): that is S7 / owner territory.

## S7 - foot-traffic model, final record (S7 + S7b)
Question: the foot-traffic model's dev and pool gate tables under the revised gate (amendments 51, 52), as the record the trade model (S8) is compared with.
Retune (S7, frozen): only `[density] max` for 1800/1850/1930 220/300/320 -> 190/190/190 (research range 170-320, low end), aimed at G2 on the small towns. Nothing else changed (`out/S7/params_before.toml` vs params.toml). G2 per amendment 51 (overflow households at the site's own 1930 gross m2/household, no cap exemption).
Gate code (S7b): `src/gate.jl` `g6cap` (captured in the run at each snapshot, hooked in society.jl `snapd`), `g6_site`, `sitepass` (G1b report-only; pass = every evaluable of G1a G1c G2 G3 G4 G5 G6a G6b G6c). Constants chosen where the card is silent: urban parcel = use urban/noxious/industrial with households; "urban core" = first snapshot with >= 10 such parcels; "entry-to-entry route" = cells on an 8-connected shortest path along the hardened cells (R1) between two entries; junction = the `Traffic.junctions` rule (>= 3 transitions); density ring distances use parcel centroids; G6c per-seed ratio of medians, site-level median over seeds, evaluable when > half the seeds have >= 5 parcels in both rings; G6b distance = to the nearest urban parcel polygon (0 inside).
Determinism: dev run twice (out/S7/dev1, dev2): gate_A/B/C.tsv byte-identical (cmp). Pool run twice earlier (pool, pool2, pre-G6); pool_g6 is the single scored pool run.
Dev, 11 sites x 10 seeds (out/S7/dev_gate.tsv; per batch dev1/gate_{A,B,C}.tsv), pass/evaluable: G1a 1/11, G1b 0/11 (report), G1c 3/11, G2 6/11, G3 0/10, G4 9/11, G5 6/6, G6a 7/11, G6b 5/11, G6c 7/9; **sites passing the whole rule 0/11 (need 8)** -> fail.
Pool, 4 sites (out/S7/pool_gate.tsv): G1a 1/4, G1b 0/4, G1c 1/4, G2 4/4, G3 1/4, G4 3/4, G5 0/0, G6a 1/4, G6b 2/4, G6c 2/4; sites passing 0/4. Pool is not clearly below dev on the gates both can pass (G4, G6c, G2 hold; G6a/b weaker, G3 1/4 vs 0/10).
G6 per site (dev; G6a seed share | G6b manor m / church m at first core | G6c ratio): CeskyKrumlov .9 P | 59/83 P | 1.76 P; KutnaHora .8 P | 9/68 P | 1.61 P; Ludlow .7 F | 253/202 F | 1.42 F; Prachatice .8 P | 728/708 F | 1.57 P; Salisbury 1.0 P | 50/33 P | 1.92 P; Shrewsbury .5 F | 442/422 F | 1.66 P; Stamford .8 P | 347/307 F | 1.50 P; SteinamRhein .1 F | 324/296 F | n/e; Tabor .8 P | 0/30 P | n/e; Totnes .7 F | 450/458 F | 1.22 F; York 1.0 P | 26/21 P | 2.09 P. Pool: Beverley .9 P | 145/136 P | 1.99 P; Freistadt .5 F | 465/399 F | 1.56 P; Richmond .6 F | 224/221 F | 1.24 F; Telc .5 F | 71/48 P | 1.37 F.
Other dev columns: G1a passes only CeskyKrumlov (market 274 m, null 290); market offsets unchanged from S6b2 (186-503 m); G2 ratios Cesky 1.18, Kutna 2.29 F, Ludlow .94, Prachatice .62, Salisbury 3.48 F, Shrewsbury 5.33 F, Stamford 1.83, Stein .30 F, Tabor 1.93, Totnes .52, York 11.29 F (the retune lifted the English/Bohemian small towns into range but the high end now overflows through the box; G2 fails 5 of 11 on both sides); G3 fails everywhere evaluable (the lowering of 1850/1930 density did not change the market: it moved the centroid steps).
Set 56 (density low, sweep set; amendment 51 G2, rerun on current code, out/S7/set56/gate_set56.tsv, G6 columns there are not comparable evidence): G2 ratios 0.84-25 and overflow share 0.47-0.95, G2 3/11 (Prachatice 1.67, Stein .84, Totnes 1.38 pass), G1a 2/11, G1c 5/11, G3 2/11, G4 9/11, G5 9/9, G6a 8/11, G6b 6/11, G6c 9/9, sites passing 0/11. Under the cap exemption it had read 11/11 on G2; amendment 51 removes that.
Not shown: why G3 collapsed from the S4 numbers (not diagnosed); no per-seed G6 spread; the entry-to-entry path rule and the 10-parcel core threshold are my reading of the table, not tuned; set 56 reran with traffic-on code (S4 originally ran before routes grew), so it is not the S4 baseline.
Recommendation: the foot-traffic model fails the revised gate on dev (0/11 sites; individually G4, G5, G6c carry, G1, G3, G2 do not), so it is the record to beat, not a candidate. G6a (7/11) and G6c (7/9) say the market seat and the density fall-off are partly reached already; G6b (nuclei far from the town on 6 of 11) and G1 are the gaps the trade market S8 has to close. Files worth keeping: src/gate.jl (g6cap, g6_site, sitepass), run_s7.jl, batch.sh.

## S8a - a market that follows trade (amendment 52)
Done: `src/trade.jl` (module Trade) + small wiring in society.jl (include; placement and per-generation review call Trade when `[trade] on`; `run_s8a.jl` driver). Trade at a route cell = S(c) x D(c), gravity with exponential decay in route cost (Traffic.dijk on the current surface): S = traders' goods entering at entries (road class 1.5/1, x(1+0.5 exp(-d_water/200))) and crossings (1.0, same water term), scaled sqrt(P/100); D = households' spending by band (King 1688 incomes /15: 13/4/2/1/0.43) on 240 m blocks. Score = trade summed over route cells within 3 cells. Market's own, manor and church trips are not inputs (S, D come from sources and households, not from tstep flows). Charter date = first generation with population: demand is then the farm households spread by area over the dry parcels (no town yet); the lord adds toll utility 0.30 x [route cell on his land] to normalised trade; both sites and the choice are logged (`out/S8a/*/choices.tsv`). After that: challenger > 1.25 x current for 3 generations, as S6b1b. Constants tagged [proxy]/[I] in params.toml `[trade]`; DECISIONS line added. Nothing tuned (one run of each setting).
Checks: two runs identical (cmp of moves, choices, shares, summary cols 1-10, both sites); connectivity 20/20 both; 175 s (Ludlow) / 218 s (Prachatice) per 20-seed run on 4 workers (run per site).
Market offset from the real market, m, mean (min/median/max), S8a | S6b1b:
- Ludlow placed 465 (381/456/524) | 472 (354/476/569); 1850 459 (336/456/524) | 394 (99/384/569). Moves 5 total (max 2/seed, 16 seeds none) | 16 (5 none). Median step 147 m.
- Prachatice placed 458 (373/449/543) | 451 (388/431/529); 1850 466 (373/453/543) | 424 (108/422/519). Moves 5 (max 1, 15 none) | 16 (7 none). Median step 125 m.
- G6a seat share (g6_site rule, 1850 snapshot): Ludlow 0.75 (S7: 0.7), Prachatice 0.85 (S7: 0.8); threshold 0.8, so Prachatice passes, Ludlow just misses.
- Supply / demand / trade share at the market (window's share of the all-route-cell total of each field; mean over generations and seeds): Ludlow 0.020 / 0.027 / 0.030; Prachatice 0.021 / 0.027 / 0.031. Demand share is above supply share but both are small: the market sits in a bit more than the average slice of both, not at a sharp joint peak.
- Lord's toll: changed the site in 3/20 (Ludlow) and 10/20 (Prachatice) seeds; chosen site on lord land in 4 and 12 of 20. Lord/church offsets unchanged (379/332, 931/902).
Renders (out/S8a/<Site>/<Site>-s{1,2}-1850.png, viewed once each): Ludlow s1 market sits at the south-east river edge at the crossing, inside the dense tangle of the east cluster; lord and church are in the river loop to the west, ~500 m apart. s2 market at the river crossing, lord/church in the far south corner. Prachatice s1/s2 market in the dense east cluster by the stream crossing; lord and church in the far SW corner, 1000 m off, one long route: same as S6b1b. Routes connected and plausible.
What it shows: the trade market sits at the river/stream crossing with town on both sides, as in S6b1b, but with far fewer moves (5 vs 16 per site; jitter gone) and no better offset (450-470 m vs the real market at the origin): offsets are the same band as S6b1b/S7. The score peaks where crossings (supply) meet the largest demand cluster; the origin is not favoured, which is the intended no-geometry property. Not shown: which of supply/demand length scales or the 0.30 toll moves G1/G6a (not varied); S7's per-seed G6a was not rerun to compare seed by seed; the farm-demand start is a stand-in; the market is not a node yet in demand (households follow land value, which follows the market).
Recommendation: adopt Trade as the market rule for S8b: stable, deterministic, no geometry input, cheap (~45 s per job). The remaining gap (nuclei 900-1000 m out at Prachatice; G6a Ludlow 0.75) belongs to the lord's desires and the land-value coupling, not the market. Files worth keeping: src/trade.jl, run_s8a.jl, params `[trade]`.

## S8b - gate run on the trade market (amendment 52)
Question: the revised CP-A-sim1 v2 gate on dev (11 sites x 10 seeds) and pool (4 sites, frozen params, `S_SITEDIR`), trade market of S8a, beside S7.
Constants changed: none. The card allowed one retune; no constant in `[trade]` or elsewhere maps to the failing gates (G1 offset has no geometry input by design; G3/G2 were not moved by S7's density retune), so params.toml is the S8a/S7 file unchanged (`out/S8b/params_before.toml` = frozen). Batches: `batch.sh` (dev A/B/C ~6.5 / ~6 / ~5 min, pool ~6 min), render `render_s8b.jl`.
Determinism: dev batch A run twice (out/S8b/base, out/S8b/rerun): gate_A.tsv byte-identical (cmp). Batches B, C and pool ran once each.
Gate tables: out/S8b/dev_gate.tsv, out/S8b/pool_gate.tsv (per-batch base/gate_{A,B,C}.tsv, pool/gate_P.tsv).
Pass/evaluable, S8b trade | S7 foot traffic:
- Dev (11): G1a 0/11 | 1/11; G1b 0/11 | 0/11 (report); G1c 4/11 | 3/11; G2 6/11 | 6/11; G3 2/9 | 0/10; G4 7/11 | 9/11; G5 5/7 | 6/6; G6a 8/11 | 7/11; G6b 5/11 | 5/11; G6c 7/9 | 7/9. Sites passing the whole rule 0/11 | 0/11 (need 8) -> FAIL.
- Pool (4): G1a 0/4 | 1/4; G1b 0/4 | 0/4; G1c 2/4 | 1/4; G2 4/4 | 4/4; G3 0/4 | 1/4; G4 3/4 | 3/4; G5 n/e | 0/0; G6a 2/4 | 1/4; G6b 1/4 | 2/4; G6c 4/4 | 2/4. Sites passing 0/4 | 0/4. Pool is not below dev (G6c, G6a, G1c higher, G3/G1a lower): no large drop.
Market offset (median of seeds, m): dev 228-526 (Salisbury 228, Stein 238, Stamford 245, York 305, Totnes 357, Kutna 360, Cesky 438, Ludlow 453, Prachatice 453, Shrewsbury 474, Tabor 526), pool 163-393 (Richmond 163, Freistadt 290, Beverley 313, Telc 393). G1a fails everywhere (offset not below the entries-centroid null), G1b is report-only.
Trade vs foot traffic: stability gained (G1c 3 -> 4 dev; Cesky seed spread 72 m, Prachatice 68 m) and the seat gate (G6a 7 -> 8; Ludlow .7, Stein .6, Totnes .5 fail); G3 2/9 (KutnaHora, Tabor pass). Lost G4 (Prachatice 1.89, Stein 1.33, Tabor 1.6, Totnes 1.83 below 2) and G5 (2 of 7 fail). G2 fails the same way as S7 (Kutna 2.34, Salisbury 3.52, Shrewsbury 4.96, York 11.3 high; Stein .31 low). G6b nuclei (manor/church within 150 m of the town) passes 5/11, unchanged: the gap named at S8a (lord and church far from the market) is not closed by the market rule.
Renders (seed 1, 1300/1600/1850, out/S8b/render/{Ludlow,Prachatice,SteinamRhein}/<year>.svg; not viewed by me, for the orchestrator).
Not shown: no per-seed G6 spread, no retune effect, no picture review, no diagnosis of G3 or G4 moves vs S7.
Recommendation: the trade market does not pass the revised gate (0/11 dev sites, 0/4 pool); per the card's fail rule this goes to strategy review. It is a better market rule than foot traffic (fewer moves, stable, seat 8/11) but the remaining failures are G1a (no geometry input), G2 (high end overflow), G6b (lord/church placement), not the market. Files worth keeping: src/trade.jl, src/gate.jl, run_s7.jl, batch.sh, render_s8b.jl.

## S9a - gate fixes G2, G3 (amendment 53)
Question: do S8b's outputs score differently under a gate that measures the sim, not the reference's 600 m clip? S8b's per-seed parcels were not stored, so S8b's frozen params were re-run (no model change; only `g6cap` now also keeps urban parcel centroids/areas and `compact` keeps P) in the S8b site batches; dev A run twice, gate_A.tsv byte-identical (cmp). Tables: out/S9a/dev/gate_{A,B,C}.tsv, out/S9a/pool/gate_P.tsv; old -> new per site: out/S9a/rescore_dev.tsv, rescore_pool.tsv.
- `built_extent_uncapped` added to 11 dev + 4 pool site JSONs (`make_sites.py --uncapped`; grid window = the extract, `clip_m` 500-700; component cells `cells_xy`). Where the extract is narrower than 600 m (Salisbury, Krumlov, Richmond, Stein, Tabor, Telc: 500-550) it is smaller than the capped one; only gate.jl reads it.
- G2 v3: denominator = sim population 1930 x gross m2/person by nation (params `[gate] m2pp_eng 150`, `m2pp_boh 110`, both [R] recalled, unverified, +-40 %; no web access in this spike, a researcher card should replace them). G2 dev 6/11 -> 11/11, pool 4/4 -> 4/4 (all 11 dev evaluable). Ratios 0.62-1.11. Caution: the pass is largely the constant; the reported sim gross urban / built_extent_uncapped is 0.38-2.18 (Salisbury 2.18, KutnaHora 1.96, Shrewsbury 1.91 high; Stein 0.38, Totnes 0.51 low), so on the proxy alone 5 sites would fail. Overflow share unchanged (S8b: York/Salisbury/Shrewsbury overflow).
- G3 v3: angle between sim growth vector (area-weighted centroid of urban parcels at 1930 minus at the first snapshot with a core) and reference vector (centroid of uncapped cells), both clipped to the disc of radius min(HALF 800, clip_m). Dev: evaluable on only 4/11 (reference vector >= 0.1 x equivalent radius): Krumlov 75 deg, KutnaHora 133, Ludlow 114, Stamford 134; 0/4 pass (< 60). Other sites' reference vectors are 0-33 m (York 0.0, Totnes 18, Prachatice 8, Tabor 29, Salisbury 25, Shrewsbury 33, Stein 32) = the real fabric is centred on the market, so no direction exists. Pool: 2 evaluable (Richmond 91, Telc 94), 0 pass; Beverley, Freistadt n/e. Old G3 (share_turn) was 2/9 dev.
- Reference vector length is 0 (York, Beverley) to 195 m (Ludlow).
Not shown: G1a/G1c/G4-G6 unchanged by design (same sim; not re-diffed beyond the rerun identity); G3's disc and the area weighting are my choices (card gave "largest origin-centred disc inside the box"; the extract is the binding limit); sim boxes still centred on the origin (S9b).
Recommendation: keep G2 v3 but get the m2pp constants researched before reading it as evidence; G3 as defined is evaluable on too few sites to carry a gate (4/11) and fails on all of them: treat it as report-only or define the reference on something other than a centroid (S9b off-centre frames should help: a centred window makes every real fabric look directionless).
Files worth keeping: src/gate.jl (ref_vector, g3v3_seed, G2 v3), make_sites.py `--uncapped`.

## S9b1 — site frames off-centre (amendment 53)
Question: can the sites be re-extracted so the sim box and the entries' ring no longer sit on the real market? Yes, all 15 (11 dev + 4 pool).
- `box_center` = origin + 300 m, bearing = 360 x (first 4 bytes of sha256(site name) / 2^32) clockwise from north; stored in each site JSON with its source note. Frame origin is still the real market.
- New extracts: 2 km squares around `box_center` (OSM API map call, tiled; Overpass mirrors were down on 2026-12-17), `scratch/osm-ref/<site>-bc.osm` (gitignored), fetched by `realdata/fetch_bc.py`. Origin-to-edge 700 m everywhere; sim box (bc +-800) is 500 m clear of origin on each side by construction.
- Ring centred on `box_center`, rule `min(1.5 x built radius, nearest edge - 10)`: since the old extracts were smaller, rings grew at 14 of 15 sites (Ludlow unchanged; e.g. Salisbury 575 -> 798, Prachatice 606 -> 837, Richmond 502 -> 681). `built_extent_1930` and `built_extent_uncapped` copied unchanged (S9a values kept; old JSONs in `realdata/out/S9b1/orig/`).
- Nulls (offset from origin, m; `realdata/out/S9b1/nulls.tsv`): entries-centroid null went 289->156 (CeskyKrumlov), 286->144 (KutnaHora), 324->233 (Ludlow); 86->318 (Salisbury), 188->423 (Shrewsbury), 64->299 (Stamford), 28->159 (Telc); median over 15 old 187.5 -> new 238.6. The old median-small values (Salisbury, Stamford, Totnes, Telc, Richmond: 28-86 m) were the built-in centring; they are now 74-331. Crossing and bearing-ray nulls beside them in the TSV. Entry counts old -> new per site in the TSV (totals 108 -> 107); crossings 99 -> 99; Beverley's crossing null was undefined (0 crossings), now 1006 m.
- DEM: `ref/dem.py` now builds the 8 m grid on `box_center` +-800 m; `dem_index.json` bounds follow (reader uses bounds[1..2]); all 15 regenerated.
- Not shown: nothing run through the sim; gate readings unchanged until S9b2. Hash directions are arbitrary: some sit toward water/hills, not checked.
- Files worth keeping: `make_sites.py --bc`, `fetch_bc.py`, `out/S9b1/nulls.py`, `ref/dem.py` box_center window.

## S9b2 — the sim on off-centre boxes; new baseline (amendment 53)
Question: S8b model (params frozen, no model change) on the S9b1 frames, gated by v3. This is the baseline S9c/S9d are measured against.
Change: sim frame = origin frame minus `box_center` (so the box is `box_center ± HALF` and HALF/BOX readers are untouched). `load_site` subtracts `bc` from entries, crossings and water (Site gets a `bc` field); `load_dem` shifts the DEM bounds by `bc`; gate.jl and the report columns add `bc` back where they report an origin offset (`gate_off`, `compact`.mkt, `disc_centroid` for G3, moff, move log, lord/church offsets in society.jl and run_s8a.jl). Only gate.jl and the report lines read the origin; no placement code does. Nulls (gate.jl `site_nulls`) read the S9b1 JSONs directly.
Determinism: dev run twice (out/S9b2/dev1, dev2), gate_A/B/C.tsv byte-identical (cmp). Pool run once (out/S9b2/pool/gate_P.tsv). Batches 5.5-6.5 min each. Connectivity (run_s8a driver, Ludlow + Prachatice, 20 seeds each, out/S9b2/conn): all_connected 20/20 both.
Pass/evaluable, S9a (centred) -> S9b2 (off-centre); old-vs-new per site in out/S9b2/compare.tsv:
- Dev (11): G1a 0/11 -> 4/11; G1c 4 -> 5; G2 11 -> 11; G3 0/4 -> 0/4; G4 7 -> 9; G5 5/7 -> 5/5; G6a 8 -> 8; G6b 5 -> 6; G6c 7/9 -> 8/10. Sites passing the whole rule 0/11 (need 8): FAIL.
- Pool (4): G1a 0 -> 1; G1c 2 -> 3; G2 4 -> 4; G3 0/2 -> 0/2; G4 3 -> 3; G5 0/0; G6a 2 -> 3; G6b 1 -> 2; G6c 4/4 -> 3/3. Sites passing 0/4.
Market offset from the real market (median of seeds, m) vs the new entries-centroid null: dev Salisbury 147 vs 318 P, Stamford 128 vs 299 P, Stein 147 vs 291 P, Shrewsbury 376 vs 423 P; Totnes 256 vs 74, KutnaHora 168 vs 143, York 199 vs 195, Krumlov 312 vs 156, Ludlow 427 vs 233, Prachatice 407 vs 239, Tabor 473 vs 315 (all F). Pool: Freistadt 288 vs 489 P; Richmond 355 vs 331, Telc 398 vs 159, Beverley 596 vs 190 (F). So with the centring removed, G1a passes only where the null rose a lot (the four sites whose old null was 28-188 m); the sim's offset (128-596) did not follow the move of the null, i.e. no systematic pull to the real market, and no systematic better-than-null either: 4 of 15 pass.
G1c (seed spread <= 150 m) 5/11 dev: Prachatice 344, Tabor 384, Shrewsbury 539, Salisbury 306, York 253, Stamford 216 fail; the off-centre box makes some sites less stable (Shrewsbury 539 vs S8b-era values unchanged-order). G2 passes everywhere; as in S9a that pass is mostly the m2pp constant (sim urban / uncapped extent 0.34-2.59, Salisbury 2.59, Tabor 2.18, Shrewsbury 2.08 high; Stein 0.34, Totnes 0.54 low); constants are replaced at the checkpoint. G3 evaluable on the same 4 dev sites as S9a (Krumlov, KutnaHora, Ludlow, Stamford) and fails all; 2 of 4 pool, both fail: off-centring did not make more reference vectors evaluable (reference extents unchanged, S9b1 kept them).
Not shown: why G1a moved (partly the null, partly sim); per-seed rerun comparison with S9a seed by seed; renders (none requested); pool run twice.
Recommendation: take this as the baseline (frozen S8b, off-centre boxes, v3 gate): dev 0/11, pool 0/4. G1a 4/11 and G4 9/11 improved; G6a/G6b/G3 are what S9c/S9d must move. Files worth keeping: src/cadastre.jl (bc in load_site), src/Society.jl (load_dem shift), src/gate.jl (bc add-back), out/S9b2/compare.tsv.

## S9e - render frame follows the town (amendment 53)

Cause of the S8b overrun: `render_era` drew only +-500 m (HLF) while the sim box is +-800 m (HALF), and S9b2 moved the origin to box_center. Fix: `render_era` (src/sheet.jl) now draws the whole sim box and logs the bounds of its urban parcels (any household, castle, institution); `reframe` (src/frame.jl) then gives every era of a site one shared square viewBox = union of urban bounds over 1300/1600/1850 + 100 m margin, never larger than the box. Script `render_s9e.jl`; renders `out/S9e/<Site>/<Site>/{1300,1600,1850}.svg`, frames `out/S9e_frames.tsv`.
Frames (seed 1, flood off): Ludlow, Prachatice, SteinamRhein all -800..800 both axes (1600 m side), min margin 0. Done-check: no urban parcel outside the frame, true on all 9 renders (trivial, parcels live in the box).
What it shows: the frame is the whole box because some urban parcel touches the box edge at every site. Prachatice and SteinamRhein: the town is whole and well inside, the edge contact is a long thin institution/castle strip (Prachatice lower left, SteinamRhein lower right, Ludlow top left). Ludlow 1850: the dense town (right of centre) is cut by the RIGHT box edge, so the town is clipped by the sim box, not by the renderer; a frame cannot show what the box never generated (box_center for Ludlow sits west of the town). Not tried: excluding the long strips from the bounds (would crop Prachatice/SteinamRhein tighter); moving Ludlow's box_center east.

## S9c — flood risk as a cost (diagnostic switch, amendment 53)
Question: does pricing flood risk lift the market and routes off the valley floor, and does gate v3 move?
Change: `[flood]` in params.toml (on, c_trade 0.5, c_route 1.0, both `[proxy]`, no research number; one DECISIONS line owed by the orchestrator). Flood = the existing society.jl measure (1 - height above nearest water within 300 m / 8 m), evaluated per 8 m route cell (`Trade.prep!`). On: trade utility x (1 - 0.5 flood) for traders' supply at entries/crossings, households' spending blocks and the market cell (trade.jl); route movement cost base x (1 + 1.0 flood) (applied to the traffic grid `W.base` in `prep!`, since the live movement cost is traffic.jl's, not routes.jl's; routes.jl untouched, build_net's initial tree unaffected). One-line hook in society.jl after `tinit`, plus an `mkt_*.tsv` writer. No mask, no height threshold. Land value already carried c_flood 0.5 in both runs.
Runs: dev 11 x 10 seeds, off re-run (gate_A/B/C byte-identical to S9b2) and on. On run twice for batch A only (gate and mkt byte-identical); B and C not repeated (turn budget). Batches 6.7 min (A), similar B/C.
Gate v3 pass/evaluable, off -> on (out/S9c/gate_cmp.tsv): G1a 4 -> 2 of 11; G1c 5 -> 3; G2 11 -> 11; G3 0/4 -> 0/4; G4 9 -> 8; G5 5/5 -> 6/6; G6a 8 -> 11; G6b 6 -> 6; G6c 8/10 -> 9/10. Sites passing the whole rule 0 -> 0.
Market height above nearest water (m, median of 10 seeds; out/S9c/height_{off,on}.tsv; search to 600 m), origin (real) | sim off | sim on:
Krumlov 16.5 | 2.1 | 13.6; KutnaHora 25.2 | 3.7 | 33.8; Ludlow 29.0 | 0.8 | 8.4; Prachatice 8.6 | -0.8 | 3.4; Salisbury 4.2 | 1.1 | 1.5; Shrewsbury 27.1 | 8.4 | 10.4; Stamford 11.3 | 14.6 | 15.4; Stein 11.9 | 0.0 | 19.0; Tabor 37.7 | -0.6 | 29.8; Totnes 13.8 | 0.3 | 10.7; York 2.9 | 5.1 | 16.6.
Reading: off, the market sits on the valley floor at 8 of 11 sites (median height 0-4 m vs real 3-38 m). On, it lifts at 9 of 11 sites to the real order of magnitude (Tabor, Stein, Totnes, Krumlov, KutnaHora within a few m of real or above). The gain is in G6a (market on a main route/junction in town, 8 -> 11) and G6c, G5 evaluable one more site. But distance to the real market got worse: median offset up at 8 of 11 (Stein 147 -> 525, Totnes 256 -> 540, Prachatice 407 -> 686, Salisbury 147 -> 351), so G1a/G1c fell. Height now is right and the place is wrong: the sim lifts the market but not to the real hill, because location choice is still only trade geometry plus the flood penalty. The gate does not move toward a pass: whole-site pass stays 0/11; G3 still 0/4, G6b unchanged.
Not shown: pool (not run, not asked); renders; which of c_trade vs c_route does the lifting (no ablation); sensitivity to the two constants; determinism of batches B and C.
Recommendation: keep `[flood]` as a plausible mechanism (it fixes the valley-floor market, a real failure) but it is not the lever for the gate. Fold into S9d only if the founding switch can then pull the market toward the real site; otherwise the offset floor stays ~150-500 m. Files worth keeping: trade.jl `FL`/`prep!`/`dry`, out/S9c/height.jl, out/S9c/gate_cmp.tsv.

## S9d - founding order and the CP-A-sim1 v3 run (amendment 53)
Question: does a founder choosing seat and market together close the manor/church and market gaps; then the v3 gate.
Change (`[founding]`, params.toml; switch env `S_FOUND`, `S_FLOOD` override per run): drivers.jl `FOUNDING` (kind, castle year) per site from S-R1 (planted_lord: Krumlov [castle 1250, seat predates], Prachatice, Ludlow [castle 1075, predates]; planted_bishop: Salisbury; organic: the other 7 dev; pool [K]: Freistadt, Telc planted_lord, Richmond planted_lord castle 1071, Beverley organic). Planted, at the charter date: `Actors.found!` weighs his 12 best seats (his own desire, weights sum 1) against every market cell, U = seat desire + 1.0 x (trade score/max x exp(-d(gate, market)/400 m)); logged with runners-up; the roles are re-dealt around the chosen seat (`choose_nuclei!` forced lord/church). Seat predates the town: seat kept, market by revenue and reach. Organic: church re-sited by route-decayed household demand (weight ch_lord reused) instead of nearness to the lord; market as before. Constants w_rev 1.0, reach_len 400, n_seats 12: [proxy], DECISIONS line added. Hooks: society.jl (placement block), trade.jl (`cellvals`, `place(F=)`), actors.jl.
Dev 11 x 10 seeds, pass/evaluable (out/S9d/summary_dev.tsv; S9b2 = out/S9b2/dev1, flood = out/S9c/on1):
| | G1a | G1c | G2 | G3 | G4 | G5 | G6a | G6b | G6c | whole site |
|---|---|---|---|---|---|---|---|---|---|---|
| S9b2 (off) | 4 | 5 | 11 | 0/4 | 9 | 5/5 | 8 | 6 | 8/10 | 0/11 |
| flood | 2 | 3 | 11 | 0/4 | 8 | 6/6 | 11 | 6 | 9/10 | 0/11 |
| founding | 4 | 4 | 11 | 0/4 | 11 | 4/4 | 9 | 8 | 8/10 | 0/11 |
| both | 2 | 4 | 11 | 0/4 | 9 | 6/6 | 11 | 6 | 8/10 | 1/11 (York) |
Pick by dev whole-site count: both (1 vs 0). Second dev run of both identical (gate A/B1/B2/C cmp). Batches: B split into Salisbury / the other three (Salisbury alone 5.6 min; four sites exceed the 590 s cap). Pool, both: G1a 2/4, G1c 0/4, G2 4/4, G3 1/2, G4 3/4, G6a 4/4, G6b 4/4, G6c 3/4, whole site 0/4 (S9b2 pool: 1, 3, 4, 0/2, 3, 3, 2, 3/3, 0).
**CP-A-sim1 v3: FAIL** (dev 1/11, need 8; pool 0/4). G3 0/4 in every variant; G1a does not follow.
G6b manor/church distance m (median seeds), S9b2 | flood | founding | both: Krumlov 532/501 | 508/532 | 61/45 | 207/199; KutnaHora 20/13 | 18/29 | 176/28 | 255/41; Ludlow 332/331 | 951/599 | 117/117 | 944/555; Prachatice 869/868 | 797/801 | 0/53 | 21/21; Salisbury 73/78 | 6/14 | 57/17 | 5/15; Shrewsbury 85/69 | 19/19 | 90/54 | 17/64; Stamford 123/75 | 134/133 | 123/51 | 124/68; Stein 368/381 | 732/723 | 322/110 | 752/133; Tabor 6/42 | 0/41 | 64/64 | 0/53; Totnes 380/359 | 397/398 | 352/121 | 397/105; York 46/30 | 65/96 | 46/18 | 65/28.
Market offset from the real market, m (null): Krumlov 312 | 255 | 506 | 385 (156); KutnaHora 168 | 198 | 186 | 195 (143); Ludlow 427 | 424 | 422 | 366 (233); Prachatice 407 | 686 | 407 | 682 (239); Salisbury 147 | 351 | 123 | 342 (318); Shrewsbury 376 | 474 | 337 | 474 (423); Stamford 128 | 173 | 138 | 220 (299); Stein 147 | 525 | 147 | 508 (291); Tabor 473 | 583 | 675 | 583 (315); Totnes 256 | 540 | 256 | 545 (74); York 199 | 117 | 212 | 136 (195).
What it shows: founding fixes the planted sites' nuclei (Krumlov, Prachatice, Ludlow into 150 m; church 18-110 m at the organic sites Stein, Totnes, Stamford) but G6b stays red where the sim's town does not grow round the seat: KutnaHora (organic, lord seat 176 m out), Totnes/Stein (the lord's seat, not touched at organic sites, 320-350 m out); with flood on, Ludlow's fixed seat at the box edge (-700, 634) is 940 m from the town. The market offset did not close: founding leaves the offset where S9b2 had it (Krumlov and Tabor worse), flood pushes it out, and the joint choice is dominated by the seat desire (revenue 0.05 at Ludlow, 0.64-0.76 at Prachatice/Salisbury).
Not shown: sensitivity to w_rev/reach_len; seat-only vs market-only effect; renders; the organic lord's seat; G3 reasons (unchanged 0/4, evaluable sites too few); pool run once.
Recommendation: keep `[founding]` for the planted-seat fix (G6b 6 -> 8 alone), not as a gate lever; keep flood only with a market location that is not worse (G1a falls with it). v3 fails, so per the fail rule outline (c) is expanded by amendment. Files worth keeping: actors.jl `found!`, drivers.jl `FOUNDING`, trade.jl `cellvals`, out/S9d/compare.py, run.sh, chain.sh.

## S10a
Question (amendment 54): per-site box `half`, m2pp by size class, G3 report-only, v4 pass rule. No model change.
- **half** (m): Ludlow 1100, Salisbury 1500, York 2200, Shrewsbury 1600, Stamford 1200, Totnes 1000, Krumlov 1100, Tabor 1300, Prachatice 1000, KutnaHora 1300, SteinamRhein 800 (all old 800); pool Beverley 1300, Richmond/Telc/Freistadt 1000. Origin is 500-700 m inside every box (half - 300 >= 500). Site JSON `half_m`; extracts `scratch/osm-ref/<site>-bh.osm` (half + 100 m square around the unchanged box_center; originals in `../realdata/out/S10a/orig/`); DEM windows rebuilt per `half_m` (ref/dem.py).
- **Entries / crossings / ring: unchanged at every site** (ring = min(1.5 x built radius, extract edge - 10) is already set by the 600 m-clipped built radius, <= 846 m; old extract was never the binding limit). Only water and the box grow. Consequence to note: for York (r_1930 1.6 km) the 17 entries sit on a ring at 846 m, i.e. well inside the 2200 m box, not at its edge. Nulls old -> new identical (rounding only, Totnes ray 76.4 -> 72.9): out/S10a/nulls.tsv.
- **Code:** `HALF`, `NM`, `BOX`, `GN`, `GC` (Society) and `N`, `CS` (Traffic, Actors, Trade) are typed non-const globals set per process by `set_half!` (called from `load_site`; hooks in `HALF_HOOKS`). Cell sizes stay 4 m / 8 m, so grids grow (York N = 550). Per-process, one site at a time (workers are processes). gate.jl `gate_disc` reads the site's own half. Regression: SteinamRhein (half 800) seed 1 market offset 503 m = S9d.
- **gate.jl / params:** `[gate] m2pp_{eng_s 140, eng_m 120, eng_l 100, boh_s 120, boh_l 100}` [I] (classes: eng < 10k, < 30k, else; boh < 8k, else; by 1930 population); G3 stays computed, `sitepass` no longer reads it.
- **Timing, 1 seed, committed params (founding + flood):** Ludlow (1100, N 275) 0.9 min; Shrewsbury (1600, N 400) 2.9 min; SteinamRhein (800) 0.7 min; **York (2200, N 550, P 84k): not finished at the 590 s deadline (> 9.8 min)**. The dev batch is now bounded by York (batch.sh has `timeout 590`; York needs its own batch and a larger deadline or a speed-up). Cost driver not profiled.
- **S9d "both" re-scored under v4** (table level, out/S10a/rescore_v4.tsv; the box change is not in it, needs a rerun at S10b): sites passing 1/11 under the S9d rule, 1/11 with G3 dropped alone, 1/11 with new m2pp alone, 1/11 both (York only). G3 never was the only failing gate; no site changes status. New m2pp moves G2 ratios from 0.70-1.07 to 0.73-1.36 (Shrewsbury 0.78 -> 1.17, York 0.91 -> 1.36, Salisbury 0.82 -> 1.02), all inside 0.5-2.0.
- **G2 at the note's band edges** (densest / sparsest end of each class range): ratio 1.04-1.95 / 0.48-0.97; fails (< 0.5) only at the sparse edge for Ludlow and Totnes (0.48); nothing exceeds 2.0 (York 1.95 at its dense edge).
- Not shown: any sim result with the larger boxes (S10b). Promote if chosen: make_sites.py `make_half`, `set_half!` and the typed globals, `gate_m2pp`, dem.py change.

## S-M1 — location targets outside the sets (amendment 55)
Question: measurable ranges for market height above the river and castle-to-market distance from >= 6 non-dev, non-pool towns. Full method, table and drops: docs/research/sim-society-location-targets.md; data out/S-M1/{sel,results}.tsv; scripts out/S-M1/{fetch_osm,fetch_extra,measure}.py (rerun identical, md5 checked twice).
Height above river (m), n = 8 (Worcester, Warwick, Durham, Bridgnorth, Hereford, Gloucester, Chester, Pisek): min -3.8, median 12.2, max 46.4. Distance castle-to-market (m), n = 8 (Warwick, Bridgnorth, Pisek, Domazlice, Alnwick, Knaresborough, Pontefract, Conwy): min 97, median 306, max 685. Both targets stand (>= 6). Tag [M-S-M1].
Dropped: Bath, Arundel, Launceston (no market place in OSM), Zatec (no castle), Policka (fetch failed), Domazlice height (no river within 600 m).
Not shown: weak market picks at Worcester, Chester, Hereford (streets or a modern hall); DSM, not terrain; planted-ness from recall.

## S10a2
Question (amendment 55): York seed 1 in <= 3 min, outputs byte-identical. Result: **not reached; York 5.6 min** (was > 9.8, unfinished at 590 s). WIP.
- Minutes, 1 seed: York > 9.8 -> 5.6 (measured, before the last two heap micro-edits); Shrewsbury 2.9 -> 1.65; Ludlow 0.94 -> 0.83; SteinamRhein 0.70 -> 0.66. Ludlow/Steinam are compile/setup bound.
- Hot spots (profile, out/S10a2/prof-*.txt): (1) Trade.field: one Dijkstra per demand block and supply source per tick (~35-55%). Change: cost matrix built once per T, padded matrix, parallel-array heap, no prev, search stops once every route cell (the only cells read) is final, one Dijkstra per distinct source cell (traffic.jl `costmat`, `padcost`, `dijk_d`; trade.jl `field(need=)`). (2) landvalue.jl `parcel_geo` brute force parcels x samples (~30% of York): 30 m hash, ring search with lower bound for nd, +-1 cells for the front class, lowest-index tie-break. (3) Traffic.tstep! entry/nuclei Dijkstras (~12%): cost matrix shared, own heap (`dijk`).
- Identity: Ludlow and SteinamRhein seed 1 md5 identical (8b5d2d39..., 9c9108d1...; final code). Shrewsbury before/after not compared. York: per-tick hash of T, R1 and review result (out/S10a2/trace.jl) identical for the 25 ticks the old code reaches in 590 s (to ~1700); full York output not compared (old can't finish). The last edit (key-only heap, unrolled relax) verified on Ludlow/Steinam/Shrewsbury only, York not re-timed.
- Remaining: field Dijkstras (~100+ blocks x ticks at N 550) still dominate; exact options left: shared Dijkstra between review and next tstep (same T), IDs-free bucket heap, early-stop per source by need-cell radius. Orchestrator: York to CI (or accept ~5 min as its own batch).
- Batch plan (not run): dev 11 x 10 seeds at 4 workers; York 5 min/seed => 10 seeds = 50 CPU-min: split into 4 York batches (3,3,2,2 seeds, each <= ~8 min of wall on 4 workers w/ timeout 590 tight: use 2-3 seeds each); Shrewsbury 1.7 min => 10 seeds one batch of ~5 min; Salisbury/Stamford/KutnaHora/Tabor ~1 min => 4 sites per batch; rest in one batch. Unmeasured, estimate.

## S10b
Question (amendment 54): pre-mechanism record on the new boxes (founding + flood, committed params), gate v4, dev 11 x 10 seeds; `[flood]` c_trade / c_route split.
- **Change:** params only: `c_trade` and `c_route` were already separate constants (values 0.5 / 1.0 unchanged); both now tagged "to be calibrated (S10h)". trade.jl untouched (code files 0).
- **Gate v4 (pass/evaluable, 11 dev sites, out/S10b/gate_all.tsv, gate_summary.txt) vs S9d "both" (old boxes, S9d rule):** G1a 1/11 (2), G1c 5/11 (4), G2 11/11 (11), G3 2/4 report-only (0/4), G4 7/11 (9), G5 2/5 (6/6), G6a 10/11 (11), G6b 4/11 (6), G6c 8/10 (8/10), whole site **0/11** (1, York). Passes: G1a York only; G2 everywhere under the new m2pp. G5 evaluable at 5 sites (was 6). Larger boxes + v4 did not help the gate; G5 and G6b fell.
- **Market offset from the real market, m (null):** Krumlov 429 (156); KutnaHora 223 (143); Ludlow 419 (233); Prachatice 679 (239); Salisbury 449 (318); Shrewsbury 488 (423); Stamford 323 (299); Stein 508 (291); Tabor 909 (315); Totnes 166 (74); York 129 (195). Offset not closed.
- **Market height above nearest water, m (median of 10 seeds; origin | sim; out/S10b/height_on.tsv; S9c on, old boxes in brackets):** Krumlov 17.2 | 9.2 [13.6]; KutnaHora 25.2 | 11.8 [33.8]; Ludlow 29.0 | 7.6 [8.4]; Prachatice 8.6 | NaN (no water within 600 m of the sim market; [3.4]); Salisbury 4.2 | 2.1 [1.5]; Shrewsbury 27.1 | 9.1 [10.4]; Stamford 11.3 | 14.8 [15.4]; Stein 11.9 | 19.0 [19.0]; Tabor 37.4 | 21.5 [29.8]; Totnes 13.8 | 4.7 [10.7]; York 2.9 | 14.7 [16.6]. Sim sits below the real height at 7 of 11 (lifting weaker than S9c on 6 of those).
- **Determinism:** batch A (Ludlow, Krumlov, KutnaHora, 30 jobs) run twice: results identical in every field but wall time (out/S10b/cmpA.jl; the .jls differ in bytes by the time field and NaN).
- **Batch minutes (4 workers):** A 7.6 / 8.4 (second run). Final batches: York seed k plus seed k of the other seven small sites: Y1 7.5, Y2 8.9, Y4 9.0, Y5 8.3, Y8 9.1, Y9 9.1. **Y3, Y6, Y7, Y10 hit the 590 s timeout** (York seed with 7 other jobs on 4 workers, > 9.8 min); rerun as York alone (YY3 7.3, YY6 7.5, YY7 6.9, YY10 6.9 min) plus the other seven sites' seeds in two batches (R3 = seeds 3,6: 6.1; R7 = seeds 7,10: 6.2). So York alone is 7-7.5 min per seed here, not 5.6 (four workers started, setup included). Every kept batch <= 10 min; York + others is too tight, York alone is the safe batch.
- **Deviation from the card note:** Shrewsbury was not in its own batch; it ran in the York-seed batches (York occupies one worker for ~7 min, the other three have room). Batches were per-seed rather than per-site, merged by out/S10b/merge.jl from serialized per-seed results (run.jl, chain.sh JOBS=Site:seed,...), since the gate needs all 10 seeds of a site.
- Not shown: pool; which constant does the lifting; why G5/G6b fell (box change vs rule change not separated).

## S10a3
Question (amendment 56): York seed 1 <= 3 min, every output byte-identical to S10b. Result: **not reached; York 4.2 min** (4 jobs running at once on 4 cores). Identical on all four sites.
- Identity (md5 of out/S10a3/ident.jl fields: hist, mkt, moff, ops, mlog, choices, manor, csite, vshare, snapd, rent, devmax, off_ec, tr; wall time excluded; not cmpA.jl): Ludlow 8b5d2d39..., SteinamRhein 9c9108d1..., Shrewsbury 41e1aed2..., York 135b913d... identical base (S10b code) vs final.
- Minutes, 1 seed, 4 jobs concurrent (before -> after): York 6.48 -> 4.21; Shrewsbury 2.55 -> 1.92; Ludlow 1.51 -> 1.30; SteinamRhein 1.25 -> 1.14. A York-alone run re-checked md5 (same) but its time was not captured (about 4 min or a little less).
- Changes (traffic.jl, trade.jl): (1) `dijk_d` is a Dial bucket queue (width 0.99 x least edge cost, circular buckets, stale-skip as the heap) - same dist at every popped cell, so exact. (2) `tstep!` uses the same full Dial search per source and `addpath_d!` recovers prev as the first-popped (dist, id) neighbour with exactly equal relaxation, replacing `dijk`'s prev array (md5 identical; the argument is order-of-pop exactness, ties broken as in `dijk`). (3) cost matrix padded once per tstep. Not done: sharing a Dijkstra between review and the next tstep (only a few supply sources overlap; the ~100 demand blocks dominate and are not shared).
- Remaining York time (Shrewsbury profile, out/S10a3/prof-Shrewsbury.txt): `parcel_geo` (landvalue.jl, Dict-of-tuples grid lookups, ~15-25%) and `world!`, outside the two-file limit; a dense grid array there is exact and probably the next 0.5-1 min. Field Dijkstras stay ~20%.
- Batch plan (every batch <= 10 min, 4 workers): York alone is about 4-4.5 min, so a York seed plus its seed of the other seven small sites in one batch (S10b's Y-batches took 7.5-9.1 min with the old code, y3/6/7/10 timed out) should now fit about 6-7 min; ten such batches, or York alone in batches of up to 2 seeds per worker. Unmeasured; chain.sh (out/S10b/chain.sh, 590 s timeout) unchanged.

## S10c
Question (amendment 54): `[nuclei_lv]` seat and church terms in land value; trio (Ludlow, Prachatice, SteinamRhein) x seeds 1-3, on vs off. Plots: out/S10c/index.html (profiles.svg).
- **Change:** src/society.jl `values!` (+ `nucterm`), params.toml `[nuclei_lv]`. Land value x (1 + w_agg A + Σ_k w_k exp(-d_k/L_k)), seat = manor/castle, church = csite. Switch set by out/S10c/job.jl. No S-R4 value for a land-value premium exists, so all four constants are "to be calibrated (S10h)": w_seat [0.4,0.35,0.2,0,0] L 200 m; w_church [0.3,0.25,0.2,0.2,0.2] L 150 m.
- **Limits:** d_route = 1.2 x Euclid (as node2 and agglo); land value is one scalar per parcel, so band weights are mixed by the current household share per band (the allocation ranks bands on that single value). The "close" has no actor in the sim: folded into the church term.
- **Peak ratio to the agglomeration term (peak 0.8):** band-1 seat+church where both overlap: 0.58 (SteinamRhein), 0.75 (Ludlow), 0.82 (Prachatice; seat and church together can reach 0.7 = 0.875 of 0.8 where they overlap; measured from out/S10c/summary.tsv). Household-share-mixed peak: 0.29-0.35 (top bands are 12 % of households).
- **Profiles (out/S10c/summary.tsv, term as fraction of base value, seed 1):** mixed term at the nucleus 0.115-0.25, at 200 m 0.08-0.10, at 400 m 0.024-0.029; it decays monotonically with route distance at both dates (scatter in the plot).
- **G6b-style nucleus-to-town distance** (m, first snapshot with an urban core, per seed, off -> on; out/S10c/g6b.tsv): dm: Ludlow 1177/1012/1200 unchanged; Prachatice 0/257/0 -> 0/30/0; Stein 110/961/247 unchanged. dc: Ludlow 1155/999/1429 unchanged; Prachatice 9/277/83 -> 9/10/10; Stein 87/69/13 -> 54/69/13. Medians off -> on: dm Ludlow 1177 -> 1177, Prachatice 0 -> 0, Stein 247 -> 247; dc Ludlow 1155 -> 1155, Prachatice 83 -> 10, Stein 69 -> 54. Ludlow's core forms ~1 km from manor and church in 1150 and the term does not pull it (reported, not gated).
- **Determinism:** trio x 3 seeds, on, run twice (tags A, B): all 9 id files byte-identical (hist, mkt, manor, csite, ops, vshare, g6 and land-value capture at 1350, 1850).
- **Not shown:** effect at calibrated constants; per-band land value; true route distance; why Ludlow ignores the nuclei (core forms before the term has any households to follow, 1150).

## S10d1
Question (amendment 54): `[nuclei_hh]` on: retinue, garrison and clergy live at the nuclei and spend at the market; trio x seeds 1-3, on vs off. Table: out/S10d1/summary.tsv.
- **Change:** src/society.jl (`nuc!`, array `nhh`, demand entries in `tick!`, record `nrec`), src/gate.jl (`g6cap` takes `nhh`), params.toml `[nuclei_hh]`. Switch set by out/S10d1/job.jl. Persons (S-R4 section 1) become households via band_share x band size and sit round-robin on the 6 nearest dry parcels to the seat (castle part) and to the church site (priest band 2, chaplains band 3), from the placement date. They feed `Trade.blocks` through the same demand list as `hh`; trade.jl is unchanged.
- **Counts vs S-R4 (persons; hh in brackets):** 1350 Ludlow (large castle) 134 (30), S-R4 large 50-200 + clergy: in range; Prachatice 32 (7) and Stein 32 (7), ordinary castle 10-30 + 3 clergy persons per priest/chaplain: castle part 20, total slightly above 30 because of clergy and rounding. 1850: Ludlow and Stein 18.5 (4) = England caretaker 1-3 hh + curate; Prachatice 27.6 (6) = estate staff 10-30 + clergy. All inside S-R4 ranges (castle rank per site is an input, `large_sites`, [proxy]).
- **Spending share of the market's demand (spend weights 13/4/2/1/0.43):** 1350 Ludlow 10.9 %, Prachatice 1.9 %, Stein 3.6 %; 1850 Ludlow 0.4 %, Prachatice 0.6 %, Stein 1.3 %. Identical across seeds (the count is a function of site and year).
- **G6b:** `g6cap` counts only parcels holding town households; nuclei households live in `nhh`, so a nucleus alone cannot form the "urban core". It also records `nucparc`, the parcels that would have been counted at 1850 had nuclei households been included: 3-9 per run (out/S10d1/summary.tsv), against the core threshold of 10 urban parcels, i.e. G6b would otherwise be near-trivially passed on a nucleus. dm off -> on unchanged at 1350 and 1850 for all 9 runs.
- **Trio market offset from the origin, final market, off -> on:** unchanged for all 9 runs (Ludlow 333/361/428, Prachatice 661/697/774, Stein 503/542/359 m). Nuclei demand (<= 11 % of spend at 1350, <= 1.3 % at 1850) does not move the market.
- **Determinism:** trio x 3 seeds, on, twice (A, B): all 9 id files byte-identical.
- **Limits / not shown:** households are held apart from `hh`, so the driver identity (households sum to the driver) is untouched but nuclei persons are on top of it (<= 134 persons on 1500+); they occupy no capacity and do not make parcels urban; cathedral close and abbey (S-R4 150-350 / 50-200 persons) have no nucleus in the sim and are not housed; band shares of a castle community are [proxy]; the market offset is the final (1930) market, not tracked per year.

## S10d2
Question (amendment 54): `[hinterland]` on: rural households of the market area buy and sell at the entries; trio x seeds 1-3, on vs off (nuclei_hh on in both). Table: out/S10d2/summary.tsv.
- **Change:** src/trade.jl (`rural_total`, `rural_dem`, `fields`; `YR`, `RLOG`), params.toml `[hinterland]`, plus one line in src/society.jl (`Trade.YR[] = y`, because trade.jl had no year; this exceeds the card's "code <= 1" file). Rural hh = persons/km2 (England table, Bohemia x 0.76) x rural share / 4.75 x pi R^2 with R = 10 km x (pop/2000)^0.25 clipped 5-25 km (S-R4), x commercial fraction (10/20/25/35/50 % S-R4 proxy) x spend weight 1.0 (band 4). Split across entries by `ts.ew` (road class, input data), as demand blocks at the entry points (through `Trade.blocks`) and as extra supply weight `sup_k` x rural spend at the entry cells.
- **Rural share of the market's spending (rural / (rural + town)), identical across seeds:** Ludlow 1300 0.40, 1500 0.29, 1700 0.42, 1850 0.59 (1100 not placed yet); Prachatice 0.20 / 0.33 / 0.20 / 0.39 / 0.54 (1100/1300/1500/1700/1850); Stein 0.21 / 0.47 / 0.32 / 0.57 / 0.73. S-R4 has **no range**: rural turnover share was dropped as a target (the 10-50 % commercial fractions are stand-ins). Gap reported, not fitted. The 1500 dip is the fall of the commercial/density knots against growing towns.
- **Trio market offset from the origin, off -> on (seed mean; seed sd):** Ludlow 374 -> 405 (49 -> 39); Prachatice 711 -> 711 (58 -> 58); Stein 468 -> 507 (97 -> 168). The market moved in 3 of 9 runs (Ludlow s1 104 m, Stein s1 159 m and s3 341 m), unchanged in 6. Moves go both ways (Stein s3 359 -> 324 m from the origin). Entries are on the ring of the box, so rural demand pulls the peak toward the entries, not toward the origin.
- **Determinism:** trio x 3 seeds, on, twice (A, B): all 9 id files byte-identical.
- **Limits:** the split uses entry weight only (main 1.5 / other 1), no per-entry catchment; one radius for the whole site; rural supply constant `sup_k` is a proxy; the share is the demand side of Trade's weights, not a goods-flow turnover; hinterland towns beyond the box are not modelled.

## S10e1
Question (amendment 54): `[money] instrument`: rent and build cost per parcel and generation from band budgets, logged only. Trio x seeds 1-3, on vs off (nuclei_hh and hinterland on in both). Logs: out/S10e1/money-par-SITE-SEED.tsv (per urban-fabric parcel: hh, rent/hh, rent share, binding limit, conversion/subdivision event, new hh, build cost), money-band-*.tsv (per band: rent, income, share); summary.txt (summary.py).
- **Change:** src/drivers.jl (`MLOG`, `income_b`, `build_m2`), src/society.jl (one logging block before ageing, plus `kprev`; reads state only), params.toml `[money]`. Rent per hh = yield (8 % of build cost) x build cost/m2 (4 % of band-3 income) x (lv/median lv)^0.5 x 10 m2/person x persons; budgets = King 1688 incomes 200/60/30/15/6.5 GBP. All [proxy] except the incomes and S-R4's 2-6 % cost/income.
- **Check trio:** 9 of 9 runs: core outputs (nrec, hist, market, manor, church, ops, vshare, per-snapshot g6 and centroid) byte-identical on vs off (cmp). Per-site logs present.
- **1850 housing share of budget, bands 1..5 (seed pooled), vs S-R4 8-15 % (one range):** Ludlow 4.7 / 11.6 / 16.8 / 26.0 / 63.4 %; Prachatice 4.1 / 10.3 / 15.3 / 24.6 / 55.6 %; Stein 3.9 / 10.1 / 15.8 / 26.5 / 57.8 %. Bands 1-2 under or inside, band 3 slightly over, bands 4-5 far over: floor area grows x2 from poor to top (size 3.6 to 7) but income x31, so a single per-m2 rate cannot give a flat share. Reported, not fitted (this is the S10h job, or a band-specific floor and quality term).
- **Binding at 1850, urban parcels (use urban):** cap binds first Ludlow 12 %, Prachatice 4 %, Stein 0 %; budget binds first 88 / 96 / 98 % (a parcel is budget-bound if any household's rent share exceeds the 25 % ceiling; every such parcel holds band-5 households). The 1350 shares are similar (budget 76-89 %). The budget-bind share is mostly the band-5 miscalibration above, so it is not yet a finding about the cap.
- **Build cost:** logged per conversion and subdivision event (cost = new hh x mean persons x 10 m2 x cost/m2); a small house of 45 m2 costs 1.8 GBP x ... = about 1.5 years of band-3 income by construction (4 % x 45 m2 x income).
- **Limits:** rent has no vacancy or landlord share; shares are outcomes of proxies, not matched; real income flat over eras; ceiling is one constant; subdivision is detected as hh growth on an already occupied parcel (k up), not as a plot split.

## S10e2
Question (amendments 54, 57): rent per band = rate(lv) x floor_b x q_b (research table, `[money] floor_b`, `q_b`, per era, [I] "to be calibrated (S10h)"); `instrument` logs it, `bind` makes the band budget (rent <= 25 % of income) and parcel floor the limits. Trio x seeds 1-3, modes off / inst / bind. Runs: out/S10e2/job.jl (SITE SEED off|inst|bind), run.sh, summary.py -> summary.txt; logs money-par-MODE-*.tsv, money-band-MODE-*.tsv. Bands numbered as in the sim: b1 top .. b5 poorest (research B5..B1).
- **Change:** src/society.jl (rent per band, bind allocation, log), src/drivers.jl (`floor_q`), src/actors.jl (shares.tsv only if `S6_OUT` set), params.toml. yield 0.08 -> 0.04 so b5 pays ~14.8 % at median lv (research: B1 14-15 %). Bind: built floor of a parcel = area x (urban + garden_cap x garden) x cover 0.10 x storeys, storeys = 1 + max(0, yield x rel_lv x payback 40 y - 1)/storey_cost 1.0 (landowner adds a storey while rent over the payback covers its build cost); `cover`, `payback`, `storey_cost` are [proxy], new. Safety ceiling = 2 x `[density] max` x 10 m2/person of floor, logged as bind "ceiling". Households take floor_b from the parcel; slots (hh counts) no longer limit in bind. `min_ratio`, `garden_cap` tagged "to be calibrated (S10h)"; in bind `min_ratio` is unused and `max` only the ceiling.
- **Core outputs:** inst vs off byte-identical in 9/9 runs. Bind rerun (Stein 1) byte-identical (res, par, band logs); the other 8 runs were run once.
- **1850 housing share b1..b5 (pooled over 3 seeds; S-R4 8-15 %):**
  - inst: Ludlow 15.0 / 20.0 / 16.3 / 13.6 / 17.5; Prachatice 12.9 / 17.3 / 14.5 / 12.6 / 15.1; Stein 12.4 / 17.4 / 15.3 / 13.8 / 15.9.
  - bind: Ludlow 13.4 / 17.4 / 15.2 / 13.3 / 16.4; Prachatice 12.5 / 16.5 / 14.3 / 12.9 / 15.8; Stein 12.6 / 16.5 / 14.3 / 13.0 / 16.2.
  - The share is now roughly flat (was 4 to 63 % in S10e1). b2 is above 15 % in every run (its income 60 vs the research ratio, floor 160 m2 x 1.25) and b5 sits 15-17 % because the (lv/median)^0.5 factor averages above 1 on occupied parcels. 1350 (bind): b1 6-7, b2-b4 9-11, b5 13-14 %. All [I] stand-ins for S10h.
- **Persons/ha (gross over urban-use parcel area, pooled seeds), bind:** 1350 Ludlow 116, Prachatice 98, Stein 104; 1500 106 / 79 / 88; 1850 81 / 74 / 83. Envelope: 75-250 medieval (S-R4), Bohemia core 1869-1900 170-320. 1350-1500 inside; **1850 falls to 74-83 and sits below the 170-320 core envelope** (the figure is gross over whole parcels; no gross 1850 England range exists). Density falls with era because floor per household rises x2 (150 -> 300 m2 top) while cover x storeys has no era term; inst (old cap): 75 / 87 / 132 for Ludlow. Reported, not fitted.
- **Ceiling bind (1850):** 0 % of urban parcels at all three sites (bind). Rent over the payback never lifts storeys near 2 x max. The ceiling is idle; the binding limit is "floor" (parcel full) on 100 % of parcels at 1850. No site above 5 %. In inst the old cap binds on 89-100 % (budget 11 % at Ludlow).
- **Priced out (bind, 3 seeds summed, hh per generation at the snapshot):** 1850 b5 Ludlow 54, Prachatice 33, Stein 0; b1-b4 none anywhere. Poor households are the only ones priced out: parcels where rate x 20 m2 > 25 % of 6.5 GBP (about > 2.9 x median lv) exclude b5. Finding: the top-lv core is closed to the poorest band at Ludlow and Prachatice; the card's "bands 4-5" are b4 (never) and b5 (yes, two of three sites).
- **Unplaced (floor ran out), b5 1850:** Ludlow 140, Prachatice 147, Stein 72 (about 8-10 % of b5; includes the priced-out ones). They leave the box (`over`), counted at the mean household. Population vs anchors: devmax (max |persons - driver| / driver over generations) 1.2-7.6 % across the nine bind runs (Ludlow seed 2 7.6 %); not re-compared with before-values here.
- **Limits:** rent has no vacancy or landlord share; priced-out poor do not subdivide down (research: 1850 court effect); no era term in storeys, so no rising density; rate normalised on the previous urban set (median lv of urban + garden parcels), a [proxy]; income vs research ratios differ (sim 200/60/30/15/6.5 vs 31 : 13 : 6 : 2.5 : 1); bind is ~2x slower (~55 s a run).
- **Batched for the amendment:** 1850 persons/ha is below the Bohemian envelope; cover x storeys needs an era term (building technique, [S10h]); b2 share above 15 %.

## S10f — inherited cores and several churches (amendment 54)
Switch `[old_core] on` (default off); `extra_churches!` in src/actors.jl, hook in src/society.jl at the 1100 placement. Runs: out/S10f/ (run.sh, job.jl, res-*, run1.log, run2.log).
- Rule: n = clamp(round(P/500), 2, 8) churches; the first is the existing nucleus church; each further one is a peasant parcel taking the organic church utility (dryness, prominence, wc, plus household demand x (1 - catchment of churches already placed, 200 m)), one at a time.
- Churches per site (all seeds 1-3): Stamford (P 1000) 2, Totnes (500) 2, Steinam Rhein (250) 2 (clamped at n_min; so the P/500 rule gives only 2 at these sizes: York-size 8 not exercised, York/Shrewsbury not run).
- Core size vs 1100 population (urban m2, seeds 1-3, on): Stamford 40.1k/37.5k/36.9k for 1000 people (~37-40 m2/head); Totnes 21.4k/?/26.3k for 500 (~43-53); Steinam Rhein 10.6k/10.7k/10.4k for 250 (~42). The core is the same 1100 urban seed as before; `inbox` changed slightly (e.g. Stamford 1: 975 -> 972) because the extra church takes a parcel; Totnes 3 identical in 1100 row.
- Market seed spread off -> on: unchanged (markets identical for all 9 runs; spread e.g. Stamford x from -284 to 356 both ways). The extra churches do not feed back into the market choice.
- Done-check: Ludlow (not a town at 1100, P=0) off vs on byte-identical (cmp); Totnes 3 on run twice byte-identical.
- Not shown: no render/gallery made; the church positions are only in the ops log. The "core" is not yet a distinct set of urban parcels beyond what the sim already seeds; this card only adds churches. York (8 churches) and Shrewsbury not run (slow; 170 s per job).
- Addendum (runner, 2026-12-18): Shrewsbury (P 2000 at 1100) and York (P 8500), seeds 1-3, off/on, all exit 0. Extra churches on: Shrewsbury 3 (4 in all), York 7 (8 in all, the n_max clamp); off 0. 1100 population identical off/on. Market identical off vs on in 5/6 runs; Shrewsbury seed 1 jumps ~1.07 km ((316, 268) → (-748, 92)), so the churches CAN feed back into the market: the "no feedback" line above holds only for the 1-church-extra sites. Off-run market spread across seeds: Shrewsbury x -708..316, York x -412..-68 / y -212..460. Wall time per job: Shrewsbury 101-124 s, York ~246-286 s.

## S10g — calibration targets measured in the sim (amendment 54)

Script `targets.jl` (`run TAG i0:i1|jobs ...`, `report`); outputs `out/S10g/targets.tsv`, `out/S10g/free.tsv`, raw `out/S10g/runs/*.tsv`. All switches on (nuclei_lv, nuclei_hh, hinterland, old_core, money bind). Reads only sim outputs plus DEM/water mask at the sim market; no origin, built_extent_* or gate output.
Dev 11 x 3 seeds (33 runs; York in its own batches, 2+1 seeds, 4.8 and 4.0 min). Determinism: `report` run twice byte-identical; Ludlow, Totnes, Tabor seed 1 re-run, rows identical.

Targets in range before calibration (in / out / info-only, medians; "info" = no research range for that era or kind):
- persons_per_ha (gross, urban fabric): 168 in, 18 out, 87 info of 273. Out: 1850 Bohemian x9 plus 3 (sim 87-113 vs 170-320), 1250 x2, 1350 x1, 1550 x3. Median by year 184, 185, 146, 150, 131, 120, 102 (1150..1850): 1850 is flat vs the Bohemian target (batched earlier, S10e2).
- housing_share_1850: 86 in, 79 out of 165 (band range 0.08-0.15 one range for all bands). Out by band: b1 1, b2 33, b3 17, b4 1, b5 27. Median 0.149, so b2/b3 sit above 0.15, b5 below 0.08 or above (priced out).
- castle_persons 36/36 in (median 17). 
- market_height_m (river towns) 32/33 in.
- castle_market_m planted: 3 in, 9 out of 12 (range 97-685 m; the sim puts planted markets 840-1680 m from the castle: Ceske Krumlov, Ludlow, Salisbury, one Prachatice); organic 21 info only.
- population_vs_anchor (<= 10 %): 117/117 in. population_devmax (<= 5 %): 30/33 in. inbox_share_1930 (>= 95 %): 23/33 in.
- Dropped (no source, S-R4 sec 4): rural share of turnover, persons/ha by town size, England 1850 persons/ha (measured, info). Not measurable: close and abbey households (no such nucleus in the sim). N/A: market height of non-river towns.

Free constants (free.tsv, 66 rows): ledger 11, to-be-calibrated 8, [proxy] 41, by-eye 6. 52 swept +-50 % x 3 trio x seed 1 (jobs 1..315); 14 not swept with reason (world tables, driver dates, numerical windows). Moves = a target metric changes > 10 % of its range width between x0.5 and x1.5 (max over trio).
- Constrained (>= 1 target moved): 34 of 52. Strongest on persons/ha and housing share: money.cover, payback, storey_cost, yield, floor_b, q_b, build_frac, ceiling, occupancy, bands.size. Market/castle distance moved by flood.c_route, agglo.w_agg, dry_m and many that flip the market choice (d ~ 422 m = market jump).
- No target constrains (swept, 18): conversion.thr_urban, density.garden_cap, density.min_ratio, founding.n_seats, founding.w_rev, hinterland.sup_k, nuclei_hh.band_share, nuclei_hh.n_parcels, old_core.catch_len, trade.w_water, traffic.hard, traffic.tsat, uses.ind_share_1850, uses.ind_share_1930, uses.nox_share, view.decay_m, view.elev_floor, view.era_w. Uses and view constants are driven by no measured target (layer-4 uses/view are gate-judged); they stay tagged and counted.
- Caveats: money.q_b and money.build_frac give identical deltas (probably the same parameter path; check before S10h). castle_market_m and population_devmax deltas are dominated by discrete market jumps, so they are weak guides. Sensitivity is trio seed 1 only; plausible ranges are +-50 % of base, not research ranges.

## S10g2 — founding and market distance, inert constants (diagnostic, amendment 58)

Probe `out/S10g2/probe.jl` (wraps `Actors.found!` with a logging copy; no src change), logs `out/S10g2/{Ludlow,CeskyKrumlov,Salisbury,Prachatice,Prachatice-s2}.txt`. Seed 1 reproduces the S10g values exactly (1215 / 1416 / 1677 / 400 m). Note: Prachatice seed 1 is IN range (400 m); the out-of-range Prachatice is seed 2 (843 m), so I probed both.

Castle -> market distance (m), per snapshot era (full 25-yr series in the txt files; it changes only at the listed events):
| site (seed) | founding (placed) | later moves (year: cause) | 1930 | out? |
|---|---|---|---|---|
| Ludlow (1) | 1215 | none (hyst never met) | 1215 | founding |
| CeskyKrumlov (1) | 323 | 1375: 660 (traffic peak > 1.x hyst x current, 3 gens); 1775: 1416 (peak 672857 vs 341068) | 1416 | later moves |
| Salisbury (1) | 1631 (bishop seat is market-adjacent, 40 m) | 1325: 1731; 1700: 1677 (traffic reviews) | 1677 | founding, see below |
| Prachatice (1) | 294 | 1350: 400 | 400 | in range |
| Prachatice (2) | 279 | 1200: 400..., 1350: 391, 1850: 843 (traffic review) | 843 | later move (1850) |

Market leaves the castle: Ludlow and Salisbury at founding, CeskyKrumlov and Prachatice s2 by later traffic-peak moves (`Actors/Trade.review`, society.jl:237-239).
- Ludlow: seat is fixed (`fixed`, society.jl:274, castle 1075 < 1125). Route network at charter has no cell within 921 m of the castle; revenue term exp(-d/400) is 0.048 at the best (global-peak) cell, 0 within 400 m. The market is the trade peak, 1215 m off.
- Salisbury: kind is `planted_bishop`: the founder's seat is the BISHOP's (118,-65), market 40 m from it (revenue 0.696, a good joint choice). But the "castle" in `castle_market_m` is `r.manor` = the lord, chosen afterwards by `choose_nuclei!` from the lord's own desires (lord=0 for bishop, society.jl:276) at (-959,-1320), 1.6 km away. So the 1677 m is a measurement/model artefact: the lord is not tied to the founder's market. (Seed 2 gives 273 m by chance.)
- CeskyKrumlov: founding is in range (323 m); both later moves are traffic-peak moves to the through-route peak.

Constants:
- `founding.n_seats` (actors.jl:85): only the top-N seats by seat desire are weighed. Inert because (a) fixed seats (Ludlow, CK) use N=1 regardless; (b) unfixed, the winner is always among the top 3 by desire (Salisbury rank 2 of 12; Prachatice rank 1), so any N >= 3 (x0.5 = 6, x1.5 = 18) gives the same pick. Only N <= 2 would change anything.
- `founding.w_rev` (actors.jl:86,89, `v = u(i) + wr*rev`): for a fixed seat u is constant, so the argmax over market cells is unchanged by any w_rev > 0 (scale-invariant). For unfixed seats x0.5/x1.5 does not flip the seat (Prachatice: winner leads on desire and revenue; Salisbury: winner U margin 0.16 over runner-up, revenue gap 0.14). Inert by structure, not by wiring. It would matter only near w_rev ~ 0 or for ties.
- `money.q_b` (drivers.jl:119 -> society.jl:378 affordability, :402 rent log) and `money.build_frac` (drivers.jl:115 `build_m2` -> society.jl:314 bm2_, :373 `rate_i = yield*bm2*relf`): rent per household is `rate_i * floor_b * q_b` = yield*build_frac*income3*relf*floor_b*q_b. A uniform x f on either scales rent by f identically, hence identical deltas. They are one parameter path (product build_frac*q_b[b]); build_frac does not enter the build-cost side (`Fbuilt`/`sstor` use yield, payback, storey_cost only). Not a wiring bug; a redundancy. Per-band q_b still carries band shape.

Wiring fixes made: none (no constant is unread or read in place of another). No src changes, so no trio re-run needed.

Recommendation: (1) for planted_bishop, tie the lord/castle to the founder's market or measure market-to-bishop (model change, owner decision); (2) a founder with no route within reach (Ludlow) needs a founding network (market at the castle gate, or road built from the castle), not a constant; (3) freeze build_frac as the cost anchor and calibrate q_b shape only; drop w_rev/n_seats from sweeps or widen to w_rev in {0, 0.1}, n_seats in {1,2}.

## S10g3 — the founder lays a road to his market (amendment 58 doc fix)

Code: `Actors.road_field` (multi-source least-cost field from every route cell over `Traffic.costmat`; per open cell: joined route cell, road length, predecessor chain); `found!` maximises `u(i) + w_rev*(score(joined route cell)*exp(-d(gate,c)/reach_len) - road_cost*length)` over ALL open cells, hardens the winning road into `ts.T`/`ts.R1` and logs it in the founding line ("founder's road: L m, N cells hardened"). One-line change in society.jl (`found!(...; ts = ts)`). targets.jl: `castle_market_m` scored only for lay lords (bishop/organic = info). params: `road_cost` 0.0004 /m, `road_best`. free.tsv: 2 rows appended. Runs: `out/S10g3/run.jl`, logs `rb0.txt`, `rb1.txt`, `rb1b.txt`, `wrev.txt`. Seed 1 (Prachatice also seed 2). Organic sites untouched by construction (found! is planted-only; the road only mutates ts there).

| site | before (final, S10g2) | road_best 0 (nearest route by least cost) | road_best 1 (default) | founding road (rb1) | market at placement vs castle (rb1) |
|---|---|---|---|---|---|
| Ludlow s1 | 1215 | 1243 (market = route peak, road 0 m) | 1215 | 1313 m | ~100 m |
| CeskyKrumlov s1 | 1416 | 660 | 624 | 914 m | ~26 m |
| Salisbury s1 (info) | 1677 | 1713 | 1730 | 304 m (seat changes 490 -> 1007) | 7 m |
| Prachatice s1 | 400 | 423 | 444 | 929 m | ~2 m |
| Prachatice s2 | 843 | 479 | 479 | 468 m | ~23 m |

- road_best 0 does not bring the Ludlow market toward the castle: with road_cost 0.0004 the route cell nearest the castle has a low trade score, a 921 m road costs 0.37, so the best cell is the global trade peak on the route (0 m road). So variant 1 is the default (params.toml `road_best = 1`).
- With variant 1 the founding market IS at the castle at every planted site (placement 2-100 m), with a road of 0.3-1.3 km. But the reported (final) castle_market for Ludlow is still 1215 m: at the first review (1175) `Trade.review` sees through-traffic peak 4191 > 1.25 x 16 (the founder's market has no through traffic: the hardened road is a dead end) and moves the market to (424,472), the same peak as before. CeskyKrumlov/Prachatice are moved by the same review (1325 / 1150), so the final distance reflects the review, not founding. Founder's road does not stick as a market; this is the next lever (review hysteresis / the founder's road carrying a trade share), not a founding-choice issue. Not changed (out of card scope).
- Determinism: trio seed 1 plus both Prachatice runs run twice, castle_market and founding lines identical (rb1 vs rb1b).
- `w_rev` / `n_seats`: no longer inert for unfixed seats. Salisbury seat U 1.599 / 1.595 / 1.594 (near-tie of three), w_rev 0.5 keeps seat 1007, w_rev 1.5 flips it to 1020 (castle_market 1730 -> 1590, info only). For fixed seats (Ludlow, CK) w_rev stays scale-invariant (argmax over cells unchanged); the road term scales with it. n_seats not re-swept; with a three-way tie among the top 3 seats, N <= 3 could now matter (untested).
- Not shown: the effect of road_cost (single value; 0.0004 gives revenue costs 0.12-0.53, a large share of revenue 0.2-0.86); the 20-seed/dev-set effect (S10k2 on CI); the road's route geometry (not rendered).

## S10k1 — [safety] near the castle (switch, amendment 58)

Code: `[safety]` in params.toml (`on` or env `BURG_SAFETY=1`; g0 30, L 250, w_safety 0.004, class_w, era knots). `Trade.protection` = G/(G+30) x era x exp(-d/250) (Euclid distance to the manor, G = castle persons from [nuclei_hh]). society.jl: household band weights get `exp(w x class_w[b] x protection(parcel))` (class weights by sim band 1..5 = 1,1,0.6,0.2,0.2, i.e. the card's b5..b1 reversed; nuclei households are not allocated by desire so clergy/lord carry none); `Trade.review(...; safe=)` adds w x protection to the candidate's and the current market's normalised score (hysteresis and founder untouched). Gated on d.castle: Prachatice and Steinam Rhein have no castle (d.castle false), so the term is inert there; only Ludlow of the trio is exercised. Walls: not modelled (no wall object in the sim; logged in ops at the first safety year). Era: England table; Bohemia plateau 1.0 over 1250-1420, then 0.4/0.2/0.05.
- Off identical to pre-change: Ludlow s1 off sha 122dd4ba0f = pre-change (HEAD copy) 122dd4ba0f. On twice identical (Ludlow s1 sha d0d67cc878 twice). compare.jl on S10g targets.tsv against itself: all deltas 0.
- Safety vs garrison pull at the castle, 1300, Ludlow s1/s2/s3: garrison-demand pull 0.0031 / 0.0034 / 0.0042 of the max windowed trade score (the castle's trade score is 0.0004-0.0008 without the garrison, 0.0035-0.005 with); protection at the castle 0.64 (strength 0.8 x England era multiplier 0.8 at 1300, d = 0). So w x 0.64 <= 0.0031 gives w <= 0.0048; w_safety = 0.004 (term 0.0026). The "customers dominate" rule therefore caps the term at a negligible size: the castle is a tiny cell of the trade field, because the market sits 1.2 km away on the through-traffic peak.
- Trio x 3 seeds, off vs on (w 0.004): castle_market_m and housing share (mean of band shares 1850) identical to 4 digits in all 9 runs (Ludlow 1350/1232/1163 m, housing 0.159/0.153/0.148; Prachatice 654/874/829, 0.143/0.158/0.149; Steinam 139/1071/845, 0.1445/0.149/0.150). Where the market ends up: unchanged, at the through-traffic peak (Ludlow s1 (544,376)).
- Sensitivity, Ludlow s1 only (not a target): w 0.05 market unchanged (1350 m); w 0.3: 1349 m (moves 8 m); w 1.0: market jumps to (552,552), 1334 m, housing 0.1608, P1930in 5341 vs 5485 (households shift). Even w = 1.0 (200x the cap) does not pull the market to the castle: the hysteresis 1.25 x current at the peak and the castle score of 0.004 of max dominate.
- Not shown: dev-set effect (S10k2 on CI, both variants at current code); sites other than Ludlow with a castle (CeskyKrumlov, Totnes, York, Stamford, Shrewsbury have d.castle true); household-side effect at a w that large.
- Expect S10k2 to read OFF (planted castle_market delta ~0). The lever for castle_market is not safety under the "customers dominate" cap; it is the review hysteresis or the dead-end founder road (S10g3 note).

## S10m1 — a chartered market stays put (amendment 59, Alexey option A)

Code: `[charter]` in params.toml (on = true, rate 0.004 [I], era_w 3/1/0.3 before 1300 / 1300-1599 / from 1600, shock_kinds regex); society.jl (event test before `Trade.review`, ops lines `charter review` / `charter event`, `r.charter` counters, env `BURG_CHARTER`); trade.jl (`review(...; frozen)`: challenger logged, counter reset, no move). Event = keyed draw (stage 11, site, year) < rate x era, or a driver shock labelled fire/siege/conquest/capture/Swedes/Hussite/Thirty Years in the last 25 y. Plague/sickness shocks do not count. Wired: fire, war (siege, conquest, Hussite, TYW, Swedes, Lancastrian capture) and the random draw. Not wired (no driver): refounding, bridge/route change, flood, churchyard square; the random draw stands for them. free.tsv: 4 `charter.*` rows. Runs: out/S10m/ (job.jl, batch.sh, run_on.txt, run_off.txt, trio_s1.txt, id-*.txt).
Checks: off == pre-change (sha identical to the S10k pre job on Ludlow, Prachatice, SteinamRhein seed 1); on twice identical (Ludlow 1, Stein 1); no `market moved` line in any on run, and every review in an on run after the charter is a `charter review` (no event) or `charter event` line.

| run | castle_market off -> on (m) | moff1850 off -> on | on route in town off -> on | events (of gens) | moves on |
|---|---|---|---|---|---|
| Ludlow s1/2/3 | 1350/1232/1163 -> 103/103/70 | 399/314/451 -> 1203/1122/1226 | T,T,F -> F,F,F | 1/1/1 of 29 | 0 |
| Prachatice s1/2/3 | 654/874/829 -> 5/3/3 | 803/430/408 -> 973/997/965 | T,T,T -> T,F,T | 2/2/2 of 30 | 0 |
| SteinamRhein s1/2/3 | 139/1071/845 -> same | 503/543/369 -> same | F,T,F -> F,T,F | 0 of 30 | 0 |
| CeskyKrumlov s1 | 1416 -> 26 | 509 -> 931 | T -> F | 0 of 23 | 0 |
| Salisbury s1 (bishop, info) | 1730 -> 1419 | 458 -> 166 | T -> F | 0 of 24 | 0 |

Off made 0-2 moves per run (all by 1250); on made none. Events fired were all shocks (Prachatice 1425 Hussite and 1650 TYW; Ludlow 1475 Lancastrian capture); the keyed draw never fired in 11 runs. Every event generation showed challenger peak far above current (e.g. Ludlow 1475: 114772 vs 253) but `chal = 1`.

**Key finding: the market never moves with these settings.** `hyst_gens = 3` needs 3 consecutive passing generations; an event is one generation (shocks are 25-y wide, the random draw is rare), and a quiet generation resets the counter, so a move needs 3 event generations in a row. The switch therefore equals "market frozen at the charter choice". Planted castle_market_m falls into range (97-685 m) for Ludlow s1-3 (103, 103, 70 in range, was 1350/1232/1163), Prachatice (5, 3, 3: below 97, were 654-874 in range), CeskyKrumlov (26: below range). So the freeze overshoots on the Bohemian planted sites: the charter placement itself sits at the castle. Whether that fixes or breaks the target is S10m2's count; moff1850 for Ludlow and Prachatice grows (market stays at the old castle-side spot while the 1850 town centre is ~1 km away, offset 1.0-1.2 km) and on-route-in-town falls 6/9 -> 3/9 (trio). Stein am Rhein is unchanged (its market never moved).
Option for the card owner (not built): an event generation decides by the one-shot challenger rule (pk > hyst x cur, no 3-generation count). It would let the 1475/1650 events move a town whose 1850 centre drifted (peak/current 10-450x in every event shown). Needs Alexey's call: it changes the rule from "existing challenger rule decides" to a one-generation rule.
Not shown: dev-set effect (S10m2); rate sensitivity (the keyed draw never fired at 0.4 %, so the rate is untested).

## S10m1b — charter events decide one-shot, keyed draw only (amendment 59 doc fix)

Code: trade.jl `review(...; oneshot)`: in an event generation the market moves iff peak > hyst x current (score form with `safe`), `ts.chal` untouched; no event: as S10m1 (frozen). society.jl: event = keyed draw only (stage 11, site, year) < rate x era; shock trigger and `[charter] shock_kinds` removed (params.toml, free.tsv row dropped). Probe-only env `BURG_CHARTER_RATE` overrides rate. Ops line `charter event ... one-shot: peak X vs hyst x current Y: market moves|stays`. Runs: out/S10m/run_on_b.txt (trio 3 seeds, tag E), run_rate1.txt (tag R), id-*-E/R.txt.
Checks: off sha identical to pre-change (Ludlow 1 off 122dd4ba0f); on twice identical (Ludlow 1 on C/D 4f6e83c886); rate 1.0 moves the market (below).

| run | castle_market S10m1 -> S10m1b (m) | moff1850 | on route in town | events/gens | moves |
|---|---|---|---|---|---|
| Ludlow s1/2/3 | 103/103/70 -> 103/103/70 | 1203/1122/1226 same | F,F,F same | 0/29 each | 0 |
| Prachatice s1/2/3 | 5/3/3 -> 4.9/2.9/2.5 | 973/997/965 same | T,F,T same | 0/30 each | 0 |
| SteinamRhein s1/2/3 | 139/1071/845 same | same | F,T,F same | 0/30 | 0 |
| CeskyKrumlov s1 | 26 (S10m1; not rerun at default) | | | 0 (shock-free) | 0 |
| Salisbury s1 | 1419 (S10m1; not rerun at default) | | | 0 | 0 |

With the draw only (0.4 % x era), no event fired in the 9 trio runs, so default behaviour equals S10m1: market frozen at the charter choice; the earlier shock events (Ludlow 1475, Prachatice 1425/1650) are gone, so the one-shot rule has no chance to act at default. CeskyKrumlov/Salisbury were not rerun at default (they have no shocks wired in either; expected same as frozen).
Rate-1.0 probe (every generation an event): Ludlow s1 22 events, 2 moves (1150 first, castle_market 1342, moff1850 548, route T); Prachatice s1 22 events, 2 moves (1125 first, 822 m, moff 664); CeskyKrumlov 15 events/2 moves, Salisbury 15/2. Result equals the off (unfrozen) runs: moves happen by ~1250 (challenger 8236 vs 22 at 1150), so an event can move the market. At rate 1.0 later events stay (peak == current: the market already sits at the peak).
Not shown: rate calibration (S10h); realistic rate in a window where drift is large (events at 0.4 % almost never coincide with it, so the 1850 offset stays ~1 km).
S10m2 commands in out/S10m/README.md unchanged (BURG_CHARTER env still honoured).

## S10m2b — why CI charter-on equals off (run check, amendment 59 doc fix)

Question: CI run 50346817784 (headSha 4990b1f, S10m1b code) gave Ludlow castle_market 1215.3 m for both on and off; local S10m1b on gives 103 m.
Cause: not the env. The switch is read at society.jl:250 (`BURG_CHARTER` 0/1 overrides `[charter] on`), and the local run with the CI script line gives 102.6 m. The wrong number is the report: targets.jl:117 `base = unique(...)` keeps the first row per (site, seed, target, key) over `sort(readdir(runs))`. Committed stale files out/S10g/runs/d1_0.tsv and s_1.tsv hold Ludlow s1 castle_market 1215.33 (from an old run). A CI checkout has those files and the shard artifacts carry the whole runs dir, so the on and off shards both show 1215 and the m0/m1 rows never win. Locally the G3a/G3b/G3c/m0/m1 files are untracked, so the shadowing is different (local off 1350.3, which is the G3b/m0 value).

| run | castle_market Ludlow s1 (m) |
|---|---|
| CI on (out/S10m/on/targets.tsv, via report) | 1215.3 (stale d1_0.tsv row) |
| CI off (out/S10m/off/targets.tsv) | 1215.3 (same stale row) |
| local, CI command BURG_CHARTER=1, before the fix (run file m1_0_0.tsv, report would pick d1_0) | 102.6 (run itself) |
| local, BURG_CHARTER=0 | 1350.3 |
| local, report with fresh S10G_OUT on m1_0_0 only (after fix) | 102.6 (in range 97-685) |

Fix (wiring, 1 line): targets.jl:6 `OUT` reads env `S10G_OUT` (absolute or relative to spikes/M2/society). README (out/S10m/README.md) now sends both CI variants to a fresh out/S10m2 with `S10G_OUT`, and report with the same env; commit only targets.tsv and compare.txt. DECISIONS.md has the line.
Not fixed: out/S10m/on and off targets.tsv still hold the stale 1215 values (they are S10m2's history; S10m2 reruns in out/S10m2). The out/S10g runs dir still has the shadowing rows for any future default-path report.
Not shown: the CI rerun itself (ci-runner, same card, new out path, next step). The fix is verified locally only on the report path with one run file.

## S10a4
Question: does a dense `Matrix{Vector{Int}}` grid in `parcel_geo` (instead of the Dict of tuples) speed up York and the three small sites, with identical output?
- Result: **identical output, but no speed gain: slower.** Four md5 pairs equal (base4 vs a4, all four sites). Minutes (4 runs in parallel, base4 → a4): Ludlow 1.83 → 2.18, SteinamRhein 1.57 → 1.83, Shrewsbury 2.35 → 3.01, York 5.06 → 5.73.
- First attempt allocated an `Int[]` for every empty cell of the bounding box; the second shares one empty vector and allocates only occupied cells. Both were slower (first: Ludlow 2.08, York 5.59).
- Likely cause: the bounding box of the samples is mostly empty, and the 30 m cell count is large; the closure `cell(a,b)` with a bounds check per read also costs something. Not profiled further (card scope).
- Source reverted (`git checkout`). The patch is kept at out/S10a3/a4-dense-grid.patch for reference; do not promote it.
- Baseline note: Ludlow base4 md5 (9618cef9...) differs from the earlier fin2 md5 (8b5d2d39...). Not investigated; base4 and a4 are compared like-for-like, so the card's check is unaffected.
- Timing caveat: all runs were 4-way parallel, so minutes are noisy. York fin2 (solo-ish) was 4.21 min against 5.06 here.
- Recommendation: drop the dense-grid idea for parcel_geo. If the speed matters, profile the Dijkstra and world! parts first, not the grid lookups.

## S10h — calibration fit (CI, 3 passes)

constants 75: sourced 9, calibrated 32, proxy 34
nuclei land-value peak ratio (band 1, seat+church / w_agg): 0.875 -> 0.875
at range edge: none
loss 46.1463 -> 10.1270; out of range 121 -> 31 of 612 scored rows

```
target	n_scored	in_before	in_after
castle_market_m	9	2	2
castle_persons	36	36	36
housing_share_1850	165	83	165
inbox_share_1930	33	22	33
market_height_m	33	32	32
persons_per_ha	186	169	163
population_devmax	33	30	33
population_vs_anchor	117	117	117
total_loss	-	46.1463	10.1270
```
Largest moves (old -> new): density.occupancy 0.92 1.0 moved density.occupancy x1.25 | money.cover 0.1 0.125 moved money.cover x1.25 | money.lv_exp 0.5 0.375 moved money.lv_exp x0.75 | trade.sup_len 60.0 75.0 moved trade.sup_len x1.25 | money.yield 0.04 0.0325 moved money.yield x0.8125

- Final dev 11 x 3 on the calibrated params.toml, twice on CI at b84df22 (runs 50391240616, 50391260859, both success): 723 rows each, sorted rows byte-identical (out/S10h/final/rows.tsv). Pass 3 shards 7 and 25 failed at checkout (GitHub network error, no model run) and were rerun on the same SHA; all 69 pass-3 candidates complete.
- Fit-driver fix during the run (2c7225e): the centre fallback compared against the best point including this pass's singles, so pass-1 group winners were never combined; now it compares against the best before the pass. Pass 1 rescored.
- Note for CP-A-sim1: density.occupancy ended clamped at its 1.0 ceiling (0.92 x 1.25); `finish` reports "at range edge: none" because it does not count clamps. CI hours: 3 passes ~1 h wall each, ~32-34 job-hours per pass (fit.jl plan estimates).

## S10i — CP-A-sim1 v4 gate run on CI (facts only; verdict is the owner's)

Commands: out/S10i/README.md. Code and params unchanged from S10h (headSha d8e8079, the S10i commands commit).
CI runs (society.yml, all 12/12 jobs success): dev A 50392990284, dev B 50393018027, pool 50393043943.
Merged with out/S10i/merge.jl: dev A 110 rows (11 sites x 10 seeds), dev B 110 rows, pool 40 rows (4 sites x 10 seeds).

Identity: `cmp out/S10i/gate_A.tsv out/S10i/gate_B.tsv` identical (dev twice).

Gate tables: out/S10i/gate_A.tsv (dev), out/S10i/gate_P.tsv (pool); per-site market positions in out/S10i/mkt_{A,B,P}.tsv.
Pass / evaluable (dev, 11 sites | pool, 4 sites):

| gate | dev | pool |
|---|---|---|
| G1a | 1/11 | 0/4 |
| G1b | 1/11 | 0/4 |
| G1c | 3/11 | 0/4 |
| G2 | 11/11 | 4/4 |
| G3 | 2/4 (n/e 7) | 1/2 (n/e 2) |
| G4 | 9/11 | 3/4 |
| G5 | 1/4 (n/e 7) | 0/0 (n/e 4) |
| whole-site SITE_PASS | 0/11 | 0/4 |

G1c per site (med_seed_dist_m, pass if within gate): dev Prachatice 88.4 pass, Salisbury 147.5 pass, Shrewsbury 48.7 pass; Cesky Krumlov 1248.9, Kutna Hora 368.0, Ludlow 888.3, Stamford 294.4, Steinam Rhein 244.8, Tabor 753.2, Totnes 326.5, York 152.2 FAIL. Pool: Beverley 775.5, Freistadt 1116.1, Richmond 1324.7, Telc 284.1 all FAIL.
Shrewsbury (noted): G1c passes (48.7 m), G1a/G1b fail (med_off_m 486.0, null_ec_m 422.7), G6b fails (church_m 112.1 vs gate), SITE_PASS FAIL.

Renders (1850, seed 1, one per country, run locally with the render_s9e.jl logic via a wrapper at 1850 only; not judged):
- out/S10i/render/Ludlow/1850.svg (England)
- out/S10i/render/Prachatice/1850.svg (Bohemia)
- out/S10i/render/SteinamRhein/1850.svg (Switzerland)
render_s9e.jl itself writes to out/S9e and three snapshots, so it was not run unchanged; the wrapper is in the scratchpad, not committed.

## S10i2 — gate v4 rerun, calibrated model with its switches on (2026-12-20)
S10i (and S10b) ran `out/S10b/run.jl` on params.toml defaults: `[nuclei_lv]`, `[nuclei_hh]`, `[hinterland]`, `[old_core]` off,
`[money]` bind off; only targets.jl (S10h fit) switched them on. S10i's verdict therefore judged the uncalibrated mechanism set.
Rerun with `S_ALLON=1` (19ca54e; CI 50536155603 / 50536159168 / 50536162460; tables out/S10i/gate_S10i2{A,B,P}.tsv, 50bad14).
Dev A = dev B byte-identical. Dev (of 11): G1a 1, G1b 1, G1c 2, G2 11, G3 2/4, G4 10, G5 6/7, G6a 5, G6b 5, G6c 0/8
(G6 counts from the site rows; merge.jl's summary row omits G6). Whole-site 0/11. Pool 0/4 (G1a/G1b/G1c 0/4, G2 4/4, G4 4/4).
vs S10i (switches off): G4 9 → 10, G5 1/4 → 6/7; G1c 3 → 2, G6a 6 → 5, G6b 6 → 5, G6c 5 → 0. **Gate v4 FAILS.**

## S10j — ablation (dev 11 × seeds 1–3, calibrated all-on, one switch off; CI 50536165977; out/S10j/compare.tsv)
| off | G1a | G1c | G4 | G5 | G6a | G6b | G6c | med G1c dist m | med offset m |
|---|---|---|---|---|---|---|---|---|---|
| none (all on) | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| nuclei_lv | 1 | 4 | 10 | 4/8 | 3 | 4 | 0/8 | 301 | 536 |
| nuclei_hh | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| old_core | 1 | 4 | 10 | 4/8 | 3 | 5 | 0/8 | 301 | 536 |
| hinterland | 1 | 3 | 10 | 3/8 | 5 | 5 | 0/9 | 446 | 484 |
| money (cap) | 1 | 4 | 10 | 3/4 | 5 | 5 | 6/9 | 301 | 536 |
| founding | 1 | 4 | 10 | 5/7 | 8 | 3 | 1/10 | 323 | 431 |
| flood | 3 | 3 | 11 | 5/7 | 3 | 6 | 0/10 | 510 | 473 |
| ALLOFF | 1 | 3 | 10 | 2/3 | 3 | 5 | 6/9 | 446 | 484 |
G2 11/11 and whole-site 0/11 in every row. Removal changes nothing: `[nuclei_lv]` (G6b 5→4 only), `[nuclei_hh]`, `[old_core]`.
`[money]` binding kills the density fall-off (G6c 6/9 → 0/8). `[founding]` pulls the market off junctions (G6a 8 → 3).
`[hinterland]` is the only stabiliser of the market (seed spread 446 → 301 m). No switch moves G1a: the market sits ~430–540 m
from the historic origin in every variant.

## S11a — gate v5 (partial: nulls blocked)

Done in `src/gate.jl`: G1a out of `sitepass` (reported); first line of every gate table (`gate2_table`) and of
`out/S10j/compare.tsv` is the switch state (every `[sec].on/bind/instrument` plus S_ALLON/S_OFF/S_FLOOD/S_FOUND/S_PIN);
the summary row counts every gated column (G1a G1b G1c G2 G3 G4 G5 G6a G6b G6c SITE_PASS). `out/S10j/merge.jl` skips line 1.
Rescore: `out/S10i2/gate_S10i2A_v5.tsv` (110 .jls, S_ALLON=1; switch line shows the all-on state).
v5 pass/evaluable on S10i2A: G1a 1/11 (reported), G1b 1/11, G1c 2/11, G2 11/11, G3 2/4, G4 10/11, G5 6/7, G6a 5/11, G6b 5/11, G6c 0/8, SITE_PASS 0/11.
**G4 and G5 nulls NOT done:** the .jls hold per-snapshot only `top150`, `topall`, `nox` (noxious parcels' water distance) and
`g6.uc` (urban parcel centroid+area). The null needs, for the 1850 urban parcels, each parcel's household count by band
(G4: redistribute the same class counts uniformly, re-take top150/topall) and every urban parcel's `dwater` (G5). Neither is
stored, so the G4/G5 columns are still the v4 thresholds (>=2, >=0.6) with no null column; the 10/11 and 6/7 are therefore
not v5 values. Fix: extend `compact`/`g6cap` to keep `hh` rows, `dwater` and parcel centroids at 1850, then rerun A (the sim).

## S11d
Entry spurs (routes.jl `net_from_cells`): an entry whose cell is inside the box (more than one cell from the edge) is now joined to the nearest box-edge cell by a gdijkstra least-cost path (wet cells blocked, `near` penalty), then a short axis stub to the box line; the radial segment is gone. Ludlow 1850 (S_ALLON=1, seed 1), out/S11d/ludlow1850_{before,after}.png: the radial fan on the east/NE/SE is gone and the site renders (different auto-frame, so not pixel comparable). Determinism: two runs byte-identical (1850.json). Caveat: the route grid has uniform cost on open land, so the new spurs are still near-straight (axis/45 deg) towards the nearest box edge, e.g. the long vertical one north of the town; they follow the grid, not a path the traffic walked. A real fix needs a cost field (terrain/traffic) or dropping the outside continuation. Trio check not run.

## S11a2
`g6cap` now keeps, for the 1850 snapshot, `nul` = per urban parcel: households by band, `dwater`, near-market (<=150 m) flag, centroid. `gate2_site` computes 20 draws per run (rnd stages 78 G4, 79 G5, keyed site key + run index + draw + slot, no draw-order state); site null = median over runs of the per-run null p95; table gains `G4_null_p95` and `G5_null_p95`. G4 passes iff ratio >= 2 and > null p95; G5 iff share >= 0.6 and > null p95 (n_nox >= 5, water).
G4 null: the household slots keep their parcel, band labels permuted (same band-1 count); ratio = (band-1 near share)/(band-1 share of households). G5 null: the same count of noxious parcels drawn at random from the urban parcels.
Check (Ludlow, Prachatice, seed 1, S_ALLON=1, `out/S11a2/gate_chk.tsv`): Ludlow G4 10.0 vs null 1.43 pass; G5 0.43 vs null 0.14 FAIL (the 0.6 floor). Prachatice G4 8.62 vs 1.77 pass; G5 1.0 vs 0.33 pass. Other columns unchanged in form. Old .jls lack `nul` (nulls blank, v4 thresholds apply there). Caveat: a first launch crashed in gate (probably S11c's in-progress edits in the tree); the rerun was clean.

## S11d2
Entry spurs (routes.jl `net_from_cells`): target = box-edge point hit by the ray from the entry along its bearing; path = gdijkstra with the traffic.jl slope cost `1+min(20,(slope/0.10)^2)` x water block/near penalty, plus a corridor term `1+(lateral/40 m)^2` (my addition: without it a spur wandered 39 deg off on slope/water). Axis stub removed; the final cell is joined to the box line with one short segment. Note: site `bearing_deg` is the inbound travel direction (entries lie outside the town and bearings point at it), so the outward ray is bearing+180; "within 30 deg of its entry bearing" is checked as a line.
Measured (seed 1, S_ALLON=1, 1850, last generation's spurs; chord to first chain point >= 100 m vs outward bearing; axis run = DP(12 m) segment within 3 deg of an axis):
- Ludlow: 6 spurs, deviation 0.7-2.7 deg. Axis runs 0,0,112,136,0,112 m: three spurs exceed 100 m (bearings 207/84/143 deg, so the octile grid stair-steps axis+diagonal; the DP proxy is not finish_net's simplification). Not fixed.
- Prachatice: 7 spurs, dev 2.6-11.5 deg, max axis run 56 m. SteinamRhein: 5 spurs, dev 1.0-5.5 deg, max axis run 40 m. Trio runs.
- Ludlow twice: 1850.json byte-identical.
Render: out/S11d2/ludlow1850_after.png (full 2200 m box, not auto-frame; compare out/S11d/ludlow1850_after.png). Spurs now head out along their bearings (N, NE, E, SE, S) instead of the nearest edge. Diagnostic `SPURLOG` const in routes.jl (can be dropped). Probe scripts: scratch/s11d/r2.jl, r3.jl (gitignored).

## S11g (switch-state line comes from the run)
- `s6b2_job` now stores `sw=switch_state()` in each result. `switch_state` also reports `founding.rank_full` and env S_ASSETS, S_RANKFULL.
- `gate2_table(io, rows; states)` prints one line per distinct stored state, plus a `# MIXED` line when more than one.
- `merge.jl` derives the state of old results from the variant name (`derive_switch_state`, same mapping as shard.sh) and marks it `derived`. compare.tsv has one `# <variant>: state` line per variant.
- Rescore of out/S11/res (21 files): pass counts identical to S11f (compare.tsv columns unchanged, SITE_PASS 0/11 everywhere except pin 0/11).
- First lines (all `derived`; all have S_ALLON=1): none = env S_ALLON=1; rank_full = rank_full=true, S_RANKFULL=1; assets = assets.on=true, S_ASSETS=1; rank_assets = both; pin = S_PIN=1; charter = charter.on=false, S_OFF=charter; founder_road = S_OFF=founder_road (founding.founder_road is not in the state line, only the env).
- `money.bind=true` in all 7 S11 variants (S_ALLON=1 sets it).
- A fresh run (S_ALLON=1 S_PIN=1, Ludlow:1) stores `env: S_ALLON=1 S_PIN=1` without `derived`.
- Determinism: Ludlow seed 1 run twice in one process gives the same result bytes, except the wall-time field `t` (which the .jls hash includes, so raw file hashes differ).

## S11i - full pin and G6c on a grid (diagnostic)
Question: is G6 failing because the gate is finer than the parcels, or because density/nuclei are wrong? Selects and tunes nothing.
Hook: `S_PIN=full` (src/actors.jl `pin_full!`, src/society.jl). `S_PIN=1` results unchanged (Ludlow:1 and Prachatice:1 reruns equal the stored ones field by field).
Local check (Ludlow, Salisbury, Prachatice seed 1): market = origin (offset 0, 0 moves).
- Ludlow: manor at the parcel holding the 1075 castle asset (castle (116,36), manor (98,68)); church: no church asset, nearest eligible parcel to the market.
- Salisbury: castle asset (Old Sarum) is off-site, so the manor is the nearest parcel to it at the site edge (-876,1474); church at the 1220 cathedral asset (-420,-372), parcel (-406,-423).
- Prachatice: no asset; manor and church are the nearest eligible parcels to the market (76,224) and (38,313).
Assets per site: castle at Cesky Krumlov, Ludlow, Salisbury, Shrewsbury, Totnes, York; abbey/cathedral/minster/priory (church) at Kutna Hora, Salisbury, Shrewsbury, Stamford, Totnes, York; none at Prachatice, Stein am Rhein, Tabor. Per-site sources are in the nucleus log of each run.
Rescore of the stored S11 pin runs (out/S11i/gate_pin_grid.tsv, site median over 3 seeds, gate >= 1.5): parcel G6c passes 0/11 (range 0.49-1.33). Grid G6c_grid passes 2/11 (Prachatice 1.87, Totnes 2.28), range 0.67-2.28; 5 more sit at 1.16-1.38.
Per seed the grid ratio is noisy (Totnes 1.84-4.46, Stein am Rhein 0.76-1.73). The grid ratio is lower than the parcel ratio at Kutna Hora (1.33 to 0.81) and Tabor (1.03 to 0.83).
Reading (context, not a decision): moving to a grid lifts 8 of 11 sites by 0.15-1.5 but does not clear 1.5 at 9 of 11. The gate resolution explains part, not most, of the failure. The grid ratio is an approximation (square footprints, no polygons).
Not shown: the pinfull result (needs the CI run; manor/church effect on G6c, G6c_grid). Trigger in out/S11i/README.md.
