---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-19"
caller-mode: "human (decision given; owner away, no interview)"
change-count: 3
cross-cutting-count: 3
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
ready-to-apply: true
status: folded
---

# M2 — Amendment 2 (town Shape thresholds after card 11b-1)

Source: card 11b-1's hand-back (commit f96bbd7, DECISIONS 2026-11-19 "11b-1 compactness"). Alexey
accepted the relaxed thresholds on 2026-11-19 ("Let's accept the relaxed checks"). **Folded into the
doc**; this file is the audit trail.

## 1. Change set
```
[C1] CROSS-CUTTING / changed invariant — §13 Shape town thresholds become sweep medians with per-seed
     floors, and the city has its own lower core median. Before: per-seed core ≥ 0.80, overall ≥ 0.60.
[C2] CROSS-CUTTING / changed data contract — overall compactness is measured over formal lots only
     (informal/shanty lots excluded); the suburb-arm test tolerance is 0.55 × nominal R_core + 40 m
     (generation cap stays 0.5 × R_core).
[C3] CROSS-CUTTING / changed lifecycle — §6.5.1 growth re-seeds until no pass adds streets (≤ 30
     passes); lot selection drops sparse lots and re-selects; suburbs stay within 0.5 × R_core of a
     core lot; the shantytown starts just outside the envelope (FR-37: "beyond the suburbs" → "outside
     the envelope, along the approach roads").
```

## 2. Patches
- P1 §13 Shape: replace the town compactness clause with the medians/floors table (see doc §13).
- P2 §6.5.1 step 5: add re-seeding (≤ 30 passes while a pass adds streets).
- P3 §6.5.1 step 6: suburb lots within 0.5 × R_core of a selected core lot; selection smoothing
  (lots with < `SPARSE_NEIGHBOURS` (10) kept neighbours within 50 m are dropped, re-selected ≤ 6×).
- P4 FR-37 and §2 item 7: shantytown starts just outside the envelope, along approach roads.
- P5 §10 card 11b-1 Do line: thresholds per §13 (amendment 2).

## 3. Impact table
| Consumer | Resolution |
|---|---|
| §13 Shape | UPDATE (P1) |
| FR-84 | UNAFFECTED — names the metrics, cites §13 for values |
| §6.5.1 steps 4–6, 10 | UPDATE (P2, P3); step 4 envelope unchanged |
| FR-37, §2 item 7 | UPDATE (P4) |
| `tuning.ts` SUBURB_SHARE / SUBURB_ARM_RCORE | UNAFFECTED — generation caps unchanged |
| Card 11b-1 | UPDATE text only (P5); already implemented this way — no re-issue |
| Card 11b-2 (villages) | UNAFFECTED — village knot threshold stays per-seed ≥ 0.60 |
| Card 12 (wards) | UNAFFECTED — dispatched on these thresholds (TOWN_* for ward-town, CITY_* for ward-city) |
| Cards 13–15 | UNAFFECTED |

## 4. Contradiction check
FR-37 ("beyond the suburbs") vs the implemented shantytown start (just outside the envelope): resolved by P4.
Generation arm cap (0.5 × R_core, actual) vs test limit (0.55 × nominal R_core + 40 m): not a
contradiction — the test tolerates the noisy envelope and the nominal-vs-actual R_core difference.

## 5. Invariant ledger
- Town medians 0.80 / 0.60: the typical town is as compact as amendment 1 asked. Floors 0.65 / 0.55:
  no single seed sprawls (11b-1 measured 0.75–0.90 core). [VERIFY by sweep]
- City median core 0.70: coast, river and castle cut the outline; measured 0.70–0.85. [VERIFY]
- Floors measured on the largest bank only; other banks recorded.

## 6. Re-issue list
None. 11b-1 is implemented as amended; card 12 is already running on these thresholds.

## 7. Downstream contracts
None. No other doc restates §13 or §6.5.1 (M3/M4 not drafted).

## 8. Open questions
None.
