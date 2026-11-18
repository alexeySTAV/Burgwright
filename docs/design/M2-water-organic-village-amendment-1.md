---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-11-18"
caller-mode: "human"
change-count: 9
cross-cutting-count: 6
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
ready-to-apply: true
---

# M2 — Amendment 1 (after the CP-M2a gallery review)

Sources: Alexey's review of the gallery on 2026-11-18, his answers on CP-M2a (bridges rarer in small
villages; per-layer era; external roads and terrain for embedding), and the self-sufficiency rule
(design docs restate the upstream contracts they consume). Approved by Alexey on 2026-11-18. **All
patches are folded into the doc**; this file is the audit trail.

## 1. Change Set
```
[C1] CROSS-CUTTING / changed lifecycle — organic.streets grows into a compact noisy envelope, prunes
     by normalized Euclidean distance, and caps suburbs (12% of lots, arms ≤ 0.5 R_core). Before:
     pruning by graph distance plus radial streets produced star-shaped cities.
[C2] CROSS-CUTTING / changed contract — the wall is a smooth, roughly convex ring around the core
     (8–20 vertices). Before: an outline of blocks that wrapped every suburb arm.
[C3] CROSS-CUTTING / changed default — walls default to `none`; the presets town and river-town are
     unwalled; city is explicitly walled; auto applies only when requested.
[C4] CROSS-CUTTING / changed lifecycle — cluster villages form a compact knot (arms ≤ 25% of farms);
     generated road entries are random, at least 50° apart, never a symmetric fan.
[C5] CROSS-CUTTING / changed contract — village greens are spindle, triangular or four-sided with
     irregular outlines; ponds are off-centre, irregular and optional (p 0.6).
[C6] CROSS-CUTTING / changed contract — districts hug the built-up area, never road corridors.
[C7] CROSS-CUTTING / new inputs — `roads` (bearing, class, name) and `terrain` (grid or hints), for
     embedding in a larger map generator. The water spec wins conflicts.
[C8] CROSS-CUTTING / changed default — BRIDGE_MIN_POPULATION goes from 300 to 600, so a 300-person
     river village fords or ferries; river-village stays at P 300 (Alexey).
[C9] PURELY-ADDITIVE — a "Consumed contracts" section restates the M1 contracts; FR-84 adds shape
     tests; FR-86 drops the test.* INV-L2 exemption; Step 11b is added, with no stop before Step 12.
```

## 2. Impact (summary; the folded doc is authoritative)
| Consumer | Disposition |
|---|---|
| §2 behaviour | UPDATE: items 11–12 added |
| FR-33 walls, FR-38 districts | UPDATE: C2/C3, C6 |
| §6.3 routing | UPDATE: given roads, unequal generated angles (C4, C7) |
| §6.4 bridge threshold | UPDATE: C8 |
| §6.5.1 steps 4–10 | UPDATE: envelope, suburbs, ring wall, Euclidean prune (C1, C2) |
| §6.5.2 wards | UNAFFECTED in text; it reuses the shared wall-ring code (C2), so ward walls also become rings around the city patches |
| §6.5.3 cluster, green | UPDATE: C4, C5 |
| §6.7 CityParams mapping | UNAFFECTED: `walls` already maps explicitly; `hub` still means `approaches: 4` until a CityParams v2 carries bearings (a separate decision for Alexey, later) |
| §7.1 SettlementRequest, §7.2 base.water params | UPDATE: C7 |
| §7.3 presets | UPDATE: C3 |
| §13 criteria | UPDATE: shape thresholds (FR-84) |
| §10 build | UPDATE: CP-M2a done; Step 11b; no stop before Step 12 |
| River-village test (ford/ferry at P 300) | UPDATE: the implementation sets P back to 300 under the new threshold |

## 3. Contradiction Check
Old FR-33 ("smoothed outline of the core's blocks") ↔ the new compact-core requirement (§2 item 12).
With star-shaped cores, the outline rule produced star walls. Resolved by C1 + C2: the ring is
derived from a compact core and never from suburbs.

## 4. Invariant Ledger
| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| core compactness ≥ 0.80 | a walled or organic core is densely filled, with little negative space | 0.80 | [VERIFY] on the gallery |
| overall compactness ≥ 0.60 | suburbs are a fringe, not the bulk | 0.60 | [VERIFY] |
| SUBURB_SHARE 0.12, arm ≤ 0.5 R_core | faubourgs are a minority along roads | as given | [VERIFY] |
| envelope noise 0.18, stretch 1.0–1.4 | irregular but compact | as given | [VERIFY] visually |
| BRIDGE_MIN_POPULATION 600 | small villages rarely afford a bridge; towns do | 600 | [VERIFY] |
| road-fan symmetry ±15° | generated roads must not look designed | ±15° | [VERIFY] |

## 5. Open Questions
None blocking. CityParams v2 (road bearings, river flow direction from FMG) is a later FMG-side
decision for Alexey.
