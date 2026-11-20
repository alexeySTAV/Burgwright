---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-11-20"
caller-mode: "human"
change-count: 3
cross-cutting-count: 2
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 3
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 amendment 7: no river islands; bridges and streets only where houses are; map legend

Source: Alexey's CP-M2b gallery review, 2026-11-20.
- river-town's island sits under a bridge only in s0, s3, s4; other river presets have no island;
- ward-town s1, s2 and ward-city s2 have streets with no houses;
- ward-city s0 has two west bridges and one east bridge whose far ends run 100–300 m of empty street into the southern part, which already has a bridge;
- the maps need a legend.

Decisions:
- "Cut islands out", meaning the islands only.
- Accept the proposed rule that a bridge or street needs houses near it.
- Add a legend.

## 1. Change Set

[C1] CROSS-CUTTING / changed data contract: river islands are removed. That covers the `islands`
     field of `WaterSpec.rivers[]`, island lens generation, crossings via an island, and
     `ISLAND_TOWN_REACH`. river-town becomes a plain river town.
[B1] symptoms: empty streets (ward-town s1, s2; ward-city s2) and bridges onto empty streets (ward-city s0)
     → wrong decision: §6.5.1 step 9 pruning keeps any edge with a "through role" (approach, main,
       spine, crossing). It also keeps the streets at bridgeheads that 16a retagged to `crossing`, and
       town bridges are built before lots exist, with no check that houses reach them.
     → [C2] CROSS-CUTTING / changed invariant: a town street must serve lots, and a town bridge must
       land among houses on both banks.
[C3] PURELY-ADDITIVE: the debug SVG draws a legend on every map.

## 2. Patches

#### [C1] Remove islands
- **§1 goal 2**: "rivers with entry and exit and joins, river islands, lakes, a harbour basin" → "rivers with entry and exit and joins, lakes, a harbour basin".
- **§1 goal 15**: delete the item "A river island lies in the town's reach … [Amendment 4]" (renumber nothing; mark it "15. (removed, amendment 7)").
- **FR-11**: delete the sentence "Rivers may have islands (holes in the river polygon)."
- **§6.2 step 5**: delete from "Islands are lens polygons placed …" to "… river polygon as a hole." inclusive.
- **§6.4**: delete the "**Islands** [Amendment 4]" bullet.
- **§6.5.7 Targets**: delete "(ties by edge id; an island crossing, i.e. two bridges and the island junction, counts as one target)" → "(ties by edge id)".
- **§7.1 WaterSpec**: `widthM?: number /* 3..400, default 30 */; islands?: number /* 0..5 */ }[];` → `widthM?: number /* 3..400, default 30 */ }[];` (an `islands` key is now refused as unknown).
- **§7.3 presets**: river-town "base (one river with 1 island), town (P 8 000, walls none)" → "base (one river), town (P 8 000, walls none)".
- **§8.2**: delete the `ISLAND_TOWN_REACH` row.
- **Step 5 deliverable**: "1 river, river with islands, confluence" → "1 river, confluence".
- **§13**: delete the "Islands: …" bullet.

#### [C2] Bridges and streets need houses
**§6.4, new bullet after "Geometry"**
> - **Town bridges land among houses** [Amendment 7]. This covers a bridge that is not part of an
>   approach route: FR-31 extra bridges, and the wards strategy's bridges. After lot selection
>   (§6.5.1 step 9), such a bridge is kept only if each bridgehead has a kept lot within
>   `BRIDGE_LOT_REACH` (60 m [VERIFY], one lot depth plus a street). Otherwise the bridge is
>   removed, and the street pruning below runs again. Approach-route bridges and fords and ferries
>   are unaffected, because they carry a road.

**§6.5.1 step 9**
Replace:
> Then remove streets left with no lots and no through role (approach routes and main streets,
>    spines included, are kept). [Amendment 5]

With:
> Then remove streets that serve no lots [Amendment 7]. A non-approach street edge must have a
>    kept lot within `STREET_LOT_REACH` (60 m [VERIFY]) of its midpoint. Edges that fail are
>    removed, dead ends first and repeatedly. An edge is kept anyway only if removing it would
>    disconnect two lot-bearing parts of the graph (INV-07); that is logged at DEBUG. Main streets
>    and spines get no exemption beyond this; approach routes are kept. Town bridges are then
>    checked per §6.4. [Amendments 5, 7]

**§6.5.2 step 4**, append:
> Ward bridges follow the §6.4 rule that town bridges land among houses. [Amendment 7]

**§8.2**: add rows `BRIDGE_LOT_REACH` | 60 m | one lot depth (≤ 60 m) plus a street, so a bridge
lands beside the first houses; and `STREET_LOT_REACH` | 60 m | a street serves the lots on both of
its sides.

**§13**, add after "Spines":
> - Served streets and bridges [Amendment 7] (20 seeds; town, river-town, walled-town,
>   confluence-town, port-town, city, ward-town, ward-city): every non-approach street edge has a lot
>   within 60 m of its midpoint, or is a logged connectivity exception, with fewer than 1% of edges as
>   exceptions. Every non-approach bridge has a lot within 60 m of both bridgeheads. The test counts
>   bridges checked and fails if the count is 0.

**Decisions kept**: 16a's outcome (a town on one bank may have no bridge, and the ward-city
"bridged in most seeds" assertion ≥ floor(0.75 × seeds)) stays. If the new rule pushes ward-city
below it, the agent reports the count rather than weakening the assertion.

#### [C3] Legend
**FR-82**, append:
> Each map carries a legend, drawn inside the SVG in a corner box. It shows the symbols actually used
> on that map: water bodies, street classes, bridges, fords and ferries, walls and gates, lot uses,
> landmark types, and the wealth shading if drawn. It also has a scale bar and the preset and seed.
> [Amendment 7]

**Header**: append amendment 7 to **Amendments:**.

## 3. Impact Table

| Consumer | Disposition | Reason |
|---|---|---|
| §1 goals 2, 15; FR-11; §6.2 step 5; §6.4 Islands; §6.5.7; §7.1; §7.3; §8.2; Step 5; §13 Islands | UPDATE | [C1] patches |
| Step 17b (done) | UPDATE → DELTA 18a | remove its code and tests |
| Step 17h island-sample test | UPDATE → 18a | removed with the Islands criterion |
| INV-W1–W3, INV-05 | UNAFFECTED | fewer water holes; the rules are unchanged |
| CityParams v1 mapping (§6.7) | UNAFFECTED | v1 carries no islands |
| §6.5.1 step 9 / pruning; §6.4; §6.5.2 step 4; §8.2; §13 | UPDATE | [C2] patches |
| 16a/16c bridgehead retag to `crossing` | UPDATE → 18b | `crossing` no longer exempts an edge from the served-street rule |
| §6.5.7 spines | UNAFFECTED | spines upgrade edges; a spine edge that serves no lots is pruned like any other, and a bridge removed after lot selection takes its spine role with it |
| FR-21 lot counts, §13 Shape | UNAFFECTED | lots are unchanged; only lot-less streets and bridges go. Districts, blocks and compactness use lots |
| §13 Performance | UNAFFECTED | one pass over edges |
| FR-82 | UPDATE | [C3] |

## 4. Contradiction Check

Paired: the served-street rule (step 9) ↔ INV-07 (the street graph is connected). Removing a lot-less
connector can split the graph. Resolution: such an edge is kept as a logged exception (patch).
Paired: the town-bridge rule ↔ the 16a assertion "ward-city bridged in ≥ floor(0.75 n) seeds". Both
can hold in most seeds. If they can't, the count is reported to Alexey, not relaxed.

## 5. Invariant Ledger

| Value | Invariant | Number | Verify? |
|---|---|---|---|
| BRIDGE_LOT_REACH | a bridgehead sits beside the first houses of its bank: one lot depth plus a street | 60 m | [VERIFY] gallery |
| STREET_LOT_REACH | a street serves lots on at least one side | 60 m | [VERIFY] gallery |
| exception share | connectivity exceptions are rare | < 1% of edges | 20-seed test |

## 6. Re-issue List

| Card | Kind | Implemented? | Covers |
|---|---|---|---|
| Step 18a — Remove river islands | DELTA | 17b, 17h (yes) | [C1] |
| Step 18b — Streets and bridges serve houses | NEW | — | [C2] |
| Step 18c — Map legend, regenerate gallery | NEW | — | [C3] |

**Step 18a — Remove river islands.**  model: sonnet · parallel-ok: no · depends: Step 17h
Goal: no river carries islands; the WaterSpec `islands` key is refused as unknown; the crossing code has no island path.
Read: §6.2 (step 5), §6.4, §6.5.7, §7.1 (WaterSpec), §7.3 (river-town), §8.2
Files: packages/layers/src/water/base-water.ts, src/shared/{crossings,approach,spines}.ts, src/presets.ts, src/tuning.ts, test/{water,town}.test.ts, test/culture.test.ts (re-pin)
Do:
- delete island generation, `ISLAND_TOWN_REACH`, `ISLAND_SPAN_SLACK`, the island branch of `measureSite`/`chooseSite`, `countBridges`' island pairing (a bridge counts once), multi-edge crossing records if they exist only for islands, and island handling in spines
- WaterSpec: drop `islands` (validator refuses it as an unknown key); river-town preset without islands; delete the island tests and the river-with-islands water sweep case
- `npm run detlint`; re-pin culture.test.ts hashes that move
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/water.test.ts packages/layers/test/town.test.ts` passes (one command, log to a file), then `node --test packages/layers/test/culture.test.ts`.
Out of scope: bridges/streets rule (18b), legend (18c).

**Step 18b — Streets and bridges serve houses.**  model: sonnet · parallel-ok: no · depends: Step 18a
Goal: no town street or non-approach bridge runs through empty land (Alexey's CP-M2b: ward-town s1, s2 and ward-city s2 empty streets; ward-city s0 west and east bridges onto 100–300 m of empty street).
Read: §6.4 (Town bridges land among houses), §6.5.1 (step 9), §6.5.2 (step 4), §6.5.7, §8.2, §13 (Served streets and bridges, Spines, Shape), INV-07
Files: packages/layers/src/shared/town.ts (pruning), src/strategies/organic-wards.ts, src/shared/{crossings,spines}.ts, src/tuning.ts, test/served.test.ts (new), test/culture.test.ts (re-pin)
Do:
- the served-street pruning and the town-bridge rule per §6.5.1 step 9 and §6.4, in both strategies; `crossing` role (16a's bridgehead retag) and main/spine roles no longer exempt an edge
- served.test.ts per §13; check the gallery cases named in the goal by generating those seeds and asserting no edge fails the rule
- `npm run detlint`; re-pin culture.test.ts
Done-check: per file, three at a time (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{served,town,city,wards,spines,wealth}.test.ts` all pass; then culture.test.ts. If the ward-city "bridged in most seeds" assertion fails, report the count; don't relax it.
Out of scope: islands, legend.

**Step 18c — Map legend, regenerate gallery.**  model: haiku · parallel-ok: no · depends: Step 18b
Goal: every gallery map carries a legend of the symbols it uses, a scale bar and its preset/seed.
Read: FR-82
Files: packages/layers/scripts/debug-svg.ts, spikes/M2/gallery/index.html
Do:
- legend box per FR-82, listing only symbol kinds present in the model, drawn last so it sits on top; readable at the gallery's thumbnail and full sizes
- `npm run gallery -w @burgwright/layers`; one rendered map checked by eye (one image)
Done-check: gallery regenerates 11 presets × 6 seeds with 0 violations; `npm run detlint` and `npm run typecheck` pass.
Out of scope: model changes.

## 7. Downstream Contracts

None. No drafted downstream doc consumes WaterSpec islands or the pruning rule (M3 and M4 are
`planned`). CityParams v1 has no islands.

## 8. Open Questions

None.
