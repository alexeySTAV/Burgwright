---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-11-21"
caller-mode: "human"
change-count: 3
cross-cutting-count: 2
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 4
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 amendment 8: demand-driven bridges; streets need fronting houses

Source: Alexey, CP-M2b re-review 2026-11-20/21. Bridges were extremely expensive, so a district that
already has one doesn't get another. River settlements still have illogically placed bridges, and
town s2 and ward-town s2 still have streets with no buildings. Research:
`docs/research/medieval-bridges.md`. It was written without web access, so every constant here is
[VERIFY].

Decisions:
- The full rule set goes into M2 ("we're not closing M2 until basic generation is satisfactory").
- Later era layers get a fresh bridge budget, and the post-1800 monopoly is lifted. This is recorded
  for M3.
- An editor may place a bridge with no demand, and gets no warning. This is recorded for the editor
  milestone.

## 1. Change Set

[B1] symptom: illogically placed bridges in river settlements; too many bridges.
     → wrong decision: §6.4 caps bridges by population (`bridgeCap`), then "extra bridges" fill up to
       that cap, and the narrowest site wins. Population is a weak driver of bridge count; demand,
       width/cost and monopoly decide it.
     → [C1] CROSS-CUTTING / changed lifecycle and contract: crossings are demand-driven (research
       R0–R9, less the island demand D3, since islands were removed in amendment 7).
[B2] symptom: town s2 and ward-town s2 still have streets with no buildings.
     → wrong decision: amendment 7's served-street test is proximity-based (a lot within 60 m of the
       edge midpoint), so a street running past the backs of lots on another street passes.
     → [C2] CROSS-CUTTING / changed invariant: a non-approach street must be the frontage of a kept lot
       that carries buildings or a landmark.
[C3] PURELY-ADDITIVE: the roadmap records the two later-milestone decisions.

## 2. Patches

#### [C1] §6.4 Crossings
Replace the bullets "Which type", "Cap", "Extra bridges" and "Town bridges land among houses" with:

> All constants live in one `BRIDGE_PARAMS` object in `tuning.ts`, every value [VERIFY] (source:
> `docs/research/medieval-bridges.md`, written without web access). [Amendment 8]
> - **Water classes** by width `w` at the site: minor < 8 m (cost 0), small 8–30 m (1), medium
>   30–100 m (4), large 100–300 m (10), great > 300 m or a tidal estuary (30). Invariant: cost is
>   non-decreasing in `w`, and the class is taken at the site.
> - **Minor bridges.** Wherever a street crosses a minor watercourse inside the built area, a bridge
>   with span `w + 2` m is placed, with no population gate, no budget and no spacing rule. A moat
>   gets one bridge per gate. Invariant: no street crosses water without a crossing edge.
> - **Demands.** A major (non-minor) crossing exists only for a demand, and the demand is stored as
>   tag `demand=through|straddle|district` on the crossing edge.
>   - `through`: an approach road crosses the river within 800 m of the settlement edge.
>     Approach crossings within 400 m of each other merge into one demand, with the roads bent to
>     the shared site.
>   - `straddle`: both banks are built, the smaller bank holds ≥ 600 people, and no bridge lies
>     within 250 m of that bank's main-street axis.
>   - `district`: a built district across the water holds ≥ 1 200 people and is reached by no other
>     demand.
>   There is no "fill up to a cap" step, and `bridgeCap` is removed.
> - **First bridge.** The first demand becomes a bridge if P ≥ `popMin(class)`: small 300, medium
>   2 000 (800 on a trunk road), large 8 000 (4 000 on a trunk road), great 30 000 (capital only).
>   Material is timber if `w` < 20 m or P < 3 000, otherwise stone (tag `material`). Below
>   `popMin` the fallback applies.
> - **Further bridges** come from a budget of P / 3 000 points. Each costs its class cost × monopoly
>   (1 for small and medium, 2 for large, 3 for great). Demands are served by descending
>   population-served / cost, while all of these hold:
>   (a) the demand is not yet served; a `through` demand must lie > 1 000 m along the river from
>   every existing bridge;
>   (b) spacing along the centreline to every other bridge is ≥ max(200, 4w) m, or ≥ 120 m on small
>   rivers;
>   (c) the budget is enough;
>   (d) a second bridge on a large river needs P ≥ 15 000.
> - **Navigation.** If a quay or port is generated on a river, no bridge lies downstream of the port
>   head. The lowest bridge above it is tagged `drawSpan=1`.
> - **Fallbacks.** Every unbuilt demand becomes exactly one of:
>   - a ford, if `w` ≤ 30 m, the river isn't tidal and the route is at most regional;
>   - a pontoon (`crossing.type` `bridge` with tag `pontoon=1`), if `w` > 100 m, the route is a trunk
>     road and P ≥ 15 000;
>   - a ferry otherwise.
>   The reason is logged at DEBUG: `popMin`, `budget`, `spacing` or `navigation`.
> - **Site within a demand.** Sites within 300 m of the demand's ideal point are scored:
>   `−w/w_min − 0.5·d_main/100 + 0.5·on_route + 0.3·near_castle_or_market`, where `d_main` is the
>   distance to the main-street axis. A crossing never moves more than 300 m off its route's natural
>   line just to save span. Each bridge has a street at both ends, and a gate at the bridgehead if the
>   town is walled.
> - **Internal bridges** (`straddle`/`district`, no approach road) also need a kept lot within
>   `BRIDGE_LOT_REACH` (120 m, i.e. the bridgehead stub plus one lot depth) of each end, after lot
>   selection. If not, the bridge is removed, its demand falls back, and the street pruning runs again.
> - Both town strategies use these rules. `organic.wards` drops its own crosser-ranked bridges.
>   Villages use them too: a village of ≥ 300 people may now bridge a small river.

**FR-31**
Replace:
> Bridge count is
>   capped by population. Fords need river width ≤ `FORD_MAX_RIVER_WIDTH_M`. Ford and ferry ends are
>   `landing` nodes. After street growth, extra bridges link major streets that meet opposite banks,
>   up to the cap.

With:
> Bridges are
>   demand-driven and budgeted (§6.4) [Amendment 8]. Ford and ferry ends are `landing` nodes.

**§6.5.2 step 4**: replace "Ward bridges follow the §6.4 rule that town bridges land among houses.
[Amendment 7]" → "Ward bridges come from the §6.4 demands. [Amendments 7, 8]"

**§8.2**:
- Rows `BRIDGE_MIN_POPULATION`, bridge cap (if present), `FORD_MAX_RIVER_WIDTH_M` (25) → replaced
  by `BRIDGE_PARAMS` (§6.4) [Amendment 8].
- Row `BRIDGE_LOT_REACH` → 120 m [VERIFY], "the bridgehead stub plus one lot depth".

**§13**:
- Replace "Every non-approach bridge has a lot within 60 m of both bridgeheads." with "Every
  non-approach bridge has a lot within 120 m of both bridgeheads."
- Add:
> - Bridges [Amendment 8] (20 seeds, all river presets, villages included). Every major crossing
>   carries a `demand` tag. Every demand ends as exactly one bridge, ford, ferry or pontoon. Bridge
>   spacing holds. No town has more bridges than its budget allows. Calibration setups with fixed
>   water and population (York-like: P 11 000, medium river, one road → 1 bridge; Norwich-like:
>   P 15 000, small river straddled → 4–6; Durham-like: two routes 1.5 km apart → 2; Cologne-like:
>   great river, P 40 000, no trunk road → 0 bridges, a ferry) give those counts. The test asserts
>   which demand kinds were exercised.
- The ward-city "river is bridged in most seeds" assertion (16a) is replaced by: "a ward-city whose
  smaller bank holds ≥ 600 people has a bridge or a logged fallback."

#### [C2] Served streets by frontage
**§6.5.1 step 9**, in the amendment-7 sentence, replace "A non-approach street edge must have a
kept lot within `STREET_LOT_REACH` (60 m [VERIFY]) of its midpoint." with:
> A non-approach street edge must be the `frontage` of at least one kept lot that carries derived
> buildings or a landmark (open, yard and market lots don't count unless a landmark stands on them).
> [Amendment 8]

**§8.2**: remove `STREET_LOT_REACH`.

**§13 "Served streets and bridges"**: replace "every non-approach street edge has a lot within 60 m
of its midpoint" with "every non-approach street edge fronts a kept lot with buildings or a landmark".

#### [C3] Roadmap
Add under M3: "Era layers after 1800 get a fresh bridge budget, and the crossing monopoly lapses
(Alexey, 2026-11-21)."
Add under the editor milestone: "A user may add a bridge with no demand; no warning is shown
(Alexey, 2026-11-21)."

**Header**: append amendment 8.

## 3. Impact Table

| Consumer | Disposition | Reason |
|---|---|---|
| §6.4, FR-31, §6.5.2 step 4, §8.2, §13 | UPDATE | patches |
| `bridgeCap` in tuning.ts, `addExtraBridges`, the wards bridge loop (16a/16c) | UPDATE → 19a | replaced by demands |
| §6.5.7 spines | UNAFFECTED | spines target whatever bridges exist |
| Card 18b/18b2's served code | UPDATE → 19b | frontage instead of proximity |
| village crossings test (16b's ford/ferry counts) | UPDATE → 19a | villages ≥ 300 may now bridge a small river |
| INV-05, INV-08 | UNAFFECTED | a pontoon is a `bridge` crossing; landing rules unchanged |
| CityParams v1 | UNAFFECTED | no bridge fields |
| roadmap | UPDATE | [C3] |

## 4. Contradiction Check

Paired: 16a's "ward-city bridged in ≥ 75% of seeds" ↔ demand rules (a one-bank city gets no bridge).
Resolved by replacing the assertion (§13 patch).
Paired: a minor bridge "anywhere a street meets water" ↔ the served-street rule. A minor bridge on a
non-approach street that fronts no lots is pruned with its street. Holds.

## 5. Invariant Ledger

Every `BRIDGE_PARAMS` value is [VERIFY], with its invariant stated beside it in §6.4.

## 6. Re-issue List

| Card | Kind | Covers |
|---|---|---|
| 19a — Demand-driven crossings | NEW (replaces the cap and extra-bridge logic) | [C1] |
| 19b — Streets need fronting houses | DELTA on 18b/18b2 | [C2] |
| 19c — Gallery regeneration | NEW | [C1], [C2] |

**Step 19a — Demand-driven crossings.**  model: sonnet · parallel-ok: no · depends: Step 18c
Goal: every crossing in every town and village comes from a §6.4 demand, under the budget, spacing, navigation and fallback rules; the calibration setups give the §13 Bridges counts.
Read: §6.4, FR-31, §6.5.2 (step 4), §6.5.7, §8.2, §13 (Bridges, Served streets and bridges, Spines)
Files: packages/layers/src/shared/{crossings,approach,town,served}.ts, src/strategies/{organic-wards,village}.ts, src/tuning.ts (`BRIDGE_PARAMS`; remove `bridgeCap`, `BRIDGE_MIN_POPULATION`), test/bridges.test.ts (new: calibration setups + per-seed checks helper), test/{town,city,wards,village}.test.ts (wire the helper into the existing per-seed loops; replace 16a's 75% assertion), test/culture.test.ts (re-pin)
Do:
- `BRIDGE_PARAMS` and water classes; demands `through`/`straddle`/`district` with tag `demand`; first bridge by `popMin`; budget, spacing and navigation for further bridges; fallbacks with logged reasons; site scoring; internal-bridge 120 m check after lot selection
- remove `addExtraBridges`, `bridgeCap` and the wards crosser-ranked bridge loop; wards uses the shared demands
- minor bridges where streets cross water < 8 m (no preset may have any; then a unit test with a narrow stream spec covers it)
- `npm run detlint`; re-pin culture
Done-check: `node --test packages/layers/test/bridges.test.ts` (calibration setups, small) passes; then per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then `village.test.ts` and `culture.test.ts`.
Out of scope: served-street frontage rule (19b); era layers; editor.

**Step 19b — Streets need fronting houses.**  model: sonnet · parallel-ok: no · depends: Step 19a
Goal: no non-approach street without a fronting lot that has buildings or a landmark (Alexey's CP-M2b: town s2, ward-town s2).
Read: §6.5.1 (step 9), §13 (Served streets and bridges), INV-07
Files: packages/layers/src/shared/{served,town}.ts, src/tuning.ts (remove `STREET_LOT_REACH`), test/served.ts, test/culture.test.ts
Do:
- served test by frontage (lot.frontage === edge, with buildings derived or a landmark); the connectivity exception stays (< 1% of edges)
- check town s2 and ward-town s2 by generating them; re-pin culture
Done-check: per file, three at a time, ONE batch: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges.

**Step 19c — Regenerate the gallery for CP-M2b.**  model: haiku · parallel-ok: no · depends: Step 19b
Goal: the gallery shows amendment 8; the README describes demand-driven bridges.
Read: §6.4, FR-82
Files: spikes/M2/gallery/index.html, packages/layers/README.md
Do:
- `npm run gallery -w @burgwright/layers`; README bridge section per §6.4 (demands, budget, fallbacks, minor bridges); `npm run detlint`, `npm run typecheck`
Done-check: 66 maps, 0 violations; detlint and typecheck pass.
Out of scope: code changes.

## 7. Downstream Contracts

None drafted. The roadmap records the decisions for M3 and for the editor milestone ([C3]).

## 8. Open Questions

None.
