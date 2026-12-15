# Spike M2/oracle: is the street graph the blocker? Then fragment synthesis

Amendment 34 (Alexey, 2026-12-15). Amendment 35 (2026-12-15): O1 done, CP-A-M2-1 failed on the plot layer. Cards B0,
then B1 and B2; CP-A-M2-2. Amendment 36 (2026-12-16): CP-A-M2-2 passed on B1, B2 dropped. Cards S1
and R1 (parallel-ok); CP-A-M2-3. O2 only if S1 fails.

## Why

Six fabric approaches failed the look test (see `docs/research/fabric-red-team.md` Phase 1 for the
common cause). None was ever checked against an oracle: our plot and building layer run on a
**real** street graph. O1 does that. If ours on real streets reads as real, only the street fabric
is wrong (→ O2). If it is picked out, the plot/building layer is the blocker and fabric spikes pause.

## Rules for this spike
- Throwaway code under `spikes/M2/oracle/`; no product code changes, no new dependencies.
- OSM data stays in `scratch/osm-ref/` (Alnwick, Ludlow, Salisbury, York `.osm`); never commit OSM
  geometry. Rendered PNGs may be committed and carry "© OpenStreetMap contributors" in a corner.
- Numeric metrics are report-only (amendment 34 D3). Hard validity stays: planar graph, no broken
  geometry, deterministic output.

## Blind lineup protocol (CP-A-M2-1 and every later fabric card)
- 8 panels: 3 real crops and 5 generated, shuffled with a fixed seed, labelled A–H only.
- One renderer for all: same styles, line weights, colours, scale bar; buildings drawn; no titles,
  legends or artefacts that differ by source.
- Each panel is a 600 × 600 m crop taken inside a larger area, so no disc edge or rim street shows.
- The key goes to `out/<card>/key.json`, never into the sheet or FINDINGS.md. The orchestrator
  shows Alexey the sheet only and records his answers before opening the key.
- Pass: Alexey names at most 2 of the 5 generated panels as generated, or names a real one as
  generated at least once.
- Real and generated panels on one sheet show different windows (area overlap ≤ 30%). Reserved
  land and landmark footprints are inputs drawn the same way in every panel (amendment 35 D2).

## O1 — oracle: our plots and buildings on real streets

agent: spike-runner · model: sonnet · parallel-ok: no
Goal: an 8-panel blind lineup that separates "the plot/building layer is wrong" from "the street
fabric is wrong".
Read: this file; `docs/research/fabric-red-team.md` §"Option 0" only; `spikes/M2/buildings/SPIKE.md`
and its REPORT.md summary; the entry points of whatever plot/building code you call (only those files).
Do:
- Convert the street and path ways of Alnwick, Ludlow and Salisbury (`scratch/osm-ref/*.osm`, roads,
  lanes, footways inside the crop plus a 150 m margin) into the street-graph input of our plot and
  building layer. Prefer the product organic core's plot and building pass (series strip plots,
  households, buildings; amendment 23) if it accepts an external street graph through a spike-side
  adapter without product edits; else the `spikes/M2/buildings` code. Record which, and what the
  adapter had to invent (market, routes, water, land value).
- Render 8 panels with one renderer (lineup rules above): real crops R1–R3 = OSM streets and OSM
  buildings of Alnwick, Ludlow, Salisbury centres; generated G1–G3 = ours on those same OSM streets;
  G4 = ours on W2c town-s0 streets (`spikes/M2/wfc-fabric/out/W2c`); G5 = ours on F3c town-s0
  streets (`spikes/M2/frontage-first/out/F3c` or its graph JSON).
- Shuffle with a fixed seed, write `out/O1/lineup.png` (one sheet, ≤ 2400 px wide) and
  `out/O1/key.json`. Also an unblinded `out/O1/pairs.png` (R_i next to G_i) for after the judgement.
- Report-only numbers per panel: built cover, plot count, median plot width and depth, share of
  street length with no fronting plot.
Files: ≤ 4 (`oracle.ts`, `osm_to_graph.py`, `lineup.py`, `FINDINGS.md`).
Done-check: lineup.png and key.json exist; two runs give byte-identical key.json and PNG md5; all
8 panels drawn with the same style; FINDINGS.md states the plot-code choice and adapter inventions.
Reports: the report-only table; the stack used; anything the adapter invented; time per panel.
Hand back ≤ 15 lines. Do NOT describe which panel is which in the hand-back or FINDINGS.md.
Commit: scripts, `out/O1/*.png`, `key.json`, FINDINGS.md, REPORT.md section O1 (`M2: spike oracle O1`).

**CP-A-M2-1 (O1 lineup) — Alexey.** Alexey names the panels he believes are generated. Then:
- G1–G3 (ours on real streets) named as generated on ≥ 2 of 3 → the plot/building layer is the
  blocker; fabric spikes pause; a strategy review of the plot layer follows.
- otherwise → O2 is written in full and dispatched.
G4/G5 are controls: if they pass as real, the lineup itself is not discriminating; report that.

Result 2026-12-15: G1–G3 all named → plot/building layer is the blocker (amendment 35).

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

Result 2026-12-16 (amendment 36): B1 PASS (1 of 5 generated named; real Alnwick-1 named as
generated), B2 FAIL (5 of 5; too sparse). B1 accepted; B2 dropped.

## Streets under B1 (amendment 36)

Card order: S1 and R1 (parallel-ok), then CP-A-M2-3.

### S1 — B1 on our generated streets: blind lineup

agent: spike-runner · model: sonnet · parallel-ok: yes (with R1)
Goal: tell whether our street generation reads as real once the buildings are B1's.
Read: this file (lineup protocol, B0, B1, this section); `out/B1/FINDINGS.md`; the entry points of
`b1.ts`, `lineup.py` and `oracle.ts` you call; `gen()` in `test/sweep.ts` (only its signature and
result shape).
Do:
- Gen panels (5): 3 from the product generator via `gen()` (`town` s0, `walled-town` s0 or the
  closest walled preset, `river-town` s0), 1 on W2c town-s0 streets (`spikes/M2/wfc-fabric/out/W2c`),
  1 on F3c town-s0 streets (`spikes/M2/frontage-first/out/F3c`). Take 600 × 600 m windows over each
  core. If a town is smaller than the window, use the largest seed or preset whose built area covers
  it, and report the choice.
- Adapter: turn each graph into B1's input. Street kinds map to B1's OSM classes, the market is the
  demand origin, and the generator's own market, church, castle, churchyard, water and wall land
  become reserved land and landmarks, drawn as in B0. Report the class mapping and anything B1 needs
  that the graph lacks. This is the street interface the product wave will consume.
- Run B1 unchanged (same constants; no refit to our streets). Render the S1 sheet: 3 real windows
  not shown on the B1 or B2 sheets if B0's catalogue has them, otherwise B1's real windows
  (reported), plus the 5 gen panels, a new sheet seed, key to `out/S1/key.json`.
Files: code ≤ 4 (`s1_adapter.ts` plus at most 2 helpers; `lineup.py` only if a flag is needed),
plus FINDINGS.md and REPORT.md section S1.
Done-check: lineup.png, key.json, pairs.png exist; two runs give identical md5; hard validity
(amendment 35 D4) 0 violations; time per panel ≤ 30 s.
Reports: per panel, source (product preset / W2c / F3c), B0 measures next to targets (key.json
only); the class mapping; missing inputs.
Hand back ≤ 15 lines. Do NOT say which panel is which. Commit `M2: spike oracle S1`.

### R1 — built cover by burgage-cycle phase (research)

agent: researcher · model: sonnet · parallel-ok: yes (with S1)
Goal: numbers for era-dependent density (amendment 36 D2), from sources, not guesses.
Question: for English medieval market towns (Alnwick, Ludlow and comparable), what do plots and
blocks look like in each phase of Conzen's burgage cycle (institutive, repletive, climax,
recessive)? Per phase, with date ranges: share of frontage built; built depth from the street;
backland cover (built share of plot area behind the frontage range); block built cover; typical
plot widths and whether amalgamation changes with phase. Primary: Conzen 1960 (Alnwick) and later
town-plan analyses (Whitehand, Slater, Lilley, Baker). Secondary: measurements from 1850s–1880s
large-scale town plans (OS 1:500/1:528), and published reconstructions of 13th–14th-century
towns. State where a phase has no data, and the spread between towns.
Output: `docs/research/burgage-cycle-density.md`, with a table per phase (value, range, source,
confidence) and a short note on how the phases map onto the generator's era range (to 1930).
Hand back ≤ 15 lines.

**CP-A-M2-3 (blind lineup S1) — Alexey.** As CP-A-M2-2: show the sheet only, record the picks,
then open the key. Pass: at most 2 of the 5 generated panels named, or a real panel named as
generated. Report per source (product / W2c / F3c).
- Pass → keep the existing street generation. Next: the product wave expansion rebuilds the plot
  and building layer on B1 (D1) with era density from R1 (D2), consuming S1's street interface.
- Product panels named but W2c or F3c not → the passing fabric becomes the street candidate. The
  product wave goes with it.
- All named → O2 (fragment synthesis) with B1 as its plot layer, written in full; the amendment 34
  exit applies if O2 fails. The product plot wave is still written (every route needs it),
  against O2's graph interface.

## Wave outline (not dispatched)
- **O2 — fragment synthesis (Aliaga-style).** Parked until CP-A-M2-3; runs only if S1 fails, with B1 as the plot layer instead
  of O1's. 8–12 fragments of 100–150 m (street graph plus plot
  footprints) cut from Alnwick and Ludlow, labelled by role (market-side ribbon, back-lane block,
  riverside, edge, planted grid); placed along town-s0..s4 and river-town-s0 routes and market,
  rigid fit plus smooth warp, raw seams; O1's plot layer where fragments carry no plots. Salisbury
  and York held out. Lineup as above. Kill: > 2 of 5 generated panels named, or > 20% of fragment
  area needs manual trimming, or Alexey names a "collage" look → the agreed exit (amendment 34 D4).
