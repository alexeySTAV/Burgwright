---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-09"
caller-mode: "human"
change-count: 6
cross-cutting-count: 5
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 3
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

<!-- approved by Alexey 2026-12-09 ("Sure, fold it."); folded 2026-12-09 -->
# M2 Amendment 27: reserves and frontage from research (markets, strip floor, castle)

Inputs: research report `docs/research/reserves-and-frontage.md` (RF; 16 towns measured on OSM,
dbd61b2) and Alexey's answers of 2026-12-09: scope = geometry + markets (RF rules R1–R7, R14, R15;
R8–R13 later); market area 0.9 m²/inh capped ~12 000; back lane optional, 45–60 m; thin strips
prevented, then merged. Trigger: Step 31b3 measured rank 1 median depth 24–33 m (§6.5.1 step 8:
30–45) because rank 1 plots sit in 15–30 m strips between a main and the plaza back lane, the wall
side or a reserve; RF §6.1: real blocks along main streets are median 65 m thick (P25 43, P10 26).

## 1. Change Set

[B1] symptom: rank 1 median depth 24–33 m; thin strips beside mains.
     → wrong decision: §6.5.1 places reserves (back lane, secondary markets, churchyards, parks,
       castle ring lane) and split cuts with no floor on the strip they leave along a main.
     → [C1] CROSS-CUTTING / changed invariant — **strip floor**: land between a main (or the plaza
       edge) and the next street, reserve edge or the outline is ≥ `STRIP_MIN_M` (45 m; aim 55–90)
       wherever plots front the main; placement and cuts must respect it; strips still under
       `STRIP_MERGE_M` (35 m) are merged across the lesser street; strips of 35–45 m take one row.
[C2] CROSS-CUTTING / changed default — **market area** clamp(1 300 + 0.14·P, 1 500, 6 000) m² →
     clamp(0.9·P, 1 500, 12 000) m² (RF R7; organic towns 0.5–1.6 m²/inh, median 0.9).
[C3] CROSS-CUTTING / altered lifecycle — **back lane optional**: placed only where it lands
     45–60 m from the plaza edge; `MARKET_ROW_M` 50 m (fixes doc 30 m / code 60 m); market-front
     plots 30–45 m deep, never < 25 m (RF R1–R3).
[C4] CROSS-CUTTING / changed default — **secondary markets** 600–3 000 m², count by population
     (RF R15: trade towns of 6–10k have 3–4; large cities several markets, not one giant square).
[C5] CROSS-CUTTING / changed data contract — **castle** size and siting (RF R14): castle with
     baileys 0.5–2 ha (P < 5 000) or 1.5–6 ha; an edge castle sits on the wall line or a wall
     corner; open ground (esplanade) 15–30 m on the town side; a central castle has the market on
     its approach axis 100–250 m from the gate (was: plaza within 30 m).
[C6] CROSS-CUTTING / changed data contract (ratification of Step 30k2, 3b6102b) — ports: the
     footprint is widened along every quay so a block fronts it (the smoothed footprint stopped short
     of quays 4.5 m inland, so wharf plots fronted the quay link instead).

## 2. Patches

#### [C1] Strip floor

**§6.5.1 step 5b — insertion at the end of step 5b**
Insert (as the last bullet of step 5b):
> - **Strip floor** [Amendment 27] (RF §6.1, R4–R5: blocks along main streets are median 65 m
>   thick, P25 43 m). Wherever plots will front a main (role `main`/spine) or the plaza, the land
>   between that frontage and the next street, reserve edge, wall corridor or outline, measured
>   along the frontage normal, is ≥ `STRIP_MIN_M` (45 m; aim 55–90 m). Every reserve placed from
>   step 2 on (back lane, secondary markets, churchyards, parks, the castle ring lane) either
>   fronts the main itself or keeps its edge ≥ `STRIP_MIN_M` from the main's frontage; a site that
>   cannot is moved along its candidate list, and logged at INFO when none fits.

**§6.5.1 step 6 — Choosing a cut, Thickness bullet**
Replace:
>     - **Thickness** [Amendment 23]: in the core (g < 0.6), a cut that leaves a piece thinner than

With:
>     - **Strip floor** [Amendment 27]: a cut that would leave a piece fronting a main or the plaza
>       thinner than `STRIP_MIN_M` is rejected (not penalised), like a cut that leaves a piece with no
>       frontage; this replaces Step 31b3's `MAIN_THIN_PENALTY` term.
>     - **Thickness** [Amendment 23]: in the core (g < 0.6), a cut that leaves a piece thinner than

**§6.5.1 step 7 — insertion after the Holes rule bullet**
Insert:
>   - **Thin strips** [Amendment 27]. After reserves, any piece fronting a main or the plaza that is
>     still thinner than `STRIP_MERGE_M` (35 m) is merged with the block behind it across the lesser
>     street: that street edge is removed, or kept as a `path` passage (no plots front it) when the
>     served pass's connectivity guard needs it. Never across a main, spine, approach route, bridge,
>     quay or an edge tagged `attractor`. A piece of 35–45 m takes one row: its plots run from the
>     main to the street behind (no opposite series), keeping their rank. Invariant: no plot
>     fronting a main or the plaza lies in a piece thinner than 35 m; counted per seed.

#### [C2] Market area

**§6.5.1 step 2 — Market site**
Replace:
>    [Amendment 11] Reserve the plaza polygon (a convex shape of 1 500–6 000 m² scaled by P) and the
>    citadel footprint.

With:
>    [Amendment 11] Reserve the plaza polygon (a convex shape of clamp(0.9·P, 1 500, 12 000) m²,
>    step 7 [Amendment 27]) and the citadel footprint.

**§6.5.1 step 7 — Market plaza**
Replace:
>   - **Market plaza.** An irregular polygon of clamp(1 300 + 0.14·P, 1 500, 6 000) m². A back lane
>     runs one market-row depth (30 m) out, and the plots between plaza and lane front the plaza.

With:
>   - **Market plaza** [Amendment 27]. An irregular convex polygon of clamp(0.9·P, 1 500, 12 000) m²
>     (RF R7: organic towns 0.5–1.6 m² per inhabitant, median 0.9; Alnwick 2 068 m² at ~3 000,
>     Salisbury 7 978 at ~7 000, Freiburg 14 678 at ~9 000). Larger towns get more and bigger
>     secondary markets (§6.5.4), not one giant square; the 36 000–40 000 m² Rynek squares belong to
>     planned founding-charter towns (roadmap OQ-8 / M3a), not to organic growth.
>   - **Market rows** [Amendment 27] (RF R1–R3). Plots fronting the plaza are 30–45 m deep, never
>     under 25 m. A back lane runs behind them only where it can lie 45–60 m from the plaza edge
>     (`MARKET_ROW_M` 50 m, the band's target; was 30 m in this doc and 60 m in code); otherwise
>     there is no back lane, and the next street lies about two plot depths away (New Salisbury
>     "lacked the back lanes"; plots reached through passages). The strip floor (step 5b) applies.

**§6.5.1 step 4 — Plaza cap**
Replace:
>   - **Plaza cap.** At most `MARKET_MAINS_MAX` (5) mains end on the plaza. The others end on a main
>     at least one market-row depth (30 m) from it.

With:
>   - **Plaza cap.** At most `MARKET_MAINS_MAX` (5) mains end on the plaza. The others end on a main
>     at least `MARKET_ROW_M` (50 m [Amendment 27]) from it.

#### [C3] (covered by the step 7 patches above)

#### [C4] Secondary markets

**FR-35 — count and size**
Replace:
>   a `market` landmark (§6.5.1 step 2). Secondary markets: `extraMarkets = floor(P /
>   MARKET_EXTRA_POPULATION)`, each an `open` lot of 600–1 500 m² with a `market` landmark tagged

With:
>   a `market` landmark (§6.5.1 step 2). Secondary markets [Amendment 27]: `extraMarkets =
>   clamp(floor((P − 3 000) / MARKET_EXTRA_POPULATION), 0, 5)` with `MARKET_EXTRA_POPULATION`
>   2 000 [VERIFY] (RF R15: Nördlingen 4, Rothenburg 3, Salisbury 3 at P 6 000–10 000), each an
>   `open` lot of 600–3 000 m² (median ~1 500) with a `market` landmark tagged

**§6.5.1 step 5b — Secondary markets**
Replace:
>   - **Secondary markets** (§6.5.4): each reserves an irregular convex polygon of 600–1 500 m²
>     (scaled by P like the plaza), fronting a main at its site. The split treats it like the plaza.

With:
>   - **Secondary markets** (§6.5.4): each reserves an irregular convex polygon of 600–3 000 m²
>     [Amendment 27] (scaled by P like the plaza), fronting a main at its site, 40–420 m from the
>     main market (RF §7). The split treats it like the plaza.

**§6.5.4 — size and spacing**
Replace:
>   envelope (unwalled) for `cattle`, `hay`, `corn`, cycling through the profile's goods list; never
>   within 250 m of another market.

With:
>   envelope (unwalled) for `cattle`, `hay`, `corn`, cycling through the profile's goods list; never
>   within `MARKET_SPACING_M` of another market (40 m apart at least, RF §7; 250 m until
>   Amendment 27 [VERIFY]: aim ≥ 120 m where the footprint allows).

Replace:
>   600–1 500 m² fronting a main, which becomes one `open` lot with a `market` landmark (tags

With:
>   600–3 000 m² [Amendment 27] fronting a main, which becomes one `open` lot with a `market` landmark (tags

**§8.2 — `MARKET_EXTRA_POPULATION` row**
Replace:
> | `MARKET_EXTRA_POPULATION` | 12 000 | a pre-industrial market served ~10–15k people; towns < 12k have one [Amendment 4] |

With:
> | `MARKET_EXTRA_POPULATION` | 2 000 | one secondary market per 2 000 inhabitants above 3 000, at most 5 (FR-35) [Amendment 27; was 12 000]; RF R15: trade towns of 6–10k had 3–4 markets |

**§13 — Markets**
Replace:
> - Markets: city (P 40 000) has 4 markets including a `fish` market; town (P 4 000) has 1.

With:
> - Markets [Amendment 27]: city (P 40 000) has 6 markets including a `fish` market; town (P 4 000)
>   has 1; the plaza area is within ±10% of clamp(0.9·P, 1 500, 12 000) m²; every secondary market
>   is 600–3 000 m² and 40–420 m from the main market.

#### [C5] Castle

**FR-34 — edge and central sites**
Replace:
>   - `edge`: on high ground near the edge of the footprint, which is forced to include it (§6.5.1 step 3) [Amendment 20], or inside the walls if
>     `citadelInside`, on the side the core grows toward. The town reaches it (INV-T2).

With:
>   - `edge`: on high ground near the edge of the footprint, which is forced to include it (§6.5.1 step 3) [Amendment 20], or inside the walls if
>     `citadelInside`, on the side the core grows toward. The town reaches it (INV-T2).
>     [Amendment 27] (RF R14, §5) Its centroid lies 0.4–1.0 × R_core from the market and its outer
>     edge reaches the outline (or the wall line, as a wall corner where the wall turns), never
>     inside the core with town on all sides.
>   - **Size** [Amendment 27]: castle with baileys 0.5–2 ha for P < 5 000, 1.5–6 ha above (RF: Lincoln
>     bailey 2.4 ha, 5.6 ha with ditches). On the town side an open esplanade 15–30 m wide (`yard`
>     lot tagged `esplanade=1`, part of the castle reserve) separates it from the first plots;
>     INV-T1 holds (a 30 m band leaves an empty disk ≤ 15 m < `HOLE_MAX_R_M`).

Replace:
>     0.25 × R_core of the approach-route minimum (§6.5.1 step 2); the main market is then sited at its
>     gate: the plaza polygon lies within 30 m of the castle footprint, on the side facing the most
>     approach routes. The envelope is centred on the castle–market pair. `citadelInside` is implied.
>     If no high-ground candidate admits a valid plaza within 30 m, the site falls back to `edge`
>     (logged at INFO).

With:
>     0.25 × R_core of the approach-route minimum (§6.5.1 step 2); the main market is then sited on
>     the castle's approach axis, its plaza polygon 100–250 m from the castle gate [Amendment 27, RF
>     R14; was within 30 m], on the side facing the most approach routes; the street between them is
>     a main. The envelope is centred on the castle–market pair. `citadelInside` is implied.
>     If no high-ground candidate admits a valid plaza at that distance, the site falls back to
>     `edge` (logged at INFO).

#### [C6] Quay strip (ratifies 30k2)

**§6.5.1 step 3 — insertion after the Castle bullet**
Insert:
>   - **Quay strip** [Amendment 27; ratifies Step 30k2]. For ports, the footprint is widened by
>     `QUAY_STRIP_M` (32 m [VERIFY]: one rank 1 plot depth aim) along every quay, minus water, before
>     mains, split and blocks. Invariant: every quay edge fronts at least one block, so FR-36's
>     wharf and through plots exist on every seed.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 5b reserves | UPDATE | patch [C1] |
| §6.5.1 step 6 Choosing a cut / Thickness | UPDATE | patch [C1]; 31b3's penalty term retired |
| §6.5.1 step 7 reserves (churchyards, parks) | UPDATE | strip floor applies via step 5b text; thin-strip merge inserted |
| §6.5.1 step 8 Depth (`DEPTH_AIM_M`, caps) | UNAFFECTED | ownership unchanged; one-row strips have no opposite series, so cap by rank still applies (45 m rank 1 ≥ 35–45 strip) |
| §6.5.1 step 9 Block conservation (INV-T3) | UNAFFECTED | merging joins two planned blocks into one; no land leaves planned use |
| §6.5.1 step 9 Served pass | UNAFFECTED | a removed lesser street is gone before lots; a kept passage is a `path` with no plots, an existing class |
| §6.5.1 step 6 Edge lanes | UNAFFECTED | concern lanes reaching the outline, not mains |
| FR-33 wall corridor (15 m offset + gardens) | UNAFFECTED | RF R6: wall lane 4–10 m, first plots ≥ 8 m (median 16) from the wall: the 15 m corridor is consistent; the floor counts the corridor as an edge |
| §13 Households rank 1 depth 30–45 | UNAFFECTED | the target the floor serves |
| §13 Street net (degree, angles) | UNAFFECTED | merging removes edges; no new junctions |
| §13 Lot-count accuracy | UNAFFECTED | calibration absorbs |
| tuning.ts `MAIN_THIN_PENALTY`, `MAIN_BLOCK_T_M`, `MAIN_FRONT_MIN_M` (31b3) | UPDATE | replaced by `STRIP_MIN_M` 45, `STRIP_MERGE_M` 35 (card 32b) |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 2 plaza area | UPDATE | patch [C2] |
| §6.5.1 step 7 Market plaza | UPDATE | patch [C2] |
| §6.5.1 step 3 A_core (reserves count toward it) | UNAFFECTED | rule unchanged; a bigger plaza enlarges the core by its area |
| FR-34 central castle plaza | UPDATE | patch [C5] |
| §6.5.8 `market-main` source | UNAFFECTED | landmark at the plaza; falloff by distance |
| §13 Shape compactness | UNAFFECTED | plaza is a reserve, not a lot in the measure (open lot excluded? measured over core lots: plaza is an `open` lot inside the union, unchanged rule) |
| §13 Markets | UPDATE | patch [C4] includes plaza area |
| §8.2 built-area estimate | UNAFFECTED | lot-based |

#### [C3] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 7 back lane | UPDATE | patch [C2] Market rows |
| §6.5.1 step 4 Plaza cap | UPDATE | patch [C2] |
| tuning.ts `MARKET_ROW_M` 60 (31b, undocumented) | UPDATE | 50 (card 32a) |
| `MAIN_JOIN_CELLS` rule "≥ MARKET_ROW_M from the plaza" (DECISIONS 28b) | UNAFFECTED | follows the constant |
| landfirst-plots "exercised … back lanes" | UPDATE | back lanes now optional: the test asserts a back lane on ≥ 1 seed per preset and the market-row depth rule on all (card 32a) |

#### [C4] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-35 count, size | UPDATE | patch [C4] |
| §6.5.1 step 5b | UPDATE | patch [C4] |
| §6.5.4 spacing, size | UPDATE | patch [C4] |
| §8.2 row | UPDATE | patch [C4] |
| §13 Markets | UPDATE | patch [C4] |
| §6.5.8 `market-secondary` term | UNAFFECTED | per source |
| §13 Land value "market-secondary (city)" exercised | UNAFFECTED | still exercised, more of them |
| culture profile goods list (§6.8) | UNAFFECTED | cycles; ≥ 6 markets reuse goods in order |
| M3a C8 `MARKET_EXTRA_POPULATION` row | UPDATE | Downstream contracts |

#### [C5] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-34 edge, central | UPDATE | patch [C5] |
| tuning.ts `CASTLE_EDGE_RADIUS` 0.55, `CASTLE_PLAZA_MAX_M` 30, `CASTLE_PLAZA_MIN_M` 16 | UPDATE | edge band 0.4–1.0 with the outer edge at the outline; plaza 100–250 m (card 32c) |
| INV-T2 (town reaches the castle) | UNAFFECTED | the esplanade is a castle-reserve yard; INV-T2 measures core lots or a carriageway within its distance along the perimeter: the card checks the esplanade width against INV-T2's distance and reports if they conflict |
| INV-T1 holes | UNAFFECTED | esplanade ≤ 30 m wide → disk ≤ 15 m < 25 m |
| §6.5.7 citadel spine | UNAFFECTED | a spine from the castle anchor to the market still exists; longer for central castles |
| §6.5.8 `castle` A term | UNAFFECTED | per source |
| M3a C? FR-34 restatement | UPDATE | Downstream contracts |

#### [C6] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 3 footprint | UPDATE | patch [C6] |
| §6.5.1 step 9 Served pass | UPDATE (fold note) | 30k2's safety net: a quay ≥ 60 m (`QUAY_KEEP_M`) is never pruned for lack of frontage; add to the served-pass bullet |
| FR-36, §13 port-town | UNAFFECTED | the invariant they need |
| calibration (A_core) | UNAFFECTED | the strip is footprint area like any other; calibration counts lots |

## 4. Contradiction Check

Paired: strip floor ≥ 45 m ↔ market rows (plaza back lane 45–60 m)
  Side A: a piece fronting the plaza is ≥ 45 m thick.
  Side B: a back lane lies 45–60 m from the plaza edge, or none.
  Verdict: CONSISTENT (B's band starts at the floor).

Paired: one-row strips (35–45 m, plots run to the street behind) ↔ §6.5.1 step 8 "No parcels
without a street" and served pass
  Side A: the street behind gets no fronting plots.
  Side B: a non-approach street must be touched by a kept built lot (served pass).
  Verdict: CONSISTENT — the one-row plots touch the street behind (served by touching, Amendment 9).

Paired: [C1] strip floor ↔ thin-strip choice in the interview ("35–45 m take one row of rank-2
plots")
  Verdict: CONFLICT with §6.5.1 step 8 rank shares (fixed 14%; re-ranking would cut rank 1 below
  them). Resolution: one row *keeping* its rank; the one-row plots are 35–45 m deep, inside rank 1's
  30–45 band, so no re-ranking is needed. Reported to Alexey with this amendment.

Paired: [C5] central castle plaza 100–250 m ↔ §6.5.1 step 2 market site (distance minimum)
  Verdict: CONSISTENT — the central branch already overrides step 2; the distance changes only.

Value coherence: plaza at the cap (12 000 m², ~110 m across) plus a 45 m strip ring ≈ 200 m core
diameter before other blocks: at P ≥ 13 000 R_core is ≥ ~400 m (§8.2 densities), so it fits.

## 5. Invariant Ledger

| Value | Invariant | Supplied number | Verify? |
|---|---|---|---|
| `QUAY_STRIP_M` | a quay fronts ≥ 1 block on every seed | 32 | [VERIFY] (30k2) |
| `STRIP_MIN_M` | strips along mains in the real-block band (RF P25 43, median 65) | 45 (aim 55–90) | from research |
| `STRIP_MERGE_M` | below it, two plot rows cannot exist; RF P10 26 | 35 | from research |
| plaza area law | 0.5–1.6 m²/inh, median 0.9 (RF R7) | clamp(0.9·P, 1 500, 12 000) | from research (Alexey) |
| `MARKET_ROW_M` | back lane 45–60 m from plaza edge (RF R3) | 50 | from research (Alexey) |
| market-front plot depth | RF R1 median 42, P25 25 | 30–45, ≥ 25 | from research |
| `MARKET_EXTRA_POPULATION`, cap | 3–4 markets at 6–10k (RF R15) | 2 000 above 3 000, cap 5 | [VERIFY] 32c |
| secondary market size | RF 600–3 000, median 1 500 | 600–3 000 | from research |
| `MARKET_SPACING_M` | RF min 40 m; markets spread over the town | ≥ 40 hard, aim ≥ 120 | [VERIFY] 32c |
| castle area | RF 0.5–2 / 1.5–6 ha | by P < 5 000 | from research |
| esplanade | RF 15–30 m | 15–30 | from research |
| central castle plaza distance | RF 100–250 m | 100–250 | from research |
| edge castle centroid | RF 0.4–1.0 R, outer edge on the envelope | 0.4–1.0 R_core | from research |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 32a — Market area and market rows | NEW | — | [C2], [C3] |
| Step 32b — Strip floor and thin-strip merge | NEW (DELTA of 31b3's split term) | 31b3 (9b7fc22) | [C1] |
| Step 32c — Secondary markets and castle | NEW | — | [C4], [C5] |

Order: (30k2 running) → 32a → 32b → 32c → 31b2 → 31a5 → 31c → 31d → 31e → 31f. 31b2 depends on
32c instead of 30k2.

**Step 32a — Market area and market rows.**  model: sonnet · parallel-ok: no · depends: Step 30k2 · Amendment 27
Goal: the plaza is clamp(0.9·P, 1 500, 12 000) m²; market-front plots are 30–45 m deep (≥ 25); a back lane exists only 45–60 m from the plaza edge; `MARKET_ROW_M` 50.
Read: §6.5.1 steps 2, 4 (Plaza cap), 7 (Market plaza, Market rows); §13 (Markets)
Files: packages/layers/src/tuning.ts, src/strategies/organic-streets.ts (plaza size), src/shared/landfirst/reserves.ts (back lane), test/{landfirst-plots,markets}.test.ts (assertions), test/culture.test.ts (pins)
Do:
- Plaza area law; back lane only where it fits the 45–60 m band, else none; `MARKET_ROW_M` 50.
- Tests: plaza area ±10% of the law; market-front plot depth median 30–45, min ≥ 25; back lane present on ≥ 1 seed per preset; landfirst-plots "exercised" list updated (back lanes optional).
- Report per preset (3 seeds): plaza area, market-front depth median/min, back lane yes/no, FR-21, rank 1 depth.
Done-check: typecheck rc 0; detlint rc 0; markets town s0–s2 green; landfirst-plots town s1 (gardens red allowed, 31b2); town s1, port-town s1 validate clean; culture re-pin.
Out of scope: strip floor (32b); secondary markets, castle (32c).

**Step 32b — Strip floor and thin-strip merge.**  model: opus · parallel-ok: no · depends: Step 32a · Amendment 27
Goal: no plot fronting a main or the plaza lies in a piece thinner than 35 m; pieces of 35–45 m are one row; rank 1 median depth 30–45 m on town, walled-town, port-town.
Read: §6.5.1 steps 5b (Strip floor), 6 (Choosing a cut, Strip floor, Thickness), 7 (Thin strips), 8 (Depth), 9 (Block conservation, Served pass); §13 (Households depth)
Files: packages/layers/src/tuning.ts, src/shared/landfirst/{split,reserves,sites,plots}.ts, test/{households,landfirst-plots}.test.ts, test/culture.test.ts (pins)
Do:
- Reserve placement respects `STRIP_MIN_M` (step 5b); cuts that break the floor are rejected (retire 31b3's `MAIN_THIN_PENALTY`, `MAIN_BLOCK_T_M`, `MAIN_FRONT_MIN_M`).
- After reserves: merge pieces under 35 m across the lesser street (drop it, or keep as a `path` passage when connectivity needs it; never across mains, spines, approaches, bridges, quays, attractor edges); 35–45 m pieces become one row.
- Tests: a per-seed count of plots fronting a main/plaza in pieces < 35 m (must be 0); rank 1 depth median 30–45 hard.
- Report per preset (3 seeds): strip thickness histogram along mains, merges, one-row pieces, rank 1 and core depth medians, INV-T1, INV-T3, FR-21, city s0 time.
Done-check: typecheck rc 0; detlint rc 0; households depth numbers within §13 on town, walled-town, port-town (3 seeds); landfirst.test town; town s1, port-town s1 validate clean; culture re-pin; 20-seed sweeps handed back as commands.
Out of scope: plaza area (32a); secondary markets, castle (32c); welds (31b2).

**Step 32c — Secondary markets and castle per research.**  model: sonnet · parallel-ok: no · depends: Step 32b · Amendment 27
Goal: secondary markets by the new count, 600–3 000 m², 40–420 m from the main market; castles 0.5–2 / 1.5–6 ha with an esplanade, edge castles on the outline/wall, central castles with the plaza 100–250 m from the gate.
Read: FR-34, FR-35; §6.5.1 step 5b; §6.5.4; §6.5.7 (citadel spine); §7.4 (INV-T1, INV-T2); §8.2; §13 (Markets, Holes, Spines)
Files: packages/layers/src/tuning.ts, src/shared/{markets,walls}.ts, src/strategies/organic-streets.ts (castle sites), src/shared/landfirst/{sites,reserves}.ts, test/{markets,castle,spines}.test.ts, test/culture.test.ts (pins)
Do:
- Market count/size/spacing per FR-35 and §6.5.4; tune `MARKET_SPACING_M` aim, report.
- Castle: measure today's castle area first (report); size by P; esplanade yard (`esplanade=1`); edge centroid 0.4–1.0 R_core with the outer edge on the outline; central plaza 100–250 m on the approach axis. Check INV-T2's distance against the esplanade width; report if they conflict (do not loosen INV-T2).
- Tests per §13 Markets; castle area and esplanade in castle.test.
Done-check: typecheck rc 0; detlint rc 0; markets town s0–s2 and city s0 (command handed back if over 115 s); castle.test walled-town and castle-town cases 3 seeds; spines town; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: strip floor (32b); parish counts, precincts, market shapes and middle rows (RF R8–R13, a later amendment).

## 7. Downstream Contracts

**M3a-planned-extension.md — C8 (from M2 §8.2), `MARKET_EXTRA_POPULATION` row**
Replace with:
> | `MARKET_EXTRA_POPULATION` | 2 000 | one secondary market per 2 000 inhabitants above 3 000, at most 5 (FR-35) [M2 Amendment 27; was 12 000]; RF R15: trade towns of 6–10k had 3–4 markets |

**M3a-planned-extension.md — FR-34 restatement**
Replace:
> a central castle has the main market at its gate (plaza within 30 m of the footprint).

With:
> a central castle has the main market on its approach axis, the plaza 100–250 m from the castle gate [M2 Amendment 27]; castles with baileys are 0.5–2 ha (P < 5 000) or 1.5–6 ha, with a 15–30 m esplanade on the town side.

Affects M3a cards: none (M3a reads the M2 town layer; its tests count markets only on M3a layers).

## 8. Open Questions

None. Noted for Alexey: the thin-strip "one row" keeps the plots' rank instead of making them
rank 2 (see §4); market count for P 40 000 becomes 6 (was 4).
