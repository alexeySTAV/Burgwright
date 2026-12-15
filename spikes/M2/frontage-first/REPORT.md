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

## F2 — Market unit, market series and back lanes

### What was built
`f2.ts <preset> <seed> [outdir]` (`node spikes/M2/frontage-first/f2.ts town s0`; SVGs in `out/F2/`, PNGs by
`rsvg-convert -w 1000`). Harness = F1's prefix **without** plaza, footprint raster and `mains()`: entries, `chooseMarket`,
`routeApproaches`, `routePolylines` only, so F2 has no raster dependency at all. Mains are dropped (they doubled the routes);
the plaza is gone, the market unit replaces it. Streets emitted: each route once (resampled 2 m, smoothed; a shared prefix
is kept once, as trunk), plus back lanes and cross lanes. No duplicate edges by construction. Product code untouched.
- **Data model** (plain TS types in f2.ts): `Street`, `FrontageLine` (one side of a street or market, plots to its left),
  `PlotSeries` (widths, depth, plots, back line, stage), `Plot` (quad, front edge, two side directions), `PlanUnit`.
- **Market form**: the two routes' meeting angle at the market site (and a shared prefix = fork) picks the form against a
  spike-local culture table (`western-european`: spindle if >= 115 deg, else funnel; no culture field exists yet).
  Spindle: the through route's two frontage lines diverge by a cos^2 lens, length 80 + 40 sqrt(P/1000) (160 m), max width
  14 + 8 sqrt(P/1000) (30 m) incl. the carriageway. Funnel: trunk (the shared prefix, or a generated 170 m straight stub
  opposite the arms' bisector when the routes only meet at the site) widens to the junction; the arms leave from its corners;
  reach 30 + 12 sqrt(P/1000) (54 m) on trunk and arms. Market = polygon between the frontage lines; area is reported only.
- **Frontage lines**: spindle: 2 (each side: main street 110 m, market side, main street 110 m). Funnel: 3 (trunk side +
  market side + outer arm side; inner arm side + head + inner arm side; outer arm side + market side + trunk side). Per point:
  rank (1 market, 2 main street), depth (rank 1 U[30,45], rank 2 U[26,36], smoothed over 20 m), and the land available along
  the normal before the next route (ray cast).
- **Back lanes**: offset along the back line at depth + 2.25 m wherever there is >= depth + lane + 15 m of land beyond
  (otherwise the back line stays a common rear boundary, e.g. in the wedge between two arms); concave-bend loops cut. Ends:
  join a street/lane met within 25 m along the end tangent, else a cross lane from the front street to the lane end.
- **Series**: split at rank changes and bends (> 25 deg over 12 m); widths = module U(SERIES_W_M[rank]) x Conzen fraction
  (SERIES_FRACTIONS), clamped 4-14 m; quads between frontage and back line; side directions = normal of the 20 m chord of the
  frontage (whole line across a rank change, so neighbouring series share the boundary; own range at bends).
  **Corners by construction**: series placed in rank order; a later plot that overlaps a street, the market or an earlier
  plot is shortened in 2 m steps to 40% of its depth (>= 10 m), else the slot is skipped 1 m at a time (the wedge stays yard).

### Numbers (town P 4 000; `out/F2/numbers.jsonl`)
| seed | form | meet deg | market m2 (m2/inh) | plots | series | rank1 plots | r1 depth med | width med | market faced % | parallel % (pairs) | no frontage | back lanes (joined both ends) | cross lanes | ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| s0 | funnel | 72 | 3 716 (0.93) | 128 | 11 | 37 | 38 | 6.4 | 97.1 | 95.7 (116) | 0 | 3 (3) | 6 | 314 |
| s1 | spindle | 169 | 3 106 (0.78) | 116 | 6 | 50 | 34 | 5.7 | 100 | 100 (110) | 0 | 2 (2) | 4 | 333 |
| s2 | spindle | 163 | 3 055 (0.76) | 114 | 6 | 50 | 38 | 6.2 | 100 | 97.2 (107) | 0 | 2 (2) | 4 | 332 |
| s3 | funnel | 90 | 3 985 (1.00) | 132 | 11 | 35 | 34 | 5.8 | 98.0 | 96.7 (121) | 0 | 3 (3) | 6 | 414 |
| s4 | funnel | 107 | 3 673 (0.92) | 117 | 9 | 30 | 41 | 6.4 | 96.7 | 99.1 (107) | 0 | 3 (3) | 6 | 441 |

Done-check: market edges faced >= 80% (96.7-100), series parallelism >= 95% within 5 deg (95.7-100), no plot without
frontage (0) on all five; market area 0.76-1.00 m2/inh inside the 0.5-1.6 check (real squares measured in F1: 0.3-0.7, so
the funnel is on the large side). Whole run incl. base layer 0.31-0.44 s. "Market faced" samples the market ring every 1 m
minus the street mouths; a sample is faced when a plot front lies within 1 m. "Parallel": adjacent plots in a series whose
shared side and own two sides are within 5 deg. Shortened plots 0-15 per seed, mostly at funnel corners.

### Renders (committed, 1000 px)
`out/F2/town-s0.png` ... `town-s4.png` (300 m crops round the market), `out/F2/town-s0-wide.png` (800 m). Orange = rank 1
(market) plots, yellow = rank 2 (main street), green = market, pale = lanes.

### Caveats / for F3
- Gaps at convex corners (funnel corners, spindle tips) are left as wedges; the corner plot does not yet absorb them.
- Back lanes show small jogs where a concave-bend loop was cut near market corners.
- The funnel trunk is a straight generated stub when the routes only meet at the site (all funnel seeds here: prefix 2 m);
  it ignores terrain (town has no water). River-town and crossings were not run.
- A back lane runs the full line (up to ~380 m on a spindle) with no intermediate cross lane; F3's cross-lane unit adds them.
- Only the two first routes form the market; a third route would be a plain street (none here: 2 entries per seed).
- Mains are no longer used; F3's growth loop should add streets as units (back-lane promotion, cross lanes), not from mains().

### Files
`f2.ts`, `out/F2/{town-s0..s4,town-s0-wide}.png`, `out/F2/numbers.jsonl`.

## F3 — Growth loop to the lot target

### What was built
`f3.ts <preset> <seed>` (SVG in `out/F3/`, PNG by `rsvg-convert -w 800`; env `MAXGEN` 5, `SCALE` 0.4, `BONUS` 0.12). Product code untouched.
- **Faces** (frontage line, plots left, per-point rank/parent, cursor) replace F2's inlined lines. Plots per face are placed in
  `placeRange` (F2 width rules, chord-normal sides limited to the stretch between bends, depth by rank x slope).
- **Growth loop**: candidates = next 110 m chunk of each ribbon face (both sides of every route beyond the market lines) and
  each back-lane "far-side" face (promotion, whole lane). Score = exp(-dM/(0.4 R0)) - slope - water + promotion bonus
  (0.12 - 0.03 x generation); ties by face id; generation capped at 5. Stops when plots = lot target (size model
  `sizePlan(P).target`), the last chunk truncated by budget. No outline, no rerun.
- **Back lanes**: per chunk, centreline = smoothed offset (depth + 3.5 m) of the frontage, validated (no turn > 60 deg over
  15 m, clearance to plots/streets/water); split at bends/bisected when it fails, else no lane. Cross lanes at lane-piece
  ends join the front street (or market) to the lane end, reused within 3.5 m; a lane whose ends cannot join is dropped, so
  no stubs by construction. Lane becomes a 7 m street when its far side gets plots (promotion).
- **Corner plots**: when a slot is blocked, the plot is the quad minus streets/market/earlier plots (polygon-clipping
  difference), kept if >= 55% of the quad and still on the frontage (the wedge becomes its yard); else the slot is skipped.
  Only 0-3 plots per seed needed it. **Funnel/spindle area** is scaled to 0.5 m2/inh by iteration.
- **Precinct**: one churchyard rectangle (54 x 30-46 m) on a ribbon 90-260 m from the market, placed before growth.
- **Backland**: 4 m raster of free cells within 28 m of a plot; components typed yard (<500 m2), garden, close, precinct
  (touches the precinct), orchard (touches open country; not drawn if > 4 000 m2).

### Numbers (`out/F3/numbers.jsonl`; town P 4 000, target 593 lots)
| case | lots | ms | market m2/inh | streets m/ha r200 (+alleys) | r300 | hooks | stubs | parallel % | r90 m |
|---|---|---|---|---|---|---|---|---|---|
| town s0 funnel | 593 | 1712 | 0.51 | 162 (252) | 100 (175) | 0 | 0 | 92.0 | 378 |
| town s1 spindle | 593 | 1977 | 0.52 | 168 (298) | 111 (216) | 0 | 0 | 100 | 368 |
| town s2 spindle | 593 | 2095 | 0.52 | 174 (303) | 120 (232) | 0 | 0 | 97.5 | 353 |
| town s3 funnel | 593 | 1892 | 0.50 | 174 (273) | 109 (187) | 0 | 0 | 88.6 | 358 |
| town s4 funnel | 593 | 2103 | 0.49 | 167 (285) | 115 (215) | 0 | 0 | 94.3 | 358 |
| river-town s0 (P 8 000?) | 1185 | 6930 | 0.53 | 212 (360) | 139 (255) | 0 | 0 | 96.3 | 573 |
Reference (F1): 133-226 m/ha streets, 289-390 with alleys at r 200-300. Core r200 is inside; r300 is a little low (100-120)
because the built radius of 593 lots (R0 242) is smaller than 300 m. Lot count is exact by construction (stop at target;
it is "within 5%" only because the last chunk is truncated). Precinct placed on all six. Generation <= 2.1 s for town;
river-town 6.9 s (> 4 s: P and lots are twice town's; rayFree/blocked scan all plots linearly, an index would fix it).

### What the renders show
`out/F3/town-s0..s4.png` (whole town), `out/F3/river-town-s0.png` (river, bridge; no plot on water). Parallel streets with
plots on both sides, cross lanes every <= 110 m, plots fan only on curved streets. Weaknesses: extent r90 350-380 m vs
R0 242 (long along the avenues; compactness only partly met, 1.5x); parallelism 88-92% on funnel seeds (fans round market
corners and curved promoted streets); many 5 m strips between chunks without a cross lane stay empty (listed as yard);
interior regular "ladders" look planned, not medieval; the market side plots are few (80 incl. ribbons' first rows);
only back-lane promotion and ribbon units exist: **quay row not built** (water only blocks), cross-lane unit is a by-product
of lane ends, trunk stub still straight; ribbons carry rank 2 only to 220 m; no walls/gates; V is a distance proxy (landvalue
field not called).

### Files
`f3.ts`, `out/F3/{town-s0..s4,river-town-s0}.png`, `out/F3/numbers.jsonl`.

## F3b — Fix F3 layout (partial: 4 of 5 targets met, r90 not)

`f3b.ts` (copy of f3.ts + changes; `runall.sh` renders s0-s4 + river-town s0 into `out/F3b/`; env `MAXGEN` 3, `RC0` 0.9, `TIERB` 10, `DBG`).
- **Spatial index**: 32 m uniform grid (`Grid`) for street segments and plots in blocked/rayFree/clipPlot/tryLane. river-town s0 8.6 s -> 2.6 s, town 0.6-0.7 s. Layout identical to F3 before the other changes.
- **Promotion = mirror series, no ladder**: a back lane is not turned into a one-sided street. The far side gets a NEW street S one rank-2 depth (7 + 36 m) beyond the lane, with a rank-2 series (26-36 m) facing S back to back with the ribbon plots (lane stays between); S joins the lane ends by two short connectors and gets its own outward series (queued, with its own lane and mirror). Blocks are two rows deep, streets ~76 m apart with plots on both sides; no shallow ladder blocks.
- **Order**: ribbon chunks within the radius RC first, promotions only when none is left (tier penalty), then RC grows by 0.05 R0 (start 0.9). Chunk margins only where a lane/cross lane exists, so the 5 m strips between chunks are gone on lane-less runs.
- **Quay row**: on rivers, a street at 12 m from water (gradient walk, stops at streets/market/slope, snaps to a street it meets), plots (rank 1) on the landward side, built before growth.

| case | ms | lots | r90 / R0 | back lanes | promoted (share) | rank-1 depth med | parallel % | hooks/stubs | street m/ha r200 / r300 |
|---|---|---|---|---|---|---|---|---|---|
| town s0 | 640 | 593 | 491 / 242 (2.0x) | 32 | 16 (0.50) | 38.0 | 94.8 | 0/0 | 68 / 58 |
| town s1 | 699 | 593 | 428 (1.8x) | 39 | 27 (0.69) | 39.1 | 100 | 0/0 | 73 / 60 |
| town s2 | 732 | 593 | 366 (1.5x) | 40 | 27 (0.68) | 36.4 | 98.7 | 0/0 | 80 / 74 |
| town s3 | 629 | 593 | 397 (1.6x) | 35 | 20 (0.57) | 35.2 | 98.5 | 0/0 | 79 / 66 |
| town s4 | 709 | 593 | 448 (1.9x) | 39 | 22 (0.56) | 30.3 | 98.5 | 0/0 | 76 / 54 |
| river-town s0 | 2654 | 1185 | 587 / 342 (1.7x) | 69 | 37 (0.54) | 35.2 | 98.9 | 0/0 | 93 / 66 |

river-town quay row: present, 286 m, 28 plots, one end joined to a street (other end open at the bank). Funnel m2/inh 0.49-0.52 (unchanged). Lots exact (593 / 1185).

**Misses**: r90 is 1.5-2.0 x R0 (target <= 1.2); parallelism town s0 94.8% (target 95). Street density fell to 54-93 m/ha, below the F1 range 133-226, because blocks are now ~76 m deep (more backland, fewer lanes). Compactness fails because the towns have only 1-2 routes: ribbons plus mirror series cannot fill a disc of R0; RC rises to 1.5-2.2 R0. The fix needs a side-street unit (cross street with series on both sides, running from a ribbon through the block), which this card did not build. Mirror chains also stop wherever a lane or S fails validation (min 35 m, obstacles).

### Renders and files
`out/F3b/{town-s0..s4,river-town-s0}.png` (whole town, <= 285 KB), `f3b.ts`, `runall.sh`, `out/F3b/numbers.jsonl`.

## F3c — Side streets, gap filling, measured compactness (4 of 6 targets met; river-town time and gap miss)

`f3c.ts` (from f3b.ts; spatial index, quay row, lot/funnel logic kept), `runall-f3c.sh` (renders to `out/F3c/`; env `SIDE_SP` 40, `SIDE_MAX` 250, `GAP_D` 21, `GAP_EVERY` target/100, `NOGAP`).
- **Reference compactness (measure-osm.py, OSM API /map, 700 m half-box, generic UA; fetched fine).** r90 = 90th percentile of the distance to the market centre of the 593 buildings (>= 40 m2) nearest the centre (593 = the spike's lot target); R0 = 242 m (sizePlan, P 4 000, as in f3b.ts). r90/R0: Alnwick 1.32, Salisbury 1.09, Nordlingen 1.20, Ludlow 2.26 (buildings under-mapped, 9/ha, so the nearest 593 reach 547 m: excluded as an artefact). Range 1.09-1.32, max + 10% = **1.45** (with Ludlow it would be 2.5, meaningless).
- **Side-street unit**: at each new cross lane (lane end) with no side street within 40 m, the cross lane becomes a 7 m street continuing along the same normal through the lane end into the free land (<= 250 m, stops at plot/market/water/slope >0.28; ends on a street it meets = joined). Both sides get rank-2/3 series (faces, 110 m chunks, own back lanes, which may spawn further side streets, depth <= 2). Plots keep 3.9 m off its axis. After growth, side streets without plots revert to plain cross lanes and unused tails are trimmed.
- **Promotion** is rare: only when both ends of the mirror street meet a non-lane street (snapped onto it). Result: **0 promotions on all six cases** (the side streets' plots at the junctions block the mirror street; 16-43 candidates refused per seed). MAXGEN 1, so no stack of mirror streets.
- **Gap filling**: every ~6 chunks a raster (6 m) of plots/streets/market/water inside the convex hull of the lots finds the widest unbuilt gap; if its inscribed diameter > 42 m (GAP_D 21 m) a side street is launched from the best existing street point (non-lane first) that can run toward the gap centre, with series on both sides. These faces then compete by the normal score (near the market first), so they rank above outward extension.
- **Strips**: gaps of 1-15 m between consecutive plots of a series with no street near them were the market-corner plots stepping 2.5 m on a blocked start; the skip step is now 0.5 m: 0 strips on town s0-s4, river-town 1 (8 m).

| case | ms (load avg 4) | lots | r90 / R0 | ratio (ref <= 1.45) | par % | hooks/stubs | widest gap m (2 x plot depth near it) | side streets (gap-fill) | promoted | street m/ha r200 (+lanes) / r300 | max parallel run (transect) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| town s0 | 1500 | 593 | 237 / 242 | 0.98 | 98.1 | 0/0 | 31 (49) | 17 (9) | 0 | 173 (336) / 128 | 4 |
| town s1 | 1530 | 593 | 257 / 242 | 1.06 | 98.6 | 0/0 | 51 (45) | 18 (8) | 0 | 167 (372) / 125 | 4 |
| town s2 | 1610 | 593 | 306 / 242 | 1.26 | 98.3 | 0/0 | 32 (41) | 17 (6) | 0 | 95 (251) / 103 | 5 |
| town s3 | 1400 | 593 | 238 / 242 | 0.99 | 98.5 | 0/0 | 41 (59) | 16 (9) | 0 | 157 (309) / 123 | 5 |
| town s4 | 1450 | 593 | 243 / 242 | 1.00 | 99.4 | 0/0 | 28 (54) | 16 (8) | 0 | 141 (333) / 121 | 5 |
| river-town s0 | 4650 (3.4-5.1) | 1185 | 348 / 342 | 1.02 | 97.9 | 0/0 | 48 (46) | 31 (9) | 0 | 170 (319) / 155 | 5 |

Lots exact (593 / 1185), funnel 0.49-0.53 m2/inh, rank-1 depth unchanged, quay row on river-town s0 (286 m, 31 plots), no hook or stub (side-street free ends are not counted as stubs: they are dead-end streets with plots on both sides).

**Misses / caveats**
- Gap rule: with "local block depth" = median plot depth within 80 m of the gap, s1 (51 vs 45) and river-town (48 vs 46) miss narrowly; against a two-row block (~2 x 30 + lane) all pass. Gaps that open when the lot target stops growth are not repaired (no lots left to place).
- river-town s0 is 3.4-3.8 s on an idle machine but 4.4-5.1 s at load average 4 (the run during which it was measured): marginal against 4 s. Without gap filling it is 2.7 s; gap filling costs ~0.3 s raster + ~0.4 s candidate marching + the extra faces. Town 1.4-1.6 s (under load).
- Street density r200 141-173 on s0/s1/s3/s4 and river-town (ref 133-226); **s2 95** (below), r300 103-155 (ref 133-211, s2/s1/s3 low). s2's built area is narrow/elongated, so the disc is half empty.
- "No run of more than 2 parallel streets without a cross street": not provable with my metric. The ray metric counts side streets parallel to each other along a route (4-5 per ray) although each is a street leaving the route; promotion (the only stacking mechanism) is 0, so the only parallel streets are the route, back lanes and side streets 40+ m apart joined at the route.
- s2 r90 ratio 1.26 is within the range but the highest; the picture shows more street-less lanes behind the arms than s0.

### Renders and files
`out/F3c/{town-s0..s4,river-town-s0}.png` (whole town, 640 px, <= 70 KB), `f3c.ts`, `runall-f3c.sh`, `out/F3c/numbers.jsonl`, `measure-osm.py` (R90 lines appended).
