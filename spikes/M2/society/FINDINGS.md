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
