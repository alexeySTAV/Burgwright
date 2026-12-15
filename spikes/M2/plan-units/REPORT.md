# plan-units spike report

## G0 — irregularity metrics from the references

Result: the done-check passes (at least 3 metrics separate refs from F3c), but only 2 of the 5 separating metrics
measure irregularity of shape; the other 3 measure network completeness (how many junctions and closed cells there are).
Run: `python3 -I metrics.py <refdir> out/G0 > out/G0/metrics.json`, then `python3 gates.py > out/G0/gates.md` (full
metric x town table at r200 and r300, set A). Whole run 40 s, no dependencies.

Refs: Alnwick, Salisbury, York (OSM API /map bbox, same centres as measure-osm.py; York 53.9577,-1.0801, bbox +-330 m, so
r300 cells at the edge are cut). Ludlow is shown but excluded from every range (by eye only). Controls: F3c town s0-s4
(`f3c-export.ts` = copy of `../frontage-first/f3c.ts` plus a JSON dump of streetEdges and lots; no logic changed) and the
product land-first town s0-s2 (`cp7-export.ts`, current main generator, 520/581/628 lots, s0 matches the cp7 gallery).
Copied in: f3c.ts only. Street set "A" = all streets and lanes (refs: highway primary..residential + service, footway, path,
steps; controls: every edge); set "S" (main streets only) is in metrics.json but not used: F3c has 0 cells on it.
"Plots" = building footprints (refs) or lots (controls).

Definitions that departed from the card:
- backland: the card's plot-depth version is 0 by construction for controls (lots tile the block) and building cover is not
  comparable with lot cover. Used: share of block area (faces with centroid in r) farther than 20/30/40/52 m from any street
  (D = 35 m fixed burgage depth). It does not separate (refs 0.06-0.16 at >20 m, F3c 0.01-0.13); not a gate.
- parallel run: scan lines every 20 m, 10 directions; consecutive crossed streets within 10 degrees of the run's first, no
  more than 100 m apart, no differently-oriented street between; length first to last. Does not separate (refs 226-528 m,
  F3c 261-497 m). Real streets cross a scan line in parallel too: the metric was meant to catch a ladder and doesn't.
- street length with no frontage: refs 3-16% (OSM gaps, plus lanes), F3c and cp7 0-4%: reversed direction, not a gate.
- block_cover (extra): share of the disc that lies in closed street cells; r200 values above 1 are cells straddling the disc.

### Gate set (separates refs from F3c at both r200 and r300), target = ref min..max widened 10%

| metric (set A) | r200 target | r300 target | refs Aln/Sal/York r200 | r300 | F3c s0-4 r200 | r300 | cp7 s0-2 r300 |
|---|---|---|---|---|---|---|---|
| junction-angle spread, std of non-straight gaps (deg) | 27.4..35.6 | 24.5..36.1 | 32/31/32 | 33/27/33 | 18-25 | 17-20 | 19-31 (overlaps) |
| near-perpendicular T share (of T junctions) | 0.445..0.678 | 0.476..0.712 | .49/.55/.62 | .53/.65/.64 | .71-.82 | .77-.84 | .33-.75 (overlaps) |
| closed cells in disc | 26..46 | 50..88 | 36/29/42 | 55/58/80 | 5-12 | 6-15 | 5-8 |
| junctions per ha | 4.7..9.7 | 5.1..9.1 | 6.8/5.3/8.8 | 5.9/5.7/8.3 | 1.2-2.6 | 1.0-1.6 | 0.6-0.7 |
| block_cover (closed-cell share of disc) | 0.76..1.3 | 0.59..1.02 | 1.08/1.18/0.84 | .77/.93/.65 | .21-.58 | .09-.28 | .10-.16 |

Ludlow lands inside every target except block_cover at r200 (0.54, its OSM is under-mapped) and cells r300 (45, just under).
The first two are the only shape-based gates; cells, junctions/ha and block_cover are connectivity and will be met by any
network with footpaths, cross-links and closed blocks, including a grid, so they do not test "organic". They still catch
F3c's actual failure (dead-end ladders with no cross-links) and cp7's (13-16% of the disc enclosed).

### Metrics that do not separate (ranges overlap F3c, so not gates)
share within 10 degrees of dominant bearing (refs .20-.41, F3c .29-.59); Boeing entropy (refs 2.76-3.47, F3c 2.0-3.13, only
s2-s4 are clearly lower); longest parallel run; cell form factor phi median (refs .41-.45, F3c .42-.59, separates at r300
only: .416-.43 vs .432-.592) and phi spread; median cell area; T share; backland; street length per ha (r300 only).
F3c s2-s4 do have a low entropy and a high dominant-bearing share (a global axis), so entropy and share_dom10 are
informative one-sided checks: refs never exceed share_dom10 0.41 or fall below entropy 2.76. As gates they would need
"target max 0.45 / min 2.5" and F3c s0/s1 would pass them.

### Picture
`out/G0/refs-vs-s0.png`: F3c town s0, Alnwick, Ludlow, same scale (r300 dashed, r200 inner), streets and buildings/lots.
By eye the difference is more about network than angles: refs have many short footpaths and cross-links, deep irregular
blocks and a few curved through streets; F3c has long straight parallel lots with big open fields between.

### Caveats
5 F3c seeds and 3 refs: ranges are wide where n is small. The gates catch F3c, not a different lattice (cp7 passes the
angle gates on s0-s2 partly). The unit-grown G1 network should be judged on the two angle gates first, the connectivity
gates second, and by eye always. cp7's graph has only 34-40 edges (lots front the street graph sparsely), so its numbers
say little. Files worth promoting: metrics.py (graph, face, junction code), f3c-export.ts / cp7-export.ts patterns.

## G1 — armature and plan units, street graph only

Result: **numbers partly pass, the picture does not.** The graphs read as a ladder or comb in the outer rings (rungs between a
ring and a route), not as York or Alnwick. By the card's rule this is a failure of the look test; I recommend the orchestrator
and Alexey judge `out/G1/town-s*.png` next to `ref-alnwick-ludlow.png` (same scale, 450 m half-width, dashed r200/r300).
Run: `./run5.sh` (5 seeds, then `g1_metrics.py` -> `out/G1/gates-g1.md`); renders `render_g1.py`; raw per-seed JSON `out/G1/run.jsonl`.
Code: `g1.ts` (prologue to the market and routes copied from `../frontage-first/f3c.ts`, rest new; spike code uses `Math.*`
directly, not det.ts). Defaults: PP=0.9 (share of perpendicular arrivals), LAM0=11 m, phase density targets 230/270/200/340 m/ha.

What was built: (1) armature: 10 m cost grid (slope, noise, water, market x5), Dijkstra between arms of adjacent routes at 0.5 and
0.95 R0, cost halved along used paths, routes pre-halved; 1-2 armature streets per seed. (2) four dated phases (early/middle/late/infill)
with own radius band, exclusion tube 1-3 lam0 on top of the provisional frontage bands (rank 2: 27 m, rank 3: 19 m, market 34 m),
omega, max length. (3) a unit = seed (24 Monte Carlo draws, lowest potential) + two streamline legs steered by the frame of nearby
streets and by a goal (projection of the seed on a street, shifted for oblique arrivals), each stopping at the first street met,
smoothed at the seed; accepted whole or refused. Every street carries id, phase, parent unit, rank (graph JSON).

Deviation from the card: the Barthelemy connector (candidate points, RNG filter, Bezier edges, shared tangent at the seed) was built
first and replaced. It gave lens/petal shapes (both ends on the same street) and 3-8% acceptance; pure streamlines had nothing to hit
on a sparse net. The goal-steered streamline is the version reported. No series are laid (G2); the third connector edge was dropped.

### Numbers (town s0-s4; target = gates.md)
| item | s0 | s1 | s2 | s3 | s4 | range / limit |
|---|---|---|---|---|---|---|
| form | funnel | street | street | funnel | funnel | |
| junc_gap_std r200 | 35.2 | 26.8 X | 32.2 | 32.9 | 30.5 | 27.4..35.6 (4/5) |
| junc_gap_std r300 | 37.5 X | 28.6 | 34.8 | 36.3 X | 30.3 | 24.5..36.1 (3/5; misses 1.4 and 0.2) |
| T_perp_share r200 | 0.571 | 0.55 | 0.385 X | 0.667 | 0.556 | 0.445..0.678 (4/5) |
| T_perp_share r300 | 0.511 | 0.483 | 0.400 X | 0.522 | 0.606 | 0.476..0.712 (4/5) |
| share_dom10 r200/r300 | .22/.17 | .25/.24 | .38/.34 | .38/.31 | .30/.29 | <= 0.45 all pass |
| entropy r200/r300 | 3.36/3.51 | 3.40/3.48 | 3.23/3.35 | 3.04/3.22 | 3.27/3.34 | >= 2.6 all pass |
| cells r300 (G2 gate) | 19 | 13 | 9 | 10 | 13 | 50..88 (reported) |
| junc/ha r300 (G2 gate) | 1.7 | 1.0 | 0.7 | 0.8 | 1.2 | 5.1..9.1 (reported) |
| block_cover r300 (G2 gate) | .56 | .41 | .44 | .22 | .33 | .59..1.02 (reported) |
| street m/ha r200 / r300 | 239/199 | 216/139 | 161/112 | 155/118 | 168/149 | refs 332-420 / 349-400 |
| units accepted / refused | 23/155 | 14/74 | 9/127 | 11/144 | 17/153 | |
| acceptance ratio | 0.13 | 0.16 | 0.07 | 0.07 | 0.10 | no target |
| streets by phase 0(routes+armature)/1/2/3/4 | 5/0/3/18/2 | 3/1/8/4/1 | 3/0/3/5/1 | 5/0/7/4/0 | 4/1/4/10/2 | |
| free street ends (no unit/street at the end) | 0 | 0 | 0 | 0 | 0 | 0 |
| generation time, whole generate() / spike body | 1.19/0.81 s | 1.05/0.65 | 1.14/0.72 | 1.14/0.75 | 1.23/0.83 | <= 2 s |

Done-check: two angle gates >= 4/5 holds at r200 (both 4/5) and at r300 for T_perp (4/5), not for junction spread at r300 (3/5).
One-sided checks hold on every seed. 0 free ends and time pass. The three completeness gates are far off (as the card expected:
only 1-2 junctions/ha, 5-19 cells) because there are no lanes and footpaths yet.

### What the picture shows
- With PP=0.9 the angle gates pass, but the outer rings are comb-like: parallel rungs between a ring/armature street and a route
  (s0 west and south, s3 north, s2 south). PP=0.4 (more oblique arrivals, `PP=0.4 ./run5.sh`) looked clearly more grown (Y forks,
  uneven cells; renders seen during tuning, not kept) but T_perp fell to 0.26-0.43 on all seeds (0/5): the gate and the look pull apart.
- Both market-street seeds (s1, s2) grow a ring road around the single main street, then rungs; sparse seeds (s0 centre, s3) leave
  large empty blocks (backland20 0.21-0.46 vs refs 0.06-0.18, though that is partly because no lanes exist yet).
- Compared with Alnwick the network is about half as dense (m/ha) and has coarse cells: the refs have many short links.
- The 170 m straight trunk stub of the funnel market is carried out to 1.35 R0 as a wandering gate road (fixes the road to nowhere).

### Could not show / caveats
Acceptance is low because tracing needs two valid ends; most refusals are "no second street at >= 55 deg", "hit-spot" (junction
spacing 16 m, 14 m from a street end) and the seed exclusion running out ("noseed" ends a phase after 22 failed units). Phase budgets are
density targets in m/ha, so phases 1-2 often end early when the armature already meets them. Not done: fringe uses (precinct,
friary), series, lanes and gaps typing, the third edge. Gate counts rest on n=5 and 10-20 T junctions per seed, so single-seed
flips (s1 26.8 vs 27.4) are noise-level.

### Open questions for the orchestrator
1. Judge the look first. If the comb in outer rings is unacceptable, one fix card: replace perpendicular goal arrivals by a
   mix of parallel (back-lane) and oblique units with the angle gates measured on the whole graph, plus fine links from phase 4.
2. Should the T_perp gate be dropped or widened for G1? It fights the look at the unit level; recommendation: keep it for G2,
   where plots and footpaths add many more junctions and the share stabilises.
Files worth promoting if chosen: the cost-grid Dijkstra armature, the trace() streamline with frame and goal steering, the
exclusion/band bookkeeping (`excess`, `edgeOK`), `g1_metrics.py`, `render_g1.py`.

## G1b — inside-out growth, plain streets, denser network (fix card)

**Result: partial. The growth order and the geometry are fixed; the density and the look are not.** Code `g1b.ts` (copy of g1.ts: prologue,
market, armature kept; unit section rewritten), run `./run5b.sh`, metrics `g1_metrics.py out/G1b`, renders `out/G1b/*.png` (4 PNGs).
Kept from G1: armature, dated phases (4), provenance (id/phase/parent/rank in graph JSON), atomic acceptance, 0 free ends.
New: potential = 2.2 dM/R0 - mass attraction + slope/water, seeds sampled with radius uniform (so the core is sampled densely), 48 draws,
lowest potential wins, failed seeds are blacklisted (16 m). Three unit types: **link** (seed in a gap, Barthelemy connector: visible feet,
relative-neighbourhood filter, shortest two + binomial extras, shared tangent at the seed, Bezier arrival bending), **join** (seed on a street,
one connector to the nearest visible street; short fine link), **lane** (offset of a non-lane parent at 28-42 m, ends at a cross street or a
dogleg back to the parent). No jitter, no smoothing, no noise: curvature is only Bezier bending, terrain and avoidance.
λ0 = 40 m. Lengths: links/joins capped near 1.5-2.4 λ0 (mean unit street 67-115 m, lanes longer); lanes are not capped at 1.5 λ0.

### Numbers (default PP=0.9, Barthelemy)
| item | s0 | s1 | s2 | s3 | s4 | limit |
|---|---|---|---|---|---|---|
| share_dom10 r200 / entropy r200 | .29/3.25 | .34/3.30 | .37/3.29 | .31/3.23 | .31/3.27 | <=.45 / >=2.6: pass all |
| junc_gap_std r200 (27.4..35.6) | 36.3 X | 26.0 X | 25.7 X | 29.2 | 28.6 | **2/5: FAIL (need 4)** |
| T_perp r200 (report only) | .450 | .548 | .488 | .654 | .417 | .445..678 |
| street m/ha r200 (refs 332-420) | 142 | 204 | 247 | 172 | 215 | **fail, 43-74% of ref** |
| r200 length vs r200-r300 annulus (m) | 1775/472 | 2560/911 | 3100/909 | 2153/1000 | 2699/1132 | inside-out: pass all |
| free ends | 0 | 0 | 0 | 0 | 0 | pass |
| acceptance (accepted/tried) | 11/356 | 17/465 | 24/507 | 17/409 | 24/606 | 3-5% (G1: 7-16%) |
| whole generate() time | 2.7 s | 3.3 s | 3.0 s | 2.4 s | 3.1 s | <=2 s (spike body 2.1-3.5 s): **fail** (G1 1.1-1.2 s) |
Units by type (s4): join 8, lane 8, link 8. Completeness gates (cells, junctions/ha, block cover) are far off, as in G1 (cells r300 10-25 vs 50-88).

### Connector comparison (s0, s4; `CONN=stream` is the G1 streamline tracer with jitter, smoothing and frame-steering removed)
- Barthelemy (Bezier, shared tangent, perpendicular arrival with probability PP): s0 11 units, 142 m/ha, s4 24 units, 215 m/ha; junc_gap 36.3/28.6.
- Streamline, plain: s0 11 units, 153 m/ha, s4 19 units, 185 m/ha; junc_gap 38.0/30.6; T_perp .42/.50.
- Kept **Barthelemy**: the numbers are equal within noise, the curves are smooth single bends (no S-wiggle), the meeting angles are
  cleaner; the plain tracer gives straight, angular segments that look like a polygon mesh (`out/G1b/G1b-s4-default-pp04-stream.png`, right panel).
- PP = 0.4 (middle panels): looks more grown (more oblique arrivals, Y-forks), but T_perp falls to .37 (s0) and .26 (s4), as in G1; street m/ha 151/267.

### What the pictures show
- Inside-out: yes. Seeds start at the market and spread outward, r200 holds 2-3 x the length of the r200-r300 ring on every seed; the s0/s3 outer
  rings and the s4 fan are gone. The curves are plain.
- Still failing the look in two ways: (1) **s3 (and s0) read as a comb**: rungs or pockets hung off a straight trunk with a large empty core
  (`G1b-default-s3-s4-ref-alnwick.png`); (2) the lane units give **closed pocket loops** (a lane doglegging back to its parent at both ends), so the
  s1/s4 blocks read as blobs of small loops, not as a network; large empty land remains inside r200 (density is half the refs).
- Alnwick (right panel, same scale) has 54 m blocks everywhere; ours have none outside the pockets.

### Why density stalls (diagnosis, not fixed)
Acceptance is 3-5%. Refusals are "noseed" (no admissible seed, ~150-300 per seed), "clear" (50-85: the edge passes within CLR x band sum of another
street or the market band), "dog-spot" (30-50: a lane's dogleg foot lands within 8 m of an end or 10 m of a junction), "rng<2" (links with fewer than
two visible feet). The exclusion bands plus the clearance rule leave no room for a unit in gaps of 80-120 m, which is exactly the typical gap here.

### Could not show
No third unit edge in most units; no fringe uses; no plots. The time overrun is spike code (O(streets) reach/closestOn scans per draw), not a
property of the method. Single-seed gate flips are noise-level (n=5, 10-20 T junctions).

### Verdict
**Still reads as a comb (s0, s3) and as loose pocket loops (s1, s2, s4), at half the reference density; not as York/Alnwick.** Angle gates: junction
spread 2/5, below the card's 4/5. Per the card, the next step is CP-A-M2-1 with the kill option, not another fix card.
Files worth promoting only if the owner picks this method: the Barthelemy connector in `tryLink`/`tryJoin`, the potential/seed sampler, `g1_metrics.py`.

## G1b-d — discriminator: is clearance the cause?

`g1bd.ts` = g1b.ts with only the keep-outs at 0.4x (env `KO`, default 0.4): CLR 0.8 -> 0.32 (frontage-band clearance), tube multiplier x0.4 (tube = r*LAM0*KO), and that is
all LAM0 is used for besides the length caps (caps left unchanged, they are not keep-outs). Run `run5bd.sh`, `g1_metrics.py out/G1b-d`; renders `out/G1b-d/*.png` (2 sheets; s0-s2, s3-s4+Alnwick).

| per seed G1b > G1b-d | s0 | s1 | s2 | s3 | s4 | ref |
|---|---|---|---|---|---|---|
| accepted/tried | 11/356 > 34/659 | 17/465 > 52/540 | 24/507 > 45/431 | 17/409 > 58/498 | 24/606 > 47/502 | |
| acceptance % | 3 > 5 | 4 > 10 | 5 > 10 | 4 > 12 | 4 > 9 | |
| street m/ha r200 | 142 > 231 | 204 > 344 | 247 > 376 | 172 > 381 | 215 > 320 | 332-420 |
| cells r300 | 10 > 25 | 19 > 46 | 25 > 43 | 18 > 51 | 19 > 36 | 50-88 |
| junctions/ha r200 | 1.7 > 3.5 | 2.5 > 6.1 | 3.4 > 6.4 | 2.1 > 6.5 | 2.9 > 4.8 | 4.7-9.7 |
| junc-gap std r200 (angle spread phi_iqr in brackets) | 36>30 (.24>.20) | 26>27 (.24>.22) | 26>27 (.15>.25) | 29>29 (.21>.25) | 29>28 (.13>.19) | 27-36 |
| dom10 share r200 | .29>.27 | .34>.27 | .37>.31 | .31>.28 | .31>.28 | <=.45 |
| entropy r200 | 3.25>3.41 | 3.30>3.45 | 3.29>3.41 | 3.23>3.39 | 3.27>3.32 | >=2.6 |
| time ms | 2108>2640 | 2096>2582 | 2512>2606 | 2102>2617 | 2512>2435 | |

Refusal reasons (summed over s0-s4, G1b > G1b-d): clear 354 > 152; hug 50 > 0 (same keep-out, gone); noseed 1183 > 1225 (unchanged); dog-spot 217 > 320 (grew: more
attempts get that far); rng<2 162 > 281 (grew); lane-arr 93 > 103; join-none 40 > 41; arm-cross 17 > 17. Only the clearance-type refusals shrank; seed and geometry refusals did not.

Verdict: **diagnosis supported.** With keep-outs at 0.4x, acceptance roughly doubles (3-5% > 5-12%), accepted units go 2-3x, street m/ha reaches 231-381 (s1-s3 inside or at the
332-420 band's lower edge; s0 and s4 still short), cells and junctions/ha roughly double (still below the refs for cells r300 and for s0/s4 junctions), irregularity metrics stay in range or improve.
So the block-sized keep-out is a main cap on density, not the only one: "noseed" is unchanged (~240 per seed) and time is up slightly. The picture is no longer a comb, but it still
reads as pockets: a rounded blob of small loops (lane/link curls) around the core, ring-like fringes of green loops at the edge, wide empty land outside r300, and no continuous
through-streets or long straight runs as in Alnwick (`G1b-d-s3-s4-ref-alnwick.png`). Density is fixable by clearance; the pocket/curl character is a separate issue (unit types, not clearance).

## G1c-split — discriminator: face division instead of units

Files: `g1cs.ts` (copy of g1bd.ts + noseed sub-reasons + division post-pass, ~250 new lines at "G1c-split post-pass"), `metrics.py` (`extra_metrics`), `gates_x.py`, `run5cs.sh`, `out/G1c-split/`; gate ranges appended to `out/G0/gates.md`. Renders: `out/G1c-split/G1c-split-{A,B,C}-*.png` (A s0-s2, B s3-s4+Alnwick, C s0 G1b-d | G1c-split | Alnwick, same scale; black = armature/routes, red = phase-1 units, purple = division chords).

### 1. Reference gates (target = ref min..max +-10%, in `out/G0/gates.md`)
Alnwick/Salisbury/York: OBB median 1.79/1.79/2.07, p75 2.93/2.84/3.34; through-street top-10 median 227/386/218 m, share in streets >= 150 m .46/.62/.38; streets crossing r100: 36/30/84. Only OBB p75 separates F3c from the refs, and OBB median/top-10/share150 separate G1b-d (foam); **none of the three separates a lattice like F3c on streets length**: F3c has long straight streets, so through-street length alone passes a lattice. r100 crossings separate nothing (noisy).

### 2. Noseed by sub-reason (g1bd.ts logic, all five seeds, 1225 noseed events = same count as G1b-d)
Draw level (120 638 rejected seed draws): link:tube 17.8%, join:near-junction 17.0%, link:blacklist 16.5%, lane:lane-parent-dist 15.3%, lane:blacklist 13.9%, join:blacklist 9.3%, **link:reach>=2 streets within cap 4.1%**, lane:lane-tube 2.2%, others < 2%. Event level (which reason dominates the 48 draws of a noseed): near-junction 348, tube 312, blacklist 451 (link 266 + lane 134 + join 51), lane-parent-dist 112, **reach cap 2 of 1225**.
**The reach-cap hypothesis is refuted** as the main cause. Noseed is the tube (keep-out), the 16 m permanent blacklist and the junction spacing of join seeds; the diagnosis's "keep-out" point survives, the research's "reach cap" point does not.

### 3. Division post-pass (what was done)
Kept armature + routes + phase-1 units, dropped all other units (24-50 per seed), clipped routes at a hidden r400 boundary ring (not drawn, not measured). Planar graph rebuilt after every chord; face score = max(area/A_T, inscribed disc/R_T) with A_T = 2800 m2, R_T = 30 m, both x(1..3) tapering from 0.9 R0 to 1.7 R0; faces with centroid beyond r330 are not divided. Per face: stem continuations (collinear, T and free ends) are all candidates, plus 14 draws of long-axis cut (depth lognormal 75 m, 60-90) when the OBB short side >= 110 m, else cross-cut (pitch lognormal 90 m, 60-150) when the long side >= 120 m; direction jitter, one quadratic bend <= 0.1 L, hit points >= 18 m from nodes; rejected for terrain, market, crossings, end angle < 25 deg, a sub-face < 350 m2. Score = length^0.9 + 0.9 continuation + 0.8 pitch fit + 0.2 end-angle - bend - ring-end penalty; best of the draws. Streams keyed (g1cs, div, face id, attempt); no seeds. NOT done: step 2 (phase footprints), step 7 (heterogeneity), step 6 (typed courts). Stop: metric or no divisible face (all 5 seeds ended on "no-divisible-face": the remaining faces failed 4 attempts, mostly near-junction and short-chord rejects).
One fix applied after the first run: routes that start outside the ring were deleted by the clip (s1/s2 lost their main route); clip now keeps the in-ring run. One tuning change: bend 0.05 -> 0.10 and final-face after 4 attempts. No other tuning.

### 4. Tables (G1b-d > G1c-split)
| metric (G1b-d > G1c-split) | s0 | s1 | s2 | s3 | s4 | target |
|---|---|---|---|---|---|---|
| junc_gap_std r200 | 29.8 > 28.3 | 27.4 > 34 | 26.6 > 35.6 | 28.6 > 35.6 | 27.8 > 30.9 | 27.4..35.6 |
| T_perp r200 (report) | 0.628 > 0.578 | 0.473 > 0.373 | 0.475 > 0.389 | 0.457 > 0.333 | 0.433 > 0.556 | 0.445..0.678 |
| cells r300 | 25 > 82 | 46 > 93 | 43 > 77 | 51 > 89 | 36 > 83 | 50..88 |
| junctions/ha r200 | 3.5 > 5.33 | 6.05 > 5.33 | 6.37 > 4.22 | 6.45 > 6.13 | 4.77 > 5.73 | 4.7..9.7 |
| street m/ha r200 | 231 > 415 | 344 > 439 | 376 > 381 | 381 > 454 | 320 > 447 | 332..420 |
| dom10 r200 | 0.27 > 0.363 | 0.265 > 0.282 | 0.306 > 0.466 | 0.28 > 0.252 | 0.283 > 0.375 | <=0.45 |
| entropy r200 | 3.41 > 3.21 | 3.45 > 3.32 | 3.41 > 3.04 | 3.39 > 3.34 | 3.32 > 3.17 | >=2.6 |
| OBB aspect median r300 | 1.63 > 1.6 | 1.58 > 1.81 | 1.56 > 1.6 | 1.5 > 1.66 | 1.6 > 1.71 | 1.61..2.28 |
| OBB aspect p75 r300 | 2.1 > 2.1 | 2.15 > 2.76 | 2.54 > 2.55 | 1.98 > 2.34 | 2.32 > 2.41 | 2.56..3.68 |
| through top-10 median m r200 | 131 > 379 | 120 > 345 | 125 > 314 | 146 > 296 | 140 > 340 | 196..425 |
| through share >=150 m | 0.345 > 0.768 | 0.185 > 0.645 | 0.226 > 0.759 | 0.269 > 0.752 | 0.234 > 0.706 | 0.339..0.681 |
| streets crossing r100 | 65 > 59 | 60 > 53 | 78 > 51 | 50 > 53 | 73 > 63 | 27..92 |
| time ms (whole town gen incl. G1b-d run > division only) | 4259 > 1784 | 4412 > 1968 | 3830 > 1722 | 3660 > 1538 | 4097 > 1897 | |
| chords / rounds / free ends after | 105/263/6 | 125/323/9 | 106/293/1 | 105/293/1 | 104/279/3 | |

Gate flags: junction-angle spread r200 in range 4/5 seeds (s2, s3 at the upper edge 35.6); T_perp reported (0.33-0.58, low on s1-s3); cells r300 3/5 in range (s1, s3 over 88); junctions/ha r200 in range 5/5, r300 4.1-5.3 (3-4 of 5 below 5.1); street m/ha r200 381-454 (over the refs' 420 on 3/5); dom10 and entropy pass on every seed except s2 dom10 r200 0.466 (limit 0.45). New gates: through-streets pass (top-10 296-379 m; share >= 150 m 0.65-0.77, above the ref max 0.62-0.68 on 4/5), OBB median 1.60-1.81 (3/5 in range), OBB p75 2.1-2.76 (1/5 in range, still short), r100 crossings 51-63 in range. No plots are laid, so no-frontage and backland are not meaningful here.

### 5. What the pictures show
`G1c-split-A/B/C`: **a planned lattice / estate**. Long straight chords in near-parallel bands with straight rungs between them (cont-T chords are exact continuations of every stem), rectangular blocks in a uniform pitch, spreading to the r330 boundary as a fan or grid; the core inside the armature loops stays empty or sparse (the market face and phase-1 pockets are not divided; cut chords are rejected near junctions and the market). Compared with G1b-d (foam of loops) the through-streets and block count are right on the numbers, but the picture is not Alnwick: Alnwick's streets curve and fork, blocks vary from thin strips to wedges, the main street has a hierarchy. The numbers (street density, through-street length, cells) pass because a lattice passes them; the look fails. Time: division 1.5-2.0 s per seed (spike code, deadline not hit).

### Verdict
**Reads as a lattice/estate, not as Alnwick.** Face division fixes the two things plan units could not do at graph level: long through-streets (top-10 median 296-379 m vs 120-146 m) and enough cells/density (cells r300 77-93, m/ha 381-454), and its noseed problem disappears by construction. It does not make Alnwick-like blocks (OBB p75 still short) and, with straight chords and exact continuations, it reproduces the F3c lattice character. The family is not rejected by numbers alone; the look says it needs curvature/obliqueness from terrain and desire lines (a bent, hierarchical division: curved long-cut chords following the nearest street, wedge faces, not exact continuations) before it could pass. Given the stop rule (3rd card since G1), the next step is a strategy review.

## G-AP0 — lattice metric

Result: done-check passes with one metric. `lattice.py` (21 s, no deps) implements four candidates; table and ranges in `out/G0/gates.md` "Lattice".
- **blk_cv (block-area coefficient of variation, r300): refs 1.11-1.33 (target 0.99..1.46); F3c 0.29-1.58 (outside on 5/5); G1c-split 0.56-0.77 (outside on 5/5).** Chosen as THE lattice gate: it captures "uniform cells" directly, which is what the eye reads as a distorted grid, and refs have mixed large and small blocks. Caveats: F3c has only 6-15 blocks (noisy, s4 fails high at 1.58, others low); too-high CV also fails, so it also bounds a few-huge-blocks town.
- rect_share (near-rectangle blocks): refs 0.07-0.21; F3c 0.33-0.79 (separates 5/5); G1c-split 0.07-0.21 (does not separate). Useful as a secondary report only.
- sinuosity and par_share: no separation (refs sinuosity 1.007-1.059, everything 1.00-1.04; parallel share 0.87-0.90 for refs and 0.79-0.97 for controls).
Controls G1b-d (blk_cv 0.72-1.41) and cp7 (0.23-0.43) also measured.

## G-AP1 — curved multi-route armature + F3c plots, side-street marching off

Code: `gap1.ts` (copy of `f3c-export.ts`/f3c.ts; armature block added after the market, side marching in `crossAt` disabled, `SIDE_ON` env re-enables it), `gap1_gates.py`, `render_gap1.py`, `run-gap1.sh`. Outputs in `out/G-AP1/` (`sheetA.png`: Alnwick, Ludlow, s0-s3; `sheetB.png`: Alnwick, s4, river-town s0; `numbers.jsonl`, `gates.json`). Copied in: f3c plot machinery whole, the g1.ts cost-grid Dijkstra with halving on reuse.

Armature as built: site routes (2 on town, 3 on river-town) + up to 3 invented `local-road`s (church close gate first, then fields/mill/ford in the widest angular gaps, from the destination toward the market ring, stopping where it meets an existing road within 11 m). Cost grid: slope, bank bonus (x0.75 within 22 m of water), x40 inside the arc disc. **Fossil arc: invented** (the site has no castle/precinct): a 300 degree arc, r 75-105 m, centre 130-270 m off the market, clear of site routes, opening toward the market, plots on its outer face, interior empty. Not done: contour-following (the site gives slope only), fork-before-the-market geometry (merges are rare: 1-3 per town), wedge market where routes meet (F2 market reused unchanged).

| case | all ways m/ha r200 (299..462) | streets only (171..242) | blk_cv r300 (0.99..1.46) | rect_share (0.07..0.21) | dom10 (<=0.45) | entropy (>=2.6) | lots/target | r90/R0 | backland30 | routes site+inv | ms |
|---|---|---|---|---|---|---|---|---|---|---|---|
| s0 | 313 ok | 131 | 0.71 | 0.77 | 0.38 | 2.88 | 593/593 | 1.19 | 0 | 2+3 | 1228 |
| s1 | 345 ok | 128 | 1.19 ok | 0.81 | 0.26 | 3.21 | 593/593 | 1.17 | 0.002 | 2+3 | 1419 |
| s2 | 315 ok | 124 | 0.57 | 0.65 | 0.40 | 2.99 | 593/593 | 1.18 | 0 | 2+3 | 1386 |
| s3 | 245 | 115 | 1.32 ok | 0.53 | 0.46 (fail) | 2.61 | 593/593 | 1.23 | 0.114 | 2+3 | 1173 |
| s4 | 308 ok | 128 | 0.28 | 0.74 | 0.41 | 2.91 | 593/593 | 1.08 | 0 | 2+3 | 1891 |
| river-town s0 | 246 | 97 | 0.63 | 0.62 | 0.33 | 3.06 | 1185/1185 | 1.78 | 0 | 3+1 | 3737 |

Junction-angle spread r200 (report): 12.9-28.8 (refs 30.5-32.3). Lot target met everywhere, but only because **gap filling (kept ON per the card) still made 6-10 side streets per town** via marchSide; with it off the shortfall is not measured. Time under 4 s everywhere. Gates passed: all-ways density 4/6, blk_cv 2/6, G0 checks 5/6 (s3 dom10), streets-only 0/6, rect_share 0/6.

Look (sheets): **F3c with extra spokes**, not Alnwick. Blocks are long parallel strips between ribbons and straight side streets from gap filling (rect_share 0.5-0.8 vs refs 0.07-0.21); the invented roads are short, mostly straight and run as extra ribbons, they hardly curve or fork; the church arc reads as a bolted-on circle with plots hugging it. No hierarchy of lanes cutting through blocks, no wedge or triangular blocks, plots all alike. River-town is three long ribbons crossing (renders omit the river).

Verdict: **F3c-grid / ribbon town. Not Alnwick.** More armature routes did not change the character; what Alnwick has beyond the armature (curved through streets that fork and bend with the terrain, small irregular blocks, lanes and ginnels between plots) is not produced by plots on routes.
