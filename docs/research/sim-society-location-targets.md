# Location targets measured outside the dev and pool sets (S-M1, amendment 55)

Two calibration targets from sim-society-mechanisms.md §5: market height above the river (river towns) and castle-to-market distance (planted castle towns). None of the towns is a dev site or Beverley, Freistadt, Richmond, Telc (leakage rule).

## Method
- Towns: §5 lists, located from OSM via Overpass (cached in scratch/SM1; script spikes/M2/society/out/S-M1/fetch_osm.py, fetch_extra.py). Rough town centres are [K] and only bound the query (1.5 km).
- Market = the historic market place as OSM has it (a `Market Place` way, a `place=square`, a market hall); castle = `historic=castle` element. Centroid = mean of the geometry vertices. One line per town in out/S-M1/sel.tsv (OSM ids), results in out/S-M1/results.tsv.
- Height: S9c definition (hab in out/S9c/height.jl): height of the market minus height at the nearest wet point, rings 15..600 m step 15, 24 bearings. Wet = within 8 m of an OSM river or riverbank line, or inside a river/lake/reservoir polygon. Canals are not counted. DEM: Copernicus GLO-30 DSM (bilinear, same tiles as ref/dem.py). DSM, so buildings and bridges add a few metres of noise.
- Distance: castle centroid to market centroid, equirectangular metres.

## Table (m)
| Town | market OSM | castle OSM | height above river | nearest water | castle-market |
|---|---|---|---|---|---|
| Worcester | w23750030 | - | 2.6 | 405 | - |
| Warwick | w38695529 | r553839 | -3.8 | 60 | 448 |
| Durham | w16440163 | - | 25.2 | 105 | - |
| Bridgnorth | w942351042 | n1590916431 | 46.4 | 225 | 382 |
| Hereford | w456622144 | - | 17.1 | 420 | - |
| Gloucester | n4828299610 | - | 9.8 | 270 | - |
| Chester | w973350847 | - | 3.5 | 90 | - |
| Pisek | w553631923 | w28540151 | 14.5 | 150 | 97 |
| Domazlice | w34872086 | r5343782 | no river within 600 m in OSM | - | 223 |
| Alnwick | w23228324 | w129877528 | (not a river-list town) | - | 284 |
| Knaresborough | w39115270 | w75280299 | (not a river-list town) | - | 182 |
| Pontefract | w97432138 | w116946923 | (not a river-list town) | - | 685 |
| Conwy | w52468012 | w52467063 | (not a river-list town) | - | 329 |

## Ranges
| Target | n | min | median | max | S10h fit range |
|---|---|---|---|---|---|
| Market height above river (river towns) | 8 | -3.8 | 12.2 | 46.4 | -3.8 to 46.4 m (read the negative as 0: Warwick's market sits at river level within DSM noise) [M-S-M1] |
| Castle-to-market distance (planted castle towns) | 8 | 97 | 306 | 685 | 97 to 685 m [M-S-M1] |

## Dropped
- Bath, Arundel, Launceston: no market place or square in OSM (Bath only modern farmers' markets; Arundel and Launceston only streets named High/Broad Street). Launceston and Arundel would need a hand pick, which is not an OSM location.
- Zatec: no castle in OSM within 1.5 km. Policka: Overpass fetch failed repeatedly (server at capacity); not retried. Durham, Chester: not planted castle towns, so no castle distance. Hereford: castle gone. Domazlice: height dropped (no river within 600 m).
- Not run: Alnwick, Knaresborough, Pontefract, Conwy height (not on the river list).

## Caveats
- Market picks are weak at Worcester (Corn Market street, not a square), Chester (Town Hall Square beside the modern market hall) and Hereford (High Town street). Weak picks move height by a few metres and distance by up to ~100 m.
- Pontefract (685 m) is an outlier: castle on its hill at the town edge, with the market at the opposite end. Warwick castle predates the town (not planted).
- Planted-ness is from recall [K], not checked per town.
- n = 8 each; a range, not a distribution.
