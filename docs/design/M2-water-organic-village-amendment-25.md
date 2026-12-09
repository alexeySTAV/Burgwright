---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-09"
caller-mode: "human"
change-count: 10
cross-cutting-count: 9
contradictions-found: 3
contradictions-resolved: 3
open-questions-count: 0
reissue-count: 8
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

<!-- approved by Alexey 2026-12-09 ("fold the amendment once it's ready"); folded 2026-12-09 -->
# M2 Amendment 25: research fidelity of plots, buildings and cover; relative ranks; cp6 answers

Inputs: Alexey's answers to the cp6 morning questions (2026-12-09: A tolerance, relative ranks, hump,
through depth, perf deferred, "stick to research, no relaxing"); the research-fidelity audit
`spikes/M2/research-audit.md` and Alexey's round-2 answers to it (all audit proposals accepted);
round-3 answers (2026-12-09, this interview): rank cuts mid-band, back courts 0 → 10 → 30%,
relative merchant gate. Also folds the unfinished Step 30j (uncommitted WIP in the tree).

Research sources cited below: BR = `spikes/M2/buildings/RESEARCH.md`; CR =
`spikes/M2/cover-research/REPORT.md`. Perf (Q6) is deferred: no card here.

## 1. Change Set

[B1] symptom: rank bands miss on river-town/port-town and drift with every footprint change (town s0
     r1 20.0%, r4 27.3%; city r1 7.7%; 30c blocked).
     → wrong decision: §6.5.1 step 8 ranks by absolute V thresholds (`RANK1_V`, `RANK4_V`), while the
       field's V range differs per town.
     → [C1] CROSS-CUTTING / changed data contract — rank 1 and rank 4 become length quantiles of V
       over the town's frontage (rank 1 top 14%, rank 4 bottom 17%), computed per calibration pass.
[C2] CROSS-CUTTING / changed default — `|ΔA|` tolerance of the rebuild equality (§13 Land value)
     1e-9 → 0.015 (`|ΔC|` stays 1e-9).
[B2] symptom: merchants 0.2% of households with spec weights (29c2 used merchant weight 140); the
     hump never engages (V ≤ 0.65 < 0.75); top/bottom wealth deciles 1.13–1.40.
     → wrong decision: absolute wealth gates (`WEALTH_MERCHANT`, `WEALTH_COURTYARD`) and
       `LV_RING_V` 0.75 set against a V range the field never reaches.
     → [C3] CROSS-CUTTING / changed default + data contract — `LV_RING_V` 0.6; merchant/inn gate =
       top 10% of the town's W, courtyard aim = top 2%; household weights back to the spec table;
       29c2's `LV_W0` −0.1 / `LV_WC` 1.3 ratified.
[C4] CROSS-CUTTING / changed default — through plots: block depth ≤ 1 × the depth cap
     (`THROUGH_DEPTH_FACTOR` 1; doc said 2). Ratifies 29e.
[B3] symptom: median core depth 19–26 m against §13's 25–40; block constants cannot reach it
     (8 000 m² ÷ 150 m = 53 m blocks); cover targets unreachable on deep plots.
     → wrong decision: Amendment 23 took BR's planned-borough *default* depth (30–60) as the dense-core
       median; BR §4.2 gives D 20–30 in dense cores, rank 1 deepest, rank 4 15–30.
     → [C5] CROSS-CUTTING / changed invariant — median core depth 20–30 m; per-rank medians (rank 1
       30–45, rank 2 25–40, ranks 3–4 15–30); depth cap per rank; ownership mid-line weighted by rank
       so rank 1 is deeper than the lane side; thickness rule 2 × 20 m; block half-width retuned.
[B4] symptom: 29d's cover constants 0.70/0.64/0.30 base exceed the reachable maximum; wings widened
     to 1.6× the table; total depth cap 20 m against research 15 m.
     → wrong decision: §6.6 "Cover targets per rank" (40–52/33–42/17–28%) are spike tuning values at
       D 16–18, not research numbers; cover falls as 1/D.
     → [C6] CROSS-CUTTING / changed data contract — the per-rank target becomes a **built depth**
       (range + wing along the plot): ranks 1–2 12–15 m, rank 3 10 m, rank 4 6 m; wings ≤ the
       table's width; total cap 15 m (merchant, inn exempt); aspect ≤ 4. Coupling note on the cover
       band: cover × D ≈ 12 m, tune D, not cover.
[C7] CROSS-CUTTING / new entity kind — **back courts**: repletion houses behind the street house
     (BR §3 alley_court_house, tenement_row_rear; §4.8), on rank 1–3 plots ≥ 28 m deep, era-scaled
     share 0% (≤ 1450) → 10% (1600) → 30% (1750–1800); changes the open-tail rule.
[B5] symptom: plot widths 6–10 m only 90–92%; cottages on 8 m plots get 40 m² ranges.
     → wrong decision: the fraction table was truncated (0.5, 1.75, 2 dropped) and clamped to
       [6, 10]; ranks 3–4 cannot reach research widths 4.5–6.5; house type ignores frontage.
     → [C8] CROSS-CUTTING / changed data contract — full Conzen fraction table, module per rank
       (ranks 3–4 narrower), house type matched to the plot's frontage. Supersedes the 2026-12-08
       "6–10 m ≥ 99%" rule (Alexey, round 2).
[C9] CROSS-CUTTING / changed invariant — §13 Households thresholds restated as measurable research
     quantities: frontage built counts the plot's own passage; wings over rectLike plots; the open/yard
     quantity defined; built depth, depth by rank and back-court share added. No threshold relaxed.
[C10] PURELY-ADDITIVE — card 30j1 finishes Step 30j (uncommitted WIP: compact croft/remainder lots,
     narrower band fallback, `fitRectangle`/`rectLike`, fallback footprint rectangle,
     `lots-sound.test.ts`).

## 2. Patches

#### [C1] Relative street ranks

**§6.5.1 step 8 — Street rank**
Replace:
> - **Street rank** [Amendment 24; replaces the distance and g bands]. Each slot gets a rank from
>   its frontage value V (§6.5.8) and its edge class:
>   - 1: plaza frontage, or a `street`-class-or-wider or quay edge with V ≥ `RANK1_V` (0.55
>     [VERIFY]);
>   - 2: any other `street`-class-or-wider or quay edge with V ≥ `RANK4_V`;
>   - 3: a `lane` with V ≥ `RANK4_V`;
>   - 4: V < `RANK4_V` (0.22 [VERIFY]), suburb ribbons, and edges outside the outline.
>
>   Shanty plots are rank 4 and `informal=1`. A series takes the rank of its first slot for its
>   module draw. Each plot's `rank` tag is its own slot's rank. Invariants (tune the constants,
>   not the bands): rank 1 is 8–20% of core frontage, all of it within 0.6 R_core of the
>   `market-main` or `quay-head` source; rank 4 is 10–25% of plots inside the outline, ≥ 80% of
>   them beyond 0.6 R_core.

With:
> - **Street rank** [Amendment 24; Amendment 25: relative thresholds]. Each slot gets a rank from
>   its frontage value V (§6.5.8) and its edge class, against two thresholds computed per town and
>   per calibration pass:
>   - **Frontage samples.** After step 7b, sample V every 1 m along every block frontage inside the
>     town outline (street, lane, quay and plaza edges; both sides of an edge are separate frontage).
>     Each sample weighs 1 m.
>   - `V1` = the V above which the samples of plaza, `street`-class-or-wider and quay frontage,
>     plaza first, then highest V first, make up `RANK1_SHARE` (0.14) of all frontage inside the
>     outline. `V4` = the V below which the lowest samples make up `RANK4_SHARE` (0.17) of it.
>     Ties are broken by sample order (edge id, then arc length), so both are deterministic.
>   - 1: plaza frontage, or a `street`-class-or-wider or quay edge with V ≥ `V1`;
>   - 2: any other `street`-class-or-wider or quay edge with V ≥ `V4`;
>   - 3: a `lane` with V ≥ `V4`;
>   - 4: V < `V4`, suburb ribbons, and edges outside the outline.
>
>   `RANK1_V` and `RANK4_V` are removed. Shanty plots are rank 4 and `informal=1`. A series takes
>   the rank of its first slot for its module draw. Each plot's `rank` tag is its own slot's rank.
>   Invariants: rank 1 is 14% ± 3 points and rank 4 is 17% ± 3 points of the frontage length inside
>   the outline (Alexey 2026-12-09: midpoints of the old 8–20% and 10–25% bands); all rank 1
>   frontage lies within 0.6 R_core of the `market-main` or `quay-head` source; ≥ 80% of rank 4
>   frontage inside the outline lies beyond 0.6 R_core. The two shares are constants by decision,
>   not tuning knobs; if a location invariant fails, tune the field (§6.5.8), not the shares.

Rationale: absolute thresholds cannot fit towns whose V ranges differ (30c blocked); a rank is a
position in the town's own hierarchy (London 1693/4 ratios are relative too).

**§13 Land value — rank bands**
Replace:
> - rank bands per §6.5.1 step 8 (rank 1 8–20% of core frontage; rank 4 10–25%, ≥ 80% beyond
>     0.6 R_core);

With:
> - rank shares per §6.5.1 step 8 (rank 1 14% ± 3 and rank 4 17% ± 3 points of frontage length
>     inside the outline; all rank 1 within 0.6 R_core of its source; ≥ 80% of rank 4 beyond
>     0.6 R_core);

#### [C2] A tolerance

**§13 Land value — rebuild equality**
Replace:
> - `landValueFromModel` equals the generation field at every plot frontage point (|ΔC|, |ΔA|
>     ≤ 1e-9);

With:
> - `landValueFromModel` equals the generation field at every plot frontage point: |ΔC| ≤ 1e-9,
>     |ΔA| ≤ 0.015 (Alexey 2026-12-09; A's periphery term reads the model's outline, which differs
>     from the pre-plot outline by quantisation and the closed wall chain; W moves ≤ 0.005);

Rationale: measured |ΔA| 0.010–0.013 with the outline as the only source; C is exact.

#### [C3] Hump, relative wealth gates, household weights

**§6.5.8 — Wealth base**
Replace:
> - **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 0.1, LV_WA
>   0.3, LV_WC 0.8 [VERIFY], and the hump h:
>   - h(V) = V for V ≤ `LV_RING_V` (0.75);

With:
> - **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 −0.1, LV_WA
>   0.3, LV_WC 1.3 [VERIFY; Step 29c2, ratified by Amendment 25]. Invariant they serve: the §13
>   Wealth core/edge gap (≥ 0.3) and decile ratio (≥ 1.5); tune them, not those numbers. The hump h:
>   - h(V) = V for V ≤ `LV_RING_V` (0.6, Alexey 2026-12-09; was 0.75, which no town's V reached);

**§6.5.5 — Households, merchant gate**
Replace:
> - `merchant` only with wealth ≥ `WEALTH_MERCHANT`;

With:
> - `merchant` and `inn` only on slots with w ≥ `W_merchant`, the 90th percentile of W over the
>   town's frontage samples (§6.5.1 step 8; W per sample from the field, no noise) [Amendment 25;
>   was the absolute `WEALTH_MERCHANT`, which stays for lots without a `household` tag, §6.6];

**§6.5.5 — weights note**
Replace:
>   (Spike weights [VERIFY]; the invariant is the frequencies of RESEARCH §3: cottages and row houses
>   are the majority; merchant houses ≈ 5% and inns ≈ 3% of town households.)

With:
>   (Spike weights [VERIFY]; the invariant is the frequencies of RESEARCH §3: cottages and row houses
>   are the majority; merchant houses ≈ 5% and inns ≈ 3% of town households. Amendment 25: the code
>   uses this table as written; 29c2's rank 1 merchant 140 / inn 10 / shop 25 and rank 2 merchant
>   14 / inn 8 are retired. If the §13 shares miss, tune `W_merchant`'s percentile (0.85–0.95), not
>   the table.)

**§6.5.5 — Planned wide plots, courtyard aim**
Replace:
>   - A merchant slot with w ≥ `WEALTH_COURTYARD` (0.85 [VERIFY]) aims for a plot of ≥ 600 m²:

With:
>   - A merchant slot with w ≥ `W_courtyard`, the 98th percentile of the same samples
>     [Amendment 25; was `WEALTH_COURTYARD` 0.85], aims for a plot of ≥ 600 m²:

**§8.2 — `WEALTH_MERCHANT` row**
Replace:
> | `WEALTH_MERCHANT` | 0.7 | roughly the top 15–25% of core lots are merchants' [Amendment 4] |

With:
> | `WEALTH_MERCHANT` | 0.7 | roughly the top 15–25% of core lots are merchants' [Amendment 4]; lots without a `household` tag only. Household slots use the relative gate `W_merchant` (§6.5.5) [Amendment 25] |

#### [C4] Through depth factor

**§6.5.1 step 8 — Waterfront, through plots**
Replace:
>     - Through plots: a block lying between a street and a quay, with depth ≤ 2 × `PLOT_DEPTH_MAX_M`,

With:
>     - Through plots: a block lying between a street and a quay, with depth ≤ `THROUGH_DEPTH_FACTOR`
>       (1) × the street side's depth cap [Amendment 25; at 2 every quay block became through plots
>       and no wharf plots were left (29e)],

#### [C5] Core depth from research

**§6.5.1 step 6 — Density gradient**
Replace:
>     `BLOCK_AREA_EDGE` (26 000 m²). Max block length runs 150 → 250 m, and half-width 40 → 54 m
>     [Amendment 23; was 120 and 30]. Invariant these serve: the median core plot depth (§6.5.1 step 8)
>     is 25–40 m. Tune the constants, not the band.

With:
>     `BLOCK_AREA_EDGE` (26 000 m²). Max block length runs 150 → 250 m, and half-width 30 → 45 m
>     [VERIFY; Amendment 25; was 40 → 54]. Invariant these serve: the median core plot depth (§6.5.1
>     step 8) is 20–30 m (BR §4.2: D 20–30 in dense cores, blocks 40–60 m). Tune the constants, not
>     the band. Coupling: block width ≈ 2 × median D, so `BLOCK_AREA_CORE` ÷ the core block length
>     must stay ≥ 40 m.

**§6.5.1 step 6 — Thickness**
Replace:
>       2 × `PLOT_DEPTH_MIN_M` (25 m) between opposite frontages is heavily penalised. A piece is

With:
>       2 × `PLOT_DEPTH_MIN_M` (20 m [Amendment 25; was 25]) between opposite frontages is heavily penalised. A piece is

**§6.5.1 step 8 — Depth**
Replace:
>     - A strip runs back until it meets the strips of the opposite series. A point belongs to the
>       plot whose street line is nearer, so the mid-line is where opposite series meet and the
>       bisector decides at block corners.
>     - Depth is capped at `PLOT_DEPTH_MAX_M` 40 → 60 m along g.

With:
>     - A strip runs back until it meets the strips of the opposite series. A point belongs to the
>       plot with the smallest d ÷ `DEPTH_AIM_M[rank]`, with d the distance to its street line
>       [Amendment 25; was plain d]: the mid-line between opposite series shifts toward the
>       lower-rank side, so a main-street plot backing onto a lane is the deeper one. The weighted
>       bisector decides at block corners.
>     - `DEPTH_AIM_M` by rank 1–4: 37, 32, 22, 22 m [VERIFY]. Depth is capped at
>       `PLOT_DEPTH_MAX_M` by rank: 45, 40, 30, 30 m [Amendment 25; was 40 → 60 along g]. Land beyond
>       the cap is remainder (below).
>     - Invariant (BR §2, §4.2; tune `DEPTH_AIM_M` and the block constants, not the bands): median
>       core plot depth 20–30 m; median by rank 1: 30–45, 2: 25–40, 3–4: 15–30 m.

**§6.5.1 step 6 — Edge lanes**: unaffected (see impact table).

**§13 Households — depth**
Replace:
>   - median core plot depth 25–40 m;

With:
>   - median core plot depth 20–30 m; medians by rank within §6.5.1 step 8's bands (rank 1 30–45,
>     rank 2 25–40, ranks 3–4 15–30 m), reported per rank;

**§8.2 — built-area estimate row**
Replace:
> | built-area estimate | lots × mean lot area / 0.65 (streets and open space); mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 8 m × core depth 25–40 m) [Amendments 6, 23] | gross density of a walled town about 150–300 people/ha; villages 10–40 people/ha |

With:
> | built-area estimate | lots × mean lot area / 0.65 (streets and open space); mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 6.5 m × core depth 20–30 m) [Amendments 6, 23, 25] | gross density of a walled town about 150–300 people/ha; villages 10–40 people/ha |

#### [C6] Built depth per rank instead of cover percentages

**§6.6 Households — Rear wing**
Replace:
>   - **Rear wing.** Width 3–5 m (type table), attached to the back of the street range along one side
>     line, away from a corner end. Its length is solved from the rank cover target below, capped at a
>     total depth of 20 m and 0.66 of plot depth. Both sides are tried.

With:
>   - **Rear wing.** Width from the type table (3–5 m; never widened beyond it [Amendment 25]),
>     attached to the back of the street range along one side line, away from a corner end. Its
>     length is solved from the rank's built depth below, capped at a total depth (range + wing) of
>     `BUILT_DEPTH_CAP_M` (15 m, BR §6; merchant and inn use their table dimensions) and 0.66 of
>     plot depth. Both sides are tried.

**§6.6 Households — Shapes, aspect**
Replace:
>     Aspect ≤ 5, except named long types (inn wing, almshouse row, warehouse range). The Shape rule

With:
>     Aspect ≤ 4 (BR §6) [Amendment 25; was 5], except named long types (inn wing, almshouse row,
>     warehouse range). The Shape rule

**§6.6 Households — Cover targets per rank**
Replace:
>   - **Cover targets per rank** (solved per plot, tuning [VERIFY]): rank 1–2 40–52%, rank 3 33–42%,
>     rank 4 17–28%. These serve the Built cover band below. Tune them, not the band.

With:
>   - **Built depth per rank** [Amendment 25; replaces the per-rank cover targets, which were spike
>     tuning at D 16–18]. The street range plus the wing reach a built depth (measured along v from
>     the frontage) drawn from the building stream: ranks 1–2 12–15 m, rank 3 9–11 m, rank 4 5–7 m
>     (BR §6: range 5–9, total 15 with a rear wing; York 7.5 m). A type whose range alone exceeds the
>     rank's depth keeps its range and gets no wing. Outbuildings and back courts come on top.
>     Invariant: median built depth per rank within the band; the Built cover band below follows
>     from it at research depths (cover × D ≈ 12 m). Tune plot depth (§6.5.1 steps 6, 8), never
>     the built depths or the cover band.

**§6.6 — Built cover, coupling note**
Replace:
>   20–35% over suburb districts (median over 5 seeds of `town`, `walled-town`, `city`). These ranges
>   are the invariant the constants above serve; tune the constants, not the ranges.

With:
>   20–35% over suburb districts (median over 5 seeds of `town`, `walled-town`, `city`). These ranges
>   are the invariant the constants above serve; tune the constants, not the ranges. Coupling
>   [Amendment 25, research audit]: block cover ≈ built depth ÷ plot depth (≈ 12 m ÷ D for the
>   research type mix, × ~0.9 for passages, unbuilt corners and gardens), so 35–50% needs median core
>   D ≈ 20–30 m. Tune D and back courts, never the built depths.

#### [C7] Back courts

**§6.6 Households — Tail**
Replace:
>   - **Tail.** On rank 1–3 plots the back 30% of plot depth stays open (RESEARCH §1 rule 5).

With:
>   - **Tail.** On rank 1–3 plots the back 30% of plot depth stays open (RESEARCH §1 rule 5), except
>     on a back-court plot (below).
>   - **Back court** [Amendment 25] (BR §3 `alley_court_house`, `tenement_row_rear`; §4.8: 17th-c.
>     repletion of burgage tails; Lübeck Gänge). A plot tagged `backcourt=1` gets a back range: a
>     row 4–5 m deep across 60–100% of the plot width (short side ≥ 3 m; if the plot is narrower
>     than 6 m, a range of 3.5–4.5 m along the side line instead), set against the rear boundary
>     (or up to 4 m in front of it). Between it and the end of the wing or range stays an open court
>     ≥ 4 m deep. Access: a pend through the street range (`pend=1`) on ranks 1–2, a foot gap
>     passage (1.2–1.5 m) on rank 3. The back range has `use: house` and tag `backcourt=1`. If no
>     back range fits the Shape rule, the plot keeps its open tail (counted in the progress entry).

**§6.5.5 — insertion after the Planned wide plots bullet** (new bullet)
Insert:
> - **Back courts** [Amendment 25]. A rank 1–3 household plot (not merchant, inn or warehouse
>   through plot) whose depth is ≥ `BACKCOURT_MIN_DEPTH_M` (28) gets tag `backcourt=1` with
>   probability p(era.to): 0 for era.to ≤ 1450, linear to 0.10 at 1600, linear to 0.30 at 1750,
>   0.30 to 1800 (1800 if `era.to` is absent; Alexey 2026-12-09). The draw uses stream
>   `[seed, layer, "backcourt", plotId]`. Core derive reads only the tag, so it stays era-free.
>   Invariant: share of eligible plots with the tag within ±5 points of p(era.to) for a preset with
>   ≥ 40 eligible plots.

#### [C8] Research widths, type matched to frontage

**§6.5.1 step 8 — Series**
Replace:
>     corners. Each series draws a module m in [6, 10] m from stream
>     `[seed, layer, "series", blockId, sideIdx]`. Ranks 1–2 lean toward 7.5–10 m, and ranks 3–4
>     toward 6–7.5 m.

With:
>     corners. Each series draws a module m from stream `[seed, layer, "series", blockId, sideIdx]`:
>     ranks 1–2 in [4.5, 6.5] m, ranks 3–4 in [3.6, 5] m [VERIFY; Amendment 25; was [6, 10] for all].

**§6.5.1 step 8 — Plot widths**
Replace:
>   - **Plot widths.** Each plot is m × a fraction drawn from {0.75: 10, 1: 38, 1.25: 15, 1.5: 13}
>     (Conzen's Alnwick Table I, renormalised), clamped to [6, 10] m. The last plot absorbs the
>     remainder within [6, 10] m, or the series re-spreads its widths evenly.
>     - A series of length L in (10, 12) m becomes one plot (≤ 12 m), counted as relaxed.
>     - A series shorter than 6 m is no series: its frontage joins the corner plot next to it.
>     - Only amalgamated plots (merchant house, inn, §6.5.5) and corner plots exceed 10 m. Invariant:
>       ≥ 99% of other plots are 6–10 m wide (5.5–12 m hard). No halving below 6 m (a later-era lever).
>     - Informal plots: 4–6 m, no module.

With:
>   - **Plot widths** [Amendment 25; supersedes the 2026-12-08 6–10 m rule]. Each plot is m × a
>     fraction drawn from {0.5: 6, 0.75: 8, 1: 33, 1.25: 16, 1.5: 18, 1.75: 15, 2: 4} (Conzen,
>     *Alnwick* Table I, raw frequencies 0.5a–1.75a renormalised to 96, plus BR's 2a at 4),
>     restricted to the fractions whose width fits the slot's household frontage range (below), and
>     clamped to [3.5, 14] m. The last plot absorbs the remainder within that range, or the series
>     re-spreads its widths evenly.
>     - A series shorter than 3.5 m is no series: its frontage joins the corner plot next to it.
>     - Informal plots: 4–6 m, no module.
>     - Invariant (BR §2 rank table; tune the modules, not the bands): median plot width rank 1
>       6–7.5 m, rank 2 5.5–7.5, ranks 3–4 4.5–6 m; ≥ 95% of non-amalgamated, non-corner formal
>       plots 4–12 m wide.
>   - **Type fits frontage** [Amendment 25] (BR §3). The household is drawn first (§6.5.5), then the
>     plot width is drawn within its type's frontage range: cottage 3.3–5.5, row-house 3.3–6.5,
>     shop-house 5–9, workshop 4.5–8, smithy 4.5–7, hall-house 7–10 m (merchant and inn: their
>     planned ranges). If the series' remaining length cannot take the type's minimum, the slot
>     redraws once among types that fit, then takes `row-house` or `cottage`.

**§6.5.1 step 9 — Infill wording**
Replace:
>   lots along it: both sides, cut as step 8 series plots of the edge's rank (strips, 6–10 m module, households per §6.5.5)

With:
>   lots along it: both sides, cut as step 8 series plots of the edge's rank (strips, rank module, households per §6.5.5)

**§13 Households — widths**
Replace:
>   - plot widths: ≥ 99% of non-amalgamated, non-corner, formal plots are 6–10 m;

With:
>   - plot widths per §6.5.1 step 8: median by rank (1: 6–7.5, 2: 5.5–7.5, 3–4: 4.5–6 m) and
>     ≥ 95% of non-amalgamated, non-corner formal plots 4–12 m; every household's plot width within
>     its type's frontage range (§6.5.1 step 8, Type fits frontage) or counted as a fallback (≤ 5%);

#### [C9] §13 Households thresholds restated

**§13 Households — yard**
Replace:
>   - no `yard`/`open` lot without a landmark inside core blocks, beyond unbuildable gardens ≤ 1% of
>     core lot area;

With:
>   - quantity: the area of `yard` and `open` lots without a landmark inside core blocks (g < 0.6),
>     unbuildable gardens included, ÷ core lot area ≤ 1%. Open plot tails and courts are part of
>     their plots and do not count [Amendment 25];

**§13 Households — frontage, wings**
Replace:
>   - built frontage ≥ 90% on every rank 1–3 street: the share of frontage within 0.8 m of a building
>     of the fronting plot;
>   - rear wings on ≥ 85% of wing-eligible plots (type has a wing, F ≥ 5.5 m, depth for ≥ 3.4 m of wing
>     under the 0.66 D cap);

With:
>   - built frontage ≥ 90% on every rank 1–3 street: the share of frontage within 0.8 m of a building
>     of the fronting plot, or across that plot's own gap passage (a passage is part of the plot,
>     BR §3) [Amendment 25];
>   - rear wings on ≥ 85% of wing-eligible plots (type has a wing, the plot passes `rectLike`
>     (§6.6, Step 30j), F ≥ 4.5 m, the rank's built depth exceeds the type's range depth by ≥ 3 m,
>     and depth for ≥ 3.4 m of wing under the 0.66 D cap) [Amendment 25];
>   - median built depth (range + wing, along v) per rank within §6.6's bands; no wing wider than
>     its type's table width; aspect ≤ 4 except named long types [Amendment 25];
>   - back-court share per §6.5.5 (±5 points of p(era.to)), and every `backcourt=1` plot either has
>     a back range with its access passage or is counted as a fallback [Amendment 25];

**§13 Households — exercised list**
Replace:
>   The test reports each number per seed and asserts it exercised corner, amalgamated, through and
>   shallow-retyped plots.

With:
>   The test reports each number per seed and asserts it exercised corner, amalgamated, through,
>   shallow-retyped and back-court plots (back courts on at least one preset with era.to ≥ 1600; if
>   no M2 preset has one, the test sets era.to 1700 on a `town` request) [Amendment 25].

#### [C10] Finish Step 30j

No contract text. Card 30j1 in §10 (below). 30j's `rectLike` and `fitRectangle` are named in §13
(wings, above).

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 8 Street rank | UPDATE | patch [C1] |
| §6.5.1 step 9 Calibration (thresholds per pass) | UNAFFECTED | step 8 patch says thresholds are recomputed per pass; calibration loop shape unchanged |
| §6.5.1 step 9 Suburb ribbons, infill rank | UNAFFECTED | ribbons stay rank 4; infill uses "the edge's rank" via the same thresholds of the last pass |
| §6.5.5 Households (weighted by rank) | UNAFFECTED | consumes the rank tag, not the thresholds |
| §6.5.5 invariant "rank 1–2 richer than rank 3" | UNAFFECTED | still meaningful; ranks remain V-ordered |
| §6.5.8 field | UNAFFECTED | V definition unchanged; only its use for rank |
| §13 Land value rank bands | UPDATE | patch [C1] |
| §13 Households (rank-based numbers) | UNAFFECTED | ranks still exist |
| tuning.ts `RANK1_V`, `RANK4_V` | UPDATE | removed; `RANK1_SHARE` 0.14, `RANK4_SHARE` 0.17 (card 31a) |
| Card 30c, 30c1 (done) | UNAFFECTED | superseded by 31a; history |
| landfirst-plots "town" rank asserts, landvalue-town rank bands | UPDATE | card 31a |
| M3a C10 | UNAFFECTED | C10 restates §6.5.8, which says only "Street rank … follow from it" |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §13 Land value equality | UPDATE | patch [C2] |
| §6.5.8 "Rebuild from the model … same C and A" | UPDATE (wording only, in fold) | append "(A within §13's tolerance)" after "the same C and A" |
| landvalue-town.test A equality (todo) | UPDATE | becomes a hard assert at 0.015 (card 31a) |
| M3a C10 "returns the same C and A" | UPDATE | same wording, Downstream contracts |

#### [C3] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.8 Wealth base constants, `LV_RING_V` | UPDATE | patch [C3] |
| §6.5.8 hump drop by era | UNAFFECTED | drop applies above the new ring value as before |
| §6.5.5 merchant gate | UPDATE | patch [C3] |
| §6.5.5 inn gate | UPDATE | patch [C3] (inn now gated with merchant; was ungated) |
| §6.5.5 weights note / table | UPDATE | patch [C3]; table unchanged, code restored to it |
| §6.5.5 `WEALTH_COURTYARD` | UPDATE | patch [C3] |
| §6.5.5 storeys by w (0.3/0.7) | UNAFFECTED | absolute W levels kept by ratified LV_W0/LV_WC |
| §6.6 untagged merchant/courtyard rules, `WEALTH_MERCHANT` 0.7 | UNAFFECTED | only for lots without a household tag (villages, M3a) |
| §8.2 `WEALTH_MERCHANT` row | UPDATE | patch [C3] |
| §13 Wealth (gap, deciles, merchant 3–8%, inns 1.5–5%, courtyard ≥ 1) | UNAFFECTED | same invariants; now reachable by construction plus percentile tuning |
| core rules.ts `WEALTH_MERCHANT` mirror | UNAFFECTED | untagged path |
| DECISIONS 29c2 entry | UPDATE | 31a logs that weights are restored and LV_W0/LV_WC ratified |
| M3a C10 wealth base | UPDATE | Downstream contracts |

#### [C4] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 8 Through plots | UPDATE | patch [C4] |
| tuning.ts `THROUGH_DEPTH_FACTOR` | UNAFFECTED | already 1 |
| §13 port-town through plot | UNAFFECTED | 29e measured through plots at factor 1 |

#### [C5] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 6 density gradient | UPDATE | patch [C5] |
| §6.5.1 step 6 thickness `PLOT_DEPTH_MIN_M` | UPDATE | patch [C5] |
| §6.5.1 step 6 edge lanes "one plot depth (30 m)" | UNAFFECTED | 30 m = rank 3–4 cap; lanes reach the outline at low rank |
| §6.5.1 step 7 market back lane "30 m" | UNAFFECTED | market-row depth, rank 1 band 30–45 contains it |
| §6.5.1 step 8 Depth | UPDATE | patch [C5] |
| §6.5.1 step 8 Remainders (beyond cap; croft) | UNAFFECTED | rule unchanged; caps now per rank |
| §6.5.1 step 8 Waterfront through depth | UPDATE | patch [C4] uses "street side's depth cap" |
| §6.5.1 step 9 Calibration (`LF_COUNT_BIAS`, `LOT_DIMS`) | UPDATE | `LOT_DIMS.core` follows the new widths/depths (card 31b); invariant ±5% of N unchanged |
| §6.6 Shallow plots (`sd` > 0.62 × depth) | UNAFFECTED | rule still applies; fires more on ranks 3–4, which is research-consistent |
| §6.6 Narrow town lot / Hinterhaus | UNAFFECTED | untagged lots |
| §8.2 built-area estimate | UPDATE | patch [C5] |
| §13 Households depth | UPDATE | patch [C5] |
| §13 Shape compactness, Holes INV-T1 | UNAFFECTED | thinner blocks keep block shapes; INV-T1 is checked every sweep (31b done-check) |
| §13 Lot-count accuracy | UNAFFECTED | calibration absorbs smaller plots |
| §13 Performance | UNAFFECTED | deferred (Q6); 31b reports city s0 time |
| M3a C8 built-area row | UPDATE | Downstream contracts |

#### [C6] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.6 Rear wing | UPDATE | patch [C6] |
| §6.6 Shapes aspect | UPDATE | patch [C6] |
| §6.6 Cover targets per rank | UPDATE | patch [C6] |
| §6.6 Built cover band | UPDATE | coupling note only; band unchanged (Alexey: no relaxing) |
| §6.6 type table | UNAFFECTED | dimensions are already BR's |
| §6.6 Corner house, Waterfront, Courtyard | UNAFFECTED | own geometry, not cover-solved |
| core households.ts `COVER`, 1.6× wing | UPDATE | removed (card 31c) |
| §13 Built cover | UNAFFECTED | same band; built-cover.test unchanged |
| §13 Households wings | UPDATE | patch [C9] |

#### [C7] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.6 Tail | UPDATE | patch [C7] |
| §6.6 new Back court | UPDATE (insert) | patch [C7] |
| §6.5.5 new Back courts bullet | UPDATE (insert) | patch [C7] |
| §6.6 Building `use` list | UNAFFECTED | back range is `use: house` with a tag |
| §6.6 Shape rule, Properties | UNAFFECTED | back range is a rectangle and obeys both |
| §6.6 pend rule (rank 1–2) | UNAFFECTED | reused |
| §8.1 tag conventions | UPDATE (fold) | add `backcourt=1` (lot and building) to the tag list where `pend=1` is listed |
| render debug-svg legend | UNAFFECTED | back range is a `house`, coloured by the lot's household |
| §13 Households | UPDATE | patch [C9] |
| §13 built frontage | UNAFFECTED | back range is not at the frontage |
| M3a C6 households bullet ("open tail") | UPDATE | Downstream contracts |

#### [C8] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 8 Series, Plot widths | UPDATE | patch [C8] |
| §6.5.1 step 8 Households (width follows household) | UNAFFECTED | already "the plot's width then follows the household"; patch [C8] makes it concrete |
| §6.5.1 step 8 Corners, shallow merge (< 6.5 m deep) | UNAFFECTED | depth rule, not width |
| §6.5.1 step 9 Infill | UPDATE | patch [C8] |
| §6.5.5 Planned wide plots (merchant 10–16, inn 12–22, "whole number of module fractions") | UNAFFECTED | smaller modules still tile the range; fallback rule unchanged |
| §6.5.5 decile invariant ≥ 1.5 | UNAFFECTED | narrower rank 3–4 plots help it |
| §6.6 gap passage "2.2 if F ≥ 8" etc. | UNAFFECTED | F conditions still meaningful |
| §6.6 Corner plots > 10 m | UNAFFECTED | corners still take two frontages |
| `canHostBuilding` / unbuildable merge | UNAFFECTED | 3.5 m plots still host a ≥ 12 m², ≥ 3 m-wide footprint; ≤ 1% invariant checked in 31b |
| tuning.ts `SERIES_W_M`, `SERIES_FRACTIONS`, `LOT_DIMS.core.width` | UPDATE | card 31b |
| infill.ts, ribbons (series) | UPDATE | same width rules (card 31b) |
| §13 widths | UPDATE | patch [C8] |
| M3a C8 built-area row | UPDATE | Downstream contracts (with [C5]) |

#### [C9] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §13 Households yard, frontage, wings, built depth, back courts, exercised | UPDATE | patches [C9] |
| §13 corner building ≥ 90% | UNAFFECTED | unchanged quantity |
| §13 fan ≤ 15°, shapes, informal touches | UNAFFECTED | unchanged |
| households.test "§13 numbers" (todo) | UPDATE | becomes hard (card 31e) |

#### [C10] impact

Purely additive: card 30j1 only. Card 30k depends on 30j1 instead of 30j (CHANGED, dependency line
only).

## 4. Contradiction Check

Paired: §6.5.1 step 8 rank shares ↔ §6.5.1 step 8 location invariants (rank 1 within 0.6 R_core)
  Side A: rank 1 is exactly 14% of frontage, by construction.
  Side B: all rank 1 lies within 0.6 R_core.
  Verdict: CONFLICT possible — a large town whose high-V frontage is spread (port with long quays)
  can need rank 1 beyond 0.6 R_core to reach 14%.
  Resolution: shares are fixed by decision; if the location check fails, the field (§6.5.8 weights)
  is tuned. Stated in patch [C1]. 31a reports the location numbers per preset; a persistent miss
  goes back to Alexey as a field question, not a share change.

Paired: §6.5.5 relative merchant gate ↔ §6.6 untagged merchant rule (`WEALTH_MERCHANT` 0.7)
  Side A: household slots gate on the 90th W percentile.
  Side B: untagged lots gate on W ≥ 0.7.
  Verdict: CONFLICT if one constant were read for both. Resolution: split — `W_merchant` (per-town,
  household slots) and `WEALTH_MERCHANT` (untagged lots); §8.2 row patched to say which is which.

Paired: §6.5.1 step 8 depth ownership (d ÷ DEPTH_AIM) ↔ §6.5.1 step 8 Strips "within 15° of parallel"
and "Neighbouring plots share identical vertices"
  Side A: the mid-line moves off the geometric bisector.
  Side B: strips are exact polygons with shared sides.
  Verdict: no conflict — the weighted mid-line between two parallel series is still a straight
  line (offset), and side lines are unchanged; only where strips end moves. At corners the weighted
  bisector is a straight line too (ratio of distances to two lines). CONSISTENT.

Value coherence:
- `DEPTH_AIM_M` (37/32/22/22) ↔ caps (45/40/30/30) ↔ block half-width 30 → 45: a rank-1/rank-3 block
  of width 60 splits at 60 × 37/59 ≈ 38 / 22 m: inside both bands. A rank-3/rank-3 block of 40–60
  splits 20–30 each. Consistent.
- Built depth (12–15 rank 1–2) ↔ tail open 30% ↔ depth: rank 1 D 30–45 leaves 15–30 m behind the
  wing, ≥ 30% open; back court (≥ 28 m plots) needs 15 + 4 court + 5 range = 24 m ≤ 28. Consistent.
- Built depth ↔ cover 35–50%: 12 m ÷ D 25 ≈ 0.48 × 0.9 ≈ 0.43, plus back courts. Consistent.
- Widths: ranks 3–4 module 3.6–5 × fractions ≥ 1 ≈ 4.5–6 median; type ranges (cottage 3.3–5.5,
  row-house 3.3–6.5) overlap it. Rank 1–2 module 4.5–6.5 × median fraction 1.25 ≈ 6.5–7.5 m;
  shop-house 5–9 fits. Consistent.

Invariant coherence: §13 widths ≥ 99% 6–10 m is removed (superseded, not weakened in place); no
surviving consumer asserts it (households.test asserts it as todo: replaced in 31e).

## 5. Invariant Ledger

| Value | Invariant it must satisfy | Supplied number | Verify? |
|---|---|---|---|
| `RANK1_SHARE`, `RANK4_SHARE` | decided shares (Alexey) | 0.14, 0.17 | fixed |
| `LV_RING_V` | the hump engages on the busiest frontage of every town (max V above it) | 0.6 (Alexey) | 31a reports max V per preset |
| `LV_W0`, `LV_WC` | §13 Wealth gap ≥ 0.3, deciles ≥ 1.5 | −0.1, 1.3 | [VERIFY] 31a |
| `W_merchant` percentile | merchants 3–8%, inns 1.5–5% with the spec table | 0.90 (tune 0.85–0.95) | [VERIFY] 31a |
| `W_courtyard` percentile | city ≥ 1 courtyard house per seed | 0.98 | [VERIFY] 31a |
| `|ΔA|` tolerance | outline difference only; W moves ≤ 0.005 | 0.015 (Alexey) | fixed |
| `THROUGH_DEPTH_FACTOR` | wharf plots remain on quay blocks | 1 | measured (29e) |
| block half-width | median core D 20–30 | 30 → 45 m | [VERIFY] 31b |
| `BLOCK_AREA_CORE` | area ÷ length ≥ 40 m; median D 20–30 | 8 000 (unchanged) | [VERIFY] 31b |
| `PLOT_DEPTH_MIN_M` | thickness 2 × D_min ≈ narrowest dense block (BR 40 m) | 20 | [VERIFY] 31b |
| `DEPTH_AIM_M` | rank medians 30–45 / 25–40 / 15–30 | 37, 32, 22, 22 | [VERIFY] 31b |
| `PLOT_DEPTH_MAX_M` by rank | BR §2 rank maxima | 45, 40, 30, 30 | from research |
| series module per rank | rank median widths 6–7.5 / 5.5–7.5 / 4.5–6 | [4.5, 6.5], [3.6, 5] | [VERIFY] 31b |
| fraction weights | Conzen Table I frequencies | {0.5:6, .75:8, 1:33, 1.25:16, 1.5:18, 1.75:15, 2:4} | from research |
| width clamp | no plot below a buildable 3 m footprint + party walls; amalgamation above | [3.5, 14] | from research |
| built depth per rank | BR §6 range 5–9, total ≤ 15 | 12–15, 9–11, 5–7 | from research; [VERIFY] cover result |
| `BUILT_DEPTH_CAP_M` | BR §6 | 15 | from research |
| aspect | BR §6 | ≤ 4 | from research |
| back-court curve | decided (Alexey) | 0 ≤ 1450, 0.10 at 1600, 0.30 at 1750–1800 | fixed |
| `BACKCOURT_MIN_DEPTH_M` | built depth 15 + court 4 + range 5 + rear 4 ≤ D | 28 | from arithmetic |

## 6. Re-issue List

Implementation state: Steps up to 30i2 done (14cfe8b); 30j partial, uncommitted WIP in the tree
(backup `spikes/M2/step30j-wip1.patch`); 30k not started.

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 30j1 — Finish 30j | NEW | WIP uncommitted | [C10] |
| Step 30k — Port-town quay | CHANGED (depends: 30j1) | no | — |
| Step 31a — Relative ranks, wealth gates, hump, A tolerance | NEW | — | [C1], [C2], [C3] |
| Step 31b — Research plot depths and widths | NEW (DELTA of 29b1, 29c2, 29f2) | yes (29b1, 29c2, 29f2) | [C4], [C5], [C8] |
| Step 31c — Built depth per rank | NEW (DELTA of 29d) | yes (29d, cb3259e) | [C6] |
| Step 31d — Back courts | NEW | — | [C7] |
| Step 31e — §13 Households tests hard; re-pins | NEW (DELTA of 29i) | yes (29i) | [C9] |
| Step 31f — Sweeps and gallery cp7 | NEW (orchestrator) | — | all |

Common to every 31x card: Node 22 PATH per CONTRIBUTING; `timeout 115` per command; long runs
handed back as exact commands; typecheck + detlint before commit; culture pins re-pinned for the
presets the card moves (city pin command handed back).

**Step 30j1 — Finish 30j: verify and commit the lot/building WIP.**  model: sonnet · parallel-ok: no · depends: Step 30j · Amendments 22, 23, 24
Goal: Step 30j's uncommitted fixes are verified on all town presets and committed, with the
remaining cp6 defects fixed or named.
Read: §6.5.1 step 8 (Remainders, Corners, No parcels without a street); §6.6 (Shapes, Shape rule, Unbuildable lots); §13 (Households); tail of M2-progress.md (30j entry if any)
Files: packages/layers/src/shared/landfirst/plots.ts, packages/core/src/derive/{households,buildings,rules}.ts, packages/layers/test/lots-sound.test.ts (in the tree, untracked), test/culture.test.ts (pins only)
State: the tree holds 30j's WIP (croft/remainder compactLot guards in plots.ts, narrower band
fallback in households.ts, `fitRectangle`/`rectLike` in rules.ts, fallback footprint rectangle in
buildings.ts, new lots-sound.test.ts). Backup: spikes/M2/step30j-wip1.patch, spikes/M2/step30j-lots-sound.test.ts.
Known open: confluence-town s2 has a household 47 m from its street; port-town not verified;
ordinary plots with hair-thin tails (5/9/8 per preset); empty block corners.
Do:
- Run lots-sound.test on town, walled-town, river-town, confluence-town, port-town at 3 seeds (one preset per call).
- Fix the confluence s2 household at its cause (a remainder or croft lot reaching far from its street); fix hair tails (remainder pieces thinner than 2 m attached to a plot go to the neighbour sharing the longest boundary, or to the plot behind).
- Empty corners: name the cause with one crop; fix if local to plots.ts/buildings.ts, else hand back.
- Commit (named paths, include lots-sound.test.ts).
Done-check: typecheck rc 0; detlint rc 0; lots-sound.test green on the five presets at 3 seeds; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: Amendment 25 widths/depths/cover (31b–31d); the port-town quay (30k); rank calibration.

**Step 30k** — unchanged, except the header line reads `depends: Step 30j1`.

**Step 31a — Relative ranks, relative merchant gate, hump 0.6, A tolerance.**  model: sonnet · parallel-ok: no · depends: Step 30k · Amendment 25
Goal: ranks are length quantiles of V per town; merchants and inns are gated by the town's W
percentile with the spec weights; `LV_RING_V` 0.6; A equality asserted at 0.015.
Read: §6.5.1 step 8 (Street rank), step 9 (Calibration); §6.5.5 (Households, Planned wide plots); §6.5.8 (Wealth base, Rebuild); §8.2 (`WEALTH_MERCHANT`); §13 (Wealth, Land value)
Files: packages/layers/src/tuning.ts, src/shared/landvalue/{constants,field}.ts, src/shared/landfirst/{plots,calibrate,infill}.ts (where rank and household draws happen), test/{landvalue-town,landfirst-plots,households,wealth}.test.ts (assertions per §13), test/culture.test.ts (pins)
Do:
- Frontage samples (1 m, both sides, inside the outline) after step 7b each pass; compute `V1`, `V4` (plaza first, deterministic tie order); `W_merchant` = P90 and `W_courtyard` = P98 of W over the same samples. Remove `RANK1_V`, `RANK4_V`, `WEALTH_COURTYARD`.
- Rank, merchant/inn gate and courtyard aim use them. Restore HOUSEHOLD_WEIGHTS to the §6.5.5 table. `LV_RING_V` 0.6. Log in DECISIONS (weights restored; LV_W0/LV_WC ratified).
- Tests: rank shares 14 ± 3 / 17 ± 3 and location checks (hard, all four presets); A equality hard at 0.015; merchant/inn shares and courtyard per §13 Wealth.
- If merchants miss 3–8%: tune the percentile within 0.85–0.95; report.
Done-check: typecheck rc 0; detlint rc 0; landvalue-town town, river-town, port-town s0–s2 green (city: command handed back); landfirst-plots town s0–s2 green; wealth town s0–s2 with numbers (gap, deciles, merchant %, inn %) reported; culture re-pin.
Out of scope: plot widths, depths (31b); buildings (31c); perf.

**Step 31b — Research plot depths and widths.**  model: sonnet · parallel-ok: no · depends: Step 31a · Amendment 25
Goal: median core depth 20–30 m with rank 1 deepest; widths per rank from the full Conzen table;
each household's width within its type's frontage range; through plots at factor 1.
Read: §6.5.1 step 6 (Density gradient, Thickness), step 8 (Series, Plot widths, Type fits frontage, Depth, Remainders, Waterfront), step 9 (Calibration, Infill); §6.5.5 (Planned wide plots); §8.2; §13 (Households widths/depth, Holes, Lot-count)
Files: packages/layers/src/tuning.ts (block half-width, `PLOT_DEPTH_MIN_M`, `PLOT_DEPTH_MAX_M` by rank, `DEPTH_AIM_M`, `SERIES_W_M` by rank, `SERIES_FRACTIONS`, `LOT_DIMS.core`), src/shared/landfirst/{split,plots,infill,calibrate}.ts (split = the step 6 module, whatever its name), test/{landfirst-plots,households}.test.ts (width/depth numbers), test/culture.test.ts (pins)
Do:
- Weighted ownership d ÷ `DEPTH_AIM_M[rank]` for strip backs and corner bisectors; per-rank caps.
- Module per rank, full fraction table restricted to the household type's frontage range, clamp [3.5, 14], series < 3.5 m joins the corner.
- Block half-width and thickness per §6.5.1 step 6; tune half-width (and `BLOCK_AREA_CORE` if area ÷ length < 40) until median core D is 20–30 on town, walled-town, city.
- `LOT_DIMS.core` from the new mean width × depth; FR-21 within ±5%.
- Report per preset (3 seeds): median D overall and by rank, median width by rank, share 4–12 m, type-range fallbacks, unbuildable area share, INV-T1, city s0 time.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots town s0–s2 green; households widths and depth numbers within §13 on town, walled-town (3 seeds); town s1, port-town s1 validate clean; culture re-pin; 20-seed sweeps of land-first presets handed back as commands (shared code).
Out of scope: building derivation (31c, 31d); rank thresholds (31a).

**Step 31c — Built depth per rank.**  model: sonnet · parallel-ok: no · depends: Step 31b · Amendment 25
Goal: household buildings reach the rank's built depth with table-width wings, a 15 m total cap and
aspect ≤ 4; the per-rank cover constants are gone.
Read: §6.6 (Households: Street range, Rear wing, Shapes, Types, Built depth per rank, Built cover, Shape rule); §13 (Built cover, Households wings, built depth)
Files: packages/core/src/derive/{households,buildings,rules}.ts, test/{households,built-cover}.test.ts (built-depth numbers), test/culture.test.ts (pins)
Do:
- Remove `COVER` and the 1.6× wing widening; draw built depth per rank from the building stream; wing length = built depth − range depth, capped at `BUILT_DEPTH_CAP_M` 15 (merchant, inn: table) and 0.66 D; aspect ≤ 4 except named long types.
- Report built cover (core, suburb) per preset at 5 seeds. If below 35%, do not touch built depths: report it with median D (31d adds back courts; 31b owns D).
Done-check: typecheck rc 0; detlint rc 0; core derive unit tests green; households built depth and wing numbers on town, walled-town (3 seeds); built-cover numbers reported (town, walled-town, city command handed back); culture re-pin.
Out of scope: back courts (31d); plot geometry (31b).

**Step 31d — Back courts.**  model: sonnet · parallel-ok: no · depends: Step 31c · Amendment 25
Goal: eligible rank 1–3 plots get era-scaled back courts with a back range and access passage.
Read: §6.5.5 (Back courts); §6.6 (Tail, Back court, pend, gap passage, Shape rule, Properties); §8.1 (tags); §13 (Households back courts, exercised)
Files: packages/layers/src/shared/landfirst/plots.ts (or where household tags are written), packages/core/src/derive/{households,buildings}.ts, test/households.test.ts, test/culture.test.ts (pins)
Do:
- Layers: tag `backcourt=1` per §6.5.5 (stream `[seed, layer, "backcourt", plotId]`, p(era.to)).
- Core: back range, court ≥ 4 m, pend (rank 1–2) or foot gap (rank 3); fallback keeps the open tail, counted.
- Test: share within ±5 points of p(era.to); exercised on a preset with era.to ≥ 1600 (or a `town` request with era.to 1700).
- Report built cover per preset at 5 seeds after the change.
Done-check: typecheck rc 0; detlint rc 0; households back-court case green (town era 1700, 3 seeds); town s1 validates clean; culture re-pin.
Out of scope: built depth (31c); widths/depths (31b).

**Step 31e — §13 Households numbers become hard asserts.**  model: sonnet · parallel-ok: no · depends: Step 31d · Amendment 25
Goal: every §13 Households number is asserted (not todo) with the Amendment 25 definitions.
Read: §13 (Households, Built cover); §6.6 (`rectLike` via Shapes); §6.5.1 step 8 (Plot widths, Depth)
Files: packages/layers/test/{households,built-cover}.test.ts, packages/layers/scripts/sweep.ts (only if a new case needs wiring)
Do:
- Rewrite the "§13 numbers" case per §13 (widths by rank, depth by rank, yard quantity, frontage incl. own passage, wings over rectLike plots, built depth, aspect, back courts) and make it hard.
- Run per preset (town, walled-town, port-town; 3 seeds each locally; city handed back). A miss is reported with its numbers, not relaxed.
Done-check: typecheck rc 0; households.test town, walled-town, port-town green at 3 seeds; built-cover town, walled-town green.
Out of scope: generator changes (report misses to the orchestrator).

**Step 31f — 20-seed sweeps and gallery cp7.**  orchestrator (no agent): push; CI 20-seed sweep
(`sweep.yml`, seeds 20) and background watch; compare reds with CI 48283120534 (expected to clear:
rank bands, A equality, households §13, built-cover walled-town, wealth deciles/merchant; parked:
port-town s8 dead end, city s17 degree-5, M3a); gallery (`gallery.yml`, set m2, seeds s0,s1,s2)
for Alexey's review (checkpoint cp7).

## 7. Downstream Contracts

**M3a-planned-extension.md — C6 (from M2 §6.6), Households bullet**
Replace:
> (street range on the full frontage, attached wing, outbuildings, open tail, L corner houses); lots

With:
> (street range on the full frontage, attached wing to a per-rank built depth, outbuildings, open
> tail or an era-scaled back court [M2 Amendment 25], L corner houses); lots

**M3a-planned-extension.md — C8 (from M2 §8.2), built-area estimate row**
Replace:
> (core: mean series plot width ≈ 8 m × core depth 25–40 m) [Amendments 6, M2 23]

With:
> (core: mean series plot width ≈ 6.5 m × core depth 20–30 m) [Amendments 6, M2 23, M2 25]

**M3a-planned-extension.md — C10 (from M2 §6.5.8), Wealth base and Rebuild**
Replace:
> - **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 0.1, LV_WA
>   0.3, LV_WC 0.8 [VERIFY], and the hump h:
>   - h(V) = V for V ≤ `LV_RING_V` (0.75);

With (verbatim from M2 §6.5.8 after this amendment):
> - **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 −0.1, LV_WA
>   0.3, LV_WC 1.3 [VERIFY; Step 29c2, ratified by Amendment 25]. Invariant they serve: the §13
>   Wealth core/edge gap (≥ 0.3) and decile ratio (≥ 1.5); tune them, not those numbers. The hump h:
>   - h(V) = V for V ≤ `LV_RING_V` (0.6, Alexey 2026-12-09; was 0.75, which no town's V reached);

and in **Rebuild from the model**, "returns the same C and A" → "returns the same C and A (A within
M2 §13's tolerance, 0.015)".

Affects M3a cards: none (M3a has no household lots; its size model reads `LOT_DIMS` from code; its
planned layers do not build the field).

## 8. Open Questions

None. Perf (Q6) is deferred by Alexey; Step 29e2's proposals stay parked.
