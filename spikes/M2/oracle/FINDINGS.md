# O1 findings (oracle: our plots and buildings on real streets)
Question: is the blocker the plot/building layer or the street fabric? Judgement is the blind lineup
(out/O1/lineup.png, letters A-H; mapping only in out/O1/key.json). Numbers below are report-only.

## Plot-code choice and adapter
- Used the spike code `spikes/M2/buildings/spike.ts` (runSpike, iteration 3 strip plots + households + buildings).
  The product organic core was NOT used: it generates its own streets and has no external-street-graph entry point,
  so an adapter without product edits was not possible. Same code for all five generated panels.
- Adapter (`oracle.ts`): noding of all polylines (rounded 0.1 m, T-junction tolerance 0.2 m), repo `planarFaces`,
  blocks = face minus street capsules (half width), faces < 150 m2 or > 60 000 m2 dropped, blocks < 100 m2 dropped.
  F3c has no graph JSON: its street centre-lines were read from the street casing paths of its svg.
- What the adapter invented: market = the crop centre (0,0) for every panel (drives street rank 1-2 by distance;
  R1 = max(80, 0.22 sqrt(block area))); one district, use core, everywhere (no suburb/shanty/market/religious zoning);
  no water, no sites, no landmarks, no land value, no routes; street class from OSM highway tag (main = primary..tertiary,
  street = residential/unclassified/living_street/pedestrian, lane = service/track, path = footway/path/steps/cycleway;
  widths 8.5/6.5/3.5/2 m) and for W2c/F3c from their cls/role/stroke; only lane (service, footway) maps to spike class lane,
  so footways count as lanes (rank 3-4). OSM rivers and parks are not modelled: faces over water/parks get built like any block.
- OSM buildings (real panels) are drawn as mapped; OSM ways: roads/lanes/footways in crop + 150 m margin, sidewalks,
  crossings, driveways, tunnels dropped. OSM geometry lives only in scratch/oracle-in/ (gitignored).

## Panels (renderer: lineup.py, one style, 600 x 600 m crop, 0.95 px/m, 100 m bar, same widths per street class)
The report-only table (built cover, plot count, median plot width and depth, street length with no fronting building) is in out/O1/key.json,
per letter, because a column of n/a would give the key away. Read it only after the judgement.
Cover denominator = block land inside the crop (faces minus street bands) from our block pass, same for a real panel and its
generated twin. Plot figures only exist for generated panels (no cadastre in OSM). Buildings of generated panels include
wings and sheds, so counts are not comparable with OSM footprints.

## Timing (oracle.ts, per input incl. noding, faces, blocks, plots, buildings): 1.2 to 7.1 s each, lineup.py about 10 s for sheet and pairs.
Two runs: key.json and lineup.png md5 identical (8bde1bad..., f97db33d...).

## Not shown
- The two non-OSM street graphs have a rim inside the 600 m crop (town extent about 600 m wide), so an edge/dead-end tell
  exists for them that OSM crops (900 m window cut from a 1.4 km extract) do not have. The generated-on-OSM panels have
  a slightly ragged outer block ring where the 900 m window clips ways.
- No water, parks, hedges, or land use drawn for any panel; the real crops contain large non-built areas that read as such.
- The lineup is a single judge on one sheet; numeric values do not decide.

## Recommendation
Decision belongs to the blind lineup (CP-A-M2-1 scoring in SPIKE.md). Files worth promoting if the layer is kept:
`oracle.ts` (noding + faces + block adapter, usable as a harness for any street graph), `osm_to_graph.py`, `lineup.py`
(blind lineup renderer for every later fabric card).
