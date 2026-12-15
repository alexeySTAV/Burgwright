---
doc: M2-water-organic-village
amendment: 40
date: 2026-12-16
kind: strategy-review + decision (new spike, contract addition, burgage ratifications)
status: approved (Alexey 2026-12-16: "Fold it and dispatch the agents"), folded
ready-to-apply: true
components: [organic core layout (street layer; spike spikes/M2/oracle O2 → spikes/M2/skeletons), plot and building layer (burgage module §6.5.9)]
reviewers: docs/research/street-layer-strategy-blind-a.md, docs/research/street-layer-strategy-blind-b.md (blind, Sonnet; did not see this draft)
trigger: O2b (65035e0, dc9beab) passed its numbers but the render is a collage; O2c not run. Alexey 2026-12-16: "plainly using OSM street chunks is a dead end … we need to think of a proper generation" (his feeling, not a ruling).
---

# M2 amendment 40: strategy review of the street layer

## Strategy review — organic core layout (street layer)

**Assumed (O2, amendments 34 and 37):** real street geometry cut into 125 m fragments, placed along
our routes, market and water, reads as a real town once B1 puts plots and buildings on it. Seams
between differently oriented fragments would give the wedge blocks real towns have.

**Evidence against:**
- O2b (out/O2b/*.png): 49–97 disconnected pieces and 183–312 dead ends per town; only 23–42% of
  seam ends meet a neighbour; no continuous through-street; empty slots wherever the product had no
  street. Trim is low (1–11%), so the numbers pass, and the picture is a collage. Fixing seams means
  choosing fragments by their end positions, which turns O2 into a jigsaw search with no evidence it
  converges.
- Even if O2 passed, it ships OSM geometry (ODbL next to GPL, deferred by amendment 37 D4) and makes
  every town a patchwork of other towns.
- Across the whole component since cp7 (2026-12-11): seven approaches judged by look or lineup
  (streets-first, land-first, frontage-first, plan-units/G-AP, WFC, our streets under B1 in S1,
  fragments). The research (organic-town-methods, through-streets-and-blocks) found **no published
  method that generates convincing organic medieval street networks**; desire paths, Courtat and
  Barthelemy growth, tensor fields and WFC were all tried here.
- What passed: B1 plots and buildings on **real** streets (CP-A-M2-2). So the plot layer is not
  the blocker any more; the street skeleton is.
- The judge: at CP-A-M2-3 Alexey said he tells generated panels from "our generator's patterns
  regardless". After ~45 spike renders, a blind lineup judged by the same person may not be
  passable by any generator. The bar "indistinguishable from real to Alexey" is stricter than the
  product goal.

**Cost so far:** since cp7: amendments 29–39 (11), about 44 spike commits, of which on this
component since amendment 34: O1, S1, C1 (3 runs), O2a, O2b, G-era.

**What the current product shows (G-era, out/G-era/era.png):** the era sequence reads right, but
the streets are few and long (a rectangle round the market plus the routes), so built cover is
8–11% against 25–45% real and the interiors stay empty. The market square has no buildings on any
side (a burgage defect, separate fix card).

**The skeleton is frozen across eras (Alexey 2026-12-16).** In G-era, every street exists in 1250,
already sized for the 1850 density. The early panels are empty roads with a few houses; the later
ones only thicken the plots. Real towns grow their streets: a founding market street and routes,
then back lanes and planted extensions, then suburbs along the approaches, then 19th-century infill
streets and clearances. This is also the retrospective's structural point 2 ("no time/plan-unit
history"), which no spike tested at product level.

**Requirement R-ERA (applies to every option):** each street carries a phase (the era it appears in),
and each era's network contains only the streets of that era and earlier. Demand drives the
order: a street appears when the plots it serves are taken up, never earlier. Streets can also be
removed or widened in a later era (19th-century clearances, new approach roads). Era panels must
show the network growing, not only the plots. In option 2 each plan type carries phased pieces
(founding core, back street, planted extension, suburb ribbons, later infill); in options 3 and 4
the generator or the existing streets are dated by growth order.

**Options:**

1. **Keep and fix O2.** One card O2b2: pick neighbour fragments by seam end positions, fill slots
   without product streets; then O2c lineup. End: if O2c fails, the amendment 34 exit. Not
   recommended: Alexey's read, the licence question, and seam matching is a new search problem.

2. **The agreed exit, made generative: plan-type skeletons + generated fill (recommended).**
   We author (by hand, or Claude drafts and Alexey corrects, at design time) a small library of
   street skeletons by plan type, each a parametric graph with named anchors and flex:
   linear market street, T/Y fork with funnel market, cross, parallel-street planted town,
   bridge/river town, castle-gate town, walled ring. Written fresh here, so no OSM in product.
   At generation time: pick the type from the site (route count and angles, water, castle, wall),
   fit it by anchors (gates to routes, market to the land-value peak, bridge to the ford), bend it to
   terrain and water, add optional pieces per seed (a second back street, a church close, a lane
   set). Below the skeleton everything stays generated: back lanes and vennels from the burgage
   series, plots, buildings, eras. Claude-proposed skeletons for one town (M5) then use the same
   format.
   - Spike K1: three types (linear market street, Y fork with funnel market, bridge town) fitted to
     town s0, walled-town s0, river-town s0 and two new seeds; B1 fill; one lineup sheet.
   - Kill: a type cannot be fitted to ≥ 2 of 5 sites without self-crossing or leaving the site, or
     the CP-A rubric (below) fails on the fill (lanes, cover), not on the type.
   - Risk: variety is bounded by the library; mitigated by optional pieces and fitting. Lanes below
     the skeleton are still generated, and lane generation is where F3c made ladders. Plots from B1
     carry most of the fine texture, so the risk is smaller than before.

3. **A new fully generative approach, critic first.** Before any generator: build a critic from C1's
   15 usable towns (several morphometrics together) and check that it separates held-out real
   windows from our last five outputs (F3c, G1c-split, W2c, S1 product, O2b). Only if it does,
   search the existing generators' parameters (G1 armature + units, land-first) against it.
   Kill: the critic cannot separate (then no metric-driven search can work, and that ends the
   generative line). Honest odds: low. Earlier gates passed while the look failed, and none of the
   tried generators may contain a real-looking town in its parameter space.

4. **Descope.** Ship M2's core on the current land-first streets with the burgage module (era sheet
   quality, plus the market-frontage fix and denser lanes), mark the organic core as "reads as
   generated", and move to M3a/M4. Revisit with option 2 or Claude-proposed skeletons in M5.

**Recommendation: option 2**, with option 4's burgage fixes going ahead in any case. Seven generator
families have failed and the literature has nothing better; plan-type skeletons put authored
knowledge where generation has failed (the macro street plan) and keep generation where it worked
(site fit, plots, buildings, eras). It is the exit Alexey already agreed in amendment 34 D4, minus
the OSM data.

**Judging (any option):** replace "≤ 2 of 5 named by Alexey" with a rubric Alexey scores per panel
(street hierarchy reads, market framed, blocks built up, no collage/ladder/foam, plausible for its
site) plus a blind lineup shown to one fresh viewer if one is available. Alexey decides.

**If option 2:** §4b row organic core layout → `JUDGED: spike K1 (plan-type skeletons)`, Proof
`spikes/M2/skeletons/SPIKE.md`, Checkpoint `CP-A-M2-4 (K1 rubric)`, Reference `held-out pool
(Beverley, Richmond, Telč, Freistadt)`. O2c dropped; O2 code (o2_geom.ts clip/cut/planarize) kept
for promotion only if K1 needs it. Unbuilt street cards stay an outline until CP-A-M2-4. The
StreetInput seam (§6.5.9, amendment 37 D6) is unchanged: skeletons produce StreetInput.


## Blind reviews (amendment 40 process; docs/skill-revision-notes.md §3)

Two fresh Sonnet reviewers got the raw evidence without this draft. Checked against the files:
the missing footway class holds (product classes highway/street/lane only, s1_adapter.ts:9), and so do
the bare market frame and cover 8–12%. Unmeasured: B's "3–5× street length per area" and A's
"junction variety" (K0 measures them). Partly holds: B's lineup-leak claim (river-town had water,
but recognition by elimination is real).
- All three agree: stop synthesising the final graph from rules; authored plan-type skeletons with
  generated plots are the most probable route; era-dated streets for any method; whole real-town
  graphs only as a measurement tool; judging needs controls, unseen towns, recorded cues, numbers
  as triage, outside viewers.
- Taken from A: hand-author first and test before building a library; generated skeletons later,
  judged against the authored ones.
- Taken from B: the missing footway/ginnel class, obstacle bending and market frame as a 1-card
  test on the current graphs (L1); oracle controls on the same sheet; record the cue per pick.

## Decisions (Alexey, 2026-12-16)
- D1. **Route: plan-type skeletons + B's fix.** O2 is closed (O2c dropped). New spike
  `spikes/M2/skeletons/SPIKE.md`: K0 (measure), K1a/K1b (three Claude-drafted types, era-staged,
  fitted to sites), CP-K-skel (Alexey corrects), K1r, L1 (fix current graphs), K2 (controlled
  lineup and era sheet), CP-A-M2-4.
- D2. **Authoring:** Claude drafts, Alexey corrects (CP-K-skel), one revision card.
- D3. **Judging:** the controlled lineup in SPIKE.md (unseen pool, oracle controls, street-only
  render beside each panel, cue per pick, outside viewer if available, numbers as triage). Replaces
  amendment 34 D3's "≤ 2 of 5 named" for street-layer spikes.
- D4. **R-ERA:** every street carries the era it appears in (and may end or widen later); an era's
  network has only the streets alive then; streets appear when their plots are taken up.
- D5. **Burgage items accepted:** 34b's footprint band is the real windows A–C min–max (ratifies 34b);
  34c's Y3 not shifted by rank and climax cover 0.62 are accepted as by-eye values until
  CP-G-M2-era; "recessive ≥ the 34b band" means the 34b footprint band (ratifies 34c); a fix card for
  the bare market frame (34d) runs now.

## Patches
1. **§4b row, organic core layout:** Status → `JUDGED: spike K (plan-type skeletons), amendment 40;
   O2 closed`; Proof → `spikes/M2/skeletons/SPIKE.md (O2b collage; blind reviews A, B)`;
   Checkpoint → `CP-K-skel (correction), then CP-A-M2-4 (controlled lineup)`; Reference →
   `C1 held-out pool (Beverley, Richmond, Telč, Freistadt) with oracle controls`.
2. **§4b plot-layer row:** Checkpoint → `CP-G-M2-era (era density by eye, at CP-A-M2-4, on skeleton
   streets); module cards 34a–34e; preset wiring after CP-A-M2-4`.
3. **§4b exit note** → `Route (amendment 40): authored, era-dated plan-type skeletons with generated
   plots (the amendment 34 exit, without OSM data). Generated skeletons are a later spike, judged
   against the authored ones. If K1 fails CP-A-M2-4 on street cues, a strategy review follows.`
4. **§4b note on 34a–34c:** "Cards 34a–34c" → "Cards 34a–34e"; "Until CP-A-M2-4" unchanged.
5. **§6.5.9 StreetInput** (changed data contract, additive): edges gain
   `since?: number; until?: number; widenedAt?: number; // years; R-ERA [Amendment 40]`. New rule
   after "Mapping from product classes": `- **Era-dated streets** [Amendment 40]. An edge exists at
   era.to iff since ≤ era.to < until (absent since = era.from, absent until = ∞). burgage() uses only
   existing edges; plots on an edge get its since as their earliest date, so a plot's phase never
   precedes its street. widenedAt only changes drawn width. Producers (skeletons, L1, the current
   generator via its adapter) may leave the fields out: then every edge exists in every era (today's
   behaviour).` StreetInput's header line "current generator, O2 fragments and the authored exit" →
   "current generator, plan-type skeletons and any later street source".
6. **§6.5.9 Rank 0 rule:** append `If marketFrontM = 0 while a market edge exists, the cause is
   reported in counts (rejectedOnReserved) and is a bug, not a valid result [Amendment 40].`
7. **§10:** after Step 34c add cards 34d and 34e (below); in the burgage wave intro "the O2 spike
   cards" → "the skeleton spike cards"; replace "Then G-era (SPIKE.md) renders …" with "Then K2
   (spikes/M2/skeletons/SPIKE.md) renders the era sheet on skeleton streets, reviewed with
   CP-A-M2-4."; wiring outline "(O2, or the authored exit)" → "(plan-type skeletons, amendment 40)".
8. **spikes/M2/oracle/SPIKE.md:** O2c and the CP-A-M2-4 block → `CLOSED by amendment 40 (O2b
   collage; route moved to spikes/M2/skeletons)`. Promote nothing yet.
9. **Doc header and README index:** append amendment 40.

### Step 34d — Market frame fronted
model: sonnet · parallel-ok: yes (with skeleton spike cards) · depends: Step 34c · Amendment 40
Goal: rank 0 (market edges) is always fronted with buildings, as §6.5.9 requires; G-era showed a bare
market frame in every era.
Read: §6.5.9; spikes/M2/oracle/out/G-era/FINDINGS.md; packages/layers/src/shared/burgage/{frontage.ts,plots.ts}
Files: packages/layers/src/shared/burgage/{frontage.ts,plots.ts}, packages/layers/test/burgage.test.ts, spikes/M2/oracle/era_sheet.ts (only if its adapter drops the market edges)
Do:
- Find why the G-era inputs give no market-front buildings while the 34a fixtures pass (suspects:
  market edges rejected against the reserved market polygon; era_sheet's adapter not emitting
  `market` edges). Fix the cause, not the test.
- burgage.test: on the G-era inputs (town s0, walled-town s0) at all four eras, every market edge
  side facing non-reserved land has front buildings; marketFrontM > 0 and buildings with rank 0 > 0.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; G-era sheet re-rendered shows a built
market frame (one image).
Reports: market front length and rank-0 building count per era, before/after; the cause found.

### Step 34e — Era-dated streets in StreetInput
model: sonnet · parallel-ok: yes (with skeleton spike cards; not with 34d) · depends: Step 34d · Amendment 40
Goal: burgage() honours `since`/`until` on edges (§6.5.9 Era-dated streets).
Read: §6.5.9; packages/layers/src/shared/burgage/{input.ts,frontage.ts,density.ts}
Files: packages/layers/src/shared/burgage/{input.ts,frontage.ts,density.ts}, packages/layers/test/burgage.test.ts
Do:
- Optional fields on edges; filter at era.to; a plot's phase is computed from max(its date by rank,
  its edge's since).
- burgage.test: a fixture with edges at since 1200/1500/1800 and one with until 1850: edge counts
  and plot counts per era match the rule; no plot on a non-existing edge; no fields → identical JSON
  to before (byte-equal on the 34a fixtures).
Done-check: typecheck rc 0; detlint rc 0; burgage.test green.
Reports: plots per era on the fixture.

## Impact
| Consumer | Resolution |
|---|---|
| §4b organic-core row, exit note, plot-layer row, 34a–34c note | UPDATE (patches 1–4) |
| §6.5.9 StreetInput, its producers (34a test adapter, s1_adapter, era_sheet) | UPDATE (patch 5) for the type; producers UNAFFECTED: fields optional, absent = today's behaviour |
| §6.5.9 rank rules, D7 (rank 0 always fronted) | UPDATE (patch 6, wording); 34d enforces it |
| §6.5.9 era phases | UPDATE: a plot's phase starts no earlier than its street (patch 5); Y1–Y3, ΔR unchanged (D5) |
| §13 built-cover line (era-dependent) | UNAFFECTED: still era-dependent, by eye at CP-G-M2-era |
| Steps 34a–34c (done) | UNAFFECTED: 34e's test asserts byte-equal output without the new fields; D5 ratifies 34b/34c readings |
| oracle SPIKE.md O2c, CP-A-M2-4 (O2 version), G-era | UPDATE (patch 8): closed; G-era stays as evidence |
| Lineup protocol (amendment 34 D3) | UPDATE for street-layer spikes (D3); hard validity unchanged |
| Burgage wiring wave outline | UPDATE wording (patch 7); still after CP-A-M2-4 |
| Parked land-first fix queue (31a5–33h) | UNAFFECTED: still parked; L1 is spike-only |
| Downstream docs (M3a Section 0) | UNAFFECTED: §6.5.9 is not consumed by M3a until the wiring wave |
| PROVENANCE.md | UPDATE at K1 promotion only (skeleton idea sources); nothing now |

**Contradiction check:** StreetInput producers that omit `since` get today's behaviour, so 34a–34c
fixtures and the R-ERA rule don't conflict. CP-A-M2-4's pass rule (relative to controls) replaces the
absolute "≤ 2 of 5" only for street-layer spikes; B1's earlier pass stands. CP-G-M2-era moves from
current-product streets to skeleton streets, so its era answers judge streets and plots together, as
R-ERA asks. No two contracts disagree.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Lineup ≥ 8 generated + 4 controls | Guessing cannot pass; controls set the bar our plot layer already allows | K2 builds it; Alexey judges |
| Pass: named ≤ controls + 1, street cue on ≤ 1 K1 panel | Skeleton panels are not told apart for their streets more than real streets with our plots | Alexey's picks + cues vs key |
| L1 cut-through spacing | Irregular, from the real distribution (K0), never a constant | K0 numbers; L1 reports |
| Skeleton flex radius, warp | Fit keeps every anchor within its site feature and no edge on water | K1a reports residuals |
| Era stages 1250/1600/1850/1930 | Each stage adds streets only where the previous stage's frontage is full (R-ERA) | K1 sheets, CP-K-skel |

## Re-issue list
- NEW (spike-runner, sonnet): K0, K1a, L1 (parallel-ok, two at a time), then K1b; stop at CP-K-skel.
  After Alexey's corrections: K1r (written then from his notes), K2; stop at CP-A-M2-4 + CP-G-M2-era.
- NEW (step-implementer, sonnet): 34d, then 34e (alongside the spike cards; K2 depends on 34e).
- DROPPED: O2c.
- Re-pin: none (burgage is not wired into presets; no pins move).

## Downstream contracts
None now. M3a Section 0 gains §6.5.9 (with era-dated edges) only in the wiring wave.

## 8. Open questions
None blocking. For CP-K-skel: whether an outside viewer is available for CP-A-M2-4 (Alexey).
