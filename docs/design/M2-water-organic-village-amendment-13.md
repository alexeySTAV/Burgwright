---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-28"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
reissue-count: 0
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 amendment 13: neighbour-walk cap in the clipper guard

Ratifies what M2 Step 21 (7ab2bfa) built beyond §6.9. Approved by Alexey 2026-11-28.

## Change set

**[C1] Neighbour-walk cap** (cross-cutting, changed invariant of §6.9). All three recorded hangs
spin in one loop: the `prevSeg`/`nextSeg` neighbour walk in `SweepLine.process`, where
`tree.prev()`/`tree.next()` cycle because the segment comparator is inconsistent on those inputs.
The per-call budget alone trips the largest fixture (ring-city-s5, n ≈ 34 900) after ≈ 3.5 s,
over §6.9's 2 s. Step 21 also caps each neighbour walk at the sweep-line tree's current size and
throws `PcBudgetError` past it. The cap is exact: `prev()`/`next()` depend only on the node, so a
walk longer than the tree has revisited a node and can never end.

## Patches

§6.9, after the first bullet, insert:

> - Each neighbour walk in the sweep-line step (stepping `prev()`/`next()` from a segment) is
>   also capped at the sweep-line tree's current size; one more step throws `PcBudgetError`
>   (loop `neighbour`). This cap is exact, not tuned: a walk longer than the tree has revisited
>   a node, and since `prev()`/`next()` depend only on the node, it cycles forever. It catches
>   every recorded hang well within the 2 s bound; the per-call budget stays as the guard for the
>   other loops. [Amendment 13]

## Impact table

| Consumer | Resolution |
|---|---|
| §6.9 bullet 1 (per-call budget) | UNAFFECTED: still applies; the cap is an additional, earlier trip. |
| §6.9 invariant (never trips on a finishing call; ≤ 2 s on fixtures) | UNAFFECTED: the cap never trips a terminating walk (exact), and makes the 2 s bound hold. |
| §6.9 determinism bullet | UNAFFECTED: tree size is a pure function of the input. |
| FR-01 / FR-04 (`tryOp` retry on `PcBudgetError`) | UNAFFECTED: same error type. |
| §12 tests | UNAFFECTED: the fixtures' 2 s assertion already covers it (4 / 72 / 332 ms measured). |
| M3a Section 0 C9 ("vendored with a step budget") | UNAFFECTED: wording still true; no restatement of the loop list. |

## Contradiction check

None: the cap only shortens the time to a `PcBudgetError` that the budget would raise anyway.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| neighbour-walk cap = tree size | exact bound on a non-cycling walk | by construction; hashes 66/66 unchanged at 7ab2bfa |

## Re-issue list

None (already implemented in M2 Step 21).

## Downstream contracts

None.
