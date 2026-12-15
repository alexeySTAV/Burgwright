# Fabric red team: why six approaches failed the look test, and what to do

Date 2026-12-15. Independent reviewer (agent mode). Status: research, no code run beyond rendering SVGs to PNG
in `scratch/rt/`. Images viewed: 4 (sheetW2c.png, G-AP1/sheetA.png, gallery-cp7 city-s0-core, F3c town-s0).

**Process disclosure.** The brief said to write Phase 1 before reading `plan-units-diagnosis.md`. I did not manage
that: I read that file (and skimmed the amendment 32/33 "Why" sections, wfc-fabric W2 reports and
organic-town-methods section 9) before this file existed. Phase 1 below was reasoned from the REPORTs and renders
first, and I mark which points I had *before* reading the prior diagnosis. Points 1 and 2 overlap what
plan-units-diagnosis already says, so treat them as confirmation, not independent evidence. Points 3 to 5 are the
ones I reached on the images alone.

## Phase 1. Blind diagnosis

### What the six failures have in common (mechanism)

All six are **one-pass, stationary generators of a street graph that is fitted to marginal statistics, and
everything they place is placed into an empty, featureless domain.** Four sub-mechanisms follow.

1. **The street graph is the unknown; the mass is derived from it.** (Overlaps prior diagnosis.) Streets
   1, 3, 4, 5, 6 place the network first and hang plots on it. Real fabric reads the other way round: buildings,
   plots and yards accumulate, and most street length (51 to 53 percent in Alnwick and Ludlow, REPORT W1 refstats)
   is lane, ginnel and yard access left between them. But approach 2 (land-first) *did* fill space and still failed,
   so this is necessary, not sufficient.
2. **Time is a parameter, not a process.** Phases with dates (G1b, Courtat) set a parameter vector per phase; they
   do not let phase 2 cut through, bend around or build over what phase 1 left. Result: no layer is ever
   *constrained by an earlier layer's accident*.
3. **No geometry in the output is explained by anything.** (Mine, from the renders.) In Alnwick and Ludlow every
   kink, taper and wedge-shaped block has a cause you can nearly name: a burn, a castle bailey, a churchyard, a
   former field boundary, a wall line, a market that was infilled, a planned burgage range grafted onto an older
   lane (Ludlow's south-east block is an almost orthogonal planted grid next to organic lanes). In every output the
   only geometry sources are (a) a smooth field (W2c cross field, F3c bearing), (b) noise, (c) the fixed inputs.
   The result is geometry that is *uniformly* irregular, which the eye reads as "estate", "alien" or "grid with
   jitter". The references are *non-stationary*: patches of different regime (orientation, plot width, age, block
   size) meeting at seams, with big incompressible objects (castle, church, precinct) that streets must go round.
4. **A bounded blob with a rim.** (Mine.) Every output is a disc: concentric rim street, open ground outside, plots
   one deep along the edge (W2c sheet: ring-and-spoke "estate" outlines; G-AP1: islands of ribbon blocks with white
   between; F3c: a clean hull). The OSM panels are crops of a *continuous* fabric that runs off the frame with no edge
   logic. There is no outward decay (burgage tails into closes, then fields), and no
   ring road that is really a line of former back lanes.
5. **Plot and building texture is uniform.** (Mine.) F3c, G-AP1 and cp7 all use the same species of plot: straight
   parallel strips, near-constant width, fronting a street. The Alnwick panel mixes terrace strips, deep
   backland buildings, courts, a few big institutional footprints, and buildings that are not parallel to any street.
   Even a perfect street graph would be undercut by this layer; since the street graph was never shown with a
   non-uniform plot layer on top, the failure cannot be attributed.

### What the references have that no output has

- Mixed street-length hierarchy: 2 to 4 long through streets (p90 through-length 247 to 350 m, W2c0 table) plus a
  long tail of 15 to 30 m lanes, and many dead ends that are *typed* (yard, court, ginnel), not accidents.
- Wedge, triangle and trapezoid blocks produced where two orientation regimes meet. All outputs make blocks that are
  rectangles, sectors of an annulus, or blobs.
- Large non-residential incompressible footprints that streets bend around.
- Backland: buildings with no street frontage, reached through passages cut through the frontage.
- Figure/ground at a different scale: buildings 20 to 30 percent of area, widely varying sizes (short side
  quartiles 6.9 to 11.6 m), not a constant strip.
- No visible boundary.

### Why the gates failed to predict the look

1. **Marginals, not joint structure.** Density, junction-angle spread, block-area CV, through-street length, T share
   are all one-point statistics of a graph. The look is carried by *spatial correlation*: which orientations sit next
   to which, whether a street continues, whether a block's shape is explained by its neighbours. W2a had spread 32,
   density 188 to 211 (all in band) and was worm loops; F3c, G-AP1 pass angle gates on lattices.
2. **Goodhart on 3 to 4 references.** Bands are the min/max of Alnwick, Salisbury, York widened 10 percent; the
   generator is then tuned or bisected to land in the band. A band of n=3 contains many bad images. The W1 mesh
   gate (spread at least 22) actively pushed the mesh to produce the zig-zag (amendment 32 says this itself).
3. **Gates are fought one failure behind.** Each new gate is derived from the last rejected render. It cannot
   catch the *next* species of failure, and the next approach produces one (comb, then foam, then lattice, then
   worm, then estate). Item 7 street shape was added after W2a and W2c passed neither, but the new failure
   (estate) was not on it.
4. **Gates are on the street graph; Alexey judges a rendered figure/ground** (streets plus plots plus buildings
   plus open ground). Different object.
5. **No discrimination test.** Nobody ran the question "can the gate set separate *held-out real towns* from
   outputs, and can a gate-passing *real* town look wrong?" The only measure of gate validity was whether the last
   failure failed it.

## Phase 2. Critique of the prior reasoning

### Where the prior reasoning was right
- `plan-units-diagnosis.md` (blind part): street-as-primary-entity, refuse-on-conflict cannot infill, keep-out
  scale equals block scale, no burgage-cycle ordering. I agree with all four and they match my points 1 and 2.
  Its note that land-first "is dense but undated, homogeneous" is the bridge to my point 3.
- Amendment 32's finding that the gates gave a false positive and that the W1 mesh gate corrupted the mesh is correct
  and unusually honest.
- `wfc-fabric.md` item 9(a, b) predicted the likeliest failure ("warped grid or ladder") and the 30 percent pass
  odds. It was right.

### Where it went wrong
1. **Recommending the method that the diagnosis argues against.** plan-units-diagnosis says the street must not be
   the primary entity and recommends G1c "fill-the-largest-hole", still street-first (points and links); G1c-split
   then became lattice bands. The diagnosis was right, the remedy repeated the fault. Likewise wfc-fabric solves
   *edges*, so the street is again the primary variable, and the W2c verdict itself says it is "drifting back to
   streets-first-then-fill".
2. **Treating each failure as a parameter or rule problem inside one family.** Fixes after W2a (continuation rule,
   field-aligned mesh) cured the named symptom (worm loops; lines now 81 to 89 percent of length in runs of 100 m
   or more) and produced the next one. Amendment 32 correctly spent Alexey's "pre-registration exception", but a
   rule exception inside the same family is the wrong lever (3 amendments plus 2 fix cards on one component by the
   time W2c ran).
3. **Hard constraints in a solver whose only variable is the edge label.** W2c: with continuation rules hard the
   solver thrashed (7549 rung-4 events at lambda 5); softened, the solver had nothing to prefer except the rim.
   That the budget flowed to the ring-shaped rim is predictable: the field *is* ring-shaped near the boundary
   (organic-town-methods, WFC report W2c verdict).
4. **Option-3 kill route withdrawn on the owner's reading only.** "Descope to land-first" was rejected twice as a
   dead end; fine, but the kill route then disappeared and was replaced by a more speculative approach. A
   pre-registered kill whose fallback is declared unacceptable ahead of time has no teeth. See my option 3.
5. **Never tested the downstream layers in isolation (oracle test).** No report runs *the real Alnwick street graph*
   through our plot/building/render pipeline. `grep` over the spike REPORTs finds no such experiment. If our pipeline
   on a perfect street graph does not read as Alnwick, then every fabric approach has been judged through a
   renderer that cannot pass. This is the cheapest high-value experiment not run.
6. **Gates not validated for sensitivity to the look** (point 5 of the gates section above).
7. **Organic-town-methods section 9** is a sound synthesis of papers that mostly describe French and German towns
   or flat synthetic cities; its point 8 "mosaic test: number of distinct local frames above one" is the correct
   instinct (non-stationarity) and was never made a gate. Its "unit is atomic, accepted whole" step was later
   criticised correctly by plan-units-diagnosis.

### A method family not tried (supported by `docs/research/thirdparty/`)
1. **Example-based synthesis from real fragments** (Aliaga, Vanegas, Beneš 2008, "Interactive example-based urban
   layout synthesis", pp. 1 to 2 abstract and operations: extract street network and per-parcel data from real
   fragments, then join, expand, blend). Local texture is real by construction, which attacks the common failure at
   its root. Never tried here; `rule-based-engines.md` and `plan-units-diagnosis.md` rank it 4 of 9 only because of
   the ODbL licence, not because of look quality. Merrell's model synthesis
   (`merrell-2010-tvcg.pdf`, `merrell-2009-model-synthesis-thesis.pdf`) is the family's discrete cousin: input
   exemplar, output locally similar. WFC was tried *without* an exemplar; the exemplar is what carries joint structure.
2. **Feature-driven residue** (Marrakech shape grammar, Duarte et al. 2007, AI EDAM 21(4) pp. 317 to 349: the
   lanes are what remains when houses and courtyards are laid by a grammar; Emilien 2012, pp. 809 to 818: seeds
   first, roads second, anisotropic parcel conquest). Nobody here has built it with *obstacles that explain the
   geometry* (precinct, burn, wall), and Emilien's conquest was only used in the roadmap listing, never spiked.
3. **A human or Claude in the loop** (project-specific, not in the papers): the artifact build is driven by a command
   protocol and the whole project is "operations, not mutation". An authored street skeleton plus the accepted strip-plot/
   building layer is a product that the repo already has half-built.

## Phase 3. Recommendation

All kill criteria below are pre-registered here and judged by Alexey's look on a **blind lineup** (same renderer,
same crop and scale, 3 real crops mixed with 5 outputs, labels removed, pass = he names at most 2 of the 5 outputs
as generated, or names a real crop as generated at least once, i.e. he cannot reliably separate the two groups). Numeric gates are
reported only, never decisive.

### Option 0. Oracle and harness first (one small card, a precondition for all below)
- **Approach:** take the OSM street graph of Alnwick and Ludlow (already in `scratch/osm-ref/`, ref data only
  inside a spike), delete OSM buildings, run the *existing* strip-plot and building layer (`spikes/M2/buildings`
  or product plots) on it, render beside the OSM panel with buildings. Also the reverse: render F3c/W2c streets
  with OSM-like building sets pasted in.
- **Why not the common failure:** it generates nothing; it isolates the fabric from the plot/building layer.
- **Card sketch (1 card, 3 files):** `oracle.ts` (OSM graph to model, run plots), `render.py` (blind sheet), `FINDINGS.md`.
  Judged: Alexey's blind lineup of {OSM Alnwick, ours-on-Alnwick-streets, ours-on-W2c streets}.
- **Kill / pass:** if ours-on-real-streets is singled out as generated more than half of the time, the plot/building
  layer is the blocking problem and fabric spikes should pause until it is fixed. If it reads as real, the fabric
  alone is the problem and options 1 and 2 are justified.
- **Confidence the result is informative:** 90 percent. Cost: about 1 spike card.

### Option 1. Example-based fragment synthesis (Aliaga-style) on the fixed inputs
- **Approach:** a library of fragments (street graph plus plot/building footprints) cut from reference towns, each
  labelled by role (market-side ribbon, back-lane block, riverside, edge, planted grid). The generator places
  fragments along the fixed routes and market, warps them to match route endpoints, and blends seams with a small
  continuation repair. Seams between fragments with different orientation *are* the wedge blocks.
- **Why it does not repeat the failure:** the joint statistics (orientation correlation, block shapes, backland,
  typed dead ends) come from a real exemplar; the generator never has to infer them from marginals. It is
  non-stationary by construction.
- **First spike card (1 card, 4 files):** `extract.py` (cut 8 to 12 fragments of 100 to 150 m from Alnwick and
  Ludlow into a graph JSON; Salisbury and York held out), `place.ts` (place along the town-s0 routes and market,
  rigid fit plus smooth warp, no repair), `sheet.py` (same-renderer blind sheet, 5 seeds plus river-town),
  `FINDINGS.md`.
- **Reference target:** Alnwick and Ludlow panels; held-out Salisbury and York used to test whether fragments from
  one town read as another.
- **Kill criterion:** after the blind lineup, if Alexey picks out more than 2 of 5 placed outputs as generated
  with the *warp and seams left raw*, or if more than 20 percent of fragment area needs manual trimming to avoid
  overlap or dead roads, stop. Also stop if seams alone produce a visible "collage" look that Alexey names in a
  free-text verdict.
- **Confidence:** about 40 percent that it passes the lineup at spike level; 25 percent that it also scales to 20 km
  and eras without repetition artefacts. Highest probability of a look pass of any option because the texture is real.
- **Alexey-only decisions:** (a) **ODbL**: OSM ways copied into the repo as exemplars, and *the synthesised output*
  as a derived database, may trigger share-alike on produced layouts or on the library itself; GPL-3 code does not
  resolve this. Decide whether the product may contain OSM-derived fragments, or only fragments that he hand-traces
  from out-of-copyright maps, or his own drawings. (b) Whether a "library of fragments" is an acceptable *design*
  for a generator ("algorithms only, no copied code" is about code, not data, but the intent of the rule should be
  confirmed). (c) Per-era fragments need an era-tagged corpus, which is an authoring commitment.

### Option 2. Feature-driven residue ("what the geometry is explained by")
- **Approach:** do not generate streets. Generate (1) a short list of *explaining features* in a seeded order: a
  precinct (castle/church/yard) polygon, a wall or ditch line, a burn with leat, an older lane that is later
  engulfed, two or three plot-bundles with *independent orientations* (a burgage range off each approach route, a
  planted block); (2) fill the remaining space by anisotropic parcel conquest from seeds on those bundles (Emilien
  2012); (3) the streets are the *gaps between parcel groups* plus a few explicit routes; lanes arise as access to
  backland where depth exceeds a limit. Parcels first, then streets, then buildings.
- **Why it does not repeat the failure:** a different primary entity (parcels grouped into regimes, not edges);
  non-stationary by construction; geometry is explained by a feature, so kinks have causes; there is no free-space
  rim because the outermost regime is open field strips, not a ring road.
- **First spike card (1 card, 4 files):** `features.ts` (5 hand-parametrised feature kinds, seeded), `conquest.ts`
  (anisotropic seed conquest with per-bundle orientation, no street graph at all), `streets_from_gaps.ts` (extract
  the gaps as streets, report only), `sheet.py` plus `FINDINGS.md`. 5 seeds on town and one river-town. Judged: the
  same blind lineup; secondary: the feature-explains-geometry check (every street kink within 15 m of a feature
  boundary).
- **Reference target:** Alnwick (castle plus market wedge) and Ludlow (castle plus planted grid plus organic lanes);
  Salisbury and York held out.
- **Kill criterion:** stop if after one card the lineup singles out more than 3 of 5 outputs as generated, or if
  more than 25 percent of lane length is dead-end with no typed purpose. Also stop if the output needs a ring-shaped
  rim street to look finished (symptom of the old failure).
- **Confidence:** 20 to 25 percent to pass at spike level. It tackles the diagnosed mechanisms (1, 3, 4, 5) but
  is the least proven, and the feature set is hand-authored, so the risk "reads as 5 authored regimes" is real.
- **No dependency or licence issue.** Needs no new library (Voronoi/conquest is implementable on a raster).

### Option 3. Stop the fabric search and pivot the product claim
- **Approach:** freeze M2 fabric generation. Keep the accepted plot/building layer and the market. Make the fabric an
  *input*: either authored by a person in the editor, or proposed by Claude through the command protocol as street
  polylines that the engine validates, snaps, and fills with plots and buildings. Ship generators for hamlets and
  villages (where organic is easy) and for port/industrial layers (where plan is regular), and say plainly that
  medieval-core fabric is authored or example-driven in this release. Spend the freed budget on M3 era layers.
- **Why it does not repeat the failure:** it stops asking a statistical generator to produce a look. Alexey rejected
  "ship land-first as is" twice; this is not that, because the fabric quality is moved to a place where a human
  eye (Alexey's or Claude's) is the generator.
- **First card (1 card, 3 files):** one spike where Claude (via the command protocol) is given the Alnwick OSM raster
  and fixed inputs and writes street polylines for town-s0; the engine fills them. Judged by the blind lineup.
- **Kill criterion:** if Claude-authored skeletons plus the plot layer are singled out as generated more than half
  the time, the plot layer is at fault (see option 0), not the fabric.
- **Confidence:** 55 percent it passes the lineup (a human-like drawing plus an accepted plot layer); 100 percent it
  stops the burn. Cost: it changes the product definition (project "generator" vs "assisted designer"), which only
  Alexey decides.

### Recommendation
**Run Option 0 now (one spike card), then Option 1's spike if the oracle passes.** Reasons:
- Six approaches were judged through one plot/building/render stack, never validated against real input. If that
  stack cannot render real Alnwick streets as Alnwick, no fabric work can pass, and Option 0 is the cheapest
  experiment to know. Cost: one card; information value: high either way.
- Option 1 is the only option that does not need to *discover* the joint statistics. The failure of six procedural
  approaches in a row is itself evidence that discovering them from marginals is hard.
- Option 2 is a good second spike if Alexey refuses OSM-derived fragments on licensing grounds; it is the best
  generator-without-data option I can argue for, at about 20 to 25 percent.
- Option 3 is the honest fall-back, and I recommend declaring it as the kill route *now* (this review's pre-registered
  stop), rather than waiting for a seventh failure.

Overall confidence that the recommended path gets a fabric Alexey accepts for the medieval core within two cards:
about 35 percent. Confidence that Option 0 will say something decisive: 90 percent.

### Process fixes independent of the option
- Add a **blind lineup** as the first pre-registered gate of every fabric spike card, before any numeric gate.
- Add a **non-stationarity measure** (local-orientation correlation length; share of block area that is not
  rectangular, convex, or annular sector) and **validate each gate on held-out real towns plus the known bad
  outputs** before using it as a kill.
- Stop treating one town-like disc as the output frame: judge *crops* of the figure, and generate a margin beyond
  the crop to avoid rim artefacts.

### Questions for Alexey
1. May the product contain OSM-derived (ODbL) fragments or only hand-traced or out-of-copyright ones? Decides Option 1.
2. Is "authored/Claude-proposed street skeleton plus generated plots" acceptable as the product for medieval cores
   (Option 3), if the generator cannot reach the look? Decides whether Option 3 is a pause or a pivot.
3. Does he accept the blind lineup (3 real crops among 5 outputs, same renderer, labels removed) as the pass/fail
   test in place of numeric gates?
4. Is a six-seed spike per option the budget, or should the oracle (Option 0) run first and alone?

## Sources
- spikes/M2/wfc-fabric/REPORT.md: W1 reference table; W2a verdict; W2c0 shape gate; W2c mesh and kill-test tables, verdict.
- spikes/M2/plan-units/REPORT.md: G0 gate tables and "Picture" paragraph; G-AP1 sheet.
- spikes/M2/frontage-first/REPORT.md: F1 reference measures; F3c render; land-first and G-AP1 verdicts as relayed.
- spikes/M2/wfc-fabric/out/W2c/sheetW2c.png, plan-units/out/G-AP1/sheetA.png, frontage-first/out/F3c/town-s0.png,
  gallery-cp7/city-s0-core.svg (rendered at 900 px).
- docs/research/plan-units-diagnosis.md (blind diagnosis, candidate method table, G1c recommendation).
- docs/research/organic-town-methods.md section 9 (synthesis) and deep reads.
- docs/research/wfc-fabric.md summary bullets 1, 7, 9; docs/design/M2-water-organic-village-amendment-32.md "Why"
  and amendment-33.md "Why" and "Decision".
- docs/research/thirdparty/Interactive example-based urban layout synthesis.pdf pp. 1 to 2; generation of villages on
  abritrary terrain.pdf p. 809 (abstract); Unveiling the structure of the Marrakech Medina...pdf p. 317 (abstract);
  merrell-2010-tvcg.pdf and merrell-2009-model-synthesis-thesis.pdf (family reference only, not re-read).
- Not read: amendment 29 and 30, spike-retrospective, through-streets-and-blocks, option2-red-team, generation-approach,
  SPIKE.md files, the PDFs beyond their first pages (turn budget; so claims on Aliaga, Emilien and Marrakech are
  abstract-level).
