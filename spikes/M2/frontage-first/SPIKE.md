# Spike M2/frontage-first — towns grown from plot series along frontages

Status: approved to run (Alexey, 2026-12-11), not started. Spike under AGENTS.md: **no product code
changes** (nothing under `packages/*/src` is edited); spike code lives in `spikes/M2/frontage-first/`
and imports product modules read-only. The result decides whether M2 gets one amendment replacing
the core of land-first (§6.5.1 steps 3, 5b–9, §6.5.4, the §6.6 driver) or the minimal fallback.

Cards run one at a time, each by a fresh `step-implementer` in agent mode (no questions to the
human; return them numbered with a recommendation). Each card ends with a commit of its spike files
(`M2 spike frontage-first: <card>`), a section appended to `spikes/M2/frontage-first/REPORT.md`, and
**renders** (see Renders). Budget ≈ 80 calls per card; one blocking command per long run, `timeout`
set; no background-and-poll.

## Why

Gallery cp7 (2026-12-11) was judged bad: inflated lots round an enlarged market, broken lot shapes
and building fill on town s0 and city s0, secondary markets dropped as open rectangles near the main
plaza with nothing facing them. cp6 looked better. ~35 fix cards had each made a §13 number pass while
the maps got worse. The review `docs/research/generation-approach.md` (read §1, §3, §4, §5.1, §6)
concludes the approach is flawed at plot and market level:
- blocks are split first (size caps), plots are leftovers fitted into arbitrary polygons;
- correctors (strip floor, thin-strip merges, square-ends rejection) delete or refuse streets;
- markets are reserved holes whose sides are not streets, so nothing can face them;
- coupled §13 bands reward inflating plots; buildings are fitted per plot after the fact.

Renders of the problem: `spikes/M2/approach-review/{cp6-town-s0,town-s0,town-s0-core,city-s0,city-s0-core}.png`.

## The approach to prove (from the review §4; summary)

- **Frontage line**: one side of a street edge between junctions, with a building line, a rank (from
  street class + land-value V) and a direction. Open spaces (markets) are bounded by frontage lines.
- **Plot series**: on one frontage line, an ordered list of plot widths (Conzen module × fraction,
  the existing step 8 width rules), a depth by rank and terrain, and a **back line** through the plot
  ends. Records its plan unit and burgage stage.
- **Plan unit**: a template that adds streets and series: `market-street` (spindle), `funnel-market`
  (fork/triangle), `ribbon` (approach road), `back-lane-street` (promote a back lane to a street and
  lay a series on its far side), `cross-lane`, `precinct` (church/churchyard), `quay-row`.
- **Blocks** are derived only (faces of streets + back lanes + edge). Land no series reaches is
  **backland**, typed (garden, orchard, close, precinct, yard) — never stretched plots.
- **Generation order**: terrain/water/routes/crossings (existing) → nucleus + market form → market
  series and back lanes → growth loop adding scored units until the lot target is met (no outline,
  no calibration rerun) → corners by construction (higher-rank series runs to the junction; acute
  wedges are the corner plot's yard) → secondary markets as frontage geometry (market colonisation,
  gate forecourts, junction funnels, quay widening) → amalgamation/subdivision by V → **row
  builder**: street ranges across each plot's full width, then rear building by burgage stage
  (stage = f(V, era.to, unit date); 1 front range, 2 + wings, 3 + back ranges/courts).
- Determinism: one seeded PRNG, streams keyed by unit id and series index; candidate ties broken by
  stable ids. No `Math.random`, no iteration over unordered sources; transcendental functions from
  `packages/core/src/math/det.ts`.

## Reuse (import read-only; do not edit)

Terrain, water, approach routing, crossings/bridges, quays, mains routing, walls/gates (later: from
unit extent), the land-value field (`packages/layers/src/shared/landvalue/`), households and type
tables (`packages/layers/src/shared/households.ts`, culture profiles), §6.6 building part geometry
(`packages/core/src/derive/{households,buildings,rules}.ts`), the SVG renderer
(`packages/layers/scripts/debug-svg.ts`; see `spikes/M2/land-first/compare.ts` for how a spike calls
it). If a product module cannot be called without the land-first pipeline, copy the minimal needed
logic into the spike (it is our own GPL code) and say so in the report.

## Renders (every card)

Each card renders the cases it touches with `rsvg-convert -w 1600 in.svg -o out.png` into
`spikes/M2/frontage-first/out/<card>/` (gitignored is fine; commit only small PNGs ≤ 300 KB each, at
most 6 per card) and lists them in its REPORT section. The orchestrator looks at them before the
next card. A card whose numbers pass but whose picture is worse than the previous card's has failed.

## Cards

**F1 — Harness and reference measures.**  model: sonnet
Goal: a spike runner that builds, for `town` P 4 000 seeds s0–s4, the existing terrain, water,
approach routes, crossings and mains **without** footprint, split, reserves or plots, and renders
them; plus reference street-density numbers from real towns.
Do:
- `run.ts <preset> <seed>`: calls the product modules up to mains; emits an M1-shaped model (streets
  only) and an SVG via debug-svg; prints timings.
- Reference measures: from OSM via Overpass (`curl`; the review's sources list Alnwick, Ludlow,
  Salisbury; add one continental town, e.g. Nördlingen or Rothenburg): street length per hectare
  inside the medieval core, plot width median (if parcels are mapped), market area. Save the raw
  query and numbers in REPORT.md. If Overpass fails, record it and continue.
Done-check: `run.ts town s0..s4` renders 5 PNGs in < 4 s each; REPORT.md has the reference table or
the failure.

**F2 — Market unit, market series and back lanes.**  model: opus
Goal: town s0–s4 each get a market (street-market spindle or funnel at a fork, chosen from route
geometry and culture) bounded by frontage lines, with plot series on every market side and on the
main street through it, depth by rank (rank 1 30–45 m), and back lanes along the series' back lines.
Do:
- Data model: frontage line, plot series, plan unit (review §4.1) as plain TS types in the spike.
- Market form: spindle = the main route's two frontage lines diverge and rejoin; funnel = frontages
  of a fork widen toward the junction. Area from spindle width/length set by P (0.5–1.6 m² per
  inhabitant is a **check**, not a target).
- Series: widths from the existing step 8 module/fractions; plots are quadrilaterals between the
  frontage line and the back line, side boundaries square to the frontage (within 5° of parallel
  inside a series); corners by construction (higher-rank series runs to the junction).
- Back lanes: offset along the back lines; they join the route graph at both ends.
Done-check: renders of s0–s4 market areas (crop 300 m); numbers: market edges ≥ 80% faced by plots,
series parallelism ≥ 95% within 5°, no plot without frontage; Alexey sees F2 renders at the
orchestrator's checkpoint before F3 starts.

**F3 — Growth loop to the lot target.**  model: sonnet
Goal: units are added until the lot target (existing size model) is met within ±5%, with no rerun.
Do:
- Candidates per review §4.2 step 4: ribbon on approach roads, back-lane → street promotion with a
  series on the far side, cross lane where a frontage run exceeds access spacing and backland lies
  behind, precinct (churchyard) unit, quay row (if water). Score by V, distance to market, slope,
  water; deterministic order; a compactness pressure so growth fills between ribbons.
- Backland: label every block face's unreached land by type; no stretched plots.
- F2 checkpoint fixes (Alexey, 2026-12-11), to the F2 market before growth builds on it:
  - funnel market area capped to the reference range 0.3–0.7 m²/inhabitant, aiming low (F2: 0.9–1.0);
  - corner wedges and ragged series ends at junctions: the higher-rank series runs to the junction;
    the acute leftover becomes the corner plot's yard, not empty land;
  - back-lane "appendices" (town s0, s3, s4): lanes circling the market make unneeded jogs and hooks
    near market corners. A back lane follows the back line smoothly and joins the street network
    without hooks or dead-end stubs.
Done-check: s0–s4 lot count within ±5% of target; renders of the whole town **plus river-town s0**
(water, bridges); street length per ha in the core compared with F1's reference range; funnel
markets ≤ 0.7 m²/inh; no back-lane hook (turn > 60° over < 15 m) or dead-end stub; generation ≤ 4 s.

**F3b — Fix F3 layout: no street ladder, compact growth, speed, quay row.**  model: sonnet
Goal: F3's growth (f3.ts, 4c635f5) reads as a medieval town, not a housing estate: long burgage
series backing onto back lanes, growth that fills in before it stretches out.
Orchestrator view of F3, confirmed by Alexey (2026-12-15): back lanes are promoted to streets at
almost every plot depth, so blocks become a ladder of parallel streets about one shallow plot apart;
growth comes out as separate fingers with empty land between them; r90 is 350–380 m against R0 242.
Do:
- Back-lane promotion only when the land behind it is exhausted (no cheaper candidate within the
  compactness radius); a promoted lane gets a series on its far side at full rank depth. Rank 1
  plots 30–45 m deep, lower ranks per the existing depth table; no shallow ladder blocks.
- Compactness pressure: candidates filling the gaps between existing ribbons outrank extending a
  ribbon outward; target r90 ≤ 1.2 × R0.
- Spatial index for obstacle and plot queries (river-town s0 ≤ 4 s).
- Quay row unit: where a frontage meets water inside the built area, a quay line with a plot series
  facing it (river-town s0).
- Close the empty 5 m strips between chunks (shared back line or a cross lane).
Done-check: everything in F3's Done-check still holds (lots ±5%, funnel ≤ 0.7 m²/inh, no hook or
stub, town ≤ 4 s) **plus** river-town s0 ≤ 4 s; r90 ≤ 1.2 × R0 on s0–s4; back-lane promotions per
seed reported (count, and share of back lanes promoted); median rank-1 depth reported; parallelism
≥ 95% on s0–s4; quay row present on river-town s0; renders of s0–s4 and river-town s0 whole town.

**F3c — Side streets, gap filling, measured compactness.**  model: sonnet
Fix card 2 of 3 since the F2 checkpoint. Builds on f3b.ts (8425bbf); keep its spatial index,
quay row and lot/funnel logic.
Goal: growth fills in between the arms with side streets that carry plot series, instead of
stacking parallel mirror streets or stretching fingers outward.
F3b review by the orchestrator, confirmed by Alexey (2026-12-15): the ladder came back one block
deeper. Mirror promotion stacks 4–6 parallel streets about 76 m apart (s0 SW arm, s2, river-town),
like a comb of terraces. Growth is still in fingers with empty land between them. r90 is
1.5–2.0 × R0, and street density is 68–93 m/ha against 133–226 in the refs.
Do:
- Side-street unit: a street leaving a route or an existing street (at a junction, a lane mouth or
  the end of a series), running into the land between arms, with plot series on both sides at
  rank-appropriate depth. It is the main way the town grows once the route frontage near the
  core is taken.
- Lane-to-street promotion becomes rare. Promote only when the new street joins a route or a
  street at **both** ends (it forms a through-block street, not a dead parallel). Never stack
  more than 2 parallel streets of the same orientation before a cross street crosses them.
  Report promotions per seed.
- Gap filling: empty land between arms that sits inside the built envelope ranks above any outward
  extension. Gap rule: inside the built area, no unbuilt gap wider than 2 × the local block depth
  (report the widest gap per seed, in m).
- Compactness target from data, not 1.2: extend measure-osm.py to report r90 / R0 for the F1
  reference towns (R0 by the same definition f3b.ts uses). F1 did not keep its .osm files, so
  fetch them again through the OSM API /map bbox (not Overpass, which banned us). Store the
  numbers in REPORT.md. Target: every seed's r90/R0 within the reference range (max + 10%).
  If the fetch fails, report it and fall back to ≤ 1.4.
- s0 parallelism ≥ 95% (it was 94.8). Measure the empty 5 m strips between chunks (count, total
  length) and close any that remain. Render titles name the card (they still said F3).
Done-check: F3b's Done-check (lots ±5%, funnel ≤ 0.7 m²/inh, no hook or stub, town ≤ 4 s,
river-town s0 ≤ 4 s, quay row on river-town s0, parallelism ≥ 95% on s0–s4) **plus** r90/R0 within
the reference range on s0–s4 and river-town s0; widest gap ≤ 2 × block depth; street density r200
reported against F1's 133–226; promotions and side streets counted per seed; no run of more than 2
parallel streets without a cross street; renders of s0–s4 and river-town s0 whole town.

**F4 — Row builder and burgage stages.**  model: sonnet
Goal: buildings line every series continuously; rear building grows with stage.
Do:
- Households per slot from the existing tables (rich mix by V); amalgamate 2–3 plots for merchant
  and inn, subdivide on low-V series.
- Row builder: street range across each plot's full width (party walls; passages/pends per type);
  corner plots take the corner (§6.6 Corner house as amended by Amendment 28: rectangles square to
  the owner frontage). Rear by stage = f(V, era.to, unit date) reusing §6.6 part geometry.
Done-check: built frontage ≥ 95% on rank 1–3 series; footprints rectangles or L/T; built cover per
stage reported (core, suburb); renders at core zoom (150 m) for s0, s1.

**F5 — Secondary markets and a city core.**  model: sonnet
Goal: secondary markets as frontage geometry; polyfocal growth at city scale holds together.
Do:
- Market colonisation (island series in the main market with lanes between, past a size/date);
  gate forecourts (widened frontage inside a gate); junction funnels; quay widening.
- City: P 40 000, s0 only, limited to the core (several nuclei per review §4.3), report compactness
  and street density vs F1's reference.
Done-check: every secondary market ≥ 80% faced; city s0 core render; generation time reported.

## Gates (orchestrator, then Alexey)

- **Visual**: side by side with the reference towns at the same scale; parallel plot series on
  every street, back lanes behind market series, continuous frontage, the market reads as a widening
  with rows on all sides, no triangular/fan plots except at genuinely acute junctions, backland
  reads as gardens. Alexey's verdict on 5 seeds decides.
- **Numeric** (reports, few asserts): review §5.1 list.
- **If accepted**: one `design-doc-amender-v2` run on M2 (review §5.2, §5.3 for the §13 changes).
  **If rejected**: the minimal fallback in review §6 row 11.

## Not in this spike

Walls from unit extent, editor operations, M3a planned units, tests in `packages/`, CI.
