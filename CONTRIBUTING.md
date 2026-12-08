# Contributing to Burgwright

Burgwright is GPL-3.0-or-later. Read `AGENTS.md` first: its engineering rules bind everyone, human or
agent. Design docs live in `docs/design/`; the M1 core is specified by
[`docs/design/M1-headless-core.md`](docs/design/M1-headless-core.md).

## Setup and checks

```sh
npm ci              # dev deps only: typescript, esbuild, @types/node
npm run check       # typecheck + tests + bwtool detlint + bwtool provenance
(cd tools && go vet ./... && go test ./...)
```

Node ≥ 22.18 runs the TypeScript sources directly (built-in type stripping); there is no build step.
Write **erasable-only** TypeScript (no enums, namespaces, parameter properties) and import files with
their `.ts` extension. If a Node without type stripping must run the tests, use `npm run test:compiled`.
Do not use Node APIs newer than 22.18; `@types/node` is pinned to 22.x so the type checker helps.

**Two runtimes.** Node 22 is the reference: `npm run check`, determinism checks, hash baselines
and checkpoint sweeps run on Node. Long dev runs (20-seed sweeps between checkpoints, `scripts/hash.ts`,
gallery scripts) may run on Bun 1.4.4, about 30% faster here with byte-identical hashes:
`bun test --timeout 3000000 ./test/<file>.test.ts` (Bun's 5 s default per-test timeout is too short
for sweeps) or `bun scripts/hash.ts <preset> <seed>`. Bun is a dev convenience, not a dependency:
code must not use Bun-only APIs, and a Bun/Node disagreement is a bug to report.

## Every source file: license and provenance header

Every `.ts` and `.go` file under `packages/` and `tools/` (tests included) starts with:

```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
```

If the file implements an idea from an upstream project or a paper, say so instead:

```ts
// Provenance: idea — TownGeneratorOS@7fbc87a Source/com/watabou/towngenerator/building/Model.hx
// Provenance: idea — ref:chen2008
```

The upstream name must be in `tools/upstream.json` and in `PROVENANCE.md`; the commit must be a
prefix of the pinned one; `ref:` keys come from PROVENANCE.md's References table; and the module needs
a row in PROVENANCE.md's module table. `bwtool provenance` enforces all of it.

**Algorithms only, never code.** `bwtool upstream fetch` clones the upstreams into `.upstream/`
(git-ignored) for reading. Never paste or translate upstream code line by line. `voluminor/maphub` is
excluded entirely.

## Determinism rules

Same preset + seed + params + core version → byte-identical JSON, in any process.

- Every random number comes from `streamFor(seed, ...path)` (strategies: `ctx.rng(...)`, ops:
  `ctx.rng(...)`). Key sub-streams by layer and stable ids, never by draw order.
- `bwtool detlint` forbids `Math.random`, `Date.now`, `new Date`, `Date()`, `performance.now`,
  `crypto.getRandomValues`/`randomUUID` in `packages/*/src` (every package except `packages/cli/src`),
  and transcendental `Math.*` (`sin`, `cos`, `atan2`, `pow`, `hypot`, …) there too, except in
  `packages/core/src/math/det.ts`. Import them from `math/det.ts` (core) or `@burgwright/core/math`
  (plugins). `Math.sqrt/floor/round/abs/min/max` are exact and allowed.
- Never iterate an object, `Map` or `Set` in an order that depends on history. Sort keys first.
  (`ctx.below` already enumerates keys sorted; `draft.all(kind)` is sorted by id.)
- Coordinates are metres on a 0.1 m grid. The core quantizes strategy output and draft writes.
- Changing the PRNG, the seed hash or the canonical serialization changes every settlement: it needs a
  design-doc amendment, a `DECISIONS.md` entry and new golden vectors (`packages/core/test/rng.test.ts`).

## How to add a layer strategy

1. Write `packages/core/src/strategies/<name>.ts` exporting a `LayerStrategy`:
   `{ id: "family.name", version: 1, kind: "village", params: ParamSpec, generate(ctx) }`.
2. In `generate`, read lower layers from `ctx.below` (read-only), draw from `ctx.rng("phase")`, get every
   id from `ctx.ids.next(kind)`, set `layer: ctx.layer.id, origin: "generated"`, and return
   `{ entities: { lots: [...], ... }, demolish: [{ kind, id, reason }], terrain? }`. Only the bottom
   layer may set terrain; protected entities can never be demolished.
3. Check `ctx.signal?.aborted` between phases.
4. Register it with `registerStrategy(s, reg?)` and use it from a preset (`registerPreset(p, reg?)`);
   outside core, do this from a plugin package (below).
5. If the strategy cannot satisfy its parameters, return `{ refuse: { message } }` instead of throwing.
6. Tests: property tests over several seeds that assert zero invariant violations **and** that the
   entity kinds you meant to produce were produced.

The runtime rejects output that breaks the contract (foreign ids, dangling references, invalid fields,
protected demolition) with a `StrategyError`.

**Layer strategies in `@burgwright/layers`** (M2) follow the same steps, with these locations. Example: a
village strategy that adds a well-head landmark at the centre of the village.

```ts
// packages/layers/src/strategies/village-well.ts  (SPDX + Provenance header, as every source file)
import type { LayerStrategy } from "@burgwright/core";
import { checkAbort } from "../robust.ts";

export const villageWell: LayerStrategy = {
  id: "village.well",                                  // family.name
  version: 1,
  kind: "village",
  params: { population: { type: "number", integer: true, min: 1, max: 5000 } },
  generate(ctx) {
    checkAbort(ctx.signal);                            // between phases; throws Aborted
    const rng = ctx.rng("well");                       // derived sub-stream, never draw-order dependent
    const at: [number, number] = [rng.float(-20, 20), rng.float(-20, 20)];
    return {
      entities: {
        landmarks: [{ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "well", at, lot: null }],
      },
      demolish: [],
    };
  },
};
```

Then:

1. Register it in `registerLayers` (`packages/layers/src/index.ts`): `registerStrategy(villageWell, reg);`.
2. Use it from a preset in `packages/layers/src/presets.ts` (`layers: [{ id, kind, strategy: "village.well", params }]`),
   or from a request through the planner.
3. Add `packages/layers/test/village-well.test.ts`: several seeds, zero invariant violations, and an assertion
   that a `landmarks` entity of type `well` was produced. Use `reg` from `registerLayers`, never `defaultRegistries`.
4. Run `npm run gallery -w @burgwright/layers -- --presets <your-preset>` to look at the output.

Rules that apply to layer strategies in particular: the water base (`base.water`) is the only layer that may
set `terrain`; village and town layers read the layers below through `ctx.below` and never change them; tuning
constants live in `packages/layers/src/tuning.ts` with a comment that states the invariant each one keeps.

## How to write a plugin package

Era layers and other extensions live in their own packages (M2: `@burgwright/layers`), never inside
`packages/core`. A plugin package:

1. Lives in `packages/<name>/` with `src/` and `test/`, `"type": "module"`, and depends on
   `@burgwright/core`. Every file carries the SPDX and Provenance headers.
2. Imports **only** the public API: `@burgwright/core` (types, `streamFor`, registries, `generate`, …),
   `@burgwright/core/geom` (geometry kernel: types, quantize, measures, predicates, `SpatialGrid`, clip)
   and `@burgwright/core/math` (`sin`, `cos`, `atan2`, `pow`, `hypot`, …). No deep imports into
   `@burgwright/core/src/...`.
3. Exports one register function, `(reg: Registries) => void`, that adds its strategies, presets,
   operations, invariants and migrations to the registries it is given, passing `reg` explicitly:
   `registerStrategy(myStrategy, reg)`, `registerPreset(myPreset, reg)`, and so on.
4. Is wired into the CLI by appending that function to `PLUGINS` in `packages/cli/src/plugins.ts`; the
   CLI applies every entry to `defaultRegistries` at startup. Tests use
   `createRegistries()` (empty) plus their own register calls instead of touching the defaults.
5. Follows the determinism rules: `bwtool detlint` covers `packages/*/src` (all packages except
   `packages/cli/src`), so `Math.random`, clocks and direct transcendental `Math.*` calls are refused
   there too; take trig from `@burgwright/core/math`.
6. Reports expected failures from a strategy as `{ refuse: { message } }` (the caller gets a
   `strategy-failed` refusal); throwing means a bug and surfaces as `StrategyError`.

## How to add an operation

1. Write an `OperationDef` (see `src/ops/builtin-ops.ts` for examples): `type` (`noun.verb`),
   `version`, `summary`, declarative `params`, `targets` (which id params name entities), `dependents`
   (kinds whose invariants it may affect), optional `check(model, params)` for semantic refusals, and
   `plan(draft, params, ctx)` that changes **only** the draft (`create/update/delete/demolish/restore/
   setLayer`) and returns refusals if it cannot proceed. Use `edit: "record"` for user edits that must
   be replayed after regeneration, `"none"` for structural ops.
2. Report side effects the change set cannot explain with `draft.flag(...)`.
3. Register it with `registerOperation`. Bump `version` whenever params or semantics change; edit
   records store it and replay refuses a mismatch.
4. Test it through `openSession(...).propose/apply/undo`; undo must restore byte-identical JSON.

## How to add an invariant

Write an `Invariant` `{ id: "INV-NN", summary, kinds, check(model, scope) }` and register it with
`registerInvariant`. `scope` is `"all"` or `{ ids, bbox }`; in scoped mode inspect the changed ids,
entities of your kinds in the bbox (`indexFor(model).query`) and referrers of changed ids — see
`subjects()` in `src/invariants/builtin.ts`. Keep messages free of coordinates (ids only), so a
violation keeps its identity while geometry moves. Add a hand-made violating fixture and extend the
full-vs-scoped property test.

## How to add a migration

Bump `SCHEMA_VERSION`, update the types and the validator, and register a step
`registerMigration(N, json => …)` that returns the version-N+1 document (set `schemaVersion`). Add a
fixture of the old version and a test that it migrates and round-trips. Schema changes are design-doc
amendments first.

## Inspecting a generated map

`node scripts/inspect.ts <preset> <seed> [--at x,y|market] [--r metres] [--out file.png] [--json]` (from `packages/layers`) renders a cropped debug map with overlays (largest empty disks, junctions of degree 5+ or under 60 degrees, dead-end chains, unserved streets, tracks into nothing) and prints a diagnostics table. The model is cached next to the PNG (`--model file.burg.json` reads one), so repeat calls are fast. Use it instead of writing a throwaway debug script. Needs `rsvg-convert` for the PNG.

## Dev scripts

`packages/layers/scripts/` holds reusable tools only: `gallery`, `debug-svg`, `inspect`, `hash`,
`dethash`, `timings`, `cover`, `cachetown` (town layer cached on disk; `BW_DUMP=<file>` dumps
`{violations, model}`), `planned-probe`, `measure-holes` (INV-T1/T2), `measure-planned` (burst share,
INV-P8). A probe for one step card goes in `scripts/_<card>*.ts`, which git ignores; never commit it.

If polygon-clipping freezes again (a call that never returns), `scripts/pc-budget.ts` in git
history (`git show 7ab2bfa:packages/layers/scripts/pc-budget.ts`, M2 Step 21) prints, per seed, the
largest step count of every budgeted clipper loop via the vendored build's count hook. Restore it
as `_pc-budget.ts` to use it.

## Testing conventions

Plain `node:test` + `node:assert/strict`; files are `packages/<pkg>/test/*.test.ts`, run by
`npm test` (type stripping, no build). Everything else is standard — only these are non-obvious:

- **Isolated registries:** `createRegistries()` is empty. For the built-ins (base.empty,
  test.hamlet, M1 ops and invariants) call the internal `registerBuiltins(reg)` from
  `packages/core/src/builtin.ts`; plugin tests call their own `register…(reg)` too. Pass
  `{ registries: reg }` to `generate`/`openSession`. Don't mutate `defaultRegistries` in tests.
- **Seed sweeps:** seeds are strings `s0…sN`. Every sweep asserts the entity kinds it exercised
  (counts > 0 of the kinds under test), never only "no violations".
- **Randomness in tests:** test-data generators use `lcg(seed)` from `packages/core/test/testrng.ts`,
  never `Math.random` and never the core PRNG they might be testing.
- **Fixtures:** small hand-built models in `packages/core/test/fixtures/` (`minimal.ts`); synthetic
  large ones are built in the test (`scale.ts`), never committed as JSON.
- **CLI tests:** spawn the CLI through `CLI_ENTRY` from `packages/cli/test/helpers.ts`, which honours
  `BURGWRIGHT_CLI_ENTRY` (set by `npm run test:compiled` to the bundled CLI).
- **Env switches:** `BURGWRIGHT_SCALE_STRICT=1` turns logged performance targets into assertions;
  `BURGWRIGHT_TEST_DELAY_MS` (CLI only) delays before the atomic rename, for shutdown tests.
- **Headers:** test files carry the same SPDX + Provenance header as sources.

## Commits

Small, imperative subject prefixed with the milestone (`M2: add organic ward strategy`). Log every
choice a design doc left open in `DECISIONS.md`; every named unknown in `STUBS.md`.
