---
doc: M2-water-organic-village
amendment: 39
date: 2026-12-16
kind: correction (C1 gate; §6.5.9 rank-break wording)
status: approved (Alexey 2026-12-16), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/oracle, catalogue C1), plot and building layer (burgage module §6.5.9)]
trigger: C1 run 2 stopped (ca2ffc4; out/C1/FINDINGS.md): 7 of 26 usable, Ludlow sets q3 at .490; Step 34a open questions 1–2 (c023dcb, 1b7c060).
decision: Alexey 2026-12-16: q3 report-only; accept the synthetic fixture and reword §6.5.9.
---

# M2 amendment 39: C1 q3 report-only; rank breaks wording

## Strategy check
Catalogue C1: two earlier amendments (37, 38) since CP-A-M2-3 and two failed runs, so the threshold
is reached. A strategy review was offered to Alexey, who declined it and chose the patch. The
cause is a gate measure (q3 tracks how densely a town's streets are built up, not tracing quality),
not the O2 approach. If C1 fails a third time, write a strategy review before any further patch.

## Changes
- C1 (changed data contract): a town is usable iff q1 and q2 pass the Ludlow/Salisbury/York bar.
  q3 is reported only. The split is stratified by region so both roles meet their continental
  minima. Minima unchanged. Patched in SPIKE.md card C1.
- C2 (wording, ratifies 34a): §6.5.9 demand rank. The breaks are the settlement's own
  length-weighted distance quartiles. The ±15% invariant holds on an exemplar-sized town (Alnwick,
  Ludlow or a synthetic radial town of that size). Product towns are logged, not held to B1's metres.
  Card 34b's test line already says "on a fixture of exemplar size", so it is UNAFFECTED.

## Impact
| Consumer | Resolution |
|---|---|
| C1 usability rule, split | UPDATE (SPIKE.md) |
| C1 minima, window rules, catalogue.json schema | UNAFFECTED |
| O2a–O2c | UNAFFECTED (they read roles from catalogue.json) |
| §6.5.9 demand rank | UPDATE |
| 34a test (synthetic fixture) | UNAFFECTED: it already conforms |
| 34b/34c (rank 0–3 presence) | UNAFFECTED |
| Downstream docs | none |

## Re-issue list
- CHANGED C1: run 3, by a fresh spike-runner. Scores are cached; only re-score and re-split.
