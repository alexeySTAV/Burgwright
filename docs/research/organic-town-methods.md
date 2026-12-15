# Methods for convincing organic / medieval town plans

Question: which methods in the literature and in working generators produce organic medieval town plans, and how do they get the "grown over time" character? Input to the M2 strategy review. Extends `docs/research/generation-approach.md` §2 (not repeated: Parish & Müller, Vanegas 2012 parcels, Emilien 2012, Weber 2009, Lechner 2003, Groenewegen, Lipp, Aliaga, Beneš are summarised there).

Reading status (updated 2026-12-15, deep read): full text now read for Bereczki 2024, Weber 2009, Parish & Müller 2001, Bulbul 2023 (Graphical Models), Courtat et al. 2011, Barthelemy & Flammini 2008, and Smelik 2014 sections 5-6 (plus the start of 7). Everything else in the survey below is still abstract/snippet level and is marked. Where the deep read contradicts the first pass, the old text carries a **[CORRECTED]** tag and the fix is in "Deep read (2026-12-15)".

## Answer (≤ 15 lines)

1. No published method generates burgage series on a market-and-route skeleton. The closest are **plot-series growth** (Bereczki 2024, "Miskolc method") and **road-led parcel conquest** (Emilien 2012). Both put plots first and let streets be the residue. The deep read adds: no paper has a plot model that fits an English burgage, and the two "organic street" models (Courtat, Barthelemy) have no plots at all.
2. The "grown over time" character comes from five things, each present in at least one method below:
   - **Chained local frames.** Each new plot series inherits end points and axis from the previous one, so orientation drifts slowly instead of being set globally.
   - **Jitter at plot back corners, not on the front.**
   - **Increments with infill.** The town is built in a few passes with a changed parameter set per pass (Courtat's piecewise-constant history, Bereczki's five increments).
   - **Streets as a consequence.** Streets are the corridors left between series, not an input.
   - **Local-optimality connection of new nodes to the nearest network** (Barthelemy-Flammini, Courtat), which gives T-junction-heavy nets with irregular cells. **[CORRECTED 2026-12-15]** The cell-size irregularity needs a non-uniform density of new nodes; with uniform nodes the cell areas are exponential, not heavy-tailed (Barthelemy, p.3-4).
3. A ladder or grid is the signature of a global orientation, regular spacing and a fixed rule for lanes. Orientation-entropy (Boeing 2019) and the Courtat/Barthelemy statistics can gate a spike, but no single one is enough (see "Deep read", measurements).
4. Shortlist and the concrete recommended algorithm: see "Deep read (2026-12-15)", Synthesis.

## Methods

Cost scale: S = days, M = a milestone card or two, L = multi-milestone.

### A. Plot-series growth ("Miskolc method"), Bereczki 2024 [read in full]
- **Idea.** Each plot is a rectangle (width about 14–20 m) with its house on a side border. Plots come in series of 3, 5 or 9. Each series takes its start points from the end of the previous one, and back corners are shifted randomly (about ±2 m and ±5 m). So the street front undulates and the sides are not parallel. If a plot front crosses an offset line 6–8 m from the opposite side, the boundary is redrawn perpendicular to that line, so streets do not cross. Growth runs in five increments, each with random variants, from four series around a central point to closed perimeter blocks.
- **Character.** Organic, rural-to-urban. Density is controlled by random deletion (20% of side buildings, 90% of outbuildings).
- **Burgage plots.** Native: the plot is the primitive and the street emerges. The plots are not burgage-proportioned (about 14–20 m wide) and have no tail-length rule, but we can set both.
- **Market.** A street that widens past a threshold triggers two new points and a new series, which opens a square. The paper uses "square", not "market". A church is placed at the origin in increment 2.
- **Eras.** The increments are the era mechanism. Increment 3 adds interior tissue and a square, increment 4 closes blocks.
- **Cost / caveats.** M. It is a Grasshopper definition, so geometry only, with no quantitative validation (visual match to Lovra's tissue catalogue and Miskolc maps). The author says it is recursive and a change early on propagates through the model, which matters for determinism and keyed streams. Space Syntax integration was tried and dropped because it conflicted with step-by-step growth.
- **Deep-read note (2026-12-15):** the paper does not give an automatic rule for choosing which two points start the next series; in the examples a designer picks the inputs per increment (the real-site test says so explicitly). So "series chain automatically" in the first pass overstated it: chaining within a series is automatic, the macro layout is authored. See Deep read.

### B. Road-led parcel conquest, Emilien et al. 2012 [covered in earlier file; confirmed by search snippet only; Smelik p.38 adds a second-hand description]
- **Idea.** Interest maps pick seeds. Roads connect the seeds over terrain (anisotropic shortest paths, see D). Parcels grow from the roads by anisotropic "conquest". Smelik (p.38) describes it as: start from an initial road skeleton, place building seeds where a weighted score (height, slope, road accessibility, distance to neighbours and special buildings) is high, connect each seed to the existing roads reusing them and adding cycles where possible, then build a parcel from each seed.
- **Character.** Organic, terrain-led, village scale.
- **Burgage plots.** Parcels have frontage on the road by construction. A burgage tail would need an elongation bias in the conquest metric.
- **Market.** Not modelled. Handled as a seed with its own parcel class.
- **Eras.** Weak. It is a single-pass build, but seeds could be added by era.
- **Cost.** M. Standard Voronoi-like growth on a metric field.

### C. Incremental street-network growth by local optimality
- **Barthelemy & Flammini 2008 (PRL)** [full text read 2026-12-15, see Deep read]. New centres appear at random positions (uniform, or exponentially concentrated near a core) and each unconnected centre grows a short road segment per time step toward the network by a local cost-optimal rule, with loops allowed through a relative-neighbourhood rule. **[CORRECTED]** The first pass said "no long-term planning horizon" and "reproduces empirical street-network statistics" without qualification. It reproduces only: edges per node about 1.3, total length scaling with the square root of node count, and the form-factor peak at 0.6; the cell-area power law (exponent 1.9) appears only with a centre density that decays exponentially from a core (p.3-4). **Barthelemy & Flammini 2009** (Netw. Spat. Econ.) is still abstract-level.
- **Courtat, Gloaguen, Douady 2011 (PRE)** [full text read 2026-12-15]. **[CORRECTED]** The first pass said the model is "divide an existing face with a new street, or extend outward" and was "fitted to French towns". It is not a face-division algorithm. New *settlement points* are placed by Monte Carlo sampling of a potential field around the existing streets, and each connects to its visible neighbours; "division / extension of space" is the authors' interpretation of what that does. The model is not fitted: parameters are set by hand and the output is compared with 10 French towns on summary statistics (p.10-12). Details in Deep read.
- **Character.** Organic, with irregular cell sizes and T-junction-heavy nets, which is what a medieval plan looks like. Not a plot model, so plots would fill the faces afterwards.
- **Burgage plots.** Indirect. Faces are subdivided into plots from their frontage edges (see E).
- **Market.** A node with high degree or a face left open can be flagged a market. The model gives no rule for this.
- **Eras.** Natural: each era adds nodes or divisions to the existing net, which is how the models work anyway. Courtat does this explicitly by letting parameters vary piecewise in time (p.11).
- **Cost.** S–M for the growth loop. Tuning to resemble York or Ludlow rather than a French city is open.

### D. Terrain-cost route networks, Galin et al. 2010 and 2011 [snippet-level read]
- **Idea.** A road is a weighted anisotropic shortest path whose cost combines slope and obstacles such as rivers and forests. A network is built as a hierarchy (highways, major, minor roads). Paths merge when they run close.
- **Character.** Organic at route scale; this is how real approach roads bend around hills, fords and bridges. It produces routes, not plans.
- **Plots and market.** None itself. Fits our "routes first, frontage along them" step. The market sits where routes converge or cross water.
- **Cost.** S, with a cost grid. Probably already roughly in place.

### E. Parcel subdivision, Vanegas 2012 [covered earlier; pdf URL known]
- OBB subdivision or straight-skeleton. The skeleton variant gives every parcel street frontage. Block-first, so it reads modern. Useful for the planned layers (rail-era extension, industry), not for the core. Cost M. No new information beyond the earlier file. (Weber 2009 and Parish & Müller 2001 use the same recursive longest-edge split; see Deep read.)

### F. Agent-based and land-use simulation
- **Lechner et al. (Northwestern, Cities CORE, NetLogo)**, "Procedural Modeling of Land Use in Cities" (TR NWU-CS-04-38, 2004; companion TR-2007-33 adds parks, buildings and property lines) [snippet-level read; Smelik p.37 confirms extender/connector/developer agents and "very long running time"]. Agents grow roads and land-use zones over terrain. The authors say it fits modern land-use patterns.
- **Character.** Mixed, depends on agent rules. The sources I saw do not claim an organic medieval look.
- **Burgage and market.** None. A market would be a developer-agent attractor.
- **Eras.** Yes, as time steps.
- **Cost.** L, and hard to keep deterministic and tunable. **[CORRECTED]** The first pass put Weber 2009 "in the same family" as Lechner. Weber says explicitly that it is *not* agent-based (p.487) and Smelik groups it with growth simulation; see Deep read. Weber is a stochastic growth-node sampler plus a lot-value optimiser and is much cheaper than agent models.

### G. Tensor-field street modelling, Chen et al. 2008 (TOG 27(3)) [abstract-level read; Smelik p.37 summary]
- **Idea.** A user-editable tensor field gives a local major and minor direction. Streamlines traced through it make the street graph.
- **Character.** Tunable, from grid to radial. By default it is smooth, regular and large-scale, so it leans planned. With noise and a few singularities (radial about a market or gate) it can look organic.
- **Plots.** Indirect, as in E.
- **Market.** A radial singularity at the market.
- **Eras.** A new field per era is possible.
- **Cost.** M. Better used as a soft orientation prior than as the generator.

### H. Statistics and inverse modelling
- **Boeing 2019, "Urban spatial order: street network orientation, configuration, and entropy"** (Applied Network Science 4:67) [abstract-level read]. Entropy of street bearings (length-weighted or not) over 100 cities, plus a single-number orientation-order indicator φ, circuity, segment length and node degree. Grids score near a single orientation, organic nets are high-entropy and winding. Not a generator. Use it as an **acceptance metric** for the spike: compute bearing entropy and mean circuity and compare with target ranges. For our target set (York, Ludlow, Alnwick, Salisbury), the ranges would have to be measured from OSM extracts. I have not seen published ranges for them. (Courtat et al. supply a second, independent set of statistics with ranges for ten French towns; see Deep read.)
- **Inverse procedural modelling (Vanegas et al. 2012 "Inverse design of urban procedural models"; Nishida et al. 2016 sketching, which is about buildings)** [snippet-level read]. Fit parameters of a generator to a target. Valuable to tune a generator against measured statistics, but heavy. The method we need is only the idea of "fit parameters to measured targets", which can be done by hand with a sweep.

### I. Working generators
- **Watabou MFCG / TownGeneratorOS** [devlog snippets]. Voronoi patches become districts, which are cut into lots or buildings. The author says the Voronoi is "not really necessary" and the rest is generic geometry and random numbers. Later devlogs add small plazas around gates and a new building and lot algorithm (0.8.0), and a 2025–26 update claims more organic street flow (that overview is third-party, not verified). It hides the plot problem by filling everything with buildings, and it has no growth history. Good for the look of a block-and-alley fill, not a growth model. Cost S.
- **Townscaper / Bad North (Oskar Stålberg)** [Game Developer article, summarised]. Townscaper starts from a hex grid, splits it into quads, splits again and nudges points to an irregular, aperiodic quad grid. Tile segments are then placed per corner (marching-cubes style) with wave-function-collapse-like constraint solving. The organic look comes from the deformed grid, not from simulated growth. Relevant as a **plan-view irregular grid** idea and weakly relevant otherwise. Cost M.
- **Other small generators found** (not read): Arttorius miniature medieval city generator (itch.io), Temuçin cellular-automata organic city (eu-opensci, EJENG), a master's thesis on needs-based village simulation (Stephenson). **[CORRECTED]** The Graphical Models 2023 paper is now read: it is A. Bulbul, "Procedural generation of semantically plausible small-scale towns", and it is a building-by-building cost-minimising placement, not a street/plot growth model. See Deep read.

## Comparison

| Method | Look | Burgage | Market | Eras | Cost |
|---|---|---|---|---|---|
| A plot series | organic | native | square by widening | increments (authored) | M |
| B road-led conquest | organic | by construction | seed | weak | M |
| C local-optimality growth (Barthelemy, Courtat) | organic | none (streets only) | none | parameter history | S–M |
| D cost-path routes | organic routes | none | at convergence | by era routes | S |
| E OBB / skeleton | planned | indirect | none | planned layers | M |
| F agents | mixed | none | attractor | yes | L |
| G tensor fields | tunable, leans planned | indirect | radial point | per field | M |
| H statistics | metric only | none | none | none | S |
| I Watabou / Stålberg | plausible, no history | none | plaza | none | S–M |
| J Weber 2009 (deep read) | organic streets, modern lots | block-first | none | yes, time-stepped | M |
| K Bulbul 2023 (deep read) | sparse hamlet | none | public building near core | iterative, per building | M |

## Shortlist for the target (organic York / Ludlow / Alnwick / Salisbury)

First-pass shortlist, kept for the record; **superseded by the Synthesis in the deep read**, which combines pieces rather than choosing one method.

1. **Plot-series growth with inherited frames (A, with B's frontage-by-construction).** Specific cures for the ladder drift: chain each series' start points and axis from the previous series instead of a global axis; jitter back corners; make series 3–9 plots long; open squares by widening, not by a rule; delete rather than add for density; run increments by era with infill passes. Risk: its recursion makes early choices propagate, so each series needs a stable id for its PRNG stream.
2. **Incremental local-optimality street growth (C) feeding plot conquest.** New nodes attach to the nearest network point by local cost. **[CORRECTED]** The "divide a large face by one new street (Courtat's division)" step is not in Courtat's algorithm; faces get divided as a side effect of new points landing in them and connecting on several sides.
3. **Statistics as a guard, with tensor-style orientation noise (H, G).** Compute bearing entropy, circuity and mean segment length for each spike output and for OSM extracts of the four target towns; reject runs with a single dominant orientation.

Not recommended as the base: F (agents; heavy, non-deterministic risk), E for the core (looks modern; keep for planned layers), I (no growth history).

## Deep read (2026-12-15)

Method: Read tool on the local PDFs (Weber, Parish & Müller, Bulbul, Smelik sections 5-6) and on the arXiv PDFs (Courtat, Barthelemy & Flammini); Bereczki via the MDPI HTML through a summarising fetch (so its numbers are as relayed by that fetch, section-referenced, not page-referenced; the last 31,700 characters held only figure captions and site text). Page numbers below are the journal's or arXiv's printed pages. Paraphrased; nothing copied. The ScienceDirect zip was ignored as instructed.

### 1. Weber, Müller, Wonka, Gross, "Interactive Geometric Simulation of 4D Cities", CGF 28(2), 2009, pp. 481-492

**What it is.** A time-stepped simulation of street growth, traffic, land use, lots and building envelopes with exact geometry. A step is one month to one year. Streets have arbitrary orientation. Output goes up to about 3000 streets in 58 s on a 2 GHz PC, roughly 1 s per step (p.490, fig 12). It is stochastic and explicitly not agent-based (p.487).

**Inputs** (table 1, p.483): height, water and forest maps; city centres and growth centres; a street-growth rate and an average land price per year; street pattern per area (organic, grid, radial); land-use type definitions and goal percentages; setbacks; shape grammars.

**Algorithm, in order.**
1. *Street expansion* (p.484-485). Each step grows the number of streets by a rate times the current count. Two stages with the same loop (sample a node, expand, adapt, accept if legal, update blocks) and different sampling. Stage 1, major streets: pick an unfinished major node with probability falling as exp(-f times squared distance to the nearest growth centre), where f sets how focused growth is. The ratio of valence-2 to valence-4 nodes is steered towards a user pattern ratio so quarter sizes stay even. Stage 2, minor streets: once a quarter exists, sample only nodes inside it until it is full of minor streets. A node becomes "finished" if its valence exceeds 3 or expansion fails repeatedly.
2. *Choosing the proposed segment* (p.484-485). Valence-1 node: continue straight. Valence 2: random left or right. Valence 3: the one remaining direction. Length and angle deviation depend on the pattern: organic draws the deviation from a truncated Gaussian (user sigma); grid fixes it at 0 with two length ranges (long, and short perpendicular); radial puts the next node on a circle about the centre or on a ray to it.
3. *Legality and adaptation* (p.485, fig 6). Intersection: shorten to the crossing. Look-ahead: test the segment lengthened by 1.5 for a near-future crossing and, if found, extend to it. Snapping: if any node lies within r_snap (typically 25 m) snap to the nearest. Obstacles (water, forest): shorten; reject below a minimum street length. Slope: above a critical slope rotate towards the steepest-descent or contour direction (whichever is nearer); above a maximum slope rotate until under it, else reject.
4. *Blocks and quarters* are detected as cycles with a half-edge structure; a new cycle creates a quarter (major streets) or block (minor streets), or splits an existing one.
5. *Traffic* (p.485-486). Streets are "planned" immediately and become "built" only when simulated traffic on them passes a threshold, which gives delay and the light-grey-then-dark picture of fig 4. Traffic: stochastic one-person-to-volume trips sampled from residents on each street; destinations by attractiveness (1/d² or exponential); route costs include street class, length and a turn penalty (a 90-degree turn counts like 500 m of straight); incremental dynamic all-pairs shortest paths, n² bytes memory (6 MB for 2000 streets), switching to plain Dijkstra above about 10 000 streets.
6. *Land use* (p.486-488). A Metropolis-style update: resample a fraction m (e.g. 50%) of lots to a random type, accept if the system value rises, or with a probability tied to a threshold if it falls; no cooling, deliberately (dynamic disequilibrium). Value = 0.5 global-percentage term + 0.5 area-weighted local term (eqn 1); the global term penalises squared deviation from goal percentages with scale about 0.05; local valuation functions are convex combinations of five ramp shapes over attributes (cluster, neighbourhood influence radius about 256 m, distance to centre/forest/water, traffic, slope, elevation).
7. *Lots* (p.488-489, fig 10). Recursive split of each block polygon, as in Parish & Müller: merge collinear edges; take the longest side that lies on a street; cut roughly perpendicular in the middle region of that side; reject the cut if either child's width-to-length ratio is under the land-use type's minimum; if several tries fail also try non-street sides; stop when area is under the type's maximum. Industrial lots are larger than residential.
8. *Economy and envelopes* (p.489): price from land-use value, floor space from price and a margin, residents from floor space; setbacks drawn per block; shape grammar fills the envelope; buildings are substituted over time by age and price gap.

**Key values.** r_snap about 25 m; look-ahead 1.5; neighbourhood radius about 256 m; cluster size n about 10; lambda 0.5/0.5; scale about 0.05; m about 50% of lots per step. Most other values are user inputs without published defaults.

**English medieval borough.** *Would produce:* an irregular road net around a growth centre, with an organic pattern whose bend is drawn from a Gaussian, filled by minor streets until each quarter is full, then rectangular-ish lots. The fill stage is the same shape of mechanism as the spike's ladder: it is a "fill the quarter with minor streets" rule. Weber's streets look irregular only because the angle noise is fed into every segment and the quarters are large. *Would fail at:* burgage series (lots are recursive splits of a block, depth set by an area threshold and a ratio, so no tail logic and no back-lane logic), the market (no concept), dated plan units (the date is a step number, not a unit), and any mosaic of different fabrics other than land-use zones. The author reports a hard parameter-tuning problem: about a day of study for a new user (p.491).

**Determinism and cost.** Cheap per step but state-heavy (all-pairs paths, Metropolis resampling with global state). Determinism is feasible with a seeded stream but order-dependent: the dynamic all-pairs update and the traffic-driven "built" flag couple everything. Not a candidate to copy for traffic; the street loop and the lot split are the reusable parts.

### 2. Parish & Müller, "Procedural Modeling of Cities", SIGGRAPH 2001, pp. 301-308 (printed 303-308 here)

**Algorithm** (sec 3-4, p.303-305). An extended L-system grows road segments in parallel steps. Instead of putting parameters in the rules, each step calls an external *globalGoals* function (sets the proposed parameters for the branch and road continuation) and a *localConstraints* function (adjusts or fails the segment). A failed segment deletes itself.
- *Global goals, highways:* from each road end shoot sample rays within a preset radius over a population-density map; weight samples by inverse distance; continue along the ray with the greatest sum. Highways thus link density peaks. *Streets:* follow the dominant pattern, not the density gradient, and stop when the density at the end is low.
- *Patterns* (table 1, p.304): basic (no pattern, follows density), New-York raster, Paris radial, San Francisco (follow elevation min or max). If several patterns overlap, their parameters are summed with weights from the grey value of a control map.
- *Local constraints* (p.304-305): if the segment ends in water, a park or other illegal area, shorten it, rotate it within a maximum angle until legal (so it follows the shoreline), or for highways allow a bridge up to a set length. Then look for crossings or near ends: two streets crossing produces a crossing node; an end close to an existing crossing is extended to it; an end close to an intersection extends to form one; after a crossing the road stops. Curves are made by a subdivision smoothing pass.
- *Lots* (sec 4.1, p.305): blocks are split recursively across the longest edge until under a user area; convex rectangular lots only; lots too small or with no street access are discarded.

**Parameters.** The paper gives no numeric defaults; everything is a user image map or function.

**English medieval borough.** *Would produce:* with the "basic" rule an irregular tree of streets that loops closed by the snap/extension rule; no hierarchy of plan units or dates. *Would fail at:* the same things as Weber (lot depth, burgage tails, market), and its Manhattan example (fig 9, p.305) is grid-ruled with a coastline correction. The "basic" rule is the only organic one and the paper shows no example of it alone.

**Determinism and cost.** Street graph for Manhattan in under 10 s, about 13 000 buildings in 10 min (p.307). Parallel L-system order is the stochastic risk; the local-constraints repair is the useful, deterministic idea.

### 3. Bulbul, "Procedural generation of semantically plausible small-scale towns", Graphical Models 126 (2023) 101170, pp. 1-12

**Correction of authorship and character.** Single author (Ankara Yildirim Beyazit University), Unity/C#. It is a building-first generator with no street network model and no plots.

**Inputs** (p.2-3): terrain height map with water locations, initial population (all examples 300 people), latitude, and six principle weights in [0,1]: security, privacy, sustainability, social life, economy, beauty.

**Algorithm.**
1. *Town core* (p.3-4). Several world-scale maps (about one sample per 200 m): visibility, climate (sun exposure, a 1 °C drop per 200 m), three accessibility maps from all-pairs shortest walking paths over a 16-neighbour grid (Floyd-Warshall at this scale), and water proximity by walking cost. Per-principle scores are fixed linear mixes (eqn 4, e.g. security = 0.5 visibility minus 0.4 accessibility-in) combined by the user weights and smoothed with a disc filter sized for twice the area the population needs (eqn 5, area per person is an input). The core is the best sample.
2. *Town scale* (p.4-6): a square window of about 5 m cells (maps are recomputed at 5 m; 4 m versus 16 m shown in fig 12). Public buildings are placed first around the core (a bath, market, worship, school), then houses one at a time until the population is met; each house is a random size and floor count with a random number of residents.
3. *Placing a house* (p.5): for each candidate cell compute a weighted cost from distance to the core (preferred distance per building type), slope, water proximity, privacy (view factors from other private zones, with a 50 m neighbourhood), view (share of rays that hit scenery) and sun exposure (rays toward summer/winter sun). Choose the circular area, sized to enclose the floor area's diagonal, with the minimum summed cost; cells already built or walkable cost infinity. Existing houses penalise neighbours' sun and view, scaled by the social-life weight.
4. *Roads* (p.6): when a house is built, the least-cost walking path from it to the town centre becomes a road if not already one; walking cost on an existing road is halved, so later paths reuse earlier ones and a trunk emerges.
5. Growth over time beyond the one-shot build (replacement, demolition) is future work.

**Key values.** Slope penalty coefficient k = 136 with a 5-degree reference slope (eqn 2); accessibility maps from a 16-neighbour stencil; privacy radius 50 m; road reuse cost factor 0.5; town window = twice the population area; timings: core 20 s, a 300-person town about 7 min on an i5 notebook (p.9). Validation is qualitative: seven urban planning experts ranked towns against the weights (table 2) and the core sits above the map average for the real towns tried (fig 7).

**English medieval borough.** *Would produce:* a scattering of buildings around a core, with paths reaching each one (figs 8-11 read as an open hamlet, not a street-frontage town). The road-reuse discount is the one transferable mechanism: it yields a hierarchy from use, without assigning street classes. *Would fail at:* every element of the burgage cycle: no frontage, no plot, no street-defined space, no market geometry, no density. Computationally heavy for its size (the paper says so, p.10) and not aimed at thousands of inhabitants.

**Determinism and cost.** Deterministic given a seed (random house sizes only). Per-house cost evaluation over a grid is O(cells x rays); the shortest-path tables are the expensive part. Not a base.

### 4. Courtat, Gloaguen, Douady, "Mathematics and Morphogenesis of the City: A Geometrical Approach", PRE 83, 036106 (2011), arXiv 1010.1762, pp. 1-13

**What it is.** A street-graph analysis (ten French towns) followed by a growth model that adds one settlement point at a time and connects it to the street network. Section III defines the measures; sections IV-V the model.

**Measures** (p.3-7), useful as spike metrics:
- Organic ratio r_N = (number of degree-1 nodes + degree-3 nodes) divided by the number of nodes with degree other than 2 (degree-2 nodes are sampling artefacts). A regular grid gives about 0; a fully unplanned town about 1. The ten French towns: 0.66-0.86 for whole towns, 0.53-0.82 for centres (table I, p.7).
- Meshedness M4 = twice the normalised cycle count (eqn 8): whole towns 0.20-0.47, centres 0.29-0.51. M4 is "strongly correlated" with r_N (p.7).
- Anisotropy Ani = 1 minus the ratio of the two eigenvalues of the length-weighted bearing inertia matrix (eqn 14): whole 0.39-0.79; centres 0.29-0.93. Real centres can be strongly anisotropic (Lyon centre 0.93), so it cannot reject a grid-like old town on its own.
- Street length: streets are formed by merging segments that meet within a tolerance angle (they use pi/10); the log of street length is well fitted by a two-component log-normal mixture (Amiens centre: weights 0.5/0.5, means 2.2 and 4.3, sigmas 0.3 and 1.2; fit error under about 0.2 for 8 of 10 towns). The authors read this as a multiplicative division process, and the bimodality as two eras of transport.
- Topological radius: number of turns from the central street to the farthest street, which stays small (6-20) even for large towns; a long-street belt keeps it down.

**Model algorithm** (p.8-10).
1. *State and postulates.* A city is a sequence of operations at increasing times; infrastructure is never removed.
2. *Potential field.* For any candidate point x, the potential combines two terms: a long-range attraction proportional to the network's mass weighted by distance (eqn 16, with parameters alpha and beta) and a hard exclusion inside a tube of radius lambda0 around any existing street (lambda0 = (alpha/beta)^2). Between them lie local minima, which are the preferred places.
3. *Choosing a new point by Monte Carlo.* Draw n uniform points in the window W and take the one with minimum potential. n encodes "organisation": P_e is the probability the point lands within a small radius of a true minimum (eqns 20-22); P_e = 0 means a uniform random point (unorganised), near 1 means always at the minimum.
4. *Connection.* The new point sees the part of the network reachable by a straight line that crosses no other street. Candidate targets are the ends of visible segments and the orthogonal projections onto them, filtered by the relative-neighbourhood rule (a candidate is rejected if another candidate is closer to both). Sort candidates by length; the shortest is always built; the number of additional ones is drawn from a binomial controlled by construction parameter omega in [0,1] (omega = 0 gives only the shortest link, a tree; omega = 1 builds all). Typically 4-5 candidate links exist.
5. *Sprawl.* With probability f_ext a point is drawn with a larger rejection radius K_ext times lambda0; these large exclusion zones create foils at the edge that later fill (industry-like big plots), and inner meshes are bounded by lambda0.
6. *Refinements.* Maximum street length l_max = k times lambda0; a projection within c times lambda0 (c about 0.3) of an existing junction is dropped, so streets join at existing junctions rather than making near-miss T's.
7. *Time.* History is a piecewise-constant function of the tuple (P_e, omega, l_max, f_ext, K, beta, lambda0); the effects: omega low then high gives a tree-like old centre with a meshed later crown (fig 13).

**Values.** lambda0 = 10 m, window about 400 m square and N = 80 points in the parameter study (fig 9, p.10); the 600-point example of fig 11: lambda0 = 10 m, K = 10, f_ext = 0.1, P_e = 0.8, omega = 0.7, giving r_N 0.93, M4 0.48 and Ani 0.31-0.46 in the study set (table II, p.11); omega 0.3 to 1 and P_e 0 to 0.99999 move M4 from 0.14 to 0.48 (table II). For low omega (about 0) the net stays tree-like and fingers out (p.10 compares it with Saffman-Taylor instability). Only four parameters really shape the result: P_e, beta, omega, f_ext.

**What it would produce for an English borough.** *Strengths:* an irregular T-heavy street mesh whose cell size is controlled by one length (lambda0) and whose density has a natural core-to-edge gradient; a built-in notion of eras by parameter history; the statistics above are directly testable. *Fails at:* no plots, no frontage, no widths, no market or other planned openings, no terrain or water in the base model (flat window; the authors list this as future work, p.12-13), no hierarchy beyond the length distribution, and its test set is French (no English towns). The settlement point is abstract: making it a burgage series or plan unit is our job.

**Determinism and cost.** Cheap (relative-neighbourhood test per point over visible candidates; no sampling of space beyond n points). Seeded Monte Carlo is deterministic if each draw is keyed to a phase/unit id. The "visible set" needs a line-of-sight query: use a spatial index.

### 5. Barthelemy & Flammini, "Modeling Urban Street Patterns", PRL 100, 138702 (2008), arXiv 0708.4360, pp. 1-4

**Algorithm** (p.2-3). A set of *centres* (homes, businesses) and the road network grow together. Every tau_C time steps n new centres appear at positions drawn from a distribution P(r) (uniform in a square, or exp(-|r|/r_c) around a core). Every tau_R < tau_C steps each still-unconnected centre adds one short fixed-length road piece. The piece starts at the point M of the network closest to the centre; the growth direction is chosen to maximise the reduction in summed network distance to the centre, which to first order points along the sum of the unit vectors from M to each centre being served (eqn 2). Two centres therefore share one road that bends and meets the line between them perpendicularly; at the singularity where the two unit vectors cancel, two separate roads grow instead. Loops come from the relative-neighbourhood rule: a centre can stimulate growth from any network vertex v such that no other network node is closer to both (p.2); so a centre may be reached from several places. A centre goes inactive when all its stimulated roads reach it. Several centres stimulating the same point use the same rule; the run ends when the pending list is empty.

**Values and results** (p.3-4). Starting with a small set n0 of connected centres; results hold over growth-rate choices. Edges per node e about 1.3; total length L about 1.9 times the square root of node count; the form factor phi = 4A/(pi D^2) of cells peaks near 0.6 within 0.4-0.7 (matching Dresden measurements cited from another paper); with uniform centres the cell area distribution is exponential, but with an exponentially decaying centre density the area tail becomes a power law with exponent about 1.9, as in Dresden. Early times give trees; loops appear when density rises (fig 3).

**English medieval borough.** *Produces:* irregular cell shapes, bent streets that meet others near-perpendicularly (the "tends to bend and meet at right angles" behaviour), T-junctions, density gradient. *Fails at:* everything about plots (centres are points), the market, hierarchy beyond a trunk that forms from sharing, terrain (flat), era structure (single process), and it assumes centres are independent of the network, which the authors name as the main weakness (p.3; evidence from other work that they are not independent). *Not a design for burgage tissue:* in a burgage town the plot fronts are placed along an existing frontage, not scattered. The usable ideas are (a) the bending rule u_A + u_B for joining two targets, (b) the relative-neighbourhood admissibility test, (c) density-gradient control of cell sizes.

**Determinism and cost.** Seeded centre draws; relative-neighbourhood test O(N) per centre (per vertex). Grows N to 1500-2000 centres in their runs (Fig 4); trivially cheap at a few hundred plot units. The sum-of-unit-vectors step must be tie-broken deterministically at the singularity.

### 6. Smelik, Tutenel, Bidarra, Benes, "A Survey on Procedural Modelling for Virtual Worlds", CGF 33(6), 2014, sections 5-6 (pp. 35-38)

Survey only; no new algorithms. Useful points: (i) road networks are "primarily addressed in the context of procedural cities" and most methods are top-down and "designed for large and structured urban environments, not suitable for small villages" (p.38). (ii) The village-specific work is Emilien 2012 (above) and Glass et al., who rebuilt South African informal-settlement structure with a Voronoi diagram for major roads and L-systems or regular subdivision for minor roads (p.38). (iii) Groenewegen et al. distribute district types by land-use models including a historic core and attraction/repulsion by hillside, coast and river (p.38). (iv) Smelik (p.36) describes the Weber/Vanegas family as "simulation-based" with user-painted land value, the same family as the spike's land-value field. No claim in the first-pass survey is contradicted by this section.

### 7. Bereczki 2024 (Heritage 7(10) 5865-5906) [re-read for algorithm detail; HTML, section-referenced]

Added or tightened over the first pass (secs 3.1.1-3.1.6, 3.2, 5):
- Plot: rectangle from two front points on its longer side; width random 14-20 m; back corner offset by -2..+2 m (along the front) and -5..+5 m (depth); house on a side border, ridge perpendicular to the street, front 1 m back (copied from an 1781 map); house width 4-6 m, depth 8-16 m.
- Chaining: within a series each plot takes the previous plot's far side as its start edge; a series cluster passes its last plot's two side points to the next cluster. A new series may start from *any two rear points* of an existing series, or one point each from two different series (this makes a semilattice, figs 19-20). A five-plot cluster has an unused void first position, which can be used to open a new street or break a block.
- Offset rule: if a plot front crosses a line offset 6-8 m from the street's opposite side, the plot boundary is redrawn perpendicular to the offset line, which gives a broken street line and prevents crossing streets.
- Squares: a sub-algorithm measures street width at set places; where it exceeds a preset width, two new points are placed a fixed distance from the street sides and start a new series into the widening. A town hall appears past a size threshold. The church is placed at the origin in increment 2.
- Gaps: where two series' back lines are at nonzero distance, the gap becomes a street/lane.
- Increments (figs 24-34): 1 four five-plot series ("keyboard" tissue); 2 many more series, church, L-shaped houses; 3 inner "Ac" tissue with open plot backs, square, optional town hall; 4 periphery stays loose, centre densifies to Ac-dense and closes a perimeter block; 5 Ac to Ac-dense perimeter blocks, outward growth slows. Nine random variants per increment; differences are small at increment 1 and large by 5. Thresholds were set from Lovra's catalogue and historical maps.
- Deletion: 20% of side buildings and 90% of rear outbuildings.
- Real site (sec 3.2): inputs per increment are chosen by the designer; "Growth starts at the edges and moves inward"; no quantitative validation (sec 5). The author states the model follows terrain but does not respond to it, has no building orientation rules and no green-space rules.
- So: it is an authored-increment tool, not an automatic growth law. What is automatic is the local chaining and the street-width rules.

### 8. Cross-paper comparison on the points that matter

| | Bereczki | Courtat | Barthelemy | Weber | P&M | Bulbul |
|---|---|---|---|---|---|---|
| Primitive | plot series | settlement point + street links | centre + road piece | street segment, then lots | road segment, then lots | house |
| Streets arise from | gaps between series, offset rule | connection of points | connection of points | explicit growth, then minor fill | explicit L-system | least-cost walking paths, reused |
| Plots | native | none | none | block split | block split | none |
| Orientation source | previous series' end points | geometry of neighbours | bending rule | pattern + Gaussian noise | pattern maps | terrain |
| Time | 5 authored increments | piecewise parameter history | one process | month/year steps | none | none |
| Hierarchy | none | length distribution, long belt | trunk from sharing | major/minor stages | highway/street | reuse discount |
| Quantitative check | none | r_N, M4, Ani, length | e, L(N), phi, area | pixel similarity to Las Vegas | none | expert ranking |
| Burgage fit | closest | none | none | poor | poor | none |

### 9. Synthesis: recommended growth algorithm for the medieval core

Principle: take the plot-series primitive and local chaining from Bereczki, the point-and-connect growth with a rejection tube, an organisation knob and a parameter history from Courtat, the bending/relative-neighbourhood connection rule from Barthelemy, the legality/repair vocabulary (snap, look-ahead, intersect-and-stop) from Weber and Parish & Müller, and the "reuse halves the cost" idea from Bulbul for hierarchy. Do not take Weber's traffic loop, any block-first lot split for the core, Bulbul's per-house cost grid, or agents.

**The algorithm (phases of atomic plan units).**
1. *Armature (before any plot).* Approach routes, gates, fords and the market site already exist from the land/route step. Build the **market unit** with the F2 code (it held up). Trace desire paths from each gate to the market and between gates over the cost field; every edge used has its walking cost halved afterwards (Bulbul). The through-street hierarchy is whatever these reused paths become, decided from the network need, not from plot depth.
2. *Phases with dates.* 4-6 phases, each a piecewise-constant parameter set (Courtat's history): (lambda0 = about one burgage depth, P_e, omega, f_ext and K_ext, series length 3/5/9, burgage width range, back-corner jitter). Early phases: ribbon along routes into the market, low omega. Middle phases: infill and back lanes, omega about 0.6-0.8. Late phase: a fringe with K_ext larger rejection radius (precinct, friary, tanyard, orchard) before the next era layer.
3. *Unit seeding inside a phase.* Draw n points by seeded Monte Carlo per unit id (n set by P_e) and choose the lowest potential. Potential = attraction to the mass of built frontage and the market (not to the market alone) with a hard exclusion tube lambda0 around existing street centrelines and plot backs, plus water and slope costs. The exclusion tube, drawn at a random 1-3 times lambda0 from the network, is what breaks the constant 40 m spacing that built the F3c lattice.
4. *Unit = connector + series, atomic.* A candidate unit connects the seed to the network by Barthelemy's rule: candidates are ends and orthogonal projections of visible segments, filtered by relative neighbourhood, sorted by length; the shortest plus a binomial(omega) number of extras; two targets use the u_A + u_B bending rule so the street curves and meets the existing street at a right angle. Then lay frontage plots on both sides as Bereczki series, each chained to the previous one's end points, back corners jittered, offset rule at street crossings. The unit's axis is inherited from the local frame (nearest series end points or the target street's normal plus a bounded Gaussian, Weber's organic angle) so drift is slow, not parallel by construction.
5. *Acceptance, all or nothing.* Accept a unit only if it yields at least a minimum series length and is not a dead end unless typed as a lane or yard; otherwise discard the whole unit, including the street (this is the F3c road-to-nowhere failure). Repair with snap (about 25 m or a fraction of lambda0), look-ahead 1.5, and intersect-and-stop, as in Weber and P&M. Cap street length at l_max = k lambda0 (Courtat).
6. *Gaps and back lanes.* Where two series' backs are at distance 0 they share a boundary; at nonzero distance below a threshold, a lane or backland strip is typed by the width; large leftovers become gardens or a later unit's seed.
7. *Stopping.* A phase ends when its plot/population budget is met at the unit boundary (not mid-unit), or when no admissible seed exists after a fixed number of draws.
8. *Streams.* One PRNG stream keyed by (phase, unit index, draw index); never by draw order across phases. This addresses Bereczki's propagation caveat only partly: an early choice still moves later geometry, so units are keyed by stable ids and the budget is an input, not a calibrated output.

**Check against the retrospective's mechanisms.**
- *One greedy loop with one global score (retro 3.1):* replaced by phase parameters plus a stochastic, exclusion-bounded point choice; the score has several terms (frontage mass, market, water, slope) but the choice is Monte Carlo with controlled organisation, not argmax. Residual risk: with low omega the Courtat model fingers (p.10), so omega must stay at about 0.6 or above; to be tested.
- *No time or plan-unit history (3.2):* phases carry dates and parameter sets; each unit has an id, phase, and inherited frame. Residual risk: macro-orientation changes between phases are authored, not emergent (Bereczki's examples are authored too).
- *Geometry before hierarchy (3.3):* the hierarchy (through streets) is fixed in step 1 from routes and reused desire paths; units then add lanes and links. Residual risk: with only 1-2 routes the armature is thin; gates and a ring or back street from the land step may be needed (Bulbul's reuse alone will not invent them).
- *Stop by lot target mid-unit (3.4):* units are atomic and accepted whole.
- *Constant spacing and normal-marching (the lattice, 1):* spacing comes from random exclusion distances and the local frame is inherited and jittered; no fixed SIDE_SP or marched normal.

**What to measure to prove it** (per seed, on the street graph and plots; targets from the literature are French/German and only an order-of-magnitude guide; the real targets must be measured from OSM extracts of York, Ludlow, Alnwick and Salisbury):
1. Courtat r_N, expected 0.5-0.9 and, more importantly, M4 0.2-0.5 and edges per node about 1.2-1.7 (Barthelemy, Courtat). **Caveat:** a ladder of T-junctions scores as organic on r_N (degree 3 nodes count towards it), so r_N is a floor, not a test of ladder-freeness.
2. Orientation: Boeing bearing entropy, plus the retrospective's share of street length within 10 degrees of the dominant bearing, and the length of longest parallel run. Anisotropy is not discriminating (real centres range 0.29-0.93).
3. Street length distribution: two-component log-normal mixture, fit error under about 0.2 (Courtat). A lattice has a near-single spike.
4. Cell shape: form factor phi = 4A/(pi D^2) peaked near 0.6 within 0.4-0.7; and the cell-area tail (an exponent near 1.9 only with a density gradient). A grid of equal cells fails both.
5. Junction angle spread and the share of near-perpendicular T's (Barthelemy bending produces them; Weber's noise does not).
6. Backland fraction, plot-frontage rate, streets without frontage (the road-to-nowhere count must be 0), and unit acceptance ratio.
7. Topological radius (turns from the centre) staying small as the town grows.
8. Mosaic test: the number of distinct local frames (orientation clusters) should be above one but with each unit's frame within a bounded angle of a neighbour (slow drift).
Each must be reported with a note on which of the four mechanisms it would catch; a threshold that a grid also passes (r90, street m/ha) must not be a gate by itself.

**Open risks of the synthesis.** (a) No paper tells how to choose the *positions* of series seeds at the macro scale beyond Monte Carlo on a hand-chosen potential, so quality rests on that potential and on the armature. (b) Burgage geometry (width 6-10 m, tail 40-100 m, back lanes) is ours; Bereczki's plots are 14-20 m wide. (c) Courtat's model has no terrain; water and slope would be added as potential terms and legality tests, untested. (d) Cost and determinism are fine for a few hundred units but visibility queries need a spatial index.

**Suggested spike sequence.** One card: Courtat-style seeding plus Barthelemy connection producing only the street graph for a town of 3000-4000 people over the existing routes and market; judge it on metrics 1-6 and on the render beside Alnwick and Ludlow *before* adding plot series. A second card adds Bereczki series to the accepted units.

## Open uncertainties
- Bereczki's method is described from the paper only; the HTML was read through a summarising fetch, so numeric details should be checked against the PDF before they go into a design doc. There is no code or quantitative validation, and its plots are Central European, not English burgages.
- Items marked "snippet-level" or "abstract-level" (Boeing, Galin, Chen, Lechner, Vanegas inverse, Barthelemy & Flammini 2009, Watabou, Townscaper) were not read in full.
- No published target ranges for bearing entropy, circuity, r_N or M4 of York, Ludlow, Alnwick or Salisbury were found. They would have to be measured; Courtat's ten towns are French.
- Whether Courtat's fingering at low omega and Weber's quarter-fill stage reproduce the spike's failure under our potential is untested.
- Parish & Müller pages 1-2 (introduction, overview) and Smelik outside sections 5-6 and the start of 7 were not read; nothing in the question depends on them.
- Townscaper's grid relaxation details are not public in the sources found.

## Sources (read 2026-12-15)

Read in full or in the relevant sections (deep read, 2026-12-15):
- B. Weber, P. Müller, P. Wonka, M. Gross, "Interactive Geometric Simulation of 4D Cities", *Computer Graphics Forum* 28(2), 481-492, 2009. Local: `docs/research/thirdparty/interactive gemotetric simulations of 4d cities.pdf`. Pages 1-12 read.
- Y. Parish, P. Müller, "Procedural Modeling of Cities", *SIGGRAPH 2001*, 301-308. Local: `docs/research/thirdparty/procedural modeling of cities.pdf`. Sections 3-6 (printed pp. 303-308) read.
- A. Bulbul, "Procedural generation of semantically plausible small-scale towns", *Graphical Models* 126 (2023) 101170. https://doi.org/10.1016/j.gmod.2023.101170 . Local: `docs/research/thirdparty/Procedural-generation-of-semantically-plausible-small-sca_2023_Graphical-Mod.pdf`. Pages 1-12 read.
- T. Courtat, C. Gloaguen, S. Douady, "Mathematics and Morphogenesis of the City: A Geometrical Approach", *Phys. Rev. E* 83, 036106, 2011. https://arxiv.org/pdf/1010.1762 . Full text read.
- M. Barthelemy, A. Flammini, "Modeling Urban Street Patterns", *Phys. Rev. Lett.* 100, 138702, 2008. https://arxiv.org/pdf/0708.4360 . Full text read.
- R. M. Smelik, T. Tutenel, R. Bidarra, B. Benes, "A Survey on Procedural Modelling for Virtual Worlds", *CGF* 33(6), 31-50, 2014. Local: `docs/research/thirdparty/survey on procedural generation.pdf`. Sections 4-8 (printed pp. 35-41) read.
- Z. Bereczki, "The Miskolc Method: Modelling the Evolution of a Natural City with Recursive Algorithms Using Simulated Morphogenesis", *Heritage* 7(10), 5865–5906, 2024. https://doi.org/10.3390/heritage7100276 (https://www.mdpi.com/2571-9408/7/10/276). Full HTML, via summarising fetch.

Read via search results or article summary only (unchanged from the first pass):
- G. Boeing, "Urban Spatial Order: Street Network Orientation, Configuration, and Entropy", *Applied Network Science* 4, 67, 2019. https://link.springer.com/article/10.1007/s41109-019-0189-1 ; https://arxiv.org/pdf/1808.00600
- M. Barthelemy, A. Flammini, "Co-evolution of Density and Topology in a Simple Model of City Formation", *Networks and Spatial Economics* 9, 2009. https://ar5iv.labs.arxiv.org/html/0810.1376
- E. Galin, A. Peytavie, N. Maréchal, E. Guérin, "Procedural Generation of Roads", *CGF* 29(2), 2010. https://perso.liris.cnrs.fr/egalin/Articles/2010-roads.pdf
- E. Galin, A. Peytavie, E. Guérin, B. Beneš, "Authoring Hierarchical Road Networks", *Pacific Graphics / CGF* 30(7), 2011. https://www.cs.purdue.edu/homes/bbenes/papers/Galin11CGF.pdf
- G. Chen, G. Esch, P. Wonka, P. Müller, E. Zhang, "Interactive Procedural Street Modeling", *ACM TOG* 27(3), art. 103, 2008. https://doi.org/10.1145/1360612.1360702 ; https://web.engr.oregonstate.edu/~zhange/images/street_sig08.pdf
- T. Lechner, B. Watson, P. Ren, U. Wilensky, S. Tisue, M. Felsen, "Procedural Modeling of Land Use in Cities", Northwestern Univ. TR NWU-CS-04-38, 2004; and TR-2007-33. https://ccl.northwestern.edu/papers/2006/TR-2007-33.pdf ; arXiv repost https://arxiv.org/abs/2510.15877
- C. Vanegas et al., "Inverse Design of Urban Procedural Models", *ACM TOG* 31(6), 2012 (cited via Nishida's reference list; not fetched).
- G. Nishida, I. Garcia-Dorado, D. Aliaga, B. Beneš, A. Bousseau, "Interactive Sketching of Urban Procedural Models", *ACM TOG* 35(4), 2016. https://doi.org/10.1145/2897824.2925951
- Watabou, Medieval Fantasy City Generator devlogs. https://watabou.itch.io/medieval-fantasy-city-generator/devlog/1579/some-answers-and-comments ; https://watabou.itch.io/medieval-fantasy-city-generator/devlog/112574/073-bug-fixes-geojson-export ; https://watabou.itch.io/medieval-fantasy-city-generator/devlog/179534/080-new-buildings-improved-ui
- "How Townscaper works: a story four games in the making", Game Developer. https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making
- Search hits not opened: Temuçin, "Using Cellular Automata as a Basis for Procedural Generation of Organic Cities", https://eu-opensci.org/index.php/ejeng/article/view/62293 ; M. Stephenson et al., needs-based village simulation thesis, https://matthewstephenson.info/papers/students/Simulation-Based%20Believable%20Procedurally%20Generated%20Video-Game%20Villages.pdf

## Wanted: manual download

Resolved by the deep read (the files are now in `docs/research/thirdparty/` or were fetched): Weber 2009, Bulbul 2023, Courtat 2011, Barthelemy & Flammini 2008, Bereczki 2024 (remaining characters were captions only).

| Full citation | DOI / URL | Why it matters | Filename suggestion |
|---|---|---|---|
| Barthelemy & Flammini 2009 (Netw. Spat. Econ. 9) | https://ar5iv.labs.arxiv.org/html/0810.1376 | Density/topology co-evolution: the centre-density feedback that the 2008 paper names as its main gap. Still abstract-level. | `barthelemy2009-coevolution.pdf` |
| Lovra's catalogue of Miskolc tissue types, as cited by Bereczki | not located | Source of the Ac / Ac-dense thresholds. | n/a |
| O. Stålberg, GDC 2018 talk on WFC in Bad North, and any Townscaper grid write-up | not located | Irregular-grid relaxation details. | `stalberg-townscaper-notes.md` |
