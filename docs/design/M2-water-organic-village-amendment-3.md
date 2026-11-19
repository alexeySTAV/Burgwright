---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-19"
caller-mode: "orchestrator (applies §13's own fallback rule); approved by Alexey 2026-11-20"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
open-questions-count: 0
ready-to-apply: true
status: folded
---

# M2 — Amendment 3 (ORGANIC_MAX_POPULATION measured: 80 000)

Source: card 14b (commit 43e280d, DECISIONS 2026-11-19). §13 Performance says: "P 150 000 (streets)
< 90 s and peak RSS < 2 GB, otherwise `ORGANIC_MAX_POPULATION` is lowered to the largest size that
meets it, with the number reported." Measured on Node 22: P 150 000 = 261 s, 1.9 GB; P 95 000 =
92–122 s; P 80 000 = 33–42 s, 0.55–1.1 GB. The card lowered the constant to 80 000.

## 1. Change set
[C1] CROSS-CUTTING / changed default — `ORGANIC_MAX_POPULATION` 150 000 → 80 000 (measured).

## 2. Patches / impact
| Consumer | Resolution |
|---|---|
| §1 intro "up to ~150 000 people" | UPDATE → "up to ~80 000 people (the measured `ORGANIC_MAX_POPULATION`)" |
| §4 Scale ceiling row | UNAFFECTED — describes the mechanism; now resolved |
| §8 tuning table row | UPDATE → value 80 000, measured figures |
| §7 request comment `1..ORGANIC_MAX_POPULATION` | UNAFFECTED (symbolic) |
| Step 2 deliverable P ∈ {…, 150 000} | UNAFFECTED — done; frame sizing still defined there |
| §13 Performance P 150 000 line | UPDATE — record the measured result |
| CityParams mapping (§6.7) | UNAFFECTED — clamps to the constant (card 13/14b) |

## 3. Re-issue list
None.

## 4. Downstream contracts
None drafted (M3 presets take over above the cap, per §4).

## 5. Open question (Alexey) — resolved 2026-11-20: accept 80 000 for the medieval layer; larger cities via era layers (roadmap OQ-7, M3)
1. Accept 80 000 as M2's ceiling (bigger cities wait for M3 presets or a redesign), or invest in
   ~3× faster generation to restore 150 000? Recommendation: accept.
