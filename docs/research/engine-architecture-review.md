# Engine architecture review: how far is Burgwright from an entities-plus-rules engine?

Question: a senior engineer says the engine could be more abstract (entities plus rule sets, not bespoke pipelines). What is the engine today, and how far is it from that? In-repo only, no web. Read ~14 files; line counts via a per-file `^` count over `packages/*/src`.

## 1. Current architecture (text diagram)

```
GenerateInput{preset,seed,params,era}            generate/generate.ts (153 L)
   |  Preset = ordered PresetLayer[] {id,kind,strategy,params,era,culture}   generate/types.ts:48-62
   v
for each layer (bottom->top):  runLayer()                                   generate/run.ts:38
   ctx = { layer, below: frozen readonlyView(model), frame,
           rng(...path) = streamFor(seed, layer.seedKey, ...path),           run.ts:28-31
           ids: IdAllocator (scope = layer.id + generation), log, signal }
   strategy.generate(ctx) -> LayerOutput{entities, terrain?, demolish[]}     types.ts:13-20, 42-46
   |  one opaque function per layer; nothing between ctx and output is shared
   v
run.ts:76-160  contract gate: id provenance, layer/origin, validateEntity,
               ref-closure (refs.ts), demolish rules, quantize, then commit
   v
Settlement (model/types.ts:179-209): 13 entity kinds as Record<Id,Entity>,
   EntityBase {id,layer,origin,protected,demolishedBy,tags} (types.ts:54-62),
   kinds fixed in ENTITY_KINDS (types.ts:234); edits[] log for ops.
```

- Layers wired in `layers/src/index.ts:35-44`: `registerLayers` registers 4 strategies (`base.water`, `village.forms`, `organic.streets`, `planned.extension`), ~15 presets, and invariants. Core `registry.ts:15-21` holds 5 Maps: strategies, presets, operations, invariants, migrations. Plugins are just more `register*` calls (`cli/src/plugins.ts`, 17 L).
- Strategies are monoliths. `planned/strategy.ts` is 1588 L, with `attempt()` alone running from line 245 to ~1500. `organic-streets.ts:79` calls `shared/town.ts`, `shared/landfirst/*` (plots 2262 L, split 890 L) and `finishTown`: a hard-coded sequence of ~"Step 7 … Step 32a" with numbered amendments in comments.
- Operations (`core/src/ops`, ~1.4k L): `OperationDef{check, plan(draft, params, ctx), targets, dependents}` (`ops/types.ts:24-37`). A copy-on-write `Draft` (create/update/delete/demolish) gives validate, preview diff, atomic apply and undo. `layer.regenerate` (`ops/regenerate.ts`) reuses `runLayer`. Determinism: streams keyed by `[seed, layerKey, path…]` and ops by `[seed,"op",type,revision]` (`ops/types.ts:51`), never by draw order.
- Where rules live today:
  - Named numeric constants: `layers/src/tuning.ts` (431 L), `planned/tuning.ts` (323 L), and `core/derive/rules.ts:56-86` (footprint, wealth, backhouse thresholds; the file is 617 L, mostly fit functions).
  - Tables: `culture/profile.ts:6-24` (`CultureProfile`: worship ranks, civic list with `minPopulation`, `minYear`, `site`, `requires`; noxious trades), `culture/western-european.ts` (39 L).
  - The one real rule registry: `shared/landvalue/registry.ts:11-56`, an `AttractorSpec{type, c/a terms, falloff, minYear, onlyIfGoods}` table plus `registerAttractor`. It is evaluated by a generic field (`landvalue/field.ts:113`).
  - Scoring and thresholds embedded in code: lot/plot fitting (`landfirst/plots.ts`, `lots.ts`, `shared/lots.ts` 913 L), siting, growth, walls.
  - Invariants: a registry of rule-like checks (`core/invariants/builtin.ts` 400 L; layers `shared/invariants.ts`, `planned/invariants.ts`, `invariants/holes.ts`). These are already an entity-predicate rule set, but they only verify. They don't generate.

## 2. Declarative versus imperative (lines in `packages/*/src`, 146 files, 32 998 L)

| Area | Lines | Nature |
|---|---|---|
| core: model, validate, ids, canonical, io | ~900 | data model (declarative) |
| core: ops | ~1 390 | framework |
| core: generate | ~570 | framework (strategy runner and contract gate) |
| core: derive (buildings, households, rules) | 1 408 | imperative, with a constants block |
| core: invariants | ~560 | rule-like predicates |
| core: geom, rng, math, other | ~1 700 | utilities |
| core total | ~6 800 | |
| layers `planned/` | 7 319 | imperative pipeline |
| layers `shared/` (excl. landfirst, landvalue) | ~6 460 | imperative (town 890, lots 913, graph 522, assemble 615) |
| layers `shared/landfirst/` | 6 113 | imperative, the most recent direction |
| layers `geom2/` | 1 889 | geometry library |
| layers `strategies/`, `water/` | ~2 110 | imperative |
| layers data: `tuning` x2, `culture`, `presets`, landvalue registry and constants | ~1 100 | declarative |
| cli | 585 | |

Estimate: about 3-4% of all lines, and about 4% of layers, are declarative data (constants, tables, presets). About 80% of generation logic (~24k L in `layers`) is imperative per-strategy pipeline. The data-driven parts are parameters to the pipelines. They don't select or order the stages. Presets choose a strategy by id and pass JSON params, which is a pipeline of layers, not of rules. Cross-layer interaction is via `below` plus `demolish`, and `tags` are the only free-form entity attribute (`attractor=` in landvalue is one use).

## 3. Seams for an incremental entity-and-rules engine

Stays as is: the M1 data model and `ENTITY_KINDS` (the entities), the op registry and `Draft`, `streamFor` rng with layer-keyed streams, id allocator, `runLayer` contract gate, invariants, the strategy and preset registries (a rule engine would register as one more strategy).

Candidates, in rising cost:
1. Generalise the landvalue pattern (cheapest, already proven). `AttractorSpec` is a rule table over entities selected by tag and type, evaluated by a generic system. Extend the same shape to siting (civic `site:` and noxious in `culture/profile.ts`), wealth to use mapping (A23), and lot-use choice. The result is a small `Rule{when(entity query), weight/falloff, minYear, requires}` type and one evaluator in `layers/src/shared/rules/`. No contract change.
2. Systems as stage lists. Split `town.ts`/`organic-streets` `generate` into named stages (`Stage{id, reads, writes, run(ctx, scratch)}`) run by a tiny scheduler inside a strategy. This is internal, with no M1 change, and gives order, per-stage rng keys (`ctx.rng("stage", id)`) and a place to declare dependencies.
3. Rules as data in culture and era: move `tuning.ts` constants into era/culture-keyed rule sets (`era:{from,to}` already exists on `Layer`, `types.ts:49`, along with `culture`).
4. Full ECS, where every layer is a rule set over the entity store with an iterate-to-fixpoint loop. This conflicts with the strict `LayerOutput` and one-shot `generate(ctx)` contract, and with deterministic ordering.

Minimal first step: do (1) plus a prototype of (2) for one existing stage, for example noxious-trade or civic siting in `shared/civic.ts` (214 L), as a spike under `spikes/M2/`. Keep byte-identical golden output as the acceptance test. No M1 amendment is needed.

## 4. Costs and risks

- Contract churn: (1)-(3) stay inside `layers` and touch no approved M1 contract (`LayerStrategy`, `LayerOutput`, `runLayer` gate). (4) would need an M1 amendment: new output type, scheduler in `generate/`, a changed `below` semantics, and re-keyed streams. Section 0 of downstream docs would need updating.
- Golden and sweep fallout: any reordering of rng draws or float operations changes output. Streams are keyed by path, so keying stages by stable ids keeps most layouts stable, but re-pinning goldens and 20-seed CI sweeps (`sweep.yml`) are needed per migrated stage. Properties are tested via `gen()` in `test/sweep.ts`, and "which kind of entity was exercised" assertions must be redone for each moved stage.
- Detlint and determinism: no inline `Math.*`, no unordered iteration. A generic rule evaluator over `Record` entities must iterate sorted ids (the `Draft.all` convention gives this).
- Performance: the generator is already the bottleneck (perf deferred in A25). Generic query evaluation (tag and type lookups, per-entity predicates) over ~10^4-10^5 entities at 20 km scale can be slower than hand-fused loops. The landvalue field already shows the cost, so any rule evaluator needs spatial indexes (`geom2/polyindex.ts`, `segindex.ts`).
- Rewrite risk: `landfirst` (6.1k L) and `planned` (7.3k L) are geometric algorithms with heavy repair and retry loops (`MAX_ATTEMPTS`, `repair.ts` 619 L). Those are not natural rules, so expect rules to cover choice, siting and scoring, and not geometry. The project has a 3-fix-card stop rule and an Opus budget limit, so a wholesale rewrite is the wrong shape.

## Open uncertainties
- The line split among `shared/*` files is by file name, not read. The "imperative" labels for `shared/` and `landfirst/` come from names and sizes plus the skimmed `organic-streets` and `planned` entry points. Constant counts in `derive/rules.ts` were seen only via exports.
- I did not measure runtime, test counts or golden files.

## Sources (in-repo, read 2026-12-15)
AGENTS.md; `packages/core/src/{registry,generate/types,generate/run,model/types,ops/types}.ts`; `packages/layers/src/{index,presets,culture/profile,tuning}.ts`; `planned/strategy.ts` and `strategies/organic-streets.ts` (grep only); `shared/landvalue/registry.ts`; `core/derive/rules.ts` (grep only). Line counts from per-file `^` counts.
