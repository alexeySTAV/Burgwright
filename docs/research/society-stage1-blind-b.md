# Blind review B: society simulation stage 1 (town location, extent, direction, class map)

Reviewer B, 2026-12-17. I had no shell, so nothing below was run; every number is from the S3 files or
the brief. Things I saw are marked SEEN, things I reason are marked INFER.

## 1. Diagnosis

SEEN (S0b renders, Ludlow and Prachatice; S3 Ludlow 1850; src/routes.jl; src/landvalue.jl; S3 gate.tsv):

1. **The town is chosen from a skeleton built without it.** `build_net` joins entries and crossings by a
   Prim-style least-cost tree on a grid. `choose_market` then picks one of 3-6 degree>=3 junctions of that
   tree. In the Ludlow render the real centre (red +) sits in a field block, the tree runs along the river
   and the box edge, and the only junctions are two orange nodes on the river bank. In Prachatice the nearest
   route line is 355 m from the + (S3 FINDINGS). A tree that minimises length between entries on a ring is
   not a star, and real approach roads are a star because they bent to a place that already existed. So the
   route layer cannot converge on a market, and the pick can reach at most 4/11 (S3's ceiling).
2. **Site information is thrown away.** `routes.jl` never reads `bearing_deg` of entries or crossings
   (grep: no match for "bearing" or "class"). Entries are extended to the box along the radial direction
   from the frame origin (`d = e/|e|` in the leaf bookkeeping), which is the origin leaking in through the
   back door in a way no gate sees. Entry class (main/street) enters only as a 1.5 weight later.
3. **Location and direction have no driver, so they are noise.** Market is fixed at foundation and never moves
   (S3). Core-first filling around a fixed point pins the centroid, and the strip converted next decides the
   bearing (S2: "mostly noise ... not a trend"). The station is a fixed route-distance rule, not an event
   with a siting mechanism. Nothing in the world says "this side".
4. **Two of the gates measure less than they appear to (INFER, from the S3 numbers).**
   - G3 has 1-5 qualifying steps per site and three sites are "n/a = fail". For a random walk of bearings the
     chance of a turn < 90 deg is 0.5 per step, so a pass on 2 steps has probability about 0.25 and on 1 step
     is undefined. Passing 8/11 sites at once under pure noise is unlikely, but a single set reaching it out
     of 121 (S3) is not evidence of a mechanism. G3 needs a null baseline before it is read.
   - G1 uses the real market *point* while the frame origin is also the centre of the entries ring (site
     README: ring centred on the origin; the sim box is +-800 m while the data window is about 1.1-1.5 km).
     So G1 is part test, part leak. Also the reference is a point; built-extent centroids of the real towns
     are probably 100-300 m from it (convex hull of 50 m cells, Ludlow's hull spans y from -500 to +500 with
     the origin well off its centre; I could not compute the others).
5. **G2, G4, G5 are constants problems and mostly fine** (34, 88, 97 sets pass). G5 passes on 1-27 noxious
   parcels per site, so it is weak. G2's small-town misses are the gross/net density mismatch S3 already named.

INFER: even a perfect junction-picker has information limits. Ludlow's real town is on the hill north of the
river (terrain, absent from the input); the site contract says "No terrain". Some of G1 is not recoverable
from water + entries + crossings by any mechanism. The question is how much; nobody has measured it.

## 2. Options

### Option 0 (prerequisite, nearly free): measure the information ceiling and give G3 a null

Not a change to the sim. One `runner`/`spike-runner` card, on existing site JSONs and S3 outputs, no
resimulation:
- Distance to the origin of: entries centroid; class-weighted geometric median of entries; least-squares
  intersection of the entry bearing lines (the data are in `entries[].bearing_deg`); nearest crossing to the
  entries median; centroid of `built_extent_1930`; the best degree>=2 node of the existing tree. (I left an
  untested draft for the first four at
  `/tmp/claude-1000/-home-alexey-probe-Burgwright/1e3b99e2-ed8e-4270-a756-207411c5dd6c/scratchpad/probe.py`.)
- G3 rescored on the 121 stored sets with 25 m / 50-year steps, plus a null: shuffle the bearings, count
  how often 8/11 passes by chance.
- Reading: if no terrain-free predictor reaches >= 6/11 within 150 m, the G1 target as written is a terrain
  test and Option C or a looser G1 is the only honest route. If some predictor reaches >= 8/11, the
  information is in the site and the sim should be made to find it (Option A).

### Option A (recommended): let routes and market co-evolve, in generations

Assumes: the failure is the order of operations (routes first, market second, both once), and the site has
enough information (entry bearings, class, crossings, water) for a mechanism to find the town.

Change, with no static placement rule:
1. Seed poles by the mechanisms that already exist: bridgehead / ford (crossing), manor (dry unit nearest
   water), church. Not the entries centroid (the owner removed that).
2. Each generation, trade flow from every entry (weighted by entry class, scaled by the population driver)
   is routed through the current route graph to the largest settled mass; edges that carry flow harden
   (cost falls), and new desire-line segments are cut from entries toward the settled mass on the cost grid
   (Physarum / Barthelemy-Flammini style co-evolution of density and road topology; SimFeodal-style
   poles that attract settlement). Entry bearings set the initial approach direction instead of the radial
   guess.
3. The market is the junction with the greatest through-flow and it may move or split with hysteresis
   (new site needs, say, 1.3 times the incumbent), instead of being fixed at foundation. Station siting
   becomes an event with its own mechanism at the railway year (edge of built area, on a main route).
4. Score G1 on the **ensemble** (see judging), since stage 3 needs many seeds anyway.

Evidence for: item 1-3 of the diagnosis; the best set already shows G2/G4/G5 can be passed (set 56), so the
class machinery is not the blocker; the literature closest to this question (SimFeodal; Barthelemy and
Flammini 2008) has density and road topology co-evolving, the opposite of the present one-way order.
Why it might fail where the others failed: it is still rule-based but the rules are mechanisms, not
layouts, and nothing is judged by eye; the real risk is a different one. Without terrain the flow
mechanism may converge on the symmetric centre of the ring, which reads as the old centrality pull in
disguise and is no more information than the leak in diagnosis 4. If so, G1 succeeds for the wrong reason.
Cheap first test: 2 sites (Ludlow, Prachatice: the two worst), 1 card. Rebuild the route tree from the
entry bearings, run the flow/market loop for 1100-1500, report market offset and the number of distinct
positions across 20 seeds.
Kill: < 6/11 sites within 150 m on the full 11 after one fix round, or markets that sit within 100 m of the
entries centroid on > 8/11 sites (that is leak, not emergence). Then go to C or B.
Cost: 5-8 cards (flow/route co-evolution 2-3, market mover 1, station event 1, G1/G3 ensemble re-gating 1,
rerun and sweep 1-2).

### Option B: change what stage 1 is gated on (re-scope, partly honest descope)

Assumes the owner's real requirement is a plausible, internally consistent town for stage 2, not a hit on a
point that includes terrain information the product never has.
- G1: replace "one market point within 150 m" with an ensemble test over >= 20 seeds: the real market lies
  within the sim's 80% region, or the median market is within 0.5 of the real town's equal-area radius
  (about 200-250 m). Add an internal consistency test that matters for stage 2: market within 100 m of a
  junction where >= 3 entry-routes meet.
- G3: define on 50-year steps with a 25 m threshold, or on the bearing of cumulative displacement 1250 to
  1930 vs 1250 to 1550; fewer than 2 steps is "undefined", not a fail; require the pass rate to beat the
  shuffled-bearing null.
- Keep G2, G4, G5; add a minimum of 5 noxious parcels for G5.
Evidence for: diagnosis 4; the market takes 1-4 positions over 121 sets, so as a deterministic
point-predictor G1 has no sensitivity at all and gating it says nothing about constants.
Why it might fail: it lowers the bar without improving the town. The sim would still place the market on a
skeleton junction it did not choose with the town in mind, and stage 2 would build streets around a point
that no approach road runs to.
Cheap first test: apply the new G1/G3 to the existing S3 outputs (no resim). Kill: if the baseline still
passes < 6/11 on the ensemble G1 or the G3 null-beating share, B alone does not rescue stage 1.
Cost: 1-2 cards. Also the honest fallback if A fails and C is refused.

### Option C: give the sim the terrain it lacks

Assumes the dominant missing information is relief and flood plain (Ludlow's hill, defensible site, valley
floor), which supplies both the site and a growth direction.
- Copernicus GLO-30 for the 11 dev sites (approved, gitignored, spike-only). Add: slope cost for routes and
  building, flood-plain exclusion (below river level + x m), defensibility for the manor, a "dry flat side"
  pull for growth direction.
Evidence for: S3's own ranking puts terrain second; Ludlow is the case in hand.
Why it might fail: the product input has no terrain (site contract), so a model that needs it cannot be
ported to the TypeScript generator. It could only be used to learn invariants (stage 3) or with synthetic
terrain derived from the water, which then has no ground truth. It also costs a data pipeline for 11 sites.
Cheap first test: Ludlow and Totnes only; add one term (elevation above river) to land value and manor
choice, see whether the market moves to within 300 m of the origin. Kill: no move within 300 m, or
< 6/11 on G1 with DEM for the whole set. Cost: 4-6 cards.

## 3. Recommendation

Do Option 0 this tick (1 cheap card), then **A, judged by B's gate**. The order matters: the ceiling probe
says whether A can succeed at all, and the re-scored gate (B) is needed anyway because G3 is below noise
and G1 is a point test with leaks. Hold C unless Option 0 shows that no terrain-free predictor passes 6/11.
Stop/descope is honest only if A's kill criterion fires and the owner refuses terrain; then stage 1
supplies class/density maps for a market supplied by stage 2, and "where the town is" is reported as an
ensemble, not gated.

## 4. How to judge the result

- G1 on the ensemble (>= 20 seeds per site), not a single seed; report the number of distinct market
  positions per site; require the market to be a through-flow maximum of a route graph that includes
  the entries' approach lines; report distance to the entries centroid and to the bearing-intersection
  point, so a result that is just centrality is visible.
- G3 against the shuffled null, on 50-year steps.
- Look at one board: the route star with the market per era, the 1850 class map, the real built extent,
  for the 3 hardest sites (Ludlow, Prachatice, Stein).
- Do not tune constants to the gate. Run the constant sweep again only after the architecture change.

## 5. Open uncertainties

- No terrain-free predictor may exist (diagnosis 4); I could not run Option 0.
- The built-extent hull is a weak reference (saturates near 450-560 m), which affects G2 and any
  centroid-based G1.
- Whether entry bearings point at the origin, i.e. whether they carry real information or only another
  leak, is unknown until Option 0 runs; it decides whether using them counts as the site's data or as a
  placement rule (an owner call).
- Whether a flow mechanism is within "no placement rule on top" is an owner interpretation.
- Sweeps did not cover shocks and driver tables.

## Files read

docs/research/society-stage1-strategy-brief.md; spikes/M2/society/SPIKE.md; spikes/M2/society/FINDINGS.md
(S1-S3); spikes/M2/society/src/landvalue.jl; spikes/M2/society/src/routes.jl;
spikes/M2/society/out/S3/base/gate.tsv; spikes/M2/realdata/sites/README.md and sites/Ludlow.json (first
60 lines); images out/S0/Ludlow.png, out/S0/Prachatice.png, out/S3/base/Ludlow/1850.png;
docs/research/sim-architectures.md (headings only, by grep). Two web searches (agent-based trade/market
models; Barthelemy et al.), used only as pointers.
