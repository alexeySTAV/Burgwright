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
