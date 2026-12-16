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
