# Town fabric strategy review, blind reviewer A

Scope: streets + plots + buildings for the M2 organic town core. Written from the spike folders, the
C1 catalogue, K0 table and `docs/research/*.md` only (list at the end). I saw six renders. What I saw is
marked "saw"; what I infer is marked "infer".

## 1. Diagnosis

### 1.1 The one fact that does not move
- Our plot+building layer (B1) on REAL streets passes the blind lineup. Our streets under B1 fail
  (S1, O2, every skeleton). So the missing thing is not house shapes. It is the fabric a real
  street+plot history leaves behind.
- K0 says what that fabric is (real p50 vs ours): faces per 600 m window 51 vs 3; block-area CV 1.70 vs 0.39;
  junctions/km 14.6 vs 5.7; footway/path share 0.40 vs 0.00; deg-3 share 0.18 vs 0.05. Total street length is 0.41x.
  Dead ends and junction-angle SD already match. So angles, curvature and "organic look" of single
  streets were never the gap. Mesh density and, above all, **heterogeneity** were.

### 1.2 Why each family failed (my reading, across the 11 attempts)
1. **Numbers were satisfiable by the wrong thing.** Plan-units G0 gates, W2a/W2c, F3c, G1c-split all met
   density, cells or through-street gates with lattices, combs or foam. K0 itself shows density can be hit and
   the eye still rejects: y-fork 1930 is 377 m/ha (real 222-511) and still looks like a fishbone (saw y-fork.png).
   Cp6 to cp7 got worse under numeric tuning. Any plan that gates on K0-style numbers will repeat this.
2. **The macro frame is authored or invented from outside, then a mesh is poured into it.** Every
   rejected sheet shows the same signature (saw): parallel rungs or rows at near-constant spacing
   (K1 y-fork, linear-market, F3c, G-AP1), square ring road round a square market (S1 E/F/G/H, G-era
   a1-b4, and L1 made the ring worse), loops and lollipops (S1 G), straight spine warped onto the site.
   Real windows (B1 and S1 panels A-C) have no ring around the market, spacing varies by factor 5 or more
   within a few blocks, and there are large unbuilt blocks next to courtyard-sized ones.
3. **Block-size heterogeneity is the real signature and nothing generated it.** Real face CV 1.2 to 2.5
   (Courtat reads log-normal mixtures as multiplicative subdivision over time). All our generators use
   one pitch parameter (SIDE_SP, lane offset 27-43 m, strip depth), so CV stays 0.3 to 0.9. A per-rule
   random jitter does not make it heavy-tailed; a process that subdivides at different scales in different
   places and dates does.
4. **Footpaths and ginnels were never part of the model.** Real 40% of length is path/foot/pedestrian. These are
   building-scale objects (gaps between plots, entries to backland, links across blocks). Street-graph
   generators do not know where buildings are, and L1's rays (target only taken from K0, 20-60 m gaps,
   perpendicular to the next street) reached foot share 0.06-0.18 and block p50 2-3x real. L1 itself concluded
   that after-the-fact fixing is a stopgap.
5. **The lineup is partly a density/extent test and we have not separated that.** Saw: S1 D-H and G-era show
   a small patch of buildings in a large empty window; real windows are full. Built cover of block land is 0.08-0.12 vs 0.25-0.45; G-era
   peaks at about 10% of the window, York 5-8x denser. Generated towns are 4000 inhabitants (R0 about 240 m) in a
   600 m window, real windows come from towns of tens of thousands. A viewer can pick ours out on extent alone.
   This confound may be dominating the verdict and should be removed before any approach is judged.

### 1.3 The owner's synergy note: partly supported
- Supported: B1-on-real passes, product-on-B1 fails, and what is missing from our streets (ginnels,
  backland access, fine mesh near the core, varied block sizes) is exactly what plot history creates. The
  skeleton SPIKE's own rule R-ERA ("a street appears only when plots it serves are taken up") is the same idea
  and was only half implemented (rows by distance rank, not by taken-up plots).
- Not supported as "never tried": F3/F3b/F3c was plot-led growth (streets from plot series), and G1/G1b
  was street-only point-connect growth (Courtat/Barthelemy). Both are growth models; they gave ladders and
  foam/pockets. The coupling has to be **irregular and two-way** (plot state decides where lanes can appear, lane
  appearance decides where plots go next), at several scales, not a lane at depth+3.5 m behind each series. F3's
  failure was the regular normal-marching, not the idea of coupling.
- Also not supported: that the macro structure (through routes, market form, bridge, church, gates) is
  plot-derived. Real towns' armatures follow routes and topography; the existing route/market code
  (`routeApproaches`, F2 market unit, "held up" per the methods doc) should stay as the armature.
  The old 1250 columns of K1 linear-market read as a plan (saw); the rest is where it breaks.

## 2. Growth models, explicitly

**For** one kind, **against** the others as the generator.

- *Street-only growth* (Courtat 2011, Barthelemy-Flammini 2008, Weber 2009 street stage, Parish-Muller L-system):
  already built in plan-units G1/G1b, face-division G1c. Result: comb, pocket loops, lattice. Against.
  Useful only as vocabulary (snap, look-ahead, relative-neighbourhood link rule, reuse halves cost).
- *Plot-led growth with regular lanes*: F3 family. Ladders. Against in that form.
- *Agent/land-use simulation* (Lechner, Groenewegen, Weber traffic): heavy, hard to tune, hard to keep
  byte-deterministic, no burgage morphology. Against.
- *Texture/example synthesis from OSM* (Aliaga 2008 style; O2 collage): O2 failed on seams and fragmentation, and ODbL
  is open. Against for now.
- *Coupled plot-cycle growth* (burgage cycle applied to streets; prior art: Conzen's burgage cycle, Bereczki 2024
  Miskolc method where gaps between series become lanes and the plot is the primitive, Emilien 2012 road-led
  parcel conquest, Weber 4D time stepping, and aggregation models such as Batty-Longley DLA from memory, not read).
  **For.** No published system does exactly this for burgage towns (generation-approach.md says the same), so
  this is our design, with real towns as the test set.

What it needs:
- State: street graph (edges dated), occupancy (B1's 0.5 m raster worked; plots as irregular-width series),
  demand/land value field (market distance, route class, water), era clock.
- Operators, each local and stochastic with stable-id streams (no draw-order dependence):
  (a) frontage fill (B1, existing); (b) **backland access**: when a plot's rear is deeper than a threshold and
  rear building is placed, cut a ginnel along a plot boundary from front street to backland, optionally a
  back lane along the back line; (c) **desire link**: where network detour/Euclid ratio is high between two
  built points, add a path (heavy-tailed length); (d) **side street from a plot gap** at a seam between
  series, ending in a close or on another street; (e) widening/promotion of a lane that has plots on both sides;
  (f) 1930 clearance/infill. Heavy-tailed scales, not one pitch.
- Armature in: routes, market frame (widening, not ring), church, bridge, castle, gates from existing code.
- Era-dating is native: every edge and plot is born at a step.

## 3. Options

### Option 1 (recommended): coupled plot-cycle regrowth, tested first by inversion on real armatures

Assumes: (i) the real fabric is mostly the product of local plot-driven operators on a thin armature;
(ii) our armature (routes, market, church, bridge) is good enough or can be authored lightly; (iii) heterogeneity
comes out of multi-scale operators without target-fitting to numbers.

Why it might succeed where others failed: it generates the thing K0 says is missing (small irregular blocks, ginnels,
heavy-tailed faces) as a side effect of building-level rules instead of as a street-layer target; B1 already passes,
so the buildings come free; era growth falls out of the process; and the first test removes the armature as a variable.
Why it might fail: operators produce rungs and combs again (F3); ginnels at plot seams look dotted; tuning drifts
by number (the cp6/cp7 trap); armature from our site code may itself be the visible problem.

Cheap first test (about 2 cards, no product code): **inversion on 4 SOURCE towns (not the pool)**. From the
C1 OSM data keep only the armature (classes primary to tertiary, market/pedestrian polygon, bridges, church,
castle), delete residential, service, footway. Run B1 + operator (b) and (c) single-stage (static, not yet era
stepped). Render beside the same town with the real minor streets under B1 (control). One tuning round, on source
towns only. Owner looks for two minutes: can the regrown fabric be told from the control?

Kill criterion: after one tuning round, the inversion panels are picked out by Alexey in more than the controls plus
one on fabric cues (rungs, dotted ginnels, uniform blocks), OR K0 footpath share < 0.2 and face CV < 0.9 remain
(reported, used only as a "nothing happened" tripwire). Then stop, go to Option 3. No second tuning round and no
fix card 4.

Cost: spike to CP-A about 6 to 7 cards: step 0 (below) 1; inversion harness 1; operators b,c 1-2; operators d,e +
era stepping 2; lineup on our sites (real-armature replaced by ours) 1. Then wave expansion about 8-10 build cards.

Step 0 (applies to every option, 1 cheap card): remove the extent/density confound. Generate towns at a size and era
where the 600 m window is filled (P 15000-30000, era.to 1930), or compare against real windows taken from a smaller
town's whole extent; re-run S1 and G-era renders only. If the S1 panels are still picked easily on extent, that is
a protocol finding, not a fabric finding.

### Option 2: authored armature + building-derived micro-network, no time stepping

Assumes the macro frame can be authored (K1 types trimmed to routes, market, church close, a few back lanes) and that the
micro layer is derivable from the buildings: run B1 first on the armature, then derive paths as the medial
axis of unbuilt gaps between clusters, keeping a heavy-tailed random subset that connects two streets or a street
and a backland group. Era by dating the armature edges and running B1's era phases.

Why it might work: cheapest route to the K0 footpath/junction/face gaps; uses the proven B1; negative space is what OSM footways
literally follow. Why it might fail: the authored armature is what produced the "pasted fishbone" look (saw K1 sheets);
no time coupling means block sizes still come from one process; era sheets will show streets that do not grow
with the plots. It is Option 1's operator (b) without the loop.
Cheap first test: same inversion test as Option 1 with the static derivation only (this is stage 1 of Option 1;
if it already passes, Option 2 is a fine shipping point).
Kill: same as Option 1, plus any era sheet where Alexey says the streets do not grow believably.
Cost: 4 to 5 cards to CP, 6-8 build cards.

### Option 3: stop the street-realism chase, descope the product claim

Assumes: B1 is proven on real or user-supplied streets, and the lineup bar (indistinguishable from OSM windows) is higher
than the product needs. Keep land-first streets + L1 marketEdges/path class + denser burgage (the G-era density
finding) and sell the editor: import/draw streets, burgage fill on top, era phases. State openly that generated
street plans are "plausible stylised", not lineup-grade.
Why it might work: no new unknown; the G-era sheet's flagged defects (empty market frame, unfronted streets, low climax cover)
are wiring and constants. Why it might fail: the owner has called the current output garbage; this makes it a
smaller garbage unless step 0 shows the density confound was most of the verdict.
Cheap first test: step 0 plus one density raise (climax cover to 0.25) and a look. Kill: owner still says "off" on a 1930 sheet.
Cost: 3 to 4 cards. This is the honest fallback if Option 1 is killed. It is not a failure state; it is a scope decision for Alexey.

Considered and not offered: another skeleton revision (K1r; owner has called it a dead end and the SPIKE already
says no second revision), another street-only growth tuning (three tries, same family), WFC/field meshes (vetoed or
lattice), fragment collage (closed, seams), ML/learned synthesis (licensing, determinism, cost).

## 4. How to judge

- Gate is the blind lineup, but only on the **held-out pool** (Beverley, Richmond, Telc, Freistadt windows),
  never the 11 source towns, and only after step 0. Picks and cues recorded before the key is opened.
- Run the **inversion** test before the era sheet: real armature in, regrown fabric out, control = real streets under B1.
  This separates "infill model" from "our armature". Report both.
- Era sheet: same site at 1250/1600/1850/1930; judge that streets appear where plots were taken up, not by number.
- K0 numbers (face CV, junction/km, foot share, faces) are reported beside sheets as tripwires for "nothing changed",
  never as gates; a pass on numbers with a failing eye counts as a fail.
- Strongest eye cues to name explicitly in the lineup form: ring road round market, rung/row spacing, empty
  interior, rim of town in window, uniform block size.

## 5. Recommendation

Option 1, started with step 0 and the inversion test, hard-stopped at one tuning round; if the inversion test fails go
to Option 3. Option 2 is the shipping fallback inside Option 1's own sequence (its stage 1), so no separate decision
is needed. Do not spend another card on skeleton type revision or street-only growth.

## 6. Open uncertainties
- Step 0 could show the density/extent confound is most of the failure; then Option 3's cost and risk both fall.
- I did not see the approach-review render, O1, O2 sheets or product code; B1 is "plot+building on real streets"
  but has no plot cadastre (its own findings); operators b/d need real plot boundaries, so the product burgage
  module's plots must be checked first.
- Operator (b) outcome is unknown: dotted ginnels at seams may read as stamped-on. Heavy-tailed scale and
  reuse of existing building gaps are guesses.
- Armature from our site code is untested under the lineup; K1 1250 columns are the only evidence.
- OSM/ODbL: inversion and calibration use OSM only inside spikes (allowed); if the owner later wants shipped
  parameters derived from OSM, that is a licensing question I did not resolve.
- Prior art for coupled growth (Batty-Longley DLA, Conzen cycle as a generator) is from memory and the research docs; no
  web checks were made.

## Files read
AGENTS.md (via the brief context), scratch/fabric-review-brief.md;
spikes/M2/skeletons/{SPIKE.md, FINDINGS.md, FINDINGS-K0.md, FINDINGS-L1.md, out/K0/table.md};
spikes/M2/oracle/{REPORT.md, FINDINGS.md, out/C1/FINDINGS.md, out/B1/FINDINGS.md, out/S1/FINDINGS.md,
out/O2a/FINDINGS.md, out/O2b/FINDINGS.md, out/G-era/FINDINGS.md};
spikes/M2/{plan-units,wfc-fabric,frontage-first,land-first}/REPORT.md;
docs/research/{generation-approach.md, organic-town-methods.md};
renders: skeletons/out/K1/y-fork.png, skeletons/out/K1/linear-market.png, skeletons/out/L1/before-after.png,
oracle/out/B1/lineup.png, oracle/out/S1/lineup.png, oracle/out/G-era/era.png.
Not read: the other docs/research files, SPIKE.md of oracle/plan-units/wfc/frontage/land-first (reports only), code.
