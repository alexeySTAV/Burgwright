---
skill: design-doc-amender
applies-to: "M3a-planned-extension.md"
date: "2026-12-04"
caller-mode: "human"
change-count: 6
cross-cutting-count: 6
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
reissue-count: 5
downstream-docs-count: 1
ready-to-apply: true
status: folded
---

# M3a Amendment 8 — No holes in planned cities: ring only if bursting, inside first, compact extension

Source: Alexey's CP-M3a3 gallery review, 2026-12-04 (worst: grid-port s6, planned-city s13, ring-city
s17; open-town-1900 s3/s8/s16/s19 "weird"). Builds on M2 Amendment 19 (no holes INV-T1, tight walls
with intra-mural gardens, castle sites, no-delete rule), already folded into this doc's Section 0.

Decisions (Alexey, 2026-12-04): the ring boulevard is laid only when the old town is bursting
(≥ ~85% of its intra-mural land built); otherwise the wall is demolished where the extension reaches
it, with no boulevard, and the land inside the old wall is planned first; the patchwork orientation
check becomes report-only (the gallery judges); the hole rule (25 m disk) applies to planned cities too.

Diagnosis from the doc and the gallery: §6.2 grows `E` **outward from the ring line**, so land
inside the ring that `O` doesn't cover is never planned (ring-city s17); `E`'s enclosed-hole rule only
catches holes ≥ 2 ha; `E` may be a thin rim one street deep, so open-town-1900 gets single-loaded
streets around an empty belt (s16); the unwalled "Gürtel" is laid on the **convex hull** of `O`; and a
DECISIONS rule from Step 25b3 drops planned blocks whose lots derive no building, opening holes.

## 1. Change Set

[C1] CROSS-CUTTING / changed lifecycle — §6.3 ring: laid on the wall line only when the old town is
bursting (`RING_BURST_SHARE`); otherwise the town wall is demolished where `E` reaches it, no
boulevard. Unwalled Gürtel follows the town outline, not the convex hull.
[C2] CROSS-CUTTING / changed lifecycle — §6.2 growth: intra-mural land first. Land inside the old
wall (or inside the ring / Gürtel line) that `O` doesn't cover — including the M2 orchard lots — is
taken into `E` before any cell outside.
[C3] CROSS-CUTTING / changed invariant — `E` is compact and touches `O`: no gap between `O` and `E`,
no thin rims (`E_OPEN_KEEP`), and every enclosed hole joins `E` regardless of size.
[C4] CROSS-CUTTING / changed invariant — new INV-P8: the whole settlement has no holes (M2 INV-T1's
measure over the settlement outline: all non-demolished formal lots of every layer).
[C5] CROSS-CUTTING / changed invariant — no-delete inside the settlement outline (mirror of M2 §14
item 7): an unbuilt planned block becomes a park; a block that cannot hold a lot merges, or at `E`'s
outer edge only is dropped; served/link exemptions only for edges that join served parts.
[C6] CROSS-CUTTING / changed invariant — the patchwork orientation invariant becomes report-only.

Upstream (M2, tiny, under Amendment 19's not-yet-implemented card 26c): intra-mural garden lots made
from empty faces or the wall margin carry tag `orchard=1` as well as `garden=1`, so the planned layer
can take them without touching back-yard gardens. See §7.

## 2. Patches

#### [C1] Ring only if bursting

**§6.3 — Walled town bullet**
Replace:
> - **Walled town** (a lower wall tagged `role=town`), ring style: demolish that wall and its gates
>   (reason `ring`). Citadel walls (`role=citadel`) stay. The ring centreline is the wall path offset

With:
> - **Burst share** [Amendment 8]: the area of non-demolished lower lots inside the town outline
>   (C4, M2 §8.1) that are not `yard` lots, ÷ the outline's area minus water, landmark lots and the
>   plaza. The town is **bursting** when the share ≥ `RING_BURST_SHARE` (0.85 [VERIFY]).
> - **Walled town, not bursting** [Amendment 8]: no ring. The town wall and its gates are demolished
>   (reason `planned-extension`) wherever `E` reaches them (within 20 m), and nowhere else; citadel
>   walls stay. Each demolished gate's street continues straight into `E` as a planned street; the
>   avenues start at the old gate points. INV-P2/P3 don't apply (no `ring` demolition).
> - **Walled town, bursting** (a lower wall tagged `role=town`), ring style: demolish that wall and its gates
>   (reason `ring`). Citadel walls (`role=citadel`) stay. The ring centreline is the wall path offset

**§6.3 — Unwalled town bullet**
Replace:
> `RING_OPEN_MIN_POPULATION` (20 000): the convex hull of `O` offset by 25 m, inward noise ≤ 4% of
>   its mean radius, same width and tag. Otherwise there is no ring and the extension starts at `O`'s
>   edge.

With:
> `RING_OPEN_MIN_POPULATION` (20 000) and the town is bursting: the town outline of `O` (C4: closing
>   by `OUTLINE_CLOSE_M`, not the convex hull) offset by 25 m, inward noise ≤ 4% of its mean radius,
>   same width and tag. Otherwise there is no ring and the extension starts at `O`'s edge.
>   [Amendment 8]

#### [C2] Inside first

**§6.2 step 3 — first sentence**
Replace:
> 3. **Growth.** Grow outward from the ring line: candidate cells

With:
> 3. **Growth.** [Amendment 8] **Inside first:** every dry, gentle (≤ 10%) cell inside the old wall
>    (or, with no wall, inside the ring line or the town outline) that is not `O`, a landmark lot (+5 m)
>    or a kept non-`orchard` lower lot is taken first, whatever `A_t` (intra-mural `orchard=1` lots are
>    demolished with reason `planned-infill` and their land joins `E`). Only then grow outward from the
>    ring line (or `O`'s edge, or the old wall line when there is no ring): candidate cells

**§6.2 step 3 — the enclosed-hole sentence**
Replace:
> `E` has no enclosed hole ≥ 2 ha that is dry, gentle (≤ 10%), not `O`, not a
>    kept lower block or landmark; such a hole is added to `E`.

With:
> `E` has no enclosed hole of any size that is dry, gentle (≤ 10%), not `O`, not a
>    kept lower block or landmark; such a hole is added to `E` [Amendment 8: was ≥ 2 ha].

#### [C3] Compact E, touching O

**§6.2 step 3 — insertion after "drop components under 2 ha."** (insertion)
> [Amendment 8] **Compact.** `E` touches `O`: land between `O` and `E` (or the ring corridor) closer
> than `OUTLINE_CLOSE_M` to both is added to `E`. `E` has no thin rims: an opening of `E` by a disk of
> radius `BLOCK_SHORT_M` min / 2 (50 m) keeps ≥ `E_OPEN_KEEP` (0.9 [VERIFY]) of `E`'s area, except
> along water and the frame; cells are re-scored toward depth (distance from `O`'s edge counts less
> than staying within one sector) until it does, at most 3 re-grows. A rim that can hold only one
> street with lots on one side is not an extension.

#### [C4] INV-P8 — no holes in the settlement

**§7.4 — new row after INV-P7** (insertion)
> | INV-P8 | No holes in the settlement [Amendment 8]: M2 INV-T1's measure (C4: empty disk radius ≤ `HOLE_MAX_R_M`, same "empty" definition, `park=1` lots count as covered) over the **settlement outline**: the closing by `OUTLINE_CLOSE_M` of the union of all non-demolished formal lots of every layer (informal, suburb-ribbon and farm lots excluded). Registered by the planned layer; checked after it. |

**§6.5 Fill invariants** Replace "**Fill invariants:** INV-L3 (C5) and INV-P6." with
"**Fill invariants:** INV-L3 (C5), INV-P6 and INV-P8 [Amendment 8]."

#### [C5] No deleting built land

**§6.5 — block that cannot hold a lot**
Replace:
> A planned block gets lots on every street side; a block that cannot hold one lot is merged
>   with its neighbour across the shortest street, or dropped with that street (served rule).
>   [Amendment 3]

With:
> A planned block gets lots on every street side; a block that cannot hold one lot is merged
>   with its neighbour across the shortest street, or, only when it lies on `E`'s outer edge, dropped
>   with that street (served rule) [Amendments 3, 8]. Inside the settlement outline a planned block
>   whose lots derive no building after the INV-P6 refit becomes one `open` lot tagged `park=1`
>   (a square or public garden) — it is never dropped [Amendment 8; replaces the Step 25b3 drop rule].

**§6.5 — Served streets**
Replace:
> or `lane` that no non-open lot with a building and no landmark lot fronts is removed, dead ends
>   first, unless INV-07 needs it (then it stays and is logged). Ring, avenue, percée, gate-link and
>   planned-link edges are exempt; kept lower edges in `E` follow §6.2 step 4. [Amendment 1]

With:
> or `lane` that no non-open lot with a building and no landmark lot fronts is removed, dead ends
>   first, unless INV-07 needs it to keep a served edge, landmark, gate or avenue connected (then it
>   stays and is logged); an unserved part that would only cut off unserved edges is removed whole.
>   Ring, avenue and percée edges are exempt; gate-link and planned-link edges are exempt only while
>   both of their ends reach a served edge or a landmark [Amendments 1, 8]; kept lower edges in `E`
>   follow §6.2 step 4.

**§7.4 INV-P5** — append to the row: "Gate-link and planned-link edges are exempt only while both ends
reach a served edge or a landmark. [Amendment 8]"

**§14 — new item 7** (insertion)
> 7. [Amendment 8] Never make an invariant pass by deleting built land inside the settlement outline
>    (blocks, lots, or the streets that serve them): fix the cause, re-lot, merge into a neighbour, or
>    make it a garden or park lot. Removal is allowed only at `E`'s outer edge (pruning to the target),
>    for unplottable slivers (C4 FR-32), for unserved street parts (§6.5 Served streets) and for graph
>    pieces before lots exist (§6.4 Graph). If none of these fits, stop and report.

#### [C6] Orientation report-only

**§6.4 Patchwork — the invariant sentence**
Replace:
> **Invariant** (sweep test, `E` ≥ 50 ha): planned street length binned by orientation folded mod 90°

With:
> **Reported, not asserted** [Amendment 8; Alexey judges it in the gallery] (sweep test, `E` ≥ 50 ha): planned street length binned by orientation folded mod 90°

and replace "A single grid
  fails; a patchwork passes. [Amendment 5]" with "The sweep prints the peaks per seed. [Amendments 5, 8]".

**§13 Concrete** — in "block shape, patchwork orientation, built cover and INV-P6/P7 hold" replace
"patchwork orientation" with "INV-P8 (no holes)"; add: "Patchwork orientation is reported per seed
(Amendment 8)."

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.3 walled-town ring | UPDATE | bursting condition |
| §6.3 unwalled Gürtel | UPDATE | outline, bursting |
| §6.3 gate junctions | UNAFFECTED when bursting; not-bursting case handled in the new bullet (gate streets continue into `E`) | |
| §6.3 avenues "demolished from the ring outward" | UPDATE (in the new bullet) | with no ring, from the old gate points |
| §6.3 connection (INV-07 via gate junctions/avenues) | UNAFFECTED | gate streets continue into `E` |
| §6.2 step 2 ring line for `A_t` | UNAFFECTED | `A_t` is area-based; the ring line only seeds growth |
| §6.2 step 3 "grow outward from the ring line" | UPDATE (C2) | |
| §6.4 field: ring tangent grid | UNAFFECTED | absent ring → no ring basis field; other fields remain |
| §6.4 streamline seeds "ring and avenue nodes" | UNAFFECTED | seeds from avenues and the Poisson set if no ring |
| §6.4 block shape: "not on the ring, avenues…" | UNAFFECTED | definition holds without a ring |
| INV-P2, INV-P3 | UNAFFECTED | conditional on a ring / `ring` demolition |
| §7.3 presets (ring-city etc.) | UNAFFECTED in params; output changes — a ring-city whose old town isn't bursting has no ring. Preset kind assertion "ring" (§13) | UPDATE: §13 kind assertions: "a ring when bursting, else none (logged)" |
| §6.10 baroque (walls kept, fan) | UNAFFECTED | baroque keeps its wall per §6.10 |
| §7.1 `planCity` | UNAFFECTED | no new param; `RING_BURST_SHARE` is a tuning constant |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.2 step 3 growth order | UPDATE | |
| §6.2 step 4 demolition (lots overlapping `E`) | UNAFFECTED | orchards are taken explicitly with reason `planned-infill`; other lots as before |
| §6.2 step 4 Infill (≥ 2 ha interiors) | UNAFFECTED | still applies to kept blocks' interiors |
| INV-P1 landmarks never demolished | UNAFFECTED | landmark lots excluded |
| §8.2 planned target / density | UNAFFECTED | intra-mural `E` counts toward `A_t` like any `E` |
| Upstream M2 orchard tag | UPDATE (§7 Upstream) | needed to tell orchards from back-yard gardens |

#### [C3] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.2 step 3 compactness, sector-depth ratio (deepest ≥ 2× shallowest) | UNAFFECTED (check) | sector pull along avenues stays; compactness forbids rims, not lobes. Contradiction check below |
| §6.4 patchwork parcels (6–25 ha) | UNAFFECTED | a compact `E` parcels more easily |
| §6.5 pruning (drop blocks from `E`'s outer edge) | UNAFFECTED | edge only |
| Block shape thin share ≤ 10% | UNAFFECTED (helps) | rims produced most thin pieces |

#### [C4] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.4 new INV-P8 | UPDATE | |
| §6.5 fill invariants | UPDATE | |
| §13 sweeps (0 violations) | UNAFFECTED | INV-P8 registered → counted as a violation |
| M2 INV-T1 (town layer) | UNAFFECTED | M2 checks its own outline; INV-P8 is the whole settlement |
| §6.9 villas (low cover 10–25%) | UNAFFECTED | villa lots are lots; their gardens are inside lots |
| §6.8 percées margins | UNAFFECTED | margins are re-lotted |

#### [C5] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5 merge-or-drop | UPDATE | drop only at the outer edge; unbuilt → park |
| DECISIONS Step 25b3 drop rule (netStats.unbuiltBlocksDropped) | UPDATE | superseded; card 27d replaces the code |
| DECISIONS Step 25d detached removal (graph, before lots) | UNAFFECTED | graph pieces before lots are not built land (§14 item 7 allows it) |
| §6.5 Served streets / INV-P5 | UPDATE | stubs and links |
| §6.4 Graph final links (≤ 400 m) | UNAFFECTED | link exemption now conditional (served rule) |
| §14 | UPDATE | item 7 |
| §6.9 parks (`park=1`) | UNAFFECTED | park lots already exist; unbuilt blocks reuse the kind |

#### [C6] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.4 patchwork invariant | UPDATE | report-only |
| m3a-sweep.ts orientation assert | UPDATE → card 27e | |
| §13 Concrete | UPDATE | |
| Steps 25, 25b–25f mentions (out of scope lines) | UNAFFECTED | history |

## 4. Contradiction Check

Paired: [C3] no thin rims (`E_OPEN_KEEP`) ↔ §6.2 sector-depth ratio (deepest sector ≥ 2× shallowest, growth pulled along avenues)
  Side A: `E` must survive a 50 m-radius opening (no strips < ~100 m wide). Side B: `E` should be lobed, deeper along avenues.
  Verdict: both can hold — lobes along avenues are ≥ 100 m wide; only one-street rims fail A. The ratio
  is measured on sectors, not width. No conflict; card 27c reports both numbers.

Paired: [C1] not-bursting → no ring ↔ §13 per-preset kind assertions ("ring" for ring-city)
  Verdict: CONFLICT — ring-city with a non-bursting old town would fail "has a ring".
  Resolution: §13 kind assertion becomes "a ring when the old town is bursting, else none and the wall
  demolished with reason `planned-extension` (both counted over the sweep; each must occur ≥ 1 time
  across all ring-style presets, or the sweep reports which never occurred)". With M2 Amendment 19's
  tight walls, most walled towns will be bursting.

Paired: [C2] orchards demolished into `E` ↔ M2 INV-T1 inside the wall (orchards fill the wall)
  Verdict: no conflict — after demolition the land is `E` and gets planned lots; INV-P8 covers it.
  Between demolition and lot emission there is no check point (invariants run after the layer).

Paired: [C5] unbuilt block → park ↔ INV-P6 ("at least one lot is a non-open lot with a building", blocks
  with no `park=1` lot)
  Verdict: no conflict — a `park=1` block is exempt from INV-P6 by its own wording.

## 5. Invariant Ledger

| Value | Invariant it must satisfy | Supplied number | Verify? |
|---|---|---|---|
| RING_BURST_SHARE | a ring belongs to a town pressing against its wall: built lots fill nearly all intra-mural land, leaving only streets, squares and courtyards | 0.85 (Alexey "≥ ~85%") | [VERIFY] 27a measures the share on every walled preset after M2 26g |
| E_OPEN_KEEP | `E` holds full blocks (short side ≥ 100 m) almost everywhere; a rim that only fits one-sided street frontage fails | 0.9 at r = 50 m | [VERIFY] 27c |
| E–O gap closing distance | land between old and new town narrower than one block depth is part of the town | `OUTLINE_CLOSE_M` (60 m, M2) | consumed |
| HOLE_MAX_R_M for INV-P8 | same as M2 INV-T1 | 25 m (consumed) | [VERIFY] with M2 26b |

## 6. Re-issue List

All M3a cards through 25f are implemented. Every card below is NEW (delta on implemented code) and
runs **after M2 Step 26g** (the town layer it builds on changes first).

| Card | Kind | Covers |
|---|---|---|
| Step 27a — Measure: burst share, settlement holes, E rims | NEW | [C1], [C3], [C4] measure |
| Step 27b — Ring only if bursting; inside first | NEW | [C1], [C2] |
| Step 27c — Compact E touching O | NEW | [C3] |
| Step 27d — No deleting built land; served stubs and links | NEW | [C5] |
| Step 27e — Register INV-P8; orientation report-only; sweeps | NEW | [C4], [C6] |

**Step 27a — Measure: burst share, settlement holes, E rims.**  model: sonnet · parallel-ok: no · depends: M2 Step 26g · Amendment 8
Goal: a table per M3a preset × s0–s5: burst share, `E` opening keep share, largest empty disk in the settlement outline (where), unbuilt-block drops.
Read: §6.2, §6.3, §7.4 (INV-P8), Section 0 C4 (Town outline, INV-T1)
Files: packages/layers/src/planned/outline.ts (new: settlement outline, reuses the M2 outline/hole code), packages/layers/src/invariants/ (INV-P8 check, not registered), scripts/planned-holes.ts
Do: implement the measures; table includes ring-city s17, planned-city s13, grid-port s6, open-town-1900 s3/s16; confirm RING_BURST_SHARE 0.85 and E_OPEN_KEEP 0.9 separate the cases Alexey named; report, don't tune silently.
Done-check: typecheck rc 0; detlint rc 0; table in the progress entry.
Out of scope: generation changes.

**Step 27b — Ring only if bursting; inside first.**  model: opus · parallel-ok: no · depends: Step 27a · Amendment 8
Goal: §6.3 and §6.2 step 3 as amended: no ring around a half-empty town; intra-mural land is planned before anything outside.
Read: §6.2, §6.3, §7.4 (INV-P2, INV-P3, INV-07), Section 0 C4
Files: packages/layers/src/planned/{area,ring,strategy,avenues}.ts, src/planned/tuning.ts, tests (§13 kind assertion per the contradiction check)
Do:
- burst share; not bursting → wall/gates demolished (reason `planned-extension`) only where `E` reaches them, gate streets continue into `E`, avenues from the old gate points
- unwalled Gürtel on the outline when bursting
- growth takes intra-mural cells and `orchard=1` lots (`planned-infill`) first
Done-check: typecheck rc 0; detlint rc 0; 27a table re-run: ring-city s17 inside-wall holes gone; 0 violations on the six presets × s0–s2; both ring and no-ring cases occur across ring-style presets (report counts).
Out of scope: `E` compactness (27c); deletion rules (27d).

**Step 27c — Compact E touching O.**  model: opus · parallel-ok: no · depends: Step 27b · Amendment 8
Goal: `E` has no gap to `O`, no thin rims, and no enclosed hole of any size.
Read: §6.2 step 3, §6.4 (block shape), C4 (OUTLINE_CLOSE_M)
Files: packages/layers/src/planned/{area,strategy}.ts, src/planned/tuning.ts
Do: gap closing to `O`; opening test with re-scoring toward depth (≤ 3 re-grows); all enclosed holes join `E`; report sector-depth ratio and opening keep share per seed.
Done-check: typecheck rc 0; detlint rc 0; open-town-1900 s3 s8 s16 s19 and planned-city s13: opening keep ≥ 0.9, largest settlement disk reported; six presets × s0–s2 0 violations; one rendered image of open-town-1900 s16.
Out of scope: ring (27b), deletion (27d).

**Step 27d — No deleting built land; served stubs and links.**  model: sonnet · parallel-ok: no · depends: Step 27c · Amendment 8
Goal: §6.5 and §14 item 7 as amended: no planned block is dropped inside the settlement outline; no planned stub or link leads into empty land.
Read: §6.5 (merge-or-drop, Served streets), §7.4 (INV-P5, INV-P6), §14
Files: packages/layers/src/planned/{strategy,lots,townscape,served}.ts, DECISIONS.md (mark the 25b3 entry superseded)
Do: unbuilt block after the refit → `open` `park=1` lot (find and fix the cause first where it's a lot-derivation bug; log counts); merge-or-drop only at `E`'s outer edge; served pruning per the amended text; links exempt only while both ends reach served parts.
Done-check: typecheck rc 0; detlint rc 0; grid-port s6, planned-city s13, ring-city s17 and the six presets × s0–s2: 0 violations, `unbuiltBlocksDropped` = 0, park-from-unbuilt count reported.
Out of scope: registering INV-P8 (27e).

**Step 27e — Register INV-P8; orientation report-only; sweeps.**  model: sonnet · parallel-ok: no · depends: Step 27d · Amendment 8
Goal: INV-P8 registered and holding; orientation reported, not asserted; §13 as amended.
Read: §6.4 (Patchwork), §7.4, §13
Files: packages/layers/src/planned/index registration, packages/layers/test/m3a-sweep.ts and planned tests
Do: register INV-P8; turn the orientation assert into a printed report; §13 kind assertion (ring when bursting, else wall demolished with `planned-extension`); hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; m3a-sweep shards at 3 seeds 0 failures.
Out of scope: generation changes.

## 7. Downstream Contracts

None downstream of M3a consumes a changed contract (M3b, M4 not drafted).

**Upstream request — M2-water-organic-village.md FR-33 and card 26c (Amendment 19, not yet implemented; applied with this amendment's approval as an Amendment 19 doc fix):**
In FR-33 replace "becomes
  `yard` lots tagged `garden=1` (orchards and kitchen gardens)" with "becomes
  `yard` lots tagged `garden=1, orchard=1` (orchards and kitchen gardens; `orchard=1` marks intra-mural
  land a later planned layer may build over)"; same in FR-32's inside-the-outline sentence; card 26c
  Do gains "tag those lots `orchard=1`". M3a Section 0 C4 restatement updated the same way.

## 8. Open Questions

None.
