---
doc: M2-water-organic-village
amendment: 32
date: 2026-12-15
kind: decision (strategy change after G-AP1; new spike)
status: approved (Alexey 2026-12-15), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/wfc-fabric)]
---

# M2 Amendment 32: the town fabric as an edge CSP on a relaxed quad mesh (WFC spike)

## Why
G-AP1 (4df2566) failed. Both the agent and the orchestrator read it as F3c with spokes. Two items
of amendment 31's pre-registered kill test already hold:
- blk_cv fails on 3 of 5 town seeds (0.28–0.71 against 0.99–1.46);
- river-town r90/R0 is 1.78.
Streets-only density fails on all 6 cases (97–131 against 171–242 m/ha).

The kill route in amendment 31 is option 3 (descope to land-first plus the F2 market). Alexey
rejected that on 2026-12-15 as also a dead end.

Every layout spike since cp7 has been greedy geometric growth. Alexey asked why the WFC papers we
collected never shaped the approach. `docs/research/rule-based-engines.md` had rejected WFC as a
whole-model engine, but never assessed it for the fabric alone. `docs/research/wfc-fabric.md`
(f54b78a) does:
- viable as an edge CSP on a route-fitted relaxed quad mesh: about 60% that the mechanism works
  and is cheap, about 30% that the spike passes every gate;
- likeliest failure: junction-angle spread.

## Decision (Alexey, 2026-12-15)
- Amendment 31's option-3 kill route is withdrawn. G-AP2 is superseded and G-AP is closed.
- New spike `spikes/M2/wfc-fabric/` covering the **street and lane fabric only**. Routes, water and
  the market stay fixed inputs.
- Alexey answered yes to the five research questions:
  1. an edge CSP with hand-written legality rules (OSM gives distributions only);
  2. mesh code in the spike, with no new dependency;
  3. an ablation arm;
  4. a mesh-angle stop at 22° before the solver;
  5. Salisbury and York held out.
- Metric definitions: the existing ones in `metrics.py`, `lattice.py` and `gates.py`.
- The junction-relax step is decided after the contact sheet.

## Patches
- **§4b row** (organic core layout), Status `JUDGED: spike running`. The Proof column changes:
  - from: `spikes/M2/plan-units/SPIKE.md` (G0, G-AP0–G-AP2; G1–G1c-split closed by amendment 30)
  - to: `spikes/M2/wfc-fabric/SPIKE.md` (W1, W2a, W2b; plan-units G0/G-AP0 metrics reused,
    G-AP closed by amendment 32)
- **Doc header:** append `[32](M2-water-organic-village-amendment-32.md) (2026-12-15, WFC fabric
  spike: edge CSP on a relaxed quad mesh; G-AP closed; option-3 kill route withdrawn)`.
- **`spikes/M2/plan-units/SPIKE.md`:**
  - G-AP2 is marked `SUPERSEDED by spikes/M2/wfc-fabric (amendment 32)`;
  - the CP-A-M2-1 paragraph points to the new spike.
- **`spikes/M2/wfc-fabric/SPIKE.md`** (new; drafted with this amendment): scope, decisions,
  reuse, determinism, the kill test, cards W1, W2a and W2b, and CP-A-M2-1.
- **`docs/design/README.md`:** the M2 status text notes amendment 32.

## Impact
| Consumer | Resolution |
|---|---|
| §4b organic-core row | UPDATE (above) |
| A31 kill test / option 3 | UPDATE: superseded; the new kill test is in the new SPIKE.md, with no pre-agreed fallback |
| plan-units G-AP2, CP-A-M2-1 | UPDATE: superseded or redirected |
| plan-units metrics (G0, G-AP0 lattice) | UNAFFECTED: reused read-only as the gate definitions |
| §6 product contracts, §10 build cards, parked queue | UNAFFECTED: spike only, no product code |
| Downstream docs (M3a Section 0) | UNAFFECTED: no contract changes |

**Contradiction check:**
- The kill-test density band (171–242) is the A31 streets-only band (190–220, widened by 10%).
- blk_cv 0.99–1.46 is the G-AP0 lattice gate.
- r90/R0 ≤ 1.45 is unchanged from A31.
- No conflicts.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Cell size s (14–36 m, default 24 m) | Streets-only spacing ≈ 4 cells and plot depth ≈ 2 cells at the ref densities | W1 measures; W2a bisects density |
| D = 2 hops | Every plot reaches a street within the refs' building-to-street distance | W1 calibrates from OSM |
| Mesh angle stop at 22° | The solver cannot add angle spread beyond what the mesh offers, minus smoothing | W1 measures |
| Gates (27°, 0.99–1.46, 171–242, 1.45) | Ref ranges measured with our own metric code | W1 must reproduce them within 5% on Alnwick and Ludlow |

## Re-issue list
- NEW: **W1**, **W2a** and **W2b** (spike-runner, sonnet), sequential. The orchestrator looks at
  the renders between cards.
- The research proposed two cards. Its card 2 is split into W2a (solver) and W2b (geometry,
  plots, gallery, ablation) to fit the card size cap, with a hard-kill stop after W2a.
- No product-code cards. The parked queue stays parked.

## Open questions
None blocking. The junction-relax step (W3) is decided at CP-A-M2-1.
