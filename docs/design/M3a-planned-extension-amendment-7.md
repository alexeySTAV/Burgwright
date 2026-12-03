---
skill: design-doc-amender
applies-to: "M3a-planned-extension.md"
date: "2026-12-03"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
status: folded (orchestrator, under Alexey's 2026-12-03 mandate to continue autonomously; corrects amendment 5's own wording)
---

# M3a amendment 7: corridor-separation exemption only for corridor-seeded streamlines

Source: Step 25b hand-back (a588f08). Thin share after 25b: ring-city 12.5%, planned-city 19.4%.

[C1] CROSS-CUTTING / changed invariant (§6.4 Streamlines). Amendment 5 exempted every streamline's
first `CORRIDOR_SEP_M` of travel, to resolve its conflict with seeds placed on ring/avenue nodes.
Applied to all seeds, it lets short streamlines seeded inside the corridor strip run parallel to the
ring and cut ~33 m blocks. The exemption now applies only to streamlines seeded on a ring, avenue or
fan node, which is the case the conflict concerned.

Patch: §6.4 Streamlines, "tested only after the first `CORRIDOR_SEP_M` of travel from the
streamline's seed" → "for a streamline seeded on a ring, avenue or fan node, tested only after its
first `CORRIDOR_SEP_M` of travel; every other streamline from its seed on".

Impact: amendment 5's contradiction resolution still holds (corridor-seeded lines keep the
exemption). Block shape invariant, lots, cover: unaffected in text. Step 25c now depends on 25b2.
Re-issue: Step 25b2 (NEW). Downstream: none. Step agent's alternative (count corridor-strip blocks as
residual) rejected: it would hide the thin blocks instead of preventing them.
