---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-12-01"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
status: folded
---

# M2 amendment 16 — §13 Shape: thresholds apply to every major bank (≥ 20% of lot area)

Approved by Alexey 2026-12-01 (option (c) "every major bank", cutoff 20% after measurement).

## 1. Change set

| # | Change | Class | Kind |
|---|--------|-------|------|
| C1 | §13 Shape: per-seed floors and sweep medians apply to every **major bank** (a bank holding ≥ 20% of the measured lots' area); smaller banks are recorded only. Before: floors on the largest bank only; medians (as tested) over every bank above 10% of lots. | cross-cutting | changed invariant (which banks the Shape thresholds constrain) |

Why: "largest bank only" lets a city split roughly in half pass with a ragged second half; "every bank" lets thin bridge-head strips (10–16% of the area, compactness 0.18–0.32 by nature) drag the city median below 0.70.

## 2. Patches

**P1 — §13 Shape, sentence after the table.**
Old: `Per-seed floors apply to the largest bank (ports and rivers); other banks are recorded.`
New: `Per-seed floors and sweep medians apply to every major bank: a bank (side of every river) holding ≥ MAJOR_BANK_SHARE = 20% of the measured lots' area (core lots for core compactness, formal lots for overall). Smaller banks are recorded only. [Amendment 16]`

**P2 — §13 Shape, same sentence (added 2026-12-02, Alexey, from Step 23o's hand-back).**
Append: ` The castle counts toward the core of its own bank only.` Step 23o (01a4ced) found the test added the castle to every bank's union, stretching far-bank hulls across the river.

## 3. Impact table

| Consumer | Resolution |
|----------|-----------|
| §13 Shape text | UPDATE (P1) |
| FR-84 ("§13 thresholds") | UNAFFECTED: defers to §13 |
| Shape threshold table (values) | UNAFFECTED: numbers unchanged |
| test/shape.ts `assertShape`, `byBank` (10%-of-lots filter) and the median collectors in city/town/wards tests | UPDATE via Step 23o |
| City generation (s4, s14, s15: major far bank core 0.44 / 0.48 / 0.47 < 0.5) | UPDATE via Step 23o (generation, not thresholds) |
| Towns (town, river-town, walled-town, port-town, ward-town, confluence-town), ward-city | UNAFFECTED: measured 2026-12-01 at 38f301b, every bank ≥ 20% has core ≥ 0.74 |
| Village knot compactness | UNAFFECTED: villages are not split by bank |
| M3a docs | UNAFFECTED: M3a §0 does not restate §13 Shape |

## 4. Contradiction check

Old text (floors on largest bank) vs the tested median (all banks ≥ 10% of lots) disagreed on which banks count. P1 makes both use the same set. Resolved.

## 5. Invariant ledger

| Value | Invariant | Verification |
|-------|-----------|--------------|
| MAJOR_BANK_SHARE = 0.20 (lot area) | Above bridge-head strips, below any bank that reads as part of the city. City at 38f301b: second-bank shares fall in 0.10–0.16 or 0.22–0.35, none between; towns' second banks 0.10–0.49. | Measured (spikes/M2/step23-diag/banks.ts, ~/.cache/burgwright-runs/banks/*.tsv); gallery at CP-M3a3 |

## 6. Re-issue list

- NEW: Step 23o (test rule + city s4/s14/s15 far banks).

## 7. Downstream contracts

None.

## 8. Open questions

None.
