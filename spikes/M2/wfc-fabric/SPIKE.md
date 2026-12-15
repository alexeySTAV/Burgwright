# Spike M2/wfc-fabric: the town fabric as an edge CSP on a relaxed quad mesh

Amendment 32 (Alexey, 2026-12-15). Status: CLOSED by amendment 34 (W2c failed, stop rule; W2b superseded). Next: spikes/M2/oracle/SPIKE.md.

## Why

Every layout spike since cp7 (frontage-first F1–F3c, plan-units G1–G1c-split, G-AP1) was greedy
geometric growth: lay a route, march streets, fill gaps, refuse or patch on conflict. Each one
read as a ladder, a comb, foam or a grid of parallel strips (G-AP1: blk_cv 0.28–0.71 against refs
0.99–1.46, streets-only density 97–131 against 171–242 m/ha). This spike decides the street and
lane graph jointly, by constraint propagation, on an irregular mesh (the Stålberg / Merrell
approach). Ideas source: `docs/research/wfc-fabric.md` §2–§6 (read those sections only).

## Scope

- **Inside WFC:** only the local street and lane graph between the routes. Each mesh edge is one
  of `none`, `lane`, `street`. Edges fixed beforehand: `route`, `waterfront`, `market-edge`.
- **Fixed inputs (not solved):** water and terrain from the product layers; the armature (site
  routes plus invented `local-road`s) and the F2 market, built as `gap1.ts` builds them. Drop the
  G-AP1 fossil arc.
- **After WFC:** blocks are the faces of the route + street + lane graph. Plots come from the f3c
  series machinery, oriented by each cell's frontage edge.
- **Not here:** buildings, wealth, land use, city scale, walls, editor operations, tests in
  `packages/`, CI.

## Decisions (Alexey, 2026-12-15)

1. Edge CSP with **hand-written legality rules**, solved with a WFC loop. No learned-pattern
   WFC. The OSM refs supply only target distributions and weights.
2. The mesh code lives in the spike (about 150 lines), with no new dependency.
3. W2b runs an **ablation arm**: the same mesh, rules and weights, with a random edge subset in
   place of propagation-driven choice.
4. W1 stopped the spike if the mesh's own junction-angle spread was below 22°. **Dropped by
   amendment 33** for the W2c mesh: angle spread is judged on the solved graph only (kill-test
   item 2).
5. **Salisbury and York are held out.** They are measured and reported, never tuned on.
- Junction-angle spread, r90/R0, blk_cv and density use the existing definitions in
  `spikes/M2/plan-units/metrics.py`, `lattice.py` and `gates.py`. No new definitions.
- A junction-relax post step is decided after the W2b contact sheet, not before.
6. (after W1a) The W1a armature is the spike's fixed input. **blk_cv band stays [0.99, 1.46]**
   although Ludlow measures 1.61 (pre-registered; revisit only at CP-A-M2-1).
7. (A33, after the W2a veto) One pre-registration exception: one new rule type (line
   continuation for streets and lanes, no lane off a lane), one new gate (street shape,
   kill-test item 7), and the mesh becomes field-aligned quads (W2c). No further rule or gate
   changes.

## Open notes for the post-spike amendment (not in this spike)

- **Route network shape (W1a, Alexey 2026-12-15).** Town s1 and s2 have only two collinear site
  routes, so the town is one straight road (refs: 3–4 approach roads). The invented connectors
  are long even arcs 110–270 m out that read like bypasses, not old lanes. Fix in the armature
  / approach layer after CP-A-M2-1, whatever the spike's outcome.

## Reuse (import read-only; do not edit)

- `spikes/M2/plan-units/gap1.ts`: the armature (routes, invented local roads, Dijkstra with reuse
  discount) and the F2 market. f3c plot series, quay row and lot funnel are reached through it.
- `spikes/M2/plan-units/metrics.py`, `lattice.py`, `gates.py`: the gates. `render_gap1.py`: the
  contact-sheet layout with the OSM reference beside it.
- OSM extracts: `scratch/osm-ref/{Alnwick,Ludlow,Salisbury,York}.osm`. Never call Overpass.
- Product terrain, water, land-value field and `packages/core/src/math/det.ts`, as gap1.ts uses
  them.

## Determinism

Iterate by stable ids. Sort by (x, y, id). Use PRNG sub-streams keyed by region id and attempt
number. Take transcendental functions from `det.ts`. No `Math.random`. Two runs must be
byte-identical, and so must a run with the input order shuffled.

## Renders (every card)

- Render with `rsvg-convert -w 1600` into `spikes/M2/wfc-fabric/out/<card>/`. Commit only PNGs of
  300 KB or less, at most 6 per card.
- Put Alnwick and Ludlow beside the runs at the same scale (H = 400 m, as in G-AP1).
- The orchestrator looks at every card's renders before dispatching the next. A card whose
  numbers pass but whose picture is worse than G-AP1 has failed.

## Kill test (pre-registered, amendment 32)

Runs on town s0–s4 and river-town s0. Density and angle metrics are measured at r200, blk_cv at
r300.

One tuning round is allowed: bisection on the density scalar, plus at most 3 weight edits. Every
edit is logged in REPORT.md. No new rule types after seeing results. Exception: amendment 33
(see Decision 7).

**Pass (all required):**
1. Streets-only density in [171, 242] m/ha on ≥ 4 of 5 town seeds, none below 150 or above 270.
2. Junction-angle spread ≥ 27° on ≥ 4 of 5 seeds. **Hard kill: median < 20°.**
3. blk_cv in [0.99, 1.46] on ≥ 4 of 5 seeds. **Hard kill: median < 0.80.**
4. r90/R0 ≤ 1.45 on river-town s0.
5. Validity:
   - one connected street network on every run;
   - every block within D hops of a street;
   - unresolved cells ≤ 2%;
   - 0 contradictions that leave an invalid state;
   - 0 one-cell blocks.
6. Fabric at r300 in < 5 s including bisection. Two runs byte-identical.
7. Street shape (bands pinned by W2c0 in REPORT.md, never changed after): through-street length
   median and p90, street sinuosity over 100 m windows, sharpest 50 m turn, and near-right T
   share, each within its band on ≥ 4 of 5 town seeds. A measure W2c0 could not validate (its
   band does not hold all four refs, or does not reject W2a) is reported and not gated.
8. Alexey's look at the contact sheet next to F3c and Alnwick. It must read as none of "F3c,
   grid, estate, foam". One veto kills it.

**Decision rules:**
- All pass → CP-A-M2-1 accepts and the build wave is written.
- 1, 3, 5, 6 and 7 pass but 2 or 8 fails → not a pass. Any further fix card (W3 junction-relax
  included) would be fix card 4 on this component, so it needs a strategy review first
  (amendment 33).
- Any hard kill → stop and report.
- If the ablation arm meets the same gates as WFC, the report says so: the mesh and rules carry
  the result, not the solver.

There is **no pre-agreed fallback**: Alexey rejected the land-first + F2 descope (2026-12-15). A
kill goes back to Alexey as a strategy question.

## Cards

**W1 — Route-fitted relaxed quad mesh, and reference statistics.**  model: sonnet
Goal: a mesh good enough to carry the solver, and ref numbers measured with our own metric code.
Read: this file; `docs/research/wfc-fabric.md` §2.1, §2.3, §3, §5 (risks 1, 6, 8).
Do:
- `mesh.ts`:
  - hex triangle lattice at about 2s over the land of the site; snap lattice vertices near
    routes and the shoreline onto them;
  - seeded random pairing of triangles into quads, leftover triangles split 3 ways;
  - one subdivision, then rotate-and-average relaxation with route and shore chain vertices
    pinned (re-projected onto the polylines each iteration);
  - cell size s from the land-value field, 14 m (core) to 36 m (edge), default 24 m. Route
    chains are found by shortest path with a distance-to-polyline cost, sharing a vertex where
    routes cross;
  - drop water cells; label the cut boundary `waterfront` and the market polygon's edges
    `market-edge`;
  - export mesh JSON.
- Mesh gate script, run on town s0–s4 and river-town s0:
  - build time;
  - share of quad cells with all angles in [35°, 145°];
  - inverted cells;
  - route-chain deviation from the polyline (limit s/4);
  - **junction-angle spread of the mesh edges alone**, measured with the metrics.py definition.
- Reference statistics, an extension of metrics.py with no new metric definitions. Run on
  Alnwick and Ludlow (tuning) and Salisbury and York (held out). Report:
  - streets-only density, and density with paths;
  - junction-angle spread;
  - blk_cv at r300;
  - vertex degree histogram and T/Y/X shares;
  - edge length between junctions;
  - dead-end share;
  - lane share;
  - building-to-street distance (to calibrate D and the backland weight).
- Render: the mesh over the routes and water, for town s0, s4 and river-town s0, plus one
  contact sheet.
Done-check:
- mesh under 1 s per case;
- ≥ 98% of cells within the angle band, and 0 inverted cells;
- route chains within s/4;
- the ref metrics reproduce 171–242 m/ha, 299–462 m/ha, 30–32° and blk_cv 0.99–1.46 within 5%
  on Alnwick and Ludlow (if not, the gates compare unlike things: stop and report);
- **mesh angle spread ≥ 22°** on at least 4 of 5 town seeds. If not, try the risk-1 mitigations
  once (under-relaxation, triangle cells at forks); if it is still below 22°, **stop the spike**
  and report.
Commit the scripts, PNGs and REPORT.md section W1.

**W1a — Armature fix: routes shaped like real approach roads.**  model: sonnet
Added 2026-12-15 after W1 (Alexey): the armature W1 inherited from `gap1.ts` has snaking,
staircase and near-looping routes; W1 traced its inverted cells to chains pinched on those
curves. This card fixes the input before any mesh fix card (W1b) is considered.
Read: this file; REPORT.md section W1; `armature.ts` (the code you change); `refstats.py` and
`mesh_gate.py` (to reuse).
Do:
- Reference route shape, measured on the cached OSM in `scratch/osm-ref/` (Alnwick, Ludlow,
  Salisbury, York). Take the main roads (the "streets" class of `refstats.py`) that enter a
  300 m circle round the centre and reach its edge; follow each as one polyline from centre to
  edge. Report per town and pooled:
  - sinuosity = path length ÷ chord, over the whole r300 run and over each 100 m window;
  - sharpest turn over any 50 m stretch (heading change, degrees);
  - doubling-back count: stretches where the heading turns > 120° within 100 m;
  - number of distinct approach roads and the smallest angle between neighbouring ones at the
    centre.
  Targets are the pooled reference max for each measure (median for road count). Write them
  into REPORT.md before touching the armature; they are not changed afterwards.
- Rebuild the armature in `armature.ts` (copy-and-change is fine; this is spike code) so that
  routes and the invented local roads both meet those targets:
  - fewer, long, gently bending roads that follow the terrain; no hairpins, staircase steps or
    near-loops (no two points of one route closer than 40 m while > 150 m apart along it);
  - invented local roads only where they connect two things (route to route, route to the
    market, route to the quay), and under the same shape rules;
  - keep the site inputs: entries, bridge points, the market, the water. If a site entry forces
    a bend outside the targets, keep it and report it by name.
- Routes-only render, over the terrain/water and the market: town s0–s4 and river-town s0, one
  contact sheet, old armature next to new one at the same scale. This render is judged by
  Alexey by eye before the mesh results count.
- Re-run the W1 mesh (`mesh.ts`, unchanged) and `mesh_gate.py` on the new armature; render the
  same three panels and contact sheet as W1 (inverted cells red, and out-of-band cells in a
  second colour).
Done-check:
- route-shape table for all 6 cases against the reference targets: every route and local road
  within them, exceptions named;
- mesh gate table, W1 vs W1a, side by side (band share, inverted, deviation, spread, build time);
- no mesh fixes in this card: if the mesh still has inverted cells, report them and where they
  sit; that is W1b's question, decided after Alexey sees this card's renders.
Commit the scripts, PNGs, `out/W1a/` JSON and REPORT.md section W1a.

**W1b — Mesh fix: clean cells at pinned lines, and the size field.**  model: sonnet
Added 2026-12-15 after W1a (Alexey): with route shape fixed, the mesh still has 17–69 inverted
cells and 89.9–96.2% in band. They sit where the mesh is pinned: market corners and funnel
mouths, route forks and trunk splits, along route chains (also straight ones), and the river
bank (worst). Fix card 1 of 3 on the mesh.
Read: this file; REPORT.md sections W1 and W1a; `docs/research/wfc-fabric.md` §2.1, §5 risk 1;
`mesh.ts` / `mesh_w1a.ts` (the code you change).
Do:
- Input is the W1a armature, unchanged. Work in `mesh.ts` (fold `mesh_w1a.ts` back in; one mesh
  file, output folder as an argument).
- Fix the pinned lines, in this order, re-running the gate after each and recording what each
  step bought:
  1. **Chains:** build route, market-edge and shore chains so that consecutive chain vertices
     are about s apart along the line (resample, not snap-the-nearest), with one shared vertex
     at every fork, crossing and market corner. A chain vertex never sits within s/3 of
     another chain it is not joined to.
  2. **Corners and forks:** where two pinned lines meet at an angle under ~60° (forks, market
     funnel mouths), allow a triangle cell (or a short split edge) at the apex instead of
     forcing a quad. Triangles are counted and reported; they are legal cells for W2a.
  3. **Shore:** cut cells by the water before relaxation, not after, and pin the cut line as a
     chain like a route; drop slivers under s²/4 by merging them into a neighbour.
  4. **Untangle:** after relaxation, any cell still inverted or outside [35°, 145°] gets a
     local fix (vertex re-placement by the mean of its neighbours with pinned vertices fixed,
     then edge flip / merge with a neighbour if still bad), up to 3 passes.
- **Anchor check:** route chain deviation from the polyline ≤ s/4 everywhere; report the worst
  per case.
- **Size field:** the cell side must reach the doc's range, 14 m in the core to 36 m at the
  edge (W1 got 13/21/23). Use the land-value proxy W1 used (distance to the market), with a
  stronger warp; report realised core / median / edge side.
- Same renders as W1a (inverted red, out-of-band amber, triangles in a third colour), three
  panels plus contact sheet, `out/W1b/`.
Done-check:
- mesh under 1 s per case;
- ≥ 98% of cells within the angle band and 0 inverted cells, on all 6 cases;
- route chains within s/4;
- realised cell side within 14–36 m, core ≤ 16 m, edge ≥ 30 m;
- mesh angle spread ≥ 22° on ≥ 4 of 5 town seeds (kill line, unchanged);
- table W1 → W1a → W1b per case, and per fix step above.
If a line still fails after the four steps, stop, commit what works and report the measured
values; do not loosen a threshold.
Commit the scripts, PNGs, `out/W1b/` JSON and REPORT.md section W1b.

**W2a — Edge CSP solver.**  model: sonnet
Goal: a connected, valid street and lane graph on the W1 mesh. No geometry polish and no plots.
Read: this file; `docs/research/wfc-fabric.md` §2.2, §2.5, §4, §5 (risks 3–5).
Do:
- `solve.ts`:
  - variables are the free mesh edges, with domain {none, lane, street}. Table constraints are
    per vertex and per cell. Fixed edges are pre-collapsed and propagated first;
  - collapse in growth order: a street or lane only on an edge touching a vertex already on a
    street or route, in BFS order from the routes; weighted choice. Weights come from the W1
    reference statistics and the land-value field;
  - hard rules:
    - no street vertex of degree 1 (lanes may end);
    - no cell with 4 street edges;
    - blocks of at least 2 cells;
    - minimum straight run of 3 edges;
    - every cell within D hops (D = 2) of a street or lane unless it is `yard`/`open`.
    Within the depth rule, lanes inside a block are allowed only when the block is deeper than D;
  - on contradiction, in order:
    1. un-collapse a 4 × 4 window and re-collapse it;
    2. restart the region (route-bounded area or 6 × 6 cells);
    3. restart from the snapshot taken after the fixed inputs propagated;
    4. leave the cell `none` and count it.
    No backtracking;
  - density by bisection on one scalar toward the streets-only target.
- A post-validator checks connectivity, the depth rule, one-cell blocks and dead ends, and counts
  each.
- Export the edge graph in the format `metrics.py` already reads (as `f3c-export.ts` does).
- Cases: town s0–s4 and river-town s0. Render the graph only (no plots) over the mesh.
- (Alexey, 2026-12-15, after W1b) **Mesh input is the W1b mesh** (`mesh.ts`, W1a armature),
  accepted as is. Its inverted cells (4: town s0 ×1, s1 ×1, s3 ×2, at fork/market apexes) are
  pre-collapsed: every free edge of those cells is fixed `none` before propagation (route and
  market edges stay as they are). The fork chain deviation (up to 0.29 s) is accepted.
- (Alexey, 2026-12-15) **Ring check**, because the W1b mesh is built in concentric rings round
  the market: concentric share = share of street + lane length (routes excluded) in the
  50–250 m annulus round the market centroid whose direction is within 30° of tangential.
  Measure it with the same script on the solved graphs and on the OSM refs (Alnwick, Ludlow;
  Salisbury, York held out). Report per case; flag any case above the refs' max. Report only,
  not a kill.
Done-check:
- kill-test items 5 and 6 on every case;
- items 1–3 reported per seed;
- ring-check table, cases vs refs;
- any hard kill reported plainly.
Commit the scripts, PNGs and REPORT.md section W2a. If a hard kill fires, stop there: W2b is not
dispatched.

**W2c0 — Street-shape gate: measure and pin the bands.**  model: sonnet
Goal: kill-test item 7 as numbers, pinned before any new mesh or solver code exists.
Read: this file (Decisions, Kill test); REPORT.md sections W1a and W2a; `shape.py`,
`w2a_gates.py` (to extend).
Do:
- `shape_gate.py`, reading the graph JSON that `metrics.py` reads and the OSM refs in
  `scratch/osm-ref/` (streets class as in `refstats.py`, routes included as streets), at r300
  round the centre:
  - through-streets: at every junction, continue along the edge whose heading is closest to
    straight ahead, if it is within 30°; each maximal chain is one through-street. Report the
    median and p90 length (on the refs also at 20° and 40°, as a sensitivity check);
  - street sinuosity over every 100 m window (p90 and max) and the sharpest turn within 50 m
    (p90), with the `shape.py` definitions;
  - near-right T share: degree-3 junctions where one edge meets the straight continuation of
    the other two at 70–110°, divided by all degree-3 junctions.
- Measure it on Alnwick, Ludlow, Salisbury and York; on W2a (`out/W2a/`, 6 cases); and on
  G-AP1/F3c graphs (`spikes/M2/plan-units/out/G-AP1/graph-*.json`) as the lattice control.
- Bands: for each measure, the smallest two-sided band that holds all four refs, widened by
  10% of the ref range on each side. A measure is **valid** only if its band rejects W2a on ≥ 4
  of 5 town seeds. Report whether each band also rejects G-AP1 (report only).
- Write the table and the pinned bands into REPORT.md section W2c0.
Done-check:
- table of refs, W2a and G-AP1 per measure;
- the pinned bands, and which measures are valid;
- at least 2 valid measures, including through-street length. If fewer, stop and report: the
  gate cannot tell W2a from a town.
Commit `shape_gate.py` and REPORT.md section W2c0.

**W2c — Field-aligned mesh and line continuation.**  model: sonnet
Goal: streets and lanes as long, gently curving lines on a mesh that has edge lines. This is fix
card 3 on the component. If it fails, the next step is a strategy review, not another card.
Read: this file (Decisions, Kill test); REPORT.md sections W1b, W2a and W2c0; `mesh.ts`,
`solve.ts` (the code you change).
Do:
- `mesh.ts`, new mode `--field` (keep the W1b mode):
  - a cross field: its directions are fixed along pinned lines (routes, market edges, shore)
    and interpolated smoothly elsewhere (e.g. by Laplacian smoothing of the 4-fold angle on
    a background grid);
  - trace two families of streamlines at spacing s from the W1b size field (14 m core to
    36 m edge), seeded from the pinned lines outwards, stopping at s/2 from a neighbour
    streamline;
  - the arrangement of the pinned lines and the streamlines is the mesh. Merge faces under
    s²/4 into a neighbour; triangles or pentagons at field singularities are legal cells.
    Export with the same JSON as W1b.
- Mesh gate (no spread line): build time, cells in band, inverted cells, pinned-line
  deviation, valence histogram, and edge-line length (chains of edges through 4-valent
  vertices going straight on). Report W1b next to it.
- `solve.ts`, one new rule type, line continuation:
  - at a degree-2 street or lane vertex the line continues on the edge closest to straight on
    (within 30°), never a sharper one;
  - a line may turn only at a junction;
  - a lane may not branch off a lane (every lane leaves a street or route);
  - weights favour continuing an existing line over starting a new one.
  All other W2a rules, weights and the bisection stay as they are.
- Solve town s0–s4 and river-town s0 on the field mesh; run kill-test items 1–3, 5–7 with
  `w2a_gates.py` and `shape_gate.py`.
- Contact sheet like W2a's (six cases plus Alnwick and Ludlow, same scale) in `out/W2c/`.
Done-check:
- mesh table, W1b vs W2c;
- kill-test items 1–3, 5–7 per case (item 4 waits for plots);
- any hard kill reported plainly;
- a plain verdict: does it read as Alnwick, as F3c or a grid, as an estate or as foam?
Commit the scripts, PNGs and REPORT.md section W2c. Hard kill, item 7 failing, or a verdict of
"grid" or "foam": stop. W2b is not dispatched until Alexey has seen the sheet.

**W2b — Geometry, plots, gallery and ablation.**  model: sonnet
Goal: the whole town with plots, judged against the refs and the kill test. On the W2c mesh and
solver. Dispatched only if W2c passes items 1, 2, 3, 5, 6 and 7 with no hard kill, and Alexey's
look at the W2c sheet is not a veto.
Read: this file; `docs/research/wfc-fabric.md` §2.4, §6.
Do:
- `geom.ts`:
  - chain street and lane edges through degree-2 vertices into polylines;
  - smooth with a corner-preserving filter capped at 0.2 s displacement, keeping junction
    vertices;
  - widths by class;
  - blocks as the faces of the route + street + lane graph;
  - hand each block, with its frontage orientations, to the f3c series machinery for plots
    (quay row on the waterfront, lot funnel to the lot target). Lanes inside blocks are ginnels.
- Ablation arm: the same mesh, rules, weights and density scalar, but a random edge subset
  repaired by the same post-validator, with no propagation-driven choice.
- Run the full gate table for WFC, the ablation arm and G-AP1/F3c as controls:
  - kill-test items 1–6;
  - lots against the lot target;
  - backland fraction;
  - time.
  Report the held-out Salisbury and York numbers in the same table.
- Contact sheets at the same scale:
  - Alnwick, Ludlow, s0–s3;
  - Alnwick, s4, river-town s0 (with the river drawn), and ablation s0.
Done-check:
- the table;
- the sheets;
- a plain verdict: does it read as Alnwick, as F3c or a grid, as an estate or as foam?
- whether the ablation matches WFC.
Commit the scripts, PNGs and REPORT.md section W2b.

**CP-A-M2-1 — Approach review (Alexey).** Alexey compares the W2b contact sheets with Alnwick,
Ludlow, Salisbury and York at the same scale, using the kill-test table. The outcome is one of:
- accept: an amendment writes the build wave (WFC fabric into `packages/layers`);
- a strategy review (any further fix card is the 4th on this component);
- kill: a strategy question back to Alexey (there is no pre-agreed fallback).
