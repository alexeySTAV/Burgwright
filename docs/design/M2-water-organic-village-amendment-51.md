---
doc: M2-water-organic-village
amendment: 51
date: 2026-12-17
kind: strategy check outcome (decided by Alexey at the S5 kill) + batched gate finding
status: approved (Alexey 2026-12-17), folded
ready-to-apply: true
components: [organic core layout (spikes/M2/society)]
inputs: S5 (a006ffa) kill hit; S4 FINDINGS (G2 cap finding); Alexey 2026-12-17: option A + views
---

# M2 amendment 51: terrain as cost and desire, not as locator; views for the rich; G2 without the cap exemption

**Strategy check (Phase 1b).** The organic core layout has three earlier amendments (48, 49, 50)
since its last passed checkpoint, so it is past the threshold. S5's card already said what happens
at its kill ("the wave continues without terrain only by Alexey's decision"), and Alexey made that
call: **option A**. So this amendment is the owner's decision, not a new patch round. If CP-A-sim1 v2
fails, the existing fail rule applies: a strategy review with blind reviewers, and no fix cards.

**Evidence.** In S5, terrain-only scoring put the argmax within 300 m of the market on at most 5/11
sites (the kill is < 7/11 under every weighting). The entries' centroid null got 10/11 and the
nearest crossing 7/11. So the location is in the inputs, and the sim drifted away from it. Terrain
doesn't add location information at the scale of a market.

## Change set
1. **Terrain's role** (changed invariant, cross-cutting). No terrain site score or location
   predictor enters the sim. Terrain enters only as:
   (a) cost: route movement cost from slope, building cost on slope, flood risk on low ground;
   (b) actor desires, each choice logged with its utilities (lord: defensible and dry; church: dry
   and prominent);
   (c) **view amenity** (Alexey): from the era that research gives, the view from a cell is a
   desire term in the land value seen by the upper wealth bands. It is a class desire that competes
   with the others, not a placement formula. It never feeds the market or the nuclei.
2. **New research card S-R3** (additive): view amenity by class, era and country, giving the
   weights as tagged params (calibration never goes to Alexey).
3. **G2 without the cap exemption** (changed protocol, the finding batched from S4). In set 56, a
   box-capped site counted as a G2 pass, which made 10 of its 11 passes. Under the new rule, the
   households that overflow the box are converted to area at the site's own 1930 gross density and
   added to the urban area. Every site is evaluable, with no exemption. This is stricter, not a
   relaxation.
4. S6a's `depends: S5 (passed)` → `S5 (done; amendment 51)`.

## Patches

### P1 — SPIKE.md, Wave 2 "Rules added", after the "Terrain-only diagnostics" bullet, add:
```
- **Terrain's role (amendment 51, after the S5 kill):** no terrain site score or location
  predictor enters the sim. Terrain enters only as (a) cost: route movement, building on slope,
  flood risk; (b) actor desires with logged utilities; (c) view amenity: a land-value desire
  term of the upper wealth bands from the onset era S-R3 gives, competing with the other
  desires. The view never feeds the market or the nuclei. The view measure is computed at
  ≥ 90 m scale (the DEM is a 30 m DSM with modern buildings and trees), from terrain and water
  only, never from the frame origin.
```

### P2 — SPIKE.md, S5 card, append after the Kill line:
```
**Result (a006ffa):** kill hit (best weighting 5/11 ≤ 300 m). Alexey 2026-12-17: continue
without terrain as a locator (amendment 51).
```

### P3 — SPIKE.md, S6a header: `depends: S5 (passed)` → `depends: S5 (done; amendment 51)`.

### P4 — SPIKE.md, new card before S6b:
```
### S-R3 — view amenity by class and era (research)

agent: researcher · model: sonnet · parallel-ok: yes (with S6a) · depends: — · Amendment 51
Goal: tagged values for a view-amenity desire term, by wealth band, era and country.
Read: this file (Rules, Terrain's role); docs/research/sim-society-calibration.md §6 (bands);
docs/research/thirdparty/ full texts first, then the web.
Do:
- When views began to attract wealthy households (onset era per country: England, Bohemia,
  German-speaking lands), with dated examples of villa or terrace siting by view.
- Magnitude: price or rent premium for a view (historic where possible, hedonic studies as a
  [proxy]), and which bands show it.
- What "a view" meant then (over water, over open country, from a slope or crest), stated as a
  measure computable from terrain and water at ≥ 90 m scale.
Files: docs/research/sim-view-amenity.md.
Done-check: onset era per country, a premium range per band, a measure definition; every
value tagged [F]/[P]/[R]/[I]/[proxy] with sources.
Reports: onset per country; premium range; bands affected.
Hand back ≤ 10 lines. Commit `M2: research view amenity` (orchestrator commits if the agent can't).
```

### P5 — SPIKE.md, S6b, replace the header, Read and Do lines:
```
agent: spike-runner · model: sonnet · parallel-ok: no · depends: S6a, S-R3 · Amendments 50, 51
Goal: manor, church and market come from actors and traffic, and the market can move.
Read: this file (Rules: emergent market, Terrain's role); S6a FINDINGS.md;
docs/research/sim-view-amenity.md; src/landvalue.jl, src/society.jl.
Do:
- Lord and church choose their sites by stated desires over terrain (defensible, dry, near water or
  crossing); each choice logged with its utilities. Remove `choose_market`.
- Market = the through-traffic maximum among route cells, re-evaluated each generation; it moves only
  if a new peak exceeds the current one by a hysteresis factor (params, tagged); moves logged.
- Land value adds an agglomeration term from built mass (households within route distance), so growth
  follows the town; terrain enters as building cost on slope and flood risk (params, tagged).
- View amenity per Terrain's role: measure and per-band, per-era weights from S-R3 in params.toml;
  report per site the share of top-band households on cells in the top view decile, per era.
- All 11 sites, 10 seeds; gate v2 (with the amendment 51 G2).
```
(Files, Done-check, Hand back unchanged. Reports gains: "top-band view share per era".)

### P6 — SPIKE.md, S7, Read and Files:
`Read: this file; S6b FINDINGS.md.` → `Read: this file; S6b FINDINGS.md; src/gate.jl (G2 only).`
`Files: code ≤ 1 (`params.toml` only, plus a run script if needed)` →
`Files: code ≤ 2 (`params.toml`, `src/gate.jl` G2 only, plus a run script if needed)`; add a Do
bullet first: `- G2 per amendment 51 in src/gate.jl (no cap exemption); re-score set 56 with it
and report beside the new run.`

### P7 — SPIKE.md, gate table, G2 row:
`| G2 size | gross urban area 1930 / `built_extent_1930.area_m2` | 0.5–2.0 (box-capped sites reported, not failed) |`
→
`| G2 size | (gross urban area 1930 + overflow households × the site's 1930 gross m² per household) / `built_extent_1930.area_m2` | 0.5–2.0, every site evaluable; overflow share reported (amendment 51) |`

### P8 — main doc, header Amendments line, append:
`[51](M2-water-organic-village-amendment-51.md) (2026-12-17, S5 kill: terrain as cost, actor desire and view amenity, not as locator; S-R3; G2 without cap exemption; approved, folded in).`

### P9 — main doc §4b row "Organic core layout", Checkpoint cell: after `amendment 50: terrain + co-evolution` add `; amendment 51: terrain as cost and desire only after the S5 kill`.

### P10 — main doc §10 society wave text: `Wave 2 (amendment 50): S4, S-DEM, S5, S6a, S6b, S7` →
`Wave 2 (amendment 50, 51): S4, S-DEM, S5, S6a, S-R3, S6b, S7`.

## Impact table

| Consumer | Resolution |
|---|---|
| SPIKE.md Rules for every card: "no placement rule on top of the sim" | UNAFFECTED: the view is a band desire in land value; it places nothing. |
| SPIKE.md Model (stage 1): "site terrain-free frame" | UNAFFECTED: stage 1 text records the S0–S3 model; Wave 2 rules supersede it, as amendment 50 left it. |
| Wave 2 rule "Terrain-only diagnostics never fed back" | UNAFFECTED, strengthened by P1. |
| S5 card | UPDATE (P2), record only. |
| S6a (movement cost from slope) | UNAFFECTED in content (cost is allowed by P1); depends UPDATE (P3). |
| S6b (actor desires, land value) | UPDATE (P5). |
| S7 (files cap, gate) | UPDATE (P6). |
| Gate table G2 and the pass rule "G2 on ≥ 8 of 11" | UPDATE (P7); pass rule unchanged and now counts all 11 sites. |
| Gate G1a/G1b (market location) | UNAFFECTED: P1 forbids the view in market or nuclei. |
| Gate G4 social gradient (top band within 150 m of market) | UNAFFECTED as a definition; **finding risk**: view-seeking top bands in later eras pull away from the market. G4 is measured at 1850, so S6b reports the view share per era to separate the two effects. |
| §4b row, §10 wave text, header | UPDATE (P8–P10). |
| M2 FR-85 / product terrain (TS) | UNAFFECTED: spike-only; the product port comes in stage 4. |

## Contradiction check
- P1 (no terrain locator) vs S6b's actor siting over terrain: consistent. Actors choose by their
  own logged desires, which amendment 50 allowed. No cell-wide site score is computed or summed.
- View desire vs "the sim never reads the origin": the measure uses terrain and water only (P1).
- G2 (every site evaluable) vs the pass rule (≥ 8 of 11): consistent; no denominator changes.
- G4 vs the view desire: possible tension, measured (S6b report), not resolved by rule. If G4
  fails while the view share rises, that's a finding for CP-A-sim1 v2, not a gate change.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| view measure scale | ≥ 3 DEM pixels (≥ 90 m), so a single DSM building or tree can't create a view | S6b logs the measure's scale |
| view onset era, band weights | from S-R3, tagged; zero before onset; never above the band's market-frontage desire unless the source says so | S-R3 sources; S6b reports the top-band view share per era |
| slope building cost, flood risk | monotone (steeper or lower costs more); tagged or [proxy] | S6b params.toml tags |
| G2 overflow conversion | uses the site's own 1930 gross m²/household, no global constant | S7 reports the overflow share per site |

## Re-issue list
- **NEW** S-R3 (researcher), may run now, parallel with S6a.
- **CHANGED** S6a (depends line only; may run now), S6b (P5), S7 (P6, P7).
- No DELTA cards: nothing in S6a–S7 is implemented. No re-pins.

## Downstream contracts
None. The spike is internal to M2; no other doc's Section 0 restates it.

## Open questions
None for Alexey. View weights go to S-R3 (calibration autonomy).
