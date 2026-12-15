# Rule-based generation engines: entities plus declarative rules

Date: 2026-12-15 (revised after reading the papers the same day; Merrell section revised again after the full paper became available). Input to the M2 strategy review.

## Evidence status (read this first)
Revision 3. The first draft was written from memory. This revision reads the papers in `docs/research/thirdparty/`. Page references are the printed journal pages for Müller 2006 (614-623), Smith and Mateas 2011 (187-196), Smelik 2014 (31-44), and printed article pages for Merrell 2023 (1:1 to 1:14); PDF page numbers for Karth and Smith 2017 (cited as "WFC pdf p.N") and Dormans 2010 (cited as "PDF p.N").
- Read in full or in the relevant sections: Müller et al. (all 10 pages); Smith and Mateas (pp. 187-196, the method, tutorial, metrics, Diorama case study; the remaining case studies and conclusion, about 4 pages, not read); Karth and Smith (all 10 pages); Dormans (all 8 pages); Smelik et al. (pp. 31-32, 36-44, references only for the rest); Merrell 2023 full paper (articles pp. 1:1-1:6 and 1:9-1:14: intro, method, grammar, drawing, results, discussion; pp. 1:7-1:8, the rule-finding details of Sections 5.4-5.7, not read; the 3-page appendix not read).
- Not re-read, still from memory: Parish and Müller 2001 (the file `procedural modeling of cities.pdf` is in thirdparty but was not in this task), Rete/production systems, SLEUTH/UrbanSim, ECS, Dwarf Fortress and Caves of Qud history generators. Those rows stay marked "memory".

## Question
What are the established ways to build a generation engine as entities plus declarative rules, and which fit a deterministic town generator with era layers and an editor?

## Answer (short)
1. No paper read supports whole-town generation as one rule system. The papers that produce complete, large artifacts all fix the phase order by hand and put rules inside phases (CGA by priorities, Dormans by mission-then-space, Diorama by ASP for a coarse stage then imperative passes, p.196).
2. Best fit for Burgwright is unchanged in direction but now concrete: a typed entity store plus a table of rules in the CGA style (predecessor + guard, weight, priority phase, successors) run by a small scheduler as an ordinary `LayerStrategy`, with provenance on every emitted entity. Rules call the existing geometry kernels; they do not replace them.
3. Constraint solving (ASP, WFC) is for finite discrete structures only (Smith and Mateas p.193 say so directly). Fit: the discrete decisions (building type per plot, trades present), not geometry.
4. None of the papers solves regeneration after a user edit. CGA, ASP, WFC, Dormans and Merrell say nothing; Smelik et al. call it unsolved (p.43-44). Pin-on-edit semantics below are our design, not borrowed. This is the largest risk of the whole idea.
5. Rules fit poorly wherever the current code has repair and retry loops. Every paper handles that with something that is not a rule (see "Where rules fit poorly").

## What changed versus the memory draft
- CGA: the draft said "derivation is a tree, re-derive the subtree on edit". The paper keeps inactive shapes in a derivation tree so that queries can see them (p.616, 618), not for edits. Rules are applied in priority order, modified breadth-first (p.616), a real scheduler the draft lacked. The draft's claim that context queries are occlusion and snap lines is confirmed and sharpened (below). Edit semantics: absent from the paper.
- CGA performance: the draft said "fine at 10k to 50k shapes". Paper: a model of about 50 thousand polygons takes about one second to compute and half a second to write (p.621); the Pompeii city used 190 hand-written rules, the suburb about 150 (p.621-622). Authors note the grammar "sometimes generates configurations of shapes that are not plausible" (p.622) and that complex geometry (booleans) was deliberately avoided (p.622).
- ASP: the draft said grounding blows up with geometry. Paper: ASP is for "a countable finite space of structures"; real-valued fitness is "impractical" and planar graphs must have an upper-bounded node count (p.192-193). Numbers: a 6x6 maze with a path-length window in 250 ms; 10 000 mazes in 1 s; a 21x21 maze took two hours to reach a 114-step solution (p.195). The paper says these numbers are not a benchmark. The draft's "pin and re-solve" for edits is not in the paper; the nearest thing is Diorama feeding the already-committed terrain as facts into the next ASP fragment (p.196), which is exactly a pin.
- WFC: the draft said "contradictions need restarts". Confirmed: no local backtracking, global restart on conflict (WFC pdf p.5-6). New: the paper's ASP surrogate shows the strength is constraint propagation, not the entropy heuristic (zero conflicts either way, p.7-8). Grounding size for a 48x48 output: 486k to 699k variables, 1.9M to 3.0M constraints, about 400 choices (Table 1, pdf p.9). A global constraint (every pattern used; by analogy reachability) produced hundreds of conflicts and made restart-only search time out (pdf p.9-10). Relevance: global invariants such as "every plot reaches a street" break greedy local derivation.
- Dormans: the draft called graph grammars "natural for topology" and cited missions/spaces. Paper: graph grammar produces the mission only; space is a separate shape grammar whose rules are tied to the mission's terminal symbols and which keeps a back-reference from each element to its mission symbol (PDF p.5-6, 7). The space generator is not a pure grammar: weighted random rule choice, location choice by fitness, per-rule commands run before or after, and an added "reconnect nearby open ends" step borrowed from L-system road repair (PDF p.6-7). That is a repair step bolted on, in a grammar paper. It supports provenance (back-reference) and "rules plus an imperative post step" as the working pattern.
- Merrell (full paper now read): the draft said "learns a grammar from an example, an authoring/synthesis tool". Confirmed and made precise: the rules are not written, they are derived, and the output is only locally similar to the example (below). New facts that bear on Burgwright: synthesis is a retry loop (propose a graph change, propose positions by sampling, accept or reject), the rules are invertible, topology and geometry are separated, and the reported times are seconds to minutes per output, not milliseconds. The earlier second-hand claim of "16 ms to 1.9 s" came from the repository README timings, a different (native) build; the paper's own Table 1 gives 9.5 s to 94 s (p.1:10). Use the paper's figures.
- Smelik et al.: draft treated the 2014 survey as a source for semantic vocabularies. The read sections add: procedural methods lack control because a small rule or parameter change can cause a chain reaction through the model (p.41); keeping track of manual interventions across regenerations is posed as an open dilemma (p.43); reversibility and undo are a separate problem (p.44); Lipp et al. repair a road network locally after a designer edit and merge a hand-edited layer into a procedural one with merge priorities by graph cut (p.37, 43); integration of heterogeneous procedural methods has "no generic proposal", only ad hoc pairwise fixes (p.44).
- Ranking: unchanged in order, but the reasons changed (below). Merrell's full reading does not change it.

## Per-paper reading

### Müller et al. 2006, CGA shape (pp. 614-623)
- Rule: `id: predecessor : cond ~> successor : prob`. A shape has a symbol, geometry (scope = position P plus three axes and a size) and numeric attributes. The rule replaces the predecessor with successor shapes if the guard holds (p.616). Operators: scope T, R, S, push/pop; Subdiv (absolute and relative sizes `r`), Repeat, Comp (component split into faces, edges, vertices), I(objId) (p.616).
- Selection and order: sequential (not parallel like an L-system). Pick an active shape, pick a rule for its symbol, replace; the old shape is marked inactive, not deleted. Priorities give a modified breadth-first order so detail is added from coarse to fine in a controlled way (p.616). Example grammars are written in PRIORITY 1/2/3 blocks (p.619-620).
- Context: two query mechanisms. Occlusion `Shape.occ("all"|label)` returns none, part or full overlap, with variants: against active shapes only, against a label, excluding the shape's own predecessors ("noparent"), with a distance; `Shape.visible("street")` tests sightlines (p.617-618). Snap lines make splits align to dominant planes or lines (p.618). Stored in an octree (p.618). Design principle: early stages may overlap, later rules resolve the conflicts through queries (p.620).
- Randomness: stochastic rules (probability on the rule) and `rand(a,b)` values (p.616, 619). Determinism is not discussed in the paper. Seeding per shape is our requirement, not theirs.
- Regeneration after edit: not covered. What exists: an interactive rule editor, a partial-derivation preview so a rule set can be restricted to part of a model, derivation-tree visualisation for debugging (p.620-621).
- Performance and limits: about 1 s for 50k polygons (p.621). "Generates configurations that are not plausible", mainly from GIS footprints (p.622). Needs tight integration with a full modeling environment for global structure and LoD (p.622). The strict-tree limitation of plain split grammars is why CGA adds volumes and occlusion (p.622-623).

### Smith and Mateas 2011, ASP for PCG (pp. 187-196)
- Formalism: facts, rules (`head :- body`), choice rules (`{a,b}`, `1 {cell(C,X,Y):color(C)} 1 :- ...`), integrity constraints (`:- a, b.`) which prune candidate worlds (p.189-190). The design space is the set of answer sets; the programmer states properties, an off-the-shelf solver (Clingo) searches (p.190-191).
- Selection and order: none specified by the programmer; the solver does propagation, learning and backtracking. A white-box search (p.190). Optimisation exists (`maximize`) but the authors rarely want it and prefer satisficing (p.194).
- Context: arbitrary relational queries in rule bodies (adjacency via coordinates, reachability via recursion, e.g. `player_at(T,X,Y)`, p.194).
- Randomness: not intrinsic. Different answer sets are enumerated; randomised solver heuristics select among them (the WFC paper sets Clingo's sign heuristic to random, pdf p.9). Determinism therefore depends on solver version and seed, which is an extra dependency to pin.
- Edit/regeneration: not covered. Diorama assembles a new ASP program per phase by concatenating fragments plus facts describing what is already committed (p.196). Pinning by facts is natural.
- Limits: finite structures only, no real arithmetic worth the name, properties not expressible as logic cannot be modelled (p.192-193). Smoothing and aesthetics are left to imperative code in Diorama (p.196). Performance numbers above; the authors say runtime depends on a "phase transition" in the constraint density (p.195).

### Karth and Smith 2017, WFC (pdf pp. 1-10)
- Formalism: not a rule list. Patterns (N x N windows from an example) are values; each output cell is a variable with a domain of patterns; an index records which pattern pairs may overlap at each offset (pdf p.5-6). Each cell keeps a Boolean array (the "wave"). Loop: Observe (pick the cell with lowest nonzero entropy, choose a pattern weighted by source frequency) then Propagate (AC3-like flood fill removing unsupported patterns) (pdf p.6-7).
- Randomness: weighted sample of a pattern plus noise to break entropy ties (pdf p.7). Deterministic given the seed and a fixed iteration order.
- Edit/regeneration: not covered. Fixed cells could be set before propagation (it is constraint solving), but the paper does not claim it. A post-WFC connectivity step is used in Caves of Qud (pdf p.4 footnote 24).
- Limits: no backtracking; restart on contradiction; weak against global constraints (pdf p.9-10); statistical uniformity of sampling is "surprisingly subtle" (pdf p.7). Output from example only, grid-bound.

### Dormans 2010 (PDF pp. 1-8)
- Rule: graph grammar rule = left graph to right graph with numbered nodes; matched nodes and edges are replaced, unmatched right nodes are created, the connecting edges are placed (Fig. 2-3, PDF p.4). Two edge types: loose coupling and tight coupling (subordinate must sit behind its superordinate in space) (PDF p.5). Shape grammar rules for space: a symbol (connection) with an orientation marker is replaced by walls, corridor, fork (Fig. 6-8, PDF p.5-6).
- Selection and order: mission grammar from a Start rule, random choice among applicable rules (PDF p.3, 4). Space generation: take the next mission symbol, pick a rule for it by weight, pick a location by fitness, store the back-reference to the mission symbol (PDF p.6). Dynamic parameters ("registers") change rule weights for progressive difficulty. Commands attached to rules run before or after.
- Context: graph pattern matching for missions; open-connection geometry plus a proximity step that reconnects nearby open ends in space (PDF p.7).
- Randomness: weighted random rule and location. Determinism not discussed.
- Edit/regeneration: not covered. Section 7 proposes regenerating or growing the space during play in response to player performance, with unresolved non-terminals (PDF p.7), a lazy-expansion idea.
- Limits: the author says good grammars need expert designers; grammars "tend to have a random feel and lack overall structure" unless principles are encoded (PDF p.1, 3, 8). Missions are generated first, space accommodates them; reverse is not attempted.

### Merrell 2023, example-based graph grammars (articles pp. 1:1-1:14; ACM TOG 42(4))
- Formalism. A shape is a planar graph with labelled faces and labelled, straight edges; an edge label is (left face, right face, tangent angle) (p.1:3). Generation first produces an "angle graph" (topology plus edge angles, no coordinates) and only afterwards a "graph drawing" with vertex positions, then optional decorations (p.1:2-1:3, Fig. 2). Rules are double-pushout (DPO) graph rewriting rules: a left graph L, a right graph R and an interface I with two morphisms; L is matched into the current graph, cut out, and R glued in its place (p.1:5, Fig. 7). L and R always have the same boundary string so planarity is preserved. Rules are invertible: applied destructively (L to the simpler R) or constructively (p.1:6). Starter rules have an empty left side and can create from nothing or delete to nothing (p.1:9). A "rule" is therefore a local graph surgery on a planar drawing, not a predecessor-symbol rewrite.
- How rules are obtained. Not hand-written. The example is cut into primitives; primitives are glued (branch gluing, loop gluing) into a hierarchy of graphs; rules are found by matching boundary strings between hierarchy graphs; the loop continues until every complete shape is reducible (Algorithm 1, p.1:4-1:6). Typical grammar sizes: 8 to 367 rules (Table 1, p.1:10). Guarantee: the grammar can build every locally similar shape (p.1:2, 1:6); the guarantee can fail if the hierarchy grows too big and is cut off (p.1:10).
- Application, ordering and context. Algorithm 3 (p.1:9): start from the empty graph; for N iterations (2k to 20k, p.1:10): propose a change by picking a rule and matching L in the current graph (matching is linear time on planar graphs, p.1:9); then propose a drawing: sample vertex positions from the linear solution space of the angle and edge-length equations (positions of existing vertices kept where possible, I=5 attempts per rule, J=10 samples per attempt); accept only if edge angles, length ranges and planarity hold; if every attempt fails, try a new rule at a new location. Context is purely local graph adjacency: the rule sees only the matched subgraph and its boundary string. No spatial query language, no occlusion.
- Randomness and determinism. Rule choice, match location and the sampled positions are random (rejection sampling). An optional Metropolis-Hastings acceptance with an arbitrary cost function can steer density or a property but "can be slow" and needs a well-chosen cost (p.1:9, 1:13-1:14). Determinism is not discussed. Output is a random walk through the rule set, so a rule firing changes everything sampled after it: unlike CGA it has no per-shape stream.
- Edit support. None. The paper says the method "generates locally similar shapes at random", enforces local but not large-scale constraints, and that large-scale control "is challenging" (p.1:13). The only hooks are alternative inputs (different face labels) and the MCMC cost. Nothing for fixing part of a result and regenerating the rest.
- Performance (Table 1, p.1:10, author's machine). Total time for the 12 large outputs: Castle 9.5 s (88 rules, 4k iterations, 181 output primitives), Cave 18.1 s, Station 13.3 s, Factory 43.7 s (20k iterations), Islands 15.1 s, Village 11.8 s, Docks 93.7 s (20k iterations, 3 598 output primitives), Skyline 44.6 s, Houses 57.0 s, Sci-Fi 78.8 s. Grammar construction 0.04 to 2.4 s. The remaining time is rejection sampling and matching. That is seconds to a minute and a half for a few hundred to a few thousand primitives, i.e. interactive-unfriendly at Burgwright's sizes.
- Limits stated by the author (p.1:13-1:14): the input must contain exactly repeated elements and cannot be noisy; planar drawing by rejection sampling can be very hard in some cases and the problem is NP-hard in general; fails when edge lengths are tightly constrained (tile-like inputs); 3D needs extra restrictions on the hierarchy; patent pending (p.1:14, an extra licensing reason to stay away from the method). It does not offer a language a human can maintain; the rules are machine-found.
- Verdict for Burgwright: an example-driven generator of locally similar shapes, with no edit story, minutes-scale output and a patent notice. Useful as an idea only (angle-graph first, geometry later; invertible rules), not as an engine.

### Smelik et al. 2014 survey (pp. 31-44)
- Sees grammars as the most developed and compact building representation, and L-systems and shape grammars as the two main families (p.38, 41). Rules for city layout in the survey are overwhelmingly generation stages (road network, then lots, then buildings), not a single rule system (p.36-38).
- User control: the main open issue. Sketch-based control, visual editors for rules, inverse procedural modelling (p.43). Local repair after an edit (Lipp, p.37) is the one concrete precedent for "edit then re-derive the neighbourhood".
- Method integration: heterogeneous methods do not cooperate; consistency during later modelling operations is "crucial" and unsolved (p.44). Declarative modelling (Smelik's SketchaWorld) negotiates feature extents between methods (p.44).

## Cross-cutting comparison (updated)

| Approach | Basis | Determinism | Re-run after edit | Era layers | Scale evidence | Fit |
|---|---|---|---|---|---|---|
| Split/shape grammar (CGA) | read | needs per-shape streams (not in paper) | not covered | rule sets by attribute (design) | 50k polygons about 1 s | high for plots, blocks, buildings |
| Graph grammar, hand-written (Dormans) | read | weighted random, one shared walk | not covered | n/a | small graphs | low-medium; restricted local rewrites only |
| Graph grammar, example-derived (Merrell) | read | random walk with retries | none | n/a | 10 to 94 s for 180 to 3 600 primitives | low; not a runtime engine |
| L-system roads (Parish and Müller) | memory; Smelik p.36 confirms goals and constraint rules | fragile | poor | weak | not re-read | low-medium |
| ASP / CSP | read | solver-dependent | pin as facts (Diorama), not claimed | stratified (design) | seconds on tiny, hours on 21x21 | discrete subproblems only |
| WFC | read | seeded, restarts | not covered | n/a | 2M constraints, under 2 s | low; example-bound grid |
| Production system / Rete | memory | fixed salience | best on paper | good | memory | medium, discrete decisions |
| Agent/CA | memory; Smelik p.36-37 notes agent methods are slow (Lechner "very long running time") | ok | poor | natural | | scoring field only |
| ECS + systems | memory | easy | dirty flags | tags | | architecture discipline |

## Architectures ranked for Burgwright (re-checked; unchanged by the full Merrell reading)

1. Rank 1: typed entity store, ordered phases, CGA-style rules with provenance. The only paper-backed rule system that is the same shape (rules over typed shapes, priorities, probabilities, spatial queries, a derivation record) and that was proven at city scale with 150 to 190 rules. Weakness confirmed: edits are not addressed anywhere.
2. Rank 2: rank 1 plus discrete decisions as scoring rules solved by a hand-written deterministic greedy or local search. ASP itself is not recommended: external solver, version-pinned determinism, no reals; but the paper confirms the modelling style (choice plus constraints) and Diorama's nesting (small ASP stage inside an imperative generator) is the pattern to copy in a hand-written solver. WFC adds only a lesson: use propagation (prune the domains of neighbouring decisions) before heuristics.
3. Rank 3: general production system with retraction. No paper read covers it. Unchanged, from memory.
Not recommended: graph grammar engines (Dormans is a mission generator, Merrell is example-driven and slow, with a patent notice), L-systems as the engine, WFC.

## The top architecture made concrete

### Rule record
Plain TypeScript objects in `packages/layers/src/shared/rules/` (new), no DSL.

```ts
interface Rule<E extends Entity = Entity> {
  id: string;                       // stable, e.g. "plots.burgage-series"; part of stream keys and provenance
  phase: number;                    // CGA priority; lower runs first; ints, gaps left for insertion
  era?: { from?: number; to?: number }; // same meaning as Layer.era
  culture?: string[];               // optional filter
  on: EntityKind;                   // predecessor symbol
  reads: EntityKind[]; writes: EntityKind[]; // lint: no rule reads what a later phase writes
  guard?: (e: E, q: Query) => boolean;       // cond; q = spatial/tag queries over frozen view + draft
  weight?: (e: E, q: Query) => number;       // prob in CGA, fitness in Dormans; default 1
  group?: string;                   // rules with same (on, group) compete: one fires, chosen by weight
  apply: (e: E, q: Query, rng: Rng, out: Emitter) => Outcome; // calls a geometry kernel
}
type Outcome = { ok: true } | { ok: false; reason: string }; // refusal, never throw
```
Every entity emitted through `out` gets tags `madeBy=<rule id>`, `parent=<id of e>`, and an id derived from the parent id and the rule id and a counter (so ids are stable). Until an M1 amendment adds first-class `madeBy` and `parent` fields to `EntityBase`, they live in `tags` (the model has tags as its free-form attribute).

### Scheduler
Registered as one `LayerStrategy` (`rules.engine`, parameter `ruleset`), so presets can select it like any strategy.
1. Rules sorted by (phase, id). For each phase, build the work list of (rule, entity) pairs where the entity kind matches, sorted by entity id; evaluate `guard`; for rules sharing a `group`, draw one by `weight` using stream `streamFor(seed, layerKey, rule.id, e.id)`.
2. Fire each item with `rng = streamFor(seed, layerKey, rule.id, e.id)`, never a shared stream, so firing order does not shift draws (repo determinism rule). This is exactly what Merrell's single random walk lacks.
3. Entities emitted inside a phase are queued and processed within the same phase (breadth-first, CGA p.616), up to a depth cap; then the next phase.
4. A rule that returns `ok:false` leaves the predecessor in place and logs `(rule, entity, reason)` into the trace; it may be retried once with `streamFor(..., rule.id, e.id, attempt)` for a second attempt, but only attempts with explicit numbered keys.
5. Output of the whole run is one `LayerOutput`, so everything after is the existing `runLayer` gate.
Debuggability: the trace (rule, entity, outcome) is the derivation record CGA keeps. Also the table of which rule made which entity is the thing the current monoliths lack.

### Pin-on-edit semantics (our design; no paper provides this)
- An edit operation (through the op registry) marks each directly edited entity `pin=edited` (the model already has a `protected` field; whether it fits this use must be checked in M1 docs, otherwise use a tag).
- Operation `rules.rederive{scope}` computes: dirty = edited entities and entities whose guard input changed; stale = unpinned descendants (by `parent`) of dirty entities; delete stale, re-run only the rules whose `on` matches the dirty entities and their parents. Because streams are keyed by (rule id, entity id), untouched siblings regenerate identically, which is what keeps the diff small and the preview honest.
- Granularity is the parent, not the child: a split of a block into plots is one decision. Re-deriving one plot alone is meaningless because its neighbours share boundaries. Rule: the unit of re-derivation is the set of children of one parent. Pinned children become fixed cuts: the kernel receives them as obstacles or fixed splits. If it cannot fit them, the rule returns `ok:false` with a reason and the operation refuses.
- A pinned entity whose parent was moved or deleted is reported as an orphan in the change set; the operation refuses unless the user chooses to drop it.
- This is the Smelik et al. open problem (manual intervention tracked across regenerations, p.43). Lipp et al.'s locally repaired and merged road network (p.37, 43) is the only precedent read, and it is graph surgery, not a rule re-run. Expect this part to need a spike before any commitment.

### Sitting on the existing code
- `runLayer` is untouched. The engine is a strategy; the gate (id provenance, layer/origin, `validateEntity`, ref closure, demolish rules, quantise) still checks everything the rules emit.
- The operation registry: `rules.rederive` and pin are ordinary `OperationDef`s whose `plan(draft, params, ctx)` runs the same scheduler against the `Draft` through a small `Emitter` adapter (create, update, delete). Streams for ops stay keyed `[seed, "op", type, revision]` plus rule and entity id. Whether `Draft` can be driven by the engine without a copy of the model is not checked (engine review §1 only).
- The land-value attractor registry is already one rule table; the rule record generalises `AttractorSpec` (`on`, `guard`, `weight`, era).
- Migration (strangler): wrap one existing stage as one rule with the same kernel, byte-identical goldens, then split. Do not build the generic engine before two stages are ported (unchanged advice).

### Three example rules in that format
The `geo.*` helpers are wrappers over existing kernels (plots, lots, lane code in `landfirst/`); names are placeholders.

```ts
// 1. Burgage series: a frontage run on a block becomes a series of narrow deep plots.
export const burgageSeries: Rule<Block> = {
  id: "plots.burgage-series", phase: 20, era: { from: 1100, to: 1600 },
  on: "block", reads: ["street", "block"], writes: ["plot"], group: "block-subdivision",
  guard: (b, q) => q.frontageLength(b, "street") >= 20 && b.tags.has("frontage=street"),
  weight: (b, q) => 1 + q.landValue(b.centroid),          // higher value, higher chance of burgage form
  apply: (b, q, rng, out) => {
    const fixed = q.childrenPinned(b);                     // pinned plots are fixed cuts
    const res = geo.stripPlots(b, { width: [5, 9], depth: { max: 40, stopAt: "backLine" }, fixed }, rng);
    if (!res.ok) return { ok: false, reason: res.reason };
    for (const p of res.plots) out.create("plot", p.poly, { frontage: p.frontageKind });
    return { ok: true };
  },
};

// 2. Back lane: deep blocks whose rear plots have no access get a lane joining two streets.
export const backLane: Rule<Block> = {
  id: "streets.back-lane", phase: 30, era: { from: 1100 },
  on: "block", reads: ["plot", "street"], writes: ["street"],
  guard: (b, q) => q.depth(b) > 2 * q.medianPlotDepth(b) && q.plotsWithoutAccess(b).length > 0,
  apply: (b, q, rng, out) => {
    const res = geo.laneAlongBackLine(b, q.childrenOf(b, "plot"), { width: 2.5, endsOn: "street" });
    if (!res.ok) return { ok: false, reason: res.reason };  // e.g. would cut a pinned plot: refuse
    out.create("street", res.centreline, { cls: "lane", width: 2.5 });
    out.remove(res.plotsCut);                                // removal is reported in the change set
    return { ok: true };
  },
};

// 3. Market widening: at a high-value junction a street widens into a market place.
export const marketWidening: Rule<Junction> = {
  id: "civic.market-widening", phase: 25, era: { from: 1100 },
  on: "junction", reads: ["street", "plot"], writes: ["place", "plot"],
  guard: (j, q) => q.streetDegree(j) >= 3 && q.landValueRank(j) <= q.topK("junction", 1) && !q.hasNear(j, "place", 400),
  weight: (j, q) => q.landValue(j.pos),
  apply: (j, q, rng, out) => {
    const res = geo.widenToPlace(j, { areaMin: 400, avoidPinned: true }, rng);
    if (!res.ok) return { ok: false, reason: res.reason };
    out.create("place", res.poly, { use: "market" });
    for (const p of q.plotsTouching(res.poly)) out.tag(p, "use=trade");
    out.remove(q.plotsInside(res.poly));
    return { ok: true };
  },
};
```
Note rule 3 runs at phase 25, after burgage plots (20), because it removes plots; its `reads` includes plot, so the lint must prove nothing later than 25 writes plots (back lane at 30 also removes plots: a real order conflict the lint would flag. Resolving it is a design decision: either the lane goes before the market, or the market rule must tolerate the lane's output).

## Where rules fit poorly
- Geometry with repair and retry loops. `planned/strategy.ts` `attempt()` with `MAX_ATTEMPTS` and `repair.ts`, and the plot and lot fitting in `landfirst/`, are search-and-repair algorithms over shared state. Every paper read deals with this by leaving such things out of the rule system or by wrapping it in retries: CGA avoids boolean geometry and accepts implausible output (p.622); Dormans adds a reconnect step to the grammar (PDF p.7); Merrell wraps every rule in propose-sample-reject loops (I=5, J=10) and says planar drawing can be NP-hard in some cases (p.1:9, 1:14); WFC restarts globally and fails on global constraints (pdf p.9-10); Diorama keeps smoothing imperative (p.196). The honest reading is that rules decide what to do and where (choice, siting, scoring, subdivision parameters); the repair loop stays inside one rule's `apply` as a kernel call.
- Global invariants (every plot reaches a street, no unserved lots, connectivity) are the same global constraints that break greedy local derivation (WFC pdf p.9-10) and that Merrell says his method cannot enforce (p.1:13). Keep them as invariants plus a post-pass repair step, as today (`invariants/`).
- Order dependence between rules that edit each other's outputs (the lane versus market conflict above). Phases and reads/writes lint reduce it; they do not remove it.
- Shared-boundary decisions (plot splits) cannot be re-derived one child at a time (see pin semantics).
- Visual quality: a rule table reorganises code; the current defects (blocks, buildings, plots) are geometry problems. No paper claims otherwise.
- Cost: a generic rule loop with queries over 10^4 to 10^5 entities needs spatial indexes (engine review §4); CGA's 50k polygons per second was measured with C++ and an octree.

## Main risks (updated)
1. Rewrite risk (unchanged): strangler migration, golden-gated, two stages before any generic engine.
2. Edit semantics: no published solution; needs a spike (pin plus re-derive of one block) before the architecture is chosen over the alternatives.
3. Hidden order dependence: phases plus reads/writes lint; the example rules already show one conflict.
4. A DSL nobody needs: stay on TS objects until a second consumer exists.
5. Determinism leaks: stream per (rule, entity), sorted work lists, no shared draws. The papers do not address determinism at all; it is all our rule.
6. Failure semantics: a rule must be able to refuse with a reason and leave the model valid; define this before the first port.
7. Solver dependency if rank 2 is ever taken to ASP: version-pinned, Alexey's decision, not recommended.
8. Merrell's method is marked "Patent Pending" (p.1:14): do not implement it, relevant to the GPL-3 plan.

## Open uncertainties
- Merrell: pp. 1:7-1:8 (rule finding, irreducible descendants) and the appendix not read; they do not affect the points above.
- Smith and Mateas pp. 197 onwards (Variations Forever and other case studies, conclusion) not read.
- Smelik: only pp. 31-32 and 36-44 read; the sections on road networks (5) and interiors beyond p.39-40 were skimmed or skipped.
- Whether `Draft` can host the scheduler, and whether `protected` can carry pin semantics, were not checked against code.
- Performance figures are from the papers' hardware (2006 to 2023), not Burgwright.
- Memory-only items: Parish and Müller, production systems, SLEUTH, ECS, Dwarf Fortress, Caves of Qud.

## Sources (read 2026-12-15)
- Müller, Wonka, Haegler, Ulmer, Van Gool. "Procedural modeling of buildings." ACM TOG 25(3), 2006. `docs/research/thirdparty/procedural modeling of buildings.pdf`, pp. 614-623.
- Smith, Mateas. "Answer Set Programming for Procedural Content Generation: A Design Space Approach." IEEE TCIAIG 3(3), 2011. `docs/research/thirdparty/answer set programming for procedural content generation.pdf`, pp. 187-196.
- Karth, Smith. "WaveFunctionCollapse is Constraint Solving in the Wild." FDG 2017. `docs/research/thirdparty/wave function.pdf`, pdf pp. 1-10.
- Dormans. "Adventures in Level Design: Generating Missions and Spaces for Action Adventure Games." PCG Workshop 2010. `docs/research/thirdparty/adventures in level design.pdf`, pdf pp. 1-8.
- Smelik, Tutenel, Bidarra, Benes. "A Survey on Procedural Modelling for Virtual Worlds." CGF 33(6), 2014. `docs/research/thirdparty/survey on procedural generation.pdf`, pp. 31-32, 36-44.
- Merrell, P. "Example-Based Procedural Modeling Using Graph Grammars." ACM TOG 42(4), Art. 1, 2023. `docs/research/thirdparty/merrell2023-graph-grammars.pdf`, article pp. 1:1-1:6, 1:9-1:14.
- Merrell, P. "Technical Companion ..." arXiv:2309.00275 (pp. 1-6 read, superseded by the full paper); project page https://paulmerrell.org/grammar/ and repository README (superseded).
- Earlier draft sources (Grinblat and Bucklew 2017; GDC 2018; Gumin; Kreminski) are unchanged and unread beyond abstracts; Parish and Müller 2001, Forgy, SLEUTH, UrbanSim from memory.
- In-repo: `docs/research/engine-architecture-review.md`.

## Still wanted
- Nothing blocking. Parish and Müller 2001 is already in thirdparty (`procedural modeling of cities.pdf`); it was not part of this reading.
