# M3a progress

Doc: `docs/design/M3a-planned-extension.md` (approved 2026-11-24). Entry format: `docs/design/PROGRESS-TEMPLATE.md`.

## Step 1 — Add CityRequest validation and stubs — done — 274590a
- done-check: node --test packages/layers/test/city-plan.test.ts → 9 pass; npm run detlint clean
- deviations: none. planCity exported from packages/layers index (+ CityRequest type).
- stubs added: STUBS.md rows "Capital density" and "Rail, industry, canals".
- notes for next step: planCity validates, then runs planSettlement on the core request (population min(P, 80000), city-only keys stripped) to inherit its refusals, then returns {ok:false} "not-implemented: growth model (Step 2)" (no param). planned/tuning.ts holds §6/§7.2/§8.2 constants I could name (some §6 numbers are still inline in the doc); add more there as steps need them. planned:"none" refusal is P > 80000 (all of P is core).
- open questions: none.
