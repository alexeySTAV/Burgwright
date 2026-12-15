---
doc: M2-water-organic-village
amendment: 37
date: 2026-12-16
kind: wave-expansion (pre-agreed fail branch of CP-A-M2-3) + new contract
status: approved (Alexey 2026-12-16: "Reads well. Fold it, dispatch the agents"), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/oracle, O2), plot and building layer (product wave on B1)]
trigger: CP-A-M2-3 scored 2026-12-16 (docs/design/M2-progress.md, 3771d8c): FAIL, 5 of 5 generated named.
evidence:
  - spikes/M2/oracle/out/S1/key.json, out/S1/FINDINGS.md
  - docs/research/burgage-cycle-density.md (R1)
  - docs/design/M2-progress.md, "CP-A-M2-3 picks" and Alexey's fragment-source decision
---
# M2 Amendment 37: O2 fragment synthesis on a diverse source catalogue; B1 becomes a product module

Phase 1b: the organic core layout has many earlier amendments, but this amendment adds no new
patch to it. It runs the fail branch that amendment 36 fixed in advance (SPIKE.md, CP-A-M2-3:
"All named → O2"), and the strategy decision behind that branch was amendment 34 (oracle, then
fragments, then the agreed exit). The plot and building layer passed its CP-A (CP-A-M2-2), so its
product cards are a wave expansion.

## CP-A-M2-3 result

| Panel | Source | Alexey | |
|---|---|---|---|
| A, B, C | Salisbury-1, Alnwick-1, York-1 (real, reused from the B1 sheet) | real | recognised by layout |
| D, E, F | product river-town, town, walled-town s0 | generated | ✓ |
| G | W2c town-s0 streets | generated | ✓ |
| H | F3c town-s0 streets | generated (best of five) | ✓ |

FAIL on both criteria. Alexey says he tells the generated panels from our generator's patterns,
not from recognising the real panels. Findings:
- (a) Product built cover is 0.08–0.12 against 0.25–0.45 real. The streets are few and long and
  the block interiors are empty. B1's footprint quantiles are in band on all five panels, so the
  street network is the cue, not the houses.
- (b) Real Alnwick (B) reads as uncanny: square buildings set back from the street. The OSM
  building data of a source town can be poor, and that leaks into both real panels and fragments.
- (c) In H the land around the central market stayed empty. The adapter dropped the plaza edges
  and made the market district reserved, so nothing fronts the market. The most valuable frontage
  must fill first.
- (d) `spikes/M2/oracle/s1_adapter.ts` is a working sketch of the interface between streets and
  plots: classes, market, reserved land, landmarks.

## Decisions
- D1. **O2 runs** (fragment synthesis, B1 as its plot layer), written in full below. If it fails,
  the amendment 34 exit applies: an authored or Claude-proposed street skeleton with generated
  plots.
- D2. **Diverse fragment sources (Alexey, 2026-12-16): "diversity is the key".** Fetch 14 more
  towns into `scratch/osm-ref/`: English Ledbury, Thame, Bridgnorth, Hexham, Totnes, Lavenham,
  Beverley, Richmond (N. Yorks), and continental Rothenburg, Dinkelsbühl, Nördlingen, Telč, Český
  Krumlov, Monpazier. With the six on disk (Alnwick, Ludlow, Salisbury, York, Shrewsbury, Stamford)
  that makes 20. The catalogue card scores each town's building data, and a town that scores
  badly is used for nothing.
- D3. **Held-out lineup pool.** Real lineup panels come only from towns Alexey has never seen on a
  sheet. Those towns are never fragment sources. Every window shown on O1, B1, B2 and S1 is
  retired from lineups. Alnwick, Ludlow, Salisbury and York stay available as fragment sources if
  their data passes.
- D4. **Licence: deferred (Alexey).** Amendment 34 D2 stands: OSM geometry is spike-only, kept in
  `scratch/`, never committed. If O2 passes, the wave expansion after CP-A-M2-4 raises the product
  question to Alexey. The burgage module (D6) carries a few statistics measured from OSM, such as
  footprint quantiles and frontage shares. These are listed in PROVENANCE.md and raised in that
  same question. They block nothing now.
- D5. **Era density by eye (Alexey, R1 option 1).** Start from the Koster/Conzen per-plot cover
  scale, take the recessive end from the B1/OSM calibration, and judge the rest by eye at
  CP-G-M2-era. If eyeballing fails twice, hunt Conzen 1960 (pp. 108–118) or the 2022 Portuguese
  edition before a third try.
- D6. **The plot layer becomes a product module now, behind a fixed seam.** Every route (current
  streets, O2, the authored exit) ends in the same plot layer. So B1 is built as
  `packages/layers/src/shared/burgage/` against a `StreetInput` contract (§6.5.9), standalone, with
  no preset wiring and no pins moved. That runs in parallel with O2. Wiring it into presets (which
  replaces the §6.5.1 plot steps and touches M3a's consumed plot contract) is a Wave outline,
  expanded after CP-A-M2-4 when the street source is known.
- D7. **Market frontage fills first** (finding c). The market place's boundary is a frontage edge of
  class `market`, the top demand rank: always fronted, continuous, no setback, never empty. This
  applies in the product module and in O2's spike adapter.

## Patches

P1. **§4b**, row "Organic core layout": Status `JUDGED: parked` → `JUDGED: spike O2 (CP-A-M2-3
failed 2026-12-16, amendment 37)`. Proof → `spikes/M2/oracle/SPIKE.md (S1 failed: our streets read
as generated under B1; O2 on the C1 catalogue, amendment 37)`. Checkpoint → `CP-A-M2-4 (O2
lineup); exit (amendment 34) if it fails`. Reference → `fragment sources and held-out lineup pool
from catalogue C1 (spikes/M2/oracle/out/C1/catalogue.json)`.

P2. **§4b**, row "Plot and building layer": Checkpoint `product wave written after CP-A-M2-3 and
R1` → `CP-G-M2-era (era density by eye, at the CP-A-M2-4 review); module cards 34a–34c built
standalone; preset wiring after CP-A-M2-4`. Reference → same as P1.

P3. **§4b paragraph** "Until CP-A-M2-3 and R1, no build card for the organic core layout or the plot
and building layer is dispatched (amendment 36 D5)." → "Cards 34a–34c build the burgage module
standalone (§6.5.9): no preset uses it and no pin moves. Until CP-A-M2-4, no card wires it into a
preset or changes the organic core layout (amendment 37 D6)."

P4. **§6.5.9 (new, after §6.5.8): the section below.**

P5. **§13 built-cover bullet**: replace the amendment 36 note with `[Amendment 37] Cover is
era-dependent (§6.5.9 Era phases). The 35–50% / 20–35% ranges apply to the old plot pass only. The
burgage module has no hard cover assert until CP-G-M2-era fixes the phase constants by eye.`

P6. **§10**: append the section "Wave: burgage module (amendment 37)" below, after Step 31f.

P7. **Doc header**: append `[37](M2-water-organic-village-amendment-37.md) (2026-12-16, CP-A-M2-3
failed: O2 on a 20-town catalogue with a held-out lineup pool, licence deferred; burgage module
on a StreetInput seam, era phases by eye, market frontage first; cards C1, O2a–O2c, 34a–34c, G-era;
CP-A-M2-4 + CP-G-M2-era; approved, folded in)`.

P8. **spikes/M2/oracle/SPIKE.md**: status line → `Amendment 37 (2026-12-16): CP-A-M2-3 failed (5 of
5). Cards C1 → O2a → O2b → O2c, then G-era (after 34c); CP-A-M2-4 + CP-G-M2-era.` After the
CP-A-M2-3 block, add the result line and the section "O2 (amendment 37)" below. Delete the O2 line
from the Wave outline, which leaves only the exit. In the lineup protocol add: `Real panels come
only from the held-out pool in out/C1/catalogue.json, and a window is shown on at most one sheet
(amendment 37 D3).`

P9. **docs/design/README.md**, M2 row: append `; 37 (2026-12-16): CP-A-M2-3 failed → O2 on a 20-town
catalogue; burgage module on a StreetInput seam`.

### §6.5.9 Burgage plot layer [Amendment 37] (P4)

~~~~
#### 6.5.9 Burgage plot layer (`shared/burgage/`) [Amendment 37]

Standalone until the wiring wave (after CP-A-M2-4). It takes a street graph and returns plots and
buildings. It knows nothing about how the streets were made: current generator, O2 fragments and
the authored exit all produce StreetInput. Idea source: spikes/M2/oracle/b1.ts (ours) after Conzen's
burgage cycle (docs/research/burgage-cycle-density.md); PROVENANCE.md lists the OSM-measured
constants (amendment 37 D4).

```ts
type Ring = [number, number][];                 // settlement-local metres, CCW outer
interface StreetInput {
  edges: { id: string;                         // stable id (streams key on it)
           cls: "market" | "main" | "street" | "lane" | "path";
           path: Ring }[];                     // polyline; edges share end vertices exactly
  market: [number, number];                    // demand origin: the main market landmark
  reserved: { kind: "water" | "market" | "yard" | "green" | "castle" | "wall";
              poly?: { outer: Ring; holes: Ring[] }; line?: Ring; width?: number }[];
  landmarks: { kind: string; footprint: Ring }[];   // drawn as given; nothing builds on them
  era: { from: number; to?: number };          // ctx.layer.era; `to` absent → 1800 (FR-39)
}
interface BurgageResult {
  plots: { id: string; edgeId: string; rank: 0 | 1 | 2 | 3 | 4; phase: Phase;
           area: { outer: Ring; holes: Ring[] }; wide: boolean }[];
  buildings: { id: string; plotId: string; role: "front" | "rear" | "backland";
               footprint: Ring }[];
  counts: { edgesFronted: number; edgesUnfronted: number; marketFrontM: number;
            amalgamated: number; rejectedOnReserved: number };
}
type Phase = "institutive" | "repletive" | "climax" | "recessive";
function burgage(input: StreetInput, streams: <M1 sub-stream factory, Section 0>): BurgageResult
```

Rules:
- **Mapping from product classes** (S1): highway → main, street → street, lane → lane. The market
  place boundary (product edges with role `plaza`) → `market`. Footways and paths → path, never
  fronted.
- **Demand rank.** Rank 0 = `market` edges. Ranks 1–4 = graph distance from `market` over shared
  vertices, cut at settlement-relative breaks. Invariant: on an exemplar-sized town (Alnwick,
  Ludlow) the breaks reproduce B1's metre breaks (351/542/721 m) within ±15%. The breaks scale with
  the settlement, so a 20 km city still has all four ranks. Rank 0 is always fronted, continuous
  and has no setback (D7). `counts.marketFrontM` = fronted market length > 0 whenever a market
  edge exists.
- **Frontage, plots and buildings** follow B1 (SPIKE.md B1, constants in b1.ts): runs fronted by
  rank and class, burgage strips from the kerb to the block's spine or back lane, amalgamation at
  the exemplar rate, one footprint per plot (main range plus optional rear range, union polygon),
  footprint areas from the exemplar quantiles. Invariant: B1's one 0.5 m occupancy raster over the
  whole window does not scale to 20 km, so any raster is local (per block or per tile). Generate
  time stays within the §13 budgets.
- **Era phases.** phase(era.to, rank): institutive before Y1, repletive Y1–Y2, climax Y2–Y3,
  recessive from Y3. High-demand plots reach each phase earlier by ΔR per rank step. Starting
  values (tuned by eye at CP-G-M2-era): Y1 = 1550, Y2 = 1780, Y3 = 1880, ΔR = 50 years. Per-plot
  built cover follows the phase (Koster 2001 after Conzen): institutive 0.10–0.30 (frontage range
  only), repletive 0.30–0.65 (rear ranges and backland infill), climax 0.65–1.0 (courts and yards
  filled). Recessive falls back to the B1/OSM calibration (backland cleared first, frontage last,
  amalgamation up). Invariants: mean plot cover is non-decreasing in era.to up to Y3; recessive is
  not below the B1/OSM band; a 13th-century request never gets backland infill on ranks 3–4.
  These numbers are guidance for the eye, not asserts, until CP-G-M2-era.
- **Determinism**: streams `[seed, layer, "burgage", edgeId]` and `[seed, layer, "burgage",
  plotId]`. Same input → byte-identical result. Nothing is iterated in insertion order of an
  unordered source.
- **Hard validity**: no building on reserved land or landmarks, no overlapping footprints, no
  footprint crossing a street.
~~~~

### Section for §10 (P6)

```
### Wave: burgage module (amendment 37)

Runs in parallel with the O2 spike cards (SPIKE.md, disjoint files). No preset wiring, no pins.

**Step 34a — StreetInput, demand rank and frontage runs.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: — · Amendment 37
Goal: `burgage()` exists with the §6.5.9 contract and returns fronted runs ranked from the market, market frontage first.
Read: §6.5.9; SPIKE.md B1 section; spikes/M2/oracle/b1.ts (frontage and rank parts); spikes/M2/oracle/s1_adapter.ts
Files: packages/layers/src/shared/burgage/{input.ts,frontage.ts}, packages/layers/src/tuning.ts, packages/layers/test/burgage.test.ts
Do:
- Types and `burgage()` per §6.5.9 (plots and buildings empty until 34b). Rank 0 for `market` edges, ranks 1–4 by settlement-relative graph distance.
- Test fixture: a test-side adapter from `gen(preset, seed)` (test/sweep.ts) to StreetInput, per §6.5.9 mapping (plaza → market). Fronted runs per rank and class, from B1's constants.
- burgage.test: town, walled-town, river-town s0–s2: all four ranks present; marketFrontM > 0; rank breaks within ±15% of B1's on a fixture of exemplar size (report the size used); same input → identical JSON.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; `npm test` for packages/layers has no new reds (no pins move).
Out of scope: plots and buildings (34b); era (34c); preset wiring.

**Step 34b — Plots and buildings.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: Step 34a · Amendment 37
Goal: B1's plots and buildings in product code, at B1's (recessive/OSM) calibration, at settlement scale.
Read: §6.5.9; SPIKE.md B1; spikes/M2/oracle/b1.ts (plots, buildings); out/B0/targets.json (the keys b1.ts reads)
Files: packages/layers/src/shared/burgage/{plots.ts,buildings.ts}, packages/layers/src/tuning.ts, packages/layers/test/burgage.test.ts
Do:
- Strips, amalgamation, main plus rear range, backland, footprint quantiles, per B1. Occupancy is local (per block or tile), never one raster over the settlement.
- burgage.test: hard validity (§6.5.9) 0 violations on the 34a fixtures; footprint p10/p50/p90 within B1's S1 band (key.json values); buildings exist on every rank 0–3 (assert counts > 0).
- Report generate time for burgage() on city s0 and town s0 (fixture), and built cover per preset.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; burgage() on city s0 ≤ 5 s.
Out of scope: era phases (34c).

**Step 34c — Era phases.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: Step 34b · Amendment 37
Goal: built cover follows the burgage cycle by era.to and rank (§6.5.9 Era phases), at the starting constants.
Read: §6.5.9 (Era phases); docs/research/burgage-cycle-density.md (Table per phase)
Files: packages/layers/src/shared/burgage/{density.ts,buildings.ts}, packages/layers/src/tuning.ts (`BURGAGE_Y1/Y2/Y3/DR`), packages/layers/test/burgage.test.ts
Do:
- phase(era.to, rank) and per-phase backland, rear-range and infill rates. Recessive = 34b's calibration.
- burgage.test: the §6.5.9 era invariants on town s0 at era.to 1250, 1600, 1850, 1930 (cover non-decreasing to Y3; no rank 3–4 backland at 1250; recessive ≥ the 34b band); each phase is exercised (assert a plot of each phase exists).
- Report mean plot cover per phase and rank on town s0.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green.
Out of scope: tuning by eye (CP-G-M2-era); preset wiring.

Then G-era (SPIKE.md) renders the era sheet, and CP-A-M2-4 + CP-G-M2-era are reviewed together.

**Wave outline (not dispatched): wire the burgage module.** After CP-A-M2-4, the street source
(O2, or the authored exit) is known. Then the burgage module replaces §6.5.1's plot steps in the
organic presets, its result replaces lots, households and buildings, M3a's Section 0 plot
contract is updated, the old plot cards (parked 31a5–33h) are retired, and golden outputs are
re-pinned once.
```

### Section for SPIKE.md (P8)

```
Result 2026-12-16 (amendment 37): S1 FAIL, 5 of 5 generated named (product ×3, W2c, F3c; F3c the
best). Next: O2. The real windows of O1, B1, B2 and S1 are retired from lineups.

## O2 (amendment 37)

Card order: C1 → O2a → O2b → O2c. G-era after product Step 34c. Then CP-A-M2-4 and CP-G-M2-era,
in one review.
Fragments are street graphs only (OSM class kept). B1 builds every plot and building on them.
OSM geometry stays in scratch/. Committed files are code, FINDINGS, and rendered PNGs carrying
"© OpenStreetMap contributors".

### C1 — source catalogue: fetch, score, split

agent: spike-runner · model: sonnet · parallel-ok: yes (with product cards 34a–34c)
Goal: a catalogue of 20 towns scored for OSM building quality, split into a held-out lineup pool
and fragment sources.
Read: this file (lineup protocol, B0, this section); scratch/osm-ref/QUERIES.txt; the entry points of
osm_to_graph.py and measure.py you call.
Do:
- Fetch into scratch/osm-ref/ (Overpass, the QUERIES.txt pattern, append each query): Ledbury, Thame,
  Bridgnorth, Hexham, Totnes, Lavenham, Beverley, Richmond (N. Yorks), Rothenburg ob der Tauber,
  Dinkelsbühl, Nördlingen, Telč, Český Krumlov, Monpazier. Historic core plus a 300 m margin.
- Score all 20 (the 6 on disk too) on the historic core: q1 share of buildings with a non-rectangular
  outline (> 4 vertices or a non-right angle); q2 coverage (built share of the core's urban blocks);
  q3 share of top-class street length with a building within 5 m. A town is usable iff no score is
  worse than the worst of Ludlow, Salisbury and York on that measure. Report Alnwick's scores.
- Split usable towns with a fixed seed into a lineup pool (≥ 4 towns, ≥ 1 continental, never shown
  on any sheet: check O1/B0/B1/B2/S1 window lists; ≥ 9 real windows, 3 per future sheet) and
  fragment sources (all the rest, ≥ 6 towns, ≥ 2 continental). Write out/C1/catalogue.json (town,
  country, scores, usable, role, windows).
- Too few usable towns for the minima → stop and report the scores.
Files: code ≤ 3 (catalogue.py plus the helpers you edit), QUERIES.txt, FINDINGS.md, REPORT.md section C1.
Done-check: catalogue.json meets the minima; two runs give identical md5; no window of a pool town
was on an earlier sheet.
Reports: per-town scores and role; fetch failures.
Hand back ≤ 15 lines. Do not render pool windows. Commit `M2: spike oracle C1`.

### O2a — fragment library

agent: spike-runner · model: sonnet · parallel-ok: yes (with product cards)
Goal: a labelled library of street fragments from the source towns.
Read: this file (this section); out/C1/catalogue.json; osm_to_graph.py entry points.
Do:
- Cut fragments of 100–150 m (street graph with OSM class, water and reserved land inside) from
  every source town, tiling the historic core and its first suburbs.
- Label each by role from measures, not by hand: market-side ribbon (touches the marketplace or the
  top-rank street within 150 m of it), back-lane block, riverside, edge (low density, outer), planted
  grid (≥ 70% of edges within 15° of two orthogonal directions).
- Library to scratch/oracle-in/fragments.json (≥ 60 fragments, every source town present, none
  above 20% of the library). A contact sheet out/O2a/library.png shows ≤ 48 fragments, labelled by
  role only.
Files: code ≤ 2 (fragments.py plus one helper), FINDINGS.md, REPORT.md section O2a.
Done-check: counts meet the rules; two runs give identical md5; every fragment's graph is planar
and its edges share vertices.
Reports: fragments per role and per town; roles that came out empty.
Hand back ≤ 15 lines. Commit `M2: spike oracle O2a` (no fragments.json).

### O2b — placement

agent: spike-runner · model: sonnet · parallel-ok: no
Goal: towns built from fragments along our routes, emitted as StreetInput.
Read: this file (this section, S1); s1_adapter.ts; out/O2a/FINDINGS.md; gen() in test/sweep.ts (its
signature only).
Do:
- For town s0, s1, s2, walled-town s0 and river-town s0: take the product's routes, market, water,
  walls, landmarks and reserved land (s1_adapter). Place fragments by role: market-side ribbons
  round the market, through-main fragments matched to route segments, back-lane blocks between,
  edges at the outline, riverside on banks. Rigid fit plus a smooth warp. Seams: snap dangling ends
  within 15 m, keep the rest as stubs (raw seams).
- Two variants per town: `mixed` (any source town) and `regional` (English-only or continental-only
  for the whole town). Each town draws from ≥ 3 source towns, and none supplies > 50% of its
  fragment area.
- Trim automatically where a fragment hits water, reserved land or another fragment. Report trimmed
  share per town.
- Emit StreetInput per §6.5.9 (doc) to scratch/oracle-in/O2-<town>-<variant>.json: market place
  boundary as class `market` (D7). Render an unblinded overview per town to out/O2b/ (streets only).
Files: code ≤ 3 (o2_place.ts plus ≤ 2 helpers), FINDINGS.md, REPORT.md section O2b.
Done-check: 10 StreetInputs; planar, vertices shared; two runs give identical md5; time per town ≤ 60 s.
Reports: trimmed share per town (kill at > 20%); seams snapped vs stubs; fragments per town by source.
Hand back ≤ 15 lines. Commit `M2: spike oracle O2b`.

### O2c — blind lineup

agent: spike-runner · model: sonnet · parallel-ok: no
Goal: the CP-A-M2-4 sheet.
Read: this file (lineup protocol, this section); out/O2b/FINDINGS.md; lineup.py and b1.ts entry points.
Do:
- Run B1 unchanged (constants as in S1) on 5 of O2b's StreetInputs: 3 mixed, 2 regional, each from
  a different town (choose with the sheet seed; key records which). Market edges are fronted at top
  rank: an input change, not a constant change.
- 3 real windows from the C1 pool (none ever shown), their OSM streets and buildings. Same renderer,
  reserved land and landmarks drawn as in B0. A new sheet seed; key to out/O2c/key.json.
Files: code ≤ 2 (lineup.py flag, b1.ts only for the market class), FINDINGS.md, REPORT.md section O2c.
Done-check: lineup.png, key.json, pairs.png exist; identical md5 on two runs; hard validity 0
violations; time per panel ≤ 30 s.
Reports: per panel measures (key.json only).
Hand back ≤ 15 lines. Do NOT say which panel is which. Commit `M2: spike oracle O2c`.

### G-era — era sheet for the burgage module (after product Step 34c)

agent: spike-runner · model: sonnet · parallel-ok: yes (with O2b/O2c)
Goal: the CP-G-M2-era sheet: one window at four eras, to judge density by eye.
Read: §6.5.9 (doc, Era phases); lineup.py entry points; packages/layers/src/shared/burgage/input.ts.
Do:
- Call the product burgage() (34c) on town s0's StreetInput (34a's adapter) and on one O2b
  StreetInput, at era.to 1250, 1600, 1850, 1930. Render 2 rows × 4 columns with the lineup renderer,
  era labelled, 600 m windows on the market. Add one real 1930-era-comparable window from a
  fragment-source town (not the pool) as reference.
Files: code ≤ 2 (era_sheet.ts, lineup.py flag), FINDINGS.md.
Done-check: out/G-era/era.png exists; identical md5 on two runs.
Hand back ≤ 10 lines. Commit `M2: spike oracle G-era`.

**CP-A-M2-4 (O2 lineup) and CP-G-M2-era (density by eye) — Alexey, one review.** First the O2c sheet
only: record picks, then open the key. Pass: at most 2 of 5 generated named, or a real one named as
generated, AND trimmed share ≤ 20% on every town, AND no "collage" look named. Report mixed against
regional. Then the era sheet: Alexey says per era too sparse, right or too dense.
- O2 pass → wave expansion: O2 as the street source (mixed or regional per the score); the licence
  question for fragments in the product goes to Alexey (D4); then the burgage wiring wave.
- O2 fail → the amendment 34 exit (authored or Claude-proposed skeleton) is written in full; the
  burgage wiring wave goes with it.
- Era sheet: the answers retune Y1–Y3, ΔR and the phase rates (one card). A second failed era sheet
  → the Conzen hunt (D5) before a third.
```

## Impact

| Consumer | Resolution |
|---|---|
| §4b organic core row | UPDATE: P1 |
| §4b plot and building row | UPDATE: P2 |
| §4b "Until CP-A-M2-3 and R1" paragraph | UPDATE: P3 |
| §4b exit note (amendment 34 D4) | UNAFFECTED: still the exit after O2 |
| §6.5.1 plot steps (amendments 20–28) | UNAFFECTED now: the module is standalone. Replaced in the wiring wave (outline) |
| §6.5.5 back courts p(era.to) | UNAFFECTED now. The wiring wave reconciles it with §6.5.9 Era phases (both read era.to) |
| §6.5.8 land-value field | UNAFFECTED: the burgage module ranks by graph distance, as B1 does. Whether land value replaces it is a wiring-wave question |
| §6.6 core derive (households, buildings) | UNAFFECTED now. The wiring wave decides whether burgage buildings bypass derive |
| §13 built-cover bullet (amendments 21, 23, 36) | UPDATE: P5 |
| FR-39 era default {1100, 1800} | UNAFFECTED: §6.5.9 reads it (`to` absent → 1800) |
| §13 performance budgets | UNAFFECTED: 34b asserts burgage() ≤ 5 s on city s0, inside the 25 s budget |
| §10 parked queue 31a5–33h | UNAFFECTED: still parked; retired in the wiring wave |
| SPIKE.md lineup protocol, O2 outline, new section | UPDATE: P8 |
| Amendment 34 D2 (OSM spike-only) | UNAFFECTED: restated in D4; fragments.json stays in scratch |
| B0 windows.json, held-out towns | UPDATE (P8): S1-era windows retired; C1's pool replaces them for lineups |
| docs/design/README.md | UPDATE: P9 |
| PROVENANCE.md | UPDATE in 34a/34b (module header and OSM-measured constants), per AGENTS.md |
| Downstream docs (M3a Section 0) | UNAFFECTED: no plot contract consumed by M3a changes until the wiring wave |

## Contradiction check
- §6.5.9 era phases against §6.5.5 back courts: both read era.to, but only the old pass uses
  §6.5.5 and only the standalone module uses §6.5.9. No model is built by both before the wiring
  wave, which must merge them.
- §6.5.9 rank (graph distance) against §6.5.8 relative ranks by land value: different modules, no
  shared output yet. Flagged for the wiring wave.
- D3 (pool never shown) against G-era's reference window: G-era takes its reference from a fragment
  source, never from the pool.
- O2c runs the spike's B1, while G-era runs the product module. That's intentional: CP-A-M2-4 judges
  streets with plots held fixed, and CP-G judges the product module's density.
- D6 (module now) against amendment 36 D5 ("no product cards before the street interface is known").
  S1 has now fixed the interface (§6.5.9), and every route emits it. D5's condition is met.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Lineup pass ≤ 2 of 5 | Unchanged (amendment 34) | Alexey against the key |
| Town usable (C1) | No quality score worse than the worst of Ludlow, Salisbury, York | C1 report |
| Pool ≥ 4 towns, ≥ 9 windows | Three future sheets with unseen reals | catalogue.json |
| Fragment size 100–150 m | Outline value (amendment 34); big enough to carry a block and its back lane | O2a report |
| Library ≥ 60, no town > 20% | Diversity (D2): no single town's look dominates | O2a counts |
| Per town ≥ 3 sources, none > 50% | Same | O2b report |
| Seam snap 15 m | Below the shortest exemplar block face, so snapping never closes a block | O2b reports snapped vs stubs |
| Trim > 20% kill | Outline value (amendment 34) | O2b report |
| Rank breaks ±15% of B1's at exemplar size | B1's calibration holds where it was fitted | 34a test |
| Y1–Y3, ΔR, phase rates | Cover non-decreasing to Y3; recessive ≥ B1/OSM band; no backland on rank 3–4 at 1250. Values by eye | 34c test + CP-G-M2-era |
| burgage() ≤ 5 s on city s0 | Leaves the 25 s city budget room for the rest of generation | 34b |

## Re-issue list
- NEW spike cards (SPIKE.md): **C1**, **O2a**, **O2b**, **O2c**, **G-era** (spike-runner, sonnet).
- NEW build cards (§10): **34a**, **34b**, **34c** (step-implementer, sonnet). Each runs parallel-ok with one spike card.
- Order: C1 ∥ 34a → O2a ∥ 34b → O2b ∥ 34c → O2c ∥ G-era → CP-A-M2-4 + CP-G-M2-era.
- No CHANGED or DELTA cards; no re-pin (nothing wired).

## Downstream contracts
None now. The wiring wave will list M3a's Section 0.

## Open questions
None blocking. Deferred to Alexey after CP-A-M2-4: OSM fragments and OSM-measured constants in the
product (D4).
