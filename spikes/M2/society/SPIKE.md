# Spike: society simulation, stage 1: who lives where, per era (M2, amendment 48)

Status: OPEN (amendment 48, approved 2026-12-16; amendments 50–53 folded). Component: organic core layout, plus the
plot and building layer (§4b). Replaces the cogrowth spike (spikes/M2/cogrowth, closed: CP-A-cogrowth
killed 2026-12-16). The growth wave on branch `fabric-restart` is archived and not built on.

Questions:
1. Can classes with desires and budgets, on an owned-field cadastre, tell us **where** a town
   grows, in which direction and at what density, era by era from c. 1100 to 1930, on a real site
   whose town centre is not given?
2. Do the class maps it produces read as plausible beside historic plans of the same site
   (c. 1830–1890): rich at the market and main streets, poor in courts and on the edges, noxious
   trades at water and the rim?

Stage 1 has **no detailed geometry**: no plots, buildings or fine streets. Its state is the
pre-urban cadastre (owned fields as polygons), routes along cadastre edges, and per-parcel use,
households per class and density. Construction acts (streets, plots, buildings as logged geometric
operations) are stage 2 (wave outline below).

## Rules for every card here

- **Language: Julia** (1.13 is installed). Code lives in `spikes/M2/society/`; nothing here
  ships. A winning approach is later ported to TypeScript under a design-doc amendment.
- **Julia packages:** spike-only registered packages are allowed (Alexey, amendment 48 Q2: JSON3 and what rendering needs), pinned in this folder's
  `Project.toml`/`Manifest.toml`, one DECISIONS.md line each. The product never depends on them.
- **Determinism:** no global `rand()`. One hand-written counter-based PRNG (SplitMix64 or
  similar) keyed by `(seed, stage, entity id, year)`, never by draw order. Iterate dicts in sorted
  key order. Two runs give identical md5 on every output.
- **Sites:** the 11 development sites in `spikes/M2/realdata/sites/` only. `pool/` (Beverley,
  Freistadt, Richmond, Telč) is never read: it is judging material for stage 2.
- **The centre is not given.** The sim never reads the frame origin (the real market point) as a
  location. Distance from the sim's market to the origin is a reported measure only. The sim
  box and the entries' ring are centred on each site's `box_center`, 300 m from the origin in a
  direction hashed from the site name (amendment 53), so neither carries the answer.
- **Calibration constants** live in one `params.toml` (or `.json`), each with its source tag from
  docs/research (`[F]/[P]/[R]/[I]`, or the DECISIONS line that set it). Missing values get a
  proxy from the research note and a `[proxy]` tag; they are never put to Alexey as questions.
- **No numeric gates**, except CP-A-sim1 (an automatic gate, amendment 49). Elsewhere measures are
  reported beside the sheets, not tuned toward. One tuning round, in S2, by eye only.
- **No placement rule on top of the simulation:** market, manor and town site emerge from its
  mechanisms and constants (Alexey 2026-12-17). Only `src/gate.jl` reads the frame origin or
  `built_extent_1930`.
- **Runs are foreground** under `timeout` (AGENTS.md). Stage 1 on 11 sites must finish in
  ≤ 10 min; if not, cut eras or sites and report.
- **Historic reference maps** stay out of git (`ref/cache/`, gitignored) for good (Alexey, amendment 48 Q1:
  internal comparison only, never pushed). Only the fetch script and a source list are committed.
- No Watabou material anywhere (code, comparison or reference).

## Model (stage 1)

From docs/research/sim-architectures.md §4, reduced to stage 1:
- **World:** site terrain-free frame, water, entries, crossings. Exogenous drivers per year as
  tables per site (population anchors, foundation or charter date, status at 1100, shocks: plague,
  fire, war, enclosure (England c. 1750–1850, DECISIONS 2026-12-16), railway date as a driver
  only).
- **Cadastre:** pre-urban owned fields, methods A + C of docs/research/sim-cadastre.md §4 (furlong
  blocks inside owner blocks) by default, method B (Waldhufen strips) as the Bohemian switch.
  Owner roles: lord (demesne), church, peasant holdings, commons. Sites that are already towns at
  1100 (per S-R1) start with an urban core of the given population at the route confluence the sim
  chooses.
- **Routes:** tracks between entries and crossings, laid **before** the cadastre (least cost; water
  only at crossings); the fields are then laid out against them, routes being parcel boundaries
  (S0b, 2026-12-17: routes along field edges zigzagged and left entries and crossings unconnected).
  The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged). With `[founding]` on (amendment 53), at planted sites the founder chooses
  seat and market together by his desires and expected revenue; at organic sites the church follows
  the households. With `[flood]` on, flood risk is a cost to trade and to route movement.
- **Classes:** households in five wealth bands (docs/research/sim-society-calibration.md §6
  option 1: bands locked to the 1660s hearth distribution, back-extrapolated per S-R2), trade
  groups as labels. Each band has a budget, desires (market or main-street frontage, workshop
  space, garden, water for noxious trades, distance to church) and a household size.
- **Loop per generation (≈ 25 y), snapshot every 100 y and at 1930:** exogenous update → land
  value and accessibility on parcels (street-level rent, Hull 1347 / London 1693 gradients) →
  class demand → allocation with competition (vacancy chains) → landowners convert parcels
  (field → garden → urban; subdivide notional capacity; noxious and institutional uses) → ageing
  and shocks → log.
- **Output per snapshot:** per parcel: owner role, use, households per band, persons per ha;
  plus the market point, routes and a population check. Logged with seed and params so later
  stages can mine them.

## Cards

### S-R1 — site histories (research)

agent: researcher · model: sonnet · parallel-ok: yes · depends: —
Goal: per development site, the exogenous drivers stage 1 needs.
Read: spikes/M2/realdata/sites/README.md; docs/research/organic-era-populations.md.
Do:
- For each of the 11 sites (not Beverley, Freistadt, Richmond, Telč): status c. 1100 (none,
  village, town; population if known, e.g. Domesday), foundation or charter date and founder
  (lord, church, king), population anchors (c. 1300, 1500, 1800, 1930), major shocks with dates
  (fires, sieges, Hussite wars, plague years), railway arrival year, enclosure date (English).
- Tag every value [F]/[S]/[K]; name a proxy where nothing is found.
Files: docs/research/sim-site-histories.md (one table per site, plus one summary table).
Hand back ≤ 15 lines.

### S-R2 — calibration gaps (research)

agent: researcher · model: sonnet · parallel-ok: yes · depends: —
Goal: close the gaps docs/research/sim-society-calibration.md §1.3 and §7 lists, as far as
sources allow.
Read: docs/research/sim-society-calibration.md (all); docs/research/thirdparty/ first, then the web.
Do:
- Wealth-band shares 1100–1500 (England) and for Bohemian towns any era (tax registers, e.g.
  Prague, Kutná Hora, Tábor; Czech Historical Atlas of Towns).
- 1800–1930 Central European household size and persons per ha for small towns.
- Verify or downgrade the [F] rows of §1–§2 the stage 1 model uses (band shares, rent gradients).
- Proxies with a stated rule for whatever stays open.
Files: docs/research/sim-society-calibration-2.md.
Hand back ≤ 15 lines.

### S-REF — historic reference maps (fetch)

agent: spike-runner · model: sonnet · parallel-ok: yes · depends: —
Goal: one reference image per development site, c. 1830–1890, in the site's frame, for the S2
sheet.
Read: this file (Rules); docs/research/sim-cadastral-maps.md; spikes/M2/realdata/sites/README.md.
Do:
- Czech 4: NPÚ stable cadastre MapServer export (S-JTSK) clipped to the site window; transform
  to the site frame from the site's `osm_source` georeference.
- English 6: NLS georeferenced OS 1:2500 first edition (or 1:500 where the layer exists) tiles,
  same window. If NLS refuses automated access, record it and stop for that source.
- Stein am Rhein: the best available; a recorded "none" is acceptable.
- Write `ref/cache/<site>.png` (gitignored, add the ignore line) and a committed
  `ref/SOURCES.md` (URL, layer, date, licence statement as published, transform used).
Files: code ≤ 2 (`ref/fetch.py`, `ref/warp.py`), .gitignore (one line), ref/SOURCES.md, FINDINGS.md.
Done-check: an image or a recorded reason for each of the 11 sites; none for a pool town.
Reports: per site: source, year of survey, window covered (%).
Hand back ≤ 10 lines. Commit `M2: spike society S-REF` (no image files).

### S0 — harness, cadastre and routes

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-R1, S-R2, S-REF) · depends: —
Goal: a deterministic Julia harness that loads a site, synthesises the pre-urban cadastre and the
route tracks, and renders them.
Read: this file; docs/research/sim-cadastre.md §4; spikes/M2/realdata/sites/README.md;
DECISIONS.md lines dated 2026-12-16.
Do:
- `Project.toml` with the approved packages; PRNG module per Rules.
- Site loader; cadastre A + C (B for the 4 Czech sites) with owner roles; water and crossings
  respected; parcel ids stable.
- Route tracks between entries and crossings along cadastre edges; candidate market sites at
  confluences (not chosen yet).
- Render one SVG/PNG per site: parcels by owner role, routes, water, entries (same scale on all).
Files: code ≤ 4 (`src/Society.jl`, `src/rng.jl`, `src/cadastre.jl`, `src/render.jl`), out/S0/*.png,
FINDINGS.md.
Done-check: 11 renders; no parcel overlaps or gaps over 1 m² (report the check); two runs
identical md5; run ≤ 2 min.
Reports: per site: parcels, mean field area, strip count (B sites), route length.
Hand back ≤ 10 lines. Commit `M2: spike society S0`.

### S0b — routes before fields (fix)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-REF) · depends: S0
Goal: every entry and every crossing is on one connected route network, and the cadastre is laid
out against the routes instead of the routes following field edges.
Read: this file (Rules, Model: Routes); S0 FINDINGS.md; src/cadastre.jl, src/Society.jl.
Do:
- Route tracks first: least-cost lines joining all entries through the crossings (water only at a
  crossing; gentle curvature, no zigzag), as a tree or with at most one loop per crossing.
- Cadastre second: routes become parcel boundaries; furlong and strip blocks align to the nearest
  route (method B strips run off the route or stream axis).
- Keep parcel ids stable by deriving them from route segment and block ids, not draw order.
- Re-render out/S0/ (same style, routes drawn on top, unconnected entries/crossings flagged red).
Files: code ≤ 3 (`src/routes.jl`, `src/cadastre.jl`, `src/Society.jl`), out/S0/*.png, FINDINGS.md.
Done-check: on all 11 sites every entry and crossing connects (report per site); 0 gaps/overlaps
> 1 m²; two runs identical md5; run ≤ 2 min.
Reports: per site: route length, max turn per 100 m, parcels, market candidates.
Hand back ≤ 10 lines. Commit `M2: spike society S0b`.

### S1 — society loop, class and density per era

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S0b, S-R1, S-R2
Goal: the stage 1 loop on all 11 sites, 1100 → 1930, writing per-parcel snapshots.
Read: this file (Model); docs/research/sim-architectures.md §4; docs/research/sim-society-calibration.md
§2, §3, §6; S-R1 and S-R2 outputs; S0 FINDINGS.md.
Do:
- `params.toml` with every constant tagged (Rules); per-site driver tables from S-R1.
- Generation loop as in Model; market placed at foundation by the sim; already-urban sites
  seeded per S-R1.
- Snapshots at 1150, 1250, …, 1850, 1930 to `out/S1/<site>/<year>.json` (parcels: id, owner
  role, use, households per band, persons/ha) plus an operation log of conversions with triggers.
- Population per era matches the S-R1 anchors within the anchors' own uncertainty (a driver, not
  a fitted outcome: report misses).
Files: code ≤ 4 (`src/society.jl`, `src/landvalue.jl`, `src/drivers.jl`, `params.toml`), out/S1/,
FINDINGS.md.
Done-check: every site reaches 1930 with no negative or NaN counts; households sum to the
population driver per snapshot; two runs identical md5; run ≤ 10 min.
Reports: per site: market offset from origin and from the entries' centroid (m); urban area at
1850 and 1930 vs `built_extent_1930.area_m2`; top band share within 150 m of the market per era.
Hand back ≤ 10 lines. Commit `M2: spike society S1`.

### S2 — era sheet, measures, one tuning round

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S1, S-REF
Goal: the CP-A-sim1 sheet.
Read: this file; S1 and S-REF FINDINGS.md; docs/research/sim-morphometrics.md §4 (for the
measure style only).
Do:
- One tuning round by eye on 3 sites (state which), changes listed with before/after; then
  freeze `params.toml`. The round may change (orchestrator, 2026-12-17, from S1's 1850 checks):
  the market choice rule (Tabor, Prachatice landed at the box edge); the band weighting toward
  the market and main-route frontage (top band near the market was only 1–3× the town share);
  conversion granularity: urban use takes a route-frontage band of a parcel (depth from params)
  instead of the whole 0.3–10 ha parcel. Nothing else.
- Sheet per site: era maps 1250, 1450, 1650, 1850, 1930 (dominant band and density per parcel,
  noxious and institutional uses marked) with the reference image beside 1850, all at one scale (a site without one shows
  `built_extent_1930` and a "reference pending" label; the sheet re-renders by one command).
  One overview page `out/S2/board.html` with all 11 sites side by side (one review page).
- 3 seeds per site for 4 sites in a seed strip, to show the spread.
Files: code ≤ 4 (`src/sheet.jl`, `src/measures.jl`, `src/society.jl`, `params.toml`), out/S2/, FINDINGS.md.
Done-check: board and per-site sheets exist for 11 sites; two runs identical md5.
Reports: the S1 measures after tuning; best-to-worst frontage rent ratio per site (Hull 1347:
7.5:1, reported, not a target); share of noxious parcels within 50 m of water; growth direction
per century (bearing of the urban centroid shift).
Hand back ≤ 10 lines. Commit `M2: spike society S2`.

### S3 — diagnosis: constants or architecture

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S2 · Amendment 49
Goal: know whether stage 1's gate misses come from constants or from the simulation's architecture.
Read: this file (Rules, Model, CP-A-sim1 gate); S1 and S2 FINDINGS.md; params.toml; src/landvalue.jl
(`choose_market`), src/society.jl (`choose_market2`, manor placement).
Do:
- Baseline: remove `choose_market2` and the manor-at-entries-centroid bias (no placement rule on top;
  the market comes from the existing mechanisms only). Write `src/gate.jl`: G1–G5 per site, the only
  code that reads the frame origin or `built_extent_1930`.
- Sensitivity: ≥ 64 constant sets sampled within each constant's research range (tagged ranges; [I]
  and [proxy] ±50 %), 11 sites each, threads allowed; gate results per set and site to
  out/S3/sweep.tsv.
- If any set passes (each gate on ≥ 8/11): verdict **constants**; name the set and the constants that
  matter (per-gate sensitivity). Run the 4 pool site JSONs once with it and report.
- If none passes: verdict **architecture**; for each failing gate, trace from the op log why it fails
  (e.g. the route tree is built without the town, so roads can't converge on a market; no terrain;
  the market is fixed at foundation and never moves; whole-band conversion) and rank the missing
  mechanisms by evidence. No mechanism is implemented here.
Files: code ≤ 3 (`src/gate.jl`, `src/sweep.jl`, `src/society.jl`), out/S3/, FINDINGS.md.
Done-check: baseline gate table for 11 sites; sweep.tsv with ≥ 64 sets; two baseline runs identical
md5; sweep ≤ 20 min wall (cut sets, not sites, if slower).
Reports: baseline gate table; best set's gate table; verdict with the evidence in ≤ 10 lines.
Hand back ≤ 10 lines. Commit `M2: spike society S3`.

**CP-A-sim1 (amendment 49 gate) failed at S3: verdict architecture.** Strategy review: blind reviews
docs/research/society-stage1-blind-{a,b}.md; Alexey chose terrain + co-evolution (amendment 50).

## Wave 2 (amendment 50): terrain, co-evolving routes and market

Why (S3 + blind reviews): the site inputs hold almost no location information (entries' centroid
within 150 m of the real market on 4/11 sites, nearest crossing 3/11; the sim 1/11). Real towns sit
where terrain and history put them. Product sites have terrain (M2 FR-13 height map), so terrain is
portable. Routes built before the town can't converge on a market, and land value that ignores the
built mass gives growth no direction.

Rules added (amendment 50):
- **Emergent market, defined** (Alexey; amendment 52): the market may move to where simulated
  trade is greatest, generation by generation: traders' goods arriving at entries and crossings meet
  households' spending (by wealth band), net of travel cost. Headcount footfall alone is not trade
  (amendment 52). The market's own trips never count toward its score. Not allowed: any formula that picks a spot from the geometry up front.
  Actors (lord, church, traders) may choose sites by their own desires (defence, dry ground,
  water), each choice logged.
- **Terrain** comes from Copernicus GLO-30 (gitignored cache, spike-only, attribution in
  ref/SOURCES.md). Pool sites get terrain too (site data, not judging fabric).
- **Terrain-only diagnostics** (S5) are never fed back into the simulation.
- **Terrain's role (amendment 51, after the S5 kill):** no terrain site score or location
  predictor enters the sim. Terrain enters only as (a) cost: route movement, building on slope,
  flood risk; (b) actor desires with logged utilities; (c) view amenity: a land-value desire
  term of the upper wealth bands from the onset era S-R3 gives, competing with the other
  desires. The view never feeds the market or the nuclei. The view measure is computed at
  ≥ 90 m scale (the DEM is a 30 m DSM with modern buildings and trees), from terrain and water
  only, never from the frame origin.

### S4 — gate v2 and null predictors

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-DEM) · depends: S3 · Amendment 50
Goal: a gate that measures emergence against what the inputs alone give, and fixes its artefacts.
Read: this file (gate v2 below); S3 FINDINGS.md; docs/research/society-stage1-blind-{a,b}.md
(G1/G3 sections only); src/gate.jl.
Do:
- Null predictors per site (entries' centroid, nearest crossing, bearing-ray intersection) written
  to out/S4/nulls.tsv; gate v2 in `src/gate.jl` exactly as the table below.
- Seeds: the gate runs over 10 seeds per site and reports medians and spread.
- `gross_net` density constant (net residential → gross urban) in params.toml, from research tags
  (cal-1 §3, cal-2 §2) or a tagged proxy.
- Re-score the S3 baseline and set 56 with gate v2 (no other model change).
Files: code ≤ 2 (`src/gate.jl`, `params.toml`), out/S4/, FINDINGS.md.
Done-check: gate v2 table for baseline and set 56 on 11 sites; nulls.tsv; two runs identical md5.
Reports: per gate, sites passing (baseline, set 56); null offsets per site.
Hand back ≤ 10 lines. Commit `M2: spike society S4`.

### S-DEM — terrain for the sites

agent: spike-runner · model: sonnet · parallel-ok: yes (with S4) · depends: — · Amendment 50
Goal: a height grid per site (11 development + 4 pool) in the site frame.
Read: this file (Rules); spikes/M2/realdata/sites/README.md; spikes/M2/society/ref/fetch.py (`site_geo`).
Do:
- Fetch Copernicus GLO-30 tiles (public AWS bucket or the Copernicus service; generic User-Agent)
  covering each site's box; resample to an 8 m grid in the site frame → `ref/cache/dem/<site>.bin`
  plus a committed `ref/dem_index.json` (site, bounds, cell, min/max height, source tile ids).
- Site loader reads the grid when present (`height(x,y)`, `slope(x,y)`); no model use yet.
- One hillshade PNG per site with water and entries over it (gitignored) for the agent's own check.
Files: code ≤ 2 (`ref/dem.py`, `src/Society.jl` loader), ref/dem_index.json, ref/SOURCES.md, FINDINGS.md.
Done-check: 15 grids; rivers lie in valleys on every site (mean height on river centrelines below
the box median; report per site); `git ls-files` lists no grid or PNG.
Reports: per site: relief (m), river-to-centre height difference.
Hand back ≤ 10 lines. Commit `M2: spike society S-DEM`.

### S5 — does terrain carry the location? (zero-model test)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S-DEM, S4 · Amendment 50
Goal: decide, before building mechanisms, whether terrain plus water and crossings hold the town's
location.
Read: this file; S4 and S-DEM FINDINGS.md.
Do:
- Score every 8 m cell by terrain-and-water site factors only (dry ground above flood level, local
  prominence, slope, distance to the nearest crossing and to water); 3 weightings stated up front,
  no search over weights.
- Report the argmax and the top-5% area against the frame origin, beside S4's nulls, for the
  11 development sites (pool not used).
- Diagnostic only: nothing here enters the simulation.
Files: code ≤ 1 (`src/terrain_test.jl`), out/S5/, FINDINGS.md.
Done-check: table for 11 sites × 3 weightings; two runs identical md5.
Reports: sites with argmax ≤ 150 m and ≤ 300 m per weighting; origin inside the top-5% area.
**Kill for terrain:** argmax ≤ 300 m on < 7/11 under every weighting → terrain doesn't carry the
location; stop and report (wave continues without terrain only by Alexey's decision).
**Result (a006ffa):** kill hit (best weighting 5/11 ≤ 300 m). Alexey 2026-12-17: continue
without terrain as a locator (amendment 51).
Hand back ≤ 10 lines. Commit `M2: spike society S5`.

### S6a — routes that grow from traffic

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S5 (done; amendment 51) · Amendment 50
Goal: replace the pre-built route tree with a route network that grows and hardens from simulated
traffic over generations, on terrain.
Read: this file; docs/research/sim-architectures.md §2–4; blind reviews (co-evolution sections);
src/routes.jl, src/society.jl.
Do:
- Movement cost on the 8 m grid from slope and water (crossings only); trips each generation between
  entries, crossings and the settlement's current nuclei (from S6b's actors; until S6b, the
  crossing and the manor).
- Use hardens a path (cost falls with accumulated traffic, decays without it; active-walker style);
  routes are the hardened cells, vectorised each generation; the cadastre is laid against the
  routes present at 1100 and kept afterwards (new routes cut fields as logged acts).
- First test on Ludlow and Prachatice, 20 seeds, render one image per site at 1300 and 1850.
Files: code ≤ 3 (`src/traffic.jl`, `src/routes.jl`, `src/society.jl`), out/S6a/, FINDINGS.md.
Done-check: every entry and crossing connected every generation on the 2 test sites; two runs
identical md5; 20 seeds × 2 sites ≤ 10 min.
Reports: route length per era; share of route length that persists 1300→1850; junction count.
Hand back ≤ 10 lines. Commit `M2: spike society S6a`.

### S6a2 — traffic routes inside the sim (continuation of S6a)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6a · Amendment 50 (doc fix 2026-12-17, no contract change)
Goal: S6a's traffic route layer runs inside the society loop, the cadastre is coupled to it, and
lanes grow where people live. (S6a, 0281c2e, built `src/traffic.jl` standalone; the cadastre
bullet of its card was not done.)
Read: this file (S6a card, Rules); FINDINGS.md `## S6a` section; src/traffic.jl, src/society.jl,
src/cadastre.jl (`synth` only), src/routes.jl.
Do:
- The society loop calls the traffic layer each generation; the pre-built route tree is removed
  from the sim path (kept only if S0's tests need it).
- Cadastre laid against the routes present at 1100 and kept afterwards; a later hardened route
  that crosses a parcel cuts it as a logged act (year, parcel ids, route cells).
- Local trips: households travel to the current nuclei (market, church, manor) each generation,
  weighted by households, so lanes harden inside the settlement.
- Hardened routes one cell wide: thin parallel and ladder cells before vectorising (S6a renders
  show doubled trunks); raise the faint-path threshold (params, tagged or [proxy]).
- Ludlow and Prachatice, 20 seeds; renders at 1300 and 1850 beside S6a's.
Files: code ≤ 4 (`src/traffic.jl`, `src/society.jl`, `src/cadastre.jl`, `src/routes.jl`), out/S6a2/, FINDINGS.md.
Done-check: every entry and crossing connected every generation; field cuts logged; two runs
identical md5; 20 seeds × 2 sites ≤ 10 min.
Reports: route length per era (settlement-internal vs inter-entry); persistence 1300→1850;
field cuts per site; junction count.
Hand back ≤ 10 lines. Commit `M2: spike society S6a2`.

### S6a3 — current routes feed the sim; determinism (continuation of S6a2)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6a2 · Amendment 50 (doc fix 2026-12-17, no contract change)
Goal: everything in the loop reads the current generation's routes, and S6a2's done-check holds.
(S6a2, 0dbcbb1 WIP: traffic runs in the loop, cuts logged, lanes grow; land value, market choice
and `route_samples` still read the 1100 net; two-run md5 not verified.)
Read: this file (S6a2 card); FINDINGS.md `## S6a2 (WIP)`; src/society.jl, src/landvalue.jl (route
inputs only), src/routes.jl (`net_from_cells`, `finish_net`).
Do:
- Land value, market candidates and `route_samples` take the current generation's net, rebuilt
  after each traffic step; no reader of the 1100 net remains outside cadastre laying and run_s0.
- Two full runs (20 seeds × Ludlow, Prachatice), both foreground under `timeout` (pass the Bash
  tool's timeout up to 600000 ms; never background); identical md5 on all outputs. If not, find
  the order dependence and fix it.
- Parcel geometry is not split by cuts (logged only; geometric splitting is stage 2).
Files: code ≤ 3 (`src/society.jl`, `src/landvalue.jl`, `src/routes.jl`), out/S6a2/ (regenerated), FINDINGS.md.
Done-check: grep shows no 1100-net reader outside the allowed two; two runs identical md5;
S6a2's connectivity check still 20/20 on both sites; ≤ 10 min per run.
Reports: S6a2's numbers re-measured; market offset per site per era (now reads current routes).
Hand back ≤ 10 lines. Commit `M2: spike society S6a3`.

### S-R3 — view amenity by class and era (research)

agent: researcher · model: sonnet · parallel-ok: yes (with S6a) · depends: — · Amendment 51
Goal: tagged values for a view-amenity desire term, by wealth band, era and country.
Read: this file (Rules, Terrain's role); docs/research/sim-society-calibration.md §6 (bands);
docs/research/thirdparty/ full texts first, then the web.
Do:
- When views began to attract wealthy households (onset era per country: England, Bohemia,
  German-speaking lands), with dated examples of villa or terrace siting by view.
- Magnitude: price or rent premium for a view (historic where possible, hedonic studies as a
  [proxy]), and which bands show it.
- What "a view" meant then (over water, over open country, from a slope or crest), stated as a
  measure computable from terrain and water at ≥ 90 m scale.
Files: docs/research/sim-view-amenity.md.
Done-check: onset era per country, a premium range per band, a measure definition; every
value tagged [F]/[P]/[R]/[I]/[proxy] with sources.
Reports: onset per country; premium range; bands affected.
Hand back ≤ 10 lines. Commit `M2: research view amenity` (orchestrator commits if the agent can't).

### S6b1 — nuclei and a market that follows traffic (split from S6b, doc fix 2026-12-17)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6a3 · Amendments 50, 51
Goal: manor, church and market come from actors and traffic, and the market can move.
Read: this file (Rules: emergent market, Terrain's role); FINDINGS.md `## S6a3`; src/society.jl
(`world!`, `choose_market`).
Do:
- Lord and church choose their sites by stated desires over terrain (defensible, dry, near water or
  crossing); each choice logged with its utilities. Remove `choose_market`.
- Market = the through-traffic maximum among route cells, re-evaluated each generation; it moves only
  if a new peak exceeds the current one by a hysteresis factor (params, tagged); moves logged.
- Ludlow and Prachatice, 20 seeds (as S6a3), renders at 1300 and 1850.
Files: code ≤ 2 (`src/actors.jl`, `src/society.jl`), params.toml, out/S6b1/, FINDINGS.md.
Done-check: every choice and move logged; two runs identical md5; connectivity 20/20 as S6a3;
≤ 10 min per run.
Reports: market offset from origin per era and moves per site; lord and church offsets; seed spread.
Hand back ≤ 10 lines. Commit `M2: spike society S6b1`.

### S6b1b — market from all simulated traffic, damped (fix of S6b1, doc fix 2026-12-17)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6b1 · Amendments 50, 51
Goal: the market follows all simulated traffic, as amendment 50 says, not entry-to-entry flow only
(S6b1 could not edit traffic.jl); near-tie jitter stops.
Read: this file (Rules: emergent market); FINDINGS.md `## S6a3`, `## S6b1`; src/traffic.jl;
src/actors.jl.
Do:
- traffic.jl exposes per-cell flow by kind (through: entry to entry; local: household trips; nuclei:
  trips to manor, church, market) as S6a3's loop routes them. Market score = total flow summed over
  route cells within 48 m, as in S6b1. No crossing, origin, centroid or other geometry term (rule
  line: a formula picking a spot is not emergent). If the loop has no local or nuclei trips, say so
  and stop; don't add a trip model here.
- Damping: a move needs the challenger to beat the current market by the hysteresis factor for
  N consecutive generations (params, [I]; log the value in DECISIONS.md).
- Ludlow and Prachatice, 20 seeds, as S6b1. Don't tune toward the origin.
- Render seeds 1-2 at 1850 for both sites; look at each once (one small PNG) and say what you see.
Files: code ≤ 2 (`src/traffic.jl`, `src/actors.jl`), params.toml, out/S6b1b/, FINDINGS.md.
Done-check: two runs identical; connectivity 20/20; ≤ 10 min per run.
Reports: market offset per era beside S6b1 and S6a3; moves per site and the worst seed; flow share by
kind at the chosen market; lord and church offsets unchanged or explained.
Hand back ≤ 10 lines. Commit `M2: spike society S6b1b`.

### S6b2 — land value follows the town; terrain cost; views (split from S6b, doc fix 2026-12-17)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6b1b, S-R3 · Amendments 50, 51
Goal: growth follows the built town and terrain, and the rich take views in later eras; first
11-site run of the wave.
Read: this file (Rules: Terrain's role); FINDINGS.md `## S6b1`, `## S6b1b`; docs/research/sim-view-amenity.md;
src/landvalue.jl.
Do:
- Land value adds an agglomeration term from built mass (households within route distance), so growth
  follows the town; terrain enters as building cost on slope and flood risk (params, tagged).
- View amenity per Terrain's role: measure and per-band, per-era weights from S-R3 in params.toml;
  report per site the share of top-band households on cells in the top view decile, per era.
  Sight radius is clipped to the site box (some boxes are < 5 km); built cells count 0, so views
  change as the town grows (S-R3).
- All 11 sites, 10 seeds; gate v2 as `src/gate.jl` stands (amendment 51's G2 arrives with S7).
  Run in site batches, each a foreground command ≤ 10 min.
Files: code ≤ 2 (`src/landvalue.jl`, `src/society.jl` wiring only), params.toml, out/S6b2/, FINDINGS.md.
Done-check: gate v2 table on 11 sites; two runs identical md5.
Reports: gate v2 per site; market moves per site; nuclei offsets from origin; top-band view share per era.
Hand back ≤ 10 lines. Commit `M2: spike society S6b2`.

### S7 — gate run with the pool report

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6b2 · Amendment 50
Goal: the CP-A-sim1 result: dev gate, frozen params, held-out pool report.
Read: this file; S6b1, S6b1b and S6b2 FINDINGS.md; src/gate.jl (G2 only). Note: S6b2's report
column `market_off_placed` holds the 1930 market, and its header repeats 1850/1930; label yours correctly.
Do:
- G2 per amendment 51 in src/gate.jl (no cap exemption); re-score set 56 with it and report beside
  the new run.
- One retune within research ranges (no new mechanism), then freeze params.toml.
- Gate v2 on 11 development sites, 10 seeds; then the 4 pool site JSONs with frozen params, same gate.
- Render 3 sites (one per country) at 1300, 1600, 1850 for the orchestrator's own check.
Files: code ≤ 2 (`params.toml`, `src/gate.jl` G2 only, plus a run script if needed), out/S7/, FINDINGS.md.
Done-check: both gate tables; two runs identical md5.
Reports: dev vs pool gate tables; constants changed.
Hand back ≤ 10 lines. Commit `M2: spike society S7`.

### S7b — finish S7 under the revised gate (continuation, amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S7 WIP (a258a72) · Amendment 52
Goal: S7's dev and pool gate tables for the foot-traffic model, scored by the revised gate, as the
record the trade model is compared with.
Read: this file (CP-A-sim1 v2 gate table and pass rule); FINDINGS.md `## S6b2`; src/gate.jl;
`git show a258a72 --stat` (S7 WIP: params retune of density max 1800–1930, G2 per amendment 51,
`S_SITEDIR` env override for the pool; out/S7/{base,f1,pool,pool2}).
Do:
- In src/gate.jl: G1b report-only; G6a, G6b, G6c as the table states; pass rule as stated.
- Re-score out/S7's frozen-params run if its outputs carry what G6 needs; else re-run dev (11 sites)
  and pool (4) with the frozen params, in site batches, each a foreground command ≤ 10 min.
- Second dev run for determinism (the WIP only repeated the pool); identical gate files.
- FINDINGS.md `## S7` (S7 + S7b): constants changed by the retune, dev vs pool gate tables, set 56
  G2 per amendment 51 beside it. No renders.
Files: code ≤ 2 (`src/gate.jl`, a run script if needed), out/S7/, FINDINGS.md.
Done-check: both gate tables under the revised gate; two dev runs identical.
Reports: dev vs pool pass counts per gate; G6a–c per site.
Hand back ≤ 10 lines. Commit `M2: spike society S7b`.

### S8a — a market that follows trade (amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S7b · Amendment 52
Goal: the market sits where traders' goods meet households' spending, not where footfall peaks.
Read: this file (Rules; Wave 2 rules: Emergent market); FINDINGS.md `## S6b1b`, `## S7`;
docs/research/sim-society-calibration.md §6 (band budgets); src/actors.jl; src/traffic.jl
(`tstep!`, read only).
Do:
- New `src/trade.jl`: per generation, trader supply enters at entries and crossings (weights by
  road class and water access, scaled with population); household demand = band spending per
  household (tagged params). Trade at a route cell = supply reaching it × demand reaching it, each
  decayed by route travel cost (choose a gravity/Huff form; one DECISIONS line). The market's own
  trips and the manor/church trips are not inputs.
- At the charter date the lord may add a toll/charter utility for a site on his land (logged with
  its utilities, as actors.jl logs choices). After that, trade decides moves, with S6b1b's
  hysteresis and 3-generation damping.
- Ludlow and Prachatice, 20 seeds, as S6b1b; renders seeds 1–2 at 1850, look at each once.
- Report beside S6b1b: market offset (report only), G6a share, moves; supply and demand share at
  the market.
Files: code ≤ 2 (`src/trade.jl`, `src/actors.jl` wiring), params.toml `[trade]`, out/S8a/, FINDINGS.md.
Done-check: two runs identical; connectivity 20/20; ≤ 10 min per run.
Reports: as the last Do bullet; constants with tags.
Hand back ≤ 10 lines. Commit `M2: spike society S8a`.

### S8b — gate run on the trade market, with the pool report (amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S8a · Amendment 52
Goal: the CP-A-sim1 v2 result on the trade model.
Read: this file (gate table, pass rule); FINDINGS.md `## S7`, `## S8a`.
Do:
- One retune within research ranges (no new mechanism), then freeze params.toml.
- Gate (revised) on 11 development sites, 10 seeds; then the 4 pool sites with frozen params
  (`S_SITEDIR`), same gate. Site batches, each a foreground command ≤ 10 min.
- Render 3 sites (one per country) at 1300, 1600, 1850 for the orchestrator's own check.
- Report beside S7's foot-traffic tables.
Files: params.toml, out/S8b/, FINDINGS.md (no code unless a run script).
Done-check: both gate tables; two dev runs identical.
Reports: dev vs pool gate tables beside S7; constants changed.
Hand back ≤ 10 lines. Commit `M2: spike society S8b`.

### S9a — gate fixes G2, G3; S8b re-scored as is (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S8b · Amendment 53
Goal: S8b's outputs scored by a gate that measures the sim, not the reference's clip.
Read: this file (Rules; CP-A-sim1 v3 gate table); FINDINGS.md `## S8b`; src/gate.jl;
spikes/M2/realdata/make_sites.py (built extent part); docs/research/sim-society-calibration-2.md §2.
Do:
- make_sites.py: add `built_extent_uncapped` (the same proxy without the 600 m clip, within the
  extract) to dev and pool site JSONs from cached extracts (re-fetch only if missing);
  `built_extent_1930` stays.
- Research 1930 gross m² per person by nation in params.toml `[gate]`, tagged; one DECISIONS line.
- src/gate.jl: G2 and G3 as the v3 table (G1a unchanged in this card); only gate.jl reads the new field.
- Re-score out/S8b dev and pool without re-running the sim; if outputs lack the 1930 parcels per
  seed, re-run S8b's frozen params in site batches (each ≤ 10 min, foreground).
Files: code ≤ 2 (`src/gate.jl`, `make_sites.py`), params.toml, site JSONs, out/S9a/, FINDINGS.md.
Done-check: two re-scores identical; every dev site G2-evaluable.
Reports: per site G2 and G3 old → new, reference vector length; dev and pool pass counts per gate.
Hand back ≤ 10 lines. Commit `M2: spike society S9a`.

### S9b1 — site frames off-centre (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9a · Amendment 53
Goal: site data whose box and entries' ring no longer sit on the real market.
Read: this file (Rules: The centre is not given; invariant ledger); spikes/M2/realdata/make_sites.py;
ref/dem.py (window only).
Do:
- `box_center` = origin + 300 m in a direction from a stable hash of the site name (documented).
  Extract a square around `box_center` that covers the ±800 m sim box plus the ring; re-derive
  entries (ring centred on `box_center`, existing radius rule), crossings and water. The frame
  origin stays the real market; `built_extent_*` unchanged.
- Dev and pool. Extend the DEM window if the box leaves the cache's coverage.
- Nulls (entries' centroid, crossing, bearing ray) to out/S9b1/nulls.tsv, beside out/S4/nulls.tsv.
Files: make_sites.py, ref/dem.py if needed, site JSONs (dev + pool), out/S9b1/.
Done-check: every site regenerates; origin ≥ 500 m inside the box; old vs new entry counts listed.
Reports: per site null offsets old → new, entries and crossings old → new.
Hand back ≤ 10 lines. Commit `M2: spike society S9b1`.

### S9b2 — the sim on off-centre boxes; new baseline (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9b1 · Amendment 53
Goal: the S8b model on the new frames, gated by v3: the baseline S9c and S9d are measured against.
Read: this file (CP-A-sim1 v3 gate table); FINDINGS.md `## S8b`, `## S9a`; the readers of `HALF`
and `BOX` (`grep -n "HALF\|BOX" src/*.jl`) only.
Do:
- The sim box becomes `box_center ± HALF` (read from the site JSON); every reader of HALF/BOX
  follows. No other model change, S8b params frozen. Check that no src file but gate.jl reads the origin.
- Gate v3: dev 11 × 10 seeds, pool 4; site batches, each ≤ 10 min foreground; second dev run identical.
Files: the src files that read HALF/BOX (≤ 4), out/S9b2/, FINDINGS.md.
Done-check: both gate tables; two dev runs identical; connectivity as S8a.
Reports: dev and pool tables beside S9a's re-score; per-site market offset vs the new null.
Hand back ≤ 10 lines. Commit `M2: spike society S9b2`.

### S9c — flood risk as a cost (diagnostic switch, amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S9e) · depends: S9b2 · Amendment 53
Goal: does pricing flood risk lift the market and routes off the valley floor, and does the gate move?
Read: this file (Rules; Wave 2 "Terrain's role"); FINDINGS.md `## S9b2`; src/trade.jl;
src/routes.jl (movement cost); src/society.jl `flood` (~line 58).
Do:
- `[flood] on|off` in params.toml. On: the existing flood measure lowers the trade utility of a
  market cell for traders and households (wet stalls, goods, seasonal access) and raises route
  movement cost. Constants tagged from research or `[proxy]`, one DECISIONS line. No mask and no
  height threshold on the market's location.
- Dev 11 × 10 seeds with flood on; S9b2 is the off run. Gate v3.
- Report each site's market height above the nearest water (sim, median seeds) beside the origin's,
  off and on.
Files: code ≤ 2 (`src/trade.jl`, `src/routes.jl`), params.toml, out/S9c/, FINDINGS.md.
Done-check: two runs identical; ≤ 10 min per batch.
Reports: gate per site off → on; market height off/on vs real; pass counts.
Hand back ≤ 10 lines. Commit `M2: spike society S9c`.

### S9e — render frame follows the town (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S9c) · depends: S9b2 · Amendment 53
Goal: renders that show the whole simulated town (Prachatice 1850 ran off the frame in S8b).
Read: FINDINGS.md `## S8b`; src/render.jl; render_s8b.jl.
Do:
- Frame = the sim box around `box_center`, or the urban parcels' bounds plus a margin if smaller,
  the same frame for every era of a site.
- Re-render S9b2's 3 sites (one per country) at 1300, 1600, 1850; look at each once.
Files: src/render.jl, render_s8b.jl (or a renamed render script), out/S9e/.
Done-check: no urban parcel outside the frame on any render.
Reports: render paths; frames per site.
Hand back ≤ 8 lines. Commit `M2: spike society S9e`.

### S9d — founding order (diagnostic switch) and the CP-A-sim1 v3 run (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9c · Amendment 53
Goal: does a founder choosing seat and market together close the manor/church and market gaps;
then the CP-A-sim1 v3 result.
Read: this file (Rules: No placement rule; Wave 2 "Emergent market"); docs/research/sim-site-histories.md
(founder per site); src/cadastre.jl (~lines 210–230, lord/church choice); src/actors.jl; src/trade.jl;
FINDINGS.md `## S9b2`, `## S9c`.
Do:
- src/drivers.jl: `founding` per site (`:planted_lord`, `:planted_bishop`, `:organic`) from S-R1, tagged; dev and pool.
- `[founding] on|off`. On, planted sites: at the foundation date the founder chooses his seat and the
  market site together; utility = his existing desires (defence, dry ground, water) + expected revenue
  (tolls and rents from the trade score at a market site within reach of his gate), utilities logged;
  trade moves the market later with the existing hysteresis. Where the seat predates the town (castle
  date before foundation), the seat stays and the founder chooses the market by revenue and reach
  of the seat. Organic sites: the church is sited by proximity to households when it is built.
- Dev 11 × 10 seeds: founding on; founding + flood. Pick the better by dev pass count (no retune),
  run the pool with it. Gate v3, two dev runs identical.
Files: code ≤ 3 (`src/drivers.jl`, `src/cadastre.jl` or `src/actors.jl`, `src/trade.jl` wiring), params.toml, out/S9d/, FINDINGS.md.
Done-check: gate tables for S9b2, flood, founding, both, and pool; two dev runs identical.
Reports: the four dev tables and the pool; G6b manor/church distances per site; constants with tags.
Hand back ≤ 10 lines. Commit `M2: spike society S9d`. Then **CP-A-sim1 v3** (automatic: pass → stage 2
wave expansion; fail → amendment expanding outline (c)).

**CP-A-sim1 v3 — automatic gate (amendments 50, 52, 53).** Computed by `src/gate.jl`, 10 seeds per site.

| Gate | Measure | Pass on a site |
|---|---|---|
| G1a location vs null | median sim market offset from origin (1850) < the entries'-centroid null offset, entries on the ring around `box_center` (amendment 53); bearing-ray and crossing nulls reported beside | yes |
| G1b location (report only, amendment 52) | median offset from origin, 1850 | reported, not gated |
| G1c stability | median pairwise distance between seeds' markets | ≤ 150 m |
| G2 size (density sanity, amendment 53) | (gross urban area 1930 in the box + overflow households × research 1930 gross m² per household) / (population 1930 × research 1930 gross m² per person, cal-2, by nation) | 0.5–2.0, every site evaluable; overflow share and the ratio to `built_extent_uncapped` reported |
| G3 direction (amendment 53) | angle between the sim's growth vector (centroid of urban parcels 1930 − centroid at the first snapshot with an urban core) and the reference vector (centroid of `built_extent_uncapped` − origin), both clipped to the largest origin-centred disc inside the box; median over seeds | < 60°; not evaluable if the reference vector < 0.1 × the clipped reference's equivalent radius |
| G4 social gradient | as amendment 49 | ≥ 2 |
| G5 noxious | as amendment 49, sites with ≥ 5 noxious parcels | ≥ 0.6 |
| G6a market seat | share of seeds whose 1850 market is within 24 m of a hardened route cell that is a junction (degree ≥ 3) or on an entry-to-entry route, and inside the 1850 urban parcels | ≥ 0.8 |
| G6b nuclei | median distance (seeds) from manor and from church to the nearest urban parcel at the first snapshot with an urban core | each ≤ 150 m |
| G6c density falls off | median gross persons/ha (1850) of urban parcels within 200 m of the market ÷ that of urban parcels 400–800 m out | ≥ 1.5; < 5 parcels in either ring = not evaluable |

- **Pass:** G1a, G1c, G2, G3, G4, G5, G6a, G6b, G6c (each of evaluable) on ≥ 8 of 11 development
  sites; G1b reported per site; pool reported beside them (a large drop is a finding). → stage 2
  wave expansion.
- **Fail** → an amendment expands outline (c) "Mechanisms" below (Alexey 2026-12-17, amendment 53);
  a fail after (c) → strategy review with Alexey. No fix cards on this wave beyond the stop rule.

## Wave outline (not dispatched)
- **(c) Mechanisms, only if CP-A-sim1 v3 fails** (amendment 53, from the red teams): castle/close and
  church terms in land value; nuclei households (retinue, clergy, garrison) and hinterland demand at
  entries; rent and building cost paid from band budgets, replacing the density cap as the binding
  limit; traffic and market review after 1850 (station as a goods entry, not a distance rule);
  inherited cores and more than one church at sites that are towns at 1100.
- **Stage 2, construction acts:** streets, plots and buildings as logged, reversible geometric
  operations on the stage 1 state (extend street, subdivide block, split/merge plot, build, add
  storey, infill rear, demolish, rebuild), triggered by class demand and landowner proformas, with
  lineage ids. Judged by the blind lineup on the held-out pool plus the sim-morphometrics §4
  protocol (reported) → CP-A-sim2.
- **Stage 3, invariant search:** many seeds per site; which fabric statistics hold regardless of
  path. Coq for the invariants that become contracts (later, Alexey).
- **Stage 4, fast generator:** a TypeScript generator that reproduces the invariants in bounded
  time; written as a design-doc amendment, replacing §6.5.1's organic core and wiring the burgage
  module or its successor.
