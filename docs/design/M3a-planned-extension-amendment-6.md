---
skill: design-doc-amender
applies-to: "M3a-planned-extension.md"
date: "2026-12-03"
caller-mode: "human"
change-count: 3
cross-cutting-count: 0
contradictions-found: 0
open-questions-count: 0
reissue-count: 0
downstream-docs-count: 0
status: folded
---

# M3a amendment 6: ratify Steps 21n, 21o, 21p (DECISIONS 2026-12-02)

Alexey confirmed all three rules on 2026-12-03. All are already implemented; no card.

[C1] PURELY-ADDITIVE (§6.8): when no percée candidate for a target is admissible, a wider search
runs (more end junctions, more bend positions/offsets, still ≤ 15°), same rejection rules and score,
marked in stats (Step 21n).
[C2] PURELY-ADDITIVE (§6.5): inserted lanes treat kept lower streets and bridges like standing
walls — dead end instead of a snap across, cut back `LANE_WALL_CLEAR_M` short (Step 21o).
[C3] PURELY-ADDITIVE (§6.5): the 0.3 m corridor clearance applies from `PERCEE_WIDTH_M` (24 m) up,
percées included (Step 21p).

Patches: §6.5 and §6.8 insertions marked [Amendment 6]. Impact: code matches; INV-P4, INV-L3
unaffected. Re-issue: none. Downstream: none.
