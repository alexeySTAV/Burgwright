# O2a fragment library

Question: a labelled library of 100-150 m street fragments from the 11 C1 source towns (pool towns never touched).

Method (fragments.py + fraglib.py): load_town() from osm_to_graph.py; tile 125 m cells anchored on each town's market point,
radius 520 m (core + first suburbs); keep cells with >= 100 m of street. Streets clipped to the cell, split at crossings,
vertices merged within 0.15 m, so the graph is planar with shared vertices. Water and reserved polygons/lines overlapping the cell are stored.
Roles are multi-label, from measures only:
- market-side ribbon: market polygon in cell, or cell within 150 m of the market point with >= 30 m of the town's top-class street (C1 top_class).
- back-lane block: service/track share of length >= 0.4 and >= 40 m of street/main; not already ribbon.
- riverside: water polygon >= 5% of cell or >= 40 m of waterway line.
- edge: >= 300 m from market, street length <= 0.6 x the town's median tile, not ribbon.
- planted grid: >= 70% of edge length (edges >= 12 m) within 15 deg of an orthogonal axis pair, weaker family >= 25%, >= 4 such edges.

Result: 580 fragments (cap 20% not binding; max town share 9.8%). Per role: ribbon 42, back-lane 38, riverside 169, edge 63, planted grid 252, no role 167.
Per town (n; back/edge/ribbon/grid/river): CeskyKrumlov 57 2/3/9/17/29; KutnaHora 57 0/4/2/12/12; Ludlow 49 6/6/2/31/7; Prachatice 56 1/8/0/13/5;
Salisbury 57 7/6/8/38/13; Shrewsbury 56 6/8/7/23/20; Stamford 56 4/4/3/29/12; SteinamRhein 45 6/3/5/25/14; Tabor 56 2/7/4/15/27; Totnes 56 3/5/0/25/17; York 35 1/9/2/24/13.
Empty roles: none overall. Prachatice and Totnes have no ribbon fragment; KutnaHora has no back-lane.
Done-check: counts met; two runs identical md5 (fragments.json 3011fff6, library.png and counts.json identical); 0 non-planar fragments.

Caveats: planted grid is loose (43% of fragments) because OSM ways split into short edges and fragments are small; a stricter test (e.g. both families >= 3 streets) would
cut it. Back-lane is sparse (OSM service ways are mostly drive-ways, which C1's loader drops). Buildings are not stored (card asks street graph, water, reserved).
Contact sheet: out/O2a/library.png (48 fragments, round-robin over roles, role label only). fragments.json is in scratch/oracle-in (gitignored).
