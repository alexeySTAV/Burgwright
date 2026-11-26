---
doc: M3a-planned-extension.md
amendment: 2
date: 2026-11-26
source: Step 19 hand-back (haussmann-city s2 has 443 planned lots for 200 000 planned people)
status: folded (orchestrator, under Alexey's standing "assume the reasonable option"; shown at CP-M3a2)
---

# M3a amendment 2: infill of large empty town blocks

## 1. Change set

| # | Change | Class |
|---|---|---|
| B1 | A kept lower block with a large empty interior is taken over by the planned layer: the block is demolished, its non-landmark lots are re-emitted as copies, and the empty land joins `E`. | changed protocol (§6.2 step 4) |
| B2 | A planned layer that ends below 50% of its residential target logs at WARN, so a shortfall can't pass silently. | changed protocol (§6.5) |
| B3 | Silent piece loss in the polygon boolean (`fromPc` drops pieces with touching holes) | not changed here; open question at CP-M3a2 (it would change M2 output hashes) |

Cause: M2 builds 21–92 ha core blocks whose lots line only their edges. The empty land inside them is not `O`, but it is a "kept lower block", so §6.2 step 3 can't fill it and INV-L2 forbids planned lots in it. On haussmann-city s2 this land is most of what lies inside the ring.

## 2. Patches (folded)

- **Header:** amendments list gains `[2](M3a-planned-extension-amendment-2.md) (2026-11-26, infill of empty town blocks; folded in)`.
- **§6.2 step 4, appended:** "**Infill.** A non-demolished lower block (any lower layer) whose *interior* (the block minus its lots grown by 8 m, minus landmark lots + 5 m) contains a dry, gentle (≤ 10%) piece ≥ 2 ha inside the ring line or touching `E`, and which holds no landmark lot, is demolished (reason `planned-infill`). Each of its non-demolished lots is demolished and re-emitted in the planned layer with the same polygon, use and tags, plus `from=<old id>` (re-emitted lots count toward neither the planned target nor the planned density; INV-04 is unaffected because landmark blocks are not eligible). The interior pieces ≥ 2 ha join `E`, and the block's area takes part in the planned blocks of §6.5 like any other part of `E`. A block holding a landmark lot is logged at INFO and kept."
- **§6.5, appended to the pruning bullet:** "If the planned residential count ends below 50% of the target, log at WARN with the target, the count and the area of `E`."

## 3. Impact table

| Consumer | Resolution |
|---|---|
| §6.2 step 3 hole rule ("not a kept lower block") | UNAFFECTED: an infilled block is no longer kept |
| INV-L1, INV-L2 | UPDATE (by card): re-emitted lots must lie inside the planned blocks; Step 19b asserts it |
| INV-04 (protected entities) | UNAFFECTED: landmark blocks are not eligible |
| §6.5 served streets, INV-P5 | UNAFFECTED: lower edges keep §6.2 step 4 |
| M2 contracts | UNAFFECTED: the planned layer only demolishes and re-emits, as percées already do |
| Steps 1–19a | UNAFFECTED; new card 19b |

## 4. Re-issue list

NEW **Step 19b** (opus), after Step 19a. CP-M3a2 then follows.

## 4b. Follow-up (Step 19b hand-back)

B1 is widened: blocks that hold a landmark lot are also eligible. Most empty interiors on haussmann-city s5 sit in such blocks. The landmark lot stays live in its lower layer and keeps its (now demolished) block reference; INV-01 checks only that the reference exists, and INV-L2 measures the lot against the block polygon. NEW card **Step 19c**.

## 5. Open questions (CP-M3a2)

- B3: should the polygon boolean stop dropping pieces silently by default (with a warning)? This changes M2 outputs, so it needs Alexey and a hash re-baseline.
- B1 was taken under the standing instruction. Alexey confirms or reverts it at CP-M3a2.
