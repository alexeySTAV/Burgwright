# Spike M2/plan-units: towns grown in dated phases of atomic plan units

Status: approved to run (Alexey, 2026-12-15, M2 amendment 29, option A2). This spike follows the
AGENTS.md spike rules. **No product code changes:** nothing under `packages/*/src` is edited. Spike
code lives in `spikes/M2/plan-units/` and imports product modules read-only. Code from
`spikes/M2/frontage-first/` (our own GPL code) may be copied in; say what was copied in the report.
The result decides CP-A-M2-1: accept (and M2 gets an amendment that replaces the organic core
layout), one fix card, or descope to land-first plus the F2 market (amendment 29, option A3).

Cards run one at a time, each by a fresh `spike-runner` in agent mode (no questions to the human;
return them numbered, each with a recommendation).
- Each card ends with a commit of its spike files (`M2 spike plan-units: <card>`, explicit paths)
  and a section appended to `spikes/M2/plan-units/REPORT.md`.
- Foreground runs only, each under `timeout`.
- Budget ≈ 80 calls per card.

## Why

Three approaches to the organic core have failed, each fix trading one artefact for the next:
- streets-first, rejected at cp7 ("too wardy");
- land-first: amendments 20–28, cp4c to cp7 not pinned;
- frontage-first: F3 gave a ladder of streets, F3b a deeper ladder plus fingers, F3c a planned
  lattice.

`docs/research/spike-retrospective.md` names the causes:
1. a greedy argmax over a single global score, with no idea of what a street is for;
2. side streets marched straight along the parent's normal at a fixed spacing (a geometric
   lattice);
3. no plan-unit history and no through-street hierarchy; streets laid before their plots and then
   cut by the lot budget (roads to nowhere).

The numeric gates used so far (r90, m/ha, gap, parallelism) all pass on a grid.

## The approach (from docs/research/organic-town-methods.md, "Deep read" §9; read §9 and §1–§6)

1. **Armature before any plot.** Routes, gates, fords and crossings come from the existing steps.
   The market unit comes from F2 (`spikes/M2/frontage-first/f2.ts`, which held up). Trace desire
   paths gate→market and gate→gate over the cost field. Halve each edge's cost once it is used
   (Bulbul 2023). The through streets are what the reused paths become.
2. **Dated phases.** 3–6 phases, each with its own parameter set (Courtat 2011): λ0 (about one
   burgage depth), organisation P_e, connections ω (≥ about 0.6, because lower values give
   fingers), series length 3/5/9, burgage width, back-corner jitter.
   - early: ribbons along routes into the market;
   - middle: infill and back lanes;
   - late: fringe uses (precinct, friary, tanyard, orchard) with a larger exclusion.
3. **Seeding a unit.** Seeded Monte Carlo over points; take the lowest potential.
   - The potential attracts to the mass of built frontage and the market, and costs water and
     slope.
   - Hard exclusion tube around street centrelines and plot backs, at a random 1–3 λ0 (this
     replaces fixed spacing).
4. **A unit is a connector plus series, accepted or refused whole.**
   - Connector (Barthelemy & Flammini 2008): visible ends and orthogonal projections, filtered by
     relative neighbourhood, shortest first plus binomial(ω) extras. The u_A + u_B bending rule
     makes streets curve and meet at right angles.
   - Series (Bereczki 2024): each chained from the previous series' end points, inheriting the
     local frame plus a bounded Gaussian, with back corners jittered.
   - Repair: snap, look-ahead and intersect-and-stop (Weber 2009, Parish & Müller 2001).
   - A refused unit takes its street with it. Street length ≤ k·λ0.
5. **Gaps.** Shared backs at distance 0; a narrow gap is typed as a lane or a backland strip by its
   width; a large leftover becomes a garden or a later seed.
6. **Stop** at a unit boundary when the phase budget is met, or when no admissible seed exists
   after N draws.
7. **Determinism.** Streams keyed by (phase, unit id, draw), never by draw order across phases. No
   `Math.random`, no iteration over unordered sources. Transcendental functions come from
   `packages/core/src/math/det.ts`.
8. **Provenance** (Alexey, roadmap OQ-6): every unit, connector and series carries a stable id, its
   phase and its parent id, so a later rule engine could adopt them.

Don't use these: a global axis, fixed spacing, marching along a normal, argmax over one score,
block-first lot splitting in the core, agents, traffic loops.

## Reuse (import read-only; do not edit)

From frontage-first:
- the F2 market unit;
- the f3b/f3c 32 m grid spatial index;
- the quay row;
- the lot funnel;
- `measure-osm.py`, which uses the OSM API /map bbox and never Overpass (Overpass banned us).

The product terrain, water, routing, crossings and land-value modules, plus the SVG renderer, are
used as frontage-first used them.

## Renders (every card)

- Render with `rsvg-convert -w 1600` into `spikes/M2/plan-units/out/<card>/`. Commit only PNGs of
  300 KB or less, at most 6 per card.
- Always include one reference render at the same scale for side-by-side viewing: Alnwick and
  Ludlow, from OSM, streets and buildings.
- The orchestrator looks at every card's renders before dispatching the next.
- A card whose numbers pass but whose picture is worse than the previous card's has failed.

## Cards

**G0 — Irregularity metrics from the references.**  model: sonnet
Goal: a gate set that real organic towns pass and the F3c lattice fails.
Do:
- Extend a copy of `measure-osm.py` (here, `spikes/M2/plan-units/metrics.py`) to compute these over
  the street graph within r200 and r300 of the centre:
  - share of street length within 10° of the dominant bearing;
  - longest parallel run (m): consecutive streets within 10°, with no cross street between them;
  - Boeing bearing entropy;
  - junction-angle spread, and the share of near-perpendicular T junctions;
  - cell form factor φ = 4A/(πD²), median and spread;
  - backland fraction (block area not reached by plots or buildings within 1.5 × the median plot
    depth);
  - street length with no frontage.
- Reference towns, fetched through the OSM API /map bbox: Alnwick, Salisbury, York (inside the
  walls). Ludlow is used **by eye only**, because its OSM data is incomplete (Alexey, 2026-12-15).
- Negative controls: F3c town s0–s4 (`spikes/M2/frontage-first/f3c.ts`) and the land-first
  gallery cp7 (`spikes/M2/gallery-cp7/`). Export each control's street graph in the same format.
- Report a table: metric × town and control. Gate set = the metrics whose reference range does not
  overlap the F3c range. The target range per gate is the reference min to max, widened by 10%.
Done-check: at least 3 metrics separate the refs from F3c. If fewer do, say so and stop: that is a
finding for the orchestrator. Commit metrics.py and REPORT.md G0. Make one render: Alnwick and
Ludlow street graphs at the same scale as town s0.

**G1 — Armature and plan units, street graph only.**  model: sonnet
Goal: a street network that reads as grown, judged before any plot exists.
Do:
- Desire-path armature over the existing routes, gates and crossings, plus the F2 market. The
  cost halves on reuse.
- 3–4 dated phases of units (seeding with an exclusion tube, Barthelemy connectors, atomic
  acceptance). Each unit reserves a provisional frontage band of rank depth on both sides, so the
  exclusion sees it. No plots are laid.
- Provenance on every street: id, phase, parent unit.
- Cases: town s0–s4. Report the G0 gate metrics per seed against the target ranges, plus the unit
  acceptance ratio, street count by phase, generation time and the number of streets ending with
  no unit.
Done-check:
- (G0 result, orchestrator 2026-12-15) the two angle gates within range on at least 4 of 5 seeds:
  junction-angle spread and near-perpendicular T share, with the ranges in
  `spikes/M2/plan-units/out/G0/gates.md`, measured by `metrics.py`;
- one-sided checks on every seed: dominant-bearing share ≤ 0.45 and Boeing entropy ≥ 2.6;
- the three network-completeness gates (closed cells, junctions/ha, enclosed-disc share) are
  reported but not required here, because the refs count lanes and footpaths that only G2 adds.
  They are required at G2;
- 0 streets that lead nowhere;
- town ≤ 2 s;
- renders: s0–s4 street graphs, plus the Alnwick/Ludlow reference at the same scale.

**Orchestrator and Alexey look at G1 before G2 is dispatched.**

**G1b — Fix G1: inside-out growth, plain streets, denser network.**  model: sonnet
This is the spike's one fix card before CP-A (Alexey, 2026-12-15). It builds on G1 (478db60);
keep the armature, the dated phases, provenance, atomic acceptance and 0 free ends.
Orchestrator view of G1, confirmed by Alexey:
- it grows outside-in: rings at the rim with rungs between them (s0, s3), a fan on s4, and an
  almost empty r200 core;
- streets wiggle in regular S-curves, as decoration;
- density is 155–239 m/ha against 332–420 in the refs, and acceptance is 7–16%;
- G1 replaced the Barthelemy connector with streamline tracing, so the method from the papers is
  still untested.
Do:
- Seeding potential: attract to the market and to the mass of existing frontage, decaying with
  distance. Choose the lowest-potential admissible seed near the built edge, not the free land at
  the rim. Each phase must start nearest the market and spread outward.
- Short units: a unit's street ≤ about 1.5 λ0, unless it is a ribbon along an armature street.
  Unit mix per phase: back lanes parallel to a frontage at burgage depth, oblique links, and short
  fine links in the last phase.
- Plain geometry: curvature only from terrain, from avoiding obstacles, and from Barthelemy's
  bending where a street meets another; no periodic or noise wiggle. Try the Barthelemy connector
  again (organic-town-methods.md, Deep read §5) beside the streamline tracer, and keep whichever
  looks better, saying why.
- Render the looser G1 setting (PP = 0.4) beside the default, for the eye comparison.
Done-check:
- one-sided checks on every seed (dominant share ≤ 0.45, entropy ≥ 2.6);
- junction-angle spread in range on at least 4 of 5 seeds;
- near-perpendicular T share reported only (Alexey: required at G2);
- street density r200 reported against the refs' 332–420;
- r200 street length ≥ r200–r300 street length on every seed (inside-out);
- 0 free ends; town ≤ 2 s;
- renders: s0–s4 (default) plus s0 and s4 with PP = 0.4, and the reference.
If the renders still read as rings, a comb or a lattice, say so plainly: the next step is
CP-A-M2-1 with the kill option, not another fix card.

**G1b-d — Discriminator: is clearance the cause?**  model: sonnet  (diagnostic, not a fix card;
Alexey, 2026-12-15)
Goal: test docs/research/plan-units-diagnosis.md's root-cause claim (the add-one-street,
refuse-on-conflict loop with a block-sized keep-out caps density). Read its "Blind diagnosis"
section only.
Do:
- Run g1b.ts unchanged except clearance: every street-to-street keep-out (λ0, the random tube
  multiplier, the frontage-band clearance) scaled to 0.4× its G1b value, by env var or a copy
  `g1bd.ts`. No other change to method or constants.
- Same cases as G1b (town s0–s4, default PP). Output to out/G1b-d/.
Done-check (report, no pass/fail beyond these):
- table G1b vs G1b-d per seed: acceptance %, refusal counts by reason, street m/ha r200 (refs
  332–420), cells r300, junctions/ha, junction-angle spread, dominant share, entropy, time;
- which refusal reasons shrank and which did not;
- renders: s0–s4 in one or two contact sheets, plus the Alnwick reference;
- one-paragraph verdict: does density/acceptance move toward the refs (diagnosis supported) or
  not (diagnosis refuted), and does the picture still read as comb/pockets.

**G1c-split — Discriminator: face division instead of units.**  model: sonnet  (Alexey,
2026-12-15; this is the component's 3rd card since G1. If it fails, the next step is a strategy
review, not another card.)
Goal: test whether hierarchical division of street-graph faces gives long through-streets and
long narrow blocks at graph level, where plan units gave foam. Read
`docs/research/through-streets-and-blocks.md`: "Why foam" and "Recommendation: G1c-split" only.
Do:
1. **Reference gates first** (Alexey: in this card). Add three metrics to `metrics.py` and measure
   them on Alnwick, Salisbury and York (the cached G0 OSM data), on F3c s0–s4 and on G1b-d s0–s4:
   - block OBB aspect: the median and p75 of the long/short sides of each block's minimum
     bounding box, r300;
   - through-street length: Courtat hypergraph streets (R_θ, θ = π/10), r200; the median length
     of the 10 longest, and the share of street length in streets ≥ 150 m;
   - the number of distinct streets crossing an r100 disc.
   Write the target ranges (ref min to max, widened by 10%) into `out/G0/gates.md` as a new section.
2. **Noseed by sub-reason**: rerun g1bd.ts with its refusal logging split by sub-reason (in
   particular `reach >= 2 streets within cap`, g1bd.ts ~509), town s0–s4. Report only, no fix.
3. **Division post-pass** (`g1cs.ts`, imports g1bd.ts read-only or as a copy): per seed, keep
   the G1b-d armature and the phase-1 streets, drop every other unit, then run the recommendation's
   steps 3–5. Divide the largest face (area / A_target or inscribed disc / R_stop) by the best of k
   chords: stem continuations within 20° or perpendicular chords at 90 ± 20°, with endpoints
   ≥ 18 m from junctions. Score long chords, continuation and lognormal pitch, allow at most one gentle
   bend, end in a T. Cut along the long axis first (depth 60–90 m), then cross-cut at 60–150 m
   pitch. Reject a chord only for terrain, a junction angle < 25° or a face under the minimum area.
   Stop when the largest empty disc in r200 is ≤ R_stop and the median block area is in the ref band,
   or at a deadline. Use a deterministic stream keyed by (phase, face id). There are no seeds.
   Skip step 2 (phase footprints) and step 7 (heterogeneity) unless trivial; say which you did.
Done-check (report; the look is the verdict):
- a table per seed for G1b-d vs G1c-split: all G0 gates and the three new gates against the
  target ranges, street m/ha r200 (refs 332–420), cells r300, junctions/ha, time;
- the noseed sub-reason table: is the reach-cap hypothesis confirmed or refuted?;
- renders: s0–s4 contact sheet(s), plus Alnwick at the same scale;
- a one-paragraph verdict: does it read as long streets and long narrow blocks (Alnwick-like),
  or as an estate, lattice or foam? Say so plainly.
Output to `out/G1c-split/`; commit the spike files and the REPORT.md section G1c-split.

## Re-cut: G-AP, armature and plots first (amendment 31, Alexey 2026-12-15)

G1–G1c-split are closed: they gave a comb, then foam, then a distorted grid (amendment 30). G-AP
starts from **`spikes/M2/frontage-first/f3c.ts`** (copy it in; don't rewrite its plot machinery),
not from g1*.ts. Ideas sources:
- `docs/research/option2-red-team.md` §3–§4;
- amendment 30, option 2 (in `docs/design/M2-water-organic-village-amendment-30.md`, the option 2
  bullet only).

The town is judged as a whole, with plots, against Alnwick, Salisbury and Ludlow at the same scale.

Gates after plots, r200, measured by `metrics.py` on the same OSM types as the refs:
- **Like-for-like density:** every way (streets, lanes, ginnels, paths), 332–420 m/ha.
- **Streets only:** roads plus pedestrian streets, 190–220 m/ha (red-team §2), widened by 10%.
- **The G-AP0 lattice metric.**
- **The G0 one-sided checks:** dominant share ≤ 0.45, entropy ≥ 2.6. Junction-angle spread is
  reported.

The kill test is pre-registered in amendment 31. Reaching CP-A-M2-1 allows at most one fix card
after G-AP2.

**G-AP0 — A lattice metric that the refs pass and F3c and G1c-split fail.**  model: sonnet
Goal: a number for the look Alexey keeps rejecting ("grid", "distorted grid"), so that gates can no
longer pass a lattice.
Do:
- Implement 2–4 candidates in `metrics.py` (or `lattice.py` beside it):
  - block-area coefficient of variation;
  - through-street sinuosity (Courtat streets from `extra_metrics`, path length / chord);
  - share of blocks that are near-rectangles (4 corners within 90 ± 15° and opposite sides within
    15°);
  - share of street length in parallel pairs closer than 120 m (within 10°) with no frontage-
    following curve between them.
- Measure on Alnwick, Salisbury and York (cached OSM), on F3c s0–s4 and on G1c-split s0–s4 (the
  graph exports in `out/`). Optionally add land-first cp7 and G1b-d as further controls.
- Write the result into `out/G0/gates.md` as a "Lattice" section: one row per metric, the ref range,
  the F3c range and the G1c-split range.
Done-check: at least one metric whose ref range (widened by 10%) excludes both F3c on ≥ 4 of 5
seeds and G1c-split on ≥ 4 of 5 seeds. Pick it as THE lattice gate and say why. If none separates,
say so plainly and stop; that is a finding for the orchestrator. No render needed. Commit the
script and the REPORT.md section G-AP0.

**G-AP1 — Curved multi-route armature plus F3c plots, no marching side streets.**  model: sonnet
Goal: show whether a strong, curved armature with plots carries the Alnwick look, before any
growth logic. **The orchestrator and Alexey look here, before G-AP2.**
Do:
- `gap1.ts` = copy of f3c.ts. **Armature:**
  - the site routes, plus invented local roads (Alexey: allowed), up to 4–5 routes converging on
    the F2 market. Candidate destinations: fields, church, castle, mill, ford or bridge, typed
    `local-road`;
  - lay them by cost-grid Dijkstra with the cost halved on reuse (copy from g1.ts), so routes merge
    and fork before the market;
  - where routes meet, a wedge or street market (F2 market reused).
- **Fossil structure:** one precinct or castle arc (a curved boundary of a church close or a bailey,
  radius 60–120 m, placed off the market) that routes and plots must skirt. Routes follow the
  river bank and contours where the cost grid already penalises slope and water. Use the case's
  castle or precinct site if f3c has one; otherwise invent one and say so.
- **Plots:** F3c series on every armature frontage, back lanes on the plot tails (typed lanes, no
  frontage). Side-street marching OFF (`SIDE_SP` path disabled). Gap filling ON. No new growth
  rules. If the lot target is not met, report the shortfall; don't fill it.
- Cases: town s0–s4 and river-town s0.
Done-check (report; the look is the verdict):
- per case:
  - the gates above;
  - lots placed against the lot target;
  - r90/R0;
  - backland fraction;
  - route count (site and invented);
  - time (≤ 4 s);
- renders: the whole town with plots, s0–s4 and river-town s0, plus Alnwick and Ludlow at the same
  scale, in one or two contact sheets;
- a plain verdict: does it read as Alnwick, as F3c or a grid, or as a ribbon town?

**G-AP2 — Need-driven lanes and growth.**  model: sonnet  — SUPERSEDED by spikes/M2/wfc-fabric (amendment 32; G-AP1 failed 4df2566).
(Written in full after the G-AP1 look. Outline:
- ginnels and cross-lanes only where a plot or backland patch is beyond an access distance (Conzen
  cut-through);
- when the frontage runs out before the lot target, ribbon along the next route out, or one
  secondary street between two armature streets, in dated phases;
- lot target ±5%, funnel, river-town;
- the full gate set and the kill test.)

**G2 — Plot series on accepted units.**  model: sonnet  — SUPERSEDED by G-AP (amendment 31).
Goal: burgage plots on the G1 network; the town reads as York, Ludlow, Alnwick or Salisbury.
Do:
- Bereczki-chained series on every accepted unit's frontage: burgage 6–10 m wide, 30–60 m deep by
  rank, back corners jittered. Back lanes typed by gap width. The quay row on water frontage, and
  the lot funnel to the lot target, both from f3c.ts.
- A unit whose series fall below the minimum length is refused whole, together with its street.
  Remove it and report it.
- Cases: town s0–s4 and river-town s0.
Done-check:
- lots within ±5% of target;
- funnel ≤ 0.7 m²/inh;
- all five G0 gates within range on at least 4 of 5 seeds, and on river-town (this includes the
  near-perpendicular T share, which is required here: Alexey, 2026-12-15); the G1 one-sided checks
  hold on every seed;
- backland fraction (G0's distance-from-street definition) reported against the refs;
- 0 streets without frontage (our rule; the refs' 3–16% is footpaths);
- parallelism ≥ 95%;
- town ≤ 4 s and river-town ≤ 4 s;
- renders: s0–s4 and river-town s0 as whole towns, plus the reference.

**CP-A-M2-1 — moved to `spikes/M2/wfc-fabric/SPIKE.md` (amendment 32); the text below is historical.** Alexey compares G2 with Alnwick, Ludlow, Salisbury and
York at the same scale, using the G0 metrics. The outcome is one of:
- accept: amendment 31 expands the build wave (row builder and secondary markets come back from
  the frontage-first outline);
- one fix card (G3);
- **kill:** descope to land-first plus the F2 market (amendment 29 option A3). This applies if the
  look test fails, or if the gates miss on 2 or more of the 5 seeds after G3.

## Not in this spike

Buildings (row builder), secondary markets beyond F2, city scale, walls from unit extent, editor
operations, a rules engine (OQ-6), tests in `packages/`, CI.
