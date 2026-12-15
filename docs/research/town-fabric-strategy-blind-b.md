# Town fabric strategy review, blind reviewer B

Reviewer B, independent. Read only the brief's list. Renders viewed (6): skeletons/out/K1/y-fork.png,
oracle/out/B1/lineup.png, oracle/out/S1/lineup.png, skeletons/out/L1/before-after.png,
oracle/out/G-era/era.png, approach-review/town-s0.png. I did not open the key files, so I cannot say which
B1/S1 panels are real. Labels "seen" and "inferred" below are literal.

## 1. Diagnosis

### What the evidence establishes (seen or measured)

1. **The plot+building layer is not the failing component.** B1 on real OSM streets passed the blind lineup
   (item 7). Item 8 (S1) put the same B1 layer on our streets and failed. Item 6 (O1, generated buildings)
   failed on buildings. So the one controlled swap that exists says: B1 is good enough; our street graphs
   are what the eye rejects. The owner's "buildings/streets split" is therefore not, by itself, what failed.
   Every street generator was judged with a layer that works when the streets are real.
2. **What the eye sees in S1 (seen, panels D-H generated; A-C real):**
   - big empty interiors and a thin tree-like web, with houses as isolated strings along a few long lines;
   - a bare rectangular lawn market inside a rectangular ring road, on every generated panel. No real panel
     has it. This is a shared tell independent of everything else;
   - the generated panels show the edge of a small town (void on 1-2 sides), while real panels are built
     edge to edge. Inferred: some of the lineup signal is town size and window placement, not fabric. A 600 m
     window on a P≈4000 town (R0≈240 m) will always show the rim. The lineup should be fixed before it is
     trusted again (see 5).
3. **The measurable gap is mesh density, not angles** (K0): junctions/km 5.7 vs 14.6, closed blocks 3 vs 51,
   footway share 0 vs 0.40, face CV 0.39 vs 1.70. Junction-angle SD and dead ends already match. Matching
   angles has never been the problem.
4. **Numbers are gameable and have been gamed three times.** G-AP1, G1c-split and W2c all passed gates on
   density, through-street length, cells and angle spread while looking like lattice/estate/foam to the eye.
   The skeleton sheet (K1 y-fork, seen) repeats it: 1850 length and face count land inside the real envelope,
   and the picture is fanned ladders of near-parallel rungs. Do not use numbers as gates for the street
   graph again.
5. **Eleven attempts share one structure.** Streets (abstract graph, or authored template) first, filled
   afterwards. Every variant differs only in how that graph is produced: growth (1, 4), subdivision (2, W2c),
   frontage lines (3), constraint solving (5), real fragments (9), authored templates (11). The plan-units
   diagnosis names the mechanism: density arrives as whole streets, and the fine network of a real town is
   the residue of plots, yards and passages, not a set of streets each won against a clearance rule. Its own
   kill criterion said: if density and gates pass and it still looks wrong, test **buildings-as-residue** or
   example-based. The project then went to skeletons instead. Buildings-as-residue has never been run.
6. **L1 is informative in the opposite direction from how it was filed.** Adding paths, bending and a market
   frame to the old graphs moved junctions/km from 2.9-7.1 to 10-12.6 and blocks from 1-13 to 13-30, and the
   sheet (seen) still reads sparse, with ray cut-throughs that look like scratches. The fine network cannot be
   added afterwards by geometry; it has to be caused by something (a building needing access).
7. **The era sheet shows a second, separate fault** (seen): at every era the plots are one row deep along
   streets, 1930 looks like 1600, and the market frame is empty. That is the burgage module's density
   problem (owner already noted it); it is independent of street shape and should not be conflated.

### What is inference

- That no generator can currently be built whose street graph is chosen *a priori* and passes. I hold this
  at about 70%, not more: attempt 11 did not reach its lineup, only CP-K-skel.
- That the real arterial skeleton (routes, market, a few curved through-streets) and the real fine fabric
  are two separable problems. The authored-template route tried to solve both with one object. The
  arterials of real towns are few (3-4 approach roads, K0 `len_major` 36 m/ha); the fine fabric is 80-90%
  of length. They have very different causes and should be tested separately.
- That the owner's verdict on the skeleton sheets (the K1 sheets show hand-made ladders) says nothing
  against street-first authored plans in principle. It says the generated fine fabric inside them is wrong.

### On the owner's note (growth models)

Partly agree, with a correction. "Streets and buildings work in synergy" is right as a *process* statement
(Conzen's burgage cycle: plots first, passages cut through frontage, backland gets access, lanes become
streets when they gain frontage). It is wrong as a diagnosis of the pipeline, since a separate plot layer
already passes on real streets. The useful content of the note is: **the fine street network must be an
output of plot and building take-up, not a pre-placed input.** That is a specific growth model, not "a
growth model" in general. Detail in section 3.

## 2. Growth models, explicitly

| Kind | Prior art | Our evidence | Verdict |
|---|---|---|---|
| Street-network growth (point-and-connect, local optimality, L-system) | Courtat 2011, Barthelemy-Flammini 2008, Parish-Müller 2001, Weber 2009 | Run as G1/G1b (Barthelemy connector, dated phases): comb, pocket loops, foam, 3-5% acceptance; with clearance cut to 0.4x, density rises but pockets stay. No plots in any paper. | **Against as the base.** Fine as a tool for arterials. |
| Subdivision / face-division | Parish-Müller lots, Yang 2013, land-first, G1c-split | Lattice or estate every time; passes numeric gates. | Against. |
| Plot-series growth / parcel conquest | Bereczki 2024 (Miskolc, chained series, jitter, deletion), Emilien 2012 | Frontage-first F1-F3c were this with streets as marched ribbons: ladders. Bereczki's macro layout is authored per increment; it is not automatic. | Partly for: as the plot primitive, not the macro layout. |
| **Burgage-cycle / access-driven co-growth** (plots, backland, passages, lane promotion over time) | Conzen (qualitative); Duarte 2007 (Marrakech, lanes as residue); Bulbul 2023 (path reuse halves cost, hierarchy emerges); Weber (time-stepped lots). No procedural paper models the cycle (docs/research found none). | Never tested. B1 already has the occupancy-raster and backland rules; the burgage module has era density phases. | **For, as the one untested hypothesis.** Novel work, no published recipe. |
| Agent / land-use simulation | Lechner 2004, Weber traffic | L-size, hard to tune and keep deterministic, no organic claim. | Against. |
| Example-based synthesis | Aliaga-Vanegas-Benes 2008; our O2 | O2 as 125 m fragments failed (seams, 49-97 components). Whole-core transplant not tried. | Conditional on the ODbL decision. |

What a co-growth model needs: a persistent plot entity (id, frontage edge, age, owner-free "taken-up" state);
operations on it (take up frontage, subdivide, amalgamate, build backland, cut a passage); an **access rule**
(every building must reach a street within X m of walkable path; if it cannot, an access path is cut and
becomes an edge); and a **promotion rule** (a path that gains N fronted plots becomes a lane, then a street).
The time step is the era layer, which already exists in the product contract. Hierarchy comes free from
path reuse (Bulbul). Calibration constants exist already (B1 K_FRONT, backland rates, K0 targets).

## 3. Options

### Option 1: Perceptual ablation of real towns (diagnose before building)

- **Assumes:** the eye uses a small number of street features. B1 on real streets passes, so the set of
  features is bounded: take a real pool-like town and degrade only its streets toward ours, one feature at a
  time, with B1 buildings on top.
- **Why it might succeed where the others failed:** all eleven attempts guessed the discriminating feature
  from metrics, and metrics proved gameable. This finds it by the actual judge. It also calibrates the
  lineup (does it detect each degradation?).
- **Cheap first test (2 cards):** from the 11 source towns, produce a ladder of variants of one window each:
  (a) real; (b) drop all footway/path/steps; (c) also drop every degree-2 chord that closes a block under
  120 m; (d) also straighten all edges to chords between junctions; (e) replace the market boundary with a
  rectangular ring on a lawn; (f) crop to a built-edge-to-edge versus rim window. Run B1 on each. Owner
  names the odd one out on one sheet (≤ 20 panels).
- **Kill criterion:** none for the strategy; it is a 2-card investment. It fails only if nothing is
  detectable until (e)/(f), which would mean that most of the "street" verdict was the market frame and the
  window, and then Option 4's price drops sharply.
- **Cost:** 2 cards plus one owner look. **Use:** run first, regardless of what follows.

### Option 2: Residue growth: arterials given, fine network grown from take-up

- **Assumes:** the arterial skeleton (approach routes, market, a few through-streets) can be produced or
  borrowed separately, and everything else follows from plot and building take-up with an access rule.
  This is the plan-units diagnosis's untested "buildings-as-residue", made concrete.
- **Why it might succeed where the others failed:** all prior routes place streets first and demand that
  the fine network is correct on arrival. Here the fine network cannot be sparse unless frontage is sparse,
  and the density of fronted length is exactly what the S1 failure (cover 0.08-0.12 vs 0.25-0.45) shows. It
  also reuses the one component that passes (B1) and produces irregular, not parallel, lanes because passage
  position follows plot geometry and backland, not a row generator. The decoupled test below isolates this
  mechanism from the armature, which has confounded every previous test.
- **Cheap first test (3 cards):**
  - Card 1: take real OSM main-class edges only (primary..tertiary plus the market boundary) from the four
    pool towns (allowed in spikes). Run B1 frontage fill plus a residue loop for 3 time steps: backland
    buildings in holes with depth > 25 m get an access path to the nearest street (least-cost, reuse halves
    cost); a path with ≥ 3 fronted plots promotes to lane; plots along the new lane; repeat. Output a
    street graph + buildings.
  - Card 2: lineup protocol as written, 8 grown windows vs 4 controls (real streets + B1) on the pool
    windows, street-only line render beside each, with the windows fixed per Option 1's finding. Numbers
    reported, not gated.
  - Card 3 (only if card 2 is a pass or near-pass): replace real arterials by K1/skeleton or by routes
    from our site model, rerun.
- **Kill criterion:** after card 2, if the owner names grown panels more often than the controls plus one,
  or names a street cue (ladder, lattice, foam, empty interior) on more than one grown panel, drop the
  residue hypothesis. One tuning round only, then stop; no second revision.
- **Cost:** 3 cards to the verdict, about 3-4 more to integrate the access/promotion operations into the
  burgage module. Medium risk: the loop is new (no published recipe), and J-turns of lane promotion could
  recreate ladders if promotion spacing is regular. Mitigation: promotion only where frontage already exists.

### Option 3: Whole-core transplant of real plans (example-based)

- **Assumes:** the owner permits OSM-derived geometry in the product (ODbL; my understanding, unverified, is
  that shipping coordinates makes a derived database with share-alike duties, while a rendered map is a
  Produced Work with attribution; that is a legal decision, not mine). Whole 600-1000 m cores, not 125 m
  fragments, so seams disappear.
- **Why it might succeed where the others failed:** it is the only option for which the passing result
  (B1 on real streets) is the output, not an approximation of it. O2 failed on seams and fragmentation;
  a whole core has none. The K1 fitter's spine warp (the one part K1a flagged as load-bearing) can fit it
  to the site's routes.
- **Cheap first test (3 cards, spike, OSM allowed):** take 6 of the 11 source cores, warp each onto 3 of our
  sites by the K1a spine warp plus smooth bending; cut at water and reserved land; B1 on top; lineup vs
  controls.
- **Kill criterion:** more than ~25% of edge length cut by water/reserved land, or the owner names warped
  panels more than controls plus one (warping visibly shears the grid or flips the old angles).
- **Cost:** 3 cards to verdict; 4-5 more for era dating of real edges (a real edge has no `since`; classes and
  distance from market give a heuristic) and selection by site. Variety is bounded by the catalogue (15 usable
  towns × mirror/rotate/crop), and it is not a generator in the sense the roadmap promised. Blocked until
  the owner decides on ODbL.

### Option 4: Stop and descope

- **Assumes:** eleven attempts is enough evidence that "indistinguishable from real" is not reachable with
  authored/generated street graphs inside the budget, and that the M2 goal can be restated as "reads as a
  plausible stylised generated town" (Watabou-class), judged by eye by the owner.
- **Concretely:** keep land-first + L1 fixes (market ring, path class) + the burgage module; fix the market
  frame and fronted-density (the G-era faults, which are wiring issues); drop the blind lineup as the
  pass criterion for M2, keep it as a stretch measure. Move on to M3.
- **Why consider:** the product exists, L1 closes part of the measured gap, and the owner is already saying
  "dead end." It is the honest choice if Options 1-2 fail.
- **Kill criterion:** none; it is the floor. **Cost:** 3-4 cards of cleanup, then the milestone moves on.
- **Cost to the owner:** admits that the lineup goal was missed.

## 4. Recommendation

Run **Option 1 immediately** (2 cards, one owner look). It is cheap, it re-calibrates the lineup, and it
turns "хуйня" into a ranked list of what the eye uses, which decides how much work the rest needs.
In the same stretch run **Option 2's decoupled test** (cards 1-2), because it is the only unexplored
hypothesis that fits the owner's synergy note, uses the part that works, and gives information whether it
passes or fails. Ask the owner now, in parallel and independently, the **ODbL question for Option 3**: if
the answer is yes, Option 3 is the fallback with the highest chance of passing the lineup; if no, the fallback
is Option 4. Set a hard budget: if Option 2 fails its lineup and Option 3 is unavailable, descope (Option 4)
without a further strategy review.

I would not start another street-first generator, a new WFC/mesh attempt, or a generator tuned to the K0
numbers. The skeleton route (11) should not be extended before Option 1's findings; its K1 sheets show the
same row-ladder fabric as before.

## 5. How to judge

- **Blind lineup, owner and one outside viewer if available**, protocol as in skeletons/SPIKE.md. Pass:
  generated panels named no more often than the controls plus one, and no street cue on more than one
  generated panel.
- **Repair the lineup before reuse (inferred from the S1 sheet):** crop generated panels to the built-up
  area (or generate larger towns), so rim voids are not a tell; give the generated and real panels the same
  market-frame treatment or exclude it from judging until Option 1 says whether it matters.
- **Include a degraded control** from Option 1 so a "no tell found" result can be trusted.
- **Pre-register** the cues the owner will name before opening the key; do not tune after seeing the key.
- **No numeric gate** for street graphs. Report K0 numbers beside the sheet for triage only; they have
  passed lattices three times.

## 6. Open uncertainties

- ODbL status of shipping OSM-derived geometry (owner decision; my reading of the licence is unverified).
- Whether the S1 failure was fabric or the window (rim voids, ring road around a bare lawn); I could not
  separate them from the renders. Option 1 does.
- Whether real arterials can be produced by our site model with the right look. The K1 spine warp and
  W1a routes (sinuosity 1.00-1.05 vs real up to 1.3) are straighter than real; untested for lineup.
- Whether the access/promotion loop produces irregular lanes or just another regular rung system. It has no
  published precedent; a one-tuning-round limit stops it from becoming attempt 12.
- Era dating of anything not grown by time-steps (Option 3) is a heuristic.
- I did not read docs/design/** or the excluded files; there may be product constraints (the StreetInput
  seam, M3 interfaces) that change integration cost.

## 7. Files read

AGENTS.md (via the project instructions); scratch/fabric-review-brief.md; spikes/M2/skeletons/{SPIKE.md,
FINDINGS.md, FINDINGS-K0.md, FINDINGS-L1.md, out/K0/table.md}; spikes/M2/oracle/{REPORT.md,
out/C1/FINDINGS.md, out/B1/FINDINGS.md, out/S1/FINDINGS.md, out/G-era/FINDINGS.md, out/O2a/FINDINGS.md,
out/O2b/FINDINGS.md}; spikes/M2/{land-first,frontage-first,plan-units,wfc-fabric}/REPORT.md;
docs/research/{README.md, plan-units-diagnosis.md, organic-town-methods.md, burgage-cycle-density.md,
through-streets-and-blocks.md (first 40 lines)}; renders listed at the top. Not read: spike SPIKE.md files
other than skeletons, B0/B2 findings, code.
