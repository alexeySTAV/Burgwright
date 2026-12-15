# WFC / model synthesis for the town fabric (Stålberg, Merrell, Karth and Smith, AAU)

Date: 2026-12-15. Author: researcher agent (M2, input to CP-A-M2-1). Status: research, not a design. No code was run; all timings and sizes marked "est." are my estimates, not measurements.

## Question
Can WFC or model synthesis, used for the fabric only (local streets, lanes, blocks, plot structure between fixed routes, water and market), reach the measured gaps against Alnwick and Ludlow? Propose a cell, a label set, a way to handle global constraints, a way to take adjacency from the OSM refs, and a pre-registered kill test for a 2-card spike.

## Summary (10 bullets)
1. **Verdict: viable as a street-skeleton generator on a route-fitted irregular quad mesh; not viable as the whole fabric or with example-learned tile adjacency.** About 60% confidence that the mechanism works and is cheap; about 30% that the 2-card spike passes every gate. The weakest gates are junction-angle spread and Alexey's "not a distorted grid" look.
2. The earlier rejection ("grid-bound, global restarts, weak global constraints") holds in part. Grid-bound is false for irregular quad meshes (Stålberg; AAU p.13 says WFC only needs equal edge counts per cell). Global restarts are real for plain WFC on big outputs (Merrell 2021, Table 1) but are removed at our size by block-local restarts. Weak global constraints is true and must be handled by construction (growth order), not by WFC itself.
3. **Cell** = a quad of a relaxed irregular mesh over the town site, 14 to 36 m (default 24 m), routes pinned as chains of mesh edges, water cut out, market cells pre-collapsed. About 1,800 cells over a 600 m radius site; the solver is trivial in size (est. under 1 s).
4. **Variables are mesh edges** with labels {none, lane, street} plus fixed {route, waterfront, market-edge}. Cell labels (frontage with orientation, backland, yard, open, market, churchyard, water) are mostly derived from edges. This is Stålberg's corner-tile idea in dual form; the "tile set" is generated (3^valence configurations), not authored, so no rotations or mirrors need modelling.
5. Plot strips are not WFC output. WFC produces the street/lane graph; blocks are faces of that graph; the existing strip-plot step subdivides them. WFC's job is the topology and block-size distribution, which is where the measured gaps are.
6. **Global constraints:** connectivity by growth order from the routes (Merrell 2010 §4.6, p.8), bounded plot depth (every cell within D hops of a street or lane) as a local stand-in for "every plot reaches a street", straight-through bias plus a no-street-dead-end rule for through-streets, and contradictions by block-local un-collapse then regional restart (Merrell thesis p.47-49; AAU p.26). Post-validate and discard as in Bad North.
7. **Adjacency "from examples" is mostly not learnable from OSM.** OSM roads are not on a mesh, there are two refs, and plot boundaries are absent. What can be learned: junction degree and angle distributions, edge-length and block-area distributions, dead-end and lane share, building-to-street distance and frontage-width proxies. These become weights and targets. Hard rules are hand-written.
8. Density control is feasible: a scalar weight tuned by bisection (3 to 5 solves), modulated by the land-value field. AAU p.28 documents the pitfall that weights only act on unconstrained choices.
9. **Risks, ranked:** (a) junction angles from a quad mesh stay near 90 degrees, so spread stays low; (b) integer-cell blocks and mesh lines read as a warped grid or ladder; (c) 1-cell foam blocks; (d) route-fitting of the mesh is the hardest engineering piece.
10. Spike: card 1 builds the mesh and the reference statistics and has its own exit gate (mesh angle spread, fit error); card 2 solves, builds geometry and a gallery with a no-WFC ablation arm. Kill thresholds are in section 6.

## Evidence status
- Stålberg talks: **auto-caption transcripts of speech only; slides are not available.** "[speech]" marks what he says; "[inferred]" marks my reading. Timestamps are the file's `[mm:ss]` blocks. Captions are unpunctuated and may be misheard (for example the module counts at IndieCade 26:10).
- PDFs read in page ranges: AAU thesis (printed pages = PDF page minus 2), Merrell thesis (printed = PDF minus 17), Merrell TVCG 2010 (journal pages 4-10), Merrell vs WFC comparison (all 4 pages of text), Karth and Smith 2017 (PDF pp.1-4 only). The "WFC pdf p.9-10 weak against global constraints" claim is taken from `docs/research/rule-based-engines.md`, not re-read.
- Web used for three gaps: the Game Developer Townscaper article (fetched), Boris the Brave on modifying in blocks (fetched), DeBroglie constraints page (fetched; it does not describe the path constraint, so I cite its existence only).
- Not read: the thesis chapters on continuous synthesis, 3.3.5 NP-hardness proof, 3.3.7-3.3.8 infallible models; Karth and Smith pp.5-10; AAU chapters 5.5-6.

## 1. How Stålberg gets organic shapes from square tiles
**Irregular grid construction** (IndieCade 2019):
- Start from triangles inside a hexagon; randomly join some triangles into quads; subdivide everything (a quad into 4 quads, a triangle into 3 quads, like a subdivision-surface smooth); relax. The only random element is which triangles are joined, so the grid is deterministic given the patch position [speech 08:12-09:45].
- Relaxation: for each quad take the four corner-to-centre vectors, rotate them by 0, 90, 180, 270 degrees (a 2D 90-degree rotation is a coordinate swap and one sign flip), average, rotate back, and move the corners toward the result, giving the nearest square that is not axis-aligned. Forces from all adjacent quads accumulate per vertex over many iterations (he runs about 256 steps); it is the slowest part [speech 17:25-18:56].
- Varying the triangle size per hex patch makes some areas chaotic (many small triangles, odd house shapes) and others axis-aligned and square-ish [speech 19:28-20:04]. This is a controllable irregularity knob.
- Infinite grid: relaxation needs a finite point set, so he relaxes clusters of three patches together and interpolates between relaxed clusters for seamless borders [speech 13:19-14:21]. Hex integer ("cube") coordinates avoid float drift and give the grid its irregular overall shape [speech 14:51-16:54]. [Inferred: this is also what makes the grid position-keyed and reproducible.]
- Earlier attempt (Night Call, Paris): tiling the interior of real block polygons with quads from the edges inward. It needed many line and quad intersection tests and could turn inside out; he chose the hex-triangle method to avoid intersection tests [speech 10:46-11:48]. AAU p.15-16 describes the same Night Call method second-hand: invert the shape's corners inward, follow the edges, triangulate the remainder, pair triangles, subdivide; "no documentation", based on a short talk with Stålberg.
- Townscaper article: fixed hex grid, broken into quads, subdivided, points moved; pieces "can skew quite a lot" (Game Developer).

**Tiles on quads, corner style:** tiles sit on corners (marching-squares or marching-cubes logic). A one-block house piece has one corner inside and the rest outside; corners are indexed as a bitmask so lookup is direct [speech 22:05-24:38]. WFC then chooses among variants of corner pieces that the bitmask cannot decide (top corner, terrace, bigger roof) [speech 26:43]. About 20 possibilities per corner slot including rotation and mirror [speech 27:47]. Material colours multiply the pieces [speech 26:10]. Combined pieces are generated from existing meshes rather than modelled [speech 23:05]. Bad North instead derives side compatibility by sampling colours at three points along each tile side and hashing them [EPC 11:25-11:55], and cuts modules from a merged mesh by analysing the cut edges [EPC 25:22]. Modules spanning two tiles break up visible tiling [EPC 25:22-26:23]. Rules include "not next to a mirror of itself", themes, and weight boxes over regions [EPC 33:54-36:44].

**Contradictions:** Stålberg tried backtracking and dropped it because you do not know how far back to go; instead he saves the state after all initial constraints are resolved and, on contradiction, reloads it and collapses again [EPC 20:42-21:48]. Failed or invalid results (not enough beach, navigable network closed too early) are discarded and regenerated [EPC 19:12, 36:44]. Townscaper "is actually allowed to fail silently" and ignores incompatible cells (Game Developer).

**Global structure by heuristic, not constraint:** navigability is driven by a collapse heuristic: start from the house, prefer modules that enlarge the navigable network; validate afterwards [EPC 20:12-22:51]. This is the same idea as Merrell's growth order (section 4).

**Determinism/seeding:** not stated in either talk. Evidence: grid deterministic from patch position [IndieCade 09:14]; "random picking with noise" for ties [EPC 13:02]; restart from a saved state [EPC 21:12]. For us: derive PRNG sub-streams from (seed, region id, attempt index), never from draw order.
Confidence in this section: high for the grid recipe (stated twice), medium for corner-tile specifics (speech only).

## 2. Proposal for our fabric
### 2.1 Cell
- An irregular quad mesh over the town site (land only), built per town:
  1. Sample a triangle lattice at about 2s over the site (hex-lattice, integer coordinates), clip to land, snap lattice vertices near routes and shoreline onto them.
  2. Randomly pair triangles into quads from a PRNG sub-stream keyed by region id (leftover triangles become 3 quads each, so a perfect matching is not required).
  3. Subdivide once (cell size about s), relax with the rotate-and-average rule, with route and shoreline chain vertices pinned (projected back onto the polyline every iteration).
- Size: s = 24 m default, field-driven between about 14 m (core) and 36 m (outskirts), so irregularity and density follow the land-value field (cf. Stålberg's varying patch size, IndieCade 19:28). Reasoning: a square grid of spacing S has street length 2/S per m², so 171-242 m/ha means about 83-117 m between streets, about 4 cells at s=24; the paths-included 299-462 m/ha means about 43-67 m, about 2 cells. Plot depth of 40-60 m is about 2 cells.
- Fit to routes: for each route, find the chain of mesh edges closest to the polyline (shortest path with distance-to-polyline cost between anchors), pin its vertices to the polyline, then relax the rest. Water: cells with centroid in water are dropped; the cut boundary is pinned to the shoreline and its edges are labelled `waterfront`. Routes crossing each other need the chains to share a vertex at the crossing (explicit anchor).
- Count: 600 m radius site is about 1.1 million m², so about 1,800 cells at s=24, about 3,600 edges (est.). Even s=14 gives under 6,000 cells.
- Confidence: medium for the mesh (a standard recipe, but route fitting and degenerate quads near forks are the largest engineering risk); high that size is not a problem.

### 2.2 Label sets
- **Edge** (the WFC variable): `none`, `lane` (ginnel/footpath, about 2-3 m, unbuilt), `street` (local street). Fixed by inputs: `route` (armature), `waterfront`, `market-edge`.
- **Cell** (mostly derived, domain narrowed by its four edges): `frontage(e)` where e is the street/lane/waterfront edge it faces (this gives the plot-strip orientation), `corner` (two street edges), `backland` (no street edge, within D hops of one), `yard`/`open` (allowed only where weights from land value and slope say so), `market` (fixed), `churchyard` (fixed or placed by an earlier layer), `water` (fixed, removed).
- Deliberately not labels: plot boundaries, buildings (later layers).

### 2.3 Fixed inputs as pre-collapsed cells/edges
Routes, waterfront and market edges are set to a single-value domain before the first collapse, and propagation resolves the consequences first. This is exactly the Bad North start state: resolve all initial constraints, then place [EPC 15:32-16:02, 21:12]; and Merrell's "labels outside the block update the catalogue" (thesis p.48-49). Cells under the market polygon are `market`; the street edges around it are `market-edge`, treated as street.

### 2.4 Labels to geometry
- Street and lane edges chain through degree-2 vertices into polylines; smooth with a corner-preserving filter limited to about 0.2 s displacement so the quad-mesh polygonal look disappears; junction vertices are kept. Width by class.
- Blocks are the faces of the (route + street + lane) graph. Each block goes to the existing strip-plot step with its `frontage(e)` orientations (plots perpendicular to the frontage, along curving frontage, wedge blocks at forks). Backland cells inside deep blocks are the yard/backland area; lanes inside a block are ginnels.
- Confidence: medium. The geometry step is ordinary; whether the result reads as Alnwick (wedge blocks, long plots perpendicular to curving frontage) depends on how much of the mesh's quad flow survives into block shapes.

### 2.5 Is it WFC?
Honest framing: it is a small CSP (variables = edges; table constraints per vertex and per cell) solved with a WFC loop (lowest-entropy or growth-ordered collapse, weighted choice, AC-style propagation). Stålberg's corner tiles are the same structure written with vertices as the variables (a vertex "tile" is a labelling of its incident edges; neighbours must agree on the shared edge). Merrell 2010 §3.2 (p.4) describes this exact vertex-state, remove-conflicting-neighbour scheme. The value over a plain random edge subset is the hard local rules plus weighted local configurations; the spike should measure that with an ablation arm.

## 3. Adjacency rules from the OSM refs
Available: `scratch/osm-ref/Alnwick.osm` (about 1.4 km square; 724 ways with a highway tag, 1,697 with a building tag) and `Ludlow.osm` (978 building ways); Salisbury and York files also sit there. No plot boundaries.

**Can be learned (as weights and targets, not as allowed/forbidden pairs):**
- Street graph after planarising and excluding footways: vertex degree histogram, T/Y/X shares, junction angle distribution (target spread 30-32 degrees), edge lengths between junctions (tells straight-run length, hence the minimum run rule), dead-end fraction.
- Faces of the graph = blocks: area distribution (target blk_cv 0.99-1.46 at r300), number of sides, share of faces with very small area (foam test).
- Lane share: footway/path/alley/service ways per street length (299-462 vs 171-242 m/ha).
- From buildings, with no plot data: distance from each building to the nearest street or lane (frontage band depth, backland share, which calibrates D and the backland weight); runs of buildings sharing walls along a street (plot width proxy for the strip step); building coverage by distance from the market.
- The same metrics code must be run on the OSM to confirm it reproduces the known 171-242 and 30-32 figures, or the gates compare unlike things.

**Optional learning (stretch, likely poor):** snap OSM streets onto a mesh generated over the extract and count vertex configurations. Streets are not on that mesh, so snapping is noisy; the mesh would need to be pinned to the OSM streets, which makes the result circular. Do it only if the median snap residual is under s/3; otherwise discard.

**Must be hand-written:** the edge label semantics, vertex configuration legality (no street dead-end, degree limits, no 4-street cell), the minimum straight run, the bounded-depth rule, how fixed routes/water/market enter, and all the geometric conversion. The reference extracts give 2 towns; classic example-driven pattern WFC from them is not credible.
Confidence: high that statistics are extractable; low that adjacency patterns are.

## 4. Global constraints
| Option | How it applies | Cost at r300 (about 1,800 cells) | Evidence | Verdict |
|---|---|---|---|---|
| Growth order (Merrell connectivity constraint) | Routes are the seed. Only allow a street/lane label on an edge that touches a vertex already incident to a street/route; collapse in BFS order from the routes. All streets connect by construction. | Free. | Merrell 2010 §4.6 p.8: change the order in which states are assigned; assign road states only to vertices already next to a road, so roads grown from one seed are fully connected. | Use. |
| Bounded depth rule | Every cell within D hops (D=2, about 50 m) of a street/lane edge unless labelled open/yard. Local stand-in for "every plot reaches a street". | Cheap (radius-2 window; support counting or post-check plus forced lane insertion). | Window constraint; Merrell thesis p.75 notes constraints between non-adjacent points are allowed in the transition matrix. | Use; post-check as backstop. |
| Through-streets continue | Local: no street vertex of degree 1 (lanes may end); weight straight-through at degree 2; minimum straight run of 3 edges as a 3-vertex window. | Cheap. | Local-rule design; run-length targets from section 3. | Use. |
| Modify in blocks (block-local restart) | Collapse region by region (region = route-bounded area or a 6x6-cell block); on contradiction only that block restarts, labels outside constrain it. | Small; blocks overlap so some redundant work. | Thesis p.47-49; Merrell 2021 Table 1: plain WFC success rate 0-46% on large textures while model synthesis succeeds in seconds; Boris the Brave: needs a known-good border, many parameters, redundant work, solver sees only the block. | Use as the restart scope; known-good border = `none` edges. |
| Local un-collapse | On contradiction, reset a 4x4-cell window around it and recollapse, repeat. | Cheap per fix. | AAU p.26 (kept after RL attempt was too slow). | Use first, then block restart, then fallback. |
| Backtracking | Stack of recent decisions, undo. | Unbounded in theory. | AAU p.26 describes it as the common approach; Stålberg dropped it because depth is unknown (EPC 20:42). | Do not use. |
| Restart from post-propagation snapshot | Save state after the fixed inputs propagate, reload on failure with the next attempt sub-stream. | Cheap at this size. | EPC 21:12-21:48. | Use as the last resort per region. |
| Post-repair/validate | Check connectivity, depth, 1-cell blocks; patch (add a lane, delete a stub) or discard and regenerate. | Cheap. | Bad North validation after generation (EPC 19:12, 36:44); Caves of Qud post-connectivity step (rule-based-engines.md, from Karth and Smith footnote). | Use as backstop with a failure counter. |
| Path constraint propagator | A constraint object that bans labels that break reachability (DeBroglie has such "path constraints"; the page fetched does not describe how). | Unknown. | Existence only (DeBroglie docs). | Not needed if growth order is used. |
| Chiseling | Start with all edges and delete random ones while a DFS keeps keypoints connected. | Cheap. | AAU p.19. | Alternative generator for the ablation arm. |

Contradiction fallback of last resort, per Townscaper: leave the cell `none` (open) and count it; the kill test caps this at 2% of cells.
Time budget: domains of at most 3 labels per edge and a few hundred table rows keep propagation small; Merrell's hard 100x100 cases take 0.3-15 s in C++ (comparison Table 1, "Total"), and ours are about 5x smaller with easier tables (est. under 1 s per solve; the density bisection multiplies this by 3-5; the 5 s target looks safe, not measured).
Confidence: medium-high that connectivity and depth are handled; medium that block-local restart rarely fires.

## 5. Risks specific to us
1. **Junction-angle spread too low.** A relaxed quad mesh pushes corner angles toward 90 degrees; the refs have 30-32 degree spread including Y forks and bends; our best so far is 29. Irregular vertices (valence 3, 5) give 120 and 72 degrees, and Stålberg's skew tolerance helps, but this is the most likely failure. Mitigations: under-relax (fewer iterations), larger-patch irregular zones, a small share of triangle cells at route forks, junction jitter in the geometry step. Check first on the mesh alone in card 1.
2. **Tile-looking or warped-grid output.** Every street is a mesh edge; blocks are integer cell multiples; with rows parallel to a route, side streets can pick regular spacing (ladder). Mitigations: variable cell size, irregular vertices, polyline smoothing, weights that discourage equal spacing (window of 2 consecutive side streets at spacing k). Test by eye.
3. **Foam (1-cell blocks).** Random edge subsets create tiny faces. Hard rule: no cell with 4 street edges; minimum 2 cells per block by table; lane edges inside blocks allowed only when the block is deeper than D.
4. **Uniformity and blk_cv.** WFC sampling is statistically homogeneous, but random planar subdivisions have wide face-size distributions, so the risk is rather too much variation (many tiny and a few huge). Modulate weights by the land-value field. Karth and Smith's note on subtle sampling uniformity is from the rule-based-engines digest (pdf p.7), not re-read.
5. **Density control.** Weights act only on unconstrained choices (AAU p.27); tight rules shrink the free set so weights barely matter. AAU's fix: weight by neighbourhood grammar code rather than tile, `(lerp(1-d, d, field))^8` (p.28). We calibrate by bisection on one scalar and measure; this is cheap and deterministic.
6. **Mesh fitting.** Degenerate quads near route forks and crossings; chains of the shortest path may zigzag. Cap relaxation, post-check quad angles, and fall back to leaving a triangle cell.
7. **Quantisation of lanes.** Lanes sit on cell edges (24 m spacing), whereas real ginnels follow plot boundaries; plot strips handle the rest. Acceptable; flag in gallery.
8. **Determinism.** Iterate by stable ids; sort by (x, y, id); PRNG sub-streams per region and attempt; transcendental functions from `det.ts` (the relax step needs none beyond sqrt). Test two runs byte-identical and a shuffled-input-order run.
9. **Whole-model rejection confirmed for scope creep.** Plot strips, buildings, wealth and land use stay outside WFC.

## 6. Pre-registered kill test for a 2-card spike
Registered before any code. Runs on town seeds s0-s4 plus river-town s0 (r200 m for density and angle metrics; r300 m for blk_cv, as the gates define them). One tuning round is allowed: the density scalar (bisection) and at most 3 weight edits, all logged; no new rule types after seeing results.

**Card 1 exit gate (mesh and stats):**
- Mesh builds on all 6 runs in under 1 s each; at least 98% of cells are quads with all interior angles in [35, 145] degrees; no inverted cells; route chains within s/4 of their polylines; water and market cells correct.
- Vertex-angle spread of the mesh edges alone is at least 22 degrees. If lower, card 2 starts with the mitigations in risk 1 or the spike stops before the solver.
- The reference metrics code run on Alnwick and Ludlow reproduces 171-242 m/ha (streets), 299-462 (with paths), 30-32 degrees and blk_cv 0.99-1.46 within 5%, with the same metric definitions as the gate script.

**Card 2 pass criteria (all required):**
1. Streets-only density in r200 is within [171, 242] m/ha on at least 4 of 5 town seeds, none below 150 or above 270 (about 2.1-3.0 km of street in r200 at the refs' values).
2. Junction-angle spread at least 27 degrees on at least 4 of 5 seeds (refs 30-32; prior best 29). **Hard kill if the median is under 20 degrees.**
3. blk_cv at r300 within [0.99, 1.46] on at least 4 of 5 seeds. **Hard kill if the median is under 0.80** (prior runs were 0.28-0.71).
4. r90/R0 not above 1.45 on river-town s0 (metric taken as defined by the existing gate; I have not seen its definition).
5. Validity: one connected street network (100% of runs); every block within D hops; unresolved cells at most 2%; zero contradictions that leave an invalid state; 1-cell blocks 0.
6. Runtime under 5 s for the full fabric at r300, including bisection; two runs byte-identical.
7. Alexey's look at a 5-seed contact sheet next to F3c and the Alnwick reference: reads as none of "F3c, grid, estate, foam". One veto kills it.

**Decision rules:** all pass, then build waves. Criteria 1, 3, 5, 6 pass and 2 or 7 fail: not a pass; Alexey chooses between a junction-relax post step plus one more round, or stop. Any hard kill: stop and report. Report the ablation (random edge subset with the same weights and rules, no propagation-driven choice) in the same table: if the ablation matches WFC, the spike concludes that the mesh and rules carry the result, not WFC.

**Card 1: mesh and reference extraction.** (a) Quad-mesh builder: lattice, snapping to routes and shoreline, triangle pairing, subdivision, relaxation with pins, per-region PRNG sub-streams; outputs mesh JSON and an SVG overlay with routes. (b) OSM extraction: project to metres, classify highways (street, lane), planarise, compute the section 3 statistics, validate against the known gate numbers; optional snap-learning with a residual report. (c) Gate script for mesh checks. Hand back: stats table, mesh gallery, G0 result.

**Card 2: solve, geometry, gallery.** (a) Edge CSP with table constraints, growth-ordered collapse, weights from card 1 and the land-value field, pre-collapsed fixed inputs, un-collapse then block restart then snapshot restart, density bisection. (b) Geometry: chains, smoothing, blocks, hand-off to the existing strip-plot step. (c) Gallery of 5 towns and river-town with the metric table, the ablation arm, and F3c for comparison. Card 2 is large; if it passes two of its three parts only, split rather than retry (house rule).

## Open questions for Alexey (each with a recommendation)
1. Accept the formulation "WFC-style edge CSP on a route-fitted quad mesh" instead of classic overlapping-pattern WFC learned from OSM? Recommend yes; pattern learning from two OSM extracts is not credible.
2. Allow about 150 lines of in-repo mesh code (lattice, pairing, subdivision, relaxation) with no new dependency? Recommend yes; use hex-lattice plus snapping, not a general constrained Delaunay.
3. Include the ablation arm (random edge subset, same weights)? Recommend yes; it answers whether WFC or the mesh and rules matter, at small cost.
4. Treat the 22-degree mesh-angle check as a stop before the solver? Recommend yes; it saves card 2 if the mesh is too orthogonal.
5. Use Salisbury and York extracts as held-out checks for the statistics (not gates)? Recommend yes if the metrics script already handles them.
6. Define junction-angle spread precisely (all degree-3+ vertices, lanes included or not, which statistic)? Recommend: streets only, all degree-3+ junctions, standard deviation of the angle between consecutive incident edges around the junction, computed identically on OSM and ours; card 1 fixes it.
7. If criteria 1 and 3 pass but the angle spread does not, is a junction-relax post step acceptable (geometry perturbation after WFC)? Recommend decide after seeing the contact sheet.

## Sources (read 2026-12-15)
- Stålberg, "Organic Towns from Square Tiles", IndieCade Europe 2019, caption transcript: `docs/research/thirdparty/stalberg-indiecade2019-organic-towns.txt` (timestamps cited).
- Stålberg, "Wave Function Collapse in Bad North", EPC 2018, caption transcript: `docs/research/thirdparty/stalberg-epc2018-wfc-bad-north.txt`.
- Møller and Billeskov, "Expanding Wave Function Collapse with Growing Grids for Procedural Content Generation", AAU 2019 (file `aau-2025-wfc-irregular-quad-grids.pdf`), printed pp.13-16, 18-19, 25-28.
- Merrell, "Model Synthesis" PhD thesis 2009, `merrell-2009-model-synthesis-thesis.pdf`, printed pp.40-41, 47-49, 75 and contents.
- Merrell and Manocha, "Model Synthesis: A General Procedural Modeling Algorithm", TVCG 2010, `merrell-2010-tvcg.pdf`, pp.4-10.
- Merrell, "Comparing Model Synthesis and Wave Function Collapse", 2021, `merrell-model-synthesis-vs-wfc.pdf`, pp.1-4 incl. Table 1.
- Karth and Smith, "WaveFunctionCollapse is Constraint Solving in the Wild", FDG 2017, `wave function.pdf`, PDF pp.1-4.
- `docs/research/rule-based-engines.md` (WFC section) and `docs/research/stalberg-wfc-sources.md`.
- Game Developer, "How Townscaper Works": https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making
- Boris the Brave, "Model Synthesis and Modifying in Blocks": https://www.boristhebrave.com/2021/10/26/model-synthesis-and-modifying-in-blocks/
- DeBroglie constraints documentation: https://boristhebrave.github.io/DeBroglie/articles/constraints.html (path-constraint detail not on that page)
- Local refs: `scratch/osm-ref/Alnwick.osm`, `Ludlow.osm` (way counts via search only).
