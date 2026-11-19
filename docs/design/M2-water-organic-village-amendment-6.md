---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-11-19"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 amendment 6: wealth re-plots lots after selection

Source: card 17c blocked twice (bbbb5f0, f465a85; progress 241fd8c). When wealth set the frontage
width before subdivision, lot selection changed, and with it town shape. The fix depended on a core
factor that doesn't behave monotonically. City core median compactness reached 0.67–0.69 against a
minimum of 0.70, and port-town or confluence-town reached 0.79 against 0.80. Alexey chose option 3
on 2026-11-19: decouple wealth from selection.

## 1. Change Set

[B1] symptom: shape medians miss whenever wealth widths are on (city 0.69, port-town 0.79).
     → wrong decision: §6.5.1 step 8 / FR-32 "frontage width comes from wealth, computed per frontage
       segment before subdivision", together with the §8.2 built-area estimate from the wealth width
       curve. Both feed lot widths into lot selection and growth sizing.
     → [C1] CROSS-CUTTING / altered lifecycle: lots are cut at the base width and selected exactly as
       before amendment 4. **Re-plotting** after pruning then merges rich plots and splits poor ones
       within each frontage run, so the selected land is unchanged and only the boundaries inside it
       move. FR-21's lot-count target is restated in frontage, which re-plotting conserves.

## 2. Patches

**§6.5.1 step 8**
Replace:
> 8. **Blocks and lots** (FR-32). Lot depth is 25–60 m in the core, shallower in suburbs. Frontage
>    width comes from wealth (§6.5.5), computed per frontage segment before subdivision. [Amendment 4]

With:
> 8. **Blocks and lots** (FR-32). Lot depth is 25–60 m in the core, shallower in suburbs. Lots are cut
>    at the base width (`LOT_DIMS`), as before amendment 4; wealth re-plots them after step 9
>    (§6.5.5). [Amendment 6]

**§6.5.1 step 9**: append after "…spines included, are kept). [Amendment 5]":
> Then wealth re-plotting (§6.5.5) runs on the kept lots. [Amendment 6]

**§6.5.2 step 6**
Replace:
> wealth per §6.5.5 uses distance from the plaza cell. [Amendment 4]

With:
> wealth per §6.5.5 uses distance from the plaza cell; re-plotting runs after lot selection.
> [Amendments 4, 6]

**FR-32**
Replace:
> Lot frontage width depends on lot
>   wealth (§6.5.5); the depth rule is unchanged. [Amendment 4]

With:
> Lots are cut at the base width; their
>   final frontage width comes from wealth re-plotting after selection (§6.5.5). The depth rule is
>   unchanged. [Amendments 4, 6]

**FR-21**
Replace:
> - FR-21 [REQUIRED] — Generated residential plus farm lot counts fall within ±10% of the target. A
>   test asserts this for every preset and seed.

With:
> - FR-21 [REQUIRED] — Generated residential plus farm lot counts fall within ±10% of the target. A
>   test asserts this for every preset and seed. In towns, residential lots are counted in **base-plot
>   equivalents**: the summed frontage width of residential lots per zone (core, suburb, shanty)
>   divided by that zone's mean `LOT_DIMS` width. Re-plotting conserves frontage. [Amendment 6]

**§6.5.5**, replace the "Frontage width" bullet:
> - Frontage width: `width = lerp(5.5, 20, w^1.5) ± 1 m` (rich ≈ 12–20 m: merged burgage plots;
>   poor ≈ 5.5–8 m).

With:
> - **Re-plotting** [Amendment 6]. Lots are cut and selected at the base width. After pruning, each
>   **frontage run** is re-cut. A run is a maximal sequence of adjacent kept residential lots in one
>   block, on the same frontage edge and in the same zone. It ends at any non-residential, open,
>   market, civic, religious or yard lot. Walk the run along its frontage from the end nearer the
>   market. Each new lot takes the target width `lerp(5.5, 20, w^1.5) ± 1 m`, with w the wealth at
>   the current frontage point and the ±1 m from stream `[seed, layer, "replot", first base lot id]`.
>   Cut lines are perpendicular to the frontage across the run's union. A remainder under 5.5 m joins
>   the previous lot. A run shorter than 5.5 m stays one lot. The union of a run's lots, and so the
>   selected land, is unchanged. Wealth tags are re-evaluated at each new lot's frontage midpoint.
>   New lots take ids in frontage order, as lots do today. Rich ≈ 12–20 m (merged burgage plots);
>   poor ≈ 5.5–8 m.

**§8.2 built-area estimate row**
Replace:
> lots × mean lot area / 0.65 (streets and open space); mean lot area under the wealth width curve (§6.5.5), i.e. expected width × mean depth [Amendment 4]

With:
> lots × mean lot area / 0.65 (streets and open space); mean lot area at the base width (`LOT_DIMS`), since re-plotting conserves area [Amendment 6]

**Header**: append `; [6](M2-water-organic-village-amendment-6.md) (2026-11-19, wealth re-plots lots
after selection; approved, folded in)` to **Amendments:**.

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 steps 8, 9 | UPDATE | patches above |
| §6.5.2 step 6 | UPDATE | patch above |
| FR-32 | UPDATE | patch above |
| FR-21 (lot counts ±10%) | UPDATE | counted in frontage, since merging and splitting change raw counts |
| §6.5.5 wealth formula, bonuses, storeys, invariants | UNAFFECTED | same w; the top-decile-frontage invariant now holds by construction |
| §8.2 built-area estimate | UPDATE | back to the base width (pre-amendment-4 sizing) |
| §13 Shape thresholds | UNAFFECTED | the selected land is the pre-17c selection, which passed |
| §13 Wealth criterion | UNAFFECTED | same invariants |
| FR-40 / §6.6 merchant (width ≥ 12 m) and courtyard (≥ 1 500 m²) houses, Step 17d | UNAFFECTED | rich lots are still 12–20 m wide |
| §6.5.4 markets, §6.5.6 civic (merge 1–3 adjacent lots) | UNAFFECTED | they take re-plotted lots; their siting order (wealth final first) is kept by step 10 |
| INV-L1, INV-L2 | UNAFFECTED | the re-cut stays inside each run's union, which lies inside its block |
| REBIND tolerances (Step 14a) | UNAFFECTED | same-seed replay is exact; lot positions shift only on a reseed |
| Villages | UNAFFECTED | no wealth |
| Step 17c (implemented, blocked) | UPDATE → DELTA | Step 17c3 below |

## 4. Contradiction Check

Paired: FR-21 lot-count target ↔ re-plotting, which changes the lot count.
  Verdict: CONFLICT if counted per lot. Resolution: count in base-plot equivalents (frontage), which
  re-plotting conserves (patch to FR-21).
Paired: §8.2 built-area estimate ↔ selection at the base width. Both use `LOT_DIMS` now. Holds.

## 5. Invariant Ledger

| Value | Invariant | Supplied number | Verify? |
|---|---|---|---|
| minimum re-plot width | ≥ the narrowest plausible medieval plot | 5.5 m (unchanged from amendment 4) | no |
| FR-21 tolerance in frontage | same ±10% as the count rule | ±10% | 20-seed test |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 17c3 — Wealth re-plotting (delta on 17c) | DELTA | 17c attempts at bbbb5f0, f465a85 (blocked) | [C1] |

**Step 17c3 — Wealth re-plots lots after selection (delta on 17c).**  model: sonnet · parallel-ok: no · depends: Step 17b2
Goal: town lots carry wealth, widths and storeys per §6.5.5, and every §13 Shape threshold passes, because selection is the same as before 17c.
Read: §6.5.5, §6.5.1 (steps 8, 9), §6.5.2 (step 6), FR-21, FR-32, FR-41, §8.2 (built-area estimate), §13 (Wealth, Shape, Performance)
Files: packages/layers/src/shared/{lots,town,replot}.ts (replot new), src/strategies/{organic-streets,organic-wards}.ts, src/size/model.ts, src/tuning.ts, test/wealth.test.ts, test/culture.test.ts, the FR-21 count test
Do:
- keep from the 17c attempts: `wealthOf` and its bonuses and noise, `wealth` tags, storeys, `District.wealth`, the wards plaza clip to its largest dry piece, wealth.test.ts
- revert the selection and sizing tuning to its values at df7e479: lot cutting at `LOT_DIMS` width (no `wealthAt` at subdivision), the size/model mean lot area, the organic-streets rCore factor and growth `meanW`, the wards built-area factor. Drop `SUBURB_WEALTH_FLOOR` and `CORE_MEAN_W15`/`SUBURB_MEAN_W15` if they become unused
- implement re-plotting per §6.5.5 after pruning (both strategies), and FR-21 counting in base-plot equivalents
- re-pin culture.test.ts hashes for changed presets
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts packages/layers/test/culture.test.ts` passes, run once at the end as one blocking command (~35 min); `node packages/layers/scripts/timings.ts --presets city`: report the median and the load average (`uptime`) next to it.
Out of scope: building shapes (17d), markets, civic; changing any §13 threshold (if one can't be met, stop and report the measured medians).

## 7. Downstream Contracts

None. No drafted downstream doc consumes lot widths or FR-21.

## 8. Open Questions

None. Alexey chose this design on 2026-11-19 and asked for a Sonnet dispatch; he is pinged only if
two attempts fail.
