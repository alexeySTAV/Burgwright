# Reserves and frontage: markets, churches, castles and the depth of rank-1 plots in historic towns

Status: research note, not merged into any design doc. Written 2026-12-09. Plain numbers in metres and m².

**Method and caveats.**
- **OpenStreetMap measurements [measured].** 16 towns (York, Chester, Ludlow, Alnwick, Salisbury, Stamford, Lavenham, Lübeck, Nördlingen, Rothenburg, Freiburg, Bruges, Tallinn, Kraków, Wrocław, Telč), fetched with Overpass (mirror overpass.private.coffee) and measured with my own ray-casting script (outside the repo). Kutná Hora and Zamość were fetched only partly and are dropped. Each town was queried in a circle of 450 to 1 000 m around the main market.
- **OSM shows today's footprints, not historic ones.** Wars (Lübeck, Wrocław), 19th-century street widening (Bruges, Chester, Kraków), ring-road demolitions and in-filled markets all change numbers. The market polygons in OSM include the carriageway, so they are 10 to 25% larger than the open ground between facades. Where it matters I say so.
- **Ray-cast measures.** From a sample point on a market edge (every 8 m), on a main street (every 10 m, both sides) or on a wall (every 15 m), I cast a ray perpendicular to the edge. "Facade offset" = distance to the first building. "Next parallel street" = distance from that facade to the first street whose segment is within about 24 degrees of parallel to the origin edge (it excludes side streets). This is **block thickness measured from one facade**: the distance a plot that fronts the origin edge can run before it meets another street. It is the number that bounds rank-1 plot depth. Streets in OSM include footways, service lanes and alleys, so a "next street" can be a narrow back lane.
- **Literature [lit].** Search was shallow. What I actually read is marked **[read]** (British History Online RCHME Salisbury; Wikipedia pages for Wrocław, Kraków, York churches; polish lokacja summaries; Royal Holloway/Historic England friary snippets). **[recall]** means from the secondary literature as I remember it and is not checked. Several books named in the brief (Conzen, Slater, Beresford, Keene, Hohenberg & Lees, Humpert & Schenk) could not be reached; nothing below is quoted from them as read.
- Marks: **[S]** sure, **[M]** medium, **[U]** unsure. Population figures for the towns are my own rough estimates for the late medieval to early modern period and are all **[U]**.

---

## 1. Summary table

| Quantity | Research value (range; median) | Sources | Generator now | Verdict |
|---|---|---|---|---|
| Main market area, organic towns P 2 000 to 10 000 | 1 400 to 15 000 m²; about 0.5 to 1.6 m² per inhabitant, median about 0.9 | OSM (Alnwick 2 068, Ludlow 1 355, Rothenburg 5 094, Salisbury 7 978, Tallinn 5 543, Freiburg 14 678) [M] | clamp(1300 + 0.14 P, 1500, 6000): 1 900 at P 4 000, 2 300 at P 7 000 | **Drifted low** from P about 5 000 up (factor 2 to 6 low at P 7 000 to 10 000) |
| Main market area, planned Central-European towns (P 15 000 to 30 000) | 36 000 to 40 000 m² (Kraków 40 231, Wrocław 36 267; official 37 900 and 37 914) | OSM; Wikipedia [read] | cap 6 000 | **Drifted** (6 to 7 times too small for locatio towns; fine for English organic towns) |
| Main market shape | Rectangle/near-square in planned towns (aspect 1:1 to 1:1.5); elongated "street market" (aspect 3:1 to 6:1) in English organic towns; triangular/wedge at gates and junctions | OSM min-bbox; Wrocław 213 x 178; Kraków about 200 x 200 | "irregular polygon" | Missing a type choice (street market vs rectangle) |
| Facade offset (market edge to first facade) | 5 to 18 m, median 12 to 15 m (carriageway included) | OSM, 16 towns | not modelled | Missing (see rule R3) |
| Plots fronting the main market | Planned: 36 to 60 (Wrocław 36 original: 10+10+8+8; Kraków 8 plots per block, 21 m wide); English small market: 15 to 25 | Wikipedia Wrocław [read]; Kraków dim. [lit] | plots between plaza and back lane | Consistent in kind, count not stated |
| Depth of plots from market facade to next parallel street | all squares of at least 1 200 m²: P10 12, P25 25, **median 42**, P75 65, P90 90 m | OSM, 49 squares | back lane 30 m (doc) or 60 m (code) | 30 is at P25, 60 at P75: **both are inside the range; neither is the median.** Prefer 40 +/- 15 |
| Back lane behind the market row | Often absent in English planned towns (New Sarum "lacked the back lanes common in other medieval towns", access by arched passages [read]); common in Central Europe as a lane or a second street | RCHME Salisbury [read]; OSM | always present | **Make it optional** |
| Block thickness from a main-street facade to the next parallel street | P10 26, P25 43, **median 65**, P75 89, P90 112 m (median of 16 town quantiles) | OSM, 16 towns, about 3 500 rays | strips of 15 to 30 m exist | **Strips of 15 to 30 m are in the bottom 10% of reality** |
| Rank-1 plot depth implied | Back-to-back plots on a 55 to 75 m block give 27 to 38 m each; a single-sided block gives 45 to 65 m | derived | 30 to 45 target | Consistent with target, **if strips are not squeezed** |
| Churchyard area (parish) | P10 280, P25 960, **median 1 670**, P75 2 700, P90 6 400 m² (n = 54 mapped polygons; includes some large burial grounds) | OSM | "a whole small block or an octagon" | Consistent in order of magnitude (a small block of 1 500 to 3 000 m² fits) |
| Parish church footprint | P25 380, median 590, P75 1 320 m² | OSM, 154 buildings | not stated | n/a |
| Churchyard position | 76% have at least 60% of their outline on a street; 20% partial; 4% deep inside a block (n = 54). For church buildings: 51% street-facing, 34% corner/partial, 16% buried | OSM frontage share | block-whole or octagon on street side | Consistent. Add a 15% "buried behind frontage" option |
| Parishes vs population | Dense old English cities 1 per 200 to 450 inhabitants (York about 45 in 1300); planned or newer towns 1 per 2 000 to 10 000 (Salisbury 3 at 7 000 to 8 000; Lübeck 5 at 22 000) | Wikipedia York [read]; RCHME Salisbury [read]; recall | not stated | Missing: needs a per-culture rule |
| Cathedral close / large precinct | Salisbury Close 83 acres (34 ha) [read]; friaries 1.9 to 3.1 ha (London), 2.9 ha (Dunwich), 3 to 6.5 ha (Derby), about 2.4 ha (Trim, 12% of a 49-acre walled town) | RCHME; Royal Holloway; Historic England | not stated | Missing |
| Castle with baileys | Lincoln bailey 6 acres (2.4 ha), 13.75 acres (5.6 ha) with ditches [lit]; Alnwick 3.4 ha in OSM (real about 7 ha) [M]; Wawel 5.6 ha; Telč 1.1 ha (palace only) | OSM; Lincoln sources | "size not fixed" | Missing; propose 1.5 to 6 ha |
| Castle distance from main market | 200 to 800 m (Telč 219, Alnwick 311, Chester 576, Kraków/Wawel 806); on or adjacent to the wall line in 5 of 5 | OSM | `edge` 0.55 R from the market | **Consistent for the centroid**; outer edge should reach the wall line |
| Wall lane (wall to first building) | P10 3, P25 9, **median 16**, P75 30, P90 46 m (12 towns); first street immediately behind the wall: median 9 m (P25 4, P75 19) | OSM | not stated | Missing |
| Secondary markets | 600 to 3 000 m², median about 1 500; 60 to 320 m from the main market; typically a street widening, junction wedge or gate forecourt | OSM (Nördlingen 4; Rothenburg 3; Salisbury 3; Stamford 1) | 600 to 1 500 m², fronting main street | Consistent; extend the upper bound to about 3 000 |

---

## 2. Q1: Market places

### 2.1 Area against population (OSM, main market polygon of each town)

Population is my estimate for the era the town looks most like [U]. "Area" is the OSM polygon (includes the roadway around it, so about 10 to 25% above open ground). Where a square is split into several polygons, I took the largest one on the market axis.

| Town | Polygon (OSM name) | Area m² | Min-bbox L x W (m) | P (est. [U]) | m² per inhabitant | Type |
|---|---|---|---|---|---|---|
| Lavenham | (not mapped as square; market place only) | n/a | | 2 500 | | triangular, organic |
| Ludlow | Market Square (Castle Square/Broad Street) | 1 355 | 73 x 22 | 2 500 | 0.5 | street market |
| Alnwick | Market Place | 2 068 | 72 x 47 | 3 000 | 0.7 | irregular rectangle |
| Stamford | High/Broad Street widening | 4 117 | 305 x 132 | 3 500 | 1.2 | street market (very long) |
| Rothenburg | Schrannenplatz / Marktplatz | 5 094 / 1 229 | 96 x 72 / 48 x 33 | 6 000 | 0.85 / 0.2 | two linked squares |
| Salisbury | Market Square | 7 978 | 131 x 77 | 7 000 | 1.1 | rectangle in a grid |
| Tallinn | Raekoja plats | 5 543 | 95 x 79 | 8 000 | 0.7 | rectangle |
| Freiburg | Münsterplatz (market) / Münstermarkt | 14 678 / 3 428 | 161 x 120 / 149 x 53 | 9 000 | 1.6 / 0.4 | open rectangle at the church |
| Chester | Chester Market (market hall) | 3 868 | 82 x 57 | 6 000 | 0.6 | covered, modern |
| York | Shambles Market | 2 521 | 86 x 78 | 12 000 | 0.2 | later; no single central market |
| Bruges | Burg | 7 368 | 121 x 96 | 40 000 | 0.2 (plus Markt) | pair of squares |
| Lübeck | Markt (largest ped. polygon 4 838 is the Markt strip) | about 4 800 | 203 x 75 | 22 000 | 0.2 | trapezoid, filled by Rathaus |
| Kraków | Rynek Główny | 40 231 | 251 x 214 (bbox of rotated square; official 200 x 200 = 37 900) | 15 000 (1400), 28 000 (1600) | 1.4 to 2.7 | planned square |
| Wrocław | Rynek | 36 267 | 214 x 180 | 20 000 to 25 000 | 1.5 | planned square, 213 x 178 [read] |

Reading:
- **Organic English and German towns of 2 000 to 10 000 inhabitants:** 0.5 to 1.6 m² per inhabitant, median about 0.9; absolute 1 400 to 15 000 m². The area grows roughly linearly with P in this band, not with a floor of 1 300 and slope 0.14. [M]
- **Large old cities (York, Bruges, Lübeck, Norwich-type):** no single huge plaza; the market is 3 000 to 8 000 m² and the city has *several* markets (see Q6). Per-inhabitant values fall to 0.2. [M]
- **Planned locatio towns (Kraków 1257, Wrocław about 1242):** a deliberate 36 000 to 40 000 m² Ring, set at about 4 blocks, whatever the population at founding was (a few thousand). [S for the figures, via Wikipedia and OSM]
- Small Polish and Czech lokacja towns have a Ring of 60 x 60 to 100 x 100 m (3 600 to 10 000 m²) [recall, M; not measured here].
- The Kraków locatio uses plots of 72 x 36 Kraków ells (about 42 x 21 m), eight per block, blocks about 84 x 84 m (pl.wikipedia "Lokacja Krakowa"; Ochrona Zabytków 1955 [lit via search snippet; conflicting 47 m values were not confirmed]). The Rynek covers four blocks. [M]
- Wrocław Rynek: originally 36 equal townhouse plots (10 north, 10 south, 8 east, 8 west); today 60 numbered plots; a central block (Rathaus, Sukiennice, Kramy) stands in it; eleven streets lead to it (two at each corner, two lanes). [read, Wikipedia]

### 2.2 Shape
- **Street market (Ludlow, Stamford, Alnwick's Bondgate, Salisbury's Blue Boar Row axis):** aspect 3:1 to 6:1, one street widened. Typical English organic form. [M]
- **Rectangle or near-square (Kraków, Wrocław, Salisbury, Tallinn, Freiburg):** aspect 1:1 to 1.5:1. Planned.
- **Triangular or wedge (Lavenham, Rothenburg Kapellenplatz, many gates):** at a road fork; OSM min-bbox of 65 x 26 for Kapellenplatz. [M]
- The generator's single "irregular polygon" misses the two ends of this spectrum. Suggested: choose street-market, rectangle or wedge from the settlement's planned/organic origin.

### 2.3 Facade offset and market-frontage plot depth
- Median distance from the OSM market outline to the first building facade: 5 to 18 m, typically 12 to 15 m (Alnwick 10.8, Ludlow 11.7, York 11.7 to 18.6, Kraków 15.8, Wrocław 19.1, Tallinn 15.2). The outline includes the roadway and arcades or pavement. So an open market of 1 500 m² "between facades" corresponds to an OSM polygon of roughly 1 800 to 2 000 m². [M]
- **From the facade to the next parallel street ("back lane"), all squares of at least 1 200 m² pooled (n = 49):** P10 12, P25 25, **median 42**, P75 65, P90 90 m.
- Towns with a real back-street at a consistent distance: Tallinn Raekoja plats 27 to 65 m (P25 to P75), Wrocław Rynek 25 to 59 m, Kraków Rynek 24 to 66 m, Salisbury Market Square P75 = 48 m (the market is open on one side to the river meadows and the close wall), Alnwick Market Place gives 4 to 7 m for most rays (next parallel street runs right behind the frontage) but 107 to 110 m at the P75 end where the frontage backs on the castle park. [M]
- **Planned grids (Kraków, Wrocław, Salisbury, Freiburg)** are built on the "plot 21 m wide by 42 m deep" model (Kraków), "50 x 100 feet" about 15 x 30 m (Freiburg, Zähringer towns; search snippets report 50 x 100 Fuss, Bern 60 x 100 Fuss, Neuenburg 50 x 120 Fuss [lit, M]), "7 x 3 perches" about 35 x 15 m in New Sarum (115 x 50 ft, charter of 1225 [read]). So **depth of a market-frontage plot is 30 to 42 m in the planned towns I could document**.
- **Back lanes:** New Sarum (Salisbury) "lacked the back lanes common in other medieval towns; access to rear tenements was usually through arched gateways in the street frontage" [read, RCHME Salisbury]. In Salisbury the gap between two parallel streets on the east side was about the length of two burgage plots (also [read]). So a plot row of one plot depth has *no* lane behind it; the next street is two plots away. Back lanes are a feature of Conzen-type organic burgage towns (a "back lane" or "occupation road" at the plot tail, Wikipedia Back lane [read]). [M]

### 2.4 Market infill (encroachment)
- The standard pattern is temporary stalls turning permanent: "Middle Row" islands of shops, houses and sometimes an eating house in the market place. Dated examples: Chelmsford (name first recorded 1384), Colchester (probably 14th century), Witney (by the 1580s), Market Deeping ("shops standing all in a row in the middle of market street", 1563), Thaxted, Leighton Buzzard. [read, search snippets of VCH and local histories; M]
- The result is a **row of narrow plots (about 3 to 6 m wide, often 8 to 12 m deep), in the middle of the market, leaving a lane 6 to 12 m wide on each side.** Depth/width figures are inference from OSM Salisbury and Ludlow geometry plus recall; not read from a source. [U]
- In the centre of the Wrocław and Kraków Rynek, the Rathaus, Cloth Hall and Kramy block occupies 15 to 25% of the Rynek (rough from OSM; not measured as an area). [U]
- **Modelling hint:** the *effective* market is the open part after infill. To keep a market of 1 500 to 3 000 m² visible in an older town, the nominal reserve should be 1.3 to 1.8 times larger with an optional central block. [U]

---

## 3. Q2: Parish churches and churchyards

### 3.1 Counts against population
| Town | Parish churches | Time | P (est. [U]) | Persons per parish | Source |
|---|---|---|---|---|---|
| York | about 45 (39 by 1428; 35 in the later 12th c.) | 1300 | 10 000 to 15 000 | 220 to 330 | Wikipedia "Medieval parish churches of York" [read] |
| Norwich | 56 to 58 | medieval | 10 000 to 25 000 | 180 to 450 | the-past.com, norwichmedievalchurches.org [lit via search] |
| Winchester | about 56 (already declining by 1130) | 12th c. | 6 000 | about 110 | search snippet [lit, U] |
| Lincoln | 30 to 46 | medieval | 5 000 to 8 000 | 130 to 250 | search snippet [lit, U] |
| New Sarum (Salisbury) | 3 (St Edmund, St Thomas, St Martin) | by end of 13th c. | 7 000 to 8 000 | 2 300 to 2 700 | RCHME Salisbury [read] |
| Lübeck | 5 (Marien, Petri, Jakobi, Aegidien + Dom) | | 22 000 | 4 000+ | recall [M] |
| Kraków (inside the grid) | 2 parish (St Mary, St Adalbert) plus convents | 14th c. | 15 000 | about 7 500 | Wikipedia [read] for names |
| Bruges | 5 (Our Lady, St Saviour, St James, St Giles, St Walburga) | 14th c. | 40 000 | about 8 000 | recall [M] |

Reading: **two regimes**. Old English and some Continental episcopal towns have a very dense, small-parish network (one per 100 to 450 persons); planned and later towns have 3 to 6 large parishes. This is a function of origin and age, not of P alone. [M]

OSM today (churches of at least 250 m² footprint, any denomination, within the search circle, per km² of circle): York 11.0, Kraków 9.5, Tallinn 7.0, Stamford 7.1, Chester 6.7, Wrocław 6.3, Bruges 5.5, Freiburg 5.1, Telč 4.7, Rothenburg 3.9, Salisbury 3.9, Alnwick 3.5, Lübeck 2.9, Nördlingen 1.9, Ludlow 1.9. That is today's buildings including post-Reformation ones and outside the walls; use as a rough scale only (organic English/Baltic density 6 to 11 per km², planned or sparse 2 to 5). [M]

### 3.2 Churchyard area and position (OSM)

| Town | n mapped yards/precincts | Median m² | Largest m² | Share with at least 60% of outline on a street |
|---|---|---|---|---|
| York | 17 | 958 | 2 610 | 9 of 15 listed |
| Wrocław | 15 | 2 051 | 6 297 | 14 of 15 |
| Kraków | 9 | 2 702 | 16 202 | 9 of 9 |
| Stamford | 5 | 1 069 | 2 560 | 3 of 5 |
| Salisbury | 2 | n/a | 2 687 | 1 of 2 |
| Ludlow | 2 | n/a | 6 361 (St Laurence) | 2 of 2 |
| Others | Alnwick 1 (7 412), Chester 1 (1 383), Lübeck 1 (3 526), Lavenham 1 (8 482) | | | |
| **Pooled (n = 54)** | | **1 672** (P25 958, P75 2 687, P90 6 361) | | **76%** (41 of 54); partial 20% (11); deep inside 4% (2) |

- Frontage share = fraction of the outline (5 m samples) within 8 m of any mapped street. 0.6 or more means the yard sits on a block edge or is an island between streets; 0.25 to 0.6 means a corner/partial edge; less than 0.25 means buried behind other plots.
- **Church buildings (n = 154, at least 250 m²):** 51% street-facing (at least 0.6), 34% partial, 16% buried. Footprint P25 380, median 590, P75 1 320 m². [M]
- Qualitatively: St Helen, Stonegate (York) has its churchyard absorbed into St Helen's Square; Holy Trinity, Goodramgate is "secluded behind rows of old buildings, accessed by narrow alleyways" [read, Wikipedia York churches]. So the buried type exists and is typical of English cores with many parishes.

### 3.3 Distance from the main market
Church centroid to the market centre, within the search circle (so truncated to 700 m): P10 166, P25 232, **median 379**, P75 530, P90 637 m. In dense old cities (York, Norwich, Winchester) at least one church lies within 100 m of the market; in planned towns the main parish church (Kraków St Mary) stands **on** the Rynek corner, inside the plaza block, with its own cemetery in front (see the Kraków Rynek shape: St Mary's at the NE corner). [M]

### 3.4 Block cut or whole block
- Street-facing churchyards in OSM are often bounded by streets on 3 or 4 sides (islands): Kraków 9 of 9, Wrocław 14 of 15. That is the "whole block" type: a whole planned block of about 84 x 84 = 7 000 m² in Kraków; but the mapped Kraków yards have a median of 2 700 m², i.e. a **small block or a third to a half of a block**. [M]
- Cut-from-a-block ("octagon on the street side") is not a type I can confirm in OSM; edge-fronting yards of 60 to 90% outline are common instead. [U]

---

## 4. Q3: Cathedral precincts and large religious houses

- **Cathedral close:** Salisbury Close covered about **83 acres (34 ha)** (RCHME Salisbury, "New Salisbury, Siting and Layout" [read]); the chequers of the city grid are of the same order. A close of 20 to 40 ha is the extreme (a new-founded cathedral on virgin ground). Cathedral buildings themselves: Chester 3 365 m² footprint; precincts of 2 to 6 ha for York, Chester or Norwich [recall, U].
- **Friaries (mendicant houses) inside or against the walls:**
  - London Blackfriars just under 8 acres (3.1 ha); London Greyfriars 4.5 acres (1.9 ha) at its largest [Royal Holloway thesis snippet].
  - Dunwich Greyfriars grant of 4.5 acres, later 7.16 acres (2.9 ha) [Historic England list entry].
  - Derby Dominicans 8 to 10 acres, later over 16 acres (3.2 to 6.5 ha) [VCH Derbyshire snippet].
  - Trim (Ireland): Black Friary 6 acres in a walled town of 49 acres, about 12% [snippet; own arithmetic].
  - So **one friary is 2 to 6 ha**, and a town of 4 to 10 ha per friary hosting several orders loses 5 to 15% of its walled area per house. [M]
- **OSM landuse=religious** (sum inside the search circle): Kraków 46 000 m² in 9 polygons (three of 6 800 to 16 200 m²), Wrocław 34 000 m² in 15 (largest 6 300), York 17 000 m² in 17 (largest 2 600), Lavenham 8 500, Alnwick 7 400. As a share of the circle: 0.1 to 1.5% (median 0.5%). These are churchyards and small convents only; big precincts are mostly mapped as other landuse. [M]
- **Position:** friaries and abbeys sit at the **edge** (against the wall, often founded late on cheap land inside it: Norwich, Lincoln, London Blackfriars on the Thames side), cathedral closes at the edge or beside the market (Salisbury: south-east, away from the grid; Chester: next to the market, 170 m from the centre in OSM). A close at the exact centre is the exception. [M]
- Share of the walled area: not measured; indicative 5 to 15% per large house (Trim 12%) and 10 to 30% for a close in a cathedral new town [U].

---

## 5. Q4: Castles and citadels

### 5.1 Measured (OSM)

| Town | Feature | OSM area m² | Centroid distance from the market centre (m) | Position |
|---|---|---|---|---|
| Alnwick | Alnwick Castle (inner polygon only) | 33 502 | 311 | edge; castle adjoins the town's west end; wall fragment (536 m) |
| Chester | Chester Castle (inner bailey, partial) | 3 647 | 576 | south-west corner on the wall and river |
| Telč | Zámek | 11 069 | 219 | in the town circuit; palace opens on the market square at one end |
| Kraków | Wawel | 55 972 | 806 | outside the 1257 grid, on its own hill, linked by Grodzka |
| Kraków | Pałac Biskupi (bishop's palace) | 2 675 | 265 | inside the town |
| Wrocław | bastions | 1 550 to 21 500 | 706 to 952 | on the later wall circuit |

- Ludlow Castle, York Castle and Salisbury (Old Sarum) were not found as `historic=castle` polygons in my circle; no number.
- Wall length mapped in the same circles: York 4 040, Chester 5 050, Rothenburg 7 280, Kraków 5 140, Tallinn 4 250, Nördlingen 1 710, Ludlow 1 390.
- **Literature [lit]:** Lincoln Castle bailey 6 acres (2.4 ha), 13.75 acres (5.6 ha) with ditches ([ADS Lincoln castle report, Gatehouse record], snippets); castle-yard of the 19th-century gaol about 7 acres. Castles with several baileys (Alnwick, Windsor) reach 5 to 8 ha; small town castles (motte plus bailey) 0.5 to 2 ha [recall, M].

### 5.2 Rules the data support
- Castle site is **on the wall line or at a wall corner** (Chester, Alnwick, Telč, Lincoln, Conwy, York). 5 of 5 measured cases touch or abut the circuit. [M]
- Distance from the main market 200 to 800 m; in a town with envelope radius 400 to 700 m the centroid sits at 0.4 to 1.0 R. The generator's 0.55 R is a fair mid-value for the centroid, but the *outer edge* of the castle should reach the envelope.
- **Esplanade / ditch:** not measurable in OSM (ditches are not mapped systematically). Lincoln: ditches roughly double the area (13.75 against 6 acres), so a ditch ring 15 to 30 m wide is realistic. [M]
- **Castle-town (castle at the centre):** Telč is the clean example: the town's single square lies at the castle gate (distance 219 m, the square is on the approach axis). Also Kraków: Grodzka street runs castle to Rynek. [M]

---

## 6. Q5: Distances that govern rank-1 depth

### 6.1 Main street to the next parallel street (block thickness)
Per-town quantiles of "distance from a main-street facade to the next parallel street", measured perpendicular from both sides every 10 m (the main streets named in each town; 150 to 550 rays per town):

| Town | P10 | P25 | P50 | P75 | P90 |
|---|---|---|---|---|---|
| Alnwick | 19 | 43 | 61 | 99 | 130 |
| Bruges | 41 | 55 | 74 | 103 | 125 |
| Chester | 3 | 26 | 51 | 81 | 112 |
| Freiburg | 26 | 42 | 64 | 90 | 120 |
| Kraków | 37 | 71 | 84 | 89 | 99 |
| Lavenham | 27 | 47 | 65 | 69 | 104 |
| Ludlow | 20 | 49 | 65 | 93 | 124 |
| Lübeck | 35 | 58 | 80 | 98 | 114 |
| Nördlingen | 25 | 41 | 68 | 89 | 107 |
| Rothenburg | 34 | 47 | 73 | 83 | 113 |
| Salisbury | 26 | 38 | 72 | 93 | 111 |
| Stamford | 28 | 47 | 71 | 86 | 100 |
| Tallinn | 22 | 33 | 62 | 83 | 110 |
| Telč | 33 | 44 | 58 | 66 | 107 |
| Wrocław | 15 | 22 | 50 | 78 | 95 |
| York | 22 | 30 | 65 | 99 | 116 |
| **Median of towns** | **26** | **43** | **65** | **89** | **112** |

Same measure including any street, not only parallel ones: medians 21 / 36 / 56 / 78 / 101.

- Reading: **the street behind a main-street plot row is usually 43 to 89 m away (median 65 m).** Two back-to-back rows of 30 to 40 m fit well; a single row of 45 to 65 m is also normal. A 15 to 30 m strip appears only at the bottom 10% (P10 = 26). In the planned towns where I have the dimensions (Kraków block 84 m with two 42 m plots, New Sarum 7 perches (35 m) deep plots, Freiburg 30 m plots) the depth is 30 to 42 m. [M/S]
- Chester's P10 of 3 and the wide spread are Chester Rows and Roman alignments with passages; York's 22 to 30 are the Shambles and snickelways. These are lanes through plots, not true back streets.
- Main street to building facade (street half-width plus pavement): median 6.4 m (range 5.3 to 9.8 m across towns), i.e. the street is 10 to 16 m wide between facades. [M]

### 6.2 Market edge to back lane
See 2.3: median 42 m from the market facade; P25 25 m, P75 65 m. Market-frontage plots can therefore be as deep as main-street plots (30 to 45 m). A back lane at 30 m is a perfectly normal design; one at 15 to 20 m is not (below P10 = 12 to P25 = 25).

### 6.3 Wall and wall lane

| Town | Wall to first building P25 / P50 / P75 (m) | Wall to first street P25 / P50 / P75 (m) |
|---|---|---|
| Rothenburg | 3 / 6 / 13 | 1 / 3 / 5 |
| Chester | 6 / 12 / 30 | 1 / 4 / 7 |
| York | 5 / 9 / 29 | 3 / 6 / 19 |
| Kraków | 4 / 15 / 30 | 3 / 8 / 13 |
| Tallinn | 8 / 16 / 29 | 5 / 13 / 19 |
| Salisbury | 9 / 17 / 26 | n/a |
| Wrocław | 11 / 21 / 39 | 5 / 10 / 22 |
| Telč | 14 / 25 / 37 | n/a |
| Ludlow | 15 / 28 / 37 | 7 / 14 / 27 |
| Nördlingen | 11 / 30 / 38 | 6 / 20 / 29 |
| Bruges (partial) | 16 / 25 / 30 | n/a |
| Alnwick | 3 / 14 / 28 | n/a |
| **Median of towns** | **8.5 / 16.5 / 30** | **4 / 9 / 19** |

- Reading: a **wall lane (pomerium) of 3 to 10 m** runs behind the wall in most towns; the first plots start 8 to 30 m from the wall (median 16 m). Records: Newcastle 1330 lane between the Austin Friars and the wall kept clear for the mayor to ride; Norwich kept buildings back from the inner face [search snippets]. [M]
- Today's walls: OSM walls are often partial or reconstructed; surviving walls can be modern. [U]
- A plot row between a wall lane and a parallel street therefore has 25 to 60 m; the 15 to 30 m strips the generator produces next to wall-side streets correspond to a wall lane plus plots only 10 to 25 m deep, which is realistic for the outermost plots (OSM first-building P25 = 9 m, P50 = 16 m) but not for rank-1 plots.

### 6.4 Minimum block thickness
Minimum thickness of dense blocks along a main street: P10 about 26 m, absolute lower tail 13 to 20 m (Wrocław 15, Alnwick 19, Ludlow 20, Chester 3 via passages). Minimum for a double row of plots: 2 x 15 m (Freiburg standard plot) = 30 m plus nothing; a block below 30 m holds one row only. [M]

---

## 7. Q6: Secondary markets

Squares of 600 to 3 000 m² near the main market (OSM; names are the historic trade names):

| Town | Square | Area m² | Distance from centre (m) | Notes |
|---|---|---|---|---|
| Nördlingen | Brettermarkt (boards) | 2 907 | 225 | rectangle, 81 x 44 |
| Nördlingen | Schäfflesmarkt (barrels) | 1 494 | 208 | 57 x 50 |
| Nördlingen | Kohlenmarkt (coal) | 1 085 | 289 | 92 x 39 |
| Rothenburg | Kapellenplatz | 1 475 | 74 | wedge 65 x 26 |
| Rothenburg | Klosterhof | 1 632 | 199 | monastery court |
| Rothenburg | Schrannenplatz (grain hall) | 5 094 | 214 | largest, grain |
| Salisbury | unnamed squares | 2 173 / 1 551 / 1 075 | 159 / 58 / 42 | street widenings (Fish Row, Butter Cross, Silver Street) |
| Stamford | Sheep Market | 619 | 127 | 37 x 33 |
| Alnwick | unnamed | 1 051 / 1 004 / 988 | 403 / 415 / 242 | along Bondgate and Narrowgate |
| Chester | Exchange Square, Town Hall Square | 1 074 / 1 054 | 217 / 150 | 56 x 32, 47 x 24 |
| Ludlow | Events Square (Bull Ring) | 871 | 143 | 61 x 24 |
| York | St Sampson's Square | 2 075 | 80 | 57 x 45 |

- Size: 600 to 3 000 m², median about 1 500. Distance from the main market 40 to 420 m, median about 200 m. [M]
- Number: Nördlingen (P about 6 000 to 8 000, a major trade town) has at least four named specialist markets besides the main one; Rothenburg three; Salisbury three. This is a medium town with several markets; the generator's count (1 market at P 4 000, 4 at P 40 000) is **low for rich trade towns** but fine for a quiet market town. [U]
- Siting: street widenings and junction wedges on the approach streets (Salisbury Fish Row, Nördlingen), gate forecourts for livestock (Sheep Market, Stamford 127 m; hay and cattle markets generally near gates [recall, M]), quays for fish and grain (Bruges, Lübeck, Tallinn [recall]). Not verified in OSM.

---

## 8. Proposed rules

Each rule states the invariant and the evidence line it rests on.

**R1. Market-frontage plot depth.** Plots between the market and its back street are at least 25 m and aim at 30 to 45 m deep (median observed 42 m facade to back street; P25 25 m). A back lane that would leave a plot shallower than 25 m must be dropped, not placed. Evidence: Q1 2.3, n = 49 squares; plot dimensions Kraków 42 m, Freiburg 30 m, New Sarum 35 m.

**R2. Back lane optional.** In planned-grid origin towns, a row of market plots does not need a back lane; the next street may lie two plot depths (60 to 90 m) away and plots are reached by arched passages. Evidence: RCHME Salisbury [read]: New Salisbury "lacked the back lanes"; 2.3 data (P75 65 m, P90 90 m).

**R3. Back-lane distance.** Where a back lane exists, it lies 30 to 55 m (target 40 m) behind the market facade, which is 40 to 70 m behind the nominal market-edge line once the 10 to 15 m facade offset is added. The current "30 m in the doc, 60 m in code" mismatch should be resolved to a single value measured from the *market edge*, 45 to 60 m; the doc's 30 m is at the low end if it means from the market edge. Evidence: 2.3 median 42 m facade to back street plus 12 to 15 m facade offset (OSM polygons include the carriageway).

**R4. Rank-1 strip floor.** Any strip that will carry rank-1 plots must be at least 45 m thick (two rows of 22 m) and ideally 55 to 90 m; strips below 35 m must be merged into the neighbouring block or be given a single row of 20 to 30 m rank-2 plots. Evidence: 6.1 (median of towns P25 43, P50 65, P10 26: a strip of 15 to 30 m is the bottom decile of real blocks).

**R5. Reserve spacing from main streets.** Do not place a reserve (plaza back lane, churchyard, park, castle precinct) so that a main street's frontage strip is squeezed below the R4 floor on either side; place the reserve's *edge* on a block boundary, or leave 55 to 90 m between the main street and the reserve edge (block thickness). Evidence: 6.1.

**R6. Wall lane.** Keep a wall lane 4 to 10 m wide inside the wall (median first street behind the wall 9 m; P25 4); first plots start at least 8 m (median 16 m) from the wall. Rank-1 streets should not be asked to fit between a wall lane and another street unless the strip is at least 45 m (R4). Evidence: 6.3.

**R7. Market area against population.** Replace clamp(1300 + 0.14 P, 1500, 6000) with a population law that is about 0.9 m² per inhabitant (range 0.5 to 1.6) in the 2 000 to 10 000 band (1 800 at P 2 000; 4 500 at P 5 000; 9 000 at P 10 000), a cap of about 12 000 m² for organic towns above that, and a free choice of 30 000 to 40 000 m² for a planned locatio-type Ring. Large cities get several markets, not a bigger one. Evidence: 2.1 table (Alnwick 2 068, Ludlow 1 355, Salisbury 7 978, Tallinn 5 543, Freiburg 14 678; Kraków, Wrocław 36 000 to 40 000).

**R8. Market type.** Choose among street-market (aspect 3:1 to 6:1), rectangle (1:1 to 1.5:1) and wedge/triangle; planned origin implies rectangle; organic implies street-market or wedge. Evidence: 2.2.

**R9. Market infill.** For towns older than about 1300 and with P above about 3 000, allow a central "middle row" block (3 to 6 m wide plots, 8 to 12 m deep, 6 to 12 m lanes around), taking 15 to 30% of the nominal market; size the nominal reserve 1.3 to 1.8 times the visible open market. Evidence: 2.4 (dated examples), but the dimensions are inference [U].

**R10. Frontage plot count.** Plots fronting the market = market perimeter divided by plot width: 15 to 21 m in planned Central-European towns, 5 to 13 m in German merchant towns (Lübeck 5 to 13 m), 6 to 12 m in English burgage towns. Evidence: Wrocław 36 original plots on about 780 m perimeter; Lübeck plot widths.

**R11. Parish count by origin.** Dense old-town regime: one parish per 200 to 450 inhabitants up to a cap of about 40, positioned 100 to 600 m from the market, churchyards 300 to 3 000 m². Planned/new-town regime: 2 to 6 parishes at P 7 000 to 40 000 (one per 2 000 to 8 000), the main one on the market corner. Evidence: 3.1 table.

**R12. Churchyard position.** 75% on a block edge or as an island bounded by streets on 3 to 4 sides, 20% on a corner or partial edge, 5 to 15% buried behind frontage with a passage access. Median 1 700 m² (P25 1 000; P75 2 700; island 3 000 to 7 000 in planned grids). Evidence: 3.2.

**R13. Precincts.** A cathedral close or abbey precinct 5 to 30 ha only for episcopal or monastic towns; friary 2 to 6 ha each, up to 3 per town, placed at the wall edge. Evidence: Section 4.

**R14. Castle.** Castle plus baileys 1.5 to 6 ha (small 0.5 to 2 ha), on the wall line or at a wall corner, centroid 0.4 to 1.0 R from the market and its outer edge reaching the envelope; a ditch or esplanade 15 to 30 m wide around the landward side. A castle-town (castle at the centre) puts the market on the castle's approach axis within 100 to 250 m of the gate. Evidence: 5.1 and 5.2.

**R15. Secondary markets.** 600 to 3 000 m² (median 1 500) at 40 to 420 m from the main market, as widenings or wedges on a rank 1 or 2 street, at gates for livestock and hay, at quays for fish and grain; a trade town of P 6 000 to 10 000 may have 3 to 4. Evidence: Section 7.

---

## 9. Unsure / not verified

1. **Population estimates** of each town are mine and rough. The market-area-per-inhabitant law (R7) inherits a factor of about 2 uncertainty. [U]
2. **OSM is today's town.** In Kraków, Chester and Bruges streets have been widened; in Lübeck and Wrocław war damage rebuilt blocks; in York the Shambles market is a later rebuild. Median block thickness is likely a little too large in cities with infill demolition (squares) and a little too small where passages were added.
3. **"Next parallel street" can be an alley or a footway** (service ways are included). A true back lane and a through-passage cannot be told apart. This pulls the lower quantiles (P10, P25) down. For the block-thickness result, I trust the median and P75 more than P10.
4. **No wall data** for Lübeck, Freiburg, Salisbury (partial), Bruges (25 m only). Wall-lane values are from 12 towns; the wall may be a rebuild.
5. **Castles:** only five measurable; Ludlow, York and Lincoln are not mapped as polygons I could find; ditch width and esplanade are only inferred from Lincoln's 6 versus 13.75 acre figures.
6. **Literature not read:** Conzen (Alnwick 1960, Ludlow), Slater, Beresford, Keene (Winchester), Baker and Holt, Hohenberg and Lees, Humpert and Schenk. Statements from them are recall or from snippets and not used for hard numbers, except Zähringer plot sizes (search snippets) and Kraków's 72 x 36 ells (a Polish article snippet).
7. **Middle Row dimensions** (R9) are inferred, not sourced; only the existence and dates (14th to 16th century) come from local-history sources.
8. **Counting plots on a market** (R10) uses Wrocław's number from Wikipedia and an assumed perimeter; not counted in OSM.
9. **Churchyard polygons** in OSM mix cemeteries, convent grounds and parish yards; the P90 of 6 400 m² is dominated by non-parish ones. The median is the safer number.
10. **Kutná Hora and Zamość** (planned sites to test the locatio rule) were not obtained: the Overpass mirrors returned errors repeatedly. A check of Polish and Czech small-town Rynek sizes (R7 planned branch) remains open.
