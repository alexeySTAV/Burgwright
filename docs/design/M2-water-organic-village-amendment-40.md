---
doc: M2-water-organic-village
amendment: 40
date: 2026-12-16
kind: strategy-review
status: proposed (waiting for Alexey)
ready-to-apply: false
components: [organic core layout (street layer; spike spikes/M2/oracle, O2)]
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

## 8. Open questions (Alexey decides)

1. Option 1, 2, 3 or 4? (recommended: 2)
2. Who authors the skeletons in option 2: Alexey sketches, Claude drafts and Alexey corrects, or
   Claude drafts from the research alone? (recommended: Claude drafts, Alexey corrects)
3. Judging: rubric + fresh viewer, or keep the blind lineup by Alexey? (recommended: rubric)
4. Non-blocking, from 34a–34c (go into the next amendment either way):
   a. 34b footprint band: use the real windows A–C (recommended); the B1 D–H band fails p10 41–46
      against 45–49.
   b. 34c Y3 not shifted by rank: accept for now (recommended).
   c. Climax cover 0.62 < 0.65: accept as by-eye era density per amendment 37 D5 (recommended).
   d. O2a planted-grid label loose (36%): moot unless option 1.
5. R-ERA (streets dated by era, demand-ordered, removals allowed): confirm as a requirement on any
   option (recommended: yes).
6. Market-square frontage defect (G-era): one burgage fix card now, independent of the choice
   (recommended: yes).
