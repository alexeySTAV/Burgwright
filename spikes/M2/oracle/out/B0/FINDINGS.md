# B0 findings (harness v2: reserved land, landmarks, windows, measured targets)
Question: can the lineup judge only ordinary plots and houses, and do the exemplar towns give usable numeric targets?
Answer: yes for the harness (0 generated houses on reserved land/landmarks in o1-v2); targets exist, with caveats below.

## Harness (osm_to_graph.py, oracle.ts, lineup.py, measure.py; commands: python3 osm_to_graph.py; node oracle.ts; python3 lineup.py o1|B1|B2 <seed>; python3 measure.py)
- Reserved land from OSM: castle (historic castle/fort), place of worship, cemetery/churchyard/religious, park/garden (not
  private residential gardens)/common/recreation/village green/allotments, water (areas plus river/canal/stream lines buffered 10/6/2.5 m),
  marketplace. Multipolygon relations assembled. Landmarks = places of worship, castle/keep, town hall/market hall buildings, drawn as given buildings.
  Both are drawn by one function for real and generated panels. Real ordinary buildings whose centre lies on reserved land are dropped
  (same rule the generated side obeys); the count per window is in windows.json (0 to 9).
- Street edges keep `osm` (raw highway tag) and `cls` (draw class). O1 candidate in v2: main/street/lane(service, track) get frontage; footway/path/steps/cycleway are drawn
  only and do not split blocks (O1 v1 turned them into lanes). Generated houses overlapping reserved/landmark polygons are dropped in oracle.ts
  (8+2+12 for the three OSM panels); lineup.py re-checks independently on a 0.5 m raster, reserved mask eroded 0.5 m: 0 of 6015 houses.
- Market point for demand rank: marketplace area, else town hall, else church nearest the building centroid (per town, in town frame).
- Fetched (Overpass, scratch/osm-ref/, 1.4 km boxes like the others; queries in windows.json): Shrewsbury, Stamford.

## Windows (out/B0/windows.json, 600 m, 11 windows, rules checked in "checks")
- real sheet 1: Alnwick-1, Salisbury-1, York-1; real sheet 2: Ludlow-2, Shrewsbury-1, Stamford-2; gen (shared by B1, B2): Alnwick-2, Ludlow-1,
  Salisbury-2, Shrewsbury-2, Stamford-1. Held-out gen: 3 (Salisbury, Shrewsbury, Stamford). Max real/gen overlap in one town: 0.30 (rule <= 0.30).
- Chosen by greedy score (building cover near the core, must contain or lie within 150 m of the market point). Several windows sit at the
  extract corner (centres at +-320 m), so a generated window there has a 80 m street margin, not 150 m: edge blocks are ragged in Salisbury-2, Alnwick-1.
- Reserved / landmark m2 per window are in windows.json (reserved 12.6k to 112k of 360k m2; Shrewsbury-1 and Salisbury-1 are river meadows).

## Targets (out/B0/targets.json; exemplar_pooled = Alnwick + Ludlow; held-out towns under "towns", report-only)
Pooled, rank 1 = nearest quartile of graph distance to the market (breaks about 350/540/720 m):
- frontage share of edge length (any side): residential 0.70 / 0.44 / 0.28 / 0.35 (ranks 1-4), service 0.57/0.43/0.27/0.20, footway 0.43/0.31/0.23/0.04,
  secondary 0.57/0.52/0.33/0.04. Footways have frontage near the core and none outside.
- built depth from kerb, front run p50: 12.5-15.5 m on streets (17 on main streets); rear range on 12-25% of frontage rays.
- footprint p10/p50/p90/p99 m2 (residential, rank 1): 41/93/309/1472 (core rows fuse into long terraces in OSM); rank 3: 42/61/178/590.
- block land: built cover 0.25-0.30 overall, interior (>15 m from the block edge) 0.19 (Ludlow) to 0.27 (Alnwick); held-out 0.23-0.57 (York is 0.57, Salisbury 0.43).
- corners built on both faces: 15% overall, 27% rank 1 falling to 6% at rank 3-4. Chains with no frontage: footways 14-40% at rank 1 rising to ~87% at rank 4.
Caveats: no cadastre in OSM, so "plots with rear range" is a proxy (second building run behind a >= 3 m gap on a frontage ray). Corner test is one cell per leg, so it
under-counts. Rank quartiles are per town, so rank 4 contains the edge-of-extract fringe. OSM footprints include sheds under 8 m2 only below the 8 m2 cut.

## Not shown
- B1/B2 sheets (no candidate yet): the B1/B2 path of lineup.py (reads scratch/<card>-in/<window>.out.json, key "buildings") is written but unexercised.
- o1-v2.png was viewed once; no judgement taken from it.

## Recommendation / files to keep
Use windows.json and targets.json as the B1/B2 spec. Promote osm_to_graph.py (towns, windows, raster helper), measure.py and lineup.py if the approach is chosen.
