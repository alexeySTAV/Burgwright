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
