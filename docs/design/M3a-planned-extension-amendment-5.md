---
skill: design-doc-amender
applies-to: "M3a-planned-extension.md"
date: "2026-12-03"
caller-mode: "human"
change-count: 7
cross-cutting-count: 6
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 2
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M3a amendment 5: CP-M3a3 calibration (cover bands, block shape, villa lots, E/O tolerance, orientation, diagonals)

Source: Steps 24d, 25 and 25a hand-backs and the orchestrator's 3-seed M3a sweeps at 606d2f5 and
580f23c. Alexey answered Q1–Q7 on 2026-12-03 ("1-7 - per your recommendation") and pre-approved the
fold and dispatch.

## 1. Change Set

[C1] Q1. symptom: baroque-residenz built cover 0.49–0.57 vs the pre-1850 band 25–45%.
     → wrong decision: one band for all pre-1850 blocks; baroque blocks are small (lots ~24 m deep),
       so the 12–16 m front range alone covers half the lot. Baroque Neustädte were densely built
       along their streets. → CROSS-CUTTING / changed constant: baroque band 40–60%.

[C2] Q2. symptom: thin share 8–27% (ring-city, grid-port, planned-city); open-town-1900 has 0–2
     measurable blocks per shard. → wrong decisions: (a) nothing keeps a streamline from running
     parallel to a ring, avenue or kept lower street a few dozen metres away, leaving a strip that
     cannot hold two lot depths; (b) the shape invariant is judged on pools too small to mean
     anything. → CROSS-CUTTING / changed invariant (generation rule + test population).

[C3] Q3. symptom: villa cover 0.27–0.30 vs 10–25%. → wrong decision: villa lots are cut as
     ordinary perimeter strips. → CROSS-CUTTING / changed data contract (villa lot shape): adjacent
     villa lots on one frontage merge in pairs.

[C4] Q4. symptom: planned-area "E outside O" 1.0–1.7 m² on ring-city / open-town-1900 (fixed 1 m²
     test tolerance). → wrong decision: a fixed area tolerance for an error that scales with the
     shared boundary (re-quantization to the 0.1 m grid, C9). → CROSS-CUTTING / changed invariant:
     the tolerance is stated in §6.2.

[C5] Q5. symptom: orientation invariant (≥ 4 bins ≥ 8%) fails ring-city s1 although its streets
     spread over many bins; an even spread gives 5.6% per bin and fails by construction.
     → wrong decision: the metric. → CROSS-CUTTING / changed invariant.

[C6] Q6. symptom: haussmann-city gets 0 diagonals, ring-city almost none. → wrong decision: radial
     style listed for diagonals; every chord in a radial field runs within 25° of a ring or spoke.
     → CROSS-CUTTING / changed data contract (styles that get diagonals: grid, mixed).

[C7] Q7. Amendment 4 confirmed (residual pieces excluded; shape judged per preset with seeds
     pooled). → PURELY-ADDITIVE text change: drop "provisional", state pooling.

## 2. Patches

#### [C1] Baroque cover band
**§6.5 Fill invariants** — Replace:
> blocks): year ≥ 1850: 45–70%; before 1850 incl. baroque: 25–45%; villa blocks: 10–25% [VERIFY:
With:
> blocks): year ≥ 1850: 45–70%; before 1850 (not baroque): 25–45%; baroque: 40–60% [Amendment 5];
>   villa blocks: 10–25% [VERIFY:

#### [C2] Corridor separation; minimum pool
**§6.4 Streamlines** — Replace:
> comes within `dtest` of another streamline of the same family.
With:
> comes within `dtest` of another streamline of the same family, or runs within `CORRIDOR_SEP_M`
>   of a ring, avenue, fan or kept lower street edge at < 30° to it (corridor separation: the two
>   half-widths + 40 m, so the strip between holds two lot depths, 2 × `PLANNED_LOT_D_MIN` + 8 m
>   [VERIFY]); a streamline that crosses such an edge is not affected. [Amendment 5]

**§6.4 Block shape invariant** — Replace:
> reports the residual count and area) [Amendment 4, provisional until CP-M3a3], the median short side ≥ 70 m (baroque 55 m), median aspect ≤ 2.5, and ≤ 10% of blocks
>   are thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m [VERIFY].
With:
> reports the residual count and area) [Amendment 4, confirmed at CP-M3a3], pooled over the sweep's
>   seeds per preset, the median short side ≥ 70 m (baroque 55 m), median aspect ≤ 2.5, and ≤ 10% of blocks
>   are thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m [VERIFY]. A pool of fewer than 10 measured blocks is
>   reported, not judged. [Amendment 5]

#### [C3] Villa lots in pairs
**§6.9 Villa quarter** — Replace:
> building derives) becomes `yard`. [Amendment 1, Step 18]
With:
> building derives) becomes `yard`. [Amendment 1, Step 18] After the quarter is chosen, adjacent villa
>   lots on the same frontage edge merge in pairs, in frontage order (ties by lot id); an odd last lot
>   stays single. The 5–10% share is counted before merging. [Amendment 5]

#### [C4] E/O tolerance
**§6.2 step 3** — after "a WARN naming both pieces and the area (Step 19h). [Amendment 3]" insert:
> Outside infill pieces, `E` overlaps `O` by at most the re-quantization error: 0.05 m (half the
>   0.1 m grid, C9) × the length of `O`'s boundary lying within 0.2 m of `E`'s boundary (sweep test).
>   [Amendment 5]

#### [C5] Orientation invariant
**§6.4 Patchwork** — Replace:
> **Invariant** (sweep test, `E` ≥ 50 ha): planned street length binned by orientation (10° bins,
>   mod 180°) has ≥ 4 bins each holding ≥ 8% of the length [VERIFY].
With:
> **Invariant** (sweep test, `E` ≥ 50 ha): planned street length binned by orientation folded mod 90°
>   (so one grid's two families count as one direction; 10° bins, circular) has ≥ 2 peaks (local
>   maxima) at least 15° apart, each peak bin holding ≥ 10% of the length [VERIFY]. A single grid
>   fails; a patchwork passes. [Amendment 5]

#### [C6] Diagonals
**§6.4 Diagonals and star squares** — Replace:
> (styles grid, mixed, radial; not baroque) [Amendment 3]
With:
> (styles grid and mixed; not radial, whose percées are its diagonals, nor baroque) [Amendment 3, 5]

#### [C7] covered by the [C2] block-shape patch.

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5 Fill invariants (cover bands) | UPDATE | [C1] |
| tuning.ts `PLANNED_COVER_BAND` (code, Step 24d) | DELTA → Step 25c | add a baroque band |
| m3a-sweep cover assertion (Step 24d) | DELTA → Step 25c | pick the baroque band by style |
| §6.4 Streamlines stop rule | UPDATE | [C2] |
| §6.4 Patchwork (per-parcel tracing) | UNAFFECTED | uses the same stop rule; seams are planned streets, not corridors |
| §6.4 Graph (lookahead joining, links) | UNAFFECTED | a cut-back end within 40 m of a streamline still joins; corridor separation only blocks parallel running |
| §6.5 lots / INV-L3 / INV-P6 | UNAFFECTED | fewer strips; the rules apply to every block |
| §6.2 `A_t` / `PLANNED_NET_SHARE` | UNAFFECTED [VERIFY in 25b] | slightly fewer streets per ha; lots/target must stay within ±10% (pruning handles it) |
| §6.4 Block shape invariant | UPDATE | [C2], [C7] |
| planned-metrics.ts / m3a-sweep shape assertion | DELTA → Step 25c | pool ≥ 10 rule |
| §6.9 Villa quarter | UPDATE | [C3] |
| §8.2 villas ≤ 15% of lots, 1 household each, outside equivalence | UNAFFECTED | merging lowers the villa count; still outside the equivalence |
| INV-P6 (villa yard ≤ 0.5) | UNAFFECTED | merged lots keep a centred villa; yard share unchanged in kind |
| C6 villa derivation (120–300 m², set back 5–10 m, centred) | UNAFFECTED | a wider lot still holds one centred villa |
| §6.2 step 3 (E vs O) | UPDATE | [C4] |
| planned-area.test "E outside O" | DELTA → Step 25c | scaled tolerance |
| §6.4 Patchwork invariant | UPDATE | [C5] |
| tuning `PATCHWORK_ORIENTATION` + m3a-sweep assertion | DELTA → Step 25c | new metric |
| §6.4 Diagonals | UPDATE | [C6] |
| diagonal style gate in planned code (Step 25) | DELTA → Step 25b | radial excluded |
| planned-network/m3a-sweep diagonal expectations | DELTA → Step 25b | radial presets expect 0 diagonals |
| §6.8 percées, §6.10 baroque | UNAFFECTED | unchanged |
| §13 "block shape, patchwork orientation, built cover … hold" | UNAFFECTED | cites the §6 invariants |
| Step 25 goal "non-baroque styles get diagonals" (done card) | UNAFFECTED | historical; 25b carries the new rule |

## 4. Contradiction Check

Paired: corridor separation [C2] ↔ §6.4 "Seeds are taken first from the ring and avenue nodes".
  Side A: streamlines seeded on the ring/avenue start on a corridor. Side B: a streamline within
  `CORRIDOR_SEP_M` of a corridor at < 30° stops. Verdict: CONFLICT for a major streamline seeded on
  the ring running along it. Resolution: the stop rule is about running parallel (< 30°); a
  streamline seeded on a corridor leaves it at ≥ 30° (it is the other family) and is not affected;
  the card tests the rule only after the first `CORRIDOR_SEP_M` of travel from its seed.

Paired: cover band [C1] ↔ villa band: baroque has no villa quarter (§6.9), so no block is in both.
Paired: §6.2 [C4] ↔ §6.2 step 3 "drops an E piece only if overlap ≤ 0.2 m²": different overlaps
  (E piece vs E piece); consistent.

## 5. Invariant Ledger

| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| baroque cover band | Mannheim/Erlangen Neustadt blocks densely built along the street; contains the measured 0.49–0.57 with margin | 40–60% | [VERIFY] gallery |
| `CORRIDOR_SEP_M` | strip between a corridor and a parallel streamline holds two lot depths + lane: ≥ 2 × 16 + 8 = 40 m beyond the carriageways | half-widths + 40 m | [VERIFY] by thin share |
| parallel angle | streamlines of the other family meet corridors at ~90°; 30° separates "along" from "across" | 30° | — |
| minimum pool | a 10% cap is meaningful only with ≥ 10 blocks | 10 | — |
| E/O tolerance | max displacement from re-quantization is half the 0.1 m grid along the shared boundary | 0.05 m × length | measured 1.0–1.7 m² over ~100–170 m fits |
| orientation peaks | patchwork parcels differ by ≥ the U[−10°,10°] jitter plus road angles; a single grid gives one folded peak | ≥ 2 peaks ≥ 15° apart, each ≥ 10% | [VERIFY] at 20 seeds |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 25b — Corridor separation; diagonals for grid and mixed only | NEW | — | [C2] generation, [C6] |
| Step 25c — Calibration: baroque band, villa pairs, shape pool, E/O tolerance, orientation metric | NEW | — | [C1], [C2] test, [C3], [C4], [C5], [C7] |

(Card text: §10 of the doc, as folded.)

## 7. Downstream Contracts

None — no downstream doc restates §6.2–§6.9 rules.

## 8. Open Questions

None.
