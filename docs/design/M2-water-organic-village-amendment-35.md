---
doc: M2-water-organic-village
amendment: 35
date: 2026-12-15
kind: strategy-review
status: decided (Alexey 2026-12-15: fix the plot and building layer first on real OSM streets; landmarks and reserved land are lineup inputs; B2 ceiling test included); awaiting approval of the text
ready-to-apply: false
components: [plot and building layer (households, plots, buildings; spike spikes/M2/oracle), organic core layout (parked)]
trigger: CP-A-M2-1 (O1 blind lineup, f9e5044) failed 2026-12-15. Alexey named all 5 generated panels, including our plots on real streets. His reason: "buildings".
evidence:
  - spikes/M2/oracle/out/O1/key.json, pairs.png, lineup.png
  - docs/design/M2-progress.md, CP-A-M2-1 entry (c0e7947)
---
# M2 Amendment 35: strategy review after the oracle lineup

Phase 1b: the organic core layout has had amendments 29–34 since its last passed checkpoint. The
plot and building layer was last accepted at the buildings spike (2026-12-09, amendment 23). Since
then its product cards failed galleries cp5–cp7 and amendments 24–28 patched it, and O1 has now
failed it on real streets. No patch; this is a strategy review, and Alexey has chosen the option.

## Strategy review: plot and building layer

**Assumed:** amendment 34 assumed our plot and building layer (strip plots, households,
buildings; `spikes/M2/buildings` iteration 3, the basis of amendment 23) reads as real once the
streets are right, so the street fabric was the only thing in the way.

**Evidence against (O1 lineup):**

| Panel | Alexey (blind) | Key |
|---|---|---|
| A, E, G | real | R2 Ludlow, R3 Salisbury, R1 Alnwick: OSM streets and OSM buildings |
| D, F, H | generated, "okay-ish" | G2, G1, G3: the same OSM streets with our plots and buildings |
| B, C | generated, "wrong" | G4 W2c, G5 F3c: our streets with our plots and buildings |

- The pass rule (at most 2 of 5 generated panels named) failed with 5 of 5 named. The SPIKE.md branch
  "G1–G3 named on ≥ 2 of 3" holds: the plot and building layer is the blocker.
- Measured (real vs ours on the same streets, report-only):
  - median footprint 77–130 m² vs 39–48 m²;
  - building count in the crop 294 vs 2 065 (Ludlow), 618 vs 2 180 (Alnwick), 977 vs 2 809
    (Salisbury);
  - built cover of block land: 24–67% in the real towns (it differs a lot by town), 30–47% in ours;
  - our plots about 8 m wide and 11.5–14.5 m deep.
- Read from `pairs.png` (orchestrator):
  - Ours puts the same comb of small, evenly spaced rectangles along every edge, footpaths and
    castle-bailey paths included.
  - The real towns concentrate frontage on the main streets and leave back lanes and paths bare.
  - The real towns have large footprints: churches, halls, inns, deep rear ranges on the high
    streets, whole blocks filled in Salisbury's chequers.
  - The real towns leave open ground (castle, churchyards, gardens).
- The O1 adapter added to this: it gave every footway and service road houses, and it had no land use.
- Our streets made it worse ("wrong" against "okay-ish"), so the fabric is also off, as W2c showed.

**Cost so far:** amendments 23–28 and the 29x–33x product card series on this layer (now parked),
then O1.

**Options:**
1. **Fix the plot and building layer first, on real streets (chosen).** Hold real OSM street
   graphs fixed and change only which edges get frontage, the plots and the buildings. Judge each
   round with the blind lineup. The street fabric stays parked until this passes.
2. Take the agreed exit (amendment 34 D4) now and fix the buildings inside it. Every look would then
   judge two variables at once.
3. Extend O2 to streets and buildings together. This repeats the coupling of amendments 29–33.

**Recommendation and decision:** option 1 (Alexey, 2026-12-15). Every route, the D4 exit included,
needs a generated plot and building layer that passes, and real streets isolate it.

## Decisions (Alexey, 2026-12-15)
- D1. **Fix plots and buildings first, on real streets.** O2 (fragment synthesis) and all street
  fabric work wait for CP-A-M2-2. Amendment 34 D4 (authored or Claude-proposed skeleton as the agreed
  exit for streets) still stands.
- D2. **Landmarks and reserved land are lineup inputs.** Generated panels get the real town's
  non-house land (castle, churchyards, cemeteries, parks, gardens, water, marketplace) as reserved
  land, and its landmark footprints (places of worship, castle, market or town hall) drawn from OSM.
  Real and generated panels get both in the same way. The product places these itself (§6.5.6,
  §6.5.4), so the lineup judges only ordinary plots and houses.
- D3. **B2 ceiling test.** Besides our rule-based layer (B1), B2 pastes real building runs from
  *other* towns' OSM onto each window's frontages (leave-one-town-out). It is diagnostic and
  spike-only: amendment 34 D2 holds, and whether OSM-derived data may ship is decided only if it
  ever matters.
- D4. **The blind lineup decides** this spike, as amendment 34 D3 set for fabric spikes. Numbers
  are report-only. Hard validity stays: no broken geometry, buildings inside plots, no building on
  reserved land, deterministic output.
- D5. **Calibration sets.** Alnwick and Ludlow are exemplars: rules may be fitted to their
  measurements. Salisbury and York, plus up to two extra towns B0 may fetch, are held out. Every
  sheet has at least 2 generated panels from held-out towns.

## Patches

P1. **§4b table** (row "Organic core layout"): Status `JUDGED: spike running` → `JUDGED: parked`. Proof
→ `spikes/M2/oracle/SPIKE.md (O1 failed at CP-A-M2-1 on the plot layer, amendment 35; O2 outline
waits for CP-A-M2-2)`. Checkpoint → `CP-A-M2-2, then O2 lineup`.

P2. **§4b table**: add a row:
`| Plot and building layer (frontage choice, plots, household buildings) | JUDGED: spike running |
spikes/M2/oracle/SPIKE.md (B0 harness and measurements; B1 rule-based layer; B2 ceiling) |
CP-A-M2-2 (blind lineups B1, B2) | Alnwick, Ludlow (exemplars); Salisbury, York (+ ≤ 2 fetched,
held out) |`

P3. **§4b paragraph** "Until CP-A-M2-1, no build card for the organic core layout is dispatched." →
"Until CP-A-M2-2, no build card for the organic core layout or the plot and building layer is
dispatched."

P4. **Doc header:** append `[35](M2-water-organic-village-amendment-35.md) (2026-12-15, strategy
review after the O1 lineup failed on buildings: plot and building layer first on real streets,
spike cards B0–B2, CP-A-M2-2; approved, folded in)`.

P5. **spikes/M2/oracle/SPIKE.md:**
- Status line → `Amendment 35 (2026-12-15): O1 done, CP-A-M2-1 failed on the plot layer. Cards B0,
  then B1 and B2; CP-A-M2-2. O2 is parked.`
- After the CP-A-M2-1 block, add `Result 2026-12-15: G1–G3 all named → plot/building layer is the
  blocker (amendment 35).`
- Lineup protocol: add a rule: real and generated panels on one sheet show different windows (area
  overlap ≤ 30%). Landmarks and reserved land follow amendment 35 D2.
- Add the section "Plot and building spike (amendment 35)" with cards B0, B1, B2 and CP-A-M2-2
  below.
- O2 outline: prefix `Parked until CP-A-M2-2 passes; O2 then uses the accepted plot layer instead
  of O1's.`

P6. **docs/design/README.md**, M2 row: append `; 35 (2026-12-15): O1 lineup failed on buildings →
plot and building layer first on real streets, cards B0–B2, CP-A-M2-2; O2 parked`.

### Section for SPIKE.md (P5)

```
## Plot and building spike (amendment 35)

Real OSM street graphs are held fixed. Only the plot and building layer changes: which street
edges get frontage, plots, and buildings. OSM geometry stays in gitignored `scratch/`. Rendered
PNGs carry "© OpenStreetMap contributors". Card order: B0, then B1 and B2 (parallel-ok after B0),
then CP-A-M2-2.

### B0 — harness v2: reserved land, landmarks, windows, measurements

agent: spike-runner · model: sonnet · parallel-ok: no
Goal: a lineup harness that judges only ordinary plots and houses, plus measured targets from the
exemplar towns.
Read: this file (lineup protocol, O1, this section); `out/O1/FINDINGS.md`; the files you edit.
Do:
- Reserved land and landmarks (amendment 35 D2): from the OSM extracts, take castle, place of
  worship, churchyard/cemetery, park/garden, water and marketplace areas as reserved land. Take
  landmark footprints (places of worship, castle, market or town hall) as given buildings. Both
  are drawn the same way in real and generated panels. Generated houses never fall on reserved land.
- Street edges keep their OSM class (primary … residential, service, footway, path) as data. The
  adapter no longer turns footways and service roads into lanes with houses; each candidate decides
  which edges get frontage.
- Window catalogue (`out/B0/windows.json`): 600 × 600 m windows in Alnwick, Ludlow, Salisbury and
  York, mostly in or touching the historic core. Each window is labelled `real` (6 windows, 3 per
  sheet, none reused across sheets) or `gen` (5 windows, shared by B1 and B2). A real window and a
  gen window on one sheet overlap ≤ 30% by area. At least 2 gen windows come from held-out towns.
  If the extracts are too small, fetch at most two more held-out towns (suggested: Shrewsbury,
  Stamford) through Overpass into `scratch/osm-ref/`, and record the query.
- Measure the real OSM buildings of the exemplar towns (Alnwick, Ludlow) into `out/B0/targets.json`.
  Per street class and per demand rank (graph distance to the marketplace, or edge betweenness):
  share of edge length with a building within 5 m; built depth from the frontage; footprint area
  quantiles (p10, p50, p90, p99); share of plots with a rear range; built cover of block interiors;
  share of corners built on both faces; share of edges with no frontage. Same table for held-out
  towns, report-only.
- `lineup.py` takes a candidate id and a sheet seed, renders reserved land and landmarks, writes
  `out/<card>/lineup.png`, `key.json` and `pairs.png`. Re-render O1's panels with the v2 harness as
  `out/B0/o1-v2.png` (unshuffled, for the record; not shown to Alexey).
Files: code ≤ 4 (`oracle.ts`, `osm_to_graph.py`, `lineup.py`, `measure.py`), plus FINDINGS.md and REPORT.md.
Done-check: windows.json meets the overlap and held-out rules; targets.json exists for both exemplar
towns; two runs give identical md5 for targets.json and o1-v2.png; no generated house on reserved
land in o1-v2 (count reported, must be 0).
Reports: window list (town, centre, real/gen); targets table; reserved and landmark area per window;
anything fetched.
Hand back ≤ 15 lines. Commit: code, `out/B0/*.json`, `o1-v2.png`, FINDINGS.md, REPORT.md section B0
(`M2: spike oracle B0`).

### B1 — rule-based frontage, plots and buildings

agent: spike-runner · model: sonnet · parallel-ok: yes (with B2, after B0)
Goal: our own plot and building layer whose generated panels pass the blind lineup.
Read: this file (lineup protocol, B0, B1); `out/B0/FINDINGS.md` and `targets.json`; `spikes/M2/buildings`
entry points you call (only those files).
Do:
- Frontage demand: rank street edges by demand (B0's measure). Edges below a cut get no plots; they
  are backs, paths and side walls. The cut is fitted per class to the exemplars' no-frontage share.
- Plots: on high-demand frontages, burgage strips run back to the block's spine or back lane. Widths
  and depths come from the exemplar targets. Lower-demand edges get shallower or detached plots.
  Neighbouring plots amalgamate into wide plots (inns, merchant houses) at the exemplar rate.
- Buildings: one footprint per plot, a main range along the frontage merged with a rear range
  (union polygon). Footprint areas follow the exemplar quantiles, tail included. No separate
  outbuilding below the exemplar p10 area. Frontage is continuous on top-rank streets and wraps
  corners; set back or detached on low-rank streets.
- Fit only to Alnwick and Ludlow targets. Render the B1 sheet: 3 real windows + 5 gen windows,
  sheet seed fixed, key to `out/B1/key.json`.
Files: code ≤ 4 (`b1.ts` plus at most 3 helpers), plus FINDINGS.md and REPORT.md section B1.
Done-check: lineup.png, key.json, pairs.png exist; two runs give identical md5; hard validity (amendment
35 D4) reported 0 violations; time per panel ≤ 30 s.
Reports: per panel, B0's measures next to the exemplar targets (in key.json only, not in FINDINGS);
rules and fitted constants; time per panel.
Hand back ≤ 15 lines. Do NOT say which panel is which. Commit `M2: spike oracle B1`.

### B2 — ceiling: pasted real building runs (diagnostic, spike-only)

agent: spike-runner · model: sonnet · parallel-ok: yes (with B1, after B0)
Goal: tell "our building shapes are wrong" apart from "the choice of which edges get houses is
wrong". This is a ceiling, not a product candidate.
Read: this file (lineup protocol, B0, B2); `out/B0/FINDINGS.md` and `targets.json`; the harness files
you call.
Do:
- Cut a catalogue of frontage runs from the OSM buildings of every town except the window's own
  (leave-one-town-out). A run is 20–60 m of frontage with its buildings back to the block depth,
  labelled by street class, demand rank and available block depth.
- For each frontage in a gen window, choose which edges get runs by B0's measured no-frontage share
  per class and rank (the same rule family B1 uses). Paste matching runs: rigid placement along the
  edge, clip to the block, drop overlaps, nothing on reserved land.
- Render the B2 sheet: its own 3 real windows (not B1's) + the 5 gen windows, a different sheet seed;
  key to `out/B2/key.json`. Pasted geometry stays in `scratch/`; only PNGs are committed.
Files: code ≤ 4 (`b2.ts` or `b2.py` plus at most 3 helpers), plus FINDINGS.md and REPORT.md section B2.
Done-check: as B1, plus no run placed in its own town (checked and reported).
Reports: catalogue size per town and class; share of frontage left empty for lack of a match; time per panel.
Hand back ≤ 15 lines. Do NOT say which panel is which. Commit `M2: spike oracle B2`.

**CP-A-M2-2 (blind lineups B1, B2) — Alexey.** The orchestrator shows the B1 sheet, records the
answers, then shows the B2 sheet, records the answers, and only then opens the keys. Pass per sheet:
at most 2 of the 5 generated panels named, or a real panel named as generated.
- B1 passes → the plot and building approach is accepted. Next: a wave expansion that rebuilds the
  product plot and building layer on B1's rules, and O2 (or the D4 exit) re-planned on top of it.
- B1 fails, B2 passes → shapes from real examples work and our rules fall short. One B1 fix card
  (B1b) guided by B2's diagnostics, then a lineup. A second failure goes to a strategy review, where
  example-based buildings (and their ODbL question) are an option.
- Both fail → the gap is in which land and edges get houses, or in the lineup itself (renderer,
  modern buildings in the real panels). Strategy review; no fix card.
- A real panel named as generated on either sheet is reported as a sign the lineup is not
  discriminating.
```

## Impact

| Consumer | Resolution |
|---|---|
| §4b organic core layout row | UPDATE: P1 (parked, waits for CP-A-M2-2) |
| §4b component list | UPDATE: P2 (new JUDGED row for the plot and building layer) |
| §4b "Until CP-A-M2-1" paragraph | UPDATE: P3 |
| §4b exit note (amendment 34 D4) | UNAFFECTED: still the exit for streets; D1 restates it |
| oracle SPIKE.md status, CP-A-M2-1 result, lineup protocol, O2 outline | UPDATE: P5 |
| Amendment 34 D3 (lineup decides fabric spikes) | UNAFFECTED: D4 here applies the same rule to this spike |
| Amendment 34 D2 (OSM fragments spike-only) | UNAFFECTED: B2 stays inside it (D3 here) |
| §6.5.1 product plot and building contracts (amendments 23–28) | UNAFFECTED for now: no product code changes; replaced by a wave expansion only if B1 passes |
| §13 cover ranges 35–50% / 20–35% (amendments 21, 23) | UNAFFECTED for now: B0 measures report-only; a conflict is resolved at the wave expansion |
| §10 parked land-first queue (31a5–33h) | UNAFFECTED: stays parked |
| `spikes/M2/buildings` | UNAFFECTED: B1 may call it; O1's result must stay reproducible, so B1 doesn't edit it in place |
| docs/design/README.md M2 row | UPDATE: P6 |
| Downstream docs (M3a Section 0) | UNAFFECTED: no contract change |

## Contradiction check

- D2 (landmarks as inputs) against the lineup rule "one renderer, nothing that differs by source":
  consistent, because reserved land and landmarks are drawn the same way in real and generated panels.
- D5 (held-out towns) against B2's leave-one-town-out: B2 may paste exemplar *and* held-out towns'
  runs into another town. That is acceptable because B2 is a ceiling, not a fitted rule. B1 fits
  only to exemplars. No conflict.
- Two sheets at CP-A-M2-2 against blindness: the real windows differ between sheets and the B1
  answers are recorded before the B2 sheet is shown. The shared gen windows can make B2's panels
  look familiar; that bias is against B2, the ceiling, so it is conservative.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| Lineup pass: ≤ 2 of 5 named per sheet | Guessing cannot pass by chance; unchanged from amendment 34 | Alexey against the key |
| Real/gen window overlap ≤ 30% | No panel pair shows the same streets, so the viewer can't compare pairs | B0 reports overlaps |
| ≥ 2 held-out gen panels per sheet | A rule fitted to the exemplars must also work on towns it wasn't fitted to | B0 window list |
| Frontage cut, plot sizes, footprint quantiles | Taken from the exemplar measurements in targets.json, not guessed | B1 reports fitted values next to targets |
| B2 run length 20–60 m | Long enough to carry a plot rhythm, short enough to fit most frontages | B2 reports the empty-frontage share |

## Re-issue list
- NEW: **B0** (spike-runner, sonnet), alone.
- NEW: **B1** and **B2** (spike-runner, sonnet), after B0, parallel-ok.
- Then CP-A-M2-2. O2 stays parked. No product-code cards; the parked queue stays parked.

## Downstream contracts
None.

## Open questions
None blocking B0.
