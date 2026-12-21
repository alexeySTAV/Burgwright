# M1 §10 — done cards

History only. Agents never read this file to implement.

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
