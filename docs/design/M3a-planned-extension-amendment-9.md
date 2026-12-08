---
skill: design-doc-amender-v2
applies-to: "M3a-planned-extension.md"
date: "2026-12-08"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M3a Amendment 9: burst share counts streets and squares as filled land

## 1. Change Set
| ID | Change | Kind |
|---|---|---|
| C1 | §6.3 burst share: streets and squares count as filled land; RING_BURST_SHARE stays 0.85. Source: Alexey 2026-12-08 ("Agreed" to the recommendation), after the 27a table gave 0.68–0.83 on every preset × seed (lots-only numerator, streets ≈ 20% of intra-mural land). | cross-cutting: changed data contract (metric definition) |

## 2. Patches
### [C1-a] §6.3 Burst share. Old:
```
- **Burst share** [Amendment 8]: the area of non-demolished lower lots inside the town outline
  (C4, M2 §8.1) that are not `yard` lots, ÷ the outline's area minus water, landmark lots and the
  plaza. The town is **bursting** when the share ≥ `RING_BURST_SHARE` (0.85 [VERIFY]).
```
New:
```
- **Burst share** [Amendments 8, 9]: inside the town outline (C4, M2 §8.1), the area of
  non-demolished lower lots that are not `yard` lots, plus street carriageways, the plaza and other
  squares (union, no double counting), ÷ the outline's area minus water and landmark lots. The town
  is **bursting** when the share ≥ `RING_BURST_SHARE` (0.85 [VERIFY]).
```

## 3. Impact Table
| # | Consumer | Resolution |
|---|---|---|
| 1 | §6.3 walled/open town ring rules | UNAFFECTED: consume "bursting" only. |
| 2 | planned/outline.ts `burstShare` (27a) | UPDATE in card 27b (delta bullet). |
| 3 | 27a table | UNAFFECTED (history); 27b re-reports the share for its seeds. |

## 4. Contradiction Check
None: no other section defines the share.

## 5. Invariant Ledger
| Value | Invariant | Verification |
|---|---|---|
| RING_BURST_SHARE 0.85 | Rings appear only where intra-mural land is nearly full (CP-M3a3 decision 3). | 27b reports the new share per preset × s0–s5; if no seed or every seed bursts, report, don't tune. |

## 6. Re-issue List
- CHANGED Step 27b: add Do bullet "burstShare (planned/outline.ts) per §6.3 Amendment 9; report the share per preset × s0–s5 before using it."

## 7. Downstream Contracts
None.

## 8. Open Questions
None.
