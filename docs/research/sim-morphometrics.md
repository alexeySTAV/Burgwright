# Morphometrics for comparing simulated vs real historic town fabrics

Question: which morphometric measures best separate real historic fabrics from generated ones, and what values do European historic cores show? Inputs: streets (polylines + class), buildings (polygons), plots only where available.

Depth caveat: web access this session returned only abstracts and search summaries (Springer paywall redirect, arXiv PDF unreadable). Definitions below are standard (momepy / Boeing / Conzen) and written from knowledge. Numeric ranges marked [U] are unverified priors, to be replaced by our own 15-town OSM measurements. Treat the 15 real towns as the reference, not the literature.

## Answer (summary)
- Dibble et al. 2019 (45 cities, 207 metrics) found 9 metrics classify 90% of areas by era. They reduce to three families: block perimeterness (how continuously buildings line the street edge), building coverage, and regular plot coverage. Measure those families first.
- Best discriminators for generated-vs-real are distributions (not means) of: building area and shape, building-to-street frontage alignment, nearest-neighbour spacing, block (street-enclosed cell) area and shape, street segment length, intersection degree and angle, and bearing entropy. Generators usually fail on the tails (too regular, too few tiny/odd buildings, unrealistic angle spread).
- Only streets+buildings are needed for almost all measures. Plot measures can be proxied by tessellation (momepy "enclosed tessellation") instead of real plots. OSM has almost no plots.

## 1. Measure list
Notation: B = building footprints; S = street centrelines (planarised graph; nodes = junctions/endpoints); E = enclosed cells (faces of the street+water linework, "blocks"); T = enclosed tessellation cells (one per building, from Voronoi of densified building boundaries clipped to E; momepy.Tessellation with enclosures). Window: compare inside a fixed-radius disc (e.g. 300-450 m around the market point), same for real and generated. Drop buildings < ~10 m2 or flag them (OSM sheds) and apply the same filter to generated output.

| # | Measure | Input | Definition and recipe | Why it discriminates |
|---|---|---|---|---|
| 1 | Building footprint area distribution | B | shapely area; use log10 area histogram/ECDF. | Real cores: strongly right-skewed, many small (outbuildings, 15-40 m2) and a few huge (church, civic). Generators give narrow unimodal sets. |
| 2 | Building elongation / shape (min-rotated-rectangle aspect, "rectangularity" = area/MRR area, corner count, convexity = area/hull area) | B | MRR via shapely; momepy elongation, squareness-circle compactness. | Medieval buildings are gabled, narrow, irregular, many non-right angles; generated ones are too rectangular or too uniform. |
| 3 | Building orientation deviation from adjacent street (alignment) | B, S | angle of MRR long side minus bearing of nearest street segment, folded to 0-90 deg; histogram. momepy.Alignment / StreetAlignment. | Real: strongly peaked near 0 with a smear (frontage buildings) plus an off-axis tail; generators often snap to exactly 0 or ignore streets. |
| 4 | Building coverage ratio (footprint area / cell area), per block E and per tessellation cell T; plus per-disc total | B, E (or T) | sum(B in E)/area(E); T-cell version = building area / cell area (momepy CoveredArea-ratio). | Core density signature (Dibble). Distribution across blocks shows whether density is spatially graded (real: dense near centre, falls outward). |
| 5 | Block (enclosed cell) area and compactness | S (+water) | polygonize unioned street lines (shapely.polygonize); area, isoperimetric Q=4piA/P^2, log-area ECDF; exclude the outer unbounded cell. | Real cores: broad lognormal-ish block area, irregular shapes; generators tend toward uniform sizes or unrealistically convex blocks. |
| 6 | Block perimeterness (built frontage share) | B, E | fraction of block perimeter within ~2 m of a building footprint (shapely buffer(2) of B intersected with boundary / perimeter). Dibble's "perimeterness" family; cheaper variant: share of street-edge length in contact with buildings. | Historic cores form near-continuous street walls; strongest single era marker. Generated fabrics with free-standing houses fail here. |
| 7 | Street segment length distribution | S | length of each edge between nodes (after merging degree-2 nodes); ECDF; mean, CV. Boeing reports the same. | Real: short (60-100 m [U] mean) and heavy-tailed; generators with fixed spacing show a narrow peak. Must use the same noding rule (merge degree-2) for both. |
| 8 | Intersection degree mix: share of dead ends (deg 1), T (deg 3), 4-way (deg 4+), mean degree | S | node degrees of the simplified graph (osmnx-style consolidation within ~10 m). | Medieval: T-junction dominated, few 4-ways, some dead ends (lanes/yards). Generators tend to overproduce 4-ways or dead ends. |
| 9 | Junction angle distribution | S | for each deg-3 node, the angles between adjacent edges (use first 20 m of each edge); histogram. | Real: broad (Y and skewed T junctions, 60-120 deg); planned grids spike at 90. Strong discriminator vs orthogonal generators. |
| 10 | Bearing entropy (orientation order) | S | Boeing: edge bearings (undirected, mod 180, i.e. both directions counted as osmnx does), length-weighted, 36 bins of 10 deg, H = -sum p ln p; max ln36 = 3.584; perfect grid 1.386. Offset bins by 5 deg so grid peaks are not split. | Single number, but compare distributions only through per-town values across the set; medieval organic cores are high (about 3.2-3.5 [U]; osmnxr's Olinda historic centre = 3.486). Plus the 36-bin polar histogram itself (compare with a circular distance). |
| 11 | Street circuity / tortuosity | S | per edge: path length / chord length; also network circuity = mean over node pairs of network distance / Euclidean distance for pairs within the disc (sample 2000 pairs). | Real streets curve slightly (edge circuity ~1.03-1.10 [U]); generated ones are either straight or wobbly in a noisy way. |
| 12 | Nearest-neighbour building gap and street-width proxy | B, S | distance to nearest other building (shapely STRtree); also distance from building footprint to the street centreline (half street + setback). ECDF. | Captures lane widths and courtyards without needing street width tags. |
| 13 | Plot (tessellation cell) frontage width and depth | B, S, T | per T cell: frontage = length of cell boundary within ~1 m of the adjacent street edge-buffer (needs momepy-like tessellation); depth = area/frontage. With true plots (generated side only, or Czech cadastre) use directly. | The Conzen plot signal: burgage-like narrow deep plots (frontage ~5-10 m, depth 25-60 m [U], English towns) vs wider Central European market-square plots. Requires tessellation; approximate on both sides identically. |
| 14 | Centrality skew (optional) | S | closeness/betweenness (Porta MCA) on the simplified graph, metric distance, radius ~400 m; compare ECDF and Gini of betweenness. | Real towns have a hierarchy: a few high-betweenness through-routes (main entries) and many low; generators often too flat. Costlier; rank after 1-13. |
| 15 | Radial gradients | B, E | building coverage, block area and street density as functions of distance from the market (e.g. 6 rings, 75 m each). | A generator can match global stats yet lack the centre-to-edge gradient. Compare curves (mean per ring). |

Tessellation: only #13 and the T-cell version of #4 need it. Recipe without momepy: densify each building boundary at ~2 m spacing, scipy.spatial.Voronoi on those points, dissolve cells per building, intersect with its enclosing block E (polygonize result). Run momepy itself if allowed (geopandas, libpysal, shapely required), but numpy/shapely/scipy suffice. All other measures need only shapely (or hand-rolled polygon area) and a planarised street graph.

## 2. Reported values for European historic cores (what I could verify and what is prior)
Verified from retrieved sources:
- Boeing 2019 (100 cities): entropy max ln(36) = 3.584; perfect grid = 1.386; US/Canada far more grid-like (lower entropy, lower circuity) than elsewhere. Olinda historic centre = 3.486 (osmnxr vignette, not European).
- Dibble et al. 2019: medieval vs 19th-c. vs post-war classes separable with 9 of 207 metrics; key families perimeterness, coverage, regular-plot coverage. Numeric medieval values were not in retrieved text.
Priors, unverified [U] (use only as sanity bounds):
- Building coverage in medieval cores 0.45-0.75 of built blocks; block area median of order 3,000-8,000 m2 (very irregular); mean street segment 60-100 m; mean node degree ~2.6-3.1 after simplification; T-junctions ~55-70% of junctions, dead ends 10-25%; edge circuity ~1.03-1.10; English burgage frontage 5-10 m, depth 30-60 m.
These must be replaced by measurement on the 15 real fabrics (spikes/M2/realdata). Doing so is cheaper and more reliable than hunting for literature values.

## 3. Which need what
- Streets only: 5 (block area; needs water as barriers too), 7, 8, 9, 10, 11, 14.
- Buildings only: 1, 2, 12 (building part).
- Streets + buildings: 3, 4, 6, 12, 15, and 13 with tessellation as plot proxy.
- Real plots (cadastre): none required. OSM rarely has them, so every plot measure is on tessellation cells on both sides. Compare generated plots only as a separate check against their own tessellation (tessellation fidelity), not against real plots.
Site contract note (README): fabric has streets with class and width, buildings with kind. Use kind=house only for 1-4 (and separately report church/civic), and drop park/water-intersecting cells.

## 4. Recommended comparison protocol
1. Same window and filters: disc of fixed radius around the market point (README: real frame origin = market), same minimum building area, same street graph simplification (merge degree-2 nodes, consolidate within 10 m, drop paths <2 m wide or treat class 'path' identically).
2. Per-town feature distributions (ECDFs) for #1-3, 5, 7, 9, 11, 12, 13; scalar summaries for #4, 6, 8, 10, 14.
3. Distance between distributions: 1-D Wasserstein (earth mover's) on log scale for positive-heavy-tailed variables (areas, lengths), on raw for ratios; circular Wasserstein for angles/bearings (angles folded mod 90 or 180). Scale each by the real towns' inter-town spread (median pairwise Wasserstein among real towns) so the score reads "x times the normal real-vs-real distance".
4. Judge by the null of real-vs-real: with 15 real towns, compute leave-one-out distances of each real town to the other 14; a generated town passes if its distance to the real pool falls within the 90th percentile of those. Report per-measure z, not a single composite.
5. Per-town first (generated town for site X vs real X, plus vs the pool), then pooled: pool real towns by concatenating normalised per-town samples (equal weight per town, not per building) to avoid large towns dominating. Pooled comparison is the main test; per-town comparison diagnoses site-conditioning (entries, water, extent).
6. Add a learned sanity check: train a classifier (logistic/gradient boosting) on summary features real vs generated (leave-one-town-out); AUC near 0.5 means indistinguishable. Feature importances name the failing measures. 15 towns is small, so use many windows per town (sub-discs at several centres) but split by town.
7. Use multiple generator seeds per site (>=5) and report the spread, since single seeds will mislead.
8. Do not tune the generator to these numbers directly if the eye judges (project memory: measures are reported, not targets, in judged spikes).

## Open uncertainties
- Numeric historic-core ranges are not verified from sources; need our 15-town measurements. Dibble 2019 full text (centaur.reading.ac.uk/74914) and the Fleischmann EPB 2022 paper (strathprints 79151) were not read in full and may give medieval-class tables.
- OSM building footprints reflect today (merged terraces, modern extensions, outbuildings missing) so coverage and building-area stats of real towns include 20th-century bias; the README itself flags built_extent_1930 as weak.
- Tessellation on OSM terraces: merged building outlines make T-cells wide (not true plots), biasing #13. Compare against generated fabrics rendered to the same merge rule if possible.
- Window size: README says extracts are only 1.1-1.5 km wide; small discs make block statistics noisy. A radius of 350 m with ~100-400 buildings is probably the minimum.

## Sources
- Dibble, Prelorendjos, Romice, Zanella, Strano, Pagel, Porta (2019), On the origin of spaces, EPB 46(4). https://strathprints.strath.ac.uk/id/eprint/61294 (search summary only, 16 Dec 2026)
- Dibble et al., Urban Morphometrics: Towards a Science of Urban Evolution (preprint). https://arxiv.org/abs/1506.04875 (PDF unreadable, 16 Dec 2026)
- Fleischmann, Feliciotti, Romice, Porta (2022), Methodological foundation of a numerical taxonomy of urban form, EPB. https://strathprints.strath.ac.uk/79151/7/Fleischmann_etal_EPB_2022_Methodological_foundation_of_a_numerical_taxonomy_of_urban_form.pdf (listed, not read)
- Fleischmann, Romice, Porta (2020), Morphological tessellation, Comput. Environ. Urban Syst. 80:101441 (cited via search; not read)
- Fleischmann (2019), momepy, JOSS 4(43):1807 (cited via search; not read)
- Boeing (2019), Urban Spatial Order, Applied Network Science. https://arxiv.org/abs/1808.00600 (abstract only, 16 Dec 2026); https://cran.r-project.org/web/packages/osmnxr/vignettes/street-orientation.html (search summary)
- Plot-based urbanism and urban morphometrics (Strathclyde). https://strathprints.strath.ac.uk/id/eprint/35639 (search summary)
- Not consulted (no access/time): Berghauser Pont & Haupt Spacematrix, Porta MCA papers, Barthelemy Morphogenesis, procedural-city-evaluation literature. These are known to exist but no numbers were retrieved.
- Project data contract: spikes/M2/realdata/sites/README.md
