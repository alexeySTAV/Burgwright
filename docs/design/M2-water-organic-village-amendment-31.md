---
doc: M2-water-organic-village
amendment: 31
date: 2026-12-15
kind: decision (applies amendment 30, option 2 as revised by docs/research/option2-red-team.md)
status: approved (Alexey 2026-12-15), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/plan-units)]
---

# M2 Amendment 31: re-cut the plan-units spike as G-AP (armature and plots first)

## Decision (Alexey, 2026-12-15)
- Amendment 30 **option 2, revised** by the red-team (`docs/research/option2-red-team.md` §4).
- **Invented local roads are allowed.** The town may synthesise its own lanes out to the fields,
  church, castle, mill or ford, so the armature has 4–5 routes even when the site supplies only
  1–2.
- Defaults the orchestrator took from the recommendations (Alexey said "run the spike" without
  answering these separately):
  - both density gates after plots;
  - an orchestrator and Alexey look after G-AP1, before G-AP2;
  - no card laying plots on the G1b-d and G1c-split graphs;
  - a planned quarter beside the organic core is noted for after CP-A-M2-1 and kept out of the spike.

## What the red-team changed
G-AP is **f3c.ts with a stronger, curved armature**, not a new method. F3c already has back lanes
on the plot tails, no promotions and gap filling. Its grid came from side streets marching at
`SIDE_SP` 40 m. Therefore:
- side-street marching is off, and side streets come only from access need;
- the armature gets fossil structure: a precinct or castle arc, the river and contours;
- the kill test and a new lattice metric are fixed before the result is seen.

## Patches (folded)
- **§4b row**, Proof column: `spikes/M2/plan-units/SPIKE.md` (G0–G2) →
  `spikes/M2/plan-units/SPIKE.md` (G0, G-AP0–G-AP2; G1–G1c-split closed by amendment 30)`.
- **SPIKE.md**:
  - a "Re-cut: G-AP (amendment 31)" section, with cards G-AP0, G-AP1 and G-AP2, the pre-registered
    kill test and the gates;
  - the G2 card is marked superseded;
  - CP-A-M2-1 now follows G-AP2.

## Kill test (pre-registered)
At CP-A-M2-1, after G-AP2 plus at most one fix card, the result goes to option 3 (descope) if any
of these holds:
- Alexey's look reads it as F3c, a grid, an estate or foam;
- river-town has empty backland, or r90/R0 > 1.45;
- the G-AP0 lattice metric fails on ≥ 2 of 5 town seeds.

## Re-issue list
- NEW: G-AP0, G-AP1 and G-AP2 (spike-runner, sonnet), run sequentially.
- No product-code cards. The parked queue stays parked.
