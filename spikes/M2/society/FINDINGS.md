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
