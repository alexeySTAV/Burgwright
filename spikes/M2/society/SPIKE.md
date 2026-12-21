# Spike: society simulation, stage 1: who lives where, per era (M2, amendment 48)

Status: OPEN (amendment 48, approved 2026-12-16; amendments 50–60 folded). Component: organic core layout, plus the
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
  direction hashed from the site name (amendment 53), so neither carries the answer. The box
  half-size `half` is per site, from the 1930 population only (amendment 54); it never moves `box_center`.
- **Calibration constants** live in one `params.toml` (or `.json`), each with its source tag from
  docs/research (`[F]/[P]/[R]/[I]`, or the DECISIONS line that set it). Missing values get a
  proxy from the research note and a `[proxy]` tag; they are never put to Alexey as questions.
- **No numeric gates**, except CP-A-sim1 (an automatic gate, amendment 49). Elsewhere measures are
  reported beside the sheets, not tuned toward. One tuning round, in S2, by eye only. From amendment 54 the
  model is calibrated once, as a whole, on research targets disjoint from the gate (## Calibration
  protocol); the gate validates and is never a fitting target.
- **No placement rule on top of the simulation:** market, manor and town site emerge from its
  mechanisms and constants (Alexey 2026-12-17). Only `src/gate.jl` reads the frame origin or
  `built_extent_1930`; the one exception is the S11 **pin test** (`S_PIN=1`), a diagnostic variant that is never
  selectable as the model.
- **Dated fixed assets** (amendment 60, Alexey 2026-12-20): a structure that predates or founded the town — castle,
  burh, minster/abbey, bridge — may be site data (`fixed_assets` in the site JSON: kind, position, date, source).
  It exists from its date; actors react to it (a lord whose seat predates the town takes the castle position;
  a bridge is a crossing from its date). What lords, founders and households *do* stays simulated. The market
  is never site data.
- **Runs are foreground** under `timeout` (AGENTS.md). **Every run command starts with `timeout N`** (unattended
  autopilot permissions, 2026-12-18): `timeout 600 bash out/<card>/batch.sh`, `timeout 590 env S_OUT=… julia --project=. …`.
  A bare `VAR=… julia …` or `bash script.sh` is denied headless and fails the card. Stage 1 on 11 sites must finish in
  ≤ 10 min; if not, cut eras or sites and report.
- **Batches and CI** (amendments 54, 58): runs over ~10 min go to GitHub Actions (`.github/workflows/society.yml`,
  S-CI): the card's agent writes and commits code and hands back the exact `gh workflow run` command; a `ci-runner`
  card pushes, runs and fetches. Local runs are ≤ 10-min checks through `chain.sh` in site batches. A card runs at most
  2 variants; mechanism cards use the **check trio** (Ludlow, Prachatice, SteinamRhein; 3 seeds), not the gate; only
  S10i and S10j run the gate on dev, and only S10i reads the pool. Determinism per card: one batch run twice, outputs
  identical; S10i runs the whole dev set twice. CI and local outputs of the same run must be byte-identical (S-CI2).
- **Historic reference maps** stay out of git (`ref/cache/`, gitignored) for good (Alexey, amendment 48 Q1:
  internal comparison only, never pushed). Only the fetch script and a source list are committed. DEM tiles and hillshades likewise. The derived DEM grids `ref/cache/dem/<site>.bin` (5.9 MB, Copernicus
  attribution in ref/SOURCES.md) ARE committed so CI reads the same inputs (Alexey 2026-12-18, amendment 58 doc fix;
  OSM extracts stay in gitignored scratch/).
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
  the charter date, logged). With `[charter]` on (amendment 59), the market is bound to its site from the charter
  date: the review moves it only when a sourced relocation event fires (docs/research/sim-market-charter.md). With `[founding]` on (amendment 53), at planted sites the founder chooses
  seat and market together by his desires and expected revenue; at organic sites the church follows
  the households. With `[flood]` on, flood risk is a cost to trade and to route movement.
  Amendment 60 (S11c, switch `[founding] rank_full`): the founder ranks *all* eligible seat parcels by
  U = seat desire + w_rev × revenue, revenue read from the market candidates within reach of each seat's gate
  (the S×D trade field), instead of pre-selecting `n_seats` by desire. A `fixed` seat takes the castle position from
  `fixed_assets` when the site has one (`[assets]` on).
- **Amendment 54 switches** (each on from its card, after its own check): `[nuclei_lv]` castle/close/
  church terms in land value; `[nuclei_hh]` retinue, garrison and clergy households at the nuclei;
  `[hinterland]` rural demand at entries feeding trade; `[money]` rent and building cost paid from
  band budgets, rent per band = rate(land value) × floor area × quality, per band and era (amendment 57;
  docs/research/sim-society-housing-by-class.md) (`instrument` logs only; `bind` makes them the binding limit, the density cap kept as a
  logged safety ceiling); `[old_core]` inherited cores and several churches at sites that are towns at 1100; `[safety]` (amendment 58): a protection
  amenity in household and trader desires, strength from the castle garrison (later town walls), decaying with distance,
  faded by era (docs/research/sim-safety-castle.md); `[charter]` (amendment 59): a chartered market stays on its charter site; `Trade.review` may move it only in a generation where a relocation event fires: the keyed draw at S-R5's rate only (doc fix 2026-12-18, Alexey: war and fire shocks are not sourced kinds); in that generation the challenger moves the market if it beats the current one by `hyst`, one-shot (no `hyst_gens` count). Before the charter the review is unchanged.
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

## Calibration protocol (amendment 54)

Adding the outline (c) mechanisms makes a new model. **World constants** (band shares, household
sizes, populations, m² per person, dates) describe real towns and stay. **Stand-in constants** absorbed
a missing mechanism and go stale when it arrives, so they are retired or calibrated, never kept as tuned:

| Stand-in | Stands in for | Fate |
|---|---|---|
| `[density] max`, `min_ratio`, `garden_cap` (S7 retune toward G2) | rent and building cost | S10e2: `max` becomes a logged safety ceiling (× 2); the rest calibrated |
| `[agglo] w_agg` | nuclei and hinterland pull | calibrated (S10h) |
| `[flood] c_trade`, `c_route` | flood cost to trade and movement | calibrated (S10h) |
| `[founding] w_rev`, `reach_len`, `n_seats` | founder's revenue expectation | calibrated (S10h) |
| `[trade]`, `[actors]`, `[traffic]` constants tagged [proxy] or "by eye" | various | listed by S10g; calibrated if a target constrains them, else stay tagged and counted |
| new mechanism constants without [F]/[S]/[P]/[R]/[K] | — | calibrated (S10h) |
| `[money] floor_b`, `q_b` (per band, era) | housing quality and size by class | [I] from the housing research; calibrated (S10h) on housing share by band (amendment 57) |
| `[hinterland] sup_k` | rural supply weight | no target constrains it (rural turnover share dropped): stays [proxy], counted (amendment 57) |
| `[safety]` L, class weights, era multipliers, strength scale | protection near the castle/walls | off (S10k2, 74fb4f6): not in the fit; constants kept, tagged [I] |
| `[charter]` relocation rate per generation, event kinds | how rarely chartered markets moved | [S] where S-R5 sources it (world constant, not fitted); else [I] and calibrated (S10h) on castle-to-market distance (amendment 59) |

**Target set (calibration only).** General research figures, each with a range from S-R4, never a
measurement of a dev or pool site's origin, `built_extent_*` or real market (**leakage rule**):
gross persons/ha of urban fabric by era and town size; housing share of budget by band (1850); nuclei
households per nucleus type and era; rural share of market turnover; market height above the river for
river towns outside the dev and pool sets; castle-to-market distance at planted towns outside the sets
(both measured by S-M1, docs/research/sim-society-location-targets.md);
the sim population against its anchors. A target without a source is dropped, not proxied. Calibrated
values are tagged `[cal-S10h]` with the targets they fit. Fitting runs on dev sites only.

**Counted.** S10h reports the share of constants that are sourced, calibrated, or still proxy. A v4
fail goes to the strategy review with that count.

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
Hand back ≤ 10 lines. Commit `M2: spike society S9d`. Then CP-A-sim1 v3 (failed, dev 1/11, pool 0/4;
amendment 54).

### S-R4 — mechanism calibration and target set (research, amendment 54)

agent: researcher · model: sonnet · parallel-ok: yes (with S10a) · depends: —
Goal: tagged values for the outline (c) mechanisms and ranges for the calibration targets.
Read: this file (## Calibration protocol); docs/research/sim-society-calibration.md, sim-society-calibration-2.md,
sim-site-histories.md (headings, then what answers); docs/research/thirdparty/ first, then the web.
Do:
- Nuclei households by era (1100–1850), England and Bohemia: castle retinue and garrison; close or
  college clergy and servants; abbey; parish clergy. Per nucleus type, with ranges.
- Hinterland: market-area radius, rural households per km², the rural share of market turnover, by era.
- Housing: rent as a share of budget by wealth band (5) and era; building cost per m² of floor vs annual
  income; landlord share of the urban stock. Churches per town at 1100 for the dev sites that were towns then.
- Target ranges (## Calibration protocol): persons/ha by era and town size; market height above the
  river and castle-to-market distance, both **only from towns outside the dev and pool sets** (≥ 6
  towns each, named). Never measure a dev or pool site.
- Tag every value [F]/[S]/[K]/[I]. A mechanism value with no source gets a proxy and its rule; a target with no source is marked "dropped".
Files: docs/research/sim-society-mechanisms.md.
Hand back ≤ 15 lines.

### S10a — per-site box, m2pp by size class, G3 report-only (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-R4) · depends: S9d · Amendment 54
Goal: site frames that hold the whole 1930 town, and the v4 gate. No model change.
Read: this file (Rules; gate table v4); docs/research/sim-society-m2pp-1930.md (table);
spikes/M2/realdata/make_sites.py; the readers of `HALF` (`grep -n "HALF" src/*.jl`) only; src/gate.jl (G2, G3, pass rule).
Do:
- make_sites.py: `half` per site = max(800, 300 + r_1930 + 200 m rounded up to 100 m), with
  r_1930 = √(pop1930 × m2pp(size class)/π). Where `half` > 800, re-extract around the unchanged
  `box_center` (ring rule unchanged); extend the DEM window if needed. Dev and pool; nulls to out/S10a/nulls.tsv.
- The sim reads `half` from the site JSON; every reader of `HALF` follows (one accessor if > 3 files read it).
- params.toml `[gate]`: m2pp by nation × size class, [I] with the note's path. gate.jl: G3 report-only,
  pass rule v4, G3 disc clip `min(half, clip_m)`.
- Timing: the largest-`half` site, 1 seed, committed params; report minutes.
Files: code ≤ 3 (make_sites.py, gate.jl, the `HALF` reader or accessor), ref/dem.py if needed, params.toml, site JSONs, out/S10a/, FINDINGS.md.
Done-check: every site regenerates; origin ≥ 500 m inside each box; re-score of out/S9d dev "both" under the v4 rule runs.
Reports: `half`, entries and null per site old → new; timing; the S9d re-score under v4 (G3 and m2pp effect alone); G2 at the m2pp band edges.
Hand back ≤ 10 lines. Commit `M2: spike society S10a`.

### S10a2 — York run time, outputs unchanged (amendment 55)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-M1) · depends: S10a · Amendment 55
Goal: one York seed (half 2200) in ≤ 3 min with committed params, every output byte-identical.
Read: this file (Rules); FINDINGS.md `## S10a`; the src files the profile names (only those).
Do:
- Profile York, 1 seed, committed params, under `timeout 590` (per-era timers or Julia `Profile`); if it
  can't finish, profile the eras it reaches.
- Speed up the hot spots without changing the model: no constant, cell size, domain or rule change. A
  speed-up that changes outputs (coarser cells, a cropped domain) is reported, not taken.
- Identity: output md5 before vs after on Ludlow and SteinamRhein seed 1, and on York (full run, or
  the eras the old code reaches in 590 s).
- Time York, Shrewsbury, Ludlow 1 seed after; write the dev 11 × 10 batch plan for chain.sh (York's
  seeds split, every batch ≤ 10 min).
Files: code ≤ 3 (src/*.jl the profile names), chain.sh or batch.sh if the plan needs it, FINDINGS.md.
Done-check: md5 identical on all three comparisons; York minutes measured.
Reports: minutes per site before → after; top 3 hot spots and the change to each; the batch plan. If
York > 3 min: the measured minutes and the remaining hot spots (orchestrator moves York to CI).
Hand back ≤ 8 lines. Commit `M2: spike society S10a2`.

### S-M1 — the two location targets, measured outside the sets (amendment 55)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S10a2) · depends: S-R4 · Amendment 55
Goal: ranges for market height above the river and castle-to-market distance from ≥ 6 towns each, none a dev or pool site.
Read: this file (## Calibration protocol, leakage rule); docs/research/sim-society-mechanisms.md §5;
FINDINGS.md `## S9c` (height measure); out/S9c/height.jl; ref/dem.py.
Do:
- Towns: §5's lists (river towns; planted castle towns). Never a dev site or Beverley, Freistadt,
  Richmond, Telč. Add towns of the same kind if fewer than 6 locate; name every town dropped and why.
- Locate from OSM (Overpass, cached under scratch/): the historic market place (`place=square`/
  `amenity=marketplace`/named Market Place), castle (`historic=castle`), rivers. One line per town in
  a TSV with the OSM ids used.
- Height: the S9c definition (market height above nearest water, search to 600 m) on the DEM ref/dem.py
  uses. Distance: castle centroid to market centroid, metres.
- Per target: n, min, median, max, and the range S10h fits (min–max, tag `[M-S-M1]`).
Files: docs/research/sim-society-location-targets.md (method, table, range), out/S-M1/ (TSV, script), FINDINGS.md.
Done-check: ≥ 6 towns per target, or the target marked dropped with the count; script reruns identical.
Reports: per-target n and range; dropped towns.
Hand back ≤ 8 lines. Commit `M2: spike society S-M1` (explicit paths).

### S10b — baseline on the new boxes; flood split (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10a2 · Amendment 54
Goal: the pre-mechanism record on the new boxes (for comparison, not selection).
Read: this file (Rules: Batches; gate v4); FINDINGS.md `## S9c`, `## S9d`, `## S10a`; src/trade.jl (`prep!`, `FL`).
Do:
- `[flood]`: `c_trade` and `c_route` as separate constants, both tagged "to be calibrated (S10h)"; values unchanged.
- Dev 11 × 10 with the committed params (founding + flood), gate v4, through chain.sh; batch A twice, identical.
- Report market height above the water (as S9c) per site.
Files: code ≤ 1 (src/trade.jl), params.toml, out/S10b/, FINDINGS.md.
Done-check: gate table; batch A identical twice; per-batch minutes ≤ 10.
Reports: per-gate pass counts vs S9d "both"; market offset and height per site; batch minutes.
Hand back ≤ 8 lines. Commit `M2: spike society S10b`.

### S10a3 — York run time, second pass, outputs unchanged (amendment 56)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10b · Amendment 56
Goal: York ≤ 3 min per seed with committed params, every output byte-identical to S10b.
Read: this file (Rules); FINDINGS.md `## S10a2`; src/trade.jl, src/traffic.jl (the Dijkstra and heap code only).
Do:
- Re-time York 1 seed first (S10a2's 5.6 min predates its last edit).
- Exact speed-ups only, from S10a2's list: share one Dijkstra per source between a review and the next
  `tstep!` when T is unchanged; a bucket (radix/Dial) heap if costs allow it exactly; else the next profile hot spot.
  No constant, cell size, domain, tie-break or rule change.
- Identity: md5 of out/S10b outputs for Ludlow, SteinamRhein, Shrewsbury and York, seed 1, re-run after.
- Time all four 1 seed; update the chain.sh batch plan (every batch ≤ 10 min).
Files: code ≤ 2 (src/trade.jl, src/traffic.jl), chain.sh if the plan changes, out/S10a3/, FINDINGS.md.
Done-check: md5 identical on all four; York minutes measured.
Reports: minutes per site before → after; what changed; batch plan. York > 3 min → measured minutes (orchestrator moves York to CI).
Hand back ≤ 8 lines. Commit `M2: spike society S10a3`. By two thirds of your turns, commit what is verified and hand back.

### S10c — nuclei in land value (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10a3, S-R4 · Amendment 54
Goal: castle, close and church raise land value around them, as S-R4 describes.
Read: this file (Rules: Batches; Model: Amendment 54 switches; ## Calibration protocol);
docs/research/sim-society-mechanisms.md (nuclei); src/society.jl `values!` only; FINDINGS.md `## S10b`.
Do:
- `[nuclei_lv]` on: land value × (1 + Σ_k w_k,band · exp(−d_route(parcel, nucleus k)/L_k)). Upper bands
  value the seat; all bands value the church. Values from S-R4, otherwise "to be calibrated (S10h)" with
  a starting value whose peak ≤ the agglomeration term's peak.
- Check trio, on vs off: land-value profile around each nucleus at 1350 and 1850 (one small plot per site).
Files: code ≤ 1 (src/society.jl), params.toml, out/S10c/, FINDINGS.md.
Done-check: trio on twice identical; profiles show the term decaying with route distance.
Reports: peak ratio to the agglomeration term; G6b-style nucleus-to-town distance on the trio, off → on (reported, not gated).
Hand back ≤ 8 lines. Commit `M2: spike society S10c`.

### S10d1 — nuclei households (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10c · Amendment 54
Goal: retinue, garrison and clergy live at the nuclei and spend at the market.
Read: this file (Rules: Batches; Model switches); docs/research/sim-society-mechanisms.md (nuclei households);
src/society.jl (household placement), src/trade.jl (`sources`, `blocks`), src/gate.jl (G6b) only; FINDINGS.md `## S10c`.
Do:
- `[nuclei_hh]` on: from a nucleus's date, it houses S-R4's households for the era on parcels around it,
  in their own band shares; they spend through the existing spending blocks.
- gate.jl G6b: count only urban parcels holding non-nuclei households (otherwise G6b passes by construction).
- Check trio: nuclei households per site at 1350 and 1850 vs S-R4; their share of market spending.
Files: code ≤ 3 (src/society.jl, src/trade.jl if needed, src/gate.jl), params.toml, out/S10d1/, FINDINGS.md.
Done-check: trio twice identical; counts within S-R4 ranges.
Reports: counts vs S-R4; spending share; trio market offset off → on (reported).
Hand back ≤ 8 lines. Commit `M2: spike society S10d1`.

### S10d2 — hinterland demand at entries (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10d1 · Amendment 54
Goal: rural sellers and buyers arrive at the entries and trade at the market.
Read: this file (Rules: Batches; Model switches); docs/research/sim-society-mechanisms.md (hinterland);
src/trade.jl only; FINDINGS.md `## S10d1`.
Do:
- `[hinterland]` on: each entry carries rural supply and spending sized by S-R4 (market-area households ×
  market spend), split across entries by their route rank (input data, never distance to a centre).
- Check trio: rural share of turnover vs S-R4 per site and era.
Files: code ≤ 1 (src/trade.jl), params.toml, out/S10d2/, FINDINGS.md (+ one-line `Trade.YR[]` hook in src/society.jl, ratified by amendment 57).
Done-check: trio twice identical; rural share logged and inside the S-R4 range (or the gap reported).
Reports: rural share per site; trio market offset and seed spread off → on (reported).
Hand back ≤ 8 lines. Commit `M2: spike society S10d2`.

### S10e1 — money flows, logged only (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10d2 · Amendment 54
Goal: rent and building cost computed from band budgets and logged, with no change in behaviour.
Read: this file (Model: Classes, Loop, switches); docs/research/sim-society-mechanisms.md (housing);
src/society.jl (allocation, conversion), src/drivers.jl (`dens_max`) only; FINDINGS.md `## S10d2`.
Do:
- `[money] instrument`: per parcel and generation, rent = f(land value, band) and build cost on conversion
  and subdivision (S-R4). Per band: housing share of budget. Per parcel: cap or budget binds first.
- Check trio: outputs byte-identical to `[money]` off except the new logs (cmp).
Files: code ≤ 2 (src/society.jl, src/drivers.jl), params.toml, out/S10e1/, FINDINGS.md.
Done-check: non-log outputs identical to off; logs per site.
Reports: 1850 housing share per band vs S-R4; share of urban parcels where the cap binds before the budget.
Hand back ≤ 8 lines. Commit `M2: spike society S10e1`.

### S10e2 — rent per band; the budget binds; the density cap retires (amendments 54, 57)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10e1 · Amendments 54, 57
Goal: density set by rent and building cost, rent per band from research; the density cap only a safety ceiling.
Read: this file (Model switches; ## Calibration protocol, stand-in ledger); docs/research/sim-society-housing-by-class.md
(per-band table only); src/society.jl (allocation), src/drivers.jl (rent) only; FINDINGS.md `## S10e1`.
Do:
- Rent per band: rent = rate(land value) × floor_b × q_b, per band and era from the research table, in params.toml
  `[money]`, tagged [I] "to be calibrated (S10h)". No separate location multiplier (land value carries it).
  Variant 1: `[money] instrument`, log the housing share per band.
- Variant 2, `[money] bind`: a household takes a parcel only if its band budget covers the rent, and takes its band's
  floor area out of the parcel's capacity; landowners subdivide or add capacity when rent covers the build cost.
  `[density] max` → ceiling × 2, logged whenever it binds; `min_ratio`, `garden_cap` tagged "to be calibrated (S10h)".
- src/actors.jl: write shares.tsv only when `S6_OUT` is set (no default path into out/S6b1b).
- Check trio: housing share per band (both variants) vs S-R4 8-15 %; persons/ha by era vs the S-R4 range;
  ceiling-bind share in 1850; households priced out per band.
Files: code ≤ 3 (src/society.jl, src/drivers.jl, src/actors.jl one line), params.toml, out/S10e2/, FINDINGS.md.
Done-check: trio twice identical; population still matches anchors (as before).
Reports: 1850 housing share per band, instrument and bind; persons/ha vs target; ceiling binds > 5 % at which sites (a finding);
bands 4-5 priced out anywhere (a finding).
Hand back ≤ 8 lines. Commit `M2: spike society S10e2`. By two thirds of your turns, commit what is verified and hand back.

### S10f — inherited cores and several churches (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10e2 · Amendment 54
Goal: towns of 1100 start from an inherited core with their parish churches.
Read: this file (Model: Cadastre, already-urban cores; switches); docs/research/sim-society-mechanisms.md
(churches at 1100); docs/research/sim-site-histories.md (c. 1100 rows); src/cadastre.jl (urban core at 1100),
src/actors.jl (`choose_nuclei!`) only; FINDINGS.md `## S10e2`.
Do:
- `[old_core]` on: at sites that are towns at 1100, the core is a set of urban parcels holding the 1100
  population, around the route confluence the sim chooses (as now); add n churches (S-R4), each sited by
  the existing organic church rule (household proximity), one at a time.
- Check on the dev towns of 1100 (3 seeds); the other sites must be byte-identical with the switch on.
Files: code ≤ 2 (src/cadastre.jl, src/actors.jl), params.toml, out/S10f/, FINDINGS.md.
Done-check: non-1100 sites identical; one site twice identical.
Reports: churches per site; core size vs 1100 population; market seed spread off → on (reported).
Hand back ≤ 8 lines. Commit `M2: spike society S10f`.

### S10g — calibration targets measured in the sim (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10f, S-M1 · Amendment 54
Goal: one script that measures every calibration target on a sim run, and the free-constant list.
Read: this file (## Calibration protocol); docs/research/sim-society-mechanisms.md (targets);
docs/research/sim-society-location-targets.md; params.toml; src/sweep.jl.
Do:
- `targets.jl`: per run, each target's sim value next to its research range (and inside/outside). It never
  reads origin, `built_extent_*` or gate output (leakage rule).
- `free.tsv`: every constant to calibrate (stand-in ledger + "to be calibrated" tags + [proxy]/by-eye ones
  some target constrains), with its plausible range and the targets it moves (one-at-a-time ±50 % on the trio, 1 seed).
- Run targets.jl on dev 11 × 3 with all switches on.
Files: code ≤ 2 (targets.jl, src/sweep.jl if needed), out/S10g/ (targets, free.tsv), FINDINGS.md.
Done-check: targets.jl twice identical; every target either measured or marked dropped.
Reports: targets in range before calibration; free constants (count) and which target constrains each; constants no target constrains.
Hand back ≤ 10 lines. Commit `M2: spike society S10g`.

### S-CI — society runs on GitHub Actions (amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S10g2) · depends: S10g · Amendment 58
Goal: any society run (targets.jl jobs, chain batches, later the fit and gate) can run on CI, sharded, with results as artifacts.
Read: this file (## Rules); spikes/M2/society/ref/dem.py (header); targets.jl (CLI); out/S10g/chain.sh; .github/workflows/sweep.yml (pattern only).
Do:
- `.github/workflows/society.yml`, `workflow_dispatch` only, inputs: `script` (a command run from spikes/M2/society, e.g. `julia --project=. targets.jl run d`), `shards` (JSON list of job ranges or site names, one matrix job each), `out` (artifact path).
- Setup: Julia 1.13.5 exactly (julia-actions/setup-julia pinned by tag), depot cache, `Pkg.instantiate()` from the committed Manifest; Python + numpy + Pillow; `ref/dem.py` for the dev sites into `ref/cache/dem` cached by `actions/cache` keyed on `ref/dem_index.json` + dem.py hash. DEM never uploaded as artifact, never committed. `permissions: contents: read`. Each matrix job uploads only its `out` path; a final job merges the TSVs into one artifact.
- Matrix `fail-fast: false`; per-job `timeout-minutes` from an input (default 120).
- No change to sim code. Hand back the exact `gh workflow run society.yml --ref society-sim -f …` command that reproduces S10g's dev rows for Ludlow and Totnes seed 1 (S-CI2 runs it).
Files: .github/workflows/society.yml; out/S-CI/README.md (how to call it).
Done-check: `actionlint` if installed, else YAML parses (`python3 -c "import yaml…"`); a local dry run of the exact script line for one shard ≤ 10 min gives the committed S10g rows.
Reports: workflow inputs; cache keys; the command for S-CI2.
Hand back ≤ 8 lines. Commit `M2: spike society S-CI`.

### S-CI2 — CI run identical to local (amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S-CI · Amendment 58
Goal: CI results are byte-identical to local ones before any CI result is used.
Do: push `society-sim`; run the command from S-CI's hand-back (in out/S-CI/README.md); download to `spikes/M2/society/out/S-CI/ci/`; `cmp` the Ludlow and Totnes seed 1 rows against `out/S10g/runs/` (command in the README). Commit the downloaded TSVs only.
Deadline: 45 min. Reports: run id, minutes per shard, identical yes/no (first differing line if no). A difference blocks S10k2: report it.
Hand back ≤ 10 lines. Commit `M2: spike society S-CI2`.

### S10g2 — founding and market distance, inert constants (diagnostic, amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-CI) · depends: S10g · Amendment 58
Goal: why planted towns put the market 840–1680 m from the castle (target 97–685 m), why `founding.w_rev` and `founding.n_seats` move no target, and whether `money.q_b` and `money.build_frac` are one parameter path.
Read: this file (Model; ## Calibration protocol); FINDINGS.md `## S10g`; src/actors.jl; the `[founding]` and `[money]` blocks of params.toml; grep for each constant's reads in src/.
Do:
- For the four planted runs out of range (CeskyKrumlov, Ludlow, Salisbury, Prachatice seed 1): log per snapshot the castle (manor) point, the market point and their distance, the founder's chosen seat/market and the utility components at founding, and each later market move with its cause. Probes in scratch/; ≤ 10-min local runs.
- Trace where `w_rev`, `n_seats`, `q_b`, `build_frac` are read; say for each why the S10g sweep saw no effect (or identical effects).
- Fix only wiring (a constant read nowhere, or read in place of another): ≤ 3 lines each, DECISIONS.md line each; then re-run `targets.jl report` on the affected rows. Anything else is reported, not fixed.
Files: code ≤ 2 (only for wiring fixes), FINDINGS.md `## S10g2`, out/S10g2/.
Done-check: each of the four constants explained (with file:line); per-site distance timeline table; if code changed, trio seed 1 twice identical.
Reports: when the market leaves the castle (founding vs later moves) and why; the four constants' verdicts; wiring fixes made.
Hand back ≤ 10 lines. Commit `M2: spike society S10g2`.

### S10g3 — the founder lays a road to his market (amendment 58 doc fix)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10g2, S-CI2 · Amendment 58 (doc fix 2026-12-18, Alexey option A)
Goal: a planted founder whose seat no route reaches still founds a market he can profit from: founding includes laying a road from the market to the nearest route, its cost netted in his revenue sum (Ludlow s1: no route within 921 m of the fixed castle seat, revenue 0 within 400 m, market at the global trade peak 1215 m away).
Read: this file (Model; ## Calibration protocol); FINDINGS.md `## S10g2`; src/actors.jl (founding, lines ~80-100); src/routes.jl only where the route graph is extended; targets.jl (castle_market measure).
Do:
- At founding, for each candidate market cell: revenue = (trade score × reach) of the cell with a founder's road to the nearest existing route (least-cost on the existing route cost surface), minus `[founding] road_cost` × road length; the road chosen for the winning cell is added to the route graph as a hardened route, logged as a founding act. No distance-to-seat term (no placement rule). `road_cost` tagged [I] "to be calibrated (S10h)", appended to free.tsv.
- targets.jl: `castle_market_m` is scored only where the founder is a lay lord with a castle seat; bishop/church-founded planted towns (Salisbury) report it as info (orchestrator measurement decision, 2026-12-18).
- Re-check `founding.w_rev` and `n_seats` after the change (inert before, S10g2): say if `w_rev` now moves the choice.
- Trio + the 4 planted runs of S10g2 seed 1, locally (≤ 10-min batches): castle-market distance before → after, founding road length.
Files: code ≤ 3 (src/actors.jl, src/routes.jl if needed, targets.jl), params.toml, out/S10g3/, FINDINGS.md `## S10g3`.
Done-check: organic sites byte-identical to before (founding only touches planted sites); trio seed 1 twice identical; push nothing (S10k2 runs the dev set on CI).
Reports: castle_market per planted run before → after; road lengths; w_rev/n_seats verdict.
Hand back ≤ 10 lines. Commit `M2: spike society S10g3`.

### S10k1 — safety near the castle and walls (switch, amendment 58)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10g3 · Amendment 58
Goal: `[safety]` as a minor additive desire term; code, trio check, and the on/off comparison script for S10k2.
Read: this file (Model; ## Calibration protocol); docs/research/sim-safety-castle.md §5 only; FINDINGS.md `## S10g2`; src/society.jl (desires) and src/trade.jl (`Trade.review`, the market's location utility; doc fix 2026-12-18 after S10g3) only.
Do:
- `[safety]` in params.toml, tag [I] "to be calibrated (S10h)": strength = G/(G+30) per castle (G = garrison + household persons from [nuclei_hh]); walls, where the sim has them, give an interior value (if it has none, log "walls: not modelled" and use castles only); protection(d) = strength·exp(−d/L), L 250 m; class weights b5 1.0, b4 1.0, b3 0.6, b1–b2 0.2 (non-decreasing with wealth), clergy/lord households 0; era multipliers per the research table (Bohemia peak 1250–1420).
- Add `w_safety · protection` to household desire and to trader/market location utility, w_safety set so the safety term at the castle in 1300 is ≤ the garrison-demand pull there (research: customers dominate). No rent multiplier. Switch off = outputs byte-identical to before (check).
- Trio 3 seeds on/off locally (≤ 10-min batches): report the safety term vs the garrison-demand pull at the castle in 1300.
- `out/S10k/compare.jl`: reads two targets.tsv and prints per target in-range counts, deltas and the verdict (on iff planted castle_market in-range rises by ≥ 2 runs and no other target falls by > 2 runs). Write the S10k2 `gh workflow run` command into out/S10k/README.md.
- Append `[safety]` rows to free.tsv marked "if kept (S10k2)".
Files: code ≤ 3 (src/society.jl, src/trade.jl, out/S10k/compare.jl), params.toml, out/S10k/, FINDINGS.md.
Done-check: off identical to pre-change on the trio seed 1; on twice identical; compare.jl runs on S10g's targets.tsv against itself (zero deltas).
Reports: trio castle_market and housing share on vs off; safety term vs garrison pull; walls modelled or not.
Hand back ≤ 10 lines. Commit `M2: spike society S10k1`.

### S10k2 — safety on vs off on dev (CI, amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10k1 · Amendment 58
Goal: the on/off verdict on dev 11 × 3.
Do: push; run both variants with the command in out/S10k/README.md; download to out/S10k/{off,on}/; run `julia --project=. out/S10k/compare.jl out/S10k/off/targets.tsv out/S10k/on/targets.tsv > out/S10k/verdict.txt`; set `[safety] on` in params.toml to the verdict (the only edit allowed); commit out/S10k/ and params.toml.
Deadline: 3 h. Reports: the verdict line; planted castle_market in-range off → on; any target that fell.
Hand back ≤ 10 lines. Commit `M2: spike society S10k2`.

### S-R5 — how often chartered markets moved (research, amendment 59)

agent: researcher · model: sonnet · parallel-ok: no · depends: — · Amendment 59
Goal: the kinds of event that moved a chartered market, and how often, for the `[charter]` switch.
Read: this file (## Model; ## Calibration protocol); docs/research/sim-site-histories.md (headings, then what answers); docs/research/thirdparty/ first, then the web.
Do:
- Was a medieval market right tied to a place, and how was a move made legal (re-grant, new charter, refounding, licence)? England (charter rolls, Letters' Gazetteer of markets and fairs to 1516), Bohemia/Moravia (royal and seigneurial towns), Swiss/South German towns.
- Cases of markets that moved within a town, or whose town was refounded beside the old one, 1100–1850: ≥ 10 named, with cause (fire, war, bridge or river change, a lord's new town, a new market hall) and distance moved. Name dev/pool towns only as cases, never as a measured target (leakage rule).
- A rate: relocations per chartered market per 25 years (or per century), with its denominator and range, by country/era where the sources allow. Also how often markets lapsed or were added as second markets (report; not modelled now).
- Tag every value [F]/[S]/[K]/[I]. No source for the rate → an [I] bound with its reasoning, marked "to be calibrated (S10h)".
Files: docs/research/sim-market-charter.md.
Hand back ≤ 15 lines.

### S10m1 — a chartered market stays put (switch, amendment 59)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S-R5 · Amendment 59
Goal: `[charter]`: after the charter date, `Trade.review` moves the market only in a generation where a sourced relocation event fires.
Read: this file (## Model; ## Calibration protocol); docs/research/sim-market-charter.md (the rate and event-kind sections only); FINDINGS.md `## S10g3`; src/trade.jl (`review`); src/society.jl (the charter block ~270-310 and the review call); src/drivers.jl (shocks) only.
Do:
- `[charter]` in params.toml: `on` (default true, Alexey's decision), `rate` per generation (tag from S-R5), event kinds that exist as sim drivers. Per generation after the charter: event = keyed draw `(seed, "charter", site, year) < rate`, or a driver shock of a sourced kind (fire, war, refounding) that year. No event → the review logs its challenger but neither moves the market nor counts `hyst_gens`. Event → the existing challenger rule decides; log the event and the outcome in the ops log.
- Before the charter, and with `on = false`: outputs byte-identical to now (check on trio seed 1).
- Trio (3 seeds) + the S10g3 planted runs (CeskyKrumlov s1, Ludlow s1, Salisbury s1, Prachatice s1, s2) locally in ≤ 10-min batches, on vs off: castle_market, market offset, G6a-style "market on a route in town" (from targets.jl), events fired per run.
- free.tsv: append `[charter]` rows only if `rate` is [I].
Files: code ≤ 3 (src/trade.jl, src/society.jl, targets.jl only if a log column is needed), params.toml, out/S10m/, FINDINGS.md `## S10m1`.
Done-check: off identical to pre-change on trio seed 1; on twice identical; the ops log shows no review move in a generation without an event; write the S10m2 `gh workflow run` commands (off and on) into out/S10m/README.md.
Reports: castle_market per planted run before → after; events fired and how many moved; trio market offset and on-route-in-town on vs off; which event kinds were wired.
Hand back ≤ 10 lines. Commit `M2: spike society S10m1`.

### S10m1b — charter events decide one-shot, keyed draw only (fix, amendment 59 doc fix)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10m1 · Amendment 59 (doc fix 2026-12-18, Alexey)
Goal: an event can move a chartered market; only the sourced event (the keyed draw) fires.
Read: this file (## Model, `[charter]`); FINDINGS.md `## S10m1`; src/trade.jl (`review`) and the `[charter]` code in src/society.jl only.
Do:
- In an event generation the challenger moves the market iff peak > `hyst` × current (one-shot; `hyst_gens` not counted, chal counter untouched). Without an event, as S10m1.
- Events = the keyed draw `(seed, "charter", site, year) < rate × era weight` only; remove the war/fire/siege shock trigger (S-R5 sources no fire-only or war-only move). Update params.toml tags and the free.tsv rows if they change.
- Add a probe-only override (env `BURG_CHARTER_RATE`) and run Ludlow s1 and Prachatice s1 once with rate 1.0 to prove an event can move the market (ops log); default runs unchanged.
- Trio 3 seeds + the S10m1 planted runs on (≤ 10-min batches): castle_market, market offset, on-route-in-town, events fired.
Files: code ≤ 2 (src/trade.jl, src/society.jl), params.toml, out/S10m/, FINDINGS.md `## S10m1b`.
Done-check: `[charter]` off identical to pre-change on trio seed 1; on twice identical; rate-1.0 probe shows ≥ 1 move; update the S10m2 commands in out/S10m/README.md if they change.
Reports: castle_market per planted run S10m1 → S10m1b; events fired and moves; rate-1.0 probe outcome.
Hand back ≤ 10 lines. Commit `M2: spike society S10m1b`.

### S10m2 — charter on vs off on dev (CI, amendment 59)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10m1b · Amendment 59
Goal: the dev-set effect of `[charter]`; the pre-fit baseline for S10h.
Do: push; run both variants with the commands in out/S10m/README.md; download to out/S10m/{off,on}/; run `julia --project=. out/S10k/compare.jl out/S10m/off/targets.tsv out/S10m/on/targets.tsv > out/S10m/compare.txt`. Change no params (`[charter]` stays on). Commit out/S10m/.
Deadline: 3 h. Reports: planted castle_market in range off → on; every target whose in-range count changed by more than 2 runs (a finding, not a revert).
Hand back ≤ 10 lines. Commit `M2: spike society S10m2`.

### S10m2b — why CI's charter-on equals off (run check, amendment 59 doc fix)

agent: spike-runner · model: haiku · parallel-ok: no · depends: S10m2 · Amendment 59 (doc fix 2026-12-18, Alexey: run check, Haiku)
Goal: find why CI run 50346817784 (charter on) gives the same planted castle_market as off (Ludlow 1215/1332/1208 m) while local S10m1b on gives ~100 m; fix wiring only.
Read: FINDINGS.md `## S10m1b`; out/S10m/README.md; out/S10m/{off,on}/targets.tsv (castle_market rows); .github/workflows/society.yml; targets.jl (`run` and `report` only); the `[charter]` reads in src/society.jl.
Do:
- Run Ludlow seed 1 locally with the exact CI script line from out/S10m/README.md (BURG_CHARTER=1, ≤ 10 min) and compare its castle_market with the CI on-shard row and with S10m1b's local 103 m.
- Find the cause: env not reaching Julia, the switch read only on another path, `targets.jl run` overriding params, or `report` reading stale rows (e.g. out/S10g/runs). State it with file:line.
- Fix only wiring (≤ 3 lines; DECISIONS.md line). If the README command is wrong, correct it. Anything else is reported, not fixed.
- Change out/S10m/README.md so a rerun writes to a fresh out path and commits only targets.tsv and compare.txt (no shard dirs).
Files: code ≤ 2 (only for a wiring fix), out/S10m/README.md, FINDINGS.md `## S10m2b`.
Done-check: the local CI-command run gives castle_market ≈ S10m1b's (Ludlow s1 ~103 m); push nothing.
Reports: the cause (file:line); fix made; local value before → after.
Hand back ≤ 10 lines. Commit `M2: spike society S10m2b`. Then S10m2 runs again (ci-runner, same card, new out path).

### S10h1 — fit driver for CI (amendments 58, 59; content of amendment 54's S10h)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10m2 (rerun after S10m2b) · Amendments 54, 58, 59
Goal: a fit driver that runs amendment 54's one calibration on CI in passes, and a measured cost estimate.
Read: this file (## Calibration protocol; ## Rules: Batches and CI); FINDINGS.md `## S10g`, `## S10g2`, `## S10g3`, `## S10m1`, `## S10m1b`, `## S10m2b`; out/S10m2/compare.txt (the pre-fit baseline: out/S10m2/on/targets.tsv); out/S10g/free.tsv; out/S-CI/README.md; targets.jl.
Do:
- `fit.jl` with subcommands: `plan k` (writes the candidate parameter vectors of pass k: coordinate search over free.tsv's constrained constants, grouped by the targets they move; within a pass, candidates around the current point are independent so they run in parallel), `score k` (reads the pass's targets.tsv, loss = summed normalised distance of targets outside their ranges, 0 inside, dev 11 × 3; picks the new point), `finish` (tags `[cal-S10h]` with targets in params.toml, writes the targets table before → after, the count sourced/calibrated/proxy, and the nuclei land-value peak ratio, into out/S10h/ and FINDINGS.md `## S10h`). No gate measure in the loss. World constants never change. ≤ 3 passes. Out of the fit: `money.build_frac` frozen (fit only q_b's per-band shape), `founding.n_seats` (inert at fixed seats; Salisbury's tie is info only), `[safety]` (OFF, S10k2), `[charter] rate` if S-R5 sourced it ([S]). In the fit: `founding.w_rev` (moves Salisbury's choice, S10g3), `founding.road_cost`, `[charter] rate` if [I].
- Sharding for society.yml: shards = (candidate × site) chunks so each job ≤ 90 min (York chunks smaller). Measure one small pass slice locally (≤ 10 min) and write the estimate (jobs, minutes per pass) into out/S10h/README.md with the exact ci-runner command sequence per pass (push, run, download, `fit.jl score k`, commit, next). Every pass writes to its own fresh `S10G_OUT` path that is not in git (S10m2b: committed out/S10g/runs rows shadow fresh ones in `targets.jl report`), and commits only targets.tsv and the score output, never shard or runs files.
Files: code ≤ 1 (fit.jl), out/S10h/README.md.
Done-check: `fit.jl plan 1` and `score` on a fake 2-candidate × 1-site table locally; deterministic.
Reports: candidates per pass; estimated CI hours per pass; the command sequence.
Hand back ≤ 10 lines. Commit `M2: spike society S10h1`.

### S10a4 — dense grid in parcel_geo (speed, exact)

agent: spike-runner · model: haiku · parallel-ok: yes (with S10h2) · depends: S10a3
Goal: the S10a3 follow-up (FINDINGS `## S10a3`, "Remaining York time"): `parcel_geo` spends ~15-25 % in Dict-of-tuples grid lookups.
Read: src/landvalue.jl lines 88-131 (`parcel_geo`) only; out/S10a3/ident.jl (header line = usage).
Do:
- Before editing: `julia --project=. out/S10a3/ident.jl SITE base4` for Ludlow, SteinamRhein, Shrewsbury, York (4 at once, one command, `timeout 580`); keep the md5 lines.
- In `parcel_geo` only: replace `grid = Dict{Tuple{Int,Int},Vector{Int}}()` by a dense `Matrix{Vector{Int}}` over the cell range of S padded by 1 cell, filled in the same sample order (so ties are unchanged); every read of a cell outside the matrix is an empty cell. Compute the cell bounds in a first pass over S. No other change, no other file.
- After: the same 4 runs with tag `a4`. Every md5 must equal its base4. If any differs: `git checkout src/landvalue.jl`, report, stop.
Files: src/landvalue.jl; FINDINGS.md `## S10a4`; out/S10a3/ident-*-{base4,a4}.txt.
Done-check: 4 md5 identical base4 vs a4.
Reports: 4 md5 pairs; minutes per site base4 → a4.
Hand back ≤ 8 lines. Commit by path `M2: spike society S10a4`. Never push (S10h2 is running on CI and pushes).

### S10h2 — run the calibration on CI (amendment 58)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10h1 · Amendment 58
Goal: amendment 54's calibration result.
Do: follow out/S10h/README.md exactly, pass by pass (≤ 3), then `fit.jl finish`; commit params.toml, out/S10h/, FINDINGS.md. Then one final dev 11 × 3 run twice on CI (identical).
Deadline: 1.5 × the README estimate. Reports: targets in range before → after; constants moved (count, and the 5 largest old → new); the sourced/calibrated/proxy count; any constant at its range edge; nuclei land-value peak ratio; CI hours.
Hand back ≤ 15 lines. Commit `M2: spike society S10h`.

### S10i — the CP-A-sim1 v4 run (amendments 54, 58: CI)

agent: ci-runner · model: haiku · parallel-ok: no · depends: S10h2 · Amendments 54, 58
Goal: the validation gate on the calibrated model.
Read: this file (gate table v4, pass and fail rules); out/S-CI/README.md.
Do:
- No code or params change. Dev 11 × 10 twice on CI (gate files identical); pool once.
- Render 3 sites (one per country) at 1850 with render_s9e.jl into out/S10i/ (locally, ≤ 10 min), for the record (not judged).
Files: out/S10i/, FINDINGS.md `## S10i`.
Done-check: dev twice identical; pool table.
Reports: dev and pool gate tables (v4; G1b and G3 reported; G1c per site, Shrewsbury noted); whole-site pass counts.
Hand back ≤ 10 lines. Commit `M2: spike society S10i`. Then **CP-A-sim1 v4**.

### S10j — ablation, only if v4 fails (diagnostic, amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10i (fail) · Amendment 54
Goal: what each mechanism contributes to the gate measures, as input to the strategy review. It selects nothing.
Read: this file (gate v4); FINDINGS.md `## S10h`, `## S10i`.
Do:
- Dev 11 × 3, the calibrated model with one switch off at a time (`[nuclei_lv]`, `[nuclei_hh]`, `[hinterland]`,
  `[money]` back to the cap, `[old_core]`, `[founding]`, `[flood]`, and `[safety]` if S10k2 kept it on), no recalibration;
  on CI (amendment 58). **One card for all 7** (Alexey 2026-12-20: the ≤ 2-variant Batches limit is for local
  runs; CI shards it): add one generic per-run switch-off override (env, e.g. `S_OFF=nuclei_lv,money`; `[money]`
  off = back to the cap; S_FLOOD/S_FOUND keep working), write `out/S10j/shards.json` (7 ablations + all-on
  baseline = the S10i dev results for seeds 1–3, reused, not rerun) and `out/S10j/README.md` with the exact
  `gh workflow run` command(s) and the post-processing commands (S10i README shape; merge writes one gate table per
  ablation and the comparison table). Check one shard locally (≤ 10 min) and that switch-off actually changes the
  output (one site, one seed, hash differs from all-on). No CI runs: the orchestrator triggers, a ci-runner
  post-processes.
- Table: per gate, pass count with each switch off vs all on.
Files: out/S10j/, FINDINGS.md.
Done-check: local shard check passes; README commands complete. Table after the CI run (ci-runner).
Reports: the ablation table; mechanisms whose removal changes nothing.
Hand back ≤ 10 lines. Commit `M2: spike society S10j`.


**CP-A-sim1 v5 — automatic gate (amendments 50, 52, 53, 54, 60).** Computed by `src/gate.jl`, 10 seeds per site.

| Gate | Measure | Pass on a site |
|---|---|---|
| G1a location vs null | median sim market offset from origin (1850) < the entries'-centroid null offset, entries on the ring around `box_center` (amendment 53); bearing-ray and crossing nulls reported beside | reported, not gated (amendment 60: not passable from the site inputs, S4/S5/S9b2/S10j) |
| G1b location (report only, amendment 52) | median offset from origin, 1850 | reported, not gated |
| G1c stability | median pairwise distance between seeds' markets | ≤ 150 m |
| G2 size (density sanity, amendment 53) | (gross urban area 1930 in the box + overflow households × research 1930 gross m² per household) / (population 1930 × research 1930 gross m² per person by nation and 1930 size class, sim-society-m2pp-1930.md, amendment 54) | 0.5–2.0, every site evaluable; overflow share and the ratio to `built_extent_uncapped` reported |
| G3 direction (amendment 53) | angle between the sim's growth vector (centroid of urban parcels 1930 − centroid at the first snapshot with an urban core) and the reference vector (centroid of `built_extent_uncapped` − origin), both clipped to the largest origin-centred disc inside the box; median over seeds | reported, not gated (amendment 54: reference vector < 0.1 r_eq at 7 of 11 dev sites); < 60° and evaluability reported |
| G4 social gradient | as amendment 49 | ≥ 2 **and** above the null's 95th percentile (null: the same class counts placed uniformly at random over the same 1850 urban parcels, 20 keyed draws; amendment 60) |
| G5 noxious | as amendment 49, sites with ≥ 5 noxious parcels | ≥ 0.6 **and** above the null's 95th percentile (null: the same number of noxious parcels drawn uniformly from the same urban parcels, 20 keyed draws; amendment 60) |
| G6a market seat | share of seeds whose 1850 market is within 24 m of a hardened route cell that is a junction (degree ≥ 3) or on an entry-to-entry route, and inside the 1850 urban parcels | ≥ 0.8 |
| G6b nuclei | median distance (seeds) from manor and from church to the nearest urban parcel at the first snapshot with an urban core | each ≤ 150 m |
| G6c density falls off | median gross persons/ha (1850) of urban parcels within 200 m of the market ÷ that of urban parcels 400–800 m out | ≥ 1.5; < 5 parcels in either ring = not evaluable |

Every gate table's first line lists the switch state of the run (each [section].on / bind / env override) and its
summary row has a pass/evaluable count for every gated column (G6a–G6c included) (amendment 60).

- **Pass:** G1c, G2, G4, G5, G6a, G6b, G6c (each of evaluable; G6b as redefined in S10d1) on ≥ 8 of 11 development
  sites; G1a, G1b and G3 reported per site; pool reported beside them (a large drop is a finding). → stage 2
  wave expansion.
- **Fail** (v3, S9d) → outline (c) expanded by amendment 54. **A v4 fail → S10j (ablation, diagnostic
  only) → strategy review with Alexey**, starting from S10h's sourced/calibrated/proxy count. No fix
  cards beyond the stop rule. **A v5 fail → strategy review with Alexey** (amendment 60 route).

## Wave 3 (amendment 60): seat before market

### S11a — gate v5 (null, switch state, G6 summary)
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11b) · depends: — · Amendment 60
Goal: gate tables that cannot pass by construction and say which model they judged.
Read: this file (gate v5, Rules); src/gate.jl; out/S10i/merge.jl.
Do:
- G4 and G5 nulls in src/gate.jl as the gate v5 rows say (keyed draws from the site and seed, never draw order).
- G1a out of SITE_PASS; reported.
- First line of every gate/compare table: switch state; summary row counts every gated column incl. G6a–G6c.
- Rescore the local S10i2 dev A results (out/S10i2/resA) with v5 → `gate_S10i2A_v5.tsv`.
Files: src/gate.jl, out/S10i/merge.jl, out/S10j/merge.jl, FINDINGS.md `## S11a`.
Done-check: S10i2A rescored under v5; null values per site in the table.
Reports: v5 pass counts for S10i2A; G4/G5 sim vs null per site.
Hand back ≤ 10 lines. Commit `M2: spike society S11a`.

### S11a2 — G4/G5 nulls (continuation of S11a)
agent: spike-runner · model: sonnet · parallel-ok: yes · depends: S11a · Amendment 60
Goal: the v5 nulls, which S11a could not compute: the stored results lack per-parcel 1850 households by band and
`dwater` (FINDINGS `## S11a`). The S11 batch reruns the sim, so no separate rerun of S10i2.
Read: this file (gate v5); FINDINGS.md `## S11a`; src/gate.jl (`compact`, `g6cap`, `gate2_site`).
Do:
- `compact`/`g6cap` keep, for the 1850 snapshot, each urban parcel's households by band, `dwater` and centroid.
- G4 and G5 nulls in `gate2_site` as the gate v5 rows say (20 draws keyed by site and seed); null p95 per site in the table.
- Check on Ludlow + one Bohemian site, seed 1, S_ALLON=1, locally: null columns filled, gate table otherwise unchanged.
Files: src/gate.jl, FINDINGS.md `## S11a2`.
Done-check: local check passes; detlint-style rule: no unkeyed randomness.
Hand back ≤ 10 lines. Commit `M2: spike society S11a2`.

### S11b — fixed assets research
agent: researcher · model: sonnet · parallel-ok: yes · depends: — · Amendment 60
Goal: dated structures that predate or founded each town, with positions.
Read: this file (Rules: dated fixed assets); spikes/M2/realdata/sites/*.json (`name`, `box_center`) for the 11 dev and 4 pool sites.
Do:
- Per site: castle/burh/minster/abbey/bridge that predates or founded the town: kind, date (first record), position
  (lat/lon or OSM id), source. Only what the record supports; "none" is an answer.
- No market positions.
Files: docs/research/sim-fixed-assets.md.
Done-check: all 15 sites covered, each row sourced.
Hand back ≤ 10 lines.

### S11c — assets in the sites, seat ranked by full utility
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S11b · Amendment 60
Goal: C1 and C3 as switches.
Read: this file (Rules; Model: founding, amendment 60); docs/research/sim-fixed-assets.md; src/actors.jl (`found!`); spikes/M2/realdata/make_sites.py.
Do:
- `fixed_assets` in the site JSONs (make_sites.py from the research table; frame coordinates).
- `[assets] on`: a fixed seat takes the castle position; a dated bridge becomes a crossing from its date.
- `[founding] rank_full` (C3, P4).
- Check trio × 1 seed locally per switch: output hash differs from all-on; ops log shows the new seat.
Files: src/actors.jl, src/drivers.jl, params.toml, spikes/M2/realdata/make_sites.py (+ regenerated site JSONs).
Done-check: four switch checks pass; S_ALLON run with both switches off is byte-identical to before.
Reports: per check-trio site the seat position, seat–market distance, founder road length, all-on vs each switch.
Hand back ≤ 10 lines. Commit `M2: spike society S11c`.

### S11d — entry spurs follow their path
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11c) · depends: — · Amendment 60
Goal: no straight radial stubs (routes.jl `net_from_cells`).
Read: this file (C5); src/routes.jl (`net_from_cells`, `finish_net`, `proj_box`).
Do:
- An entry whose route ends inside the box is joined to the box edge along its own least-cost path (gdijkstra on the
  route grid), not a radial segment; no edge may run straight across fields it never crossed.
- Render Ludlow 1850 (render_s9e.jl) before/after, one small PNG each.
Files: src/routes.jl, FINDINGS.md `## S11d`.
Done-check: Ludlow render shows no straight radial line on the east; check trio runs; determinism (one site twice identical).
Hand back ≤ 10 lines. Commit `M2: spike society S11d`.

### S11d2 — entry spurs along the entry's bearing (continuation of S11d)
agent: spike-runner · model: sonnet · parallel-ok: yes · depends: S11d · Amendment 60
Goal: S11d removed the radial fan, but its spurs run axis-aligned or at 45° to the nearest box edge (uniform cost on
open land; FINDINGS `## S11d`). A road leaving town heads for its destination: the entry's `bearing_deg` (site JSON).
Read: this file (C5); FINDINGS.md `## S11d`; src/routes.jl (`net_from_cells`); src/traffic.jl (cost from slope and water).
Do:
- Target = the box-edge point hit by the ray from the entry along its `bearing_deg`; path = least cost on the traffic.jl
  slope/water cost (the same cost the traffic layer uses), then simplified like the other route chains. No axis stubs.
- Render Ludlow 1850 (S_ALLON=1, seed 1) with the same frame as S11d's after render (fixed box frame, not auto-frame).
- Check trio × seed 1 runs; one site twice byte-identical.
Files: src/routes.jl, FINDINGS.md `## S11d2`.
Done-check: no spur runs axis-aligned for > 100 m on open land; each spur leaves within 30° of its entry bearing; trio runs.
Hand back ≤ 10 lines. Commit `M2: spike society S11d2`.

### S11e — the S11 batch (CI prep)
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S11a2, S11c, S11d2 · Amendment 60
Goal: one CI batch answering: does the seat fix move the core, and does a correct market fix G6?
Read: this file (Wave 3, gate v5); out/S10j/README.md; src/drivers.jl.
Do:
- `S_OFF` accepts `charter`, `founder_road`; `S_PIN=1` (diagnostic: market at the site origin from founding on, never moved).
- Variants, all on S_ALLON=1, dev 11 × seeds 1–3: none; rank_full; assets; rank_full+assets; pin; charter off; founder_road off.
- shards.json + out/S11/README.md (S10j shape; merge writes v5 tables per variant and compare.tsv). One shard checked locally.
- No CI run (the orchestrator triggers; a ci-runner post-processes).
Files: src/drivers.jl, src/society.jl (pin hook only), out/S11/{shards.json,README.md,merge.jl}.
Done-check: local shard passes; pin variant's 1850 market = origin at one site.
Hand back ≤ 10 lines with the exact trigger command. Commit `M2: spike society S11e`.

### S11f — S11 tables (post-processing)
agent: ci-runner · model: haiku · parallel-ok: no · depends: S11e + the orchestrator's CI run · Amendment 60
Do: out/S11/README.md post-processing; commit only tables. Reports: compare.tsv as-is.

### S11g — the switch-state line comes from the run (fix, CP-S11 design session)
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11h) · depends: S11f · CP-S11 Q2
Goal: every gate table says which model it judged. Today `switch_state()` (src/gate.jl) reads the merging
process's PARAMS and ENV, so all seven S11 tables carry the default state with `env: none`.
Read: this file (gate v5 note "Every gate table's first line…"); src/gate.jl (`switch_state`, `gate2_table`); src/drivers.jl (lines 1–20); out/S11/{run.jl,shard.sh,merge.jl}.
Do:
- At run time, store the run's switch state (every `[sec].on/bind/instrument`, `founding.rank_full`, and the env keys
  S_ALLON, S_OFF, S_FLOOD, S_FOUND, S_PIN, S_ASSETS, S_RANKFULL) in each result.
- `gate2_table` prints the stored state. Runs in one table with different states → one line per distinct state, and a
  `MIXED` flag. Old results without a stored state: derive it from the variant name through the same mapping
  shard.sh uses, and mark the line `derived`.
- Rescore the local S11 results (out/S11/res, 21 files) with `out/S11/merge.jl`. Pass counts must stay the same.
Files: src/gate.jl, src/drivers.jl, out/S11/merge.jl, out/S11/gate_*.tsv, out/S11/compare.tsv, FINDINGS.md `## S11g`.
Done-check: each of the 7 tables has a distinct first line that matches its variant; pass counts equal S11f's; one
site run twice is byte-identical.
Reports: the 7 first lines; whether `money.bind` was on in every S11 variant.
Hand back ≤ 10 lines. Commit `M2: spike society S11g`.

### S11h — CP-S11 review page (CP-S11 design session)
agent: spike-runner · model: sonnet · parallel-ok: yes (with S11g) · depends: S11f · CP-S11 Q2
Goal: the one page Alexey opens at CP-S11.
Read: this file (CP-S11 below); out/S11/README.md; render_s9e.jl (as a pattern only).
Do:
- Run Ludlow and Salisbury, seed 1, 1850, locally, in two variants: `assets` (best non-pin by G1c) and `pin`, with the
  same env as their S11 shards. Each run under `timeout`; if one run takes over 8 min, stop and hand back the command.
- Render each to SVG. Use one fixed frame per site, shared by both variants. Mark the market, manor, church and the
  historic origin.
- One HTML page `out/S11h/index.html`: a 2 × 2 grid (rows: site; columns: assets, pin), and `out/S11/compare.tsv`
  as a table below. No verdicts or text beyond labels.
Files: out/S11h/ (render script, SVGs, index.html).
Done-check: the page opens offline and shows 4 renders and the table; the same frame per site in both columns.
Reports: per render, the market–origin distance, and the manor and church distances to the market.
Hand back ≤ 10 lines with the page path. Commit `M2: spike society S11h`.

### S11i — full pin and G6 on a grid (diagnostic, CP-S11 Alexey 2026-12-22)
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S11g · CP-S11 Q2
Goal: decide whether G6 fails because the gate is finer than the 5–12 ha parcels, or because the density and
nuclei mechanisms are wrong. It selects nothing and tunes nothing.
Read: this file (gate v5; S11e); docs/research/sim-fixed-assets.md; src/gate.jl (`g6cap`, `g6_site`); src/actors.jl (`choose_nuclei!`); out/S11/{README.md,shard.sh,merge.jl}.
Do:
- `S_PIN=full` (diagnostic): the market at the site origin from founding on, as `S_PIN=1`. The manor at the dated
  castle of sim-fixed-assets.md if one exists, else on the eligible parcel nearest the market. The church at the
  dated minster, abbey or church of the asset table if one exists, else on the eligible parcel nearest the market
  that is not the manor's. Log each choice and its source.
- A grid version of G6c beside the parcel one: spread each 1850 urban parcel's persons over a 50 m grid by area,
  then the same ring ratio (≤ 200 m ÷ 400–800 m) over grid cells. Column `G6c_grid`; not gated, reported.
- Rescore the stored S11 `pin` results (out/S11/res) with `G6c_grid` locally → `out/S11i/gate_pin_grid.tsv`.
- One variant for CI: `S_ALLON=1 S_PIN=full`, dev 11 × seeds 1–3. `out/S11i/{shards.json,README.md}` in the S11
  shape; merge writes `gate_pinfull.tsv` with `G6c_grid`. Check one shard locally.
- No CI run (the orchestrator triggers; a ci-runner post-processes).
Files: src/society.jl (pin hook), src/actors.jl (pin hook), src/gate.jl, out/S11i/, FINDINGS.md `## S11i`.
Done-check: local shard passes; at one site, the 1850 manor and church sit at the logged points; `S_PIN=1` output byte-identical to before.
Reports: per site the manor and church source (asset or nearest parcel); `G6c` and `G6c_grid` for the stored pin results.
Hand back ≤ 10 lines with the exact trigger command. Commit `M2: spike society S11i`.

### S11j — S11i tables (post-processing)
agent: ci-runner · model: haiku · parallel-ok: no · depends: S11i + the orchestrator's CI run
Do: out/S11i/README.md post-processing; commit only tables. Reports: gate_pinfull.tsv summary row, and G6c vs G6c_grid per site.

**Reading S11i (for the design session, not the agent):** `G6c_grid` ≥ 1.5 on ≥ 8 sites under full pin → G6 is a
resolution artefact and moves to stage 2 or a grid. Otherwise the density mechanism is wrong and the fix goes into the
planned-town wave (Alexey's CP-S11 option 2).

**CP-S11 — owner review (amendment 60).** Alexey sees the compare table (v5) and the Ludlow/Salisbury 1850 renders of
the best non-pin variant beside the pin variant, one page. Questions: does a mechanism variant beat all-on on
G1c/G6a/G6b/G6c; how close does it come to the pin ceiling. Then: planned-town spike cards (wave outline), or the
(d) question.

## Wave outline (not dispatched)
- **Planned-town spike (Alexey 2026-12-20, step 2 of amendment 60):** a lord lays out a street with burgage strips
  across it as one act (strip width/depth from sourced burgage constants, oriented to the street tangent),
  rendered as building footprints for Ludlow and Salisbury on one side-by-side page; judged by eye at a CP-A.
  Cards written at CP-S11 with the seat that S11 selects.
- **Note, not decided (Alexey 2026-12-20, (d) deferred):** orchestrator's recommendation — if the seat fix fails
  but the pin test passes, allow the market as an input to the fast generator (stage 4). No card, no plan.
- **Traffic and market review after 1850** (from outline (c), deferred by amendment 54): station as a
  goods entry, not a distance rule; goes with stage 2, when 1850–1930 streets are built.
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
- Renders draw church positions from the ops log (S10f note, amendment 58).
