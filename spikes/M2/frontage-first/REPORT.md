# Spike M2/frontage-first: REPORT

## F1 — Harness and reference measures

### Harness
`run.ts <preset> <seed> [outdir]` (run with `node spikes/M2/frontage-first/run.ts town s0`; SVG in `out/F1/`, PNG by
`rsvg-convert -w 1200`). It swaps the registry's `organic.streets` for a spike strategy that copies the prefix of
`buildTownLandFirst` (entries, market, plaza, `routeApproaches` with crossings, `classifyByRadius`, `routePolylines`),
then calls the product `footprint()` once and `mains()`; no split, reserves, plots, calibration, ribbons, no
`finishTown`. The model is base layer (terrain, water) + street nodes/edges only: graph edges (approach routes,
bridges) plus mains as "avenue"/"lane" edges plus the plaza ring. Not a valid network (mains and routes overlap
near the plaza); invariants are not run. Product code untouched.
- Caveat: `mains()` needs the footprint raster (wet, slope, mask), so one footprint is built at the nominal A_core
  (`coreArea(size)`) and used only as that raster; nothing of it is emitted. F2 needs its own cost raster if it
  wants to drop the dependency fully.
- Timings, town P 4 000, s0-s4 (ms, whole `generate` incl. base layer): 441, 343, 391, 349, 366; of that routes+crossings
  150-200, footprint raster 100-170, mains 40-50, makeSite 13; SVG 15; rsvg-convert 200. Done-check (< 4 s) met.
- Per seed: 2 entries, 2 routes, 4 mains (2 approach + 2 field), mains length 890-930 m, plaza 3 600 m2, 0 crossings
  (town has no water). Extra check river-town s0: 3 routes, 2 crossings, 1 534 m of mains, 665 ms.
- Renders (700 m half-width around the market, committed): `out/F1/town-s0.png` ... `town-s4.png`,
  `out/F1/river-town-s0.png` (shows bridges). The two mains pairs leave the plaza toward the entries; the approach
  routes (red "highway") continue beyond the mains' outer ends and are not joined to them in this model.

### Reference measures (real towns)
Overpass failed: `overpass-api.de` answers "permanently banned" for this client (all queries, also with a generic UA);
`overpass.private.coffee` and `overpass.kumi.systems` return a runtime error (no database); `overpass.openstreetmap.fr`
and `.osm.jp` are whitelist-only; `overpass.osm.ch` works but is Switzerland-only (empty result); `z.overpass-api.de`
is at capacity. Fallback used (not Overpass): the OSM API `GET /api/0.6/map?bbox=` (about 780 m square around the
market, generic User-Agent), same data. Query shape that was attempted: `[out:json];(way["highway"](around:350,LAT,LON);
way["building"](around:350,LAT,LON);way["place"="square"](around:350,LAT,LON);way["highway"="pedestrian"]["area"="yes"]
(around:350,LAT,LON););out geom tags;`. Raw files are in the scratchpad, not committed; the bboxes, centres and the
analysis script (`measure-osm.py`, run as `python3 -I measure-osm.py <name> <lat> <lon> <dir>`) are enough to repeat.
Centres: Alnwick 55.4130,-1.7066; Ludlow 52.3677,-2.7200; Salisbury 51.0693,-1.7945; Nordlingen 48.8493,10.4870.

Core = disc round the market centre (not the true medieval extent). "Streets" = highway in primary..residential,
living_street, pedestrian (not area). "+alleys" adds service (not driveway), footway/path/steps (not sidewalk/crossing).
Plot width is NOT available (no parcels mapped in any of the four); proxy = median short side of the oriented bounding
box of building footprints >= 40 m2 (a terrace house's frontage if mapped per house, else a block's depth: a rough
proxy only). Cover = building footprint area / disc area.

| Town | r | ha | streets m/ha | +alleys m/ha | buildings/ha | cover | bldg short side median (Q1-Q3) m | market square(s) m2 |
|---|---|---|---|---|---|---|---|---|
| Alnwick | 200 | 12.6 | 192 | 390 | 21.1 | 0.31 | 8.9 (6.9-11.6) | Market Place 2 068 |
| Alnwick | 300 | 28.3 | 171 | 374 | 18.6 | 0.26 | 8.4 (6.8-10.8) | |
| Ludlow | 200 | 12.6 | 176 | 374 | 9.0 | 0.27 | 9.9 (7.7-15.9) | Market Square 1 354 |
| Ludlow | 300 | 28.3 | 133 | 289 | 9.2 | 0.22 | 9.7 (7.0-13.8) | |
| Salisbury | 200 | 12.6 | 226 | 342 | 27.1 | 0.57 | 7.8 (6.2-12.3) | Market Square 7 975 (incl. surrounds), Market Place 721 |
| Salisbury | 300 | 28.3 | 211 | 354 | 28.4 | 0.50 | 7.2 (5.4-11.2) | |
| Nordlingen | 200 | 12.6 | 217 | 304 | 24.1 | 0.42 | 9.7 (7.8-12.4) | Brettermarkt 2 907, Schaefflesmarkt 1 493, Kohlenmarkt 1 085 (Marktplatz not tagged as a square) |
| Nordlingen | 300 | 28.3 | 180 | 364 | 22.1 | 0.35 | 9.8 (7.7-12.2) | |

Reading: street length 130-225 m/ha (r 200-300), 290-390 m/ha with lanes and footpaths; at 4 000 inhabitants (about 20-25 ha
of core, 1 000 lots) the target is roughly 3.5-5 km of streets, 6-8 km with alleys. Cover 0.22-0.57 (Ludlow's buildings are
under-mapped: 9/ha). Market squares 1 000-3 000 m2 (0.3-0.7 m2 per inhabitant for P 4 000, below the spike's 0.5-1.6 check
for the smaller ones; our plaza is 3 600 m2 = 0.9). Burgage-like frontages 7-10 m. Caveat: discs include the river, churchyards
and castle grounds (Alnwick, Ludlow), which lowers the density.
Current harness: 900 m of mains is the skeleton only; no street density is comparable until F3.

### Files
`run.ts`, `measure-osm.py`, `out/F1/{town-s0..s4,river-town-s0}.png`.
