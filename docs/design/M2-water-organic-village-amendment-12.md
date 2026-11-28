---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-28"
caller-mode: "human"
change-count: 4
cross-cutting-count: 4
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 3
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 amendment 12 — clipper hang guard, despike/intersectConvex fixes, filled town blocks

Approved by Alexey 2026-11-28 at CP-M3a2 ("Agree with everything. Fold the amendments, dispatch").
Questions B4, B5, issue 7 and D1 of the CP-M3a2 batch; hang guard form chosen by Alexey: "patched copy".

## 1. Change Set

```
[B-7] symptom: polygon-clipping loops forever inside one call (M2 Step 14c city s15; M3a Steps 19g
      ring-city s5, 19j haussmann-city s18). No deadline can fire inside a synchronous call.
      → wrong decision: FR-01/§12 "polygon-clipping@0.15.7 pinned, unmodified"; tryOp's retry
        ladder assumes a failing call throws.
      → [C1] CROSS-CUTTING / changed data contract (dependency form; boolean.ts failure model)
[B4] symptom: toPc despikes hole i at threshold i m² (`holes.map(despike)` passes the index);
     M3a Step 19h2 had to reorder holes (holesBySpike) to keep a notch.
      → wrong decision: implementation bug against FR-04 / DECISIONS "rings are despiked".
      → [C2] CROSS-CUTTING / changed invariant (every boolean result with ≥ 2 holes changes; all
        M2 hashes move)
[B5] symptom: geom2 intersectConvex gives a wrong result when a hole crosses the clip box
     (used by shared/lots.ts and shared/replot.ts).
      → [C3] CROSS-CUTTING / changed data contract (intersectConvex result for holed subjects)
[D1] symptom (gallery, Alexey): "every establishment has holes … wastelands". Measured
     (baroque-residenz s3 / haussmann-city s2 town layer): live lots cover 79% / 82% of block
     area; building footprints cover 35% of block area; < 1% of residential lots derive nothing.
      → wrong decisions: (a) FR-32 promises the interior remainder becomes yard/open lots, but
        nothing asserts blocks are covered, and pruning (§6.5.1 step 9) and later lot removals
        leave land in kept blocks that belongs to no lot; (b) §6.6 builds only the front
        min(0.5·depth, 10–16 m) of a 25–60 m core lot, so cores read ⅔ empty; (c) the debug SVG
        draws yard/garden land like bare block.
      → [C4] CROSS-CUTTING / changed invariant (new INV-L3) + changed default (§6.6 densities)
```

## 2. Patches

#### [C1] Hang guard: vendored, budgeted polygon-clipping

**§3 FR-01** Replace:
> and on exactly one runtime dependency, `polygon-clipping@0.15.7` (pinned
>   exactly; MIT, with transitive `robust-predicates` and `splaytree`).

With:
> and on a **vendored, patched copy of `polygon-clipping@0.15.7`** in
> `packages/layers/vendor/polygon-clipping/` (MIT; its `LICENSE.md` and copyright header kept, the
> patch marked in a header comment and listed in `PROVENANCE.md` as third-party code, not an idea
> source), plus its runtime dependencies `robust-predicates` and `splaytree` pinned exactly as
> 0.15.7 pins them. The only patch is the step budget of §6.9. [Amendment 12] The vendored copy is
> removed again when an upstream release fixes the hangs (orchestrator decision).

**§3 FR-04** Replace:
> polygon-clipping is called only through
>   `geom2/boolean.ts`, which re-quantizes its output to the 0.1 m grid and drops slivers under 1 m².

With:
> polygon-clipping is called only through
>   `geom2/boolean.ts`, which re-quantizes its output to the 0.1 m grid and drops slivers under 1 m².
>   Every call is bounded by the step budget (§6.9); a call over budget throws `PcBudgetError`,
>   which `tryOp` treats like any clipper error (next snap/shift). [Amendment 12]

**Insert after §6.8 (new §6.9):**
> ### 6.9 Clipper step budget [Amendment 12]
> - The vendored polygon-clipping counts work in every loop that can fail to terminate on bad
>   input: the sweep-line event loop and the ring-assembly walks (`RingOut` linking, enclosing-ring
>   search). Each `union`/`intersection`/`difference`/`xor` call gets a budget computed from its
>   input size `n` (total input vertices); exceeding it throws `PcBudgetError` (a named `Error`
>   subclass carrying `n` and the loop that tripped).
> - **Invariant:** the budget never trips on a call that would finish: it is ≥ 10× the largest
>   count observed for that loop, normalised by its size term, over seeds s0–s2 of every M2 and
>   M3a preset; and on each recorded hang fixture it trips within 2 s on the dev machine.
>   The formula and constants live in the vendored file's header with the measured maxima
>   [VERIFY].
> - No `process.env` read, no timers, no I/O: the guard is pure and deterministic (browser-safe),
>   so the same input always trips or always passes.
> - Hang fixtures: `packages/layers/test/fixtures/pc-hang/*.json`, each `{source, op, args}` with the
>   exact arguments of a call that hung the unpatched library. `geom2.test.ts` asserts that each
>   fixture returns or throws `PcBudgetError` within 2 s through the raw vendored call, and that
>   geom2's public op on the same input returns.

**§12 Stack** Replace:
> - `polygon-clipping@0.15.7`. Martinez–Rueda sweep-line boolean operations on floats, widely used,
>   MIT. Pinned exactly, and called only from `geom2/boolean.ts`.

With:
> - `polygon-clipping@0.15.7`, vendored with a step-budget patch (§6.9) [Amendment 12].
>   Martinez–Rueda sweep-line boolean operations on floats, widely used, MIT. Called only from
>   `geom2/boolean.ts`.

Rationale: a hang inside a synchronous call cannot be caught from outside; only a counter inside
the loop can turn it into an exception that the existing retry ladder already handles.

#### [C2] toPc despikes every ring at the default threshold

**§3 FR-04** (after the [C1] text) append:
> `toPc` despikes the outer ring and every hole at the same default threshold (`SPIKE_M2`), never at
> a per-hole value. [Amendment 12]

Rationale: the bug made despiking depend on hole order; with it fixed, M3a's `holesBySpike`
workaround is removed (M3a amendment 3).

#### [C3] intersectConvex with holes

**§3 FR-04** (after the [C2] text) append:
> `intersectConvex(subject, convex)` returns exactly `subject ∩ convex` for any subject, including
> holes that cross or touch the convex boundary (a hole crossing it opens the result's outer ring;
> a hole inside stays a hole; a hole outside is dropped). A property test compares it with the
> general `intersection` on random holed subjects (area difference ≤ 0.5 m²). [Amendment 12]

#### [C4] Blocks are covered by lots; town cores are built up

**§3 FR-32** Replace:
> then an interior remainder as `yard`/`open` lots, each with a valid `frontage`.

With:
> then an interior remainder as `yard`/`open` lots, each with a valid `frontage`. Blocks stay
> covered (INV-L3): any step that removes lots from a kept block (pruning, served-street passes,
> re-plotting, dropped slivers) gives the freed land to an adjacent lot of the same block that shares
> its frontage, or, failing that, makes it a `yard` lot tagged `garden=1`; a block left with no lot
> is removed (and its streets per the served rule). [Amendment 12]

**§6.5.1 step 9** Replace:
> Then remove streets that serve no lots [Amendment 7].

With:
> The land of a removed lot follows FR-32 (neighbour or garden; a block left empty is removed).
> [Amendment 12] Then remove streets that serve no lots [Amendment 7].

**§6.6** Replace:
> - **Narrow town lot** (`residential`/`commercial`, width < 14 m):
>   - A front building takes the full lot width, with depth `min(0.5 × lotDepth, U[10, 16])` m, so
>     neighbours share party walls and form terraces.
>   - It has a rear wing with probability 0.4, 40–60% of the width.
> - **Wide lot, no `wealth` tag or wealth < `WEALTH_MERCHANT`:** a detached house set back 2–6 m from
>   the frontage, with an optional outbuilding.

With:
> - **Narrow town lot** (`residential`/`commercial`, width < 14 m):
>   - A front building takes the full lot width, with depth `min(0.6 × lotDepth, U[10, 16])` m, so
>     neighbours share party walls and form terraces.
>   - It has a rear wing, 40–60% of the width, with probability `REAR_WING_P` (core 0.7, else 0.4).
>   - A lot deeper than `BACKHOUSE_MIN_DEPTH_M` (30) in a core district gets, with probability
>     `BACKHOUSE_P` (0.6), a rear building (Hinterhaus) on 60–100% of the width, depth U[6, 10] m,
>     at the back of the lot, leaving a court ≥ 4 m deep behind the front building. [Amendment 12]
> - **Wide lot, no `wealth` tag or wealth < `WEALTH_MERCHANT`:** in a core district, a front range on
>   the full width, depth U[9, 14] m, with an optional rear outbuilding (closed street frontage);
>   elsewhere a detached house set back 2–6 m from the frontage, with an optional outbuilding.
>   [Amendment 12]
> - **Built cover** [Amendment 12]: over core districts, building footprints cover 50–70% of block
>   area (median over 5 seeds of `town`, `walled-town`, `city`, `ward-city`); over suburb districts
>   25–45%. These ranges are the invariant the constants above serve [VERIFY: Nolli 1748, Merian
>   town views, 19th-c. cadastral plans]; tune the constants, not the ranges.

**§7.4** Insert row after INV-L2:
> | INV-L3 | Each non-demolished block is covered by its lots: block area minus the union of its lots that are non-demolished or were demolished by another layer ≤ max(5 m², 1% of the block area); a non-demolished block with no such lot is a violation. [Amendment 12] |

**§3 FR-82** Replace:
> It also has
>   a scale bar and the preset and seed. [Amendment 7]

With:
> It also has
>   a scale bar and the preset and seed. [Amendment 7] `yard` lots are drawn as gardens (a green
>   fill distinct from `open`/park), so remaining unbuilt land reads as intentional. Each map's
>   `.meta.json` carries, per layer, `lotCover` (lot area ÷ block area), `builtCover` (footprint
>   area ÷ block area) and `yardShare` (yard lot area ÷ block area); `index.html` shows them under
>   each map. A dev script `scripts/cover.ts <preset> <seed>` prints the same numbers. [Amendment 12]

**§13 Concrete** Insert after "Lot-count accuracy…":
> - Built cover [Amendment 12]: §6.6's ranges hold (5 seeds of `town`, `walled-town`, `city`,
>   `ward-city`); INV-L3 holds in every sweep run. The test asserts it measured ≥ 1 core district.

## 3. Impact Table

#### [C1] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-01 dependency | UPDATE | vendored copy (patch above) |
| FR-04 boolean.ts contract | UPDATE | budget error is a clipper error (patch above) |
| §12 Stack | UPDATE | patch above |
| §5 Dependencies "polygon-clipping only (FR-01)" | UNAFFECTED | still the one boolean library; vendoring is recorded in DECISIONS.md by the card |
| §15 web policy (verify 0.15.7 issues) | UNAFFECTED | still applies to the vendored copy |
| Step 14c `tryOp` SNAPS/SHIFTS ladder | UNAFFECTED | ladder unchanged; budget only turns its hangs into throws |
| Output hashes | UNAFFECTED (asserted) | a call that finished before finishes identically (budget ≥ 10× observed) |
| M3a §12 "only runtime dependency remains polygon-clipping@0.15.7, through geom2/boolean.ts" | UPDATE (downstream, M3a amendment 3) | wording follows FR-01 |
| §10 | UPDATE | NEW Step 21 |

#### [C2] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-04 | UPDATE | patch above |
| DECISIONS "rings are despiked" | UNAFFECTED | the decision stands; the code didn't follow it |
| §13 hash criteria (Node 22 = 26; culture.test pins) | UPDATE (by card) | re-pin once; M3a re-baselines its M2-hash check to the new commit |
| M3a Step 19h2 `holesBySpike` | UPDATE (downstream, M3a amendment 3 card) | removed |
| §10 | UPDATE | NEW Step 22 |

#### [C3] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| shared/lots.ts, shared/replot.ts callers | UNAFFECTED (contract) | they assumed the correct result; outputs may change → re-pin in Step 22 |
| Step 17f3 note "re-cut with intersectConvex" | UNAFFECTED | historical card |
| §10 | UPDATE | NEW Step 22 (same card as C2: one re-baseline) |

#### [C4] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-32 | UPDATE | patch above |
| §6.5.1 step 9 prune | UPDATE | patch above |
| §6.5.1 step 9 served-street rule ("served if a kept lot with derived buildings touches…") | UNAFFECTED | garden lots derive no building, so they never make a street "served"; unchanged meaning |
| §6.6 narrow/wide lot cases | UPDATE | patch above |
| §6.6 merchant / courtyard / farmstead cases | UNAFFECTED | already fill their lots; villages have no core districts |
| §6.6 "No buildings on open or yard lots" | UNAFFECTED | gardens are `yard` |
| FR-40 summary | UNAFFECTED | still row houses with rear wings, detached houses, farmsteads; §6.6 holds the detail |
| §7.4 invariants | UPDATE | INV-L3 |
| FR-38 districts "never … empty land" | UNAFFECTED | districts hug lots; garden lots are lots, so a district may now include gardens — intended |
| §8.2 size model / lot-count accuracy | UNAFFECTED | lot count unchanged: freed land goes to neighbours or gardens, which are not residential lots |
| §13 Shape (compactness over core lots) | UNAFFECTED | garden lots are `yard`, excluded like before (compactness counts core lots); verify in card |
| §13 Served streets | UNAFFECTED | see served-street row |
| FR-82 debug SVG / gallery | UPDATE | patch above |
| §13 Concrete | UPDATE | built cover criterion |
| M3a C4 (FR-32), C5 (7.4 table), C6 (§6.6) restatements | UPDATE (downstream) | §7 below |
| §10 | UPDATE | NEW Step 23 |

## 4. Contradiction Check

Paired: INV-L3 (blocks covered) ↔ M3a §6.2 step 4 demolition (planned layer demolishes lower lots
but may leave the lower block live).
  Verdict: CONFLICT if INV-L3 counted only live lots. Resolution: lots demolished by *another*
  layer still count as cover (patch text), so a higher layer's demolition never trips INV-L3; the
  higher layer answers for that land through its own invariants.

Paired: §6.6 "No buildings on yard lots" ↔ D1 "no wasteland".
  Verdict: CONFLICT only visually. Resolution: gardens stay `yard` (no buildings) but are drawn
  as gardens and capped indirectly by the built-cover ranges.

Value coherence: REAR_WING_P, BACKHOUSE_P, BACKHOUSE_MIN_DEPTH_M and the front-depth factor all serve
the one built-cover range; no other invariant reads them.

## 5. Invariant Ledger

| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| clipper step budget | never trips on a finishing call (≥ 10× max over s0–s2 of every preset); trips ≤ 2 s on every hang fixture | measured by Step 21 | [VERIFY] |
| INV-L3 tolerance | above quantization/sliver loss (0.1 m grid, 1 m² slivers) on real blocks, far below a missing lot (≥ 100 m²) | max(5 m², 1%) | [VERIFY] Step 23 |
| core built cover | 50–70% of block area (pre-industrial European cores) | range | [VERIFY] |
| suburb built cover | 25–45% | range | [VERIFY] |
| front depth factor | front range never more than 0.6 of the lot so a rear court remains | 0.6 | [VERIFY] |
| REAR_WING_P core / BACKHOUSE_P / BACKHOUSE_MIN_DEPTH_M | together reach the core range | 0.7 / 0.6 / 30 m | [VERIFY] |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 21 — Bound every polygon-clipping call | NEW | — | [C1] |
| Step 22 — Despike every ring alike; intersectConvex with holes | NEW | — | [C2], [C3] |
| Step 23 — Covered blocks and built-up cores | NEW | — | [C4] |

**Step 21 — Bound every polygon-clipping call.**  model: opus · parallel-ok: yes (with M3a Step 21) · depends: — [Amendment 12]
Goal: no polygon-clipping call can loop forever; every recorded hang becomes a `PcBudgetError` that geom2's retry ladder absorbs; output hashes unchanged.
Read: FR-01, FR-04, §6.9, §12
Files: packages/layers/vendor/polygon-clipping/ (new), packages/layers/package.json, package-lock.json, packages/layers/src/geom2/boolean.ts, packages/layers/test/geom2.test.ts, packages/layers/test/fixtures/pc-hang/ (new), packages/layers/scripts/ (a dev capture script), PROVENANCE.md, DECISIONS.md
Do:
- Vendor `node_modules/polygon-clipping/dist/polygon-clipping.esm.js` (+ `.d.ts`, `LICENSE.md`) unchanged first, switch boolean.ts's import to it, keep `robust-predicates`/`splaytree` as exact-pinned deps; confirm hashes unchanged (commit this alone).
- Fixtures. (a) `city-s15`: `.test-build/prof/last.json` holds `[pa, pb]` for `pc.difference(pa, ...pb)`; snapped to 1e-4 (`Math.round(v/k)*k`) it hangs the stock library (raw: throws "Unable to find segment"). (b) `ring-city-s5`: at commit `87f9d94^`, `hash.ts ring-city s5` hangs in area.ts shrinkO (Step 19g). (c) `haussmann-city-s18`: at `a6fbe0c^` the hole grow in shrinkSafe hangs (Step 19j; `scripts/x19h-cache.ts` exists there). Capture (b)/(c) in a temporary git worktree (outside the repo tree, with its own node_modules copy) whose `node_modules/polygon-clipping` dist is wrapped to write each call's op and arguments to a file before calling; run with `timeout`; the last record is the hang. Store each fixture as `{source, op, args}` JSON.
- In each fixture, find the loop that spins (sweep loop vs ring walks) and record it in the vendored header comment; add counters there and in every other unbounded loop of that kind, throwing `PcBudgetError` per §6.9.
- Measure per-loop maxima over s0–s2 of every M2 and M3a preset with counting enabled (a dev-only hook, off in production), set the budget per §6.9's invariant, and note the numbers in the header.
- boolean.ts: `PcBudgetError` goes down the same path as other clipper errors in `tryOp`. Tests per §6.9.
- PROVENANCE.md (third-party vendored, MIT, patch summary), DECISIONS.md entry (vendoring; alternatives: input-cleanup only, worker watchdog — rejected by Alexey 2026-11-28).
Done-check: `node --test packages/layers/test/geom2.test.ts` passes, each fixture ≤ 2 s; `npm run detlint` rc 0; M2 hashes (12 presets × s0–s4) and M3a gallery seeds s0 of every preset identical to a5405bb. Full 20-seed sweeps: orchestrator, after hand-back. Copy the three fixture files to `~/opt/polygon-clipping-hang/fixtures/` (that directory exists; write only into `fixtures/`).
Out of scope: changing the SNAPS/SHIFTS ladder, despike, any output change.

**Step 22 — Despike every ring alike; intersectConvex with holes.**  model: sonnet · parallel-ok: no · depends: Step 21 [Amendment 12]
Goal: FR-04's despike and intersectConvex contracts hold; all hashes re-baselined once.
Read: FR-04
Files: packages/layers/src/geom2/boolean.ts, packages/layers/test/geom2.test.ts, packages/layers/test/culture.test.ts (re-pin), DECISIONS.md
Do:
- `toPc`: `(p.holes ?? []).map((h) => despike(h))`; unit test: a notched hole keeps its notch at any index.
- `intersectConvex`: correct for holes crossing/touching the clip boundary; the property test of FR-04 (≥ 200 random holed subjects, assert it hit crossing holes).
- Re-pin culture.test.ts; record the new M2 hashes (12 presets × s0–s4) in the progress entry as the new M2 baseline.
Done-check: geom2.test.ts passes; detlint rc 0; 3-seed sweeps (`BURGWRIGHT_SWEEP_SEEDS=3`) of every M2 and M3a preset 0 violations; record the M2 hash baseline commit. Full 20-seed sweeps: orchestrator.
Out of scope: M3a's `holesBySpike` (M3a Step 23 removes it); fromPc's default.

**Step 23 — Covered blocks and built-up cores.**  model: opus · parallel-ok: no · depends: Step 22 [Amendment 12]
Goal: INV-L3 holds everywhere; core and suburb built cover sit in §6.6's ranges; the gallery shows gardens and the cover numbers.
Read: FR-32, §6.5.1 step 9, §6.6, §7.4, FR-82, §13 (Built cover, Shape, Served streets)
Files: packages/layers/src/shared/{lots,town,replot}.ts, packages/layers/src/strategies/*.ts (only where lots are removed), packages/layers/src/invariants/ (INV-L3), packages/layers/src/tuning.ts, packages/core/src/derive/, packages/layers/scripts/{debug-svg,gallery,cover}.ts, packages/layers/test/*.ts, DECISIONS.md
Do:
- `scripts/cover.ts` first; measure town, walled-town, city, ward-city s0–s4 before changing anything (baroque-residenz s3 town measured 79% lot cover, 35% built cover).
- Find every place block land is lost (prune, served passes, replot slivers, dropped pieces) and apply FR-32's rule; register INV-L3 (scoped mode).
- §6.6 changes; tune the constants to the built-cover ranges; built-cover test per §13.
- debug SVG gardens + meta/index cover numbers (FR-82); M3a's gallery uses the same script, keep `--set m3a` working.
- Re-pin hashes; record the new M2 baseline.
Done-check: detlint rc 0; 3-seed sweeps of every M2 and M3a preset 0 violations (INV-L3 included; full 20-seed sweeps: orchestrator); built-cover test passes; `node scripts/gallery.ts --presets town,city --seeds 1 --no-index` renders gardens and meta cover fields.
Out of scope: planned-layer lots and derivation (M3a amendment 3).

## 7. Downstream Contracts

**M3a-planned-extension.md — Section 0 C4 (FR-32), C5 (7.4 table), C6 (§6.6), §12 (dependency wording)**
Replace C4's FR-32 text, C5's §7.4 table and C6's narrow/wide-lot bullets with the amended text of
this doc verbatim (patch [C4]); add a C9 restating §6.9's `PcBudgetError` and FR-04's despike and
intersectConvex sentences. Affects M3a cards: Step 23 (holesBySpike removal), Steps 24–25 (yard
lots, INV-L3).

## 8. Open Questions

None.
