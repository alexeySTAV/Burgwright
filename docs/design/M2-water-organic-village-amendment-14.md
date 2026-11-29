---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-29"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 amendment 14: vendor the fixed polygon-clipping build

Approved by Alexey 2026-11-29; folded.

Alexey, 2026-11-29: upstream polygon-clipping is dormant (last release 0.15.7, 2023-12; last
commit 82b0ac2, 2024-04; `main` still hangs on all three Burgwright fixtures). He fixed the cause
of the hangs on a local branch (`~/opt/polygon-clipping-hang/REPORT.md`). Decision: vendor that
branch, keeping Burgwright's step budget; do not switch to polyclip-ts. An upstream PR is optional
and not waited for.

## Change set

**[C1] Vendored base changes from 0.15.7 to upstream `main` 82b0ac2 + four local commits**
(cross-cutting, changed data contract of FR-01 / §6.9 / §12).

The branch `fix-infinite-loop` of `~/opt/polygon-clipping-hang/polygon-clipping/` at **4da7cb6**
(the commit ids in REPORT.md predate a rebase; the subjects are the same):

| commit | subject | effect |
|---|---|---|
| b0f5db9 | Throw instead of looping forever on an out-of-order sweep line tree | neighbour walk > tree size throws (same bound as amendment 13's cap) |
| 9499ca3 | Add tests for intersections that round next to an endpoint | tests only |
| 34afb4b | Keep the sweep line tree in order when splitting segments | remove before split; consumed segments leave the tree (the root cause) |
| 4da7cb6 | Snap intersections that are within rounding error of an endpoint | computed intersection snaps to an endpoint within ε·max(\|coords\|), strictly inside the split segment |

Upstream's `main` since 0.15.7 adds 82b0ac2, which reads `process.env` for the queue and
sweep-line limits. §6.9 forbids `process.env` reads in the clipper, so the vendored copy fixes
both limits at 1 000 000 (their upstream default).

Rejected: polyclip-ts 0.16.8 (terminates on all fixtures, but 7.7 s on the ring-city fixture
vs 0.54 s with the fix; adds bignumber.js as a runtime dependency); staying on 0.15.7 + budget (the
hangs stay, each one costing a retry and, in two cases so far, a workaround in M3a code).

## Patches

**P1, FR-01.** Old:

> on a **vendored, patched copy of `polygon-clipping@0.15.7`** in
> `packages/layers/vendor/polygon-clipping/` (MIT; its `LICENSE.md` and copyright header kept, the
> patch marked in a header comment and listed in `PROVENANCE.md` as third-party code, not an idea
> source), plus its runtime dependencies `robust-predicates` and `splaytree` pinned exactly as
> 0.15.7 pins them. The only patch is the step budget of §6.9. [Amendment 12] The vendored copy is
> removed again when an upstream release fixes the hangs (orchestrator decision).

New:

> on a **vendored, patched build of polygon-clipping**: upstream `main` at 82b0ac2 (0.15.7 plus
> packaging fixes) with four local commits that fix the sweep-line hangs (branch
> `fix-infinite-loop` at 4da7cb6: b0f5db9, 9499ca3, 34afb4b, 4da7cb6), in
> `packages/layers/vendor/polygon-clipping/` (MIT; its `LICENSE.md` and copyright header kept, the
> base commit, the local commits and the patch marked in a header comment and listed in
> `PROVENANCE.md` as third-party code, not an idea source), plus its runtime dependencies
> `robust-predicates` and `splaytree` pinned exactly (3.0.3, 3.2.3; both satisfy upstream's
> ranges). On top of that build, the only patches are the step budget of §6.9 and fixed queue and
> sweep-line limits (1 000 000 each) in place of upstream's `process.env` read. [Amendment 12,
> Amendment 14] The vendored copy is replaced by an unmodified release if upstream ever ships these
> fixes (orchestrator decision).

**P2, §6.9, bullet 2 (neighbour-walk cap).** Append:

> The fixed build has the same cap (commit b0f5db9, a plain `Error`); the vendored copy keeps one
> cap, throwing `PcBudgetError` (loop `neighbour`). [Amendment 14]

**P3, §6.9, invariant bullet.** Old: `over seeds s0–s2 of every M2 and M3a preset; and on each
recorded hang fixture it trips within 2 s on the dev machine.` New: `over seeds s0–s2 of every M2
and M3a preset, measured on the vendored build in use [Amendment 14]; and a call whose budget is
lowered for the test trips within 2 s on the dev machine.`

**P4, §6.9, hang-fixtures bullet.** Old: `` `geom2.test.ts` asserts that each fixture returns or
throws `PcBudgetError` within 2 s through the raw vendored call, and that geom2's public op on the
same input returns. `` New:

> `geom2.test.ts` asserts that each fixture returns within 2 s through the raw vendored call, with
> an area within 1e-9 relative of a reference area recorded in the fixture (computed once with an
> independent clipper, recorded with its source), and that geom2's public op on the same input
> returns. The budget path is exercised separately: a test-only budget scale (exported like the
> dev count hook, default 1, never read from the environment) set low makes a fixture throw
> `PcBudgetError`, and geom2's public op still returns through its retry ladder. [Amendment 14]

**P5, §12, dependency line.** Old: `` - `polygon-clipping@0.15.7`, vendored with a step-budget
patch (§6.9) [Amendment 12]. `` New: `` - polygon-clipping, vendored: upstream 82b0ac2 + the
four hang fixes of FR-01, with the step-budget patch (§6.9) [Amendment 12, Amendment 14]. ``

**P6, §15 web policy.** Old: `Verifying polygon-clipping 0.15.7's API, its known degenerate-input
issues, or its transitive` New: `Verifying the vendored polygon-clipping's API (upstream 82b0ac2),
its known degenerate-input issues, or its transitive`

**P7, §10.** Add the card in the Re-issue list after Step 23 of M3a's order (it is listed in M2's
§10 after Step 22a).

## Impact table

| Consumer | Resolution |
|---|---|
| FR-01 dependency text | UPDATE (P1) |
| FR-01 "geom2 only caller" (line "polygon-clipping is called only through …") | UNAFFECTED: same entry point. |
| FR-04 `tryOp` retry on `PcBudgetError` / clipper errors | UNAFFECTED: errors keep their types; fewer of them. |
| §5 Dependencies "polygon-clipping only (FR-01)" | UNAFFECTED: still the one boolean library, no new runtime dependency. |
| §6.9 per-call budget bullet | UNAFFECTED: same loops, same error. |
| §6.9 neighbour-walk cap (amendment 13) | UPDATE (P2): two identical caps would be redundant; keep ours for the error type. |
| §6.9 budget invariant | UPDATE (P3): counts are re-measured on the new build; fixtures no longer hang, so the "trips within 2 s" half moves to a test-lowered budget. |
| §6.9 determinism bullet (no `process.env`, no timers) | UPDATE via P1: 82b0ac2's `process.env` read is replaced by constants. The endpoint snap (4da7cb6) is pure float arithmetic, deterministic. |
| §6.9 hang fixtures test | UPDATE (P4): see contradiction check. |
| §11 halt rule "new runtime dependency" | UNAFFECTED: none added; robust-predicates 3.0.3 and splaytree 3.2.3 satisfy ^3.0.2 / ^3.1.0. |
| §12 dependency line | UPDATE (P5) |
| §15 web policy | UPDATE (P6) |
| Output hashes (M2 baseline, culture.test.ts pins, M3a hashes) | UPDATE: the snap commit changes results near endpoints; re-baselined once by the new card. |
| Steps 21, 22 (done) | UNAFFECTED: historical; the new card supersedes Step 21's vendored file, not its tests. |
| M2 Step 22a, Step 23 (pending) | UNAFFECTED: neither touches the vendor dir. Step 23 runs after the new card, on its output. |
| M3a workarounds for clipper hangs (cleanRing in shrinkSafe, chunked unions, 1 mm erosion bands) | UNAFFECTED: still correct with the fixed build; removing them is a separate M3a decision, not this amendment. |
| PROVENANCE.md row, DECISIONS.md | UPDATE: by the card. |

## Contradiction check

One found, resolved. §6.9's fixture test required each recorded hang to "return or throw
`PcBudgetError` within 2 s", and AGENTS.md requires tests to assert that the path under test was
exercised. With the fixed build the fixtures return, so the budget path would no longer be
exercised by any test. P4 splits the two: fixtures assert correct results; a test-lowered budget
asserts the `PcBudgetError` path and the retry ladder.

Paired contracts: the vendored file's header (formula, constants, measured maxima) and §6.9's
invariant must agree; the card re-measures and rewrites the header.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| step-budget constants | ≥ 10× the largest normalised count per loop over s0–s2 of every M2 and M3a preset, on the new build | card re-measures; header updated [VERIFY] |
| queue / sweep-line limits = 1 000 000 | upstream's default; never reached by a terminating call of ours | unchanged from 0.15.7's default |
| reference-area tolerance 1e-9 relative | REPORT.md: fixed build vs polyclip-ts agree to ≤ 1e-14 relative | card records the reference areas |

## Re-issue list

NEW (M2 §10, after Step 22a; dispatched after M3a Step 23):

**Step 22b — Vendor the fixed polygon-clipping build.**  model: sonnet · parallel-ok: no · depends: Step 22a, M3a Step 23 [Amendment 14]
Goal: FR-01's vendored build (upstream 82b0ac2 + the four hang fixes at 4da7cb6) replaces 0.15.7, with §6.9's budget kept; all hashes re-baselined once.
Read: FR-01, §6.9
Files: packages/layers/vendor/polygon-clipping/, packages/layers/src/geom2/boolean.ts (only if the import or error names change), packages/layers/test/geom2.test.ts, packages/layers/test/fixtures/pc-hang/*.json (reference areas), packages/layers/test/culture.test.ts (re-pin), docs/design/M2-hash-baseline.txt, PROVENANCE.md, DECISIONS.md
Do:
- Build the ESM bundle from `~/opt/polygon-clipping-hang/polygon-clipping` at 4da7cb6 (its own `npm run build`; don't change that clone), or start from its `work/builds/final3.esm.js` if that is the same commit. Re-apply the step-budget patch from the current vendored file (every counter, `PcBudgetError`, the count hook); keep one neighbour-walk cap, throwing `PcBudgetError`. Replace the `process.env` read with the fixed 1 000 000 limits. Header: base commit, the four local commits, the patch.
- Re-measure the per-loop maxima over s0–s2 of every M2 and M3a preset with the count hook; set the constants to satisfy §6.9's invariant; record the maxima in the header.
- §6.9 tests: each fixture returns within 2 s with its reference area (compute once with polyclip-ts in a scratch dir outside the repo, as REPORT.md's `check-area.mjs` does; record the value and its source in the fixture; polyclip-ts is not a dependency); the test-only budget scale trips a fixture with `PcBudgetError` and geom2's op still returns.
- PROVENANCE row and one DECISIONS entry (alternatives: polyclip-ts, staying on 0.15.7). Re-pin culture.test.ts; write the new M2 baseline (12 presets × s0–s4) and M3a s0 hashes into the progress entry.
Done-check: detlint rc 0; geom2.test.ts passes; `hash.ts` on 12 M2 presets × s0–s4 and 6 M3a presets × s0–s2, 0 violations, before/after times (expect equal or faster); 3-seed sweeps of every M2 and M3a preset 0 violations. Full 20-seed sweeps: orchestrator.
Out of scope: removing M3a's clipper workarounds; upstreaming the fix.

## Downstream contracts

**M3a-planned-extension.md, §12 stack line** (not Section 0). Old: `only polygon library remains
` `` `polygon-clipping@0.15.7` (vendored with a step budget, C9) `` New: `only polygon library
remains polygon-clipping, vendored (upstream 82b0ac2 + hang fixes, with a step budget, C9)
[M2 Amendment 14]`.

M3a Section 0 C9 ("Every call is bounded by a step budget …") is UNAFFECTED: still true word
for word.

## Open questions

None.
