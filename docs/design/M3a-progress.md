# M3a progress

Doc: `docs/design/M3a-planned-extension.md` (approved 2026-11-24). Entry format: `docs/design/PROGRESS-TEMPLATE.md`.

## Step 1 — Add CityRequest validation and stubs — done — 274590a
- done-check: node --test packages/layers/test/city-plan.test.ts → 9 pass; npm run detlint clean
- deviations: none. planCity exported from packages/layers index (+ CityRequest type).
- stubs added: STUBS.md rows "Capital density" and "Rail, industry, canals".
- notes for next step: planCity validates, then runs planSettlement on the core request (population min(P, 80000), city-only keys stripped) to inherit its refusals, then returns {ok:false} "not-implemented: growth model (Step 2)" (no param). planned/tuning.ts holds §6/§7.2/§8.2 constants I could name (some §6 numbers are still inline in the doc); add more there as steps need them. planned:"none" refusal is P > 80000 (all of P is core).
- open questions: none.

## Step 2 — Split population across era layers — done — 6181d29
- done-check: node --test packages/layers/test/city-plan.test.ts → 16 pass (no planned layer, ring, baroque, folded industry share, force/none, 200-seed roll); typecheck, detlint, provenance clean; cli plugins/cli/wiring tests pass.
- deviations / DECISIONS.md: one entry (wards ignored with planned layer; baroque beats explicit style and zeroes percees; planned frame area uses 375/ha until planned/size.ts; force before 1650 → no planned layer).
- stubs added: planned.extension.generate refuses "not implemented (Step 4)"; preset planned-city (placeholder params, registered by registerLayers, not in M2_PRESETS).
- notes for next step: city.ts exports splitPopulation, coreShare, baroqueProbability. Without a planned layer the output is planSettlement's input with town.population = core and era {base,town} = {1100,year}. With planned: eras base 1100..year, town 1100..start, planned start..year; percees default in tuning (PERCEES_MIN_YEAR, PERCEES_CITY_POPULATION). Baroque roll uses stream [seed,"planner","baroque"]; style roll [seed,"planner","style"] (one next(), order capital radial/mixed/grid, else grid/mixed/radial). Full npm test not run (too slow for budget).
- open questions: none.

## Step 5 — Trace tensor-field streamlines — done — d08b8b0
- done-check: node --test packages/layers/test/streamlines.test.ts → 5 pass (grid spacing ±20% both families; radial rings+spokes both non-empty, ≥1 closed ring; obstacle/boundary stops exercised, no crossings; deterministic). typecheck + provenance clean; detlint clean for my files (1 finding in planned/area.ts, the parallel agent's file).
- deviations / DECISIONS.md: one entry (offset-seed flooding, Poisson radius 75, minLength 20, minRadius 15 stop, loop closing).
- stubs added: none.
- notes for next step: field.ts: `TensorField(bases)`, `gridBasis`, `radialBasis`, `globalGrid(angle, 0.2)`, `gridBasesAlong(polyline, closed, 150)`; FIELD_DECAY_M=350 there. Caller rolls the global angle from [seed,"planned","field","global"] and passes `rng` = [seed,"planned","field","seeds"]. streamlines.ts: `traceStreamlines({field, region, obstacles, barriers, prioritySeeds, centre, rng}, Partial<StreamlineParams>)` → {major, minor}: Streamline {id, family, points, closed, ends:[EndKind,EndKind]}. Ends "boundary"/"obstacle" lie exactly on the edge; "joined" ends sit exactly on a vertex of another streamline (planarize finds the touch). Avenue class (reaches ring at both ends) is Step 6's to decide from ends/geometry. Points are not quantized. Perf: 36 km² mixed field ≈ 3 s, 747 km of lines.
- open questions: none.

## Step 8 — Derive perimeter and villa buildings — done — d96c88b
- done-check: node --test packages/core/test/derive-planned.test.ts → 4 pass (narrow, wide+wing, corner L, villa, untagged unchanged); culture.test.ts hash test over all 12 M2 presets (incl. town, ward-town, village) → unchanged; detlint + tsc clean.
- deviations: none. Corner detection is geometric: buildings.ts (only for form-tagged lots) finds a non-frontage street edge running along one of the lot's edges and passes it as DeriveInput.sideFrontage; no corner tag needed.
- stubs added: none.
- notes for next step: DeriveInput gained `form?` and `sideFrontage?`; deriveBuildings reads tag `form`. Perimeter storeys = lot.storeys else 4; villa = lot.storeys else 2–3. Villa house shrinks up to 4x0.85 on awkward lots so can dip below 120 m² on skewed lots. Corner side range is 10–14 m wide, 50–80% of remaining depth.
- open questions: none.

## Step 3 — Compute the planned size model and extension area — done — f0a0860
- done-check: node --test packages/layers/test/planned-area.test.ts → 3 pass over 5 seeds (~225 s: lower-layer generation dominates); E within ±15% of A_t (calibrates to ±3%), no water/landmark lot/O overlap, slope ≤ 10% sampled, both river banks used in ≥1 seed per preset; typecheck + detlint clean.
- deviations: none logged. Earlier OOM was the even-odd raster fill cancelling overlapping ring/O polygons (E then cut to a fraction, search never converged) plus a 2 GB per-lot grow(); both fixed.
- stubs added: none.
- notes for next step: size.ts `plannedSize(P, {meanStoreys, villaShare})` → {households, householdsPerLot, lots, lotsEquivalent, villas, targetAreaM2, densityPerHa}. area.ts: `oldBuiltArea(m)`, `provisionalRing(old)` → RingLine {lines, enclosed}, `growExtension(m, {targetAreaM2, ring, avenues?, old?, signal?})` → {extension, old, areaM2, attempts, holes}; E is cut with the ring's enclosed land, O, water+3 m, landmark lots+5 m. "O" counts every lot whose district use is not suburb/shanty/farmstead. Step 4 replaces provisionalRing; keep ring.enclosed = land inside the ring. Pass `old` to avoid recomputing (about 2–6 s on big towns).
- open questions:
  1. §8.2 invariants conflict: 4 storeys × 2 dwellings × 17/15 = 9 households/lot (in the 8–14 band) but gives ~600 people/ha gross at 55% net share, above the 250–500 band. I used PLANNED_MEAN_STOREYS=4 (test allows density ≤ 1000). Recommend Alexey picks at CP-M3a: lower the net-share assumption or the density band. Blocks nothing until Step 7's ±10% lot band and §13 density check.
