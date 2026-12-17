---
doc: M2-water-organic-village
amendment: 54
date: 2026-12-17
kind: wave expansion (outline (c), owner-ordered on a CP-A-sim1 v3 fail) + gate change + site frame change
status: draft, awaiting Alexey's approval
ready-to-apply: false
components: [organic core layout (spikes/M2/society)]
inputs: S9d (d1225dd, CP-A-sim1 v3 FAIL dev 1/11, pool 0/4); FINDINGS.md `## S9a`–`## S9d`; docs/research/sim-society-m2pp-1930.md (eab31ba); STATUS 'STOP at CP-A-sim1 v3' in docs/design/M2-progress.md
---

# M2 amendment 54: outline (c) as cards, G3 report-only, boxes sized to the town

**Strategy check (Phase 1b).** The component has had amendments 49–53 since its last passed
checkpoint, which is far past the threshold. The strategy review does not apply here: amendment 53
records Alexey's order that a v3 fail expands outline (c) by amendment, and that a fail after (c)
goes to a strategy review. This amendment carries out that order and adds nothing beyond (c),
apart from the batched gate and frame findings.

**Evidence (S9b2, S9c, S9d).**
- v3 dev pass/evaluable for the committed variant (founding + flood): G1a 2, G1c 4, G2 11, G3 0/4,
  G4 9, G5 6/6, G6a 11, G6b 6, G6c 8/10; whole site 1/11 (York). Pool 0/4.
- G1a and G1c are the gates that fail most. The market does not follow the moved null (S9b2), and
  flood moves it further from the real market (S9c: offset up at 8 of 11 sites).
- G6b: founding fixes the planted seats (Krumlov, Prachatice, Ludlow). It does not help where the
  town does not grow around the seat (KutnaHora, Totnes and Stein, whose organic lord stays 320–350 m out).
- G3: the reference vector is 0–33 m at 7 of 11 dev sites, so the real fabric is centred and
  has no direction to compare with. It is evaluable on 4 dev sites and 2 pool sites and fails
  everywhere in every variant. The measure cannot carry a 8/11 rule.
- G2 passes 11/11, but that comes from the m2pp constants. The researched size-class values
  (Eng 3–10k 140, 10–30k 120, 30–90k 100; Boh 2–8k 120, 8–30k 100 m²/person, [I], ±40 %) replace
  the per-nation placeholders.
- At Ludlow in 1850, the sim box clips the town (S9e): `box_center` lies west of it and ±800 m is too
  small. The fix is a larger box, never a `box_center` moved toward the town (that would leak the centre).
- Process: S9d needed 2 turn-limit continuations (4 variants plus the pool in one card). Cards here
  run at most 2 variants, dev only. Only the gate card runs the pool.

## Change set

1. **G3 report-only (changed protocol, cross-cutting).** G3 stays computed and reported per site.
   It leaves the pass rule. Gate renamed CP-A-sim1 v4.
2. **G2 constants by size class (changed constant).** `[gate]` m2pp by nation and 1930 size class
   from sim-society-m2pp-1930.md, tagged [I]. The G2 formula and band are unchanged.
3. **Per-site box size (changed data contract).** Site JSONs gain `half`, sized by an invariant on the
   1930 town (ledger). The sim box becomes `box_center ± half`. `box_center` is unchanged.
4. **Flood narrowed (changed default).** `[flood]` gains `c_trade`/`c_route` as separate switches.
   The baseline card picks between founding alone and founding + route-only flood (S9c: the trade
   term is the likely push-off; not ablated).
5. **Outline (c) as cards (additive, wave expansion).** These mechanisms come in as switches, one card each, in an
   order that targets the failing gates: nuclei terms in land value; nuclei households;
   hinterland demand at entries; money (rent and building cost) instrumented, then binding;
   inherited cores and several churches at towns of 1100. Each is an actor desire, cost or
   population with logged utilities, never a placement rule.
6. **Keep rule (changed protocol).** A mechanism card ends on/off by a fixed rule (below), with no
   retune toward the gate.
7. **Traffic and market review after 1850.** **Q1**: recommended deferral to the stage 2
   outline (see Open questions). No card is written for it unless Alexey says otherwise.

## Patches (spikes/M2/society/SPIKE.md unless stated)

P1. Rules, "The centre is not given", last sentence:
- old: `The sim
  box and the entries' ring are centred on each site's `box_center`, 300 m from the origin in a
  direction hashed from the site name (amendment 53), so neither carries the answer.`
- new: `The sim
  box and the entries' ring are centred on each site's `box_center`, 300 m from the origin in a
  direction hashed from the site name (amendment 53), so neither carries the answer. The box half-size
  `half` is per site, from the 1930 population only (amendment 54); it never moves `box_center`.`

P2. Rules, new bullet after "Runs are foreground":
`- **Batches** (amendment 54): the harness backgrounds commands over ~180 s, so dev runs go through
  `chain.sh` (S9d) in site batches, each ≤ 10 min. A card runs at most 2 variants on dev; only the
  gate card runs the pool. Determinism per card = batch A run twice, outputs identical; the gate card
  runs the whole dev set twice.`

P3. Model, new bullet after **Routes**:
`- **Amendment 54 switches** (each default off until its card's keep rule turns it on):
  `[nuclei_lv]` castle/close/church terms in land value; `[nuclei_hh]` retinue, garrison and clergy
  households at the nuclei; `[hinterland]` rural demand at entries feeding trade; `[money]` rent and
  building cost paid from band budgets (`instrument` logs only; `bind` makes them the binding limit,
  with the density cap kept as a logged safety ceiling); `[old_core]` inherited cores and several
  churches at sites that are towns at 1100.`

P4. Gate header and rows:
- `**CP-A-sim1 v3 — automatic gate (amendments 50, 52, 53).**` → `**CP-A-sim1 v4 — automatic gate (amendments 50, 52, 53, 54).**`
- G2 row, Measure: `research 1930 gross m² per person, cal-2, by nation` → `research 1930 gross m² per person by nation and 1930 size class (sim-society-m2pp-1930.md, amendment 54)`
- G3 row, Pass column: `< 60°; not evaluable if the reference vector < 0.1 × the clipped reference's equivalent radius` → `reported, not gated (amendment 54: reference vector < 0.1 r_eq at 7 of 11 dev sites); < 60° and evaluability reported`

P5. Pass rule:
- old: `- **Pass:** G1a, G1c, G2, G3, G4, G5, G6a, G6b, G6c (each of evaluable) on ≥ 8 of 11 development
  sites; G1b reported per site;`
- new: `- **Pass:** G1a, G1c, G2, G4, G5, G6a, G6b, G6c (each of evaluable) on ≥ 8 of 11 development
  sites; G1b and G3 reported per site;`

P6. Fail rule:
- old: `- **Fail** → an amendment expands outline (c) "Mechanisms" below (Alexey 2026-12-17, amendment 53);
  a fail after (c) → strategy review with Alexey. No fix cards on this wave beyond the stop rule.`
- new: `- **Fail** (v3, S9d) → outline (c) expanded by amendment 54 (cards S10a–S10g). **A v4 fail →
  strategy review with Alexey** (no further mechanism cards). No fix cards beyond the stop rule.`

P7. Wave outline, (c) bullet:
- old: the bullet `- **(c) Mechanisms, only if CP-A-sim1 v3 fails** … more than one church at sites that are towns at 1100.`
- new (if Q1 = defer): `- **Traffic and market review after 1850** (from outline (c), deferred by amendment 54): station as
  a goods entry, not a distance rule; goes with stage 2, when 1850–1930 streets are built.`

P8. Cards S10a–S10g and S-R4 (Re-issue list) are inserted after S9d, before the gate table. The
gate table moves below S10g, and S9d's last line becomes `Then CP-A-sim1 v3 (failed, amendment 54).`

P9. Main doc §10 society wave list (line ~4429):
- old: `→ S9a, S9b1, S9b2, S9c, S9e, S9d → **CP-A-sim1 v3**.`
- new: `→ S9a, S9b1, S9b2, S9c, S9e, S9d → CP-A-sim1 v3 (failed) → S10a ∥ S-R4, S10b, S10c, S10d1, S10d2, S10e1, S10e2, S10f, S10g → **CP-A-sim1 v4**.`

P10. Main doc §4b row "Organic core layout":
- old: `CP-A-sim1 v3 (automatic gate; amendment 53:`
- new: `CP-A-sim1 v4 (automatic gate; amendment 54: outline (c) mechanisms as switches, G3 report-only, per-site box, m2pp by size class; v3 failed at S9d; amendment 53:`

## Impact table

| Consumer | Decision | Why |
|---|---|---|
| Rules: "The centre is not given" | UPDATE (P1) | `half` is per site, from population only |
| Rules: "Only src/gate.jl reads the frame origin or built_extent_*" | UNAFFECTED | `half` comes from population and m2pp, not from the extent or the origin |
| Rules: "No placement rule on top" | UNAFFECTED, consumed | every new mechanism is a desire, cost or population; keep rule turns switches, never constants |
| Rules: "No numeric gates" / calibration rule | UNAFFECTED | constants from S-R4 or tagged proxies; the keep rule is on/off only |
| Rules: runs foreground, ≤ 10 min | UPDATE (P2) | chain.sh batches; larger boxes cost run time (S10a reports it) |
| Rules: pool never read | UNAFFECTED | only S10g runs the pool |
| Model: Cadastre, already-urban cores at 1100 | UNAFFECTED with `[old_core]` off; S10f changes it when on | switch |
| Model: Routes (market by trade, founding, flood) | UNAFFECTED text; S10b chooses flood route-only or off | `[flood]` already a switch; c_trade 0 is a value |
| Model: Classes (budgets, desires) | UNAFFECTED text; S10e1/e2 make budgets pay rent and build cost | switch, P3 |
| Model: Loop "allocation with competition" | UNAFFECTED text | `[money] bind` changes what limits allocation; switch, P3 |
| Model: new switches | UPDATE (P3) | |
| Wave 2 "Emergent market, defined" | UNAFFECTED | hinterland and nuclei households add spending to the same trade score |
| Wave 2 "Terrain's role" | UNAFFECTED | no new terrain term |
| Site JSONs (dev, pool), make_sites.py, DEM cache | UPDATE via S10a | `half`, re-extract where `half` > 800 |
| Readers of `HALF` (cadastre.jl const and its readers) | UPDATE via S10a | per-site `half` |
| `[gate]` m2pp constants | UPDATE via S10a | size class |
| Gate header, G2, G3 rows | UPDATE (P4) | |
| Pass rule | UPDATE (P5) | G3 out |
| Fail rule | UPDATE (P6) | v4 fail → strategy review |
| Wave outline (c) | UPDATE (P7) | expanded; post-1850 review deferred (Q1) |
| S9d "Then CP-A-sim1 v3" line | UPDATE (P8) | record |
| Renders (sheet.jl `render_era`, frame.jl) | UNAFFECTED | already draw the whole box; a larger box is drawn whole |
| G6a/G6b/G6c, G1a nulls (gate.jl `site_nulls`) | UNAFFECTED | nulls recomputed from re-extracted entries where the box grew (S10a) |
| Main doc §10 list, §4b row | UPDATE (P9, P10) | |
| params.toml committed state (founding on, flood on) | UPDATE via S10b | the pick becomes the baseline |

## Contradiction check

- **`half` vs "the centre is not given".** `half` depends on the 1930 population and m2pp, not on
  where the town is. A box that holds a disc of r_1930 + 200 m around `box_center` + 300 m holds
  the real town wherever it lies around the origin. So size leaks no direction. The sim could read
  `half` as a scale hint, the same as the population it already reads. Consistent.
- **G2 vs `half`.** With a bigger box, less of the town overflows, so G2 measures more of the sim.
  This is the intent.
- **G3 report-only vs the S9a G3 contract (disc clip).** The measure is unchanged and only its role
  changes. The disc clip uses `min(half, clip_m)`. Consistent.
- **Keep rule vs "no numeric push in spikes".** The rule only switches mechanisms on or off. It never
  sets a constant. The gate is the automatic stage-1 judge Alexey chose (amendment 49). Consistent.
- **`[money] bind` vs G2.** When the budget binds, density follows rent and cost, and G2 checks that
  it lands in the research band. The density cap stays as a ceiling. If the ceiling binds on more than
  5 % of the urban parcels in 1850, that is reported as a finding, because then the cap is still the
  real limit.
- **`[hinterland]` vs G1a null.** Demand enters at the entries, and the entries' centroid is the
  null. The demand is split by each entry's route rank (input data), not by distance to any centre,
  so nothing pulls toward the null by construction. Consistent; G1b and the bearing null are reported.
- **`[nuclei_hh]` vs G6b.** The nuclei households are urban parcels at the seat, so they could pass
  G6b by construction. G6b therefore counts only parcels that hold non-nuclei households (gate.jl change in S10d1).

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| `half` per site | `half` ≥ 300 + r_1930 + 200 m, where r_1930 = √(pop1930 × m2pp(size class) / π); `half` = max(800, that value rounded up to 100 m) | the box holds the whole 1930 town at research density wherever it lies around the origin; S10a reports `half` and the batch time per site |
| m2pp by size class | values and ±40 % bands of sim-society-m2pp-1930.md, [I] | G2's band is wider than that uncertainty only at its edges; S10a reports G2 under the low and high bands |
| flood `c_trade` | 0 in the route-only variant; `c_route` stays 1.0 [proxy] | S10b |
| nuclei land-value weights and decay | from S-R4, or a tagged proxy: the term must not exceed the market term's peak (nuclei raise value, the market still sets the gradient) | S10c reports the max ratio |
| retinue, garrison, clergy households per nucleus and era | S-R4 [F]/[S]/[K], or a proxy with its rule | S10d1 |
| hinterland demand per entry | rural households × per-household market spend from S-R4, split by the entries' route rank; it must add up to the S-R4 rural share of market turnover | S10d2 |
| rent and build cost per band and era | S-R4; the budget share for housing must be within the S-R4 range in 1850 for the median household | S10e1 logs it, S10e2 binds |
| density cap as a ceiling (bind) | it binds on ≤ 5 % of urban parcels in 1850, otherwise a finding | S10e2 |
| keep rule | a switch stays on iff the dev whole-site count does not fall **and** the sum of the card's target gates does not fall; ties stay on (mechanism first) | fixed before the runs |

## Re-issue list

All NEW. Order: S10a ∥ S-R4 → S10b → S10c → S10d1 → S10d2 → S10e1 → S10e2 → S10f → S10g →
**CP-A-sim1 v4**. The stop-rule count restarts here. A v4 fail goes to a strategy review.

### S-R4 — mechanism calibration (research, amendment 54)

agent: researcher · model: sonnet · parallel-ok: yes (with S10a) · depends: —
Goal: tagged values for the outline (c) mechanisms, before any of them is coded.
Read: docs/research/sim-society-calibration.md, sim-society-calibration-2.md, sim-site-histories.md
(headings, then the parts that answer a question); docs/research/thirdparty/ first, then the web.
Do:
- Nuclei households by era (1100–1850), England and Bohemia: castle retinue and garrison, cathedral
  close or college clergy and servants, abbey households, parish clergy; per nucleus type, with ranges.
- Hinterland: market-area radius (e.g. Bracton's 6⅔ miles), rural households per km², share of
  market turnover from rural sellers and buyers, by era.
- Housing: rent as a share of household budget by wealth band (5 bands) and era; building cost per
  m² floor relative to annual income; landlord share of the urban stock.
- Churches per town at 1100 for the dev sites that were towns then (from sim-site-histories.md).
- Tag every value [F]/[S]/[K]/[I]; give a proxy with its rule where nothing is found.
Files: docs/research/sim-society-mechanisms.md.
Hand back ≤ 15 lines.

### S10a — per-site box, m2pp by size class, G3 report-only (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: yes (with S-R4) · depends: S9d · Amendment 54
Goal: site frames that hold the whole 1930 town, and the v4 gate. No model change.
Read: this file (Rules; gate table v4; amendment 54 invariant ledger, copied into FINDINGS `## S10a`);
docs/research/sim-society-m2pp-1930.md (table); spikes/M2/realdata/make_sites.py; the readers of
`HALF` (`grep -n "HALF" src/*.jl`) only; src/gate.jl (G2, G3, pass rule).
Do:
- make_sites.py: `half` per site by the invariant (the 1930 population from drivers or the site JSON).
  Where `half` > 800, re-extract around the unchanged `box_center` (entries' ring rule unchanged), and
  extend the DEM window if needed. Do this for dev and pool. Write the nulls to out/S10a/nulls.tsv.
- The sim reads `half` from the site JSON. Every reader of `HALF` follows (one accessor if more than 3 files read it).
- params.toml `[gate]`: m2pp by nation × size class, [I] with the note's path. gate.jl: G3 report-only,
  pass rule v4, G3 disc clip `min(half, clip_m)`.
- One timing run: the largest-`half` site, 1 seed, committed params. Report the minutes.
Files: code ≤ 3 (make_sites.py, gate.jl, the `HALF` reader or accessor), ref/dem.py if needed, params.toml, site JSONs, out/S10a/, FINDINGS.md.
Done-check: every site regenerates; the origin is ≥ 500 m inside each box; `half` per site listed; the gate unit
check (re-score out/S9d dev "both") runs with G3 report-only.
Reports: `half`, entries and null per site old → new; timing; the S9d re-score under the v4 pass rule
(the box is unchanged there, so this isolates the G3 and m2pp effect).
Hand back ≤ 10 lines. Commit `M2: spike society S10a`.

### S10b — v4 baseline: founding alone vs founding + route-only flood (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10a · Amendment 54
Goal: the baseline the mechanism cards are measured against, on the new boxes.
Read: this file (Rules: Batches; gate v4); FINDINGS.md `## S9c`, `## S9d`, `## S10a`; src/trade.jl (`prep!`, `FL`).
Do:
- `[flood]`: separate `c_trade` and `c_route`. Variant R = founding on, flood with c_trade 0, c_route 1.0.
  Variant F = founding on, flood off.
- Dev 11 × 10 seeds, both variants, gate v4. Pick by whole-site count, then G1a + G1c, then F.
  Commit params.toml with the pick. Run batch A of the pick twice; the outputs must be identical.
- Report the market height above the water (as S9c) for both.
Files: code ≤ 1 (src/trade.jl), params.toml, out/S10b/, FINDINGS.md.
Done-check: both gate tables; batch A identical twice.
Reports: per-gate pass counts R vs F vs S9d "both"; market offset and height per site; pick.
Hand back ≤ 10 lines. Commit `M2: spike society S10b`.

### S10c — nuclei in land value (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10b, S-R4 · Amendment 54
Goal: does land value near the castle, close and church pull the town to its nuclei (G6b) and steady the market (G1c)?
Read: this file (Rules; Model: Amendment 54 switches; keep rule in FINDINGS `## S10a`);
docs/research/sim-society-mechanisms.md (nuclei); src/society.jl `values!` only; FINDINGS.md `## S10b`.
Do:
- `[nuclei_lv]`: land value × (1 + Σ w_k exp(−d_route(parcel, nucleus k)/L_k)) over the existing
  nuclei. The weights are per band (upper bands value the seat, all bands value the church). Values come
  from S-R4 or a tagged proxy. The term's peak must stay ≤ the agglomeration term's peak; report the ratio.
- Dev 11 × 10, on vs the S10b baseline (reuse the baseline outputs; don't re-run them). Keep rule with target gates G6b + G1c.
Files: code ≤ 1 (src/society.jl), params.toml, out/S10c/, FINDINGS.md.
Done-check: gate table; batch A identical twice; keep decision logged.
Reports: per-gate counts off → on; G6b distances per site; on/off kept.
Hand back ≤ 8 lines. Commit `M2: spike society S10c`.

### S10d1 — nuclei households (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10c · Amendment 54
Goal: do the retinue, garrison and clergy, living at the nuclei and spending at the market, tie the market to the town?
Read: this file (Rules; Model switches); docs/research/sim-society-mechanisms.md (nuclei households);
src/society.jl (household placement), src/trade.jl (`sources`, `blocks`) only; FINDINGS.md `## S10c`.
Do:
- `[nuclei_hh]`: from the nucleus's founding date, it houses S-R4's households for the era on
  parcels around it (their own band shares). They spend like other households, through the existing spending blocks.
- gate.jl G6b: count only urban parcels holding non-nuclei households (amendment 54 contradiction check).
  Re-score the S10c "kept" run with that change first. This becomes the baseline.
- Dev 11 × 10, on vs baseline. Keep rule with target gates G1a + G1c + G6b.
Files: code ≤ 3 (src/society.jl, src/trade.jl if needed, src/gate.jl), params.toml, out/S10d1/, FINDINGS.md.
Done-check: gate table; batch A identical twice; keep decision logged.
Reports: per-gate counts; the market offset per site off → on; nuclei households per site in 1350 and 1850.
Hand back ≤ 8 lines. Commit `M2: spike society S10d1`.

### S10d2 — hinterland demand at entries (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10d1 · Amendment 54
Goal: does rural demand arriving at the entries give the market a stable, route-borne location (G1a, G1c)?
Read: this file (Rules; Model switches); docs/research/sim-society-mechanisms.md (hinterland);
src/trade.jl only; FINDINGS.md `## S10d1`.
Do:
- `[hinterland]`: each entry carries rural sellers and buyers, sized by S-R4 (households in the
  market area × market spend), split across entries by their route rank (input data, not distance
  to any centre). Wire them into trade as supply and spending at the entry cells. Log the total
  against the S-R4 rural share of turnover.
- Dev 11 × 10, on vs baseline. Keep rule with target gates G1a + G1c + G6a.
Files: code ≤ 1 (src/trade.jl), params.toml, out/S10d2/, FINDINGS.md.
Done-check: gate table; batch A identical twice; rural share logged per site.
Reports: per-gate counts; market offset and seed spread per site off → on.
Hand back ≤ 8 lines. Commit `M2: spike society S10d2`.

### S10e1 — money flows, logged only (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10d2 · Amendment 54
Goal: rent and building cost computed from band budgets and logged, with no change in behaviour.
Read: this file (Model: Classes, Loop, switches); docs/research/sim-society-mechanisms.md (housing);
src/society.jl (allocation, conversion), src/drivers.jl (`dens_max`) only; FINDINGS.md `## S10d2`.
Do:
- `[money] instrument`: per parcel and generation, rent = f(land value, band) and build cost on
  conversion and subdivision (S-R4). Per band: housing share of budget. Per parcel: whether the density
  cap or the budget would bind first.
- One dev run (11 × 10). Outputs must be identical to the baseline apart from the new logs (check gate files with cmp).
Files: code ≤ 2 (src/society.jl, src/drivers.jl), params.toml, out/S10e1/, FINDINGS.md.
Done-check: gate files byte-identical to baseline; logs per site.
Reports: 1850 housing share per band vs the S-R4 range; share of urban parcels where the cap binds
before the budget, per site.
Hand back ≤ 8 lines. Commit `M2: spike society S10e1`.

### S10e2 — the budget binds (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10e1 · Amendment 54
Goal: does density set by rent and building cost give the gradient (G6c) and the size (G2) without the cap?
Read: this file (Model switches; invariant ledger rows money and cap ceiling in FINDINGS `## S10a`);
src/society.jl (allocation) only; FINDINGS.md `## S10e1`.
Do:
- `[money] bind`: a household takes a parcel only if its band budget covers the rent. Landowners
  subdivide or add capacity when rent covers the build cost. The density cap stays as a safety ceiling
  (`dens_max` × 2, logged each time it binds).
- Dev 11 × 10, bind vs baseline. Keep rule with target gates G2 + G6c + G4.
Files: code ≤ 1 (src/society.jl), params.toml, out/S10e2/, FINDINGS.md.
Done-check: gate table; batch A identical twice; ceiling-bind share per site.
Reports: per-gate counts; G2 ratio and G6c per site; the ceiling binds on > 5 % of urban parcels in 1850 at which sites.
Hand back ≤ 8 lines. Commit `M2: spike society S10e2`.

### S10f — inherited cores and several churches (amendment 54)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S10e2 · Amendment 54
Goal: do towns of 1100 that start from an inherited core with their parish churches grow
stably (G1c), with their nuclei inside (G6b)?
Read: this file (Model: Cadastre, already-urban cores; switches); docs/research/sim-society-mechanisms.md
(churches at 1100); docs/research/sim-site-histories.md (c. 1100 rows); src/cadastre.jl (urban core
at 1100), src/actors.jl (`choose_nuclei!`) only; FINDINGS.md `## S10e2`.
Do:
- `[old_core]`: at sites that are towns at 1100, the core is a set of urban parcels, the size of the 1100
  population, around the route confluence the sim chooses (as now). Add n churches (S-R4) sited by
  the existing organic church rule (household proximity), one at a time.
- Dev 11 × 10, on vs baseline (only towns of 1100 change; check that the others are byte-identical). Keep rule
  with target gates G1c + G6b.
Files: code ≤ 2 (src/cadastre.jl, src/actors.jl), params.toml, out/S10f/, FINDINGS.md.
Done-check: gate table; non-1100 sites identical to baseline; batch A identical twice.
Reports: per-gate counts; churches per site; G1c per site off → on.
Hand back ≤ 8 lines. Commit `M2: spike society S10f`.

### S10g — the CP-A-sim1 v4 run (amendment 54)

agent: runner · model: haiku · parallel-ok: no · depends: S10f · Amendment 54
Goal: the v4 gate result on the kept switch set.
Read: this file (gate table v4, pass and fail rules); FINDINGS.md `## S10b`–`## S10f` (the keep decisions).
Do:
- No code change. Commit params.toml as it stands (the kept switches). Run dev 11 × 10 twice with
  chain.sh; the gate files must be identical. Run the pool once.
- Render 3 sites (one per country) at 1850 with render_s9e.jl into out/S10g/, for the record (not judged).
Files: out/S10g/, FINDINGS.md `## S10g`.
Done-check: dev twice identical; pool table.
Reports: dev and pool gate tables (v4, G1b and G3 reported); whole-site pass counts; switches on.
Hand back ≤ 10 lines. Commit `M2: spike society S10g`. Then **CP-A-sim1 v4** (automatic: pass →
stage 2 wave expansion; fail → strategy review with Alexey).

## Downstream contracts

None. No other milestone doc's Section 0 restates the society spike's gate, frames or mechanisms.

## Open questions (for Alexey)

1. **Traffic and market review after 1850** (the last item of outline (c)). No gated 1850 measure
   depends on it; only G2 at 1930 touches it, and G3 is now report-only. **Recommend: defer** it to
   the stage 2 outline, where the 1850–1930 streets and the station are built. That saves a card and a
   variant. If not, it becomes S10f2 before S10g (station as a goods entry in trade, market review
   each generation after the railway date).
2. **G3 report-only** (instead of redefining it). Recommend yes: 7 of 11 real towns have no growth
   direction to compare with, and a redefined measure would need a new reference.
3. **Optional data access**: UK Data Service (Satchell & MacKenzie 1891–1912 built-up areas) would
   turn the English m2pp from [I] into [F]. Recommend: not now. Size-class [I] is enough for a ±
   band gate; revisit at stage 2.
4. **Keep rule** (switches on/off by the gate; ties stay on). Recommend as written.
