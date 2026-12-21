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
  landmark, honouring the river if present), and a test-only strategy `test.demolisher` that
  exercises demolition and protection.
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

## Sections 7 and 8

§7 (interface contracts) and §8 (data model) are in `M1-contracts.md`.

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

All M1 cards are done. They are in `archive/M1-section10.md` (history).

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
training data lacks or gets wrong?" If yes, search once. If no, don't.
