# Spike: society simulation, stage 1: who lives where, per era (M2, amendment 48)

Status: OPEN (amendment 48, approved 2026-12-16). Component: organic core layout, plus the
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
  location. Distance from the sim's market to the origin is a reported measure only. Caveat: the
  entries sit on a ring centred on the origin, so a central result is partly built in; report the
  sim market's offset relative to the ring centroid of the entries as well.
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
  The market is placed by the sim (route confluence, lord's choice at foundation).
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

**CP-A-sim1 — automatic gate (amendment 49).** Computed by `src/gate.jl`, never by eye.

| Gate | Measure | Pass on a site |
|---|---|---|
| G1 location | sim market (at foundation and at 1850) to the frame origin | ≤ 150 m |
| G2 size | sim urban area 1930 / `built_extent_1930.area_m2` | 0.5–2.0 (box-capped sites reported, not failed) |
| G3 direction | share of century steps (centroid shift > 50 m) turning < 90° | ≥ 0.6 |
| G4 social gradient | top band share within 150 m of the market, 1850, / town-wide share | ≥ 2 |
| G5 noxious | share of noxious parcels within 50 m of water (sites with water), 1850 | ≥ 0.6 |

- **Pass:** every gate on ≥ 8 of 11 development sites; then the 4 pool site JSONs run once with frozen
  params and are reported beside them (a large drop is a finding). → stage 2 wave expansion.
- **Fail:** S3's verdict decides: constants → one retune card S4 within research ranges;
  architecture → strategy review (blind reviewers first) with Alexey.
- Alexey's eye moves to stage 2 (CP-A-sim2).

## Wave outline (not dispatched)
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
