# Plan-units diagnosis: fresh-eyes root cause and a different method

Question: why do frontage-first (F1-F3c) and plan-units (G1, G1b) both give "roads with houses strung along them", and what
different method gives dense organic European town fabric? (Research card, 2026-12-15. Web search was thin on this niche;
the recommendation rests on reading the renders, our own reports and the Courtat/Barthelemy papers already digested in
organic-town-methods.md. I did not re-read the local PDFs or open the ScienceDirect zip.)

## Blind diagnosis (written before reading prior analyses)

Seen: G1b s0/s3/s4 and s0 PP=0.4/stream against Alnwick OSM at one scale; G0 refs-vs-s0 (F3c control, Alnwick, Ludlow);
F3c town-s0; then SPIKE.md, REPORT.md G1b and g1b.ts constants only.

References. Alnwick and Ludlow are one continuous built mass. Nearly every point inside r200 is within ~25 m of a building.
Blocks are small (40-60 m across), irregular, and cut by many minor lanes, ginnels, yards and courts. Two or three primary
streets are legible, but most street *length* is minor and lies between buildings. Building sizes and orientations vary, and
backland buildings front a yard, not a street.

Ours. G1b: 142-247 street m/ha against 332-420; each street carries a one-plot-deep ribbon; between ribbons is empty land (s3:
a trunk with pockets and a void inside r200). F3c: space is filled, but by parallel strip slabs between long parallel streets.

Structural differences, most important first:

1. **The street is the primary entity, and every increment of density has to arrive as a whole street.** Streets are placed
   one at a time, each with its frontage band, and refused if they conflict. In a real town the fine network is the residue of
   the built mass: plots, yards and buildings accumulate, and the lanes are the gaps left open as access. 350-400 m/ha is
   reached by *filling space*, not by *winning* 100+ street placements against clearance rules.
2. **Nothing fills space except a street's own frontage.** Land no accepted street reaches stays empty. G1b's own numbers say
   so: acceptance 3-5%, 150-300 "noseed" per seed, "clear" refusals, gaps of 80-120 m that cannot take another unit. A
   refuse-on-conflict process cannot infill. F3c filled space only by marching more parallel streets (hence the lattice).
3. **The constraint on a new street is repulsive and its scale is the block.** Exclusion tube 1-3 x lambda0 = 40-120 m, plus
   frontage bands of 12-26 m per side (g1b.ts:309, CLR 0.8 at :422, LAM0 40 at :423). Real blocks are ~50 m. A rule whose
   keep-out distance is about the target block size cannot produce the target block size. In real towns a lane is constrained
   *attractively*: it threads a gap between existing plot corners and ends at a street or a wall.
4. **Order is street -> plot, one-way.** Later phases never cut through, or build over, what earlier phases left. Conzen's
   sequence (plots along routes, then infill, backland building, passages cut through frontage) has no counterpart.
5. **Block size is never a controlled quantity.** Nothing says "this block is too big to cross, cut it". Comb (trunk plus
   pockets), ladder (parallel runs) and pocket loops (a lane doglegging back to its parent) are what you get when each street
   exists only for its own frontage.
6. **Shared root.** Both families are additive, street-first, refuse-on-conflict generators in which density is the survivor
   count of a clearance test whose length is about the block size, and neither has a global invariant (every point of the core
   within d of a street or building) that pulls generation toward the reference. F3c and G1b are two points on one trade-off
   curve: fill by marching (lattice) or stop at pockets (comb).

Cheap tests of this: (a) largest empty disc in r200 (G0's enclosed-disc share) and block-size distribution: ours will be
about 2x the reference; (b) count how many of G1b's refusals would disappear if clearance were reduced to 0.4 lambda0.

## Agreement and disagreement with prior analyses

Read: spike-retrospective.md, organic-town-methods.md (Deep read 4, 5, 9), land-first REPORT2.md, amendment 29 review A.

Agree:
- "Greedy loop, one score, no history" (retrospective) correctly describes F3-F3c, and "all numeric gates pass on a grid" is
  right; G0's irregularity gates were a real advance.
- G1b's own refusal diagnosis ("Why density stalls") is the key datum. I just treat it as the root, not a footnote.

Disagree:
- **Retrospective's root (argmax + no hierarchy + no history) is insufficient.** G1/G1b removed argmax (Monte Carlo), added
  an armature (hierarchy) and dated phases, and got the same family of artefacts at half the density. So those three were not
  the cause.
- **"Atomic unit, accepted or refused whole" (organic-town-methods §9 step 5) is part of the problem.** It converts every
  conflict into a refusal. In Courtat 2011 the unit is a *point* with 1-3 links, and a link that meets another street becomes
  a junction (intersect-and-stop), not a refusal. Refusal-whole was added to cure roads-to-nowhere in F3c, which was really a
  lot-budget truncation bug.
- **Scale mis-transfer from Courtat.** The paper's tube is lambda0 = 10 m around zero-width street lines with a 400 m window
  and 80-600 points (organic-town-methods §4). The spike set lambda0 to "one burgage depth" = 40 m, then drew 1-3x of that
  and added frontage bands. That is 4-12x the paper's keep-out relative to a ~50 m real block. lambda0 should be calibrated
  to the reference cell size (roughly 12-25 m including half-width and setback), not to plot depth.
- **The spike judged "density" late and as a report-only number** (m/ha). It should be the stopping criterion of the loop.
- **"Don't use block-first lot splitting / any subtractive step"** (SPIKE.md Don't list) removes the one tool that controls
  block size. A *street-graph* subtractive repair (cut the largest empty disc) is not the planned-lot splitting the ban meant.
- Land-first (amendments 20-28, REPORT2.md): it reached density (core block median 1600-2600 m2, 4 m empty disc, 15-17 km of
  streets) so it did fill space. My reading of why it was still rejected ("wardy", estate): it is a *homogeneous top-down*
  subdivision (one smooth orientation field, one size band, cut-through 8%, sliver merging), so every block is the same
  species and there is no hierarchy of age, no trunk-plus-lane contrast, and no backland. Dense but undated. I could not read
  the cp7 gallery here, so this is inference from the method description. It says density by subdivision alone is not
  enough, and that the missing ingredient is a trunk hierarchy and mixed block sizes, not the subdivision itself.

## Candidate methods (ranked for our problem)

| # | Method | Primary entity | Why it avoids comb/loop | Evidence quality |
|---|---|---|---|---|
| 1 | Courtat 2011 / Barthelemy 2008 **point-and-connect at the right scale, density as stop criterion**, plus largest-empty-disc insertion | settlement points; streets are their links | density set by point count and the empty-disc stop, not by street survivors; every link may meet others (T-junction) so pockets cannot persist; loops by omega | paper: renders + statistics vs 10 French towns (r_N, M4, Ani, length mix); Barthelemy: statistics (edges/node 1.3, cell form factor 0.6, area power law). No English towns, no plots, flat terrain. Medium |
| 2 | Hierarchical domain splitting, Yang/Wang/Vouga/Wonka 2013 | block/domain | space is filled by construction, splits follow cross-field streamlines or templates, backtracking | renders of real-looking patterns; modern-leaning. Abstract + search only. Low-medium |
| 3 | Emilien 2012 village generator: interest-map seeds, roads, anisotropic parcel conquest | seeds then parcels | parcels fill space from seeds; frontage by construction | validated against real village data (claim via abstract); village scale; PDF open, not read by me. Medium-low |
| 4 | Example-based synthesis, Aliaga/Vanegas/Beneš 2008 | street-graph patches taken from real OSM | statistics come from the real thing | strong renders; needs ODbL data inside the generator, a licence question for Alexey, and per-era examples. Medium |
| 5 | Voronoi cells with density-graded, partly relaxed seeds (Watabou-style) | cells | fills by construction | no stats; edges meet at ~120 degrees so fail our T-perpendicular gate; "wardy" is the known risk. Low |
| 6 | Plot-series growth, Bereczki 2024 | plots | native frontage and irregular fronts | visual match to Miskolc only; macro layout authored by hand. Use for the plot layer, not for the network. Medium |
| 7 | Tensor fields, Chen 2008 | streamlines | none on its own; smooth, planned | soft orientation prior only |
| 8 | Reaction-diffusion street morphogenesis, arXiv 2111.03544 (Fécamp) | network | unknown | abstract only. Unrated |
| 9 | Marrakech medina shape grammar, Duarte et al. 2007 | houses/courtyards, lanes as residue | residue-streets in dense irregular fabric, the closest "buildings first" analogue | real-quarter reconstruction; Islamic fabric, not European. Low for us |

Searched and not found: a procedural paper that models the burgage cycle (backland infill, passages cut through frontage).
That gap is real; the recommended method approximates it with the empty-disc rule.

## Recommended method: "fill-the-largest-hole", Courtat points at the right scale (spike card G1c)

Not new theory: it is Courtat/Barthelemy with three changes that match what the references show, plus a hole-driven stop.

1. **Armature unchanged** (G1/G1b: routes, gates, market, desire paths). Keep provenance ids, phases, 0 free ends.
2. **Calibrate lambda0 to the reference.** Set the keep-out around street *centrelines* to lambda0 = 12-20 m (fit so a point
   in the interior of a 50 m block is admissible but one inside a 20 m gap is not). Drop the random 1-3x multiplier and the
   frontage-band clearance from the seed test (keep the band only as a later plot-layer concern, G2).
3. **Seed = largest-empty-disc, organised by phase.** Per phase, candidate points are Monte Carlo draws (n by P_e, high, 0.8-0.95)
   scored by potential: attraction to built mass and market, minus slope/water, **plus a bonus proportional to the radius of
   the empty disc at the point** (distance to the nearest street, capped). The winner is the centre of a big hole. Process
   inside-out per phase (market first) as in G1b.
4. **Unit = point + 1-3 links, never refused for clearance.** Links: Barthelemy connector (visible feet, relative-neighbourhood
   filter, shortest + binomial(omega 0.6-0.8), bending). A link that crosses an existing street *stops at it and becomes a
   T-junction*; a link that passes within snap distance of a junction ends at it. Refuse only for: water/slope, a link longer
   than l_max = k lambda0, a link that would make an angle < 25 degrees at an existing junction.
5. **Stop on the metric, not on the unit count.** A phase ends when the largest empty disc in its zone is <= R_stop
   (reference-derived, about 22-28 m inside r200, bigger toward the rim), or on a deadline of N draws. Population then sets
   only the rim, not the interior density.
6. **Phases = parameter dates** (Courtat): early omega 0.4, big hole threshold (tree-like core); middle omega 0.7 (mesh); late
   a fringe phase with larger K_ext holes (precinct, friary, tanyard) as in Courtat step 5.
7. **Dead ends allowed when typed**: a link whose far end is a "court/yard" node may end free (reference towns have them);
   keep the current "0 free ends" gate only for untyped ones.
8. Then G2 unchanged in intent (Bereczki series along every edge; leftover cores become backland, yards, gardens), but with
   one addition: after plots, re-run step 3's hole test on the *built* surface and cut a ginnel through any backland hole wider
   than R_stop (that is the burgage-cycle passage, which the spike lacks).

Why it should not comb or loop: pockets and unfilled gaps are by definition the largest empty discs, so the next seed lands
there; and a refusal rate near 3-5% is replaced by "conflict becomes junction", so acceptance is high by construction.

Gates from SPIKE.md/G0 that test it (all already measured by `metrics.py` / `g1_metrics.py`):
- primary: street m/ha r200 in 332-420 (promote from report-only to required), r200 length >= r200-r300 annulus,
  cells r300 50-88, junctions/ha, enclosed-disc share (the three completeness gates, now required at G1c);
- keep: junction-angle spread in range on >= 4/5 seeds, dominant-bearing share <= 0.45, entropy >= 2.6, T-perp share (report),
  0 untyped free ends, town <= 2 s (use the spatial index; O(streets) scans were the G1b time overrun);
- add: acceptance ratio > 60% of draws; largest empty disc in r200 <= R_stop; block-size (cell area) distribution vs the
  references (median and p90); Courtat r_N, M4 and the two-component log-normal length fit as extra sanity (organic-town-methods
  §9 metrics 1-4).
- look test: same renders as G1b (s0-s4 + Alnwick at one scale). Kill criterion: if density and gates pass and the picture
  still reads as comb or lattice, the next try is candidate 4 (example-based statistics) or the buildings-as-residue test, and
  Alexey should decide on the ODbL question first.

Confidence: about 55% that G1c fixes the density and loop/comb look at street-graph level; about 35% that the full town then
reads as York/Alnwick without a plot-layer fix. The root-cause call (refuse-on-conflict plus a block-sized keep-out) I hold at
about 75%; test (b) above settles it in one run.

## Open uncertainties
- I did not read the cp7 land-first gallery, g1b.ts in full, or the local PDFs; the lambda0 and band numbers are from grep.
- Courtat's lambda0 scaling (10 m) is for French towns at their own street widths; the 12-20 m calibration is my estimate.
- Whether the Alnwick look depends on *building* shapes more than on the network is untested; a street-graph-only judgement
  (G1/G1b) may be unfair to plot-filled output. G1c should still produce a G2-ready graph.
- Web search found no published procedural method for backland infill / the burgage cycle.

## Wanted papers (for docs/research/thirdparty/)
1. Barthelemy & Flammini 2009, "Co-evolution of density and topology in a simple model of city formation", Networks and Spatial
   Economics 9. Why: density-graded centre placement and the loop rule in the follow-up. Paywalled; arXiv version may exist.
2. Duarte, Rocha, Ducla-Soares, "Unveiling the structure of the Marrakech Medina: a shape grammar and an interpreter for
   generating urban form", AI EDAM 21 (2007). Why: the one grammar of dense residue-street fabric. https://resolve-he.cambridge.org/core/journals/ai-edam/article/unveiling-the-structure-of-the-marrakech-medina-a-shape-grammar-and-an-interpreter-for-generating-urban-form/0C066743F7EF8E72F79C27D897D05E17
3. Aliaga, Vanegas, Beneš, "Interactive example-based urban layout synthesis", ACM TOG 27(5) 2008. Why: candidate 4. Free copy: https://www.cs.purdue.edu/homes/bbenes/papers/Aliaga08ToG.pdf
Also free but unread by me: Emilien et al. 2012 https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf; Yang et al. 2013
https://peterwonka.net/Publications/pdfs/2013.SGA.Yongliang.UrbanPattern.pdf; Courtat 2011 https://arxiv.org/pdf/1010.1762.

## Sources (read 2026-12-15)
- Renders: spikes/M2/plan-units/out/G1b/*.png, out/G0/refs-vs-s0.png, spikes/M2/frontage-first/out/F3c/town-s0.png
- spikes/M2/plan-units/SPIKE.md; REPORT.md (G1b); g1b.ts lines 309, 422-423, 449-450
- docs/research/spike-retrospective.md; organic-town-methods.md (methods, Deep read 4, 5, 9)
- spikes/M2/land-first/REPORT2.md; docs/design/M2-water-organic-village-amendment-29.md (review A)
- arXiv 2111.03544 abstract (reaction-diffusion street morphogenesis), https://arxiv.org/abs/2111.03544
- Search results only (not opened): Yang et al. 2013 (Bath/ASU portals), Emilien et al. 2012 (HAL), Duarte et al. (Cambridge, Évora)
