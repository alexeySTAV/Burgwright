# Rule-based generation engines: entities plus declarative rules

Date: 2026-12-15. Input to the M2 strategy review.

Evidence note: only the Merrell 2023 and Grinblat/Bucklew 2017 pages were reached by search in this session (abstract level). Everything else is from the researcher's background knowledge of the literature and is NOT re-verified against the papers. Treat performance numbers as order-of-magnitude judgement, not measurement.

## Question
What are the established ways to build a generation engine as entities plus declarative rules, and which fit a deterministic town generator with era layers and an editor?

## Answer (short)
1. No single paradigm fits whole-town generation. The proven pattern in city tools is a hybrid: procedural stages produce the geometry skeleton (roads, blocks), then a rule layer handles the per-entity decisions (lot subdivision, use, building type, era-dependent choices).
2. The best fit for Burgwright is a typed entity store plus a small set of declarative "rules" that run as ordered, per-layer passes, each reading entities and emitting entities tagged with provenance (rule id, layer, parent id). Think "split grammar on blocks and parcels plus constraint/score rules", not "a general rule engine".
3. Full forward-chaining (Rete) and ASP/CSP are poor fits for the geometric core (continuous space, 10k to 50k entities, byte-determinism). They fit well only for discrete decisions (which building type, which trades are present).
4. A rule-engine rewrite of the existing generator is the main risk. Migrate one stage at a time (plots and back lanes first) behind the current outputs, with golden comparisons.

## Approaches

### 1. Shape and split grammars (CGA, CityEngine)
- Idea: a shape (lot, facade, volume) carries a scope and attributes. Rules `A --> split(x){...}` rewrite it into child shapes. Context-sensitive operators (occlusion, snapping) are added. Müller, Wonka, Haegler, Ulmer, Van Gool, "Procedural modeling of buildings", SIGGRAPH 2006. CityEngine commercialised it.
- Use: building and facade generation, lot subdivision, whole-city pipelines in CityEngine (roads from L-system, lots from block subdivision, buildings from CGA).
- Determinism and debuggability: derivation is a tree, so deterministic given a seed keyed per shape. Debug by printing the derivation (rule path per shape). Stochastic rules need per-shape sub-streams (matches the repo's id-keyed streams).
- Era layering and edits: era layers become rule sets selected by attribute (`era >= rail`). An edit changes a shape's attributes; only its subtree re-derives. Edits that move a parent invalidate children, so provenance links are needed. Hand-edited children need an "override" flag or they get overwritten.
- Performance: fine at 10k to 50k shapes (derivation is linear in output). Geometry ops (polygon splitting) dominate, not rule matching.
- TS effort: low to medium. A mini-DSL or plain TS rule objects `{match, apply}` over polygons; the splitting operators already largely exist in procedural code. Highest payoff per effort for burgage plots and blocks.

### 2. Graph grammars and graph rewriting
- Idea: rules replace a subgraph pattern with another; used for topology (road networks, dungeon missions). Dormans, "Adventures in level design: generating missions and spaces for action adventure games" (2010) and Dormans and Bakkes 2011 on mission/space grammars. Merrell 2023 (ACM TOG 42(4), doi 10.1145/3592119) learns a graph grammar automatically from an example polygonal shape; it is not tile-based and not grid-bound.
- Use: roguelike/adventure level structure; Merrell for shape synthesis from examples.
- Determinism: deterministic if match order is fixed (sort matches by stable id). Subgraph matching is the cost and the debugging difficulty (ambiguous matches).
- Era layering and edits: natural for topology (add a rail line, add a back lane connecting two streets). Re-running after an edit means re-matching around the changed nodes (incremental matching is hard to do right).
- Performance: subgraph isomorphism is expensive in general; with small local patterns and indexed adjacency, 10k to 50k nodes is fine. Merrell's approach is more of an authoring/synthesis tool than a runtime engine.
- TS effort: high for a general engine; low if you restrict to a few hand-coded "local rewrite" operations (split edge, insert node, connect nodes) as ordinary operations.

### 3. L-systems for road networks
- Idea: Parish and Müller, "Procedural modeling of cities", SIGGRAPH 2001: an extended L-system grows roads under global goals (population density, water, slope) and local constraints (snapping, intersection repair).
- Limits: the global-goal/local-constraint split works, but roads depend on draw order and queue priority, so edits are not local (changing one segment shifts everything grown after it). Hard to hit a specific historical morphology (organic medieval cores with plots shaping streets). Good for plausible grids and arterials, weak for an era stack where earlier layers constrain later ones.
- Determinism: deterministic with a priority queue keyed on stable ids; fragile otherwise. Debugging means replaying growth.
- Fit: only as one generator for the planned-extension layer. Not a general engine.
- TS effort: medium; already a known hand-coded algorithm.

### 4. Constraint solving, ASP, WFC
- Idea: declare what must hold; a solver finds a world. Smith and Mateas, "Answer set programming for procedural content generation: a design space approach", IEEE TCIAIG 2011. WFC (Gumin 2016, github.com/mxgmn/WaveFunctionCollapse) is constraint propagation with minimum-entropy cell choice; Karth and Smith analysed it as constraint solving (FDG 2017).
- Use: level design spaces (Refraction, Mario levels), tile maps, texture/layout synthesis.
- Determinism: solvers are deterministic given fixed variable/value ordering and a seeded tie-break; WFC contradictions need restarts. Debuggability is poor: unsatisfiable means "no output", and explanation is hard (ASP tooling helps, an in-browser TS solver does not).
- Era layering and edits: edits become pinned variables (good: "keep this plot, re-solve the rest"), but a re-solve can change everything unless locality is enforced. Layering is natural as stratified constraints.
- Performance: ASP grounding blows up with geometry; continuous space must be discretised. Fine for small discrete subproblems (assigning building types to ~1k lots under adjacency constraints), not for 50k entities of geometry.
- TS effort: ASP (clingo-wasm) adds a heavy runtime dependency (needs Alexey's decision); a hand-written local-search or propagation solver for discrete assignments is medium effort.

### 5. Production systems (forward chaining, Rete) and Machinations-style resources
- Idea: working memory of facts, rules `IF pattern THEN assert/retract`, matched incrementally (Rete, Forgy 1982). Machinations (Dormans) models resource flows between nodes for game economy balance.
- Use: expert systems, game AI (Jess, CLIPS), quest/history generators; Machinations for design-time balancing, not geometry.
- Determinism: conflict resolution order must be fixed (salience then stable id). Debuggability is a known weak point: firing order and emergent loops are hard to trace; a rule trace log is mandatory.
- Era layering and edits: the strongest model of "re-run after an edit": retract the changed fact and the engine retracts dependents (truth maintenance). That is exactly the invalidation behaviour an editor needs, but truth maintenance over geometry is costly to get right.
- Performance: Rete is fine at 10k to 50k facts for discrete facts; geometric predicates (intersects, adjacent) need spatial indexes outside the engine.
- TS effort: a minimal engine is medium; a correct incremental one with retraction is high. Machinations-style flows could model "trades need workers, workers need housing, housing needs land value" as a balancing pass; effort low, but it yields aggregates, not placement.

### 6. Agent-based and CA urban simulation
- Idea: SLEUTH (Clarke et al.; cellular automaton with slope, land use, exclusion, urban extent, transportation, hillshade) grows urban cells from rules; UrbanSim (Waddell) is a microsimulation of households, firms and developers choosing locations by utility; agent land-use models (Batty, "Cities and Complexity") grow plots by agent decisions.
- Use: planning forecasts at region scale; in games, e.g. growth sims.
- Determinism: deterministic with seeded streams and fixed update order (sort agents by id). Debugging is hard because outcome is emergent; tuning dominates effort.
- Era layering and edits: simulation over time is a natural era model (each layer is N steps of growth with different rules). Edits are awkward: change one plot and the trajectory diverges; you must pin edited entities and re-run, or treat the sim as a one-time generator and never re-run.
- Performance: fine at this scale per step, but cost multiplies with steps.
- TS effort: medium. The existing land-value work (A24 in repo notes) is already a CA-like field. Best used as a scoring field feeding other rules, not as the engine.

### 7. ECS plus systems
- Idea: entities are ids, components are plain data, systems are functions over component queries (Bevy, bitECS, Unity DOTS). It is an architecture, not a generation paradigm: rules are written as systems.
- Use: games; as a PCG engine mostly in simulation-heavy projects.
- Determinism: deterministic if systems run in a fixed order and entity iteration is sorted by id. Debuggability is good (data is flat, serialisable, diffable), which matches "byte-identical JSON".
- Era layering and edits: a layer is a set of systems plus component tags; an operation modifies components, then dependent systems re-run on changed entities (dirty flags). Fits the operation registry well.
- Performance: excellent at 10k to 50k.
- TS effort: low if you only adopt the discipline (flat entity tables, systems as pure functions) rather than a library. This is largely what a typed model plus layer passes already is.

### 8. Hybrid and semantic or history generators
- Dwarf Fortress worldgen: layered simulation (terrain, civilisations, history events) in fixed phases, results frozen into a world; closed source, no authoritative paper.
- Ultima Ratio Regum (Mark R. Johnson, blog and talks): rule-heavy, procedural culture/religion/city generation by staged generators; informal documentation only.
- Caves of Qud: Grinblat and Bucklew, "Subverting Historical Cause and Effect: Generation of Mythic Biographies in Caves of Qud", FDG/PCG Workshop 2017. Uses a state machine plus replacement grammar; picks an event first, then builds the cause from entity states. Also the GDC 2018 talk on procedurally generating history. Lesson: a small entity state model plus a handful of event templates gives coherence cheaply, and "choose the effect, then rationalise" avoids brittle forward simulation.
- Semantic/ontology-driven generation (e.g. Tutenel et al., "Rule-based layout solving and its application to procedural interior generation", 2009; Smelik et al. 2011 survey "A survey on procedural modelling for virtual worlds", CGF 2014): declarative tags and relations (adjacent_to, near_water) drive placement. Useful as a vocabulary (tags on entities that rules query), heavy as a full ontology.
- Common thread: all production-quality examples fix the phase order by hand and use rules inside phases.

## Cross-cutting comparison

| Approach | Determinism | Re-run after edit | Era layers | 10k to 50k | TS effort | Fit |
|---|---|---|---|---|---|---|
| Split grammar | easy | subtree | rule sets by era | fine | low-med | high (plots, blocks, buildings) |
| Graph rewriting | ok (sorted matches) | local re-match, hard | good for topology | ok if local | high general / low restricted | medium |
| L-system roads | fragile | poor | weak | fine | medium | low-medium |
| CSP/ASP/WFC | ok with fixed order | pin + re-solve, unstable | stratified | discrete only | medium-high, dependency | low (discrete subproblems) |
| Production system | ok with ordering | best (retraction) | good | ok | medium-high | medium for discrete decisions |
| Agent/CA | ok | poor (diverges) | natural | ok | medium | medium as scoring field |
| ECS + systems | easy | dirty flags | tags | excellent | low | high as architecture |
| Hybrid phases | easy | per phase | fixed phases | n/a | n/a | the pattern to copy |

## Architectures ranked for Burgwright

### A. (Rank 1) Typed entity store, ordered layer passes, grammar-style rules with provenance
Concretely: entities are rows with id, kind, geometry, tags, `layer`, `madeBy` (rule id), `parent`. A rule is `{id, layer, query, guard, action, stream key}`. Rules run in fixed order per layer; stochastic choices use sub-streams keyed by (rule id, entity id). Edits are operations that set `pinned` on changed entities; re-running a layer re-derives only unpinned descendants of dirty entities.
Example rule statements:
- Burgage plots: `on Block(frontage_len >= 20m, era>=medieval) split along frontage into Plot(width in 5..9m, depth to back line or 40m)`; plots get tag `frontage=street|quay`.
- Back lanes: `on Block where depth > 2*plot_depth and no_through_access(plots) emit Lane(from plot-back midline, width 2.5m) connecting two Streets`.
- Market: `on Junction or widening where land_value is top-k and street_degree >= 3 emit Market(area>=400m2), remove Plots intersecting, tag adjacent Plots use=trade`.
- Era layer: `layer rail (era 1830+): on Plot within 60m of Station and use=house with p(land_value) replace by Warehouse; on Street crossing Railway emit Bridge or LevelCrossing`.
Effort: low-medium, incremental. Debug: rule trace per entity.

### B. (Rank 2) A plus a small discrete-decision engine (scored or constraint assignment)
Same as A, but plot use and building type assigned by declarative scoring rules (`score(use=forge | plot) = +2 near water, -3 near church, requires trade_present`), resolved by a deterministic greedy or local-search pass with stable tie-breaks. Gives the "wealth picks types, noxious trades placed" behaviour as data. Adds a rule evaluator and trace output; still no external dependency. Effort medium.

### C. (Rank 3) General production system or Rete with truth maintenance
Facts and rules over everything, retraction on edit. Most elegant for "edit and re-derive", but highest effort, hardest to debug, and weakest on geometry. Only worthwhile if the editor must support live re-derivation of many dependent decisions; not recommended for M2.

Not recommended as the core: ASP/WFC (dependency, discretisation), L-systems, pure agent simulation.

## Main risks
1. Rewrite risk: the dominant one. Mitigation: strangler approach. Wrap the existing stage as a rule with the same inputs/outputs, replace one stage at a time (plots, then back lanes), and require byte-identical or golden-gated output before and after each step. Do not build the generic engine before two stages are ported.
2. A DSL nobody needs: plain TS rule objects first; only add a data format if a second consumer (artifact commands, editor UI) needs it.
3. Rule explosion and hidden order dependence: fixed phase order, explicit `reads/writes` kinds per rule, and a lint that detects a rule reading what a later rule writes.
4. Edit semantics: overridden entities versus re-derived ones; needs provenance and pin rules designed up front, otherwise re-run clobbers edits.
5. Determinism leaks: unordered match iteration; always sort matches by stable id and key streams by (rule, entity).
6. Performance of geometric matching: use spatial indexes; avoid generic pattern matching on polygons.
7. Visual quality is not delivered by abstraction: the current problems (blocks, buildings, plots) are geometry/design problems; a rules engine reorganises code but does not by itself fix them. Fix the plot/land-value approach first or in the same step.

## Open uncertainties
- Performance and effort figures are estimates, not measured.
- Whether CityEngine's current CGA matches the 2006 paper in detail (not rechecked).
- Dwarf Fortress and URR internals are only documented informally.

## Sources
- Merrell, P. "Example-Based Procedural Modeling Using Graph Grammars." ACM Trans. Graph. 42(4), Art. 1, Aug 2023. doi 10.1145/3592119. https://paulmerrell.org/grammar/ and https://paulmerrell.org/wp-content/uploads/2024/02/ProcModelUsingGraphGram.pdf (read via search summary only, 2026-12-15)
- Grinblat, J., Bucklew, C. B. "Subverting Historical Cause & Effect: Generation of Mythic Biographies in Caves of Qud." PCG Workshop / FDG 2017. https://pcgworkshop.com/archive/grinblat2017subverting.pdf (search summary only, 2026-12-15)
- Grinblat, J. "Procedurally Generating History in Caves of Qud", GDC 2018. https://gdcvault.com/play/1025379/Procedurally-Generating-History-in-Caves
- Kreminski, M. "History generation in Epitaph". https://mkremins.github.io/blog/history-generation-epitaph
- Unity: "Systems-driven design in Caves of Qud". https://unity.com/resources/systems-driven-design-in-caves-of-qud
- Gumin, M. WaveFunctionCollapse. https://github.com/mxgmn/WaveFunctionCollapse (cited from memory)
- Cited from memory, not opened: Müller et al. 2006; Parish and Müller 2001; Smith and Mateas 2011; Karth and Smith 2017; Dormans 2010; Forgy 1982; Clarke et al. SLEUTH; Waddell UrbanSim; Batty, Cities and Complexity; Smelik et al. 2014; Tutenel et al. 2009.

## Wanted: manual download
Not attempted (publisher paywalls are known; no workaround tried). Suggested filenames are for docs/research/thirdparty/.

| Citation | DOI / URL | Why it matters | Filename |
|---|---|---|---|
| Müller, Wonka, Haegler, Ulmer, Van Gool. "Procedural modeling of buildings." ACM TOG 25(3), SIGGRAPH 2006 | doi 10.1145/1141911.1141931 | CGA split grammar definition; basis for rank-1 architecture | mueller2006-procedural-buildings.pdf |
| Parish, Müller. "Procedural modeling of cities." SIGGRAPH 2001 | doi 10.1145/383259.383292 | L-system road growth and its limits | parish2001-procedural-cities.pdf |
| Smith, Mateas. "Answer Set Programming for Procedural Content Generation: A Design Space Approach." IEEE TCIAIG 3(3), 2011 | doi 10.1109/TCIAIG.2011.2158545 | ASP for PCG | smith2011-asp-pcg.pdf |
| Dormans. "Adventures in Level Design: Generating Missions and Spaces for Action Adventure Games." PCG Workshop 2010 | doi 10.1145/1814256.1814257 | Graph grammar missions plus Machinations lineage | dormans2010-adventures-level-design.pdf |
| Smelik, Tutenel, Bidarra, Benes. "A Survey on Procedural Modelling for Virtual Worlds." CGF 33(6), 2014 | doi 10.1111/cgf.12276 | Survey of rule-based and semantic approaches | smelik2014-survey-procedural-virtual-worlds.pdf |
| Karth, Smith. "WaveFunctionCollapse is Constraint Solving in the Wild." FDG 2017 | doi 10.1145/3102071.3110566 | WFC as constraint propagation | karth2017-wfc-constraint-solving.pdf |
