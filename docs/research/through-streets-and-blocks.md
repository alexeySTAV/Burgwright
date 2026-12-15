# Through-streets and long narrow blocks: why plan-units makes foam, and what to try

Question (M2 research card, 2026-12-15): how does historic European town fabric get long through-streets and long narrow
blocks; which method reproduces both at the gate density; why does add-a-unit give foam; what fixes "noseed"; at which stage
does block shape arise. Looked at: G1b-d renders (s0-s4 + Alnwick), REPORT.md G1b/G1b-d, SPIKE.md approach, g1bd.ts lines
440-500 only, docs/research/plan-units-diagnosis.md, and the papers listed at the end.

## Answer in brief
- Foam comes from the unit's shape, not only its keep-out: every unit is a short (60-100 m cap) chord or lane whose two ends
  both attach to nearby streets, so each unit closes one small cell; lanes are defined as a dogleg back to their own parent.
  No unit can be longer than its cap and none continues another, so no through-street can exist, and short both-ends chords
  between neighbours give round cells.
- Long streets come from a process that either continues an existing street (hierarchy plus a continuity preference) or cuts
  across an existing block end to end (division). Long narrow blocks come from the street graph spacing (parallel streets or
  back lanes about two plot depths apart, cross-lanes every 60-150 m), then the plot layer fills them with strips.
- Recommended: keep the armature and dated phases, and switch the interior to hierarchical division of street-graph faces with
  continuation scoring (Courtat's "division vs extension" duality, Yang's streamline split with length and continuity scores,
  Conzen's cut-through passages). Density becomes a stop criterion, so noseed disappears.
- Confidence: about 50% that this gives long through-streets and elongated blocks at street-graph level; about 30% that the
  whole town then reads as Alnwick without the plot layer; the main risk is the "wardy/estate" look that land-first got.

## Why foam (mechanism)
1. Unit = closed small cell. link = Barthelemy connector to 2+ visible feet within the cap (1.5-2.4 x lambda0 = 60-100 m);
   join = short fine link; lane = offset of a parent with a dogleg returning to the parent at both ends (REPORT G1b). Every unit
   therefore adds a face of about the cap size. Barthelemy and Flammini's own cells are isotropic (form factor ~0.6, p5 Fig. 4)
   because links are short (l ~ 1/sqrt(rho)); nothing in that model makes a block long.
2. Streets are never extended. In Courtat (p3-4, p7) a "street" is a chain of segments with turn angle <= pi/10 (hypergraph
   R_theta), and real towns show a bimodal lognormal length distribution with a long mode (Amiens centre: m+ = 4.3, i.e. ~75 m
   median of the long mode, tail to several hundred m; p6 Fig. 7). Our streets are all in the short mode. Courtat reads this
   as a division process: new streets cut through former blocks (p7 "Synthesis"), and degree-3 junctions dominate (r_N 0.66-0.86
   for ten French towns, p7 Table I).
3. Spacing keep-out still homogenises: tube + bands make a roughly constant pitch, so the cells are all one size and shape.
   G1b-d showed this is only partly the cause (density doubled, pockets stayed).
4. Seeding (my reading of g1bd.ts:509, not tested): admissibility is `excess(p) >= tube && reach(p, cap) >= 2`. The tube was scaled
   by 0.4 but `reach` (>= 2 visible streets within the cap) was not. A point in the middle of a 150-200 m hole has no two streets
   within 60-100 m, so it is inadmissible; admissible points live in a thin band between the tube and the cap. That predicts
   noseed unchanged at 0.4x and "empty land that cannot be seeded". Failed seeds are also blacklisted 16 m (line 484) and drawn
   uniformly by radius in a phase annulus (radSampler), which wastes draws. Test: log noseed by sub-reason (tube / reach /
   blacklist / terrain).

## Literature findings (pages read are in each heading)
### Yang, Wang, Vouga, Wonka 2013, Urban Pattern: hierarchical domain splitting (pp1-8 of the PDF read)
- Primary: a polygonal domain, split recursively. Two operators: streamline-based split along a cross-field streamline (a street
  is the best-scoring streamline across the domain) and template-based split (hand-drawn strip templates warped onto the domain,
  p4-5). Strips and spikes are the two basic parcel patterns (Fig. 2, p2).
- Through-streets: a split line runs boundary to boundary. Score = divergence term that favours longer streamlines (l(s)=1/length^0.9),
  distance to boundary (so strips of given widths fit), distance to field singularities, and a continuity term CT that rewards a
  candidate whose end meets an existing split endpoint within 4 m and 20 degrees (p6, eq 2 and text). The domain stays filled by
  construction; backtracking handles failure; a global convex optimisation fixes fairness and strip regularity (p7).
- Block shape: by templates and strip fitting (a block is "a strip bounded by one pair of offset curves", Fig. 9) plus the
  spacing parameter d_c = 0.3 x parcel length between parallel streets.
- Evidence: renders and tables (parcel angle and area distortion, avg 0.84 to 0.79 before/after global optimisation; Fig 10; table
  vs CityEngine on three regions p8 Table 1) on modern residential layouts. No historic towns, no through-street length metrics.
- Fit: algorithmic, deterministic given seed, polygon domains with holes (water) are native, editable (a split is an operation).
  Heavy parts (cross-field design, template warping, CHOLMOD solve) we do not need; the scoring and the recursion are what to take.
  Algorithms only, no code; it is a paper, so no licence issue.

### Barthelemy and Flammini, co-evolution of density and topology (pp1-6 read)
- Primary: random "centres" appear (uniform, or exponentially concentrated at the core); each connects to the nearest network point
  by a growing road using the rule dMM' ~ u_A + u_B (p4 eq 4) and, for loops, to points in its relative neighbourhood.
- Through-streets: none by design; roads are short and tree-like at first, meshes later. Fig. 3 snapshots look like irregular
  polygon meshes. Block shape: isotropic; form factor 0.3-0.6, cell area power law with exponent ~1.9 only when centres follow an
  exponential density (p5 Fig. 4-5). River example gives few equally spaced bridges (Fig. 6).
- Evidence: statistics against 20 cities (edges per node 1.46, length ~ sqrt(N), form factor, area exponent), good for topology.
  Density is set by the number of centres, not by clearance: space fills by construction.
- Fit: good for filling and for the density profile; wrong shape. It is the basis of the prior G1c recommendation (see Disagreements).

### Courtat 2011, Mathematics and morphogenesis of the city (pp3-9 read)
- Measures: r_N organic coefficient, meshedness M4, anisotropy, hypergraph streets (R_theta), topological radius, bimodal lognormal
  street length. These are usable as gates now (see Recommendation) and the hypergraph street definition is how to count
  "through-streets" on both our output and the references.
- Model: point settlement with 1-3 links, potential field with a hard tube lambda0 = (alpha/beta)^2, organisation P_e by Monte Carlo
  count, connectivity omega; the paper's headline is a "duality between division and extension of space" (p7-8). Streets are short
  segments there too; long streets exist only after merging collinear segments.
- Evidence: statistics on ten French towns plus Amiens plots; model validation sections (pp10+) not read here.

### Aliaga, Vanegas, Benes 2008, Interactive example-based urban layout synthesis (pp1-6 read)
- Primary: attributed street-intersection points (sampled per quad-tree region from an example), then streets drawn by directed
  random walks through the points, level by level (hierarchy h0 first, then h1...). A step goes from an endpoint to a point chosen
  by a bivariate Gaussian on distance (mu_d) and turning angle (mu_alpha), so streets tend to continue; a street may only pass
  through points, never cross an edge elsewhere; tortuosity attribute shapes the polyline (p3-5 Fig. 3-5).
- Through-streets: by walk continuation within a hierarchy level. Block shape: blocks are the cycles; parcels by Voronoi on the
  medial axis of the block's OBB, one or two rows (Fig. 6, p5), which is exactly a strip model.
- Evidence: renders of real-city fragments (Barcelona-type); in the pages read, no metrics. Space is filled because the points are.
- Fit: the idea (points first, then continuing walks, hierarchy order) is reusable without OSM fragments if the points come from
  parametric rules. Copying real fragments or training a model on OSM data is the ODbL question (flag to Alexey: using OSM
  only to measure targets is already done in measure-osm.py; shipping OSM-derived geometry or a derived database inside the product
  is different and needs his decision and a licence read).

### Emilien et al. 2012, villages on arbitrary terrain (pp1-8 read)
- Primary: building seeds placed by Monte Carlo with an interest function (sociability bell, accessibility bell with preferred
  distance to a road, water, slope, worship); each new house connects to the network by a shortest path whose cost is multiplied
  by w_ex << 1 on existing roads (road re-use), plus a cycle step: try to extend to the nearest road node inside a cone (p4-6).
- Through-streets: re-use makes a few trunks with short spurs, not loops, so streets are long; cycles are added deliberately.
  Block shape: parcels by anisotropic conquest from the road outward, cost max(|p.n|,|p.t|) gives quasi-rectangular strips
  perpendicular to the road; corner conquest resolves junction corners (Fig. 7-8, p6-7).
- Evidence: one comparison, parcels per neighbour count 2.873 vs 2.812 real and contour edges 4.29 vs 4.068 (p8, Fig. 12);
  village scale, sparse, no density figure. Medium-low.
- Fit: good for the plot layer (G2) and the "buildings first, lanes as residue" idea; not a dense-town network method.

### Duarte et al. 2007, Marrakech Medina shape grammar (pp1-6 read: intro, fieldwork, first experiment)
- Their first, naive growth experiment failed in the same ways as ours: growth too slow to fill the polygon, no control of spacing
  between parallel derbs, lots did not abut (p5 Fig. 5). Dead-end derbs in all directions: Islamic fabric, not European through-streets.
- Grammar rules (pp7+) not read. Low relevance; useful only as a caution that "residue" fabric needs a fill criterion.

### Not read
procedural modeling of cities, the 2023 small-scale paper, 4d cities, merrell2023, the ScienceDirect zip.

## Candidate methods, ranked for our problem
| # | Method | Through-streets | Block shape | Density | Fit / risk |
|---|---|---|---|---|---|
| 1 | Armature + phase extension, then hierarchical face division with continuation scoring (Courtat duality, Yang scoring, Conzen cross-cuts) | yes, by chord length + continuation | yes, by axis preference and spacing; strips after in G2 | by construction (stop on block metric) | deterministic, phase-aware, op-editable (a cut is an op); risk: wardy homogeneity; unproven on our look |
| 2 | plan-units v2 in place: `through` unit (extend a stem, uncapped, stops at street), hierarchy order, seed from a distance field, no dogleg lanes | yes if units extend | partly | yes if seeds fixed | smallest code change; still additive so block size is not controlled |
| 3 | Aliaga-style points + continuing hierarchical walks, points synthetic (Poisson/anisotropic rows) | yes (walks) | only if points form rows | by construction | needs invented point statistics; ODbL only if fragments copied |
| 4 | Emilien road re-use + parcel conquest | yes (trunks) | strips yes | sparse | plot layer and spur logic; no dense mesh |
| 5 | Barthelemy/Courtat points (prior G1c) | no | isotropic | yes | fixes density only |
| 6 | Example-based synthesis from OSM | yes | yes | yes | ODbL decision; per-era data; license risk |
| 7 | Marrakech grammar / reaction-diffusion | n/a | n/a | n/a | not relevant for European through-streets |

## Recommendation: "G1c-split" (spike card)
Steps (street graph only; plots stay G2):
1. Armature unchanged (routes, gates, market, desire paths, 0 free ends). Optionally keep plan-units phase-1 units (red) as the
   oldest fabric and delete lane and link units from phases 2+ (they are the foam).
2. Footprint per phase: an outline (convex-ish hull of built area plus rim distance by population, minus water/slope) per dated
   phase; the inner phase is divided first. Extension = add the next ring's boundary street(s) along existing roads or contour
   (Courtat extension), not units.
3. Division loop per phase, deterministic stream keyed by (phase, face id): list faces of the street graph inside the footprint;
   take the face with the largest score = max(area / A_target, inscribed-disc radius / R_stop). Generate candidate chords:
   (a) stem continuations: each street ending at a face boundary vertex as a T stem gives a ray across the face, collinear within
   20 degrees; (b) perpendicular chords between boundary edges at 90 +- 20 degrees, endpoints >= 18 m from existing junctions.
   Score = length^0.9 favoured (long), continuation bonus (Yang CT), spacing term (split in a ratio drawn from a lognormal around
   target pitch so blocks differ), bend by <= one gentle Bezier, and phase style (core: more irregular, more oblique; fringe: fewer).
   Take the best of k random draws. A chord ends at the boundary as a T-junction; if it meets a street early it stops (junction).
   Reject only for terrain, angle < 25 degrees at a junction, or a resulting face < min area.
4. Block shape knobs: target depth between a frontage street and the next parallel street or back lane about 60-90 m (two plot
   depths); cross-lane pitch 60-150 m; prefer cutting along the long axis first (back lane) then cross-cutting at irregular pitch.
   Result: blocks about 45-60 x 80-200 m, to be measured against Alnwick.
5. Stop on metric: largest empty disc in r200 <= R_stop and median block area at the ref band, or a draw deadline. Seeds are no longer
   drawn, so noseed does not exist.
6. Dead-end lanes and courts typed (a chord may end free at a court node), per the prior card.
7. Heterogeneity: phase parameters differ (omega-like skip probability, pitch distribution, angle jitter); the core is cut first,
   so older irregular streets stay as continuing trunks; some faces are left as precincts/greens (typed), as Courtat's late phase.
8. Plots (G2): burgage strips (Bereczki, Aliaga Voronoi-on-medial-axis, or Emilien conquest) perpendicular to the frontage; strips
   plus the cut-through ginnel rule after plots (backland hole > R_stop) is the burgage-cycle residue.

Gates from SPIKE.md that test it: G0 irregularity (junction-angle spread >= 4/5, dom10 <= .45, entropy >= 2.6, T_perp report), and
the completeness gates (street m/ha r200 332-420, cells r300 50-88, junctions/ha 4.7-9.7, enclosed-disc share), r200 length >= annulus,
0 untyped free ends, time. **Add three gates the current set lacks**, measured on the references with the same code: (i) block OBB aspect
(median and p75), (ii) through-street length: hypergraph streets (R_theta, theta = pi/10) in r200: median length of the longest 10
streets and share of street length in streets >= 150 m, and (iii) number of streets crossing a r100 disc. Without these, a foam can
pass every current gate.

Cheap discriminator to try first (no growth code): take the G1b-d armature (black) and phase-1 streets only for each seed, drop all
other units, and run steps 3-5 as a post-pass to the block metric. If the render reads as Alnwick-like long streets and long blocks, the
unit design was the problem and the division family is right. If it reads as an estate or a lattice, the family fails and the next try
is candidate 2 (units that extend) with the hierarchy and the distance-field seeding, or candidate 3. Also in the same card, log
noseed by sub-reason (point 4 above) so the seeding hypothesis is settled in one run.

## Answers to the three questions
1. Fixable inside plan-units? Partly: add a `through` unit that extends a stem to the next street, drop the dogleg lane and both-end
   chord units, order the work armature -> through -> back lanes -> cross-lanes, remove the reach cap from seeding. That would give
   long streets but still not control block size (additive). A division stage after the armature controls block size directly, so
   a hybrid (extension for the outline, division for the interior) is the better primary process. Courtat's own model is this duality.
2. Noseed: stop drawing seeds by rejection. Either divide faces (no seeds), or seed from a distance-field list (points with empty-disc
   radius >= R, ranked) and do not require visible feet within a cap; clear the permanent blacklist (it grows with failures).
3. Block shape: at the street-graph stage (pitch of parallel streets/back lanes, long-axis-first cutting, cross-lanes), then refined by
   strips at the plot stage. A plot-only fix cannot make long narrow blocks, since blocks are the faces of the street graph.

## Disagreements with plan-units-diagnosis.md
- It recommends G1c as Courtat/Barthelemy points with never-refused links. In Barthelemy, cells are isotropic (phi ~0.6) and links are
  short; with the cap kept, that process still produces many short chords, so it fixes density but I expect it neither to create
  through-streets nor elongated blocks. It is candidate 5 here.
- It names refuse-on-conflict plus the block-sized keep-out as the root. G1b-d supports the first part (acceptance and density doubled)
  but shows a second root it could not see: the unit's shape (short both-ends chords and returning-dogleg lanes) and the unchanged
  reach-cap seeding.
- It rates hierarchical splitting low-medium from the abstract. Having read the paper: the scoring (length, continuation, boundary
  spacing) and the recursion map directly onto our need, though the evidence is modern subdivisions only.
- Its Conzen point (street-graph subtraction is allowed) I keep; I add that the SPIKE.md "Don't: block-first lot splitting" does not
  apply to splitting street-graph faces, but the orchestrator should confirm since SPIKE.md lists it.
- Agreed: density as a stop criterion; typed dead ends; the ginnel cut after plots; the land-first caveat (dense but homogeneous).
  Division carries the same risk as land-first; heterogeneity (phase params, trunk hierarchy, backland, precincts) is the mitigation.

## Still wanted
- Measure the references: block OBB aspect, hypergraph street lengths, long-street share, crossing count (would settle the gate values;
  I judged Alnwick blocks about 2-4:1 by eye from the render only).
- Verify the noseed hypothesis (sub-reason log) before trusting item 4 of the foam mechanism.
- A source on typical burgage widths/depths and passage spacing for the era (web search gave only the Conzen cycle; no numbers).
- The unread papers; the rest of Yang (results and supplementary templates) and Aliaga p7+ (blending, evaluation).
- Alexey: ODbL decision only if candidate 6 or shipped OSM-derived data comes up.

## Sources (read 2026-12-15)
- Repo: docs/research/plan-units-diagnosis.md; spikes/M2/plan-units/REPORT.md (G1b, G1b-d), SPIKE.md (approach), g1bd.ts 440-500,
  out/G1b-d/G1b-d-s0-s1-s2.png, G1b-d-s3-s4-ref-alnwick.png
- docs/research/thirdparty/: Urban Pattern (Yang et al.) pp1-8; co-evolution of density and topology (Barthelemy, Flammini) pp1-6;
  Mathematics and Morphogenesis of the City (Courtat) pp3-9; Interactive example-based urban layout synthesis (Aliaga et al.) pp1-6;
  generation of villages on arbitrary terrain (Emilien et al.) pp1-8; Unveiling the structure of the Marrakech Medina (Duarte et al.) pp1-6
- Web: Conzen burgage-cycle search results, https://journal.urbanform.org/index.php/jum/article/view/3896 (summary only, not opened)
