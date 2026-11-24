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
