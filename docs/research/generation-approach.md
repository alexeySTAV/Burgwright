# Is the land-first town generator sound by design? Review and recommendation

Date: 2026-12-10. Reviewer: research agent (Opus), at the orchestrator's request. Scope: M2 §6.5.1
(land-first pipeline), §6.5.4, §6.5.5, §6.5.8, §6.6, §13, checked against the cp6/cp7 renders in
`spikes/M2/approach-review/` and a few code paths in `packages/layers/src/shared/landfirst/`.
Status: advisory. Nothing here is a decision. It is input for Alexey and for a possible amendment.

---

## Executive summary

**Verdict: the approach is flawed at the plot and market level. Tuning will not fix it. Keep the
macro skeleton (water, routes, mains, crossings, walls, land value), and replace "footprint → recursive
block split → carve plots into blocks → derive buildings per plot" with frontage-first growth by plan
units: plot series laid along routes, back lanes and blocks arising from the plot backs, and markets
as widened frontage.**

1. Our pipeline treats the **block** as primary and the plot as what is left over. Real towns did it
   the other way round. Surveyors laid out **plot series along a route**, and back lanes and blocks
   followed from where the plot ends met (Conzen, Slater, Lilley). Forcing plots into blocks that an
   area-driven splitter drew produces triangles, remainders, bisector corners and deep empty tails by
   construction. `plots.ts` (2 262 lines, most of them corner, remnant and market-ring exceptions)
   shows the cost.
2. Most of the recent rules (strip floor, thin-strip merges, square-ends rejection, depth caps, edge
   lanes) are **after-the-fact corrections** of a geometry that was never shaped by plots. Each one
   refuses or deletes streets to move a test number. That is why each fix card made the picture
   worse: fewer streets, bigger blocks, more land that no frontage reaches.
3. **Markets are reserved holes, not frontage.** The main plaza only works because a `role: plaza`
   street ring wraps it. Secondary markets are quadrilaterals set 0.35 m off a main (`sites.ts`
   `tryReserve`) whose other three sides are not streets, so no plot can face them. "Nothing faces
   the city's secondary markets" follows directly from the data model.
4. **§13 targets reward the wrong thing.** Fixed bands for rank share, median depth per rank and cover
   are coupled through block geometry. Meeting one moves the others, and the cheapest lever is
   inflating plots or deleting streets.
5. Recommendation: a spike (`spikes/M2/frontage-first`, town P 4 000, about 5 cards) that grows
   plan units from the existing mains, with the market as a funnel or widening and buildings as rows
   per series. Success is judged against real plans at the same scale (Alnwick, Ludlow, Salisbury,
   Nördlingen). If the spike passes, one amendment replaces §6.5.1 steps 3 and 6–9, §6.5.4 and part
   of §13.
   Confidence in the diagnosis: high. Confidence that the replacement will look better: medium-high.
   Confidence in the effort estimate: medium.

---

## 1. How real towns got their plan (12th–19th c.)

### 1.1 Routes first, then plots along them, then blocks
- **Conzen's plan elements and plan units.** Conzen (*Alnwick, Northumberland: a study in
  town-plan analysis*, 1960/1969) splits the ground plan into three elements: streets, plots and
  building block-plans. A **plan unit** is an area where all three are internally homogeneous
  because they were laid out together, at one time and for one purpose (a market street series, a
  later extension, a suburb). A town is a **mosaic of plan units of different dates**, not one
  gradient from centre to edge. [high]
- **Plot series along a street.** In founded and in "organic" towns alike, burgages were laid out
  as a **series of parallel strips at right angles to an existing or newly drawn street**, measured
  in perches. Conzen's Alnwick widths cluster at fractions and multiples of a 28 ft module (our
  §6.5.1 step 8 already uses his Table I). The **rear boundaries of a series form a common back
  line**, and the **back lane** runs along that line, so it is an effect of the plots, not a cut
  into a block. Slater and Wilson's Northumberland metrology (Warkworth, Stratford) and Lilley's
  work on the planned towns of Edward I (surveyed with accuracy of about 1 m, GPS-checked) show the
  same order: the line of the street, then a measured series, then the back line. [high]
- **Blocks are residues.** A block is whatever lies between two series' back lines and the streets.
  Where two series back onto each other there is a common rear boundary or a back lane. Where they
  don't meet there is **backland**: orchards, crofts, precincts, later infill. Large unplotted
  interiors are normal in a medieval plan, and they are labelled as gardens or closes, not cut into
  deep house plots. [high]
- **Cross lanes** (vennels, wynds, Gänge, closes) are inserted through a series at intervals to
  reach the back lane or backland. Their spacing follows access need, often one per 60–150 m of
  frontage. They are not area splits. [medium; spacing range is my estimate from plans of Alnwick,
  Ludlow and Edinburgh, not a measured figure]
- **Corners.** At a junction the series on the more important street runs to the corner. The corner
  plot fronts the main street and has its side on the cross street. The cross street's series starts
  behind the corner plot's back line or its side boundary. There is no bisector cut. Haslam (2017)
  discusses corner burgages in rectilinear early towns. [medium-high]

### 1.2 Market places
- **Typology** (Conzen; Slater, "market places" chapter in his edited volumes; Kostof, *The City
  Shaped*, 1991, and *The City Assembled*, 1992):
  - (a) **Street market**: the high street widens into a spindle or cigar between two frontage lines
    that diverge and re-converge (Alnwick's Bondgate/Market Street, many Bavarian Straßenmärkte).
  - (b) **Funnel or triangle at a route junction**: two or three approach routes converge and the
    frontages enclose a wedge (Beverley's Saturday Market and its attenuated southern fish-market
    end, Ludlow, Salisbury's Fish Row and Butter Cross, which are street widenings).
  - (c) **Rectangular square** in planned foundations (Rynek, bastide place, Winchelsea's market
    insula), often one omitted block of the grid.
  In every case **the market's edge is the building line of plot rows that face it.** Its area
  follows from the frontages, not the other way round. [high]
- **Market colonisation (encroachment).** Stalls became permanent shops, then houses. Islands of
  narrow plots fill the open market and leave lanes named after the goods (Butter Market, Fish Row,
  Shambles). Many towns' "secondary markets" are **remnants of one colonised market** or widenings
  on approach roads and at gates (hay and cattle markets near gates). Our
  `docs/research/reserves-and-frontage.md` §7 already found Salisbury's secondary squares to be
  street widenings. [high for colonisation; medium for gate markets as a rule]

### 1.3 The burgage cycle (building fill over time)
Conzen's burgage cycle runs in four stages:
1. **Institutive**: a house on the frontage, the rest of the plot yard and garden.
2. **Augmentative**: rear wings and outbuildings along one side of the plot.
3. **Repletive**: back ranges, courts, alleys, until the plot is almost fully built.
4. **Climax, then recession or clearance**, followed by an urban fallow and redevelopment.

The stage depends on **value and date**. Market-frontage plots in a prosperous town reach
repletion first (17th–18th c.). Peripheral plots stay at stage 1 for centuries. Two facts follow:
- frontage continuity is a constant from stage 1, because the street range spans the plot width with
  party walls;
- **rear building grows with value**, so the plots around a market are the most built-up, not the
  emptiest. [high]

Plot amalgamation (merchant houses, inns) and subdivision (halving, quartering a burgage) act on
**adjacent plots in a series**. That produces Conzen's fractional widths. [high]

### 1.4 Growth and fringe belts
Towns grew by adding plan units:
- ribbons along approach roads;
- a new parallel street on a former back lane, with a series on its far side;
- planned extensions (Neustadt);
- polyfocal growth around several nuclei: castle, abbey, merchant settlement. Brunswick's five
  Weichbilde and Prague's towns are examples.

Walls followed one phase's extent. Land just outside them became a **fringe belt** (Conzen;
Whitehand 1967, 2001) of large-plot uses (friaries, tenter grounds, hospitals, later
institutions), which later growth absorbed. [high]

---

## 2. How procedural generators approach it

| System | Core idea | What works | What fails for us |
|---|---|---|---|
| Parish & Müller 2001, *Procedural Modeling of Cities* (SIGGRAPH) | L-system roads, then **recursive subdivision of blocks into lots** | fast, robust for modern grids | Lots are residues of block splits: modern, suburban look. **Our step 6 + 8 is this pattern moved to street level.** |
| Vanegas et al. 2012, *Procedural Generation of Parcels in Urban Modeling* (CGF 31(2)) | OBB subdivision **and a straight-skeleton method that gives every parcel street frontage**, with persistence across edits | the skeleton variant yields perimeter-block parcels with frontage by construction; persistence suits operations | still block-first. Corners come from skeleton bisectors (our wedge problem). Good model for **planned** layers, not organic cores. |
| Watabou MFCG / TownGeneratorOS | Voronoi patches become wards; a ward polygon is recursively cut into building blocks ("alleys") | dense and plausible at a glance; buildings are the lots, so there are no empty tails | no plots, frontage or markets-as-frontage. Its author calls it "rather arbitrary, the goal is a nice looking map". **It hides the plot problem by filling everything with buildings.** |
| Emilien et al. 2012, *Procedural Generation of Villages on Arbitrary Terrains* (Visual Computer 28) | interest maps, then seeds and **roads that connect them**, then parcels by anisotropic conquest from roads | growth order matches villages; terrain-aware; validated against real villages | village scale only, with no burgage series or markets |
| Weber, Müller, Wonka, Gross 2009, *Interactive Geometric Simulation of 4D Cities* (CGF 28(2)) | time-stepped growth of streets, exact parcels and buildings | **growth over time with exact geometry**, matching our era-layer idea | modern land-use rules; no burgage morphology |
| Lechner et al. 2003 (agent-based); Groenewegen et al. 2009 (land-use models); Beneš et al. 2014 (traffic-driven road growth) | agents or demand fields grow the network | demand-driven street density | heavy, hard to keep deterministic and tunable, little plot detail |
| Lipp et al. 2011 (layered city layouts); Aliaga et al. 2008 (example-based layout) | editing and example-based synthesis | operation and persistence ideas | not a morphology model |

Two lessons:
- **Generators that look historically right put buildings or plots on frontage first** (Watabou by
  brute fill, Emilien by road-led parcels).
- **Generators that subdivide blocks into lots look modern** (Parish & Müller, Vanegas OBB).

Nobody I found publishes a burgage-series generator. Conzen's plan units are a rigorous enough
description to build one. [medium-high; the literature search was not exhaustive]

---

## 3. Diagnosis of our pipeline

Each item names where it lives and why tuning cannot fix it.

**D1. Block-first partition (§6.5.1 step 6, `split.ts`).** Streets inside the footprint exist only
because a cell exceeds `BLOCK_AREA_*` or a maximum length. The cut is placed by an orientation
field, then filtered by junction spacing, square ends, strip floor and thickness.
- Nothing in that loop knows where plots will go, so block shapes are arbitrary polygons
  (trapezoids, wedges, five-sided cells).
- Step 8 then has to fit strips into them: bisector corners, "V and triangular blocks", remainders
  "split among the plots whose backs touch", croft plots beyond the depth cap, merge rules for
  shallow corner pieces.
- Every gallery defect at plot level (triangles in the city core zoom, fan-shaped plots, huge
  interior pieces) comes from this mismatch.
- Tuning block constants changes which defects appear, not whether they appear.

**D2. Street-removing correctors.** These rules reject or remove streets to protect plot-depth
metrics:
- the strip floor (step 5b and the step 6 rejection);
- thin-strip merges that delete the lesser street (step 7);
- square-ends rejection, which leaves a cell unsplit when no candidate passes (Amendment 28);
- edge lanes stopped one plot depth inside the outline;
- the served pass (step 9).

Each one, locally correct, makes blocks bigger, and bigger blocks leave more land that no series
reaches. That land becomes deep remainders or empty tails. **This is the mechanism behind "fewer
streets, bigger blocks than cp6".** In real towns, a block that is too deep gets a back lane or
backland, not deeper plots.

**D3. Market as a reserved polygon (step 2, step 7, §6.5.4; `sites.ts`, `reserves.ts`).**
- The plaza is a convex polygon sized `clamp(0.9·P, …)` and placed before anything faces it. The
  "market rows" rule then forces 30–45 m plots and a back lane 45–60 m out. The result is the
  square ring lane in town-s0, a ring of deep plots, and big corner pieces handled by a dedicated
  "market-ring corners" rule and its remnant exceptions (`plots.ts` l. 941–1181).
- Enlarging the plaza (Amendment 27) enlarged the ring. **Alexey's "inflated surrounding lots"
  reading is correct.**
- Secondary markets are offset quadrilaterals whose non-main sides are not street edges. Series
  plots exist only along street edges, so **no plot can face a secondary market**, whatever the
  constants are.
- A real market is the space between facing building lines. Our model has no frontage concept for
  non-street open space.

**D4. Footprint first, then calibration (steps 3 and 9).** A raster blob is grown to a target
area, then the whole of steps 3–8 is rerun up to 6 times, rescaling area until the lot count is
right.
- This couples every constant to every other: block area ↔ plot depth ↔ cover ↔ rank shares ↔ lot
  count.
- A fix in one place changes the footprint area and thus all geometry.
- Real towns don't have a target outline. They stop growing when the plots are taken.

**D5. Buildings derived per plot, after the fact (§6.6).** Continuity of the street front is a
**measured outcome** (§13: built frontage ≥ 90%) of independent per-plot draws. Corners have their
own patched rule (Amendment 28).
- The fixed built-depth cap (`BUILT_DEPTH_CAP_M` 15 m, ranks 1–2 12–15 m) means a 40 m market plot
  is ~65% empty, the reverse of the burgage cycle (§1.3), where high-value plots replete first.
- Floating wings and mid-plot buildings (visible in town-s0-core) occur when a plot's frontage
  street was merged away or became a passage after the plot was planned (D2). They also occur when
  "frontage" is a bisector or remainder edge.

**D6. §13 bands as fixed targets** (rank shares 14% and 17%, median depth per rank, cover 35–50%,
rich-slot share). These are **outputs of morphology**, reasonable as sanity reports, but stated as
hard invariants with the instruction "tune the constants, not the bands". Because they are coupled
through block geometry (D1, D4), an agent satisfying one card's band moves geometry in ways the
next card must undo. **The process failure (days of fix cards, worse picture) is a consequence of
D1 + D4 + D6 together.**

**D7. One homogeneous gradient instead of plan units.** The density gradient g (smoothstep of
distance to the plaza) gives every town the same centre-to-edge texture. Real towns read as distinct
units:
- the market street series;
- a later parallel street;
- ribbons on approach roads;
- precincts.

This is also why cp7 cities look like large cp7 towns.

What is **not** flawed:
- the macro net (approach routing, mains, crossings, bridges, walls, gates, quays). The cp6 town
  and the land-first spike's city s2 were accepted at that level;
- the land-value field as a scoring field;
- the household and type tables;
- the building-part geometry (ranges, wings, pends, back courts);
- culture profiles, operations, determinism.

---

## 4. Recommended approach: frontage-first growth by plan units

### 4.1 Core data model (new, inside the organic layer; emits the same M1 entities)
- **Route graph**: approach routes, mains, crossings, quays (reused unchanged).
- **Frontage line**: one side of a street edge between junctions, with a building line (offset
  from the carriageway), a rank (from the land-value field V and street class), and a direction.
  Open spaces such as markets are bounded by frontage lines too.
- **Plot series**: on one frontage line, an ordered list of plot widths (Conzen module ×
  fraction), a depth, and a **back line** (the polyline through the plot ends). It also records its
  plan unit, its date (phase) and its burgage-cycle stage.
- **Plan unit**: a template plus parameters (`market-street`, `funnel-market`, `ribbon`,
  `back-lane-street`, `cross-lane`, `precinct`, `planned-grid` for M3a, `quay-row`). It owns its
  series and the streets it adds.
- **Block**: derived only, as a face of streets + back lanes + town edge. Land in a block that no
  series reaches is **backland**, typed by context (garden, orchard, close, precinct, yard). It is
  never stretched plots.

### 4.2 Generation order
1. **Terrain, water, approach routes, crossings, quays**: unchanged.
2. **Nucleus and market.** At the convergence of the principal routes (the current market-site
   search is fine), pick a market form from culture and route geometry:
   - **street market**: the main route's two frontage lines diverge into a spindle;
   - **funnel or triangle**: at a fork or three-way junction;
   - **Rynek**: planned foundation (M3a).

   The market polygon is the space between those frontage lines. Its area comes from the spindle
   width and length, which the size model sets (the 0.5–1.6 m² per inhabitant range stays as a
   check, not a target).
3. **Unit 1: market series.** Both sides of the market and of the main street through it get plot
   series. Their depth comes from the rank (30–45 m at rank 1) and terrain. The back lines become
   **back lanes** where the land beyond is to be used, and stay common rear boundaries otherwise.
4. **Growth loop until the population (lot target) is met**, with no outline and no calibration
   rerun. Each iteration scores candidate units by land value, distance to market, slope, water
   and wall constraints, deterministically ordered. Candidates:
   - **ribbon** series on each approach road outward from the last plot;
   - **promote a back lane to a street** and lay a series on its far side (the classic parallel
     street);
   - **cross lane** through a series where a frontage run exceeds the access spacing and backland
     lies behind;
   - **churchyard or precinct unit** where a civic or religious rule fires; it takes a whole piece
     of backland or a frontage run;
   - **quay row** along quayable banks.
5. **Walls** follow the extent of the units at the walling phase. Units added later outside them
   are suburbs, and the fringe belt is backland just outside the wall.
6. **Corners**: by construction. The series on the higher-rank frontage runs to the junction; the
   cross frontage's series starts at the corner plot's side or back line; leftover wedges at acute
   junctions belong to the corner plot as yard.
7. **Market colonisation and secondary markets.** For towns past a size or date, a deterministic
   share of the main market is colonised by island series (narrow plots with lanes between). The
   lanes and the leftover open bits are named goods markets. Further secondary markets are:
   - **gate forecourts**: widening the frontage lines inside the gate;
   - **junction funnels** on approach streets;
   - **quay markets**: a widened quay frontage for fish and grain.

   All of them are frontage geometry, so rows face them by construction (fixes D3).
8. **Amalgamation and subdivision** as series operations driven by V (merchant and inn = 2–3
   adjacent plots merged; halves and quarters on low-V series). Households are drawn per slot as now.
9. **Building rows per series.** A row builder walks the series and places street ranges across
   each plot's full width (party walls, passages and pends per type). Continuity is a construction
   invariant. Then rear building by **burgage-cycle stage**: stage = f(V, era.to, unit date).
   Stage 1 is front range only, stage 2 adds wings, stage 3 adds back ranges and courts. The
   existing §6.6 part geometry is reused.

### 4.3 Scaling
- **Village**: one or two ribbon or green units, with no market series. This fits the existing
  `village.forms`.
- **Town of 4 000**: one market unit, 3–8 further units.
- **City of 40 000**: polyfocal. Several nuclei (castle, cathedral precinct, merchant borough, a
  Neustadt), each a cluster of units, then walls around the union and units outside them as
  suburbs. The growth loop's cost is linear in series count and needs no global rerun.
  [medium: compactness at 40 000 needs a pressure term so growth fills between radial ribbons
  rather than sprawling; land value already supplies one]
- **Later eras (M3+)**:
  - a **planned extension** is a plan unit with a grid template (Vanegas-style skeleton parcels are
    appropriate there);
  - **rail** is a cut through units, as demolitions plus a new frontage, which the existing
    layer and demolition model handles;
  - **burgage-cycle stage advances with era**, giving repletion and clearance for later layers for
    free.

### 4.4 Reuse and replacement

| Component | Verdict |
|---|---|
| Water, terrain, approach routing, crossings, bridges, quays | keep |
| Mains (`mains.ts`) | keep the routing; mains become the first frontage lines |
| Walls, gates, citadel | keep; derive the wall line from unit extent at the walling phase instead of the raster footprint |
| Land-value field (§6.5.8) | keep: it becomes the growth scorer, the rank source and the burgage-stage driver |
| Households, type tables, rich mix, culture profiles | keep |
| §6.6 part geometry (range, wing, pend, back court, corner L, warehouse) | keep the shapes; replace the per-plot driver with the row builder |
| Plot width module and fractions (step 8) | keep |
| Operations, determinism, ids, streams | keep. Key streams by unit id and series index, not by block id, which is more stable under edits. |
| Footprint raster growth and calibration loop (steps 3, 9) | **replace** with the growth loop; keep the footprint only as an optional soft boundary (terrain and water limits) |
| Recursive split (`split.ts`, step 6) | **replace**: streets come from units (back lanes, cross lanes, parallel streets) |
| Reserves as holes (step 7, §6.5.4, `sites.ts` markets) | **replace** markets with frontage geometry; keep churchyard and park sizing rules, sited as units |
| Series cutting against arbitrary blocks (`plots.ts`) | **replace** with series-first plotting; most of the corner, remnant and market-ring code disappears |
| Strip floor, thin-strip merges, square-ends rejection, edge lanes | **drop**; they correct D1 |
| Served pass (step 9) | keep as a safety check; it should find nothing |

---

## 5. Migration path

### 5.1 Spike: `spikes/M2/frontage-first` (about 5 cards, Sonnet except card 2)
1. Harness: reuse the town preset's terrain, routes and mains (call the existing modules), with no
   footprint. Render with the existing SVG renderer. One preset: `town` P 4 000, seeds s0–s4. A
   river is optional.
2. Market unit (street market and funnel forms) plus market series and back lanes. **opus**: this
   holds the frontage-line geometry.
3. Growth loop: ribbon, parallel street from back lane, and cross lane, stopping at the lot target;
   corners by construction; backland typed.
4. Row builder plus burgage stages 1–3, reusing §6.6 part code; amalgamation and subdivision.
5. Secondary markets (colonisation, gate forecourt) on a city-sized run (P 40 000, s0 only, limited
   to the core) to test polyfocal growth and compactness.

**Visual success.** Side by side with Alnwick, Ludlow and Salisbury (OS 1:2500 c. 1880 or OSM) at
the same scale:
- parallel plot series readable on every street;
- back lanes behind market series;
- continuous frontage;
- the market reads as a widening with rows on all sides;
- no triangular or fan plots except at genuinely acute junctions;
- backland visibly gardens, not stretched plots.

Alexey's verdict on 5 seeds is the gate.

**Numeric success** (reports, few hard asserts):
- every plot fronts a street (by construction);
- every market edge is ≥ 80% frontage of facing plots;
- adjacent side boundaries within 5° of parallel inside a series (≥ 95%);
- built frontage ≥ 95% on rank 1–3 series;
- lot count within ±5% of target with **no** rerun;
- street length per hectare inside the outline within the range of 3–4 measured reference towns
  (measure in the spike from OSM);
- town generation ≤ the current 4 s.

### 5.2 Amendment shape (if the spike is accepted)
- One `design-doc-amender-v2` run on M2. Replace §6.5.1 steps 3, 5b (sites become units), 6, 7
  (markets and thin strips), 8 (plots become series-first; widths and households kept) and 9
  (calibration becomes the growth stop). Replace §6.5.4 with frontage-based markets and §6.6's
  driver with the row builder and burgage stage.
- Downstream: M3a (planned layers) consumes plan units and frontage lines, which is simpler than
  consuming blocks. Check its Section 0 for block-shaped contracts.
- Cards: about 8–12, sequential. Gallery checkpoint after the market and series cards, before
  buildings.

### 5.3 §13 criteria
**Keep** (sound, structure-independent):
- determinism and hash parity;
- zero violations in the sweep;
- lot count ±10%;
- served streets and bridges;
- the bridge calibration set-ups;
- spines;
- civic and market counts;
- plot width distribution by rank (Conzen fractions);
- the household frequencies (merchant 3–8%, inn 1.5–5%);
- rectangular or L/T footprints;
- "no test passes vacuously";
- performance;
- Alexey's gallery acceptance.

**Make reports, not asserts** (outputs of morphology, coupled):
- rank 1 and rank 4 frontage shares (14% and 17% ± 3);
- median plot depth per rank and core 20–30 m;
- built cover 35–50% and 20–35% (make it **era- and stage-dependent** instead);
- core compactness thresholds;
- largest empty disk (backland is legitimate; label it instead).

**Drop** (they encode the D1 corrections):
- strip-floor and thin-strip invariants;
- the square-ends band as a rejection rule;
- the market-ring corner rule;
- the plaza area ±10% of `clamp(0.9·P, …)` (keep the band as a check on the outcome);
- the secondary-market area band as a reservation size (same).

**Add**:
- the frontage-by-construction checks in 5.1;
- a market-faced check;
- series parallelism;
- the backland labelled-type check.

---

## 6. Risks and confidence

| # | Claim or risk | Confidence |
|---|---|---|
| 1 | Real burgage towns were laid out series-first along routes, with back lanes and blocks following (Conzen, Slater, Lilley) | high |
| 2 | Markets are bounded by facing frontage; secondary markets are widenings, gate forecourts or colonisation remnants | high (colonisation and widenings), medium (gate markets as a general rule) |
| 3 | Our plot-level defects follow structurally from block-first splitting plus street-removing correctors (D1, D2) | high |
| 4 | Nothing can face a secondary market in the current data model (checked in `sites.ts`; plots exist only on street edges) | high |
| 5 | The calibration loop and coupled §13 bands explain why fix cards regress (D4, D6) | medium-high (inferred from the doc and the card history, not measured) |
| 6 | Frontage-first growth will look better | medium-high. Risk: ribbon sprawl and ragged outlines at city scale; mitigate with a compactness pressure and polyfocal nuclei, and test it in spike card 5. |
| 7 | Effort: spike about 5 cards; amendment about 8–12 cards | medium. Risk: the land-first code is entangled with walls and quays (the quay strip, wall-from-footprint). Walls from unit extent are new work. |
| 8 | Determinism is unaffected | high, as long as candidate scoring breaks ties by stable ids and streams are keyed by unit and series ids |
| 9 | M1 entities and operations are unaffected (same streets, blocks, lots, buildings) | medium-high. Risk: editor operations that assume block-owned lots; check before the amendment. |
| 10 | Risk: sunk cost and churn. Amendments 20–28 and many cards are replaced. Mitigation: the spike is cheap and visual; if it fails, the fallback is the minimal path below. | — |
| 11 | Minimal fallback if the spike fails: keep land-first, but (a) make secondary markets street-ringed like the plaza, (b) drop the strip floor and thin-strip merges, (c) make built depth grow with V (repletion), (d) turn the coupled §13 bands into reports. This fixes D3, D5 and D6 but not D1. Triangles, remainders and empty pieces remain. | medium that it helps visibly; low that it reaches cp6-plus quality |
| 12 | The literature search was quick (one pass, no paywalled full texts). Claims rest on well-known positions of Conzen, Slater, Lilley, Kostof and Whitehand, not on page-level citations. Spacing figures marked as estimates are mine. | — |

---

## Sources

**Urban morphology**
- M. R. G. Conzen, *Alnwick, Northumberland: A Study in Town-Plan Analysis*, Institute of British
  Geographers Publ. 27, 1960 (rev. 1969). Portuguese translation (2022):
  https://vitoroliveira.fe.up.pt/alnwick.pdf
- Alnwick Civic Society, "Rods, poles and perches" (Conzen's 28 ft module):
  https://alnwickcivicsociety.org.uk/2020/09/11/rods-poles-and-perches/
- M. Wilson, *Plan Analysis of the Medieval Boroughs of Northumberland*, PhD, Edinburgh 1989
  (Slater/Wilson metrology, Warkworth burgage series):
  https://era.ed.ac.uk/bitstreams/886d6aa0-9cbe-4331-8835-73c93fb3463f/download
- "Framework and form: burgage plots, street lines and domestic architecture in early urban
  Scotland", *Urban History* (Cambridge, 2015):
  https://cambridge.org/core/services/aop-cambridge-core/content/view/4FC18665945BC7A9144C4C9165838A5A/S0963926814000789a.pdf/framework_and_form_burgage_plots_street_lines_and_domestic_architecture_in_early_urban_scotland.pdf
- "From Roman to medieval Worcester" (*Antiquity*; plan units, Slater's primary boundaries):
  https://www.cambridge.org/core/services/aop-cambridge-core/content/view/8439653B7C837AE3745DBF42C0357CBB/S0003598X00081047a.pdf
- K. D. Lilley, "Taking measures across the medieval landscape: aspects of urban design before the
  Renaissance", *Urban Morphology* 2 (1998):
  https://journal.urbanform.org/index.php/jum/article/view/3880
- K. D. Lilley, "Mapping the medieval city: plan analysis and urban history", *Urban History* 27
  (2000): https://www.cambridge.org/core/journals/urban-history/article/abs/mapping-the-medieval-city-plan-analysis-and-urban-history/BE0EA268097701D7DFD63A05FE4F8CD9
- Lilley, Lloyd, Trick, *Mapping the Medieval Townscape: a digital atlas of the new towns of
  Edward I* (ADS 2005):
  https://archaeologydataservice.ac.uk/archives/view/atlas_ahrb_2005/atlas.cfm
- New Winchelsea design and plan (ADS):
  https://archaeologydataservice.ac.uk/catalogue/adsdata/arch-433-1/dissemination/pdf/discussion/winchelsea/winchelsea_design_plan.pdf
- VCH East Riding, "Medieval Beverley: topography and growth" (funnel market, infilling):
  https://prod.british-history.ac.uk/node/29515
- Shaw, PhD thesis on English medieval town topography, Birmingham 2020:
  https://etheses.bham.ac.uk/id/eprint/11081/25/Shaw2020PhD_vol1_text.pdf
- "Empty space in Central European medieval towns through an interdisciplinary perspective",
  *Urban History* (2020):
  https://resolve.cambridge.org/core/services/aop-cambridge-core/content/view/BFE26C81EB0F5D3BE4E4519F96802C18/S0963926820000760a.pdf
- J. Haslam, "The articulation of burgages and streets in early medieval towns", *Landscape
  History* (2017): https://eld.bl.uk/catalog/100053807329_0x000001
- Not fetched; standard references cited from knowledge:
  - S. Kostof, *The City Shaped* (1991) and *The City Assembled* (1992);
  - J. W. R. Whitehand, "Fringe belts: a neglected aspect of urban geography", *Trans. IBG* 41
    (1967), and *Urban Morphology* papers (2001);
  - T. R. Slater (ed.), *The Built Form of Western Cities* (1990) and *Towns in Decline* (2000).

**Procedural generation**
- Y. Parish, P. Müller, "Procedural Modeling of Cities", SIGGRAPH 2001 (not fetched; standard).
- C. Vanegas, T. Kelly, B. Weber, J. Halatsch, D. Aliaga, P. Müller, "Procedural Generation of
  Parcels in Urban Modeling", CGF 31(2), 2012:
  https://www.cs.purdue.edu/cgvlab/papers/aliaga/eg2012.pdf
- A. Emilien, A. Bernhardt, A. Peytavie, M.-P. Cani, E. Galin, "Procedural Generation of Villages
  on Arbitrary Terrains", *The Visual Computer* 28, 2012:
  https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf
- B. Weber, P. Müller, P. Wonka, M. Gross, "Interactive Geometric Simulation of 4D Cities", CGF
  28(2), 2009: https://diglib.eg.org/handle/10.2312/CGF.v28i2pp481-492
- Watabou, *Medieval Fantasy City Generator*, devlog and notes:
  https://watabou.itch.io/medieval-fantasy-city-generator/devlog/1579/some-answers-and-comments
  and the TownGeneratorOS repository (ideas only).
- Not fetched; standard references:
  - T. Lechner et al., "Procedural City Modeling" (agent-based), 2003;
  - S. Groenewegen et al., "Procedural City Layout Generation Based on Urban Land Use Models",
    Eurographics short papers, 2009;
  - M. Lipp et al., "Interactive Modeling of City Layouts using Layers of Procedural Content",
    CGF 30(2), 2011;
  - D. Aliaga, C. Vanegas, B. Beneš, "Interactive Example-Based Urban Layout Synthesis", TOG 27(5),
    2008;
  - B. Beneš et al., "Procedural Modelling of Urban Road Networks", CGF 33(6), 2014.

**In repository**
- M2 design doc §6.5.1 (`M2-town-layout.md`), §6.5.4 and §6.5.5 (`M2-villages-townscape.md`), §6.6 (`M2-lots-buildings.md`), §13 (`M2-contracts.md`)
- `docs/research/reserves-and-frontage.md` §7
- `packages/layers/src/shared/landfirst/sites.ts` (secondary-market reserve, l. 164–215)
- `packages/layers/src/shared/landfirst/plots.ts` (market-ring and corner exceptions, l. 860–1181)
- Renders in `spikes/M2/approach-review/`
