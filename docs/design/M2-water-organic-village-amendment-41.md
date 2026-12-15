---
doc: M2-water-organic-village
amendment: 41
date: 2026-12-16
kind: strategy-review
status: approved (Alexey 2026-12-16: "go with your recommendations": options 1+2, fallback 3b, X1 both sheets then crop, market as widening), folded
ready-to-apply: true
components: [town fabric (street layer + plot and building layer; spikes/M2/skeletons, spikes/M2/oracle)]
reviewers: docs/research/town-fabric-strategy-blind-a.md, docs/research/town-fabric-strategy-blind-b.md (blind, Sonnet; brief docs/research/town-fabric-strategy-brief.md; neither saw this draft or earlier amendments)
trigger: CP-K-skel failed. Alexey 2026-12-16 rejected the plan-type skeleton sheets ("хуйня", likely dead end). His note: streets and buildings work in synergy; growth models welcome.
---

# M2 amendment 41: strategy review of the town fabric

## Strategy review — town fabric

**Assumed (skeletons, amendment 40):** an authored plan-type skeleton (K1 types fitted to site, routes
and market), filled with generated minor streets and the B1 plot+building layer, reads as a real town.

**Evidence against:**
- CP-K-skel: K1 sheets read as fanned ladders and fishbones, even where the K0 numbers sit inside the
  real envelope (y-fork 1930: 377 m/ha, real 222-511).
- This is the 11th street approach to fail the eye. Numeric gates were met by lattices, combs or foam three
  times (G-AP1, G1c-split, W2c). cp6 got worse into cp7 under numeric tuning.
- The one controlled swap: B1 on REAL streets passes the blind lineup (B1). B1 on OUR streets fails (S1).
  So the plot+building layer works and the street graph is what the eye rejects.
- K0 (real p50 vs ours): faces per 600 m window 51 vs 3; block-area CV 1.70 vs 0.39; junctions/km 14.6 vs 5.7;
  footway/path share 0.40 vs 0.00. Dead ends and junction-angle SD already match. The gap is how dense and
  how varied the mesh is, not angles or curvature.
- L1 added paths and bends afterwards: the numbers moved (junctions/km 10-12.6) but the sheet still reads
  sparse, with scratch-like cut-throughs. Fine network added by geometry doesn't work.

**Confound both reviewers found (seen in S1, G-era):** the generated panels show a small town (P≈4000,
R0≈240 m) inside a 600 m window, so there are empty margins at the town edge (rim voids). Every generated
panel also has a rectangular ring road around a bare lawn market. No real panel has either. Built cover is
0.08-0.12 against 0.25-0.45 real. Part of every lineup verdict so far may come from these two cues, not
from the street fabric.

**Cost so far:** amendments 29-40 on this component (street layer), 11 approaches, skeleton wave K0/K1a/K1b/L1.

**Orchestrator judgement on the reviews:** both hold and agree on their own: same diagnosis, same
untested hypothesis, same refusal of numeric gates. Where they differ, the differences add to each other
rather than conflict. A: tune on source towns, judge on the held-out pool; check the burgage plot cadastre
first. B: a perceptual ablation and a degraded control, so a "no tell" result can be trusted. One caution
from me: Option 3a (whole-core transplant) is close to what Alexey called "plainly using OSM street chunks …
a dead end" in amendment 40. The whole cores remove the seams that killed O2, but the objection may be to
the idea itself, not only to the seams.

**Options:**

1. **Repair the lineup and run a perceptual ablation first** (A step 0 + B option 1; 2 cards, one look).
   - *Card X1:* re-render S1 and G-era so they fill the window. Generate P 15-30k at era 1930, or crop to the
     built-up area (Alexey picks, Q3). Give generated and real panels the same market treatment.
   - *Card X2:* take one window from each of 2-3 source towns and degrade the real streets step by step,
     with B1 on top of every panel: (a) real; (b) drop footways and paths; (c) also drop block-closing
     chords under 120 m; (d) also straighten edges; (e) rectangular ring road around a lawn market;
     (f) rim window. One sheet of 20 panels or fewer. Alexey names the odd ones out, and his cues are
     written down before the key is opened.
   - Result: a ranked list of what the eye uses. If nothing is detected until (e) or (f), most of the
     verdict was the frame, and option 3b becomes cheap.
2. **New spike: plot/access-driven co-growth on real armatures** (A option 1 = B option 2; 3-4 cards
   to verdict).
   - Mechanism: the fine network is an *output* of plot take-up. Start from main roads only. Repeat in
     era steps:
     - B1 fills the frontage;
     - backland deeper than a threshold gets an access passage, cut along a plot seam to the nearest street
       (reusing an existing path costs half);
     - a desire-line path is added between built points where the street route is much longer than the
       straight line;
     - a path that gains fronting plots is promoted to a lane, then a street;
     - new plots follow along the new lanes.
     Scales are heavy-tailed, never one pitch.
   - Cards:
     - Y0: check that the burgage module's plots are a usable cadastre. B1 has none; the seam operators
       need real plot boundaries.
     - Y1: harness on REAL armatures (primary to tertiary roads, market, bridge, church) taken from 4 source
       towns, with residential and footway edges deleted.
     - Y2: the operators, tuned on source towns only. One tuning round.
     - Y3: lineup on the held-out pool. 8 grown windows against 4 controls (real streets + B1), with the
       lineup fixed per option 1, plus the degraded control from X2.
   - Reference target: real streets + B1 on the same pool windows.
   - Kill: Alexey names grown panels more often than the controls plus one, OR names a street cue (ladder,
     lattice, foam, dotted ginnels, uniform blocks) on more than one grown panel. One tuning round, then
     stop; no fix card 4, no second revision.
   - If it passes: a card (Y4) replaces the real armatures with ours (routes, market as a widening rather
     than a ring, church, bridge), then CP-A.
   - K0 numbers are reported beside the sheets as a tripwire for "nothing happened" (foot share < 0.2 and
     face CV < 0.9). They are never a gate.
3. **Fallback, chosen now so a failure of 2 doesn't need a 12th review:**
   - **3a. Whole-core transplant** (B option 3). Warp 600-1000 m real cores onto our sites with the K1a
     spine warp, cut at water and reserved land, then B1. Needs Alexey's ODbL decision (Q2): shipped
     coordinates are likely a derived database with share-alike obligations. 3 cards to a verdict. Kill:
     more than ~25% of edge length cut, or warped panels picked out more than the controls plus one.
   - **3b. Descope.** Keep land-first + L1 + burgage. Fix the market frame (a widening, not a ring) and the
     fronted density (climax cover toward 0.25). Drop "indistinguishable in the blind lineup" as M2's pass
     criterion: it stays a stretch measure, and M2 is judged by Alexey's eye as a plausible stylised town.
     Move on to M3. 3-4 cards.

**Recommendation:** run option 1 now. Its cards don't depend on option 2, so they can run as soon as you
approve. Run option 2's Y0-Y3 right behind it, with the lineup as fixed by X1. Decide the fallback (Q2) now,
before the results are in. If option 2 is killed, go to 3a or 3b without another strategy review.
Not offered: skeleton revision K1r, more street-only growth (G1 family), WFC or field meshes, 125 m
fragment collage, learned synthesis.

**If option 2 (with 1):**
- §4b: the "town fabric" row stays JUDGED, approach "co-growth on armature (amendment 41)".
- Unbuilt skeleton cards (K1r, K2) are dropped. The product's street-layer build cards return to an outline
  until a CP-A.
- Spike folder: spikes/M2/cogrowth/.
- Checkpoints:
  - CP-X (ablation look) after X2;
  - CP-A-cogrowth after Y3 (or after Y4 if Y3 passes).
- Re-pin: none until CP-A.

## 8. Open questions (Alexey decides)

1. **Which options?** Recommended: 1 now, then 2 (Y0-Y3), with the fallback fixed in Q2.
2. **Fallback if co-growth is killed:** 3a transplant (needs OSM/ODbL-derived geometry in the product: yes or
   no) or 3b descope. Recommended: 3b, unless you're fine shipping ODbL-licensed street geometry, given your
   "OSM chunks is a dead end" note.
3. **Lineup fix:** generate larger towns (P 15-30k) to fill the window, or crop panels to the built-up area.
   Recommended: both on one sheet in X1 (cheap); crop is what future lineups use if the two verdicts agree.
4. **Market frame:** treat the ring-around-lawn as a known defect and fix it in every option (market as a
   widening of the through route). Recommended: yes.
