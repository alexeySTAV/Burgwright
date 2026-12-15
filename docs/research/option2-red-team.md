# Option-2 red-team (independent, blind-first)

Written in the order the card asked: Section 1 before reading amendment 29/30 or the progress file.

## 1. Blind diagnosis

Read: SPIKE.md, REPORT.md, G0 gates, plan-units-diagnosis, through-streets-and-blocks; looked at F3c s0, the Alnwick/Ludlow
reference, G1b-d s3/s4 beside Alnwick, G1c-split s0 beside Alnwick.

What the references show (by eye):
- Alnwick: a few strong **curved arcs** (the Bondgate/Narrowgate/Market arc, the diagonal Bondgate Within street) with *continuous*
  terraces of buildings on them; blocks behind are small, irregular, and filled with yards. The picture is dominated by
  building mass, not by the street graph: the minor links are thin lines between buildings.
- Ludlow: close to a planned chequer around a market spine, with one strongly curved outer arc. A grid is not in itself wrong:
  Salisbury is literally a chequer. What the owner rejects is a *uniform-pitch, equal-weight, straight-chord* grid.
- In both, spacing is **heterogeneous**: a dense core, fat blocks beside tight blocks, a few streets of very different rank, and
  several streets are visibly fossils (arcs around a castle/church/precinct, a diagonal along an old road) that later fabric
  respects rather than creates.

Common cause of the four failures (my ranking):
1. **Every family invents the fine mesh as streets, at a uniform scale, with no history.** Land-first, F3c (marching), G1
   (units with a keep-out) and G1c-split (chords at lognormal pitch) all emit one scale of block and one species of street, so the
   output reads as an estate/lattice (when filled) or as pockets (when refused). Density gates pass on any of them.
2. **No fossil structure.** The irregularity in real towns comes from constraints that pre-date the streets (castle, church,
   precinct, river, field boundaries, an old diagonal route) and from a core that was built along 2-3 routes and cut through later.
   Our armature supplies routes only; nothing supplies arcs, a precinct, or field-boundary curvature. Straight chords then
   exactly continue stems, which is what makes G1c-split a "distorted grid".
3. **We judge the street graph alone, but the reference look is the built mass.** The G1/G1b/G1c renders have no buildings or
   plots; Alnwick's picture is terraces + yards with thin gaps. A sparse street graph with full frontage may already read right.
   The one card that had plots (F3c) had a different failure (planned ladders), but that one was a lattice by the marching rule, not
   by the plots.
4. **Density gate may be counting minor ways** (tested in Section 2).

Ranked options for the next card (each with main risk):
A. **Armature + frontage plot series first, lanes and ginnels as access residue, judged with plots** (the "plots before mesh"
   direction). Risk: F3 again if the plot/street rule is a march; fails if lanes are re-invented as chords.
B. **Fossil-first**: lay arcs and constraints before streets (castle/precinct arc, an old diagonal, field-boundary curves),
   let the armature and lanes snap to them, then A. Risk: invented pre-history that looks decorative; needs a plausible model per site.
C. **Division with heterogeneity** (G1c-split with curved chords following the nearest street, wedge faces, non-uniform pitch, a
   few faces left as precincts). Risk: the same lattice look; one more card on a family already failed by eye.
D. **Judge before building**: a cheap "plots-on-G1b-d/G1c-split" render (no new generator) to see whether the buildings fix the look.
   Risk: it can only confirm; but it costs one card and settles point 3.

## 2. Measurement: what the 332-420 m/ha is made of

Script: `scratch/hwy_split.py` (not committed; reads the cached OSM `.osm` files, same filter as `metrics.py`, totals reproduce the gate
numbers 391/332/420 at r200 and 374/349/400 at r300). Length is clipped to the disc; "ways" and "named" count OSM ways that
touch the disc. Groups: major = primary..tertiary; minor street = residential/unclassified/living_street; service; pedestrian
(`highway=pedestrian`); footway = footway/path/steps (sidewalks and driveways already removed by the gate filter).

r200 (m of street, share of total, m/ha; ways/named):

| group | Alnwick | Salisbury | York |
|---|---|---|---|
| major (primary-tertiary) | 489 m, 10%, 39 (11/11) | 1231 m, 29%, 98 (28/28) | 450 m, 9%, 36 (11/11) |
| minor street (residential etc.) | 1580 m, 32%, 126 (21/21) | 754 m, 18%, 60 (15/15) | 1218 m, 23%, 97 (22/22) |
| pedestrian | 343 m, 7%, 27 (5/5) | 812 m, 19%, 65 (21/14) | 906 m, 17%, 72 (19/17) |
| service | 1407 m, 29%, 112 (38/3) | 759 m, 18%, 60 (24/0) | 937 m, 18%, 75 (26/6) |
| footway/path/steps | 1090 m, 22%, 87 (58/22) | 625 m, 15%, 50 (25/5) | 1764 m, 33%, 140 (102/26) |
| total | 4910 m, 391 m/ha | 4181 m, 333 m/ha | 5276 m, 420 m/ha |
| roads + pedestrian (named streets) | 2412 m, 192 m/ha | 2797 m, 222 m/ha | 2574 m, 205 m/ha |
| service + footway (mostly unnamed access) | 2497 m, 51% | 1384 m, 33% | 2701 m, 51% |

r300 is the same picture (service+footway 54% / 40% / 50%; roads+pedestrian 160-205 m/ha). The "raw" run without the gate
filter adds 8-35% more (Salisbury and York gain pedestrian squares and areas), so the gate filter is already conservative.
Named ways: nearly every road and pedestrian way is named (>= 90%); service is 0-23% named; footways 5-38% named. Note
pedestrian in Salisbury and York is mostly real streets (pedestrianised High Street, Shambles, closes), so it should count with
the roads.

Verdict on the hypothesis: **partly holds**. Half of the length in Alnwick and York, a third in Salisbury, is service ways and
footpaths, ways that are largely unnamed and are yard/ginnel/access. Take them out and the street-only density is about
**190-220 m/ha**, the same band as the G1b street-graph output (142-247 m/ha) and the lower half of G1b-d (231-381). So G1b
was not at "half the density of the refs" for the thing it was building; it was at 70-120% of the street-only density. The
gate of 332-420 was the wrong target for a street-graph-only generator, and G1b-d (clearance x0.4) and G1c-split (381-454
m/ha) overshot the street-only density by about 2x, i.e. they were forced to invent a mesh. It does not hold fully because the
street-only density still leaves cell sizes: roads+pedestrian alone cannot be checked for cells/junctions here (no run), and
the services in Alnwick (38 ways, 1.4 km) are short stubs and rear yards, not through ways.

## 3. Red-team of amendment 30, option 2 (G-AP)

Also read for this: `spikes/M2/frontage-first/REPORT.md` F3, F3b, F3c.

**(a) Is it F3 again?** Mostly yes, and the review does not say so. F3 already had: plot series on armature frontage (ribbons from the
F2 market), back lanes as a smoothed offset of the plot tails (typed lane, not a street), cross lanes at lane ends, a precinct,
a backland raster, growth by chunk with a score near the market first, and a lot-target stop. F3b/F3c then removed back-lane
promotion (**0 promotions on all six cases in F3c**, so "a back lane is typed as a lane, no frontage of its own" is already
true) and added need-driven filling (F3c's gap filler fires only where the widest unbuilt gap exceeds 2 plot depths). So
three of option 2's four named differences (lanes on plot tails, no promotion, gap/need-driven side streets) are F3c
behaviours. What is genuinely new: (1) a 3-6 street multi-route armature instead of 1-2 routes (F3b's own diagnosis: "the
towns have only 1-2 routes: ribbons plus mirror series cannot fill a disc"), (2) forks and a wedge market, (3) a pre-registered
lattice gate and look judged with plots (F3 was judged with plots too). Only (1) is a structural change, and it is
the one thing F3b says would have removed the need for the side-street unit that produced the F3c lattice. That is a real, but
narrow, difference. The F3c lattice came from side streets "continuing along the same normal at fixed spacing (SIDE_SP 40 m,
<= 250 m)" and 110 m chunks with offset lanes: marching along the parent's normal, the retrospective's cause 2. Option 2 as
written does not remove that rule, it only promises to need it less.

**(b) Ribbon town / empty backland on larger seeds?** High risk, and it is documented. F3b measured exactly this: with 1-2
routes, r90 = 1.5-2.0 x R0 and street density 54-93 m/ha. F3c's cure for it was the side street, i.e. the lattice. Option 2's cure
is "growth by need: extend along the next route out or open one secondary street between two armature streets". If the armature
does have 3-6 streets, a 593-lot town can plausibly be filled by two rows per street plus lane-side rows (rough count: 6 streets
x ~250 m x 2 sides / 8 m = 375 first-row lots, plus the lane rows), so s0-s4 may be fine. But the generator today yields 1-2
routes (G1 report), so 3-6 means synthesising routes, which is invented structure; and river-town (1185 lots) and any
city-scale case need many more. The kill test must be run on river-town and one big seed, not only on s0-s4.

**(c) Density argument.** The core observation is right: my split shows 33-51% of the r200 street length is service and
footway (a third in Salisbury, half in Alnwick and York), and the named-street density is 190-220 m/ha. But the argument as
used overreaches in two ways. First, it does not explain the failures: G1b was at 142-247 street m/ha, i.e. at the
streets-only density, and still read as comb and pockets; F3c reached 309-372 m/ha with lanes (like for like with the refs'
290-390) and street-only 141-173 (F1 band 133-226), and still read as a planned grid. Neither family was "forced to invent
a mesh" to hit a wrong target in a way that explains its look; the look came from unit shape (G1) and marching (F3). Second,
G1b-d and G1c-split were pushed to 381-454, about 2x the streets-only density, so for those two the density target does
explain the foam and the lattice; that supports dropping the 332-420 target for street-only graphs, not the option. Also,
the review's "F1: 130-225 for streets only, 290-390 with paths" is confirmed by my table (192/222/205 for roads plus pedestrian).
Decision for Alexey (Q2) should be: both gates, like for like after plots, and the streets-only 190-220 band (not 130-225).

**(d) Better or missed options.**
1. **Fossil constraints (my blind B).** Not in the review. Alnwick's look is carried by two or three long arcs and a diagonal
   that pre-date the fabric (castle/precinct arc, old road), around which everything else bends. Straight offsets from 1-2 routes
   cannot produce that. Cheapest form: before the armature, place a precinct/castle/churchyard obstacle and a river/contour
   constraint, and route armature streets as arcs around it (Dijkstra already supports costs); let lanes follow the plot tails
   of curved fronts. This is an addition to option 2, not an alternative.
2. **Do not generate a distorted grid at all in the planned part.** Ludlow and Salisbury are chequers; the roadmap's own layer
   stack has a planned extension. A clean regular planned quarter next to an organic core may read right where a distorted grid
   reads wrong. This is a product decision for Alexey, cheap to test later.
3. **Plots on the existing graphs (my blind D).** A near-free card: lay plots on the G1b-d and G1c-split graphs (or buildings
   as strips on their street lengths) and look. It tests whether the street graph's look is real or an artefact of showing
   no buildings. Option 2 assumes the picture changes once plots exist; nobody has run that on a graph that already has the
   right look.
4. Option 1 (bent division) agree with the review: reject. Option 3 (descope) is the sound exit.

**(e) Cheapest card that kills or confirms.** G-AP1 as specified is too big for the first test. Cheaper and more decisive: take
`f3c.ts` (it already has `NOGAP` and `SIDE_SP`/`SIDE_MAX` environment knobs and the whole plot machinery) and change one thing,
the armature: 4-5 routes converging on the F2 market with the fossil constraint (precinct arc), side streets off or by access need
only, back lanes curved on plot tails. One render per seed (s0, s3, river-town) beside Alnwick. Pre-registered kill: if the
picture reads as F3c, or if ribbon/empty backland (largest empty disc in r200 above ~2 plot depths, r90/R0 above 1.45) appears on
river-town, stop option 2 and go to option 3. Pre-register a lattice metric that F3c AND G1c-split must fail and the refs must
pass: the existing G0 gates do not do it (G1c-split has T_perp .33-.58 and junction spread 28-36, inside the ranges, yet reads as
a lattice). Candidates I did not measure: coefficient of variation of block area and of street spacing, sinuosity of the 10
longest through-streets, share of street length curved >10 degrees per 100 m. Measure them on the refs first (one runner card).

**Comparison with my blind view.** Agreed before reading it: stop judging a bare street graph; lanes and ginnels as residue of
plots; armature carries the look; the 332-420 target counts minor ways. Not agreed: I did not know the F3 report had already
built most of option 2 (I flagged F3 as the main risk but not that three of four differences were already in F3c), and I did
not blind-propose the review's "judge with plots" as a stand-alone card with different generator. I add fossil arcs, the
density-argument limits (it does not explain G1b or F3c) and the planned-quarter idea, none of which are in the review.

## 4. Verdict

**Support with changes.** Option 2 is the right direction (armature first, plots, lanes as residue, judge the whole town) and
option 3 stays the exit, but it is not a new method, it is F3c with a stronger armature. Changes:
1. Say so in amendment 31: G-AP1 = f3c.ts plus a 4-5 route armature, with side-street marching (SIDE_SP/SIDE_MAX) switched off and
   side streets only by access distance; do not rewrite the plot machinery.
2. Add fossil structure to the armature (precinct/castle arc, contour or river constraint) so the armature is curved; without
   it the lanes are parallel offsets of straight routes.
3. Pre-register the kill test (picture reads as F3c, or empty backland / r90 > 1.45 on river-town) and a new lattice metric that
   F3c and G1c-split fail, measured on the refs first.
4. Use both density gates after plots: like for like with OSM (332-420 m/ha) and streets-only 190-220 m/ha (not 130-225).
5. Put one cheap parallel card ahead of or beside G-AP1: plots on G1b-d / G1c-split graphs, to learn whether the graph
   picture or the missing buildings is the issue.
Reservations: ribbon-town risk is documented (F3b) and real; "3-6 routes" must be synthesised and is itself invented.
