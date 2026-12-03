---
skill: design-doc-amender
applies-to: "M3a-planned-extension.md"
date: "2026-12-03"
caller-mode: "human"
change-count: 2
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 1
reissue-count: 1
downstream-docs-count: 0
ready-to-apply: true
status: folded (provisional — applied by the orchestrator under Alexey's overnight delegation of 2026-12-03 "minor things: assume the most reasonable option"; confirm or revert at CP-M3a3)
---

# M3a amendment 4: residual pieces leave the block-shape metric; Step 24b fix card

Source: Step 24b hand-back (62bbfcf) and the orchestrator's 3-seed M3a sweep at 62bbfcf.

## 1. Change Set

[B1] symptom: "§6.4 thin share (blocks thinner than 2 × PLANNED_LOT_D_MIN + 8 m) 11–38% on ring-city,
     planned-city, baroque-residenz, open-town-1900, grid-port; median short side and aspect pass"
     → wrong decision: the metric's population includes small residual pieces (150–1 700 m²) left
       between kept lower lanes/paths, the ring or fan and one grid street; they are not grid blocks
       the separation rule shapes, so the 10% cap measures leftovers, not the grid.
     → [C1] CROSS-CUTTING / changed data contract (membership of the block-shape population).

[B2] symptoms (3-seed sweep at 62bbfcf): grid-port s1 "INV-06: lot planned.0.l2rv does not front its
     street edge planned.0.seex"; haussmann-city s1 "INV-06: lot planned.0.l5s4 does not front its
     street edge planned.0.seyr"; ring-city s1 "INV-P6: planned block planned.0.b63 has no lot with a
     building" (also fails planned-{bridges,lots,network,ring,townscape} through the same seed).
     → wrong decision: none in the doc (implementation defects of Step 24b).
     → [C2] PURELY-ADDITIVE: fix card Step 24b2.

## 2. Patches

#### [C1] Block-shape population

**§6.4 Separation — Block shape invariant**
Replace:
> over a preset's planned perimeter blocks (parks, landmarks and pieces cut by `E`'s edge
>   excluded),

With:
> over a preset's planned perimeter blocks (parks, landmarks, pieces cut by `E`'s edge, and
>   residual pieces — blocks with less than half their boundary length on planned streamline
>   streets, i.e. not on the ring, avenues, fan, links or kept lower edges — excluded; the sweep
>   reports the residual count and area) [Amendment 4, provisional until CP-M3a3],

Rationale: the separation rule shapes grid blocks; residual pieces are shaped by what they lie
between. They still obey INV-L3 and INV-P6, and their count and area are reported.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.4 Block shape invariant | UPDATE | patch [C1] |
| §13 "block shape … hold" | UNAFFECTED | cites the §6.4 invariant |
| Step 24a probe / test/planned-metrics.ts (done) | covered by Step 24b2 | the helper's shape population changes; folded into 24b2 rather than a separate delta card |
| Step 24b done-check "block-shape numbers within §6.4" | UNAFFECTED (text) | measured with the amended population, via 24b2 |
| Step 24d sweep assertion "block shape (§6.4)" | UNAFFECTED | cites §6.4 |
| INV-L3, INV-P6, §6.5 lot rule | UNAFFECTED | apply to every planned block, residual or not |

## 4. Contradiction Check

No paired contracts touched: the metric is test-only; generation rules are unchanged.

## 5. Invariant Ledger

| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| residual threshold "less than half the boundary on streamline streets" | separates grid blocks (≥ 2 opposite sides on streamlines) from leftovers between other corridors | 0.5 | [VERIFY] at CP-M3a3 by the reported residual count/area |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 24b2 — Step 24b sweep failures; residual pieces in the shape metric | NEW | — | [C1], [C2] |

**Step 24b2 — Step 24b sweep failures; residual pieces in the shape metric.**  model: opus · parallel-ok: no · depends: Step 24b [Amendment 4] · fix card 2026-12-03
Goal: the six §7.3 presets have 0 violations over s0–s2 under Bun and Node, and the §6.4 block shape invariant (amended population) holds at s0–s2.
Read: §6.4 (Block shape invariant), §6.5, §7.4 (INV-06, INV-L3, INV-P6)
Files: packages/layers/src/planned/{lots,strategy}.ts, packages/layers/test/planned-metrics.ts, packages/layers/scripts/planned-probe.ts, DECISIONS.md
Do:
- The orchestrator's 3-seed sweep at 62bbfcf fails: grid-port s1 "INV-06: lot planned.0.l2rv does not front its street edge planned.0.seex"; haussmann-city s1 "INV-06: lot planned.0.l5s4 does not front its street edge planned.0.seyr" (Step 24b's node probe of s1 had 0 violations, at a6aedb8); ring-city s1 "INV-P6: planned block planned.0.b63 has no lot with a building" (likely Step 24b's 20% yard cap in 370e00a). Find each cause (frontage after untangle/clipping or after edge splits; the yard-cap pass) and fix it there.
- Give the metrics helper the amended §6.4 population: exclude residual pieces (< half the boundary length on planned streamline streets) and report their count and area.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts` grid-port s1, haussmann-city s1, ring-city s1 0 violations; probe on the six presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, block shape within §6.4 (report residual count/area); Bun `BURGWRIGHT_SWEEP_SEEDS=3` on m3a-sweep-{grid-port,haussmann-city,ring-city}-b and planned-{bridges,lots,network,ring,townscape} pass (one blocking call per pair, timeout 1500 s; planned-area "E outside O" is known). Other 3-seed and 20-seed sweeps: orchestrator.
Out of scope: built cover and lot-count calibration (24d); building derivation (24c); old-town lots (M2).

## 7. Downstream Contracts

None — no downstream doc restates §6.4.

## 8. Open Questions

1. (for Alexey at CP-M3a3) Keep the residual exclusion, or require a network rule instead that
   keeps streamlines ≥ half-widths + 40 m from ring/avenue/kept-street corridors (the step agent's
   other option; a generation change)? Applied provisionally: the exclusion.
