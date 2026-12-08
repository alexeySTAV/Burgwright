# Spike M2/buildings — plots and buildings from households

Status: open (2026-12-08). Spike under AGENTS.md: no product code changes, nothing here is
committed. The result decides whether M2 gets an amendment rewriting §6.6 (building derivation) and
the plot partition.

model: sonnet · call budget ≈ 80 · agent mode (no questions to the human; return them)

## Why

Gallery cp5 was not pinned. §6.6 fits generic building shapes to whatever lot geometry the
partition produced, so buildings have no purpose. Measured with `packages/layers/scripts/_cp5stats.ts`
(`node packages/layers/scripts/_cp5stats.ts town:s1 city:s0`):

| | town s1 | city s0 |
|---|---|---|
| buildings, short side < 3 m | 55 / 915 | 464 / 8871 |
| buildings, aspect > 5 | 75 (max 21.8) | 395 (max 53) |
| lot area: commercial / yard | 3% / 5% | 5% / 6.5% |

Yard lots are orphan block interiors that belong to no plot. Commercial lots are separate parcels,
but a shop is the ground floor of a house. City s0 has a 14 560 m² `unbuildable` garden, which is a
merge bug.

## Inputs

- `spikes/M2/buildings/RESEARCH.md`: §1 (rules), §3 (type catalogue), §4 + §4.1 (block interior,
  corners), §5 (zoning), §6 (sanity limits). Use its numbers; where it marks [E], use its default.
- The current generator's output for town s1 and city s0: streets (edges with class), blocks,
  districts, water. Keep those as they are. Throw away its lots and buildings.
- `packages/layers/scripts/debug-svg.ts` for rendering (see `spikes/M2/land-first/compare.ts` for
  how a spike calls it). The `mbr` helper in `_cp5stats.ts` measures short side and aspect.

## Build (spike code in `spikes/M2/buildings/`, plain TS run with Node 22)

1. **Street rank.** Rank every block edge's street 1–4: 1 = market place / main street,
   2 = through street, 3 = lane, 4 = back lane / edge (RESEARCH §5). Derive the rank from the
   existing street class and the distance to the market.
2. **Plot series.** For each block, hang plots from each frontage. A plot series is one street
   side of one block, ended at breaks (bends, angles; RESEARCH §2.1). Frontage widths (Alexey,
   2026-12-08: 6–10 m):
   - each series draws a module m from 6–10 m, seeded by block id + side, skewed by rank
     (rank 1–2 toward 7.5–10, rank 3–4 toward 6–7.5);
   - each plot is m × a weighted pick from Conzen's Alnwick fractions (RESEARCH §2, "Distribution
     recommendation"), restricted to {0.75, 1, 1.25, 1.5} and renormalised, clamped to 6–10 m;
   - only amalgamated plots (step 3: merchant house, inn) may exceed 10 m;
   - no halving below 6 m (a later-era lever, off in this spike);
   - the last plot of a series absorbs the remainder within 6–10 m, or the series re-spreads.
   Depth runs
   to the block mid-line where opposite series meet (§4 rule 1). Fan the plots around curves
   (§4 rule 6). Corners follow §4.1, residual/wedge apices §4 rule 7. **Every square metre of a
   block belongs to a plot that touches a street.** There are no yard or interior parcels.
3. **Household per plot.** Pick a type from the RESEARCH §3 catalogue (medieval–17th c. rows
   only) from street rank, district trade, plot frontage and a seeded draw keyed by block id and
   plot index. If a type needs more frontage, amalgamate the neighbouring plot (merchant house,
   inn). Commercial use is a ground-floor tag on the plot, not a parcel.
4. **Buildings from the type.** Street range at the full frontage (less a passage at one side when
   the type has one), depth from the type. Rear wing along one side, then outbuildings, yard and
   garden (tail open, §1 rule 5). Footprints are placed in the plot's own frame
   (frontage × depth), not fitted to leftover polygons.
5. **Exceptions.** Keep church, market and castle sites where the generator put them; fill only
   the plots.

## Outputs

- `spikes/M2/buildings/out/{town-s1,city-s0}.png` side by side: current | spike. Also one zoom
  per case on a dense core block, about 150 m across.
- `spikes/M2/buildings/REPORT.md`, ≤ 60 lines:
  - the cp5 metrics table re-measured for the spike;
  - interior area not owned by a street-fronting plot, in m²;
  - built cover by rank;
  - the type mix (count per type);
  - plots narrower than 3.3 m;
  - what the spike couldn't handle (wedges, curves, water edges), with a picture reference for
    each.

## Done when

- Both cases render.
- Short side < 3 m: 0, except stalls and sheds under 20 m².
- Aspect > 5: 0, except named long types (inn wing, almshouse row).
- Orphan interior area: 0 m².
- Every number in REPORT.md comes from a script in the spike folder that reruns it.
- Same seed → identical output (run twice, compare hashes).

Not required: an invariant suite, product integration, era layers beyond medieval–17th c.

## Iteration 2 (2026-12-08, approved by Alexey): continuous frontage

Iteration 1 (spike.ts, run.ts, render.ts, gen.ts; out/*.metrics.json) passed every number, but
the core reads as a suburb. Houses are detached ~6 m boxes with gaps between neighbours, sheds
float behind them, and built cover is 15–35%. Keep iteration 1's street rank, plot series and
plot ownership (Voronoi of frontage pieces) as they are. Fix only the buildings, the render and
the report.

1. **Street range fills the frontage.** The street house spans the plot's whole street edge, from
   one side boundary to the other, following the street line on curves. The only exception is a
   side passage (1.5 m foot, 2.6–3.8 m cart; RESEARCH §4 rule 5) where the type has one, or a
   pend through the ground floor (no gap in the footprint) for rank 1–2 types. Neighbours share
   their side walls: no gap between adjacent street ranges, apart from passages.
2. **Attached rear parts.** The rear wing (3–5 m wide) is attached to the back of the street
   range along one side boundary. Outbuildings stand against a side or rear boundary, not
   floating. The plot's back 30–50% (the tail) stays open (RESEARCH §1 rule 5).
3. **Cover target.** Built cover in rank 1–2 core plots 35–50%; rank 3 30–40%; rank 4 15–30%.
   Get there with the type depths from RESEARCH §3 (street range 6–9 m, with rear range up to
   15–20 m total) and attached wings, not by inventing deeper ranges.
4. **Shallow plots** (iteration 1 left 296 city plots unbuilt): a plot shallower than its type
   needs takes a shallower type (cottage, row house), with a street range at least 4 m deep. It
   is left unbuilt only below that, and is counted.
5. **Render:** both panes show the same world rectangle at the same scale (iteration 1's city
   panes differed). Zooms: town s1 core, city s0 core, city s0 water, ~150 m across. Delete the
   stale out/*.svg and *-zoom.png duplicates if they are unused.
6. **REPORT.md** (iteration 1 never wrote it), ≤ 60 lines: the metrics table for iteration 1
   vs iteration 2, cover by rank, the share of frontage length that is built (target ≥ 85% in
   rank 1–2), gaps, and decisions taken.

Done when the iteration-1 criteria still hold (short side < 3 m: 0 except sheds; aspect > 5: 0
except named types; orphan area 0; deterministic) **and**:
- built frontage share is at least 85% on rank 1–2 streets;
- core cover is 35–50%;
- the zooms show unbroken street fronts.

A street range that follows a curved frontage may be a polygon rather than a rectangle. Measure
its aspect with the iteration 1 helper. A long party-wall street front is many buildings, not one.

## Iteration 3 (2026-12-08, approved by Alexey): strip plots

Iteration 2 (REPORT.md) passed every number: 97–98% of rank 1–2 frontage built, core cover
35–40%. It still fails the look, because the plots are wrong. Iteration 1's ownership is a Voronoi
of frontage pieces, so plots are wedges converging to points mid-block (dashed lines in
out/*-zoom-core.png). As a result:
- houses stay 6–8 m deep and ~40% of rear wings fail to fit;
- block interiors are large empty star-shaped areas;
- fronts on rank 3 lanes and at corners look broken.

Replace the plot partition. Keep street rank, the series modules and widths (6–10 m, Conzen
fractions), household types and the iteration 2 building code (street range band, pends, attached
wings, sheds, shallow retyping).

1. **Strips.** Each plot is a strip running from its frontage piece back into the block,
   perpendicular to the street (to the local street direction on curves). Its two sides stay
   parallel, or fan by at most 15° (RESEARCH §4 rule 6). The plot width at the street is the
   series width.
2. **Depth.** Strips run back until they meet the strips of the opposite series, at the block
   mid-line (RESEARCH §4 rule 1), capped at 60 m. Where the block is narrower than two plot
   depths, both sides shrink equally to the mid-line.
3. **Corners and leftovers.** Where two series meet at a block corner, the corner plot takes both
   frontages (RESEARCH §4.1), cut by the corner bisector, not by a wedge. Odd remainders (corner
   triangles behind the strips, the irregular middle of a non-rectangular block, the space beyond
   the 60 m cap) are given to the adjacent plots as garden extensions: each remainder piece is
   added to the plot it shares the longest boundary with. They never become their own parcels,
   and they never take a street frontage away from a strip.
4. **Exact polygons.** Build plots as polygons (clip strips against the block), not a raster.
   Iteration 2 used a 1 m raster and needed a 10% fit tolerance. Ownership must still cover every
   block exactly: orphan area 0 and overlap 0, both measured.
5. **Cover follows.** With proper depth, the iteration 2 wing rule should place rear wings on most
   rank 1–3 plots. Report the share of wing-eligible plots that got one (iteration 2: ~60%).

Done when iterations 1–2 criteria still hold **and**:
- dashed plot lines in the zooms are near-parallel strips from each street, not wedges;
- the wing share is at least 85% of eligible plots;
- built frontage is at least 90% on every rank 1–3 street;
- core cover stays 35–50%;
- block interiors read as garden tails of the plots around them.

REPORT.md: add an iteration 3 section with:
- the metrics table it2 → it3;
- the share of plot area that is remainder-garden;
- the largest plot fan angle;
- what still fails, with picture references.
