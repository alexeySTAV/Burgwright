# Provenance

Burgwright is licensed **GPL-3.0-or-later**. It reuses **algorithms, never code**.

## Policy

- Upstream sources are read to understand an idea. Code is written fresh in this repository: no
  pasting, no line-by-line translation, no mechanical port (Haxe → TS, JS → TS, Python → TS).
- Upstream checkouts live in `.upstream/<name>` (git-ignored), fetched by `bwtool upstream fetch` at
  the commits pinned in `tools/upstream.json`. They are for reading only and are never imported,
  bundled or copied.
- Every `.ts` and `.go` file under `packages/` and `tools/` starts with
  `// SPDX-License-Identifier: GPL-3.0-or-later` and a `// Provenance:` line:
  `original`, `idea — <upstream-name>@<short-commit> <path-or-section>` or `idea — ref:<key>`.
  `bwtool provenance` enforces this and checks that every named source appears below.
- Every module that implements an upstream idea gets a row in the module table.
- `voluminor/maphub` is excluded entirely.

## Upstreams

Pinned commits are the single source of truth in `tools/upstream.json`; this table mirrors it.

| Name | URL | Pinned commit | License | Policy |
|------|-----|---------------|---------|--------|
| TownGeneratorOS | https://github.com/watabou/TownGeneratorOS | `7fbc87a9398cc508af24de93f79cf2ad027f352b` | GPL-3.0 | ideas-only; no longer used (organic.wards removed, M2 Step 26a) |
| MapGenerator | https://github.com/ProbableTrain/MapGenerator | `f487e4cee321d105d5b0e14258363fa8b4d004ef` | LGPL-3.0-only | ideas-only |
| mapwright | https://github.com/sligara7/mapwright | `07d2476349681ecd693b276951944eb000b004bf` | MIT | ideas-only |
| maphub | https://github.com/voluminor/maphub | `57ed4dabde259f4ad3f85b77f142c655ca74b601` | MPL-2.0 (claimed) | excluded |

## References

Non-repository idea sources. Cite as `Provenance: idea — ref:<key>`.

| Key | Source | Used for |
|-----|--------|----------|
| chen2008 | G. Chen, G. Esch, P. Wonka, P. Müller, E. Zhang, "Interactive Procedural Street Modeling", ACM SIGGRAPH 2008 | tensor-field street layout (M3) |
| hashmix | Multiply-xorshift hash mixing as published: the MurmurHash3 finalizer structure (Austin Appleby, public domain), the "lowbias32" constants from Chris Wellons' hash-prospector (public domain), and the xxHash32 primes (Yann Collet) as lane multipliers | seed hash (`packages/core/src/rng/hash.ts`) |
| sfc | Chris Doty-Humphrey, PractRand — the "sfc" (Small Fast Counting) generator family, sfc32 variant | seeded PRNG (`packages/core/src/rng/`) |
| watabou-posts | Watabou, FAQ (https://watabou.github.io/faq.html) and public posts on the Medieval Fantasy City Generator | organic layer ideas (M2) |
| fmg-assistant | Azgaar's Fantasy Map Generator 1.157.0 workbench assistant layer (Alexey's FMG artifact project): typed operations, draft → diff → apply, refusals with reasons, flagged side effects, redraw table | operation registry (`packages/core/src/ops/`) |
| parish2001 | Y. I. H. Parish, P. Müller, "Procedural Modeling of Cities", ACM SIGGRAPH 2001 | streets-first growth with snapping (`organic.streets`, M2) |
| land-value | Lesger, "Land values in Amsterdam 1832" (2013); Hull rental of 1347; London 1693/4 rating; Deneweth (Bruges); digested in `docs/research/land-value.md` | land-value field (`packages/layers/src/shared/landvalue/`, M2 §6.5.8) |
| bowyer-watson | A. Bowyer, "Computing Dirichlet tessellations" (1981); D. F. Watson, "Computing the n-dimensional Delaunay tessellation" (1981) | Delaunay triangulation / Voronoi cells (M2 `geom2/`) (no longer used) |
| lloyd | S. P. Lloyd, "Least squares quantization in PCM" (1982) | Voronoi relaxation (M2 `geom2/`) (no longer used) |
| rdp | U. Ramer (1972); D. Douglas, T. Peucker (1973), polyline simplification | path simplification (M2 `geom2/`) |
| chaikin | G. Chaikin, "An algorithm for high-speed curve generation" (1974), corner cutting | path smoothing (M2 `geom2/`) |
| value-noise | Lattice value noise with fractional Brownian motion octaves (standard procedural-texturing technique, e.g. Ebert et al., "Texturing & Modeling: A Procedural Approach") | terrain relief and meanders (M2 `geom2/`) |
| astar | P. E. Hart, N. J. Nilsson, B. Raphael, "A Formal Basis for the Heuristic Determination of Minimum Cost Paths" (1968) | approach routing on the terrain grid (M2 `geom2/`) |
| conzen1960 | M. R. G. Conzen, "Alnwick, Northumberland: A Study in Town-Plan Analysis", Institute of British Geographers Publication 27, 1960 | plot series, burgage plot widths (Table I fractions), corner plots (M2 series strip plots) |
| vanegas2012 | C. A. Vanegas, T. Kelly, B. Weber, J. Halatsch, D. G. Aliaga, P. Müller, "Procedural Generation of Parcels in Urban Modeling", Computer Graphics Forum (Eurographics) 2012 | frontage-strip parcel subdivision (M2 land-first plots) |
| midpoint-displacement | Recursive midpoint displacement for fractal curves (Fournier, Fussell, Carpenter, "Computer rendering of stochastic models", 1982) | coastlines (M2 `water/`) |

## Modules implementing an upstream idea

| Module | Idea source | Notes |
|--------|-------------|-------|
| `packages/core/src/rng/` | ref:sfc (generator), ref:hashmix (seed hash) | Fresh implementations from the published algorithm descriptions; the lane layout and round structure of the seed hash are Burgwright's own, its constants are the published ones named in References. |
| `packages/core/src/ops/` | ref:fmg-assistant | The operation-registry pattern (typed ops, draft → diff → apply, refusals with reasons, side effects flagged by change, redraw invalidation); code written fresh. |
| `packages/layers/src/geom2/simplify.ts` | ref:rdp | Iterative Ramer–Douglas–Peucker, written fresh. |
| `packages/layers/src/geom2/chaikin.ts` | ref:chaikin | Corner cutting for polylines and rings, written fresh. |
| `packages/layers/src/geom2/noise.ts` | ref:value-noise | Lattice value noise + fBm over an integer hash, written fresh. |
| `packages/layers/src/geom2/astar.ts` | ref:astar | Grid A* with a binary heap and index tie-breaking, written fresh. |
| `packages/layers/src/water/base-water.ts` | ref:midpoint-displacement, ref:value-noise | Coastline by recursive midpoint displacement of offsets; meanders and relief from value noise. Written fresh. |
| `packages/layers/src/size/` | mapwright | Population → lot counts → built area, as in mapwright's size presets; constants and rules are M2's own (§8.2). Written fresh. |
| `packages/layers/src/shared/approach.ts` | ref:astar | A* approach roads over the terrain grid; written fresh. |
| `packages/layers/src/shared/lots.ts` | MapGenerator | Block → lot subdivision by strips along the frontage (idea only; LGPL-3.0-only upstream, no code read into this file). Written fresh. |
| `packages/layers/src/shared/landvalue/constants.ts` | land-value | Land-value constants (wealth base, hump, street factor). |
| `packages/layers/src/shared/landvalue/registry.ts` | land-value | Attractor registry and falloffs. |
| `packages/layers/src/shared/landvalue/field.ts` | land-value | Commercial/amenity field, hump, street factor. |
| `packages/layers/src/shared/growth.ts` | ref:parish2001 | Branching street growth with snapping, nearest-first rings; written fresh. |
| `packages/layers/src/strategies/village.ts` | mapwright | Village/hamlet presets as an idea (size-driven farmsteads); the five forms are M2's own (§6.5.3). Written fresh. |
| `packages/layers/src/strategies/organic-streets.ts` | ref:parish2001, ref:watabou-posts | Streets-first medieval town: market where approaches converge, plaza, ring growth; written fresh. |
| `packages/layers/src/shared/envelope.ts` | ref:value-noise | Noisy compact town envelope (periodic value noise on a stretched ellipse); written fresh. |
| `packages/layers/src/shared/landfirst/footprint.ts` | ref:chaikin, ref:rdp | Land-first footprint (M2 Amendment 20): raster growth by cheapest path from the plaza, outline traced, simplified and Chaikin-smoothed. Promoted from the repo's own land-first spike; written fresh. |
| `packages/layers/src/shared/landfirst/mains.ts` | ref:astar, ref:rdp, ref:chaikin | Land-first main streets (M2 Amendment 20): A* on the footprint raster to the plaza, path simplified and smoothed. Promoted from the repo's own land-first spike; written fresh. |
| `packages/layers/src/shared/landfirst/split.ts` | ref:value-noise | Land-first blocks (M2 Amendment 20): recursive split of the footprint cells by T-ended streets and lanes along a noise/radial/main-tangent orientation field. Promoted from the repo's own land-first spike; written fresh. |
| `packages/layers/src/shared/landfirst/plots.ts` | ref:vanegas2012, ref:conzen1960 | Land-first plots (M2 Amendment 20, Step 28d; series strip plots, Amendment 23, Step 29b1): blocks cut into street-side plot series of module × Conzen fraction widths, strips along relaxed street normals, ownership by nearest street line, corner plots by the bisector, remainders split by nearest back line, crofts; suburb ribbons. Rules from the repo's own spike spikes/M2/buildings. Promoted from the repo's own land-first spike; written fresh. |
| `packages/core/src/derive/households.ts` | ref:vanegas2012, ref:conzen1960 | Household buildings (M2 §6.6, Amendment 23, Step 29d): street range over the whole frontage, pend or gap passage, rear wing solved from a rank cover target, abutting outbuildings, open tail, L corner house, inn and courtyard merchant house. Rules from the repo's own spike spikes/M2/buildings (RESEARCH §1–§4); written fresh. |
| `packages/layers/src/shared/landfirst/repair.ts` | original | Final land-first lot/block repair pass (M2 Step 28e3c): ownership-ordered clipping of blocks and lots, free land to the adjacent lot, blocks cut to their lots' land. Original to this repo; no upstream algorithm. |
| `packages/layers/src/planned/field.ts` | MapGenerator, ref:chen2008 | Tensor field as a weighted sum of grid and radial basis fields with Gaussian decay; eigenvectors in closed form. Ideas only (LGPL-3.0-only upstream), written fresh. |
| `packages/layers/src/planned/streamlines.ts` | MapGenerator, ref:chen2008 | RK4 streamlines along major/minor eigenvectors with dsep/dtest separation, offset-seed flooding, loop closing and dangling-end joining. Ideas only, written fresh. |
| `packages/layers/src/shared/burgage/{input,frontage,plots,buildings,index}.ts` | original (spikes/M2/oracle/b1.ts, ours) | Burgage plot layer (M2 Steps 34a-b, §6.5.9, amendment 37): demand rank by graph distance from the market and fronted runs per edge side, burgage strips with amalgamation, main plus rear range footprints and backland buildings (exact geometry in a spatial hash instead of B1's raster), after Conzen's burgage cycle (docs/research/burgage-cycle-density.md). Constants (`BURGAGE_*` in tuning.ts) measured from OSM exemplars Alnwick and Ludlow (amendment 37 D4); the measurements, not OSM geometry, are what ships. No upstream code. |

## Third-party code (vendored)

Not idea sources: code copied unchanged except for the patch listed, under its own licence (kept next
to it). This is the one exception to "algorithms, never code" (M2 FR-01, Amendment 12).

| Path | Upstream | Version | License | Patch |
|------|----------|---------|---------|-------|
| `packages/layers/vendor/polygon-clipping/` | https://github.com/mfogel/polygon-clipping (rollup build of `src/`) | upstream `main` at 82b0ac2 (0.15.7 plus packaging fixes) + four local commits fixing the sweep-line hangs (branch `fix-infinite-loop` at 4da7cb6: b0f5db9, 9499ca3, 34afb4b, 4da7cb6); `dist/polygon-clipping.esm.js` built from it, `dist/polygon-clipping.d.ts` and `LICENSE.md` as upstream (M2 Step 22b, Amendment 14) | MIT | Step budget (M2 §6.9): per-call counters in the sweep event loop, the sweep-line neighbour walks (one cap, also at the tree size), the consume chains, the output ring walk and the enclosing-ring search; over budget they throw `PcBudgetError`. Fixed 1 000 000 queue and sweep-line limits instead of the `process.env` read. Dev hooks `setPcCountHook` and test-only `setPcBudgetScale`. `dist/polygon-clipping.esm.d.ts` is a module-form d.ts plus the patch exports. Details in the file's header. Replaced by an unmodified release if upstream ships the hang fixes. |
