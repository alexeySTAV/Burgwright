---
skill: design-doc-amender
applies-to: "M1-headless-core.md"
date: "2026-11-14"
caller-mode: "human"
change-count: 2
cross-cutting-count: 2
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
ready-to-apply: true
---

# M1 Headless Core — Amendment 2

Source: the M1 amendment-1 implementation report. Alexey approved both changes on 2026-11-14. As in
amendment 1, schema v1 is changed in place, with no migration.

## 1. Change Set

```
[C1] CROSS-CUTTING / changed invariant — a crossing edge MUST cross the water body it names.
     Amendment 1's "may enter" was a wording error; the original M1 text said "cross exactly".
[C2] CROSS-CUTTING / changed invariant — a ford or ferry edge must start and end at `landing` nodes.
```

## 2. Patches

#### [C1] Crossing edges must cross

**§7.5 INV-05**
Replace:
> Exception: an edge with a `crossing` may enter exactly the water body named in `crossing.over`, and
> no other,

With:
> Exception: an edge with a `crossing` must enter the interior of the water body named in
> `crossing.over`, and no other water body. Both of its end nodes lie outside every water interior.

#### [C2] Ford and ferry landings

**§7.5 INV-08** — append:
> Both end nodes of a street edge whose `crossing.type` is `ford` or `ferry` have `type: "landing"`.
> A `landing` node is an end node of at least one ford or ferry edge. Bridge ends may be
> `bridgeHead`, but they don't have to be.

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.5 INV-05 (C1) | UPDATE | patched |
| §8.4 Crossing rules | UNAFFECTED | water-type table and ford width unchanged |
| test.hamlet river bridge (C1) | UNAFFECTED | its bridge already spans the river; re-verified by the existing seed sweep |
| crossings.test.ts (C1) | UPDATE | implementation: add a refused case for a bridge that never touches its water, and for a crossing edge whose end node is in the water |
| §7.5 INV-08 (C2) | UPDATE | patched |
| §8.4 StreetNode `landing` (C2) | UNAFFECTED | it already says "bank end of a ford or ferry"; the invariant now enforces that |
| crossings.test.ts ford/ferry fixtures (C2) | UPDATE | implementation: give their end nodes `landing`; add refused cases (a ferry ending at a junction, an orphan landing) |
| INV-07 connectivity | UNAFFECTED | node types play no part in connectivity |
| Scoped invariant mode | UPDATE | implementation: INV-08's new clause is triggered by changes to both street nodes and street edges |

## 4. Contradiction Check

Paired: INV-05 says end nodes lie outside water; INV-08 says ferry ends are landings. Both hold:
landings sit on the bank. A boundary point is not in the interior, so it passes INV-05. No conflict.

## 5. Invariant Ledger

No tunable values touched.

## 6. Open Questions

None.
