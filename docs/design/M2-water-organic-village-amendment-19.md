---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-04"
caller-mode: "human"
change-count: 6
cross-cutting-count: 6
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 1
reissue-count: 7
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M2 Amendment 19 — No holes: compact towns, tight walls, castle sites, no ward strategy

Source: Alexey's CP-M3a3 gallery review, 2026-12-04. Verdict: "holes, holes, holes — the land costs
more than gold and it stays unoccupied"; city s2/s4/s5 star-shaped; castles isolated in empty land;
ward cities "look like shit"; lanes and street chunks lead into wasteland.

Decisions (Alexey, 2026-12-04): compact growth plus a tight wall, leftover intra-mural land becomes
gardens, never blank; castle site mixed by seed (edge castle or castle-town); no distance cap for edge
castles, but the town must reach the castle; hole limit: no empty disk of radius > 25 m inside the
town outline; drop `ward-town`, `ward-city` **and** the `organic.wards` strategy.

Diagnosis from the doc (not from code): FR-33 draws the wall as the **convex hull** of core lots, so
around a branching town it encloses large empty wedges; §13 Shape passes a city whose core lots cover
only 70% of their convex hull (per-seed floor 50%), so the sweeps never failed on holes; FR-32 and
§6.5.1 step 9 *remove* a block left with no lot, wherever it is, which opens holes inside the town.

## 1. Change Set

[C1] CROSS-CUTTING / changed invariant — a town has no holes: new invariant INV-T1 (no empty disk of
radius > `HOLE_MAX_R_M` inside the town outline); growth fills the outline; pruning and the
"block left with no lot" rule may not open a hole inside it.
[C2] CROSS-CUTTING / changed data contract — FR-33 wall line: a tight outline around the built core
(closing of the core-lot union), not its convex hull; land inside the wall that no lot holds becomes
garden lots.
[C3] CROSS-CUTTING / changed data contract — FR-34 castle site: `castleSite: auto | edge | central`;
`auto` picks per seed; an edge castle must be reached by the town (INV-T2); a central castle has the
main market at its gate.
[C4] CROSS-CUTTING / changed data contract — `organic.wards`, `ward-town`, `ward-city` removed;
`strategy: "wards"` becomes an invalid value.
[C5] CROSS-CUTTING / changed invariant — served pruning's connectivity guard keeps an unserved edge
only when it links served parts; an unserved part that leads only into empty land is removed.
[C6] CROSS-CUTTING / changed invariant (process rule) — an invariant failure is never fixed by
deleting built land inside the town outline.

## 2. Patches

#### [C1] No holes

**§6.5.1 step 5 — Growth, last bullet**
Replace:
> - [Amendment 2] Once the ring is at its limit, growth keeps re-seeding (at most 30 passes) while
>      a pass still adds streets, so the core has no holes.

With:
> - [Amendment 2] Once the ring is at its limit, growth keeps re-seeding (at most 30 passes) while
>      a pass still adds streets, so the core has no holes.
>    - [Amendment 19] **Fill before reach.** Growth is compact: a pass first seeds side streets into
>      the largest empty region of the current town outline (§8.1 "Town outline") — any empty disk of
>      radius > `HOLE_MAX_R_M` — and only then extends outward. A main street or depth-1 street may
>      not lengthen the outline's reach while such a disk exists inside it. The town does not grow as
>      arms with empty wedges between them.

**§6.5.1 step 9 — Prune, first sentence block**
Replace:
> 9. **Prune** [Amendment 1]. Remove core lots from the outside in by **normalized Euclidean distance**
>    d / r(θ) from the market (plus noise ≤ 0.05), never by graph distance, until the count is within
>    ±10% of N. The land of a removed lot follows FR-32 (neighbour or garden; a block left empty is removed).

With:
> 9. **Prune** [Amendment 1]. Remove core lots from the outside in by **normalized Euclidean distance**
>    d / r(θ) from the market (plus noise ≤ 0.05), never by graph distance, until the count is within
>    ±10% of N. The land of a removed lot follows FR-32 (neighbour or garden; a block left empty is removed
>    only if it lies outside the town outline). [Amendment 19] A lot whose removal would leave an empty
>    disk of radius > `HOLE_MAX_R_M` inside the town outline is skipped (the next candidate is taken);
>    pruning trims the outline's edge, never its inside.

**§3 FR-32 — the "block left with no lot" sentence**
Replace:
> a block left with no lot
> is removed (and its streets per the served rule). [Amendment 12]

With:
> a block left with no lot
> is removed (and its streets per the served rule) only when it lies outside the town outline (§8.1);
> inside the outline it becomes `yard` lots tagged `garden=1`, cut per its frontages like any
> remainder. [Amendments 12, 19]

**§7.4 — new row after INV-C1** (insertion)
> | INV-T1 | No holes [Amendment 19]: inside the town outline (§8.1) there is no empty disk of radius > `HOLE_MAX_R_M` (25 m [VERIFY]). Empty = not covered by a non-demolished lot (any use, gardens and yards included), a street carriageway, the plaza, a water body plus its 3 m bank clearance, land steeper than 12%, a landmark footprint, or a wall or citadel-wall corridor (wall width + 2 m). Measured on a grid of step ≤ 5 m by the distance to the nearest covered point; the violation names the disk centre and radius. Town layers only; villages are exempt. |

**§8.1 Conventions — new entry** (insertion, at the end of §8.1)
> - **Town outline** [Amendment 19]: for a walled town, the area inside the town wall (closed along
>   the bank where the wall is open at water); for an unwalled town, the morphological closing of the
>   union of core lots (offset +`OUTLINE_CLOSE_M`, then −`OUTLINE_CLOSE_M`, `OUTLINE_CLOSE_M` = 60 m
>   [VERIFY]). Suburb, shanty and farm lots are outside it. Both are minus water.

**§13 Concrete — Shape bullet, first sentence**
Replace:
> - Shape [Amendments 1, 2; all thresholds VERIFY]: core compactness = area of the union of core lots
>   ÷ area of their convex hull; overall compactness = the same over all formal lots (informal/shanty
>   lots excluded). Over a sweep:

With:
> - Holes [Amendment 19]: INV-T1 holds on every town preset × s0…s19 (registered, so every sweep
>   checks it); the test also reports the largest empty disk per seed and asserts it measured ≥ 1
>   town outline per preset.
> - Shape [Amendments 1, 2; all thresholds VERIFY]: core compactness = area of the union of core lots
>   ÷ area of their convex hull; overall compactness = the same over all formal lots (informal/shanty
>   lots excluded). Over a sweep:

#### [C2] Tight wall, gardens inside

**§3 FR-33**
Replace:
> The wall line is a smooth, roughly convex
>   ring around the **core** (convex hull of core lots, offset outward 15 m, simplified to 8–20
>   vertices, inward noise ≤ 5% of the radius so it is not a perfect polygon). It never follows suburb
>   arms. [Amendment 1]

With:
> The wall line is a smooth ring
>   tight around the **core**: the town outline of the core lots (§8.1: closing of their union by
>   `OUTLINE_CLOSE_M`), offset outward 15 m, simplified to 8–40 vertices, no interior angle under
>   100°, inward noise ≤ 5% of the radius so it is not a perfect polygon. It may be concave; it is not
>   the convex hull. It never follows suburb arms. [Amendments 1, 19] Land inside the wall that no lot
>   holds after lot selection (between the outermost lots and the wall, or a face with no lot) becomes
>   `yard` lots tagged `garden=1` (orchards and kitchen gardens), so INV-T1 holds inside the wall.

#### [C3] Castle sites

**§3 FR-34**
Replace:
> - FR-34 [REQUIRED] — Citadel (optional; inside or at the edge): a `castle` landmark with a footprint
>   and its own closed `Wall` tagged `role=citadel`, on high ground near the edge, or inside the walls
>   if `citadelInside`.

With:
> - FR-34 [REQUIRED] — Citadel (optional): a `castle` landmark with a footprint and its own closed
>   `Wall` tagged `role=citadel`. [Amendment 19] Its site follows layer param `castleSite`
>   (`auto | edge | central`, default `auto`; `auto` draws `central` with probability
>   `CASTLE_CENTRAL_SHARE` (0.5 [VERIFY]) from stream `[seed, layer, "castle"]`, else `edge`):
>   - `edge`: on high ground near the edge of the core envelope, or inside the walls if
>     `citadelInside`, on the side the core grows toward. The town reaches it (INV-T2).
>   - `central` (castle-town): the citadel is reserved first, at the best high ground within
>     0.25 × R_core of the approach-route minimum (§6.5.1 step 2); the main market is then sited at its
>     gate: the plaza polygon lies within 30 m of the castle footprint, on the side facing the most
>     approach routes. The envelope is centred on the castle–market pair. `citadelInside` is implied.
>   - In both, INV-T1 holds around the castle: it never stands in empty land.

**§6.5.1 step 2 — Market site, insertion at the start** (insertion)
> [Amendment 19] With `castleSite` resolved to `central`, the citadel is reserved first and the market
> is sited at its gate per FR-34; the rule below applies otherwise.

**§7.4 — new row after INV-T1** (insertion)
> | INV-T2 | Castle reached by the town [Amendment 19]: along at least half of a `castle` footprint's perimeter that is not on water or the town wall, a core lot or a street carriageway lies within 20 m. |

**§7.1 SettlementRequest** — the citadel line
Replace:
> `  walls?: "none" | "wall" | "auto"; citadel?: boolean; citadelInside?: boolean;`

With:
> `  walls?: "none" | "wall" | "auto"; citadel?: boolean; citadelInside?: boolean;`
> `  castleSite?: "auto" | "edge" | "central";                   // default auto [Amendment 19]`

**§6.7 CityParams mapping, row `citadel / urbanCastle`** — UNAFFECTED text; add after the table
(insertion): "`castleSite` is not mapped from CityParams; it stays `auto`. [Amendment 19]"

#### [C4] No ward strategy

**§1** Replace "two medieval town strategies: a streets-first growth strategy and a Watabou-style
ward/cell strategy;" with "one medieval town strategy, streets-first growth (the Watabou-style
ward/cell strategy was removed by Amendment 19);".

**§3 FR-50 / FR-51**
Replace:
> **It is built and
>   polished first.** It has its own seed-gallery review checkpoint (CP-M2a), and `organic.wards` does
>   not start until that checkpoint passes.
> - FR-51 [REQUIRED] — `organic.wards` (kind `organic`) implements §6.5.2, reusing FR-30…FR-40.

With:
> It has its own seed-gallery review checkpoint (CP-M2a).
> - FR-51 — removed by Amendment 19 (`organic.wards` and its presets are deleted; CP-M3a3 found its
>   output unacceptable).

**§6.5.2** Replace the section body with: "Removed by Amendment 19. The code, its presets
(`ward-town`, `ward-city`) and its tests are deleted; PROVENANCE keeps a line that the idea source
(TownGeneratorOS wards) is no longer used."

**§6.4** Replace "- Both town strategies use these rules. `organic.wards` drops its own crosser-ranked
bridges." with "- The town strategy uses these rules."

**§7.1** Replace `strategy?: "auto" | "streets" | "wards" | "village";` with
`strategy?: "auto" | "streets" | "village";` and in Refusals replace "`wards` with population < 800, "
with "`strategy: \"wards\"` (`invalid-params`, removed by Amendment 19), ".

**§7.3** Delete the `ward-town` and `ward-city` rows.

**§13** Shape table: "towns (town, river-town, walled-town, port-town, ward-town)" → "towns (town,
river-town, walled-town, port-town)"; "city, ward-city" → "city". Built cover, Spines, Served,
Performance bullets: drop `ward-town`/`ward-city` from the preset lists; delete the sentences "The
ward-city sweep has at least one street named "Bridge Street"." and "The 16a assertion … logged
fallback"."; Performance: "ward-city (P 40 000) < 25 s" removed. §6.6 built-cover median list: drop
`ward-city`.

#### [C5] Stubs into empty land

**§6.5.1 step 9 — the connectivity guard sentence**
Replace:
> An edge is kept anyway only if removing it would disconnect nodes that were connected to the
>    market before pruning (INV-07),

With:
> An edge is kept anyway only if removing it would disconnect, from the market, a node that touches a
>    served edge, a landmark, a gate or an approach route (INV-07) [Amendment 19]; an unserved part
>    that would only cut off unserved edges and bare nodes is removed whole, so no lane or street
>    chunk leads into empty land,

#### [C6] Never fix an invariant by deleting built land

**§14 Fallback Policy — new item 7** (insertion)
> 7. [Amendment 19] Never make an invariant pass by deleting built land inside the town outline
>    (blocks, lots, or the streets that serve them). Fix the cause, or re-lot, merge the land into a
>    neighbouring lot, or make it a garden lot. Removal is allowed only outside the outline (edge
>    trimming within the lot band), for unplottable slivers under COVER_THIN_M (FR-32), and for
>    unserved street parts per §6.5.1 step 9. If none of these fits, stop and report.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 5 Growth | UPDATE | fill-before-reach bullet (patch) |
| §6.5.1 step 6 Suburbs | UNAFFECTED | suburbs are outside the outline by definition (§8.1) |
| §6.5.1 step 9 Prune | UPDATE | skip lots whose removal opens a hole; empty block removed only outside the outline |
| FR-32 block-with-no-lot rule | UPDATE | outside the outline only; inside → garden lots |
| FR-32 freed slivers < COVER_THIN_M → street/open margin | UNAFFECTED | < 0.75 m wide, far below a 25 m disk |
| §6.5.1 step 9 stub removal (STUB_EDGES, STUB_LOT_SHARE) | UPDATE (via [C6]) | allowed only at the outline edge; a stub inside the outline whose removal opens a hole is not removed — §14 item 7 governs |
| §6.5.1 step 9 Infill | UNAFFECTED | adds lots; only helps INV-T1 |
| §6.5.4 / §6.5.6 markets and civic take lots | UNAFFECTED | they re-use lots, land stays covered |
| §6.5.5 re-plotting | UNAFFECTED | union of a run's lots unchanged |
| FR-38 districts | UNAFFECTED | districts hug lots; garden lots are lots |
| §7.4 INV-L3 | UNAFFECTED | block cover is per block; INV-T1 covers between blocks |
| §7.4 new INV-T1 | UPDATE | new row |
| §8.1 Town outline | UPDATE | new definition |
| §8.2 size model / lot target N | UNAFFECTED | garden lots are yards, not counted toward N (yards never were) [VERIFY in 26b: if the ±10% band then can't hold with compact growth, report] |
| §13 Shape | UPDATE | Holes bullet; compactness thresholds kept (now secondary) |
| §13 Performance | UNAFFECTED (watch) | more garden lots inside walls; measured by the cards, no target change |
| §10 Steps 1–23x (implemented) | UPDATE → delta cards 26b–26d | growth, prune, FR-32 code changes |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-33 wall line | UPDATE | tight outline, gardens inside |
| FR-33 gates ("every street that crosses the wall line crosses at a Gate") | UNAFFECTED | rule holds for any wall shape; more vertices may move gates, still checked by INV-C1 |
| INV-C1 | UNAFFECTED | geometric rule, shape-independent |
| §6.5.1 step 7 order (walls after growth) | UNAFFECTED | wall still follows final core lots |
| §6.5.1 step 5 "stops at the wall line" | UNAFFECTED | wall is drawn after growth; the rule only limits re-growth |
| §6.5.4 cattle/hay markets "just inside a gate" | UNAFFECTED | gates still exist |
| FR-37 shanty "just outside the envelope" | UNAFFECTED | envelope, not wall |
| Downstream M3a: ring centreline = wall path offset; ring only if the old town is "bursting" | UPDATE (M3a Section 0 C4) | M3a consumes the new FR-33 text; its ring rule is amended in M3a's own amendment |
| §10 code (walls.ts/town.ts) | UPDATE → card 26c | |

#### [C3] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| FR-34 | UPDATE | castleSite, INV-T2 |
| §6.5.1 step 2 market site | UPDATE | central: market at the castle gate |
| §6.5.1 step 4 envelope centre | UPDATE (in FR-34 text) | centred on the castle–market pair when central |
| §6.5.7 citadel spine (anchor = node nearest the footprint) | UNAFFECTED | works for both sites; a central castle's spine is short |
| §6.5.1 step 9 citadel-spine guard [Am. 17] | UNAFFECTED | same guard |
| §6.5.5 wealth (distance to main market) | UNAFFECTED | market moves with the castle; rule unchanged |
| §13 Shape: "the castle counts toward the core of its own bank only" [Am. 16] | UNAFFECTED | per-bank rule independent of site |
| §7.1 SettlementRequest | UPDATE | `castleSite` field |
| §7.5 strategy params (union of routed fields) | UNAFFECTED | castleSite is routed to the town layer like citadel |
| §6.7 CityParams mapping | UPDATE (note) | castleSite stays auto |
| §7.4 new INV-T2 | UPDATE | new row |
| Downstream M3a Section 0 C-planner (SettlementRequest restated) | UPDATE | add `castleSite` |
| §10 | UPDATE → card 26e | |

#### [C4] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §1 identity | UPDATE | one town strategy |
| FR-50/FR-51 | UPDATE | FR-51 removed |
| §6.5.2 | UPDATE | removed |
| §6.4 "Both town strategies" | UPDATE | |
| §6.5.4/§6.5.6/§6.5.7 "Both town strategies" wording | UPDATE | read as "the town strategy"; no behaviour change |
| §7.1 strategy union, refusals | UPDATE | |
| §7.3 rows | UPDATE | deleted |
| §6.1 checkpoints CP-M2b (wards) | UNAFFECTED | historical, passed |
| §13 preset lists, ward sentences | UPDATE | |
| §10 historical cards (12, 16a–19b4 mention wards) | UNAFFECTED | done; history |
| CI sweep.yml / gallery set m2 matrix, wards.test.ts | UPDATE → card 26a | |
| Downstream M3a Section 0 (SettlementRequest strategy union; preset table rows) | UPDATE | |
| M3a presets built on organic.wards | UNAFFECTED | none (all M3a presets use the streets town layer) |

#### [C5] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 9 connectivity guard | UPDATE | |
| INV-07 (M1: street graph connected to the market) | UNAFFECTED | removing a whole cut-off unserved part keeps the remaining graph connected |
| §6.5.1 step 9 Infill on guarded edges | UNAFFECTED | still infills edges the guard keeps |
| §13 Served streets (< 1% exceptions) | UNAFFECTED | exceptions can only fall |
| §10 | UPDATE → card 26f | |

#### [C6] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §14 Fallback Policy | UPDATE | item 7 |
| FR-32 "freed land no lot can take … cut out" | UNAFFECTED | slivers < COVER_THIN_M are explicitly allowed |
| §6.5.1 step 9 stub removal | UPDATE (see C1 row) | |
| Downstream M3a (25b3 unbuilt-block drop, 25d detached removal) | UPDATE — via M3a's own amendment (its §14), not a Section 0 contract | listed in Open questions for the M3a amendment |

## 4. Contradiction Check

Paired: FR-33 wall (tight, drawn after growth) ↔ §6.5.1 step 5 "a spawned street stops at the wall line"
  Side A: the wall is drawn from the final core lots. Side B: growth stops at the wall.
  Verdict: no conflict — the wall does not exist during growth; side B only constrains re-growth passes
  after step 7, which now fill inside the tight wall. UNCHANGED.

Paired: §6.5.1 step 9 prune to ±10% of N ↔ INV-T1 no holes
  Side A: remove lots until the count is in band. Side B: no removal may open a hole.
  Verdict: CONFLICT possible when the only removable lots are inside the outline.
  Resolution: prune removes from the outline's edge (outermost first, which already holds by
  normalized distance) and skips hole-opening lots; if the band can't be reached, the outline itself is
  too large for N — fill-before-reach growth (C1) keeps it compact. Card 26d reports any seed where the
  band and INV-T1 can't both hold; that's an amendment, not a local loosening.

Paired: castleSite `central` (market at the castle gate) ↔ §6.5.1 step 2 market rules (slope < 5%,
  dry, ≥ 30 m from water)
  Verdict: CONFLICT possible: the castle's high ground may have no flat dry plaza site within 30 m.
  Resolution: central siting searches high-ground candidates in order of score and takes the first
  whose gate side admits a valid plaza within 30 m; if none qualifies, it falls back to `edge` and logs
  it at INFO (FR-34 text: "falls back to edge" — added to card 26e Do).

Paired: FR-32 "block left with no lot" inside the outline → garden lots ↔ INV-L3 (block covered by
  its lots). Both hold: the garden lots cover the block. No conflict.

## 5. Invariant Ledger

| Value | Invariant it must satisfy | Supplied number | Verify? |
|---|---|---|---|
| HOLE_MAX_R_M | larger than any gap a correctly built town leaves (street corridors ≤ 12 m, plaza and landmarks count as covered, yard remainders are lots), smaller than one unbuilt block (blocks 60–120 m between streets) | 25 m (Alexey) | [VERIFY] 26b measures the current gallery: every hole Alexey named must fail it, a built-up core must pass |
| OUTLINE_CLOSE_M | joins neighbouring blocks across a street (> street width + both lot depths' ragged edge) but doesn't bridge a real gap wider than one block depth | 60 m | [VERIFY] 26b |
| Wall simplification 8–40 vertices, interior angle ≥ 100° | enough vertices to follow a compact concave outline within 15 m; no spiky salients a real wall wouldn't build | 8–40, 100° | [VERIFY] 26c gallery |
| CASTLE_CENTRAL_SHARE | Alexey wants both forms to appear in a 6-seed gallery | 0.5 | [VERIFY] taste |
| central plaza ≤ 30 m from castle footprint | "market at the castle gate": a plaza across one street from the castle | 30 m | [VERIFY] |
| INV-T2 20 m / half the perimeter | the castle touches the town on its landward side; one street width + a lot's front yard | 20 m, ≥ 50% | [VERIFY] |
| central castle within 0.25 × R_core of the approach minimum | castle-town stays a town centre, not an edge fort | 0.25 | [VERIFY] |

## 6. Re-issue List

All M2 steps are implemented (M2 status: amending). Every card below is NEW (delta work on implemented code).

| Card | Kind | Covers |
|---|---|---|
| Step 26a — Remove organic.wards and the ward presets | NEW | [C4] |
| Step 26b — Measure holes: INV-T1, INV-T2 checks and the town outline | NEW | [C1], [C3] measure |
| Step 26c — Tight wall and intra-mural gardens | NEW | [C2] |
| Step 26d — Fill before reach; pruning never opens holes | NEW | [C1], [C6] |
| Step 26e — Castle sites: edge reached by the town, castle-town | NEW | [C3] |
| Step 26f — Unserved parts leading into empty land are removed | NEW | [C5] |
| Step 26g — Register INV-T1/INV-T2; 20-seed sweeps; gallery | NEW | all |

**Step 26a — Remove organic.wards and the ward presets.**  model: sonnet · parallel-ok: no · depends: Step 23x · Amendment 19
Goal: the repo has one town strategy; `strategy: "wards"` is refused; no ward preset, test, sweep or gallery entry remains.
Read: §1, FR-50/51, §6.5.2, §7.1, §7.3, §13 (preset lists)
Files: packages/layers/src/strategies/organic-wards.ts (delete), src/presets.ts, src/planner/plan.ts, src/index.ts (registration), test/wards.test.ts (delete), tests that list ward presets (spines, served, built-cover, culture pins), scripts/gallery.ts, .github/workflows/sweep.yml and gallery.yml matrices, PROVENANCE.md, DECISIONS.md
Do:
- delete the strategy, its presets and tests; refuse `strategy: "wards"` with `invalid-params`; remove ward entries from test preset lists and CI matrices; keep geom2 Voronoi/Delaunay only if another module imports them (else delete with the strategy)
- PROVENANCE: mark TownGeneratorOS wards as no longer used
Done-check: typecheck rc 0; detlint rc 0; `grep -rn "wards\|ward-town\|ward-city" packages .github scripts` finds only the refusal and its test; 3-seed sweeps of town, city, inputs, culture pass (re-pin culture if only ward pins changed).
Out of scope: any other generation change.

**Step 26b — Measure holes: INV-T1, INV-T2 checks and the town outline.**  model: sonnet · parallel-ok: no · depends: Step 26a · Amendment 19
Goal: INV-T1 and INV-T2 exist as checks (not yet registered) and a table shows, per town preset × s0–s5, the largest empty disk and where it is.
Read: §7.4 (INV-T1, INV-T2), §8.1 (Town outline), FR-33, FR-34
Files: packages/layers/src/shared/outline.ts (new: town outline), packages/layers/src/invariants/holes.ts (new, exported, not registered), packages/layers/test/holes.test.ts (new, report-only), scripts/holes.ts (table)
Do:
- town outline per §8.1; empty-disk measure per INV-T1 on a ≤ 5 m grid (distance transform, deterministic); INV-T2 per its row
- table: preset, seed, outline area, largest empty disk radius and centre, INV-T2 pass; include the seeds Alexey named (city s2 s4 s5) and the M2 town layer of ring-city s17, planned-city s13, grid-port s6
- confirm HOLE_MAX_R_M 25 m and OUTLINE_CLOSE_M 60 m against the table: every named hole fails, and the densest built core passes; if not, report the numbers (don't tune silently)
Done-check: typecheck rc 0; detlint rc 0; the table in the progress entry; holes.test reports without failing.
Out of scope: changing generation.

**Step 26c — Tight wall and intra-mural gardens.**  model: opus · parallel-ok: no · depends: Step 26b · Amendment 19
Goal: walls follow the built core (FR-33 as amended), and no land inside a wall is left without a lot.
Read: FR-32 (block-with-no-lot rule), FR-33, §8.1 (Town outline), §7.4 (INV-C1, INV-T1)
Files: packages/layers/src/shared/{walls,town,lots}.ts, src/tuning.ts, tests of walls/gates
Do:
- wall from the outline of the core lots (closing by OUTLINE_CLOSE_M), offset 15 m, simplified to 8–40 vertices, interior angles ≥ 100°, inward noise ≤ 5%
- faces inside the wall with no lot → garden yard lots; land between outermost lots and the wall → garden lots on the faces that hold it
- gates and INV-C1 unchanged in rule
Done-check: typecheck rc 0; detlint rc 0; holes table (26b script) for walled-town, port-town, city × s0–s5: INV-T1 inside the wall passes or the remaining disks are listed with cause; 0 violations on those seeds; one rendered image of city s2 before/after.
Out of scope: growth order (26d); castle (26e).

**Step 26d — Fill before reach; pruning never opens holes.**  model: opus · parallel-ok: no · depends: Step 26c · Amendment 19
Goal: unwalled and walled towns grow compactly; INV-T1 holds on every town preset × s0–s5 without deleting built land.
Read: §6.5.1 steps 5 and 9, FR-32, §7.4 (INV-T1), §8.1, §14 item 7, §13 (lot band)
Files: packages/layers/src/shared/{growth,town,served,infill,lots}.ts, src/strategies/organic-streets.ts, src/tuning.ts
Do:
- growth: each pass seeds into the largest empty disk of the current outline before extending reach; main/depth-1 streets don't lengthen the reach while a disk > HOLE_MAX_R_M exists
- prune: skip lots whose removal opens a hole; empty blocks inside the outline become garden lots; stub removal only at the outline edge
- report any seed where the ±10% lot band and INV-T1 can't both hold (amendment, not loosening)
Done-check: typecheck rc 0; detlint rc 0; holes table for every town preset × s0–s5: INV-T1 passes; town/city 3-seed sweeps 0 violations, lot band held; Shape medians reported; one image each of city s2 and town s0.
Out of scope: castle (26e); registering the invariant (26g).

**Step 26e — Castle sites: edge reached by the town, castle-town.**  model: sonnet · parallel-ok: no · depends: Step 26d · Amendment 19
Goal: `castleSite` works per FR-34; both sites appear across seeds; INV-T2 holds.
Read: FR-34, §6.5.1 steps 2 and 4, §6.5.7, §7.1, §7.4 (INV-T2)
Files: packages/layers/src/shared/{town,citadel,spines}.ts, src/strategies/organic-streets.ts, src/planner/plan.ts, src/tuning.ts, tests
Do:
- param + planner field; `auto` draw from stream `[seed, layer, "castle"]`
- central: reserve the citadel first, plaza within 30 m at its gate on the side facing most approaches; if no valid plaza site, fall back to edge and log at INFO
- edge: on the side the core grows toward; the hole fill (26d) reaches it; check INV-T2
Done-check: typecheck rc 0; detlint rc 0; walled-town and city × s0–s5: both sites appear, INV-T1 and INV-T2 pass, 0 violations; spines.test 3 seeds pass.
Out of scope: wall shape, growth.

**Step 26f — Unserved parts leading into empty land are removed.**  model: sonnet · parallel-ok: no · depends: Step 26e · Amendment 19
Goal: no lane or street chunk leads into empty land (§6.5.1 step 9 guard as amended).
Read: §6.5.1 step 9, §13 (Served streets)
Files: packages/layers/src/shared/{served,town}.ts, test/served.ts
Do: guard keeps an unserved edge only if removing it cuts off a node touching a served edge, landmark, gate or approach route; otherwise remove the cut-off part whole; add a served assertion: no unserved dead-end chain longer than STUB_EDGES ends in a node with no lot within 30 m.
Done-check: typecheck rc 0; detlint rc 0; town/city/river-town × s0–s5 0 violations with the new assertion; exceptions count reported.
Out of scope: M3a planned streets (its own amendment).

**Step 26g — Register INV-T1/INV-T2; 20-seed sweeps; gallery.**  model: sonnet · parallel-ok: no · depends: Step 26f · Amendment 19
Goal: INV-T1 and INV-T2 are registered and §13 Holes holds; the M2 gallery is ready for Alexey.
Read: §7.4, §13
Files: packages/layers/src/index.ts (registration), test/holes.test.ts (assert), culture pins
Do: register both; holes.test asserts per §13; re-pin culture; hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; 3-seed sweeps of every M2 preset 0 violations.
Out of scope: M3a layers (their INV-T1 scope comes from the M3a amendment).

## 7. Downstream Contracts

**M3a-planned-extension.md — Section 0 C4 (from M2 FR-33)**
Replace the FR-33 restatement with the amended FR-33 text in §2 [C2] verbatim, citing M2 Amendment 19.
Add to C4: the §8.1 "Town outline" definition and INV-T1/INV-T2 rows verbatim (M3a consumes them for
the ring rule and for its own hole rule).

**M3a-planned-extension.md — Section 0 planner restatement (SettlementRequest)**
Replace `strategy?: "auto" | "streets" | "wards" | "village";` with `strategy?: "auto" | "streets" | "village";`,
add `castleSite?: "auto" | "edge" | "central";                   // default auto [M2 Amendment 19]`, and
in the refusals restatement replace "`wards` with population < 800" with "`strategy: \"wards\"` (removed)".

**M3a-planned-extension.md — Section 0 preset table restatement**
Delete the `ward-town` and `ward-city` rows. Affects M3a cards: none implemented against wards.

**M3a-planned-extension.md — Section 0 §6.4 restatement "organic.wards drops its own crosser-ranked bridges"**
Replace with "The town strategy uses these rules."

## 8. Open Questions

1. (Non-blocking, for the M3a amendment) The M3a ring rule ("only if bursting") and M3a's own deletions
   (25b3 unbuilt-block drop, 25d detached-piece removal) need M3a Amendment 8, drafted next. With tight
   walls and gardens inside, "bursting" must count built lots, not garden lots — to be fixed there.
