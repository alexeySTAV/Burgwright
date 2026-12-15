# Methods for convincing organic / medieval town plans

Question: which methods in the literature and in working generators produce organic medieval town plans, and how do they get the "grown over time" character? Input to the M2 strategy review. Extends `docs/research/generation-approach.md` §2 (not repeated: Parish & Müller, Vanegas 2012 parcels, Emilien 2012, Weber 2009, Lechner 2003, Groenewegen, Lipp, Aliaga, Beneš are summarised there).

Reading status: full text read only for Bereczki 2024 (MDPI, open access). Everything else is from abstracts, search snippets, the earlier research file, or the researcher's background knowledge, and is marked. Items blocked or not read are in "Wanted: manual download".

## Answer (≤ 15 lines)

1. No published method generates burgage series on a market-and-route skeleton. The closest are **plot-series growth** (Bereczki 2024, "Miskolc method") and **road-led parcel conquest** (Emilien 2012). Both put plots first and let streets be the residue.
2. The "grown over time" character comes from five things, each present in at least one method below:
   - **Chained local frames.** Each new plot series inherits end points and axis from the previous one, so orientation drifts slowly instead of being set globally.
   - **Jitter at plot back corners, not on the front.**
   - **Increments with infill.** The town is built in a few passes and densifies later, and the late passes fill gaps instead of re-planning.
   - **Streets as a consequence.** Streets are the corridors left between series, not an input.
   - **Local-optimality connection of new nodes to the nearest network** (Barthelemy–Flammini), which gives irregular cell sizes.
3. A ladder or grid is the signature of a global orientation, regular spacing and a fixed rule for lanes. An orientation-entropy check (Boeing 2019) can measure this and gate a spike.
4. Shortlist: (1) plot-series growth with inherited frames; (2) incremental local-optimality street growth with plot conquest of the faces; (3) orientation statistics and tensor-field-style noise as a test and soft guide only. Detail at the end.

## Methods

Cost scale: S = days, M = a milestone card or two, L = multi-milestone.

### A. Plot-series growth ("Miskolc method"), Bereczki 2024 [read in full]
- **Idea.** Each plot is a rectangle (width about 14–20 m) with its house on a side border. Plots come in series of 3, 5 or 9. Each series takes its start points from the end of the previous one, and back corners are shifted randomly (about ±2 m and ±5 m). So the street front undulates and the sides are not parallel. If a plot front crosses an offset line 6–8 m from the opposite side, the boundary is redrawn perpendicular to that line, so streets do not cross. Growth runs in five increments, each with random variants, from four series around a central point to closed perimeter blocks.
- **Character.** Organic, rural-to-urban. Density is controlled by random deletion (20% of side buildings, 90% of outbuildings).
- **Burgage plots.** Native: the plot is the primitive and the street emerges. The plots are not burgage-proportioned (about 14–20 m wide) and have no tail-length rule, but we can set both.
- **Market.** A street that widens past a threshold triggers two new points and a new series, which opens a square. The paper uses "square", not "market". A church is placed at the origin in increment 2.
- **Eras.** The increments are the era mechanism. Increment 3 adds interior tissue and a square, increment 4 closes blocks.
- **Cost / caveats.** M. It is a Grasshopper definition, so geometry only, with no quantitative validation (visual match to Lovra's tissue catalogue and Miskolc maps). The author says it is recursive and a change early on propagates through the model, which matters for determinism and keyed streams. Space Syntax integration was tried and dropped because it conflicted with step-by-step growth.

### B. Road-led parcel conquest, Emilien et al. 2012 [covered in earlier file; confirmed by search snippet only]
- **Idea.** Interest maps pick seeds. Roads connect the seeds over terrain (anisotropic shortest paths, see D). Parcels grow from the roads by anisotropic "conquest".
- **Character.** Organic, terrain-led, village scale.
- **Burgage plots.** Parcels have frontage on the road by construction. A burgage tail would need an elongation bias in the conquest metric.
- **Market.** Not modelled. Handled as a seed with its own parcel class.
- **Eras.** Weak. It is a single-pass build, but seeds could be added by era.
- **Cost.** M. Standard Voronoi-like growth on a metric field.

### C. Incremental street-network growth by local optimality
- **Barthelemy & Flammini 2008 (PRL) and 2009 (Netw. Spat. Econ.)** [abstract-level read]. New nodes appear (randomly, or near existing ones) and each connects to the network by a local cost-optimal link, borrowing ideas from leaf-vein formation. The model reproduces empirical street-network statistics with no long-term planning horizon.
- **Courtat, Gloaguen, Douady 2011 (PRE)** [abstract-level read]. The street is the primitive. Growth is "division and extension of space": divide an existing face with a new street, or extend outward. A few parameters give a wide range of layouts, and it was fitted to French towns.
- **Character.** Organic, with irregular cell sizes and T-junction-heavy nets, which is what a medieval plan looks like. Not a plot model, so plots would fill the faces afterwards.
- **Burgage plots.** Indirect. Faces are subdivided into plots from their frontage edges (see E).
- **Market.** A node with high degree or a face left open can be flagged a market. The model gives no rule for this.
- **Eras.** Natural: each era adds nodes or divisions to the existing net, which is how the models work anyway.
- **Cost.** S–M for the growth loop. Tuning to resemble York or Ludlow rather than a French city is open.

### D. Terrain-cost route networks, Galin et al. 2010 and 2011 [snippet-level read]
- **Idea.** A road is a weighted anisotropic shortest path whose cost combines slope and obstacles such as rivers and forests. A network is built as a hierarchy (highways, major, minor roads). Paths merge when they run close.
- **Character.** Organic at route scale; this is how real approach roads bend around hills, fords and bridges. It produces routes, not plans.
- **Plots and market.** None itself. Fits our "routes first, frontage along them" step. The market sits where routes converge or cross water.
- **Cost.** S, with a cost grid. Probably already roughly in place.

### E. Parcel subdivision, Vanegas 2012 [covered earlier; pdf URL known]
- OBB subdivision or straight-skeleton. The skeleton variant gives every parcel street frontage. Block-first, so it reads modern. Useful for the planned layers (rail-era extension, industry), not for the core. Cost M. No new information beyond the earlier file.

### F. Agent-based and land-use simulation
- **Lechner et al. (Northwestern, Cities CORE, NetLogo)**, "Procedural Modeling of Land Use in Cities" (TR NWU-CS-04-38, 2004; companion TR-2007-33 adds parks, buildings and property lines) [snippet-level read]. Agents (extenders, connectors, developers) grow roads and land-use zones over terrain. The authors say it fits modern land-use patterns.
- **Character.** Mixed, depends on agent rules. The sources I saw do not claim an organic medieval look.
- **Burgage and market.** None. A market would be a developer-agent attractor.
- **Eras.** Yes, as time steps.
- **Cost.** L, and hard to keep deterministic and tunable. Weber 2009 is the same family with exact geometry (blocked, see below). Treat both as reference for era layering, not as a base.

### G. Tensor-field street modelling, Chen et al. 2008 (TOG 27(3)) [abstract-level read]
- **Idea.** A user-editable tensor field gives a local major and minor direction. Streamlines traced through it make the street graph.
- **Character.** Tunable, from grid to radial. By default it is smooth, regular and large-scale, so it leans planned. With noise and a few singularities (radial about a market or gate) it can look organic.
- **Plots.** Indirect, as in E.
- **Market.** A radial singularity at the market.
- **Eras.** A new field per era is possible.
- **Cost.** M. Better used as a soft orientation prior than as the generator.

### H. Statistics and inverse modelling
- **Boeing 2019, "Urban spatial order: street network orientation, configuration, and entropy"** (Applied Network Science 4:67) [abstract-level read]. Entropy of street bearings (length-weighted or not) over 100 cities, plus a single-number orientation-order indicator φ, circuity, segment length and node degree. Grids score near a single orientation, organic nets are high-entropy and winding. Not a generator. Use it as an **acceptance metric** for the spike: compute bearing entropy and mean circuity and compare with target ranges. For our target set (York, Ludlow, Alnwick, Salisbury), the ranges would have to be measured from OSM extracts. I have not seen published ranges for them.
- **Inverse procedural modelling (Vanegas et al. 2012 "Inverse design of urban procedural models"; Nishida et al. 2016 sketching, which is about buildings)** [snippet-level read]. Fit parameters of a generator to a target. Valuable to tune a generator against measured statistics, but heavy. The method we need is only the idea of "fit parameters to measured targets", which can be done by hand with a sweep.

### I. Working generators
- **Watabou MFCG / TownGeneratorOS** [devlog snippets]. Voronoi patches become districts, which are cut into lots or buildings. The author says the Voronoi is "not really necessary" and the rest is generic geometry and random numbers. Later devlogs add small plazas around gates and a new building and lot algorithm (0.8.0), and a 2025–26 update claims more organic street flow (that overview is third-party, not verified). It hides the plot problem by filling everything with buildings, and it has no growth history. Good for the look of a block-and-alley fill, not a growth model. Cost S.
- **Townscaper / Bad North (Oskar Stålberg)** [Game Developer article, summarised]. Townscaper starts from a hex grid, splits it into quads, splits again and nudges points to an irregular, aperiodic quad grid. Tile segments are then placed per corner (marching-cubes style) with wave-function-collapse-like constraint solving. The organic look comes from the deformed grid, not from simulated growth. Stålberg built this on a grid-deforming tool from an earlier game. Relevant as a **plan-view irregular grid** idea (relax a subdivided grid to make blocks of varied shape) and weakly relevant otherwise: it is about a 3D tile set, with no streets or plots as such. Cost M.
- **Other small generators found** (not read): Arttorius miniature medieval city generator (itch.io), Temuçin cellular-automata organic city (eu-opensci, EJENG), a Graphical Models 2023 "semantically plausible small-scale towns" paper (growth by individual decisions, blocked), a master's thesis on needs-based village simulation (Stephenson). Cellular automata and needs-based simulation: noted, not pursued (CA gives fractal fill, not frontage).

## Comparison

| Method | Look | Burgage | Market | Eras | Cost |
|---|---|---|---|---|---|
| A plot series | organic | native | square by widening | increments | M |
| B road-led conquest | organic | by construction | seed | weak | M |
| C local-optimality growth | organic | indirect | flag | natural | S–M |
| D cost-path routes | organic routes | none | at convergence | by era routes | S |
| E OBB / skeleton | planned | indirect | none | planned layers | M |
| F agents | mixed | none | attractor | yes | L |
| G tensor fields | tunable, leans planned | indirect | radial point | per field | M |
| H statistics | metric only | none | none | none | S |
| I Watabou / Stålberg | plausible, no history | none | plaza | none | S–M |

## Shortlist for the target (organic York / Ludlow / Alnwick / Salisbury)

1. **Plot-series growth with inherited frames (A, with B's frontage-by-construction).** It is the only method where plots are the primitive and streets emerge, which matches the burgage cycle and the frontage-first spike. Specific cures for the ladder drift: chain each series' start points and axis from the previous series instead of a global axis; jitter back corners; make series 3–9 plots long so frontages break into irregular runs; open squares by widening, not by a rule; delete rather than add for density; run increments by era with infill passes. Risk: its recursion makes early choices propagate, so each series needs a stable id for its PRNG stream.
2. **Incremental local-optimality street growth (C) feeding plot conquest.** Use it for back lanes and side streets in place of the greedy score that is producing the ladder: new nodes attach to the nearest network point by local cost, and faces are divided by one new street (Courtat's division) only when large. This gives variable cell sizes and the T-junction-heavy pattern. Risk: parameters may need fitting against real plans; the literature fits French towns, not English boroughs.
3. **Statistics as a guard, with tensor-style orientation noise (H, G).** Not a generator. Compute bearing entropy, circuity and mean segment length for each spike output and for OSM extracts of the four target towns; reject runs with a single dominant orientation. Optionally use a low-frequency orientation field for the series axes. Cheap and testable, which fits the repo's property-test rules.

Not recommended as the base: F (agents; heavy, non-deterministic risk), E for the core (looks modern; keep for planned layers), I (no growth history, but its block fill could cover the interiors of faces).

## Open uncertainties
- Bereczki's method is described from the paper only. There is no code or quantitative validation, and its plots are Central European, not English burgages.
- Items marked "snippet-level" or "abstract-level" were not read in full. Claims about them are from abstracts and search summaries.
- No published target ranges for bearing entropy or circuity of York, Ludlow, Alnwick or Salisbury were found. They would have to be measured.
- Weber 2009, the Graphical Models 2023 town paper and Lechner's report could not be fetched, so the "agents/simulation" conclusions rest on the earlier file and abstracts.
- Townscaper's grid relaxation details are not public in the sources found.

## Sources (read 2026-12-15)

Read in full:
- Z. Bereczki, "The Miskolc Method: Modelling the Evolution of a Natural City with Recursive Algorithms Using Simulated Morphogenesis", *Heritage* 7(10), 5865–5906, 2024. https://doi.org/10.3390/heritage7100276 (https://www.mdpi.com/2571-9408/7/10/276). First 100,000 of about 131,700 characters read.

Read via search results or article summary only:
- G. Boeing, "Urban Spatial Order: Street Network Orientation, Configuration, and Entropy", *Applied Network Science* 4, 67, 2019. https://link.springer.com/article/10.1007/s41109-019-0189-1 ; https://arxiv.org/pdf/1808.00600
- M. Barthelemy, A. Flammini, "Modeling Urban Street Patterns", *Phys. Rev. Lett.* 100, 138702, 2008. https://arxiv.org/abs/0708.4360
- M. Barthelemy, A. Flammini, "Co-evolution of Density and Topology in a Simple Model of City Formation", *Networks and Spatial Economics* 9, 2009. https://ar5iv.labs.arxiv.org/html/0810.1376
- T. Courtat, C. Gloaguen, S. Douady, "Mathematics and Morphogenesis of Cities: A Geometrical Approach", *Phys. Rev. E* 83, 036106, 2011. https://arxiv.org/abs/1010.1762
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

| Full citation | DOI / URL | Why it matters | Filename suggestion |
|---|---|---|---|
| B. Weber, P. Müller, P. Wonka, M. Gross, "Interactive Geometric Simulation of 4D Cities", *CGF* 28(2), 481–492, 2009 | https://diglib.eg.org/handle/10.2312/CGF.v28i2pp481-492 (HTTP 403) | Only time-stepped growth with exact street and parcel geometry. Era-layer model reference. | `weber2009-4d-cities.pdf` |
| "Procedural generation of semantically plausible small-scale towns", *Graphical Models* (2023); authors not confirmed | https://www.sciencedirect.com/science/article/pii/S1524070323000012 (HTTP 403) | Town growth by individual decisions, close to our "grown over time" question. | `graphicalmodels2023-small-towns.pdf` |
| Courtat, Gloaguen, Douady 2011 (full text; only the abstract was read) | https://arxiv.org/pdf/1010.1762 (not fetched, available, no block) | Division/extension rules in detail. Probably retrievable by the orchestrator. | `courtat2011-morphogenesis.pdf` |
| Barthelemy & Flammini 2008 (full text, same status) | https://arxiv.org/pdf/0708.4360 | Exact local-optimality rule for method C. | `barthelemy2008-street-patterns.pdf` |
| Bereczki 2024, remaining 31,700 characters (not blocked, not read) | https://www.mdpi.com/2571-9408/7/10/276 | Variant tables and limits. | `bereczki2024-miskolc-method.pdf` |
| O. Stålberg, GDC 2018 talk on WFC in Bad North, and any Townscaper grid write-up | not located | Irregular-grid relaxation details. | `stalberg-townscaper-notes.md` |
