---
doc: M2-water-organic-village
amendment: 52
date: 2026-12-17
kind: strategy check outcome (decided by Alexey in session, before CP-A-sim1 v2) + gate change
status: approved (Alexey 2026-12-17, "Draft, fold, dispatch, prepare for a clear"), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: S6b1 (e640682), S6b1b (f79316c), S6b2 (6086b12), S7 WIP (a258a72, turn limit); orchestrator reading of src/traffic.jl `tstep!`
---

# M2 amendment 52: the market follows trade, not footfall; the location gate becomes report-only, plausibility gates added

**Strategy check (Phase 1b).** The organic core layout is past the threshold: amendments 48–51
since its last passed checkpoint, and wave 2 has used its 3 fix/continuation cards (S6a2, S6a3,
S6b1b). Alexey took the strategy decision in session (2026-12-17), as for amendment 51, so this is
the owner's decision written down, not another patch round. Finishing S7 (card S7b) is a 4th
continuation card, allowed by that decision. After S8b, the existing fail rule applies
unchanged: a fail goes to a strategy review with blind reviewers, no fix cards.

**Evidence.**
- S6b1 → S6b1b → S6b2 chased G1b (market ≤ 150 m from the real market). The market stayed
  394–503 m off; S6b2 gate v2: G1a 1/11, G1b 0/11, G1c 3/11.
- What forms the market (src/traffic.jl `tstep!`, src/society.jl `tick!`): headcount trips only.
  Entry↔entry flow (main road 1.5, others 1.0); each entry → every crossing and nucleus with fixed
  weights (market 1.5, church 1.0, manor 1.0); nuclei ↔ nuclei; every household → each nucleus by
  household count, all wealth bands summed equally. At the S6b1b market 55–59% of the flow is
  trips to nuclei, including the market itself (self-reinforcing), and a lord 1 km off draws a
  corridor the market follows. No goods, no spending power, no traders: the model has nothing that
  makes a market a market.
- Alexey: G1b measures fidelity to one historical outcome per site, not whether the town reads as
  a town; a market on the through road between gates is a believable town. What matters is that the
  stage-1 state is a sound base for stage 2, which his eye judges (CP-A-sim2).

## Change set

1. **Gate (changed protocol, cross-cutting).** G1b becomes report-only. G1a (beats the
   entries'-centroid null) and G1c (seed stability) stay pass/fail. New plausibility gates G6a–c:
   the market sits on a main route or junction inside the built town; manor and church relate to
   the town; density falls off from the core.
2. **Market model (changed invariant, cross-cutting).** "Emergent market" changes from "where
   simulated traffic flows" to "where simulated trade is greatest": traders arrive at entries and
   crossings with goods (more on main roads and by water), households spend by wealth band, and
   the market sits where the traders' goods reach the most spending net of travel cost. The lord
   may add a logged toll/charter utility at the charter date. The market's own trips never count
   toward its score; the manor's pull stays in the route traffic, not in the market score. Still
   emergent: actors with goods and money decide, no geometry formula.
3. **Cards (additive).** S7b finishes S7's WIP under the revised gate (it records the foot-traffic
   model). S8a builds the trade market on Ludlow and Prachatice. S8b is the gate run with the pool
   report on the trade model, then CP-A-sim1 v2.

## Patches (spikes/M2/society/SPIKE.md unless stated)

P1. Wave 2 rules, "Emergent market, defined":
- old: `- **Emergent market, defined** (Alexey): the market may move to where simulated traffic flows,
  generation by generation.`
- new: `- **Emergent market, defined** (Alexey; amendment 52): the market may move to where simulated
  trade is greatest, generation by generation: traders' goods arriving at entries and crossings meet
  households' spending (by wealth band), net of travel cost. Headcount footfall alone is not trade
  (amendment 52). The market's own trips never count toward its score.`

P2. Model, Routes bullet:
- old: `The market is placed by the sim (route confluence, lord's choice at foundation).`
- new: `The market is placed and moved by the sim's trade (amendment 52; lord's toll/charter utility at
  the charter date, logged).`

P3. CP-A-sim1 v2 header and table: header gains "amendments 50, 52"; row G1b becomes
`| G1b location (report only, amendment 52) | median offset from origin, 1850 | reported, not gated |`;
new rows after G5:
`| G6a market seat | share of seeds whose 1850 market is within 24 m of a hardened route cell that is a junction (degree ≥ 3) or on an entry-to-entry route, and inside the 1850 urban parcels | ≥ 0.8 |`
`| G6b nuclei | median distance (seeds) from manor and from church to the nearest urban parcel at the first snapshot with an urban core | each ≤ 150 m |`
`| G6c density falls off | median gross persons/ha (1850) of urban parcels within 200 m of the market ÷ that of urban parcels 400–800 m out | ≥ 1.5; < 5 parcels in either ring = not evaluable |`

P4. Pass rule:
- old: `- **Pass:** G1a, G2, G3 (of evaluable), G4, G5 on ≥ 8 of 11 development sites, G1b on ≥ 6 of 11,
  G1c on ≥ 8 of 11; pool reported beside them (a large drop is a finding). → stage 2 wave expansion.`
- new: `- **Pass:** G1a, G1c, G2, G3, G4, G5, G6a, G6b, G6c (each of evaluable) on ≥ 8 of 11 development
  sites; G1b reported per site; pool reported beside them (a large drop is a finding). → stage 2
  wave expansion.`

P5. §10 cards: S7b, S8a, S8b added after S7 (below). Wave list in the main doc (§10 society wave
intro): `S6b1, S6b1b, S6b2, S7 → **CP-A-sim1 v2**` → `S6b1, S6b1b, S6b2, S7, S7b, S8a, S8b →
**CP-A-sim1 v2**`.

P6. Main doc §4b row "Organic core layout": `CP-A-sim1 v2 (automatic gate, amendment 50: …;
amendment 51: …;` gains `amendment 52: market by trade, G1b report-only, plausibility gates G6;`.

## Impact table

| Consumer | Decision | Why |
|---|---|---|
| Rules: "The centre is not given" | UNAFFECTED | origin stays a reported measure; G1b report-only strengthens it |
| Rules: "No placement rule on top" | UNAFFECTED | trade is a mechanism; the lord's charter utility is an actor desire, logged |
| Rules: "No numeric gates, except CP-A-sim1" | UNAFFECTED | G6 is part of CP-A-sim1 |
| Wave 2 "Emergent market, defined" | UPDATE (P1) | meaning of the market's driver changes |
| Wave 2 "Terrain's role": view never feeds market | UNAFFECTED | trade score has no view term |
| Model: Routes "market placed by the sim" | UPDATE (P2) | |
| Model: Classes "budget" | UNAFFECTED, consumed | band budgets now also feed trade demand |
| S6a3 route traffic (routes grow from trips) | UNAFFECTED | routes still form from footfall; only the market score changes |
| S6b1 hysteresis, S6b1b 3-generation damping | UNAFFECTED, reused | S8a applies them to the trade score |
| S6b1b per-kind flow | UNAFFECTED | stays a report |
| S6b2 land value, views | UNAFFECTED | |
| Gate table G1a, G1c, G2–G5 | UNAFFECTED | |
| Gate table G1b | UPDATE (P3) | |
| Pass rule | UPDATE (P4) | |
| Fail rule | UNAFFECTED | strategy review, no fix cards |
| S7 card | UNAFFECTED (WIP stays as record) | finished by S7b |
| Wave outline (stage 2–4) | UNAFFECTED | |
| Main doc §4b row, §10 wave list | UPDATE (P5, P6) | |

## Contradiction check

- P1 vs "No placement rule on top": the trade score is evaluated over route cells from simulated
  actors' goods and money; no term reads the origin, entries' centroid or crossing geometry as a
  location. Consistent.
- P1 vs S6a3: routes still grow from footfall, the market from trade; routes feed the trade
  travel cost. The market's own trips are excluded from its score (P1) but still shape routes. No
  cycle in the definition.
- G6a uses "urban parcels" and "hardened route cell", both already produced by the sim (S6a3,
  S1). G6b "first snapshot with an urban core" exists for every site (already-urban sites start
  with one). Consistent.
- Pass rule: G1b removed from the pass list, kept as report. No other rule refers to G1b. Clean.

## Invariant ledger

| Value | Invariant | Note |
|---|---|---|
| G6a ≥ 0.8 of seeds, 24 m | a market is on the main traffic: 3 route cells is the dilation width S6a3 uses; 8 of 10 seeds matches the site-level 8 of 11 bar | gate contract |
| G6b ≤ 150 m | the seat adjoins the town: G1b's own scale; a castle beside the town wall passes, a seat on a hill 1 km off fails | gate contract |
| G6c ≥ 1.5 | density must fall from core to the 400–800 m ring; historic cores run 2–5× their suburbs (cal-2) | gate contract |
| trader supply weights, band spending, travel decay, toll utility | from docs/research (band budgets cal §6) with [F]/[P]/[R]/[I]/[proxy] tags; never to Alexey | S8a sets them, DECISIONS lines |

## Re-issue list

### S7b — finish S7 under the revised gate (continuation, amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S7 WIP (a258a72) · Amendment 52
Goal: S7's dev and pool gate tables for the foot-traffic model, scored by the revised gate, as the
record the trade model is compared with.
Read: this file (CP-A-sim1 v2 gate table and pass rule); FINDINGS.md `## S6b2`; src/gate.jl;
`git show a258a72 --stat` (S7 WIP: params retune of density max 1800–1930, G2 per amendment 51,
`S_SITEDIR` env override for the pool; out/S7/{base,f1,pool,pool2}).
Do:
- In src/gate.jl: G1b report-only; G6a, G6b, G6c as the table states; pass rule as stated.
- Re-score out/S7's frozen-params run if its outputs carry what G6 needs; else re-run dev (11 sites)
  and pool (4) with the frozen params, in site batches, each a foreground command ≤ 10 min.
- Second dev run for determinism (the WIP only repeated the pool); identical gate files.
- FINDINGS.md `## S7` (S7 + S7b): constants changed by the retune, dev vs pool gate tables, set 56
  G2 per amendment 51 beside it. No renders.
Files: code ≤ 2 (`src/gate.jl`, a run script if needed), out/S7/, FINDINGS.md.
Done-check: both gate tables under the revised gate; two dev runs identical.
Reports: dev vs pool pass counts per gate; G6a–c per site.
Hand back ≤ 10 lines. Commit `M2: spike society S7b`.

### S8a — a market that follows trade (amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S7b · Amendment 52
Goal: the market sits where traders' goods meet households' spending, not where footfall peaks.
Read: this file (Rules; Wave 2 rules: Emergent market); FINDINGS.md `## S6b1b`, `## S7`;
docs/research/sim-society-calibration.md §6 (band budgets); src/actors.jl; src/traffic.jl
(`tstep!`, read only).
Do:
- New `src/trade.jl`: per generation, trader supply enters at entries and crossings (weights by
  road class and water access, scaled with population); household demand = band spending per
  household (tagged params). Trade at a route cell = supply reaching it × demand reaching it, each
  decayed by route travel cost (choose a gravity/Huff form; one DECISIONS line). The market's own
  trips and the manor/church trips are not inputs.
- At the charter date the lord may add a toll/charter utility for a site on his land (logged with
  its utilities, as actors.jl logs choices). After that, trade decides moves, with S6b1b's
  hysteresis and 3-generation damping.
- Ludlow and Prachatice, 20 seeds, as S6b1b; renders seeds 1–2 at 1850, look at each once.
- Report beside S6b1b: market offset (report only), G6a share, moves; supply and demand share at
  the market.
Files: code ≤ 2 (`src/trade.jl`, `src/actors.jl` wiring), params.toml `[trade]`, out/S8a/, FINDINGS.md.
Done-check: two runs identical; connectivity 20/20; ≤ 10 min per run.
Reports: as the last Do bullet; constants with tags.
Hand back ≤ 10 lines. Commit `M2: spike society S8a`.

### S8b — gate run on the trade market, with the pool report (amendment 52)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: S8a · Amendment 52
Goal: the CP-A-sim1 v2 result on the trade model.
Read: this file (gate table, pass rule); FINDINGS.md `## S7`, `## S8a`.
Do:
- One retune within research ranges (no new mechanism), then freeze params.toml.
- Gate (revised) on 11 development sites, 10 seeds; then the 4 pool sites with frozen params
  (`S_SITEDIR`), same gate. Site batches, each a foreground command ≤ 10 min.
- Render 3 sites (one per country) at 1300, 1600, 1850 for the orchestrator's own check.
- Report beside S7's foot-traffic tables.
Files: params.toml, out/S8b/, FINDINGS.md (no code unless a run script).
Done-check: both gate tables; two dev runs identical.
Reports: dev vs pool gate tables beside S7; constants changed.
Hand back ≤ 10 lines. Commit `M2: spike society S8b`.

## Downstream contracts

None: no other milestone doc's Section 0 restates the society spike's gate or market rule.

## Open questions

None. Calibration of the trade terms goes to S8a's tagged params (Alexey's calibration rule).
