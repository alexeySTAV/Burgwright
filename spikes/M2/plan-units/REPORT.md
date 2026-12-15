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
