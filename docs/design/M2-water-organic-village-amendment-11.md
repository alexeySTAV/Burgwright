---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-26"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
status: folded
---

# M2 amendment 11 — finer market search when the first finds none

Approved by Alexey 2026-11-26 at CP-M3a (question 1: "agree with your recommendations").

**Symptom.** M3a's `grid-port` preset (12 km frame, coast and harbour, port) refuses on s7 s8 s10 s11
s17 s19: "no market site (dry, gentle, ≥ 30 m from water, ≤ 150 m from a bank)". The market search
samples a 43 × 43 grid with step `side / 60` (200 m at 12 km), coarser than the 150 m port band,
so on some coasts no sample falls in the band.

**Change (cross-cutting: changed protocol of §6.5.1 step 2).** If the first pass finds no site, a
second pass searches the same extent with a step of at most 50 m (invariant: step ≤ a third of
the 150 m port band, so every bank stretch has a sample in the band). The first pass is unchanged.

**Patch.** §6.5.1 step 2, after "quayable bank.": "If no grid point qualifies, a second pass searches
the same extent on a grid of step ≤ 50 m; the first pass is unchanged, so every output that found a
market before is identical. [Amendment 11]"

**Impact.** Consumers: `organic.streets` and `organic.wards` (both call the search) — UPDATE
(the second pass); all M2 presets — UNAFFECTED (they find a site on the first pass; Step 20 asserts
hash identity); M3a's Section 0 restates no market rule — no downstream change.

**Re-issue.** NEW Step 20 (below, in §10).
