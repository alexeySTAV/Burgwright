---
skill: design-doc-amender-v2
applies-to: "M2-water-organic-village.md"
date: "2026-11-24"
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

# M2 amendment 10 — infill lots on connector streets

Approved by Alexey 2026-11-24 ("Let's go with option 2"), on 19b2's evidence (2c01c48): the
connectivity guard keeps house-less connector links (ward presets 980/37 371 edges = 2.6%, limit 1%;
town s2: 3, ward-town s2: 1). Removing them would drop whole districts (80–260 edges) and break the
lot band.

## Change set

C1 — cross-cutting, altered lifecycle: §6.5.1 step 9 gains an infill pass; the connectivity
exception becomes the last resort, not the normal outcome.

## Patches

P1 — §6.5.1 step 9, after "...never taking the lot count below the ±10% band of N." insert:
"[Amendment 10] **Infill.** Every non-approach street edge still unserved after that (kept by the
connectivity guard) gets infill lots along it: both sides, cut like §6.5.1 step 8 lots of the zone
the edge lies in (core or suburb dims), skipping strips that overlap water (incl. the 3 m bank
clearance), the plaza, walls, a special site or an existing lot. Infill lots get derived buildings
like any lot and take part in wealth re-plotting. An edge where no lot fits (too short, water- or
wall-lined) stays a logged connectivity exception. The lot count after infill must stay within the
±10% band of N."

P2 — §13 "Served streets and bridges": unchanged (limit stays < 1% for every preset).

P3 — §10: add Step 19b3 after Step 19b2; Step 19c depends on 19b3.

## Impact table

| Consumer | Resolution |
|----------|-----------|
| §6.5.1 step 9 | UPDATE → P1 |
| §6.5.1 step 8 lot dims | UNAFFECTED: reused as-is |
| §6.5.5 wealth re-plot | UNAFFECTED: runs after infill, on all kept lots |
| §13 Served streets (< 1%) | UNAFFECTED (P2): infill is how the limit is met |
| §13 lot-count / Shape targets (±10%) | UNAFFECTED: P1 requires the band after infill; ~1–3 lots per connector, ward-city sits at −6…−7% so infill moves it toward target |
| §6.4 bridges | UNAFFECTED: crossings are not infilled |
| INV-07 | UNAFFECTED: no edges removed |
| Step 19b2 | UNAFFECTED: done; 19b3 builds on it |
| Step 19c | UPDATE → depends on 19b3 |

## Contradiction check

Infill adds lots after the stub budget removed some: both are bounded by the same ±10% band,
infill pushes upward, stubs downward; a town at the upper edge (+10%) with many connectors could
exceed it. Resolved in P1 (band holds after infill; if infill would break the upper band, the
remaining edges stay exceptions, logged). None open.

## Invariant ledger

No new constants. Infill uses step 8 lot dims.

## Re-issue list

| Card | Kind | Covers |
|------|------|--------|
| 19b3 — Infill lots on connector streets | NEW | C1 |

**Step 19b3 — Infill lots on connector streets.**  model: sonnet · parallel-ok: no · depends: Step 19b2
Goal: §13 "Served streets and bridges" (< 1% exceptions) holds for every preset at 20 seeds, ward presets included; town s2 and ward-town s2 have no house-less non-approach street.
Read: §6.5.1 (steps 8, 9), §6.5.5, §13 (Served streets and bridges, Shape), INV-07
Files: packages/layers/src/shared/{served,town,lots}.ts, test/served.ts (only if the tally needs the infill count), test/culture.test.ts, packages/layers/README.md (served section only)
Do:
- after the stub pass, cut infill lots along each still-unserved non-approach edge (both sides, zone lot dims, skip water + bank clearance, plaza, walls, special sites, existing lots); derived buildings; before wealth re-plotting
- band check after infill (stop infilling at +10% of N; log the rest as exceptions)
- debug: count infilled edges and lots per town at DEBUG
- generate town s2, ward-town s2 and ward-city s3 directly first (small script) and check exception counts drop; one rendered image each at most
- README served section; `npm run detlint`; re-pin culture
Done-check: per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges; changing the stub rule or STUB_* constants.

## Downstream contracts

None.

## Open questions

None.
