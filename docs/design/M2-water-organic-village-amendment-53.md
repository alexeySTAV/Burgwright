---
doc: M2-water-organic-village
amendment: 53
date: 2026-12-17
kind: strategy check outcome (decided by Alexey in session after CP-A-sim1 v2 failed) + gate change + diagnostic cards
status: approved (Alexey 2026-12-17, "Fold, dispatch, prepare for a clear"), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: S8b (d65b939, CP-A-sim1 v2 FAIL 0/11 dev, 0/4 pool); red teams docs/research/society-red-team-a.md, society-red-team-b.md (701183e); orchestrator check of spikes/M2/realdata/make_sites.py and site JSONs
---

# M2 amendment 53: fix the gate first, then two cheap mechanism tests (flood cost, founding order)

**Strategy check (Phase 1b).** The organic core layout failed CP-A-sim1 v2; the fail rule calls
for a strategy review. Alexey chose (2026-12-17) red teams instead of option reviewers, read their
findings, and decided the order: **(a)** fix the gate and re-score S8b as it is; **(b)** two cheap
diagnostic mechanism cards; **(c)** the bigger mechanisms only if still needed. This amendment
writes that decision down. (c) stays an outline.

**Evidence.**
- Red teams A (history first) and B (code first), blind to each other, agree on: nuclei sited from
  terrain before and without the town; land value with no castle/close/church term; no nuclei
  households and no hinterland demand; money one-way (no rent, no building cost; the density cap
  stands in); traffic and market frozen after 1850. B alone: the trade market sits on the valley
  floor while real centres stand 5–46 m above the river (Spearman ≈ 0.82 against the offset, B's
  arithmetic, unverified).
- Both flag gate artefacts; the orchestrator confirmed two in the data:
  - **G2:** `built_extent_1930` is a present-day OSM dense-fabric proxy clipped to 600 m of the
    centre (make_sites.py `CLIP = 600`). York gets 100 ha for 84 000 people, so York 11.3 and
    Shrewsbury 4.96 are the clip, not the sim.
  - **G1a:** OSM extracts are 1.4 km squares centred on the real market (`BOX = 690`), the entries
    sit on a ring around it, and the sim box is ±800 m around it (cadastre.jl `HALF`). The
    entries'-centroid null therefore carries the answer (60–320 m off), and so does the box.
  - **G3:** century steps are too few to measure, and nothing compares the sim's direction with
    the real town's.

## Change set

1. **Gate (changed data contract + changed protocol, cross-cutting).** G2 becomes a density
   sanity check against research gross density at the 1930 population. G3 compares the sim's growth
   direction with the real town's. G1a is kept, but the site frames are rebuilt so that neither the
   box nor the entries' ring is centred on the real market. Gate renamed CP-A-sim1 v3.
2. **Site data (changed data contract).** Site JSONs gain `box_center` (origin + 300 m in a
   direction hashed from the site name) and `built_extent_uncapped`; entries, crossings and water are
   re-extracted around `box_center`. The sim box becomes `box_center ± HALF`.
3. **Mechanisms (additive, switches).** `[flood]`: flood risk as a cost to trade and route
   movement (terrain as cost, already allowed by amendment 51). `[founding]`: at planted sites the
   founder chooses his seat and the town's market together, with expected revenue in his utility;
   at organic sites the church follows the households. Both are actor desires or costs with logged
   utilities, not placement rules.
4. **Fail rule (changed protocol).** A v3 fail expands outline (c) by amendment (Alexey's order),
   not a new strategy review; a fail after (c) is a strategy review.
5. **Cards (additive).** S9a, S9b1, S9b2, S9c, S9d, plus S9e (Prachatice render frame).

## Patches (spikes/M2/society/SPIKE.md unless stated)

P1. Rules, "The centre is not given":
- old: `location. Distance from the sim's market to the origin is a reported measure only. Caveat: the
  entries sit on a ring centred on the origin, so a central result is partly built in; report the
  sim market's offset relative to the ring centroid of the entries as well.`
- new: `location. Distance from the sim's market to the origin is a reported measure only. The sim
  box and the entries' ring are centred on each site's `box_center`, 300 m from the origin in a
  direction hashed from the site name (amendment 53), so neither carries the answer.`

P2. Model, Routes bullet:
- old: `The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged).`
- new: `The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged). With `[founding]` on (amendment 53), at planted sites the founder chooses
  seat and market together by his desires and expected revenue; at organic sites the church follows
  the households. With `[flood]` on, flood risk is a cost to trade and to route movement.`

P3. Gate header and rows (before them, cards S9a–S9e are inserted after S8b, below):
- `**CP-A-sim1 v2 — automatic gate (amendments 50, 52).**` → `**CP-A-sim1 v3 — automatic gate (amendments 50, 52, 53).**`
- G1a row → `| G1a location vs null | median sim market offset from origin (1850) < the entries'-centroid null offset, entries on the ring around `box_center` (amendment 53); bearing-ray and crossing nulls reported beside | yes |`
- G2 row → `| G2 size (density sanity, amendment 53) | (gross urban area 1930 in the box + overflow households × research 1930 gross m² per household) / (population 1930 × research 1930 gross m² per person, cal-2, by nation) | 0.5–2.0, every site evaluable; overflow share and the ratio to `built_extent_uncapped` reported |`
- G3 row → `| G3 direction (amendment 53) | angle between the sim's growth vector (centroid of urban parcels 1930 − centroid at the first snapshot with an urban core) and the reference vector (centroid of `built_extent_uncapped` − origin), both clipped to the largest origin-centred disc inside the box; median over seeds | < 60°; not evaluable if the reference vector < 0.1 × the clipped reference's equivalent radius |`

P4. Fail rule:
- old: `- **Fail** → strategy review with Alexey (no fix cards on this wave beyond the stop rule).`
- new: `- **Fail** → an amendment expands outline (c) "Mechanisms" below (Alexey 2026-12-17, amendment 53);
  a fail after (c) → strategy review with Alexey. No fix cards on this wave beyond the stop rule.`

P5. Wave outline, new first bullet:
`- **(c) Mechanisms, only if CP-A-sim1 v3 fails** (amendment 53, from the red teams): castle/close and
  church terms in land value; nuclei households (retinue, clergy, garrison) and hinterland demand at
  entries; rent and building cost paid from band budgets, replacing the density cap as the binding
  limit; traffic and market review after 1850 (station as a goods entry, not a distance rule);
  inherited cores and more than one church at sites that are towns at 1100.`

P6. Main doc §10 society wave list (line ~4429):
- old: `S5, S6a, S6a2, S6a3, S-R3, S6b1, S6b1b, S6b2, S7, S7b, S8a, S8b → **CP-A-sim1 v2**.`
- new: `S5, S6a, S6a2, S6a3, S-R3, S6b1, S6b1b, S6b2, S7, S7b, S8a, S8b → CP-A-sim1 v2 (failed) → S9a, S9b1, S9b2, S9c, S9e, S9d → **CP-A-sim1 v3**.`

P7. Main doc §4b row "Organic core layout":
- old: `CP-A-sim1 v2 (automatic gate, amendment 50:`
- new: `CP-A-sim1 v3 (automatic gate; amendment 53: gate fixed (G2 density sanity, G3 vs real direction, frames off-centre), flood and founding switches; v2 failed at S8b; amendment 50:`

## Impact table

| Consumer | Decision | Why |
|---|---|---|
| Rules: "The centre is not given" | UPDATE (P1) | the caveat is fixed, not reported around |
| Rules: "Only src/gate.jl reads the frame origin or built_extent_1930" | UNAFFECTED, extended in cards | `built_extent_uncapped` is gate-only too (S9a); `box_center` is site geometry the sim may read |
| Rules: "No placement rule on top" | UNAFFECTED | flood is a cost; founding is an actor's choice with logged utilities over candidate sites, no formula |
| Rules: "Sites: pool never read" | UNAFFECTED | pool is re-extracted like dev (S9b1) and gated as since S7 |
| Rules: determinism, runs ≤ 10 min | UNAFFECTED | each card's Done-check |
| Wave 2 "Emergent market, defined" | UNAFFECTED | founding sets the charter-date market by the founder's desire (already allowed: lord's charter utility); trade still moves it |
| Wave 2 "Terrain's role" (cost, desire, view) | UNAFFECTED, consumed | flood risk is listed there as a cost; view still never feeds market or nuclei |
| Model: Routes | UPDATE (P2) | |
| Model: Cadastre (lord/church roles from terrain, cadastre.jl ~218–227) | UNAFFECTED with `[founding]` off; S9d changes the choice when on | switch, baseline kept |
| Model: already-urban cores at 1100 | UNAFFECTED | outline (c) |
| S-DEM terrain cache | UNAFFECTED unless the shifted box leaves its coverage | S9b1 extends the window if needed |
| S4 nulls | UNAFFECTED (record) | S9b1 writes new nulls beside them |
| Gate G1a, G2, G3 rows, header | UPDATE (P3) | |
| Gate G1b, G1c, G4, G5, G6a–c | UNAFFECTED | measured as before, on the shifted box |
| Pass rule | UNAFFECTED | same gates, same 8/11 |
| Fail rule | UPDATE (P4) | |
| Wave outline | UPDATE (P5) | |
| Main doc §10 wave list, §4b row | UPDATE (P6, P7) | |
| Renders (render.jl, render_s8b.jl) | UPDATE via S9e | frame follows the town and `box_center` |

## Contradiction check

- G3 reference vs the shifted box: a fully built box would give a reference centroid at
  `box_center`, i.e. the hashed direction. Both vectors are therefore clipped to the largest
  origin-centred disc inside the box, where a fully built disc gives a short vector and the site is
  not evaluable. Consistent.
- G2 numerator and denominator both use cal-2 gross density, so overflow converts at the research
  rate and the gate measures the in-box density against research. Stated as such; no hidden
  circularity with population (population is an input in both).
- G1a null vs the sim: both now see entries around `box_center`; the bearing-ray null keeps the
  real information roads carry (they converge on towns). The sim may use bearings; that is input,
  not leakage.
- `[founding]` vs "No placement rule": the founder's utility is evaluated over candidate sites
  from his desires (defence, dry ground, water) plus revenue from the existing trade score; no term
  reads the origin, the box centre or the entries' centroid. Consistent.

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| box offset 300 m | ≥ the G1 scale (150 m) twice over, so a centred box gives no credit; the origin stays ≥ 500 m inside the ±800 m box | gate contract; direction = hash of the site name, documented in make_sites.py |
| G2 band 0.5–2.0 | unchanged; reference now era-correct | gate contract |
| research 1930 gross m² per person | from cal-2 §2 by nation, tagged | S9a, DECISIONS line |
| G3 < 60° | better than chance (P = 1/3 per site at random), so 8/11 by chance is ~1 %; the reference length floor 0.1 × r_eq mirrors the old step threshold | gate contract |
| flood cost terms | from research or tagged proxy, `dry_m` reused | S9c, never to Alexey |
| founder revenue weight | from research (tolls, rents) or tagged proxy | S9d, never to Alexey |

## Re-issue list

### S9a — gate fixes G2, G3; S8b re-scored as is (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S8b · Amendment 53
Goal: S8b's outputs scored by a gate that measures the sim, not the reference's clip.
Read: this file (Rules; CP-A-sim1 v3 gate table); FINDINGS.md `## S8b`; src/gate.jl;
spikes/M2/realdata/make_sites.py (built extent part); docs/research/sim-society-calibration-2.md §2.
Do:
- make_sites.py: add `built_extent_uncapped` (the same proxy without the 600 m clip, within the
  extract) to dev and pool site JSONs from cached extracts (re-fetch only if missing);
  `built_extent_1930` stays.
- Research 1930 gross m² per person by nation in params.toml `[gate]`, tagged; one DECISIONS line.
- src/gate.jl: G2 and G3 as the v3 table (G1a unchanged in this card); only gate.jl reads the new field.
- Re-score out/S8b dev and pool without re-running the sim; if outputs lack the 1930 parcels per
  seed, re-run S8b's frozen params in site batches (each ≤ 10 min, foreground).
Files: code ≤ 2 (`src/gate.jl`, `make_sites.py`), params.toml, site JSONs, out/S9a/, FINDINGS.md.
Done-check: two re-scores identical; every dev site G2-evaluable.
Reports: per site G2 and G3 old → new, reference vector length; dev and pool pass counts per gate.
Hand back ≤ 10 lines. Commit `M2: spike society S9a`.

### S9b1 — site frames off-centre (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9a · Amendment 53
Goal: site data whose box and entries' ring no longer sit on the real market.
Read: this file (Rules: The centre is not given; invariant ledger); spikes/M2/realdata/make_sites.py;
ref/dem.py (window only).
Do:
- `box_center` = origin + 300 m in a direction from a stable hash of the site name (documented).
  Extract a square around `box_center` that covers the ±800 m sim box plus the ring; re-derive
  entries (ring centred on `box_center`, existing radius rule), crossings and water. The frame
  origin stays the real market; `built_extent_*` unchanged.
- Dev and pool. Extend the DEM window if the box leaves the cache's coverage.
- Nulls (entries' centroid, crossing, bearing ray) to out/S9b1/nulls.tsv, beside out/S4/nulls.tsv.
Files: make_sites.py, ref/dem.py if needed, site JSONs (dev + pool), out/S9b1/.
Done-check: every site regenerates; origin ≥ 500 m inside the box; old vs new entry counts listed.
Reports: per site null offsets old → new, entries and crossings old → new.
Hand back ≤ 10 lines. Commit `M2: spike society S9b1`.

### S9b2 — the sim on off-centre boxes; new baseline (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9b1 · Amendment 53
Goal: the S8b model on the new frames, gated by v3: the baseline S9c and S9d are measured against.
Read: this file (CP-A-sim1 v3 gate table); FINDINGS.md `## S8b`, `## S9a`; the readers of `HALF`
and `BOX` (`grep -n "HALF\|BOX" src/*.jl`) only.
Do:
- The sim box becomes `box_center ± HALF` (read from the site JSON); every reader of HALF/BOX
  follows. No other model change, S8b params frozen. Check that no src file but gate.jl reads the origin.
- Gate v3: dev 11 × 10 seeds, pool 4; site batches, each ≤ 10 min foreground; second dev run identical.
Files: the src files that read HALF/BOX (≤ 4), out/S9b2/, FINDINGS.md.
Done-check: both gate tables; two dev runs identical; connectivity as S8a.
Reports: dev and pool tables beside S9a's re-score; per-site market offset vs the new null.
Hand back ≤ 10 lines. Commit `M2: spike society S9b2`.

### S9c — flood risk as a cost (diagnostic switch, amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S9e) · depends: S9b2 · Amendment 53
Goal: does pricing flood risk lift the market and routes off the valley floor, and does the gate move?
Read: this file (Rules; Wave 2 "Terrain's role"); FINDINGS.md `## S9b2`; src/trade.jl;
src/routes.jl (movement cost); src/society.jl `flood` (~line 58).
Do:
- `[flood] on|off` in params.toml. On: the existing flood measure lowers the trade utility of a
  market cell for traders and households (wet stalls, goods, seasonal access) and raises route
  movement cost. Constants tagged from research or `[proxy]`, one DECISIONS line. No mask and no
  height threshold on the market's location.
- Dev 11 × 10 seeds with flood on; S9b2 is the off run. Gate v3.
- Report each site's market height above the nearest water (sim, median seeds) beside the origin's,
  off and on.
Files: code ≤ 2 (`src/trade.jl`, `src/routes.jl`), params.toml, out/S9c/, FINDINGS.md.
Done-check: two runs identical; ≤ 10 min per batch.
Reports: gate per site off → on; market height off/on vs real; pass counts.
Hand back ≤ 10 lines. Commit `M2: spike society S9c`.

### S9e — render frame follows the town (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S9c) · depends: S9b2 · Amendment 53
Goal: renders that show the whole simulated town (Prachatice 1850 ran off the frame in S8b).
Read: FINDINGS.md `## S8b`; src/render.jl; render_s8b.jl.
Do:
- Frame = the sim box around `box_center`, or the urban parcels' bounds plus a margin if smaller,
  the same frame for every era of a site.
- Re-render S9b2's 3 sites (one per country) at 1300, 1600, 1850; look at each once.
Files: src/render.jl, render_s8b.jl (or a renamed render script), out/S9e/.
Done-check: no urban parcel outside the frame on any render.
Reports: render paths; frames per site.
Hand back ≤ 8 lines. Commit `M2: spike society S9e`.

### S9d — founding order (diagnostic switch) and the CP-A-sim1 v3 run (amendment 53)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S9c · Amendment 53
Goal: does a founder choosing seat and market together close the manor/church and market gaps;
then the CP-A-sim1 v3 result.
Read: this file (Rules: No placement rule; Wave 2 "Emergent market"); docs/research/sim-site-histories.md
(founder per site); src/cadastre.jl (~lines 210–230, lord/church choice); src/actors.jl; src/trade.jl;
FINDINGS.md `## S9b2`, `## S9c`.
Do:
- src/drivers.jl: `founding` per site (`:planted_lord`, `:planted_bishop`, `:organic`) from S-R1, tagged; dev and pool.
- `[founding] on|off`. On, planted sites: at the foundation date the founder chooses his seat and the
  market site together; utility = his existing desires (defence, dry ground, water) + expected revenue
  (tolls and rents from the trade score at a market site within reach of his gate), utilities logged;
  trade moves the market later with the existing hysteresis. Where the seat predates the town (castle
  date before foundation), the seat stays and the founder chooses the market by revenue and reach
  of the seat. Organic sites: the church is sited by proximity to households when it is built.
- Dev 11 × 10 seeds: founding on; founding + flood. Pick the better by dev pass count (no retune),
  run the pool with it. Gate v3, two dev runs identical.
Files: code ≤ 3 (`src/drivers.jl`, `src/cadastre.jl` or `src/actors.jl`, `src/trade.jl` wiring), params.toml, out/S9d/, FINDINGS.md.
Done-check: gate tables for S9b2, flood, founding, both, and pool; two dev runs identical.
Reports: the four dev tables and the pool; G6b manor/church distances per site; constants with tags.
Hand back ≤ 10 lines. Commit `M2: spike society S9d`. Then **CP-A-sim1 v3** (automatic: pass → stage 2
wave expansion; fail → amendment expanding outline (c)).

## Downstream contracts

None: no other milestone doc's Section 0 restates the society spike's gate, site frames or market rule.

## Open questions

None for Alexey. Calibration of the flood and revenue terms goes to tagged params (calibration rule).
Note for the orchestrator: these cards are a new, owner-decided wave; the stop-rule count restarts here.
