---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-30"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 1
status: folded
---

# M2 amendment 15 — FR-32: a block is its lots' reach; unplottable slivers leave the block

Approved by Alexey 2026-11-30 (checkpoint question after Step 23e1, option "Accept").

## 1. Change set

| # | Change | Class | Kind |
|---|--------|-------|------|
| C1 | FR-32 as implemented by Step 23e1 (dde53c4, DECISIONS.md "Step 23e1"): (a) a block is the part of its street face within reach of its lots plus the land they enclose; a face with no lot is no block; (b) freed land no lot can take is cut out of the block and becomes street/open margin. | cross-cutting | changed data contract (meaning of "block") + changed invariant (FR-32's "every freed piece goes to a neighbour or a garden") |

## 2. Patches

**P1 — FR-32 (§2), first sentence.**
Old: `- FR-32 [REQUIRED] — Blocks are the faces of the planarized street graph, clipped by water and the
  frame.`
New: `- FR-32 [REQUIRED] — Blocks come from the faces of the planarized street graph, clipped by water and the
  frame; a block is the part of its face within reach of its lots (COVER_REACH_M) plus the land they
  enclose, and a face holding no lot is no block. [Amendment 15]`

**P2 — FR-32 (§2), after "is removed (and its streets per the served rule). [Amendment 12]".**
Insert: ` Freed land no lot can take (mean width under COVER_THIN_M, 0.75 m, or a merge that would overlap
another lot or not be simple) is cut out of the block, splitting it if needed, and becomes street or
open margin. [Amendment 15]`

**P3 — INV-L3 row (§7.4), end of cell.**
Append: ` "Block" is the block as FR-32 defines it (its lots' reach, unplottable slivers cut out). [Amendment 15]`

**P4 — Step 23e1 card header (§10):** append ` · done dde53c4; its rule folded into FR-32 by Amendment 15`.

**P5 — Step 23e2 card (§10), first Do bullet.**
Old: `- Start from Step 23e1's table and hand-back: clear the residual INV-L3 blocks it lists.`
New: `- Start from Step 23e1's table and hand-back: clear the residual INV-L3 blocks it lists (76 over town, walled-town, city, ward-city s0–s2: 12–120 m² slivers not yet cut out, and city s2's whole-face fallback), under FR-32 as Amendment 15 states it.`
Header: append ` [Amendment 15]`.

## 3. Impact table

| Consumer | Resolution |
|----------|-----------|
| FR-32 text | UPDATE (P1, P2) |
| INV-L3 (§7.4) | UPDATE (P3); formula unchanged, measured on the redefined block |
| §6.5.1 step 9 (prune: "land of a removed lot follows FR-32") | UNAFFECTED: defers to FR-32 |
| §6.5.1 step 8 / lane rule | UNAFFECTED: subdivision happens on the face before the reach is taken |
| Gallery meta `lotCover`/`builtCover`/`yardShare` (÷ block area) | UNAFFECTED in meaning; values rise as block area shrinks; Step 23b's baseline records them |
| §6.6 built cover (footprints ÷ block area), Step 23a | UNAFFECTED in meaning; 23a not yet run, tunes against the new blocks |
| Served rule ("its streets per the served rule") | UNAFFECTED: a lot-less face was already removed |
| §13 Shape (compactness) | UNAFFECTED: 23e1 tags gardens beside `informal` lots `informal`; town/city shape tests pass |
| Step 23e1 card | UPDATE (P4), done |
| Step 23e2 card | UPDATE (P5) |
| Steps 23a, 23b cards | UNAFFECTED |
| M3a §0 C4 (FR-32, INV-L3 restated) | Downstream (§6) |
| M3a Step 24 (extends INV-L3 to planned blocks) | UNAFFECTED as a card: it consumes INV-L3 via M3a §0, updated below |

## 4. Contradiction check

Found: FR-32 said "Blocks are the faces" while its covered rule needs every face piece to be
covered by a neighbour or a garden; with (b), the face is no longer entirely block. Resolved by P1:
the block, not the face, is what INV-L3 measures. Paired contract FR-32 ↔ INV-L3 agree after P1–P3.

## 5. Invariant ledger

| Value | Invariant | Verification |
|-------|-----------|--------------|
| COVER_REACH_M = 4 m | Larger than any gap between a lot and its block edge left by subdivision (cut-line snapping ≤ 0.15 m, lot depth rounding), smaller than the shallowest lot depth, so open land beyond the town edge never counts as block | [VERIFY] in 23e2: no INV-L3 block from reach-trim remnants |
| COVER_THIN_M = 0.75 m (mean width; lots.ts) | Below the narrowest plottable strip (well under LOT_DIMS' minimum frontage); a sliver that thin cannot hold a building or a path | [VERIFY] in 23e2 |

## 6. Re-issue list

- CHANGED: Step 23e2 (P5). Dispatch to a fresh agent.
- No DELTA cards: 23c, 23d, 23e1 already implement this rule.

## 7. Downstream contracts

- `M3a-planned-extension.md` §0 C4: apply P1 and P2 to its FR-32 restatement and P3 to its INV-L3
  row, citing "M2 Amendment 15".

## 8. Open questions

None.
