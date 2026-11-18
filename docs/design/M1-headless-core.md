# Burgwright M1 — Headless Core — Design Document

**Produced by:** spec-to-design-doc-v3 (human + precursor path)
**Date:** 2026-11-13
**Status:** Approved by Alexey 2026-11-14
**Intended consumer:** AI agent (the M1 milestone agent)
**Precursor:** `docs/roadmap.md`, Steps 1–4 and the M1 share of Step 17; checkpoint CP1
**Amendments:** [1](M1-headless-core-amendment-1.md) (2026-11-14, approved, patches folded in below), [2](M1-headless-core-amendment-2.md) (2026-11-14, approved, folded in), [3](M1-headless-core-amendment-3.md) (2026-11-14, approved, folded in), [4](M1-headless-core-amendment-4.md) (2026-11-18, approved, folded in)

Read `AGENTS.md` first. Its engineering rules are binding here and are not repeated in full.

---

## Section 1 — Project Identity

Burgwright is a GPL-3.0-or-later settlement generator and editor (hamlets up to ~20 km industrial
port capitals, medieval core to ~1930) built as a **stack of era layers**: each layer has its own
layout strategy, is constrained by the layers below it, and can be regenerated on its own. M1 builds
the **headless core** every later milestone stands on: the provenance audit that keeps the project
legally clean, the versioned settlement data model, seeded determinism, the layer-strategy runtime,
the invariant suite, and the operation registry through which every edit — by a human in the future
web app or by Claude — is validated, previewed, applied, undone and replayed. M1 also ships a small
Node CLI that drives the core, and the monorepo/CI skeleton. Its users are the later milestones'
agents (M2–M5), the CLI user, and eventually library consumers on npm. M1 generates only trivial
settlements; real generators arrive in M2/M3.

---

## Section 2 — Behavioral Specification

1. Given a preset id, a seed string and optional parameters, the core produces a settlement model.
   The same preset, seed, parameters and core version produce byte-identical serialized output, in
   the same process, in separate processes, and on any machine running a supported Node version.
2. A settlement is an ordered list of layers (bottom → top). Every stored entity belongs to exactly
   one layer. A layer's content is produced by that layer's strategy from the frozen layers below
   it, its own parameters and its own random streams.
3. The stored model goes down to **lots**. Building footprints are derived on demand from a lot and
   the seed and are identical on every derivation; only buildings that were edited, and landmarks,
   are stored.
4. A layer may demolish entities of lower layers, except entities marked `protected`. Demolition
   hides an entity; it does not delete it, so regenerating the upper layer can bring it back.
5. Every change to an existing settlement is an **operation** from a registry. A caller submits a
   batch of operations and first receives a **proposal**: either a refusal listing every reason
   (with codes, the offending operation and parameter) or a preview of the change — created,
   updated and deleted entities, side effects flagged by change, and what a renderer must redraw.
   Applying a proposal is atomic: all of the batch or nothing. A proposal made against an older
   revision is refused.
6. Every applied change can be undone and redone within a session. Undo restores the model to the
   byte-identical earlier state (apart from the revision counter, which only increases).
7. Every user edit is recorded in the settlement's edit log. Regenerating layer N regenerates N and
   every layer above it, then replays the logged edits that belong to those layers, in order. Each
   replayed edit is reported as replayed, rebound to a different entity, or lost with a reason. No
   edit disappears without being named in the report. Regenerating without a new seed, over
   unchanged lower layers, reproduces the same layout, so every edit comes back as replayed.
8. Locked layers cannot be regenerated, and a regeneration that would cascade into a locked layer is
   refused.
9. After every generation and before every apply, the invariant suite checks the model. A proposal
   that would introduce a new violation is refused and names the invariant and entities. Violations
   that already existed are reported but do not block unrelated edits.
10. Models serialize to canonical JSON and load back to an equal model. Older schema versions are
    migrated on load; newer ones are refused with a message naming both versions.
11. The CLI generates, validates, applies operation batches to, and lists the operations for,
    settlement files. It writes output files atomically: an interrupted run never leaves a partial
    file. On SIGINT/SIGTERM it stops generation, writes nothing partial and exits cleanly.
12. The repository's tooling refuses source files without a license and provenance header, and
    refuses non-deterministic APIs in generation code.

---

## Section 3 — Functional Requirements

### Provenance (roadmap Step 1)
- FR-01 [REQUIRED] — `tools/upstream.json` lists every upstream idea source with name, URL, pinned
  commit, license and use policy (`ideas-only` for all; `excluded` for voluminor/maphub).
- FR-02 [REQUIRED] — `bwtool upstream fetch` clones each non-excluded upstream into `.upstream/<name>`
  (git-ignored) at its pinned commit, for reading only.
- FR-03 [REQUIRED] — `PROVENANCE.md` exists with the upstream table, the "algorithms only, no copied
  code" policy, and one row per module that implements an upstream idea.
- FR-04 [REQUIRED] — Every `.ts` and `.go` file under `packages/` and `tools/` starts with
  `SPDX-License-Identifier: GPL-3.0-or-later` and a `Provenance:` line (§7.6). `bwtool provenance`
  fails if any file lacks them or names an idea source missing from `PROVENANCE.md`.

### Data model (Step 2)
- FR-05 [REQUIRED] — The settlement model matches §8 exactly; TypeScript types are the source of
  truth; a hand-written validator checks every field of an untrusted model.
- FR-06 [REQUIRED] — All coordinates are metres in the settlement-local frame (§8.1); the frame is at
  most 24 000 m on a side (20 km + margin). Geometry outside the frame is invalid.
- FR-07 [REQUIRED] — All stored coordinates are quantized to 0.1 m (10 cm grid) at the moment they enter the
  model (strategy output and change-set commit), not at serialization.
- FR-08 [REQUIRED] — Ids are unique within a settlement, opaque to consumers, and never reused for a
  different logical entity (§8.3).
- FR-09 [REQUIRED] — `schemaVersion` is 1. A migration registry maps version N → N+1; load runs all
  needed migrations; a model newer than the core is refused with code `schema-too-new`.
- FR-10 [REQUIRED] — `serialize` emits canonical JSON (§7.4); `parse(serialize(m))` deep-equals `m`;
  `serialize(parse(s)) === s` for any canonical `s`.

### Determinism (Step 3)
- FR-11 [REQUIRED] — One PRNG implementation; every random draw in generation and operation code
  comes from a stream obtained by `streamFor(seed, ...path)` (§7.2).
- FR-12 [REQUIRED] — A stream depends only on the seed and its path, never on how many numbers other
  streams drew. Layer strategies receive streams rooted at `[settlementSeed, layer.seedKey]` (§7.1.4); the
  generation counter is deliberately **not** part of the root, so regenerating a layer without a new
  seed over unchanged lower layers reproduces the same layout (under new ids). [Amendment 1 C1]
- FR-13 [REQUIRED] — `bwtool detlint` fails on `Math.random`, `Date.now`, `new Date`,
  `performance.now`, `crypto.getRandomValues`/`randomUUID` in `packages/*/src` except `packages/cli/src` [Amendment 3], and on
  `Math.sin|cos|tan|asin|acos|atan|atan2|exp|log|pow|hypot|cbrt|sinh|cosh|tanh` anywhere in
  `packages/*/src` (except cli) except `packages/core/src/math/det.ts`.
- FR-14 [REQUIRED] — Generation never iterates an object, `Map` or `Set` in an order that is not
  defined by sorted keys or insertion of deterministically ordered data.

### Layers and generation
- FR-15 [REQUIRED] — A strategy registry maps strategy ids to `LayerStrategy` implementations (§7.3);
  presets map a preset id to an ordered list of layer specs.
- FR-16 [REQUIRED] — `generate` runs strategies bottom-up, each seeing a frozen read-only view of
  the layers below, and rejects strategy output that demolishes a protected entity
  (`StrategyError`, code `protected-demolition`, naming strategy and entity).
- FR-17 [REQUIRED] — M1 ships strategies `base.empty` (frame only, optional single straight river
  from params) and `test.hamlet` (a crossroads, 4–12 lots with frontage, one protected chapel
  landmark, honouring the river if present), and a test-only strategy `test.demolisher` used to
  exercise demolition and protection.
- FR-18 [REQUIRED] — Presets `empty` and `test-hamlet` (base + hamlet) exist.
- FR-19 [REQUIRED] — `deriveBuildings(model, lotId)` returns the lot's building footprints;
  deterministic per lot id and seed; lots with `buildings: "stored"` return their stored buildings.
  M1's derivation is the placeholder in §4.
- FR-20 [OPTIONAL] — `culture` tag on settlement and layers (open string, default absent) [ASSUMPTION
  for roadmap OQ-2].

### Invariants
- FR-21 [REQUIRED] — An invariant registry; M1 ships INV-01…INV-08 (§7.5). Later milestones add
  invariants through the same registry.
- FR-22 [REQUIRED] — Invariants can run on the whole model or scoped to a change set (changed
  entities plus everything within their bounding box, via the spatial grid index); both modes find
  the same violations involving changed entities.

### Operation registry (Step 4)
- FR-23 [REQUIRED] — Operations are registered definitions (§7.1) with type, version, a parameter
  spec and validator, the entity kinds they target, their declared **dependents** (kinds whose
  invariants they may affect), and a `plan` function that mutates only a draft.
- FR-24 [REQUIRED] — `propose` validates the whole batch, plans it on a copy-on-write draft, runs
  invariants scoped to the change set, and returns a proposal or a refusal listing every reason
  found (not just the first).
- FR-25 [REQUIRED] — Side effects are reported **by change**: every created/updated/deleted entity
  the caller did not name directly appears in `flagged` with a reason.
- FR-26 [REQUIRED] — `apply` commits a proposal atomically, increments `revision`, appends the edit
  records, and pushes the inverse change set to the undo stack. `undo`/`redo` work across any mix
  of operations including `layer.regenerate`.
- FR-27 [REQUIRED] — M1 ships the operations in §7.1.3.
- FR-28 [REQUIRED] — `layer.regenerate` cascades upward and replays edits per §7.1.4, preserving the
  identity of edit-created entities.
- FR-29 [REQUIRED] — Each proposal carries an `invalidates` summary (kinds, layers, settlement fields, bbox) that a
  renderer uses to redraw only what changed.

### CLI and repository (Step 17 share)
- FR-30 [REQUIRED] — npm-workspaces monorepo with `packages/core` (`@burgwright/core`, library,
  no DOM, no Node-only APIs in `src` except under `src/node/`) and `packages/cli`
  (`@burgwright/cli`, bin `burgwright`), and a Go module `tools/` (bin `bwtool`).
- FR-31 [REQUIRED] — The CLI implements §7.7.
- FR-32 [REQUIRED] — GitHub Actions CI runs typecheck, tests, determinism checks, `bwtool provenance`
  and `bwtool detlint` on Node 22 and the current Node LTS, plus `go vet`/`go test` for `tools/`.
- FR-33 [REQUIRED] — Reaching CP1 (§6.1) before M1 is reported done.

---

## Section 4 — Uncertainty Map

| Area | What's unknown | Stub approach | Who resolves | When needed |
|------|----------------|---------------|--------------|-------------|
| Cross-engine float determinism | Whether V8 (Node, Chrome) and other engines (Firefox's SpiderMonkey, Safari's JavaScriptCore) give bit-identical transcendental results. This matters because M5 regenerates unedited cities from a link instead of storing them. | All transcendental math goes through `packages/core/src/math/det.ts`, which currently forwards to `Math.*`. detlint (FR-13) forbids direct calls. The module header names this row. Replacing it with a pure-TS implementation is a single-file change. | M5 agent, using a cross-browser determinism test | Before M5 relies on regenerate-from-link. M1 guarantees Node only. |
| Building derivation | **Resolved in M2** (amendment 4): `derive/` implements row houses, detached houses and farmsteads (M2 doc §6.6); placeholder removed. | — | — | — |
| Edit rebinding tolerance | How far a regenerated entity may drift and still count as "the same" for edit replay | Constant `REBIND_TOLERANCE_M = 25` [OVERRIDE IF NEEDED] in `ops/rebind.ts`. Matching uses kind and layer, then nearest representative point, then same name as tie-breaker, then lowest id. | M2 agent, tuned on real organic and village layers | Before M2 is done |
| Cultural range (roadmap OQ-2) | Whether non-European morphologies become schema concepts | Open `culture?: string` on the settlement and on layers, with no behaviour attached. Layer `kind` and district/lot `use` are open strings checked against registries, not closed enums. | Alexey | Can ship without |
| TS execution on Node 22 | Whether built-in type stripping covers everything the test runner needs on the CI's Node 22.x (Node ≥ 22.18 strips types by default) | Code is written as erasable-only TS (`erasableSyntaxOnly`). If a CI Node lacks type stripping, `npm test` falls back to an esbuild pre-compile into `.test-build/` (script `test:compiled`). | M1 agent, in build step 2 | Before CI is green |
| Size of large models | Whether a saved ~200k-lot model (tens of MB of JSON) is acceptable for the artifact asset store and browser memory | No compact encoding in v1. `format`/`schemaVersion` leave room for a later `encoding` field. The scale fixture (§13) logs serialized size on every run. | M4 agent (web app), M5 agent (artifact) | Before CP3 |

---

## Section 5 — Constraints

- **Performance:** targets live in §13. The model has to stay workable for a 20 km capital, about
  200k lots and 60k street edges. In practice, edit operations cannot do work proportional to the
  whole model, so scoped invariants and a spatial index are required.
- **Platform:** `packages/core/src` runs unchanged in Node ≥ 22.18 and in evergreen browsers. It does
  not touch the DOM, `fs`, `process` or `Buffer` outside `src/node/`. ESM only.
- **Integration:** no runtime integration in M1. The CityParams v1 contract
  (`docs/external/fmg-city-params-v1.md`) is consumed by M4. M1 only reserves
  `meta.source` for it (§8).
- **Dependencies:** M1 has no runtime dependencies. Dev dependencies are `typescript`, `esbuild`
  and `@types/node`. The Go module uses the standard library only.
- **Legal:** algorithms only. No code is copied or translated line by line from any upstream
  (`AGENTS.md`).
- **Team / timeline:** one milestone agent with Alexey reviewing. No deadline stated.

---

## Section 6 — Domain-Specific Requirements

Domain: **library + CLI + repo tooling** (software pipeline).

### 6.1 Checkpoint CP1 — Headless core
CP1 is reached when, in plain Node with no DOM, all of the following hold:
1. `burgwright generate --preset test-hamlet --seed s1` run twice in separate processes produces
   byte-identical output, and the output passes `burgwright validate`.
2. An operation batch from a file (rename and move the chapel, add a landmark, rename a street) is
   proposed and applied through the CLI. The resulting file is valid, and its edit log holds those
   records.
3. `layer.regenerate` on the hamlet layer with a new seed replays those edits. The report classifies
   every edit as replayed, rebound or lost, and the base layer's entities serialize byte-identically
   before and after.
4. The library-level undo of every operation in 2 and 3 restores the byte-identical serialization of
   the state before it.
5. CI is green: typecheck, tests, detlint, provenance, Go tests.

### 6.2 Library rules
- The public API is exported only from `packages/core/src/index.ts`, plus the semver-stable subpaths `@burgwright/core/geom` and `@burgwright/core/math` (amendment 3). Every `register*` function takes an optional trailing `reg?: Registries` (default `defaultRegistries`). Everything else is internal,
  and later milestones extend through the registries (strategies, presets, operations, invariants,
  migrations), not through deep imports.
- The public API only throws for programmer errors (`TypeError`, `StrategyError`). Expected failures
  such as invalid input, refusals or migrations are returned as values.
- Models handed to callers are typed `DeepReadonly`. Mutation happens only inside `plan()` on a
  draft and in strategy output.

### 6.3 CLI rules
- stdout carries only the command's result (model JSON or report JSON). Logs go to stderr as JSON
  lines.
- Output files are written to `<path>.tmp-<pid>` and then renamed.

---

## Section 7 — Interface Contracts

All types below are the public TypeScript API of `@burgwright/core`. `Json` means any
JSON-serializable value. `Vec = [x: number, y: number]` is in metres.

### 7.1 Operation registry

#### 7.1.1 Definitions

```ts
interface OperationDef<P extends Json = Json> {
  type: string;                 // ^[a-z]+(\.[a-zA-Z]+)+$, e.g. "landmark.rename"
  version: number;              // bumped when params or semantics change; edit records store it
  summary: string;              // one line, shown by `burgwright ops`
  params: ParamSpec;            // declarative spec, used for validation and for `ops` listing
  targets: TargetSpec[];        // which params hold entity ids: { param: string; kind: EntityKind }
  dependents: EntityKind[];     // kinds whose invariants this op may affect beyond its targets
  check?(model: ReadonlyModel, params: P): Refusal[];   // semantic checks beyond ParamSpec
  plan(draft: Draft, params: P, ctx: OpContext): Refusal[] | void;
  edit: "record" | "none";      // "record": appended to the edit log; "none": structural ops
}

type ParamSpec = { [name: string]: ParamType & { optional?: true; doc: string } };
type ParamType =
  | { type: "string"; minLength?: number; maxLength?: number; pattern?: string }
  | { type: "number"; min?: number; max?: number; integer?: true }
  | { type: "boolean" }
  | { type: "vec" }                                   // [x, y] inside the frame
  | { type: "id"; kind: EntityKind }                  // must exist and not be demolished
  | { type: "layerId" }
  | { type: "enum"; values: string[] }
  | { type: "json" };

interface OpContext {
  rng(...path: (string | number)[]): Rng;  // rooted at ["op", type, revision]
  ids: IdAllocator;                        // allocates ids for created entities (§8.3)
  layers: ReadonlyArray<Layer>;
}
```

`Draft` is a copy-on-write view over the model. Its methods are `get(kind, id)`, `all(kind)` (sorted
by id), `create(kind, entity)`, `update(kind, id, patch)`, `delete(kind, id)`, `demolish(kind, id,
byLayer)`, `restore(kind, id)`, `setLayer(layer)` and `queryBox(kind, rect)`. Every call records into
the draft's `ChangeSet`. Coordinates are quantized on `create` and `update`. `Draft` also has `flag(f: Flag)` (an op reports a side effect)
and `setName(name: string)` (changes the settlement name; recorded in `ChangeSummary.settlement`).
`openSession` clones its input; a batch holds 1–1000 ops.

```ts
registerOperation(def: OperationDef): void;   // throws TypeError on duplicate type
listOperations(): OperationInfo[];            // type, version, summary, params, targets (sorted by type)
```

#### 7.1.2 Sessions, proposals, apply, undo

```ts
type OpCall = { op: string; params: Json };

function openSession(model: Settlement, opts?: SessionOptions): Session;
interface SessionOptions { logger?: Logger; registries?: Registries; signal?: AbortSignal }

interface Session {
  readonly model: DeepReadonly<Settlement>;
  propose(batch: OpCall[]): Proposal;
  apply(p: Proposal | OpCall[]): ApplyResult;   // a batch is proposed and then applied
  undo(): ApplyResult;                          // { ok:false, refusals:[{code:"nothing-to-undo"}] } if empty
  redo(): ApplyResult;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

type Proposal =
  | { ok: true; id: string; baseRevision: number; batch: OpCall[];
      changes: ChangeSummary; flagged: Flag[]; invalidates: Invalidation;
      preexisting: Violation[] }
  | { ok: false; refusals: Refusal[] };

type ApplyResult =
  | { ok: true; revision: number; proposal: Extract<Proposal, { ok: true }> }
  | { ok: false; refusals: Refusal[] };

interface ChangeSummary {
  created: { kind: EntityKind; id: Id }[];
  updated: { kind: EntityKind; id: Id; fields: string[] }[];
  deleted: { kind: EntityKind; id: Id }[];
  demolished: { kind: EntityKind; id: Id; by: LayerId }[];
  restored: { kind: EntityKind; id: Id }[];
  layers: LayerId[];                     // layers whose metadata changed
  settlement: string[];                  // changed top-level fields, e.g. ["name"]; sorted
}

interface Refusal {
  code: RefusalCode; message: string;
  opIndex?: number; param?: string; entity?: { kind: EntityKind; id: Id }; invariant?: string;
}
type RefusalCode =
  | "unknown-op" | "invalid-params" | "not-found" | "demolished" | "protected" | "locked"
  | "out-of-frame" | "invariant-violation" | "stale-proposal" | "nothing-to-undo"
  | "nothing-to-redo" | "strategy-failed" | "op-specific";
// opIndex is present on every refusal caused by a specific op; batch-level refusals (stale-proposal,
// nothing-to-undo, nothing-to-redo, empty or oversized batch as invalid-params) have none.

interface Flag {
  kind: "side-effect" | "demolished" | "restored" | "edit-replayed" | "edit-rebound" | "edit-lost"
      | "preexisting-violation" | "warning";
  message: string;
  entity?: { kind: EntityKind; id: Id };
  edit?: { seq: number; op: string };
  change?: "created" | "updated" | "deleted";
}

interface Invalidation { kinds: EntityKind[]; layers: LayerId[]; settlement: string[]; bbox: Rect | null }
```

Contract details:
- `propose` never mutates the session. It returns every refusal it can find. It validates every op's
  params first and stops before planning if any are invalid. It then plans ops in order, and each op
  sees the draft left by the previous one.
- After planning, invariants run scoped to the change set. A violation that is in the draft but not
  in the base model is refused with `invariant-violation`. A violation present in both goes into
  `preexisting` and is not refused.
- `apply(proposal)` is refused with `stale-proposal` if `proposal.baseRevision !==
  model.revision`, or if the proposal came from another session.
- A successful apply increments `revision` by 1 (undo and redo also increment it) and appends one
  `EditRecord` (§8.6) per op with `edit: "record"`. It pushes the inverse change set together with the
  edit-log delta onto the undo stack and clears the redo stack.
- `undo` restores entity state, layer metadata and the edit log exactly as before the undone apply.
  The undo history belongs to the session and is not persisted.

#### 7.1.3 Operations shipped in M1

| type | params | notes |
|------|--------|-------|
| `settlement.rename` | `name: string(1..120)` | edit: record |
| `landmark.add` | `layer: layerId`, `kind: string`, `name?: string`, `at: vec`, `protected?: boolean` | creates an `edit`-origin landmark in `layer`; refused if `at` is in water |
| `landmark.rename` | `id: id(landmark)`, `name: string(0..120)` | empty string removes the name |
| `landmark.move` | `id: id(landmark)`, `to: vec` | dependents: `lots`, `water`; updates `lot` reference to the lot containing `to` (or null) and flags that change |
| `landmark.remove` | `id: id(landmark)` | refused with `protected` if protected |
| `landmark.setProtected` | `id: id(landmark)`, `protected: boolean` | |
| `street.rename` | `id: id(streetEdge)`, `name: string(0..120)` | renames the edge only (named streets as multi-edge entities are deferred to M2) |
| `layer.regenerate` | `layer: layerId`, `seed?: string`, `params?: json` | §7.1.4; edit: none |
| `layer.setLocked` | `layer: layerId`, `locked: boolean` | edit: none |

#### 7.1.4 `layer.regenerate` semantics

1. Let the target layer be N, at index i. The op is refused with `locked` if any layer at index ≥ i is
   locked, and the refusal names the locked layer.
2. For every layer at index ≥ i: delete its entities, both generated and edit-created; restore every
   entity demolished by it; set `generation += 1`. Then, if `seed`/`params` were given, store them on
   layer N only.
3. Re-run the strategies of layers i…top in order, each with streams rooted at
   `[settlementSeed, layer.seedKey]`. `layer.seedKey` is the layer's own `seed` if set, otherwise its
   id. The generation counter is part of the layer's **ids** (§8.3) but **not** of its random streams.
4. Replay the edit records whose `layer` is at index ≥ i, in `seq` order. For each one:
   - Resolve each target by rebinding (§8.6). If the target is an edit-created id that the replay has
     already re-created, use it directly.
   - If any target fails to resolve, the edit is **lost**, with reason `target-not-found`.
   - Otherwise re-run its op (`check` + `plan`) with the rewritten params. A refusal means it is
     **lost**, with reason = the refusal code and message. Success means the edit is **replayed** if, for every
     target, either the original id still exists (edit-created entities) or the resolved entity's
     current locator equals the recorded locator exactly (same kind, layer, `at`, `name`, `class`).
     Otherwise it is **rebound**.
   - Edit-created entities are re-created with their **original ids**, which preserves identity.
5. Remove lost edits from the edit log. Every surviving edit's target ids are rewritten to the resolved ids; rebound edits also get
   their locators rewritten.
   Every edit produces exactly one `edit-replayed` / `edit-rebound` / `edit-lost` flag.
6. Invariants run on the whole model (not scoped). New violations are refused, like any other op.

### 7.2 Determinism

```ts
interface Rng {
  next(): number;                          // [0, 1)
  int(minIncl: number, maxIncl: number): number;
  float(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;         // throws TypeError on empty
  shuffle<T>(items: readonly T[]): T[];    // returns a new array
  normal(mean: number, sd: number): number;
}
function streamFor(seed: string, ...path: (string | number)[]): Rng;
function hashSeed(seed: string, ...path: (string | number)[]): [number, number, number, number];
```

- Hash: a fresh, 128-bit string hash (e.g. four interleaved 32-bit multiply-xorshift lanes). Its
  input is the UTF-8 encoding of the seed and each path element, separated by `\u0000` and tagged
  with their type. `streamFor("a", 1)` and `streamFor("a", "1")` therefore differ.
- Generator: sfc32 seeded by the hash, discarding the first 12 outputs [OVERRIDE IF NEEDED]. The
  module header cites the idea source (PractRand / sfc).
- A stream's output depends only on `(seed, path)`. There is no global RNG state.
- Golden vectors live in `rng.test.ts`: the first 8 `next()` values for three `(seed, path)` pairs.
  Changing them is a breaking change that needs a `DECISIONS.md` entry.
- `det.ts` exports `sin, cos, tan, asin, acos, atan, atan2, exp, log, pow, hypot`. Arithmetic,
  `Math.sqrt`, `Math.floor/round/abs/min/max` are IEEE-exact and allowed anywhere.

### 7.3 Layer strategies, presets, generation

```ts
interface LayerStrategy {
  id: string;                    // "base.empty", "test.hamlet", later "organic.wards", ...
  version: number;
  kind: string;                  // the layer kind it produces ("base", "village", "organic", ...)
  params: ParamSpec;
  generate(ctx: LayerContext): LayerOutput;
}
interface LayerContext {
  layer: Layer;                  // includes params, seed, generation
  below: ReadonlyModel;          // frozen view of all lower layers (with demolitions applied so far)
  frame: Rect;
  rng(...path: (string | number)[]): Rng;   // rooted at [settlementSeed, layer.seedKey]
  ids: IdAllocator;
  signal?: AbortSignal;          // strategies check it between phases
  log: Logger;
}
interface LayerOutput {
  entities: Partial<{ [K in EntityKind]: EntityOf<K>[] }>;   // ids from ctx.ids, layer = ctx.layer.id
  terrain?: Terrain;             // only the bottom layer may set terrain
  demolish: { kind: EntityKind; id: Id; reason: string }[];
}
// generate(ctx) may instead return { refuse: { message: string } } — an expected failure (spec not
// satisfiable); generate()/layer.regenerate turn it into a `strategy-failed` refusal naming the
// strategy. Throwing stays a programmer error. [Amendment 3 C5]
interface Preset {
  id: string; summary: string;
  frame: Rect;                   // default frame; may be overridden by GenerateInput
  layers: { id: LayerId; kind: string; strategy: string; params: Json;
            era?: { from: number; to?: number }; culture?: string }[];
}

function registerStrategy(s: LayerStrategy): void;
function registerPreset(p: Preset): void;
interface Registries {
  strategies: Map<string, LayerStrategy>; presets: Map<string, Preset>;
  operations: Map<string, OperationDef>; invariants: Map<string, Invariant>;
  migrations: MigrationRegistry;
}
function createRegistries(): Registries;     // empty, for isolated tests
const defaultRegistries: Registries;         // what the register* functions write to
class StrategyError extends Error { code: string; strategy: string; entity?: { kind: EntityKind; id: Id } }
function generate(input: GenerateInput, opts?: GenerateOptions): GenerateResult;
interface GenerateInput { preset: string; seed: string; params?: { [layerId: string]: Json };
                          name?: string; frame?: Rect;
                          era?: { [layerId: string]: { from: number; to?: number } } }
// era overrides the preset's era for the named layers (1000..1950, to ≥ from); unknown layer or
// out-of-range → invalid-params. Strategies read ctx.layer.era. [Amendment 4]
interface GenerateOptions { logger?: Logger; signal?: AbortSignal; registries?: Registries }
type GenerateResult = { ok: true; model: Settlement; violations: Violation[] }
                    | { ok: false; refusals: Refusal[] };   // unknown preset, bad params, aborted
```

- Strategy output is validated: ids come from the allocator, entities reference only existing or
  same-batch ids, and no protected entity is demolished. A strategy that breaks these rules is a
  programmer error, raised as `StrategyError` naming the strategy, the rule and the entity.
- If `signal` aborts, generation returns `{ ok:false, refusals:[{ code:"strategy-failed", message:"aborted" }] }`
  and no partial model.
- `violations` from generate are reported, never thrown. Tests treat any violation as failure.

### 7.4 Model I/O

```ts
function serialize(model: Settlement): string;        // canonical JSON + "\n"
function parse(text: string): ParseResult;
type ParseResult = { ok: true; model: Settlement; migratedFrom?: number; issues: Issue[] }
                 | { ok: false; issues: Issue[] };     // JSON syntax, schema, schema-too-new
function validate(model: unknown): Issue[];             // structural (§8); empty = valid
interface Issue { code: string; path: string; message: string }   // path is a JSON pointer
function registerMigration(from: number, migrate: (json: Json) => Json): void;
interface BuildingShape { lot: Id; footprint: Polygon; storeys?: number; use?: string; id?: Id /* set for stored buildings */ }
function deriveBuildings(model: ReadonlyModel, lotId: Id, opts?: { logger?: Logger }): BuildingShape[];  // [] for unknown/demolished lots
```

The canonical form uses compact JSON with no whitespace. Object keys are sorted by UTF-16 code unit
at every level, and entity maps are therefore ordered by id. Numbers use JavaScript's shortest
round-trip formatting, and `-0` is written as `0`. `NaN`, `Infinity` and `undefined` are rejected,
and absent optional fields are omitted rather than written as `null`, unless §8 says `| null`. The
output ends with a single `\n`.

### 7.5 Invariants

```ts
interface Invariant {
  id: string;                         // "INV-01"...
  summary: string;
  kinds: EntityKind[];                // kinds whose change triggers it
  check(model: ReadonlyModel, scope: Scope): Violation[];   // scope = "all" | { ids, bbox }
}
interface Violation { invariant: string; message: string; entities: { kind: EntityKind; id: Id }[] }
function registerInvariant(inv: Invariant): void;
function checkInvariants(model: ReadonlyModel, scope?: Scope): Violation[];
```

| id | rule (demolished entities are ignored) |
|----|------|
| INV-01 | Every reference resolves to an existing entity of the right kind. References point only to the same or a lower layer, except demolition markers. |
| INV-02 | All geometry lies inside the frame. |
| INV-03 | Polygons are simple, with ≥ 3 distinct vertices, area > 1 m², and the outer ring counter-clockwise with holes clockwise. Polylines have ≥ 2 distinct points. |
| INV-04 | No protected entity is demolished. |
| INV-05 | No lot, building, landmark point, street edge or rail edge enters the **interior** of a water body's area (touching the boundary is allowed — quays, banks). Exception: an edge with a `crossing` must enter the interior of the water body named in `crossing.over`, and no other water body; both its end nodes lie outside every water interior; and its crossing type must be allowed for that water type (§8.4). |
| INV-06 | Every lot's boundary comes within `FRONTAGE_TOLERANCE_M` (1.0 m [VERIFY]) of the carriageway edge of its `frontage` street edge — the edge's `path` offset by `widthM / 2`; i.e. some lot-boundary point lies within `widthM / 2 + FRONTAGE_TOLERANCE_M` of the path. |
| INV-07 | The non-demolished street graph is connected; edges of every crossing type, ferries included, count as connections. Isolated components are allowed only when they touch the frame edge (they represent roads leaving the map). |
| INV-08 | Each street edge's `path` starts at its `from` node and ends at its `to` node (exact after quantization). The same holds for rail edges. Both end nodes of a street edge with `crossing.type` `ford` or `ferry` have `type: "landing"`, and every `landing` node is an end of at least one ford or ferry edge (bridge ends may, but need not, be `bridgeHead`). [Amendment 2] |

### 7.6 Source headers (checked by `bwtool provenance`)

```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
```
or
```ts
// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — <upstream-name>@<short-commit> <path-or-section>[; <another source>]
```
`<upstream-name>` must appear in `tools/upstream.json` and `PROVENANCE.md`. A non-repository source
such as a paper or post uses `Provenance: idea — ref:<key>`, where `<key>` is a row of PROVENANCE.md's
"References" table. Go files use the same lines. Test files are included.

### 7.7 CLI `burgwright`

| Command | Flags | stdout | Exit |
|---|---|---|---|
| `generate` | `--preset <id>` (req), `--seed <str>` (req), `--params <file.json>`, `--name <str>`, `--out <file>` | model JSON if no `--out`; otherwise nothing | 0; 3 if generation refused or violations exist (model still written) |
| `validate` | `--in <file>` (req) | `{ "issues": Issue[], "violations": Violation[] }` | 0 valid; 3 invalid |
| `apply` | `--in <file>` (req), `--ops <file.json>` (req, an `OpCall[]`), `--out <file>`, `--dry-run` | the proposal JSON (also on refusal) | 0 applied (or dry-run ok); 3 refused; with neither `--out` nor `--dry-run` → exit 2 |
| `ops` | — | `listOperations()` JSON | 0 |
| `presets` | — | presets with layers and strategy param specs | 0 |

At startup the CLI registers every plugin in `packages/cli/src/plugins.ts` (a static array of `(reg: Registries) => void`; empty in M1; amendment 3).
Global flags are `--log-level debug|info|warning|error` (default `info`) and `--help`. Exit codes:
0 ok; 1 unexpected error; 2 invalid arguments or unreadable input file; 3 domain failure (refusal,
invalid model, violations); 130 interrupted by a signal. Logs go to stderr per §9a.

### 7.8 `bwtool` (Go)

`bwtool provenance`, `bwtool detlint` and `bwtool upstream fetch` run from the repo root, or take
`--root <dir>`. They print findings as `path:line: message` and exit with 0 clean, 2 bad arguments,
3 findings, 1 unexpected error.

---

## Section 8 — Data Model

The settlement is held in memory and persisted as one canonical JSON document (`*.burg.json`). It is
owned by `@burgwright/core`.

### 8.1 Frame and geometry
- The frame is a rectangle `{ minX, minY, maxX, maxY }` in metres. x points east and y points north,
  so the frame's own y axis runs up; renderers flip it. The default frame for presets is centred on
  the origin. Each side must be > 0 and ≤ 24 000.
- `Vec = [number, number]`, quantized to 0.1 m (10 cm grid; see DECISIONS.md). `Ring = Vec[]` is implicitly closed, with no
  repeated last point. `Polygon = { outer: Ring; holes?: Ring[] }`. `Polyline = Vec[]`.
- `Rect = { minX, minY, maxX, maxY }`.

### 8.2 Top level

```ts
interface Settlement {
  format: "burgwright.settlement";
  schemaVersion: 1;
  name: string;
  seed: string;
  preset: string;
  frame: Rect;
  culture?: string;
  meta: {
    core: string;                              // @burgwright/core version that generated it
    source?: { kind: "cityParams-v1"; fragment: string };   // reserved for M4
  };
  revision: number;                            // 0 after generate
  layers: Layer[];                             // bottom → top; index 0 is the base layer
  terrain: Terrain | null;
  water: Record<Id, WaterBody>;
  districts: Record<Id, District>;
  streetNodes: Record<Id, StreetNode>;
  streetEdges: Record<Id, StreetEdge>;
  blocks: Record<Id, Block>;
  lots: Record<Id, Lot>;
  buildings: Record<Id, Building>;             // stored (edited) buildings only
  landmarks: Record<Id, Landmark>;
  walls: Record<Id, Wall>;
  gates: Record<Id, Gate>;
  railNodes: Record<Id, RailNode>;
  railEdges: Record<Id, RailEdge>;
  stations: Record<Id, Station>;
  edits: EditRecord[];                         // sorted by seq
  nextEditSeq: number;
}
type EntityKind = "water" | "districts" | "streetNodes" | "streetEdges" | "blocks" | "lots"
  | "buildings" | "landmarks" | "walls" | "gates" | "railNodes" | "railEdges" | "stations";
```

### 8.3 Layers and ids

```ts
type LayerId = string;          // ^[a-z][a-z0-9-]{0,31}$, unique; e.g. "base", "village", "planned"
interface Layer {
  id: LayerId;
  kind: string;                 // registry-checked open string
  strategy: { id: string; version: number };
  params: Json;
  seed?: string;                // per-layer seed override (set by layer.regenerate)
  generation: number;           // 0 at generate; +1 on every regeneration
  era?: { from: number; to?: number };   // calendar years, 1000..1950
  culture?: string;
  locked: boolean;
}
```

- **Generated ids** are `<layerId>.<generation>.<prefix><n>`. `n` is a base-36 counter per
  (layer, generation, prefix), assigned in the strategy's deterministic creation order.
- **Edit-created ids** are `e<seq>.<prefix><n>`. They are kept across replay (§7.1.4).
- Prefixes: `wa` water, `d` district, `sn` streetNode, `se` streetEdge, `b` block, `l` lot, `h` building,
  `m` landmark, `wl` wall, `g` gate, `rn` railNode, `re` railEdge, `st` station. No prefix is the start
  of another prefix; the validator refuses an id whose prefix does not match its kind.
- Because the generation counter is part of the id, an id from a superseded generation can never
  silently bind to a different entity. Consumers treat ids as opaque.

### 8.4 Entities

Common fields for all entities:
```ts
interface EntityBase {
  id: Id; layer: LayerId; origin: "generated" | "edit";
  name?: string; protected?: true; demolishedBy?: LayerId; tags?: Record<string, string>;
}
```

| Kind | Specific fields |
|------|-----------------|
| `Terrain` (not an entity) | `{ cellM: number; origin: Vec; cols: number; rows: number; heights: number[] }`. Heights are row-major, in metres, quantized to 0.1. |
| `WaterBody` | `type: "sea" \| "river" \| "lake" \| "canal" \| "basin" \| "pond"`; `area: Polygon[]`; `centreline?: Polyline` (rivers and canals; its direction is the flow direction); `widthM?: number` |
| `District` | `area: Polygon`; `use: string` (open, e.g. `core`, `residential`, `market`, `industrial`, `docks`, `farmland`); `wealth?: number` (0..1) |
| `StreetNode` | `at: Vec`; `type?: "junction" \| "end" \| "gate" \| "bridgeHead" \| "landing" \| "frameEdge"` (`landing`: bank end of a ford or ferry) |
| `StreetEdge` | `from: Id`; `to: Id`; `class: "path" \| "lane" \| "street" \| "avenue" \| "boulevard" \| "highway" \| "quay"` (`quay`: waterside street along a bank; lots may front it; never has a `crossing`); `path: Polyline`; `widthM: number`; `crossing?: Crossing` |
| `Block` | `area: Polygon`; `district?: Id` |
| `Lot` | `area: Polygon`; `block: Id`; `frontage: Id` (street edge); `use: string` (open, e.g. `residential`, `commercial`, `religious`, `civic`, `industrial`, `agricultural`, `open`, `yard`); `buildings: "derived" \| "stored"`; `density: number` (0..1); `storeys?: number` |
| `Building` | `lot: Id`; `footprint: Polygon`; `storeys?: number`; `use?: string` |
| `Landmark` | `type: string` (open, e.g. `chapel`, `church`, `cathedral`, `market`, `townhall`, `castle`, `well`, `monument`); `at: Vec`; `footprint?: Polygon`; `lot: Id \| null` |
| `Wall` | `path: Polyline`; `closed: boolean`; `type: "palisade" \| "wall" \| "bastioned"` |
| `Gate` | `wall: Id`; `at: Vec`; `street?: Id` |
| `RailNode` | `at: Vec`; `type: "end" \| "junction" \| "buffer" \| "frameEdge"` |
| `RailEdge` | `from: Id`; `to: Id`; `class: "main" \| "branch" \| "siding" \| "yard" \| "tram"`; `path: Polyline`; `crossing?: Crossing` (v1 validator accepts only `type: "bridge"` on rail edges; M3 may widen) |
| `Station` | `type: "halt" \| "through" \| "terminus" \| "goods"`; `at: Vec`; `footprint?: Polygon`; `railNodes: Id[]` |

```ts
interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id /* water body */ }
```
A **ford** may only cross a `river` and needs `widthM` ≥ 2 [VERIFY]; a **ferry** may cross any water
type (its `path` is the ferry route); a **bridge** may cross any water type. An edge without a
`crossing` never enters water.

Kinds that M1 strategies do not populate (districts, blocks other than the hamlet's, walls, gates,
rail, stations) are still fully typed and validated. M2 and M3 rely on them. Adding a field later is
an amendment to this doc plus a migration if the field is required.

### 8.5 Derived buildings
`deriveBuildings` is a pure function of `(settlement seed, lot id, lot geometry, lot use, density,
storeys, frontage edge geometry)`. It draws from the stream `[seed, "buildings", lotId]`. Materializing
a lot, which a later milestone's op does, sets `buildings: "stored"` and creates `Building` entities.
From then on the stored ones are authoritative.

### 8.6 Edit log

```ts
interface EditRecord {
  seq: number;                       // from nextEditSeq, strictly increasing
  op: string; opVersion: number; params: Json;
  layer: LayerId;                    // highest layer among targets and created entities
  targets: { param: string; id: Id; locator: Locator }[];
  created: Id[];
}
interface Locator { kind: EntityKind; layer: LayerId; at: Vec; name?: string; class?: string }
```

- `locator.at` is a representative point: a point entity's own position, a polyline's midpoint by
  length, or a polygon's area centroid (the vertex mean for degenerate polygons). It is captured from
  the target **before** the op ran.
- **Rebinding** works as follows. The candidates are non-demolished entities of the same kind and
  layer whose representative point lies within `REBIND_TOLERANCE_M[kind]` (a per-kind table in `ops/rebind.ts`; amendment 3) of `locator.at`, with the same
  `class` if one was recorded. Among them, prefer the same name if the locator has one, then the
  nearest, then the lowest id.
- Migrations: `migrations/` holds one file per step. v1 has none, but the registry and the
  `schema-too-new` refusal are implemented and tested with a synthetic v0 fixture.

---

## Section 9 — Robustness Specification

### 9a — Logging
The library defines `interface Logger { debug, info, warn, error (message: string, context?: object) }`,
and its default is a no-op. The CLI logs to stderr as JSON lines:
```
Format: Structured JSON, one object per line, on stderr

Required fields per log entry:
  timestamp   ISO 8601 with milliseconds, UTC  (e.g. "2026-05-30T14:22:01.345Z")
  level       One of: DEBUG | INFO | WARNING | ERROR | CRITICAL
  message     Human-readable description of the event
  context     Key-value object of relevant runtime state
              (e.g. command, preset, layer, op, duration_ms, entities, bytes)

Log level semantics:
  DEBUG     Strategy phases, per-op planning, invariant timings. Off by default.
  INFO      Command start/end with duration, model size (entity counts, bytes), file written.
  WARNING   Stub in use, pre-existing violations, edits lost on replay.
  ERROR     Command failed (refusal, invalid model) — the process exits 3.
  CRITICAL  Unexpected exception — logged with stack, process exits 1.

Never log: secrets or tokens (none are expected). Log settlement names and seeds freely; they are not PII.
```
Only the CLI's logger may read the wall clock. Log timestamps never reach the model.

### 9b — Retries
Neither the core nor the CLI does any network or other retryable I/O, so they do not retry. The only
retryable operation is `bwtool upstream fetch`, which runs `git clone` and `git fetch`:
```
Max attempts:      3 [OVERRIDE IF NEEDED]
Initial backoff:   1 second [OVERRIDE IF NEEDED]
Backoff strategy:  Exponential — delay(n) = initial_backoff × (2 ^ n) [OVERRIDE IF NEEDED]
Jitter:            ±10% [OVERRIDE IF NEEDED]
Max delay cap:     30 seconds [OVERRIDE IF NEEDED]
Retry on:          git exit status with network-class stderr (timeout, could not resolve host,
                   connection reset, HTTP 429/502/503/504)
Never retry:       unknown commit / repository not found / authentication failure
Per-attempt logging: WARNING "attempt n/3 …"; final failure ERROR with the last stderr.
```

### 9c — Polite Pauses
Not applicable — there are no rate-sensitive operations. The upstream fetch makes three clones, run
by hand.

### 9d — Web Safety
Not applicable to M1, which is not web-facing. Input safety still applies at the core boundary.
`parse` and `validate` treat every model as untrusted: they bound string lengths (names ≤ 120, tags
≤ 256), require finite numbers, and limit nesting depth and ring/vertex counts (≤ 100 000 vertices
per ring [OVERRIDE IF NEEDED]). They never evaluate input. M4 and M5 add the browser and artifact rules.

### 9e — Graceful Shutdown
The core is a library. It observes an `AbortSignal` passed to `generate`, and long operations such as
`layer.regenerate` take `signal` through `SessionOptions`. The CLI wires the signal:
```
Handle signals: SIGTERM, SIGINT.

Shutdown sequence:
  1.  Log "Shutdown signal received: <SIGTERM|SIGINT>" at INFO.
  2.  Abort the AbortController passed to the core; start no new work.
  3.  Wait for the core to return (strategies check the signal between phases) — up to
      30 seconds [OVERRIDE IF NEEDED].
  4.  On timeout: log WARNING "Shutdown timeout exceeded — generation still running" and continue.
  5.  Delete any `<out>.tmp-<pid>` file; never rename a partial output into place.
  6.  Flush stderr.
  7.  Log "Shutdown complete" at INFO.
  8.  Exit 130.

Exit codes: 0 ok · 1 unexpected error · 2 invalid arguments/config · 3 domain failure · 130 signal.
```
`bwtool` uses `signal.NotifyContext` in the same way: it cancels the git subprocesses and removes
partially cloned directories.

---

## Section 10 — Build Instructions

Each step ends with a commit `M1: <step title>`.

**Step 1 — Upstream pins and provenance (roadmap Step 1)**
Resolve the current default-branch commit of TownGeneratorOS (`watabou/TownGeneratorOS`),
MapGenerator (`ProbableTrain/MapGenerator`) and mapwright (`sligara7/mapwright`) with
`git ls-remote`. Record them, with their licenses, in `tools/upstream.json`. Add `voluminor/maphub` as
`excluded` with the reason. Write `PROVENANCE.md`: the policy, an upstream table, a "References"
table (Chen et al. 2008, PractRand/sfc, Watabou FAQ/posts, the FMG 1.157.0 assistant layer as the
operation-registry idea), and an empty module table.
Deliverable: both files exist, with every commit a full 40-character SHA.

**Step 2 — Project scaffold**
Create the root `package.json` (private, `workspaces: ["packages/*"]`, `engines.node: ">=22.18"`,
scripts `typecheck`, `test`, `check`), `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`,
`module`/`moduleResolution: nodenext`), `packages/core`, `packages/cli`, and `tools/` (Go module,
`cmd/bwtool/main.go`, `internal/config`, `internal/app`). In the CLI, keep three things separate:
`src/main.ts` (bootstrap plus error → exit-code mapping only), `src/config.ts` (flag parsing and
validation into a typed config) and `src/app.ts` (the commands). Add `.github/workflows/ci.yml` per
FR-32, and verify Node 22 type stripping (see the §4 row "TS execution on Node 22").
Deliverable: `npm ci && npm run typecheck && npm test` passes with empty suites, `burgwright --help`
prints usage and exits 0, `go build ./...` succeeds, and the CI file is valid.

**Step 3 — Robustness layer**
Add the `Logger` interface with a no-op default, the CLI's JSON-lines stderr logger (§9a), signal
handling with `AbortController` and the atomic `writeFileAtomic` (§9e), and bwtool's retry wrapper
and `NotifyContext` (§9b, §9e).
Deliverable: `burgwright generate …` with Ctrl+C during a test hook delay (env
`BURGWRIGHT_TEST_DELAY_MS`, honoured only in the CLI) logs "Shutdown complete", leaves no `.tmp`
file and exits 130.

**Step 4 — bwtool checks**
Implement `bwtool provenance` (§7.6), `bwtool detlint` (FR-13), and `bwtool upstream fetch` (FR-02).
Add headers to every file written so far.
Deliverable: both checks pass on the repo. Go tests show that each check fails on a fixture with a
missing header, an unknown idea source, a `Math.random` call and a direct `Math.sin` call.

**Step 5 — Stubs for unknowns**
Create `math/det.ts` (forwarding to `Math`), `derive/placeholder.ts` (with its once-per-process
WARNING) and the `REBIND_TOLERANCE_M` constant. Each one's header names its §4 row. Add the rows to
`STUBS.md` with columns stub, where, unknown, who resolves, fails how.
Deliverable: `STUBS.md` lists all six §4 rows (rows without code say "not a code path" and explain
why).

**Step 6 — Geometry kernel**
Write `geom/` with quantize, ring area and orientation, point-in-polygon (with holes),
segment–segment and segment–polygon intersection, polygon simplicity, polyline length and midpoint,
area centroid, bbox, and a uniform-grid spatial index (`SpatialGrid`: insert/remove/query by rect).
There is no polygon-clipping library in M1.
Deliverable: unit tests, including degenerate cases (collinear, touching, zero-area). Property tests
check point-in-polygon against a brute-force oracle on random polygons from a seeded stream.

**Step 7 — Determinism (roadmap Step 3)**
Write `rng/` per §7.2, including the golden vectors.
Deliverable: tests prove that path-type tagging matters, that streams are independent (drawing
10 000 values from stream A leaves stream B's sequence unchanged), and that the goldens hold.

**Step 8 — Data model (roadmap Step 2)**
Add the types (§8), `validate`, the canonical `serialize`, `parse` and the migration registry
(§7.4).
Deliverable: round-trip tests (FR-10) pass, the synthetic v0 fixture migrates, a v2 fixture is refused
with `schema-too-new`, and hostile fixtures (huge strings, NaN, deep nesting) are rejected with issues
and never throw.

**Step 9 — Strategies, presets, generate**
Add the registries, `generate`, `base.empty`, `test.hamlet`, `test.demolisher`, the presets `empty`
and `test-hamlet`, and `deriveBuildings` (§7.3, §8.5).
Deliverable: for seeds `s0…s49`, `test-hamlet` (with and without the river parameter) generates with
zero violations. Every model has ≥ 4 lots, ≥ 1 protected landmark and ≥ 4 street edges, and the river
variant has ≥ 1 water body (FR-17 kinds exercised). `test.demolisher` demolishing a protected entity
raises `StrategyError`.

**Step 10 — Invariant suite**
Implement INV-01…08 with both full and scoped modes (§7.5).
Deliverable: for each invariant, one hand-made violating fixture is caught. The property test from
Step 9 also shows that full and scoped checks agree on 200 random single-entity perturbations.

**Step 11 — Operation registry (roadmap Step 4)**
Add `Draft`/`ChangeSet`, `registerOperation`, `openSession` with propose/apply/undo/redo,
side-effect flags, invalidation, and the ops in §7.1.3 apart from `layer.regenerate`.
Deliverable: a property test runs, for 20 seeds, 50 random op batches drawn from a seeded stream
(including invalid ones). After every apply the invariants hold. Undo restores a byte-identical
serialization apart from `revision`. Every refusal has a code, and every op-level refusal has an opIndex. Stale proposals are
refused.

**Step 12 — Edit log, regenerate and replay**
Add the edit records and locators (§8.6), rebinding, and `layer.regenerate` and `layer.setLocked`
(§7.1.4).
Deliverable: tests show that (a) regenerating with no new seed over unchanged lower layers reproduces the layer's entities
(equal apart from the generation part of their ids) and reports every edit as `replayed`;
(b) regenerating with a different seed reports each edit as replayed, rebound or lost, with one flag
per edit; (c) edit-created landmarks keep their ids; (d) the base layer's bytes are unchanged; (e)
the op is refused when a layer at or above the target is locked; and (f) undo of a regenerate
restores the byte-identical model and edit log.

**Step 13 — CLI commands**
Add `generate`, `validate`, `apply`, `ops` and `presets` (§7.7).
Deliverable: an integration test script (`packages/cli/test/cli.test.ts`, using `child_process`)
covers every exit code in §7.7.

**Step 14 — Scale fixture and determinism suite**
Add `test/fixtures/scale.ts`, which builds (in a test, not as a preset) a synthetic 20 km model with
about 200k lots, 60k street edges and 1 000 landmarks, using a grid strategy registered only in tests.
Add `test/determinism.test.ts`, which runs generate in two child processes and compares the bytes.
Deliverable: the targets in §13 are measured and logged. A miss is reported as an open question,
not hidden.

**Checkpoint CP1** — Verify §6.1 points 1–5 by running the commands and record the transcript in
the M1 completion report.

**Step 15 — Contributor docs**
Write `CONTRIBUTING.md` (headers, provenance, determinism rules, how to add a strategy, an op, an
invariant or a migration), `packages/core/README.md` (API overview with links to this doc), and
update `docs/design/README.md` to set M1 to `done`.
Deliverable: the docs exist, and the index is updated.

---

## Section 11 — Extensibility Notes

- **Registries are the extension points:** strategies, presets, operations, invariants and
  migrations. M2/M3 add layers and presets, M4 adds editor ops such as building materialization,
  and later milestones add invariants such as rail curvature.
- **Rail layer:** M3's `{entries, stationHint?, constraints}` interface is an ordinary
  `LayerStrategy` with those `params`. Template rail (W1) and A* rail are two strategies with the
  same `kind: "rail"`, so they are interchangeable.
- **Non-European morphologies (OQ-2):** these become new strategies and `culture` values. Nothing
  in the schema assumes a European form.
- **Large-model encoding:** a future `encoding` field (e.g. delta-encoded integer centimetres) can
  be added through a migration without changing the in-memory model.
- **JSON Schema:** the TS validator is authoritative. A published JSON Schema for the community is
  part of the release work (M4) and must be checked against the same fixtures.
- **Brainstormer notes carried here:** the era-specific layers are plugins over a neutral core, so
  medieval-only users never see railways. Data-model churn after M2 is the #2 project risk, so M2
  feedback on §8 goes through `design-doc-amender` early rather than being worked around.

---

## Section 12 — Stack

Tier: low-bloat. TypeScript wherever code runs in a browser or must be importable, Go for repository
tooling, and no runtime dependencies in M1. Alexey confirmed this list without changes.

- Language (library, CLI): TypeScript, strict, erasable syntax only, ESM — runs in Node and browsers.
- Runtime: Node ≥ 22.18 — the claude.ai sandbox runs Node 22, and built-in type stripping runs the
  tests with no compile step.
- Monorepo: npm workspaces — needs no extra tool.
- Type checking: `tsc --noEmit` — it only checks types and emits nothing.
- Bundling: esbuild — unused by core in M1 apart from the `test:compiled` fallback, and used by M4
  and M5.
- Tests: `node:test` + `node:assert/strict` — no test framework dependency.
- Tooling: Go (current stable), standard library only — one `bwtool` binary.
- CI: GitHub Actions — Node 22 and the current LTS, plus Go stable.

---

## Section 13 — Success Criteria

**Concrete**
- `npm ci && npm run check` (typecheck + tests + detlint + provenance) exits 0 on Node 22.x and LTS.
- `burgwright generate --preset test-hamlet --seed s1 | sha256sum` gives the same hash in two
  separate runs and on two Node versions.
- CP1 §6.1 points 1–5 each have a recorded command and its output in the completion report.
- `burgwright apply` with an op that targets a protected landmark for removal exits 3, and the
  proposal JSON contains `"code":"protected"`.
- Every `.ts`/`.go` file has the §7.6 header (`bwtool provenance` exits 0).
- SIGINT during `generate` exits 130 with no `.tmp` file left.

**Performance targets** (measured by the Step 14 scale fixture on the developer machine; all
[OVERRIDE IF NEEDED])
- Scale model, about 200k lots: `serialize` < 3 s, `parse` + `validate` < 6 s, peak RSS < 2 GB.
- Proposing and applying a single `landmark.move` on the scale model takes < 250 ms (it needs scoped
  invariants and the spatial grid).
- `test-hamlet` generate < 50 ms.

**Behavioural**
- A developer can replace any stub by reading only its header comment and the §4 row.
- The M2 agent can add a new layer strategy and a new entity field without editing
  `packages/core/src` outside the registries, the types and one migration.
- No test passes vacuously: every property test asserts the entity kinds it exercised.
- Roadmap OQ-2, OQ-3 and OQ-5 are verified to remain non-blocking for M1's schema before launch.

---

## Section 14 — Fallback Policy

When this document does not address a situation, the building agent must:
1. Choose the most conservative behavior consistent with the stated goals.
2. Add a `// ASSUMPTION:` comment in the relevant file explaining the decision.
3. Log the decision in `DECISIONS.md`:
   `` `[DATE] [M1] DECISION: <what>. ALTERNATIVE: <what else>. REASON: <why>.` ``
4. Do not halt for reversible decisions.
5. Halt and report to the orchestrator for architectural decisions that cannot be undone without
   significant rework. In M1 these are specifically any change to §7 signatures, §8 entity shapes or
   id format, the PRNG or hash algorithm, the canonical serialization rules, or the regenerate/replay
   semantics.
6. For robustness decisions such as log levels, shutdown timing or input bounds, always apply the more
   defensive choice and flag it [OVERRIDE IF NEEDED]. Never omit a robustness behaviour because this
   document is silent on it.

---

## Section 15 — Web Access Policy

**Search when:**
- Resolving the upstream commits and licenses in build Step 1, using `git ls-remote` and the
  upstream LICENSE files.
- Checking Node 22.x type-stripping behaviour and `node:test` APIs, or TypeScript compiler options
  (`erasableSyntaxOnly`), where training knowledge may be stale.
- An error is clearly specific to a version of Node, TypeScript, esbuild or Go.

**Do not search when:**
- Implementing behaviour described in §2, §7 or §8. This document is the authority.
- Looking for algorithm code to copy. Upstream code is read only from `.upstream/` to understand an
  idea, and is never pasted or translated.
- Making architectural decisions or replacing stubs.

**Decision test:** "Is there something specific I need that isn't in this document and that my
training probably doesn't have accurately?" If yes, search once. If no, don't.
