# Spike: plan-type skeletons (M2, amendment 40)

Status: CLOSED by amendment 41 (CP-K-skel failed; K1r, K2 dropped). Component: organic core layout (street layer). Replaces O2 (closed by amendment 40).
Question: do authored, era-dated plan-type street skeletons, fitted to our sites and filled by the
product burgage module, read as real towns under the controlled lineup? And does the cheap fix of
the current land-first graphs (footways, bending, market frame) close most of the gap on its own?

Spike-only code lives here. OSM geometry is read from the C1 cache for measurement and control panels
only (amendment 34 D2). Skeletons are written fresh here: no OSM coordinates in a skeleton file.
Reuse `spikes/M2/oracle/lineup.py` (renderer, lineup sheets) and the product `burgage()`.

## Skeleton format (K1a defines it; later cards keep it)

One JSON file per plan type, in a normalised frame (market at the origin, main route along +x):
- `edges`: `{ id, cls: market|main|street|lane|path, path: [[x,y]…], since, until?, widenedAt? }`.
  `since`/`until` are years. An edge exists at era.to iff `since ≤ era.to < (until ?? ∞)`.
- `anchors`: named points the fitter matches to the site: `gate:<route>`, `bridge`, `castle`,
  `church`, `market`. Each edge vertex is either pinned to an anchor or free with a flex radius (m).
- `optional`: named groups of edges a seed may switch off (a second back street, a lane set, a
  suburb ribbon), each with its own `since`.
- Era stages, at least: founding (≤ 1250: routes, market street or place, first burgage rows),
  1600 (back lanes, first extension or planted part), 1850 (suburb ribbons along approaches, yards
  opened), 1930 (infill streets, one widening or clearance). R-ERA (amendment 40): a street appears
  only when plots it serves are taken up, so a stage adds edges where the previous stage's frontage
  is full.

Fitting (K1a): anchors to site features (route entries → gates, ford/bridge → bridge, castle site,
land-value peak → market), then a similarity transform plus a smooth local warp, then bending of
free vertices away from water, reserved land and slope. The output is a product `StreetInput` per
era (§6.5.9, with 34e's `since`/`until` on edges).

## Lineup protocol (replaces the amendment 34 rule for street-layer spikes; amendment 40 D3)

- Real panels only from the never-seen C1 pool (Beverley, Richmond, Telč, Freistadt; 12 windows).
- Controls: the same pool windows' real streets with **our** plots and buildings (the oracle), on
  the same sheet. Generated panels are judged against the controls, not against bare real towns.
- At least 8 generated and 4 control panels, plus up to 2 real-with-real-buildings panels.
- Each panel is shown twice: the full render and a street-only line render, side by side.
- No leaks: features that only real panels have (channels, round squares, parks) are cropped out or
  appear in generated panels too. No towns Alexey has seen.
- Alexey names generated panels and states the cue for each pick (one line). An outside viewer
  does the same sheet if one is available.
- Numbers (street m/ha, class shares, face-area spread, junction-angle spread, dead ends,
  components) are reported beside the sheet, never as gates. Hard validity (planar graph, no
  broken geometry, determinism) stays required.

## Cards

### K0 — morphometrics: real vs ours (measure only)

agent: spike-runner · model: sonnet · parallel-ok: yes
Goal: numbers that settle the reviewers' unmeasured claims (street length per area, footway share,
junction and block variety), for triage of K1/L1, not as gates.
Read: this file (format, protocol); spikes/M2/oracle/out/C1/FINDINGS.md; catalogue.py entry points;
s1_adapter.ts (product graphs).
Do:
- For the 15 usable C1 towns (cached OSM, core 600 m window) and the 5 S1 product graphs: street
  length per ha by class (incl. footway/path/service), face-area p10/p50/p90 and CV, junction
  angle spread, degree distribution, dead ends per km, mean straight-run length.
- One table (CSV + markdown) and one strip plot per measure.
Files: code ≤ 2 (`k0_measure.py`, helper), out/K0/{table.md,table.csv,plots.png}, FINDINGS.md.
Done-check: table exists; two runs identical md5.
Reports: the real range and our value per measure; the 3 measures where ours is furthest out.
Hand back ≤ 10 lines. Commit `M2: spike skeletons K0`.

### K1a — skeleton format, fitter, first type

agent: spike-runner · model: sonnet · parallel-ok: yes (with K0, L1)
Goal: the skeleton format and fitter work; one plan type (linear market street: one main route
widening into a street market, burgage rows both sides, back lanes, a church close) drafted with
four era stages, fitted to 3 sites.
Read: this file; §6.5.9 (StreetInput); spikes/M2/oracle/s1_adapter.ts (site extraction: routes,
water, castle, market); lineup.py entry points.
Do:
- Format and fitter as above. Draft the type by hand in the normalised frame (Claude-drafted, from
  docs/research/organic-town-methods.md and the plan-type literature it cites; no OSM coordinates).
- Fit to town s0, walled-town s0, river-town s0. Emit StreetInput per era (1250, 1600, 1850, 1930).
- Render a street-only sheet: rows = sites, columns = eras, 600 m windows on the market, plus the
  skeleton in its normalised frame.
Files: code ≤ 3 (`skeleton.ts`, `fit.ts`, `k1_sheet.ts`), `types/linear-market.json`,
out/K1/linear-market.png, FINDINGS.md.
Done-check: hard validity on all 12 StreetInputs (planar, edges share end vertices, nothing on
water); era nesting (every edge at era e exists at every later era unless `until`); two runs
identical md5.
Reports: fit residual per anchor; edges and length per era; any site where the fit failed and why.
Hand back ≤ 10 lines. Commit `M2: spike skeletons K1a`.

### K1b — two more types

agent: spike-runner · model: sonnet · parallel-ok: no · depends: K1a
Goal: Y-fork with funnel market, and bridge town (route crossing a river at a ford/bridge, market
on the near bank, a bridge street), each with four era stages and at least two optional groups.
Read: this file; K1a's FINDINGS.md; skeleton.ts and fit.ts entry points.
Do:
- Draft both types; fit each to the 3 sites plus town s1 and town s2 (bridge town only where the
  site has a river; else report "not applicable").
- Same sheets as K1a, one per type.
Files: `types/{y-fork,bridge-town}.json`, `k1_sheet.ts` (flag only), out/K1/{y-fork,bridge-town}.png,
FINDINGS.md.
Done-check: as K1a for every fitted StreetInput.
Reports: as K1a; which optional groups fired per seed.
Hand back ≤ 10 lines. Commit `M2: spike skeletons K1b`.

**CP-K-skel (Alexey, by eye, no lineup).** Alexey corrects the three drafts on the K1 sheets:
per type, what is wrong in plan and in era order. One revision card (K1r) applies the corrections;
no second revision before CP-A-M2-4.

### L1 — fix the current graphs: footways, bending, market frame

agent: spike-runner · model: sonnet · parallel-ok: yes (with K0, K1a)
Goal: test whether the land-first product's three seen defects explain the gap: no footway/ginnel
class, one straight frame, bare market frame.
Read: this file; §6.5.9; spikes/M2/oracle/s1_adapter.ts; out/S1/FINDINGS.md.
Do:
- Post-process the 5 S1 product StreetInputs: (1) add `path`/`lane` cut-throughs (ginnels, yard
  entries) between blocks deeper than the strip depth, at plot-series boundaries, never as a
  regular ladder (spacing from K0's real distribution if K0 is done, else 40–120 m irregular);
  (2) bend free street vertices around reserved land, landmarks and water; (3) the market place
  boundary is a `market` edge on every side that faces built land.
- Run product burgage() on them; render the same 5 windows before/after.
Files: code ≤ 2 (`l1_fix.ts`, helper), out/L1/{before-after.png, inputs/*.json}, FINDINGS.md.
Done-check: hard validity; two runs identical md5.
Reports: street m/ha and built cover before/after; market front length; new edges by class.
Hand back ≤ 10 lines. Commit `M2: spike skeletons L1`.

### K2 — fill, era sheet and controlled lineup

agent: spike-runner · model: sonnet · parallel-ok: no · depends: K1r, L1, Step 34e
Goal: the CP-A-M2-4 sheet under the new protocol, and the CP-G-M2-era sheet on skeleton streets.
Read: this file (protocol); K1 and L1 FINDINGS.md; lineup.py entry points; §6.5.9.
Do:
- Generated panels: K1 types on their fitted sites (≥ 6) and L1 graphs (≥ 2), product burgage()
  at era.to 1930. Controls: 4 pool windows, real streets + product burgage(). Up to 2 real
  windows with real buildings. Street-only render beside each panel. Shuffle; key.json apart.
- Era sheet: two K1 sites at 1250, 1600, 1850, 1930 (streets and plots both grow).
- Numbers per panel (K0 measures) in numbers.md, not on the sheet.
Files: code ≤ 2 (`k2_lineup.ts`, lineup.py flag), out/K2/{lineup.png, key.json, era.png,
numbers.md}, FINDINGS.md.
Done-check: sheets and key exist; no pool window used twice; two runs identical md5.
Reports: panel counts by source; the numbers table.
Hand back ≤ 10 lines. Commit `M2: spike skeletons K2`.

**CP-A-M2-4 (controlled lineup) and CP-G-M2-era — Alexey, one review.** Record picks and cues before
opening the key. Pass for the skeleton route: K1 panels are named no more often than the controls
plus one panel, and no street cue (collage, ladder, lattice, foam, rim road, empty interior) is
named on more than one K1 panel. Cues about buildings are findings for the plot layer, not the
skeleton. L1 is scored the same way, separately. Era sheet: per era, too sparse / right / too dense,
and whether the streets grow believably.
- K1 pass → wave expansion: skeleton library (more types, optional groups), skeleton selection by
  site, and the burgage wiring wave; generator automation becomes a later spike judged against the
  authored skeletons.
- K1 fail on street cues → a strategy review (no further revision card).
- L1 pass (with or without K1) → the descope route (land-first + L1) is costed beside the library.

## Wave outline (not dispatched)
- Skeleton library and selection by site; wiring the burgage module into the organic presets.
- Later spike: generated skeletons (history simulation where plot uptake drives new lanes),
  judged against the authored ones.
