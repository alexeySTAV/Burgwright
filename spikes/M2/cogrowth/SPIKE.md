# Spike: lineup repair, ablation and plot/access co-growth (M2, amendment 41)

Status: OPEN (CP-X passed 2026-12-16, outcome (i); amendment 42). Component: organic core layout (street layer). Replaces the plan-type skeletons
(spikes/M2/skeletons, closed by amendment 41 after CP-K-skel failed).

Questions:
1. Is the blind lineup measuring street fabric, or town size, rim voids and the market frame? (X1)
2. Which street features does the eye actually use to pick a generated panel? (X2)
3. Does a fine street network **grown from plot take-up** (backland access, desire paths, lane
   promotion) on a real armature read as real under B1? (Y0–Y3)

Spike-only code lives here. OSM geometry is read from the C1 cache (spikes/M2/oracle/out/C1) for
armatures, controls and ablation only (spike use, amendment 34 D2). Nothing here ships. Reuse
`spikes/M2/oracle/lineup.py` (renderer, sheets), `spikes/M2/oracle/osm_to_graph.py`,
`spikes/M2/skeletons/k0_measure.py` (K0 measures) and the product `burgage()` (§6.5.9).

## Rules for every card here

- **No numeric gates.** K0 measures are reported beside sheets. Two are tripwires for "nothing
  happened" only: footway/path share < 0.2 and face-area CV < 0.9 on grown output.
- **Source towns for tuning, pool for judging.** Tuning and debugging renders use the 11 C1 source
  towns. The held-out pool (Beverley, Richmond, Telč, Freistadt) is used only in X1 and Y3 lineup
  sheets, never in a tuning loop.
- **One tuning round** in Y2b. No second revision card, no fix card after Y3.
- **Market treatment:** on generated panels the market is a widening of the through route (no ring
  road around a bare lawn); real panels keep theirs. Alexey ruled the ring a known defect (Q4).
- Determinism: two runs give identical md5 on every output.

## Lineup protocol (amendment 40 D3, repaired by amendment 41)

As spikes/M2/skeletons/SPIKE.md "Lineup protocol", plus:
- Panels are **full-size windows** (amendment 42, Alexey at CP-X): the same square window on every
  panel, no masks or crops; generated towns big enough to fill it. The X1 crop sheet was a flawed
  design (only the generated panels were visibly cropped; real hulls filled the window) and is
  dropped.
- Alexey writes picks and a one-line cue per pick before the key is opened.
- Each sheet carries one **degraded control** from X2: a pool window at ladder step (d) (no footways,
  no short chords, straightened). The eye caught (d) on 2 of 3 X2 windows; footway removal alone (b)
  was never caught, so it can't show that the sheet is sensitive (amendment 42).
- **Pre-registered eye cues** (CP-X, Alexey; spikes/M2/cogrowth/out/CP-X-picks.md): (1) market as a
  bare shape (ring, rectangle, triangle) or not fronted by buildings; (2) streets without noise (too
  straight, too even); (3) street layout that makes no sense; (4) unused street ends and unused land
  next to streets; (5) water edges too even. Footway share and short chords are K0 measures and
  tripwires only, not eye cues.

## Cards

### X1 — lineup repair: fill the window, market as widening

agent: spike-runner · model: sonnet · parallel-ok: yes (with X2, Y0)
Goal: re-judge S1 without the size, rim and market-ring confounds.
Read: this file; spikes/M2/oracle/out/S1/FINDINGS.md; spikes/M2/oracle/out/G-era/FINDINGS.md;
lineup.py entry points; s1_adapter.ts.
Do:
- Sheet A (size): product land-first towns generated at P 15 000–30 000, era.to 1930, product
  burgage(), window filled. Sheet B (crop): the S1 generated panels cropped to the built-up area
  (convex-ish hull of buildings, buffered 20 m), real panels cropped the same way.
- On both: generated markets post-processed into a widening of the through route (remove market
  ring edges not on a through route; keep the place as street area).
- Each sheet: ≥ 6 generated, 4 controls (pool real streets + B1), 1 degraded control (X2 (b) on a
  pool window; if X2 isn't done, drop footways/paths yourself). Street-only render beside each.
Files: code ≤ 2 (`x1_sheets.ts`, lineup.py flag), out/X1/{size.png, crop.png, key.json, numbers.md},
FINDINGS.md.
Done-check: both sheets and key exist; no pool window used twice per sheet; two runs identical md5.
Reports: built cover and window fill per panel; which confound each sheet removes.
Hand back ≤ 10 lines. Commit `M2: spike cogrowth X1`.

### X2 — perceptual ablation of real towns

agent: spike-runner · model: sonnet · parallel-ok: yes (with X1, Y0)
Goal: find which street features the eye uses, by degrading real streets toward ours with B1 on top.
Read: this file; spikes/M2/skeletons/out/K0/table.md; osm_to_graph.py and lineup.py entry points.
Do:
- One window from each of 3 SOURCE towns (not the pool). A ladder per window, each step adding to
  the previous: (a) real; (b) drop footway/path/steps; (c) also drop block-closing chords under
  120 m; (d) also straighten edges to chords between junctions; (e) also replace the market with a
  rectangular ring road round a lawn; (f) also show the window as a rim (town edge in view).
- B1 buildings on every panel. One shuffled sheet ≤ 20 panels, key apart. K0 measures per panel.
Files: code ≤ 2 (`x2_ablate.py`, helper), out/X2/{sheet.png, key.json, numbers.md}, FINDINGS.md.
Done-check: sheet and key exist; two runs identical md5.
Reports: K0 measures per step (how far each step moves toward our values).
Hand back ≤ 10 lines. Commit `M2: spike cogrowth X2`.

**CP-X — Alexey, one look at X1 and X2.** Per panel on each sheet: real or generated/degraded, and the
cue. Outcomes: (i) S1 still picked on fabric cues after X1 → co-growth (Y) goes ahead as planned;
(ii) S1 passes after X1 → the confound was most of the verdict; the orchestrator raises the descope
(fallback 3b) as an option before Y3; (iii) X2 names the steps the eye uses → they become the
pre-registered cues for Y3.

### Y0 — plot cadastre check

agent: spike-runner · model: sonnet · parallel-ok: yes (with X1, X2)
Goal: confirm the product burgage() exposes plot boundaries (seams, rear lines, backland depth) that
the Y operators need. B1 had no cadastre.
Read: §6.5.9; packages/layers/src/shared/burgage/{plots.ts,input.ts} (exports only).
Do:
- On 2 source-town armatures + real streets: run burgage(); list per plot its frontage edge, rear
  line, depth and neighbours. Render plots over streets for one window.
- If seams or rear lines are missing, write the smallest spike-side derivation from the returned
  polygons (no product edits) and say what a product card would need.
Files: code ≤ 2 (`y0_cadastre.ts`), out/Y0/{plots.png, cadastre.json}, FINDINGS.md.
Done-check: cadastre.json covers every plot; two runs identical md5.
Reports: plots, share with a usable rear line, backland depth p50/p90.
Hand back ≤ 10 lines. Commit `M2: spike cogrowth Y0`.

### Y1 — co-growth harness on real armatures

agent: spike-runner · model: sonnet · parallel-ok: no · depends: Y0
Goal: the loop, with frontage fill only, on real armatures, so Y2 adds operators to a working base.
Read: this file; Y0 FINDINGS.md; §6.5.9 (Era phases, era-dated streets).
Do:
- Armature from C1 OSM for 4 source towns and the 4 pool towns: classes primary..tertiary, the market
  place, bridges, church and castle sites; residential, service, footway and path deleted.
- Loop over era steps (1250, 1600, 1850, 1930): StreetInput with dated edges → burgage() → state
  (plots, buildings, edges with `since`). Edges created by operators get the step's year.
- Operator slots (empty in Y1) called in a fixed order with stable-id PRNG streams (no draw order).
Files: code ≤ 2 (`y_grow.ts`, `y_armature.py`), out/Y1/{armatures/*.json, era-<town>.png}, FINDINGS.md.
Done-check: hard validity (planar, no broken geometry) at every step; two runs identical md5.
Reports: per town and step: edges, plots, built cover.
Hand back ≤ 10 lines. Commit `M2: spike cogrowth Y1`.

### Y2a — fronted fabric on the cadastre (source towns only)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: Y1, CP-X
Goal: every street of the Y1 state reads as built: buildings on Y1's own plots, a fronted market.
Read: this file; Y1 and Y0 FINDINGS.md; CP-X-picks.md; §6.5.9 (household buildings, market frontage).
Do:
- Place buildings per Y1 cadastre plot (the B1/§6.5.9 building rules applied to each plot; spike-side
  if burgage() can't take given plots). Report building loss against Y1's (26–56% lost there).
- Every armature street gets plots on each side, or a recorded reason (water, wall, castle, church
  yard, steep bank); no unexplained unbuilt street lengths or street ends.
- Market: the real market place as a widening of the through route, fronted on all sides by rank-0
  plots; nothing built inside it.
- Plots square to the local street tangent on curves (no fans; Y1 FINDINGS); keep the 1850/1930 edge
  sets as they are (the operators in Y2b add the later edges).
Files: code ≤ 2 (`y_grow.ts`, `y_build.ts`), out/Y2a/era-<town>.png, FINDINGS.md.
Done-check: hard validity at every step; no building outside its plot; two runs identical md5.
Reports: per source town at 1930: building loss, unbuilt street length share with reasons, market
fronted share, built cover.
Hand back ≤ 10 lines. Commit `M2: spike cogrowth Y2a`.

### Y2b — operators, one tuning round (source towns only)

agent: spike-runner · model: sonnet · parallel-ok: no · depends: Y2a
Goal: the fine network appears as an output of take-up.
Read: this file (incl. eye cues); Y2a FINDINGS.md; docs/research/town-fabric-strategy-blind-a.md §2
and town-fabric-strategy-blind-b.md §2 (operator descriptions only).
Do:
- (b) backland access: a plot whose backland is deeper than a threshold and gets a rear building
  cuts a passage along a plot seam to the nearest street; reusing an existing path costs half.
  (c) desire path between built points where network/straight-line distance is high
  (heavy-tailed lengths).
- (d) side street from a gap between plot series, ending in a close or on a street. (e) promotion:
  a path with fronting plots on both sides becomes a lane, a lane with enough frontage a street; new
  plots follow along it at the next step (Y2a's placement, so no grown street is left unbuilt).
- Grown edges carry line noise like the real armature's (bends from seams, plot ends and obstacles,
  not a sine on a chord); no straight even runs.
- No single pitch constant: thresholds are drawn per place from heavy-tailed distributions.
- One tuning round by eye on the 4 source towns, against the eye cues: render, change once, render
  again. Then freeze.
Files: code ≤ 2 (`y_grow.ts`, `y_ops.ts`), out/Y2b/{before.png, after.png, params.json}, FINDINGS.md.
Done-check: hard validity at every step; two runs identical md5; params.json frozen.
Reports: K0 measures before/after against the real source towns; tripwires (foot share, face CV).
Hand back ≤ 10 lines. Commit `M2: spike cogrowth Y2b`.

### Y3 — lineup on the held-out pool

agent: spike-runner · model: sonnet · parallel-ok: no · depends: Y2b, CP-X
Goal: the CP-A-cogrowth sheet.
Read: this file (protocol, eye cues); X1, X2 and Y2b FINDINGS.md; lineup.py entry points.
Do:
- 8 grown panels: the 4 pool armatures with Y2b's frozen params, 2 seeds each, era 1930.
- 4 controls (pool real streets + B1), 1 degraded control (X2 step d on a pool window), up to 2
  real-with-real-buildings.
- Full-size windows; the eye-cue list printed in FINDINGS (not on the sheet). Street-only render beside each panel. Era sheet: two grown towns at 4 eras.
Files: code ≤ 2 (`y3_lineup.ts`, lineup.py flag), out/Y3/{lineup.png, key.json, era.png,
numbers.md}, FINDINGS.md.
Done-check: sheets and key exist; no pool window used twice; two runs identical md5.
Reports: panel counts by source; K0 numbers per panel.
Hand back ≤ 10 lines. Commit `M2: spike cogrowth Y3`.

**CP-A-cogrowth — Alexey, one review.** Picks and cues before the key.
- **Pass:** grown panels named no more often than the controls plus one, and no street cue (ladder,
  lattice, foam, dotted ginnels, uniform blocks, empty interior, or eye cues 1–5) on more than one
  grown panel. Era
  sheet: streets grow believably. → Y4 (our armature in place of the real one), then wave expansion.
- **Kill:** otherwise. No tuning round 2, no fix card, no strategy review: the fallback chosen in
  amendment 41 (3b, descope) is expanded into cards directly.

## Wave outline (not dispatched)
- Y4 (on pass): the real armature replaced by ours (routes, market as a widening, church, bridge,
  castle) on 3 product sites; same lineup. Then a build wave: co-growth operators in the burgage
  module, era stepping, wiring into the organic presets.
- Descope 3b (on kill): land-first + L1 path class + burgage; market as a widening of the through
  route; fronted density (climax cover toward 0.25); the blind lineup becomes a stretch measure and
  M2's town fabric is judged by Alexey's eye.
