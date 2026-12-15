---
skill: pipeline-brainstormer
version: 1
date: "2026-11-13"
objective: "Build an open-source (GPL-3) settlement generator and editor — hamlets to industrial port cities, water-first, with era layers through the early 20th century — shipped as a core library, a standalone web app and a claude.ai artifact build that Claude can generate and edit through commands, developed agent-first from design docs."
pipeline-type: "software"
caller-mode: "human"
stack-preference: "low-bloat"
complexity: "complex"
step-count: 20
checkpoints-confirmed: true
checkpoints-reordered: false
feasibility-overall: "MIXED"
open-questions-count: 3
ready-for-spec: true
---

# Pipeline Brainstorm: Burgwright — Settlement Generator & Editor

## Objective

Build, from scratch, a settlement generator and editor good enough to publish on GitHub for the worldbuilding community, and good enough for Alexey's XIX–XX-century DnD setting. It must cover the whole range from hamlets and villages to river and sea ports with factories, railways and stations. Water is first-class (coasts, rivers, confluences, harbours, bridges). Both a human (in the page) and Claude (through operations and commands) can generate and edit settlements.

The project reuses **algorithms** (not code — decided 2026-11-13, see DECISIONS.md) from Watabou's TownGeneratorOS (GPL-3), ProbableTrain's MapGenerator (LGPL-3.0-only — corrected 2026-11-14 from its package.json and COPYING.LESSER) and mapwright (MIT; MIT code may be included in GPL). Watabou's current MFCG is closed: ideas only, from his public posts.

It ships three products from one repository: a headless **core library**, a standalone **web app**, and a **claude.ai artifact build** that reuses the command protocol proven on the FMG workbench.

Development is agent-driven: each milestone below goes through spec-to-design-doc-v3 to its own design doc, then implementation, then amendments. This precursor is the **roadmap-level** input, and each milestone is expected to get its own design doc.

## Central design idea: settlements as layers of history

A real 19th-century city is a medieval core, a planned extension where the walls were demolished (ring boulevards), and a railway driven through whatever was in the way, with factories and docks pushed to the water and rail. No existing generator models this, because each one implements a single era. Here a settlement is a **stack of era layers**, and each layer:
- has its own layout strategy (organic ward growth, planned tensor-field grid, linear road-following village, industrial zoning);
- is **constrained by the layers below it** (a rail line may demolish lots, but not a cathedral; a boulevard follows the old wall line);
- is regenerable on its own with the layers below locked. This is exactly the lock-and-regenerate edit pattern that worked in FMG.

A hamlet is one layer. A rail town is a village plus a railway layer. A port city is the full stack. "Villages and stuff" therefore stops being a separate generator and becomes a configuration of the same pipeline.

## Proposed Pipeline

| # | Type | Name | Description | Feasibility |
|---|------|------|-------------|-------------|
| 1 | STEP | Source & license audit | Acquire TownGeneratorOS, MapGenerator, mapwright; per-module provenance table; NOTICE/attribution plan; pin commits | HIGH |
| 2 | STEP | Settlement data model | Versioned JSON schema: terrain/water, era layers, districts, street graph, blocks, lots, buildings, landmarks, rail, walls; stable ids; units in metres | HIGH |
| 3 | STEP | Seeded determinism | Single seeded PRNG with derived sub-streams per layer; ban `Math.random`; determinism tests | HIGH |
| 4 | STEP | Operation registry | Typed operations with validation, preview (draft→diff), atomic apply, undo, refusal reasons, `flagged` side-effect reports, redraw invalidation | HIGH |
| CP1 | CHECKPOINT | Headless core | Core library generates and edits a trivial settlement in Node with no DOM; same seed → byte-identical JSON | HIGH |
| 5 | STEP | Water & terrain layer | Coast, rivers (incl. confluence), lakes, harbour basin; optional heightfield; input from FMG CityParams v1 | MEDIUM |
| 6 | STEP | Organic layer | Port of TownGeneratorOS ward model (Haxe→TS): wards, walls, gates, market, temple, citadel; extended to respect water | MEDIUM |
| 7 | STEP | Village/hamlet layer | Road-following linear villages, cluster villages, farmsteads, fields; same model, oldest layer only | MEDIUM |
| 8 | STEP | Planned layer | Port of MapGenerator tensor-field streets, constrained outside older layers, ring boulevards on demolished walls | MEDIUM |
| 9 | STEP | Bridges | Street and rail crossings of water at plausible points; graph connectivity across banks | MEDIUM |
| 10 | STEP | Rail & station layer | Curvature/gradient-constrained alignment from map edge(s), station + forecourt, yards, demolition rules | LOW |
| W1 | WORKAROUND | Template rail | Parametric rail templates (through-line, terminus, junction) placed by rules, before any optimiser | MEDIUM |
| 11 | STEP | Industry & docks layer | Industrial zoning biased to water and rail; factories, warehouses, quays, piers, dry docks | MEDIUM |
| CP2 | CHECKPOINT | Generation coverage | Hamlet, village, town, river port, sea port, rail junction, all valid under the invariant suite, all deterministic | MEDIUM |
| 12 | STEP | Renderer | SVG renderer as its own package; styles: 19th-c. engraved plan + clean modern; labels, legend, scale bar | MEDIUM |
| 13 | STEP | Web app (viewer + editor) | Pan/zoom, selection, inspector, edit tools (move/rename/add/remove landmark, regenerate layer with locks), undo | MEDIUM |
| 14 | STEP | I/O | Save/load JSON, SVG/PNG export, CityParams v1 import (FMG "Open city" fragment) | HIGH |
| CP3 | CHECKPOINT | Standalone web app | Deployed on GitHub Pages; a user who never heard of Claude can generate, edit, save and export | MEDIUM |
| X1 | EXPERIMENT | As-is skill bundle (after CP3, before M5) | Bundle the current core + layers + renderer as they are (esbuild, one file) and drive them from a claude.ai cloud session as a skill: generate, edit, render, timings. Feeds M5's artifact/skill design with measured limits (bundle size, generate time, memory in the sandbox). Spike under `spikes/X1/`; nothing merges into packages | MEDIUM |
| X2 | EXPERIMENT | Go+wasm heavy kernels (branch `exp/go-wasm`, after CP3) | Rewrite the hottest kernels named by the perf track's PERF-REPORT (perf gate G3) in Go, compiled to WebAssembly, behind the unchanged TS API; wasm verified to run in claude.ai artifacts and on GitHub Pages (Alexey, 2026-12-04). Measure speedup, bundle cost, boundary traffic, and determinism (Go's pure-Go math vs JS Math across engines). Lives on its branch until Alexey decides to merge; merging changes the stack rule "TypeScript wherever code runs in a browser" (AGENTS.md), so it comes with that amendment | MEDIUM |
| 15 | STEP | Artifact build | Single-file ≤16 MB, CSP-safe; command bridge (FMG protocol: commands/, settlements/current, heartbeat) | HIGH |
| 16 | STEP | Claude skill + FMG link | `settlement-map` skill (twin of fmg-map); Node headless driver; `meta/cityPreview` in FMG artifacts points here | MEDIUM |
| CP4 | CHECKPOINT | Claude round trip | FMG "Open city" → city artifact generates that burg's city → Claude edits it live and headlessly | MEDIUM |
| 17 | STEP | Open-source release | Monorepo, CI, docs site, contribution guide, examples gallery, semver, npm publish of core + render | HIGH |

## Checkpoints

**CP1, Headless core** (after Step 4)
The core library has no DOM dependency and runs in Node. This is the single biggest architectural win over FMG: the claude.ai sandbox has Node 22 (verified: `node v22.23.4`, `npm 10.9.9`), so the headless driver becomes a plain Node CLI calling the library, with no Playwright and no browser. That retires a whole class of FMG problems (the driver needing a CSP server, a static Go binary, a browser).
Status: Confirmed (derived from Alexey's requirements; accepted at hand-off)

**CP2, Generation coverage** (after Step 11)
Proves "villages and stuff" and "water is a must" together. The invariant suite, written in Step 4's terms, must hold for every preset: no street or building in water; every lot reachable over the street graph; bridges wherever the street graph crosses water; rail curvature and gradient within limits; no landmark demolished by a later layer; protected landmarks never demolished.
Status: Confirmed (accepted at hand-off)

**CP3, Standalone web app** (after Step 14)
The community product. It must not depend on claude.ai, Claude or FMG.
Status: Confirmed (accepted at hand-off)

**X1 / X2, experiments** (after CP3; added 2026-12-04 at Alexey's request)
X1 tests the existing build as a cloud-session skill before M5 is designed. X2 is a branch, not a milestone step: it starts from the perf track's measured kernels, and its result is a merge proposal for Alexey, never an automatic merge.
Status: Planned (not yet scheduled in the index's dependency order beyond "after CP3")

**CP4, Claude round trip** (after Step 16)
Alexey's personal product, built on the FMG patterns that have already been debugged.
Status: Confirmed (accepted at hand-off)

## Feasibility Report

### Step 1 — Source & license audit
**Confidence:** HIGH
**Sources found:**
- TownGeneratorOS is Watabou's early MFCG source, which "lacks some of the latest features, namely waterbodies, options UI"; it needs OpenFL and msignal (Haxe) — https://github.com/watabou/TownGeneratorOS
- MapGenerator is distributed under LGPL-3.0-only (the brainstorm said GPL-3.0; corrected 2026-11-14) — https://github.com/kronpano/MapGenerator (fork mirroring upstream README; upstream: https://github.com/probabletrain/mapgenerator)
- mapwright is MIT; already-published versions stay MIT; no new releases — https://github.com/sligara7/mapwright
- Watabou: "Managing open-source projects is a lot of work, so normally unless I am done with a project I don't make its code public… Algorithms I use are not 'proprietary', neither they are secret" — https://watabou.github.io/faq.html
- maphub bundles Watabou's published generators under an MPL-2.0 claim that cannot cover Watabou's code — https://github.com/voluminor/maphub. **Excluded.**
**Known issues:** GPL-3 makes the whole project GPL-3 (decided). Every module that copies code records its origin file and commit; modules written from ideas record the idea source instead. The audit output is a `PROVENANCE.md` that design docs cite.
**Tier fit:**
  Conventional — manual spreadsheet.
  Low-bloat    — a small Go tool that checks every source file has a provenance header and that NOTICE lists every upstream.
  No-bloat     — same Go tool.

### Step 2 — Settlement data model
**Confidence:** HIGH (design work; no external unknowns)
**Sources found:**
- mapwright's neutral-data approach (wards → lots → streets, a terrain-shaped footprint) and its `era`/`wealth`/`purpose` knobs — https://github.com/sligara7/mapwright
- FMG lesson: FMG's own typed model plus an operation registry made Claude-editing possible; a model without one would have needed a 180-operation layer written from scratch.
**Known issues:** This is the load-bearing decision of the whole project, and changing it later is the most expensive kind of change. Requirements from later steps that must be in v1 of the schema: era layer membership on every entity; a `protected` flag (landmarks a later layer may not demolish); stable ids that survive regeneration of other layers; a street graph with classes (lane, street, avenue, boulevard, highway) plus `bridge` edges; rail as its own graph (track, station, yard, junction); water as polygons plus centrelines (rivers need both). **Units are metres** (confirmed by Alexey; settlements up to ~20 km across — a capital can be that large and the editor must handle it; corrected 2026-11-13, see OQ-4). Schema versioned from day one, with migrations.
**Tier fit:**
  Conventional — JSON Schema + a validator library.
  Low-bloat    — TypeScript types as the source of truth; JSON Schema generated by a Go tool or by hand; no runtime validator dependency (hand-written validators, as with FMG's command validation).
  No-bloat     — same as low-bloat.

### Step 3 — Seeded determinism
**Confidence:** HIGH
**Sources found:**
- mapwright: one seed with `.derive(label)` sub-streams; deterministic across processes — https://github.com/sligara7/mapwright
- MapGenerator randomises lot subdivision ("randomized split point between 0.4–0.6") — https://deepwiki.com/ProbableTrain/MapGenerator/2-core-generation-algorithm. Whether it uses `Math.random` is [VERIFY]; the port must route every random call through the seeded PRNG either way.
**Known issues:** Determinism must also hold across *partial regeneration*: regenerating layer 3 with layers 1–2 locked must not shift layer 1–2's random streams. Hence one derived stream per layer per entity scope, keyed by stable ids rather than draw order.
**Tier fit:** all tiers: a ~30-line PRNG in TS (e.g. a SplitMix/xoshiro family); no dependency.

### Step 4 — Operation registry
**Confidence:** HIGH
**Sources found:**
- FMG assistant layer pattern (typed operations, draft→diff→apply, refusal with reasons, redraw table), proven on the FMG workbench in this project; `flagged` side-effect reporting and dependent-repair semantics come from FMG amendments 3–5.
**Known issues:** Lessons to bake in from day one, not as amendments:
- (a) every operation declares its dependents, the FMG routes/ports lesson;
- (b) side effects reported by *change*, not by state, the markers lesson;
- (c) identity preservation on repair, Alexey's route rule;
- (d) property tests on multiple seeds that assert the class of entity exercised, the province-capital lesson.
**Tier fit:** all tiers: plain TS; tests on Node's built-in `node:test` (no test-framework dependency).

### Step 5 — Water & terrain layer
**Confidence:** MEDIUM
**Sources found:**
- MapGenerator: water first; coastline and river as noisy streamlines; water becomes degenerate tensor zones so roads stop at it; **one coastline and one river** — https://deepwiki.com/ProbableTrain/MapGenerator/2-core-generation-algorithm
- Watabou's roadmap names "islands, ponds, confluences of rivers" as future work — https://watabou.github.io/arcana/city.html. It is a known hard spot even for him.
**Known issues:** Single river and no confluence is the MapGenerator ceiling. Needed: N rivers, confluences, river islands, harbour basins, canals. The approach: generate water from a small coarse heightfield (or FMG input) via flow accumulation, as at world scale (mapwright/FMG style), then widen into polygons. Medium, because the world-scale techniques are proven but the city-scale geometry (banks, embankments, quays) is new.
**Tier fit:** low-bloat: one polygon-clipping dependency is justified (robust boolean operations are not worth hand-writing); everything else in TS.

### Step 6 — Organic layer
**Confidence:** MEDIUM
**Sources found:** TownGeneratorOS (Haxe, GPL-3, 2017, no water) — https://github.com/watabou/TownGeneratorOS
**Known issues:** Haxe→TS is a hand port, not a compile. Haxe can emit JS, but generated code is unreadable and unmaintainable, which is wrong for a community project. The original has no water. The port must take water polygons as constraints (wards clipped by the shore; the wall opened at the harbour, as mapwright does).
**Tier fit:** all tiers: TS.

### Step 7 — Village/hamlet layer
**Confidence:** MEDIUM
**Sources found:** mapwright presets `hamlet`, `village`, `mining_camp`, `pilgrimage_site` — https://github.com/sligara7/mapwright
**Known issues:** Village morphologies (linear/street village, cluster village, green village, scattered farmsteads) are well described in settlement geography but not implemented in any source here; new algorithms of modest difficulty.
**Tier fit:** all tiers: TS.

### Step 8 — Planned layer
**Confidence:** MEDIUM
**Sources found:**
- MapGenerator tensor-field streets after Chen et al. 2008, "Interactive Procedural Street Modeling"; grid and radial basis fields, editable — https://deepwiki.com/ProbableTrain/MapGenerator/2-core-generation-algorithm
**Known issues:** The port must constrain streamlines to land *outside* older protected layers and seed boulevards along the old wall line. MapGenerator's dependencies (JSTS, `isect`, `simplify-js`) need replacing or justifying under low-bloat.
**Tier fit:** low-bloat: keep at most the polygon library from Step 5; reimplement segment intersection and simplification (both short, well-known algorithms).

### Step 9 — Bridges
**Confidence:** MEDIUM
**Sources found:** MapGenerator stops roads at water by construction, so no reusable bridge logic exists — same deepwiki page. Schematic Maps (closed, itch.io) shows river + lake layouts with railway corridors and bridge placement as a product feature — https://originlessgamer.itch.io/procedural-city-generator
**Known issues:** New logic: after street generation, find bank-to-bank pairs where major streets terminate opposite each other, prefer narrow crossings, cap bridge count by era and size, then connect. Must run before the industry and rail layers, which add their own crossings.
**Tier fit:** all tiers: TS.

### Step 10 — Rail & station layer
**Confidence:** LOW
**Sources found:** Research found network-scale rail and station *optimisation* (metro planning via genetic algorithms; Flatland's sparse rail generator, with cities sparsely connected by rail and stations placed inside cities) but **no city-scale procedural railway insertion** of the kind needed: alignment through an existing town, curvature limits, cuttings, demolition. https://flatland.aicrowd.com/environment/level_generation.html ; https://arxiv.org/pdf/2411.03797
**Known issues:** Novel. The realistic algorithm is a constrained path search: A* over a cost field (terrain gradient, demolition cost by layer and protection, water-crossing cost) with a curvature constraint (state includes heading), from map-edge entry points to a station site chosen by rules (edge of the old core, near the main square in a large town, waterside for ports).
**Tier fit:** all tiers: TS.

### Step 11 — Industry & docks layer
**Confidence:** MEDIUM
**Sources found:** mapwright `purpose="extraction"` biases the ward mix — https://github.com/sligara7/mapwright; MapGenerator's lot subdivision is reusable for large industrial lots.
**Known issues:** Zoning rules are simple (score cells by distance to rail and water, inverse to old core). Quays, piers and dry docks are geometry along water polygons, new but modest work.
**Tier fit:** all tiers: TS.

### Step 12 — Renderer
**Confidence:** MEDIUM
**Sources found:** Watabou's appeal is largely visual polish (observed; consistent with his generators' reputation in every review found). MapGenerator ships several colour schemes and SVG export via `@svgdotjs/svg.js` — https://deepwiki.com/ProbableTrain/MapGenerator
**Known issues:** The most underestimated step. A correct map that looks like a debug plot fails the community goal. Separate package, pure functions (model → SVG string), no DOM, so it also renders in Node (headless previews for Claude) and is testable by golden files.
**Tier fit:** low-bloat: hand-built SVG strings; no svg.js, no d3.

### Step 13 — Web app
**Confidence:** MEDIUM
**Known issues:** An editor is the bulk of the UI work. v1 scope must be explicit: select, inspect, move/rename/add/remove landmark, regenerate one layer with locks, undo/redo. Freehand street drawing and water painting are later.
**Tier fit:** low-bloat: vanilla TS or one small view library [design-doc decision]; esbuild for bundling (a single Go binary, which fits the tier).

### Step 14 — I/O
**Confidence:** HIGH
**Sources found:** CityParams v1 already specified in FMG amendment 4 (`#city-v1-…` fragment, base32 name, base36 bitfield, round-trip property).
**Known issues:** Fragment length passed through claude.ai links is still [VERIFY] (FMG amendment 4, OQ-1).
**Tier fit:** all tiers: TS.

### Step 15 — Artifact build
**Confidence:** HIGH
**Sources found:** FMG workbench, verified live: single file under 16 MB, same-origin `/_blob/` readback works, DB commands with heartbeat and executor election, and no runtime code compilation in the published page.
**Known issues:** Reuse the protocol with settlement-specific doc names. Size is not a concern (a settlement engine is far smaller than FMG). Avoid Web Workers unless proven under the real CSP.
**Tier fit:** low-bloat: Go packager/inliner and CSP-simulation server (FMG's `fmg-serve` lineage) for CI; the sandbox path does not need them (CP1).

### Step 16 — Claude skill + FMG link
**Confidence:** MEDIUM
**Known issues:** Headless edits run in Node directly (CP1). Storage decision: one artifact per city, or one per campaign holding many cities (OQ-5). The FMG side only needs `meta/cityPreview` set; the city side decodes the fragment and generates deterministically, so an un-edited city never needs storing. Only edited cities persist.
**Tier fit:** all tiers: skill markdown + Node scripts.

### Step 17 — Open-source release
**Confidence:** HIGH
**Known issues:** Monorepo packages: `core`, `render`, `app`, `artifact`, `tools/` (Go). CI on GitHub Actions (Node tests, Go tool tests, determinism and golden checks), GitHub Pages for the app, npm for `core` + `render`. Docs aimed at contributors: data model, operation API, how to add a layer.
**Tier fit:** low-bloat: Go for repo tooling (provenance check, packager, size and CSP checks); TS everywhere it must run in a browser.

## Workarounds & Alternatives

### Workaround for Step 10 — Rail & station layer
**Why needed:** No prior art for city-scale rail insertion. The constrained-A* approach is plausible but untested.
**Option A — Template rail first:** A small library of parametric templates (through-line crossing the town, terminus with fan-out yard, junction of two lines, waterfront goods line), each placed by rules: entry headings from the edges toward which the region map has other burgs; station site by size and era. Fast to ship, predictable, and looks right because real rail plans follow a few archetypes.
**Option B — Constrained path search:** A* with heading in the state, a curvature limit, a gradient limit and demolition cost by layer/protection. Produces bespoke alignments, but tuning-heavy and harder to make look right.
**Recommended:** A in the first rail milestone, B as a later upgrade behind the same layer interface. Templates also become the test oracle for B.
**Stub note:** The rail layer interface takes `{entries: Heading[], stationHint?, constraints}` and returns rail graph + demolitions, so A and B are interchangeable.

## Proposed Checkpoint Reorderings

None proposed. All four checkpoints are derived from Alexey's stated requirements and were accepted at hand-off without changes.

## Open Questions

1. **OQ-2, cultural range.** European urban forms by default. Should non-European morphologies (medina-style cores, East Asian grids) be first-class schema concepts now, or later layer strategies? Non-blocking if the layer model stays open; flag it in the data model doc.
2. **OQ-3, default rendering style.** 19th-century engraved plan as the default and clean modern as the alternative? Non-blocking.
3. **OQ-5, claude.ai storage.** One artifact per city vs one per campaign holding many cities. Recommendation: per campaign, cities keyed by FMG burg (map id + burg id); only edited cities stored. Non-blocking.
4. **OQ-7, population across era layers** (raised 2026-11-20). A 1900 capital can reach ~1 000 000 people, while the medieval layer is capped at `ORGANIC_MAX_POPULATION` (80 000, measured in M2). Proposal: the planner takes a final population, a target year and flags (capital, port, industrial), and splits the population across era layers by a growth model (medieval core → planned extension → rail/industry/suburbs); each layer generates its share. Decide in the M3 design doc; check generation time at ~200k lots and ~20 km. Non-blocking for M2.
5. **Bridges after 1800** (Alexey, 2026-11-21): era layers after 1800 get a fresh bridge budget and the crossing monopoly lapses (M2 amendment 8, §6.4 demands). **Editor bridges:** a user may add a bridge with no demand; no warning is shown (for the editor milestone).
7. **OQ-6, rules engine** (raised 2026-12-15 from an outside senior engineer's review; M2 amendment 29). Should generation move from monolithic layer strategies to a typed entity store plus prioritised CGA-style rules with provenance (layer, rule id, parent), run behind the existing runLayer gate? Research: `docs/research/rule-based-engines.md`, `docs/research/engine-architecture-review.md`. Rules fit choice, siting and scoring, not geometry repair. Regeneration after a user edit (pin and re-derive) is unsolved in the literature. Decide after M2's CP-A-M2-1; the plan-units spike keeps id, phase and parent provenance so the option stays open. Non-blocking.
6. **OQ-8, anomalous capitals** (raised by Alexey 2026-12-09; deferred, no research yet). Two cases do not evolve like an ordinary town: (a) a capital *moved* to an existing town (Madrid 1561, Berlin's Friedrichstadt): an organic core, then a palace/residence at its edge, a planned extension and a population jump within one era layer; M3a's `baroque-residenz` presets cover part of this. (b) a *founded* capital (St. Petersburg 1703, Karlsruhe 1715, Mannheim): the fortress or palace comes first and the plan is laid out from it, with no organic core or only a token one. That is a generation order the era stack lacks (it always starts with an organic core). Related, also deferred (Alexey, recorded here 2026-12-09; first written down here): mixed-culture cities (e.g. Istanbul). Since M2 Amendment 4 the `culture` profile is a per-layer param, so a different culture per era layer already works; what does not exist is several cultures *within* one layer (quarters per community, each with its own worship and names), nor a culture change that rebuilds rather than extends the layers below. Decide before M3a's preset catalogue is extended; a research agent then.
8. **OQ-9, landscape fidelity** (raised by Alexey at M2 CP-X, 2026-12-16; deferred). In the blind lineups generated towns are told apart by water edges that are too even and by missing junction forms real towns have (roundabouts, irregular places). Out of scope for the M2 cogrowth spike, which keeps real water and armatures; to be placed in a milestone (M2 water or a later one) before CP-A-M2-4-style lineups use our own sites.

### Resolved by Alexey (2026-11-13)

- **OQ-1, era span:** medieval core up to about the 1930s (trams, electrification, early concrete industry). This fixes the layer types in the Step 2 schema.
- **OQ-4, units and scale:** metres; settlements up to ~20 km across. FMG population → footprint mapping is still to be defined in the I/O design doc.
- **OQ-6, name and repo:** project name **Burgwright**, repository owned by Alexey.

## Brainstormer Notes

- **Roadmap, not one design doc.** This is a multi-month project. Feed it to spec-to-design-doc-v3 **per milestone**: M1 = Steps 1–4 (CP1), M2 = Steps 5–7 + 9 (organic and village settlements with water and bridges), M3 = Steps 8, 10–11 (19th-century layers; CP2), M4 = Steps 12–14 (CP3), M5 = Steps 15–16 (CP4), with Step 17 continuous from M1. One design doc for the whole thing would be too large for an agent to hold, and every amendment would ripple through everything.
- **What carries over from FMG:** command protocol, heartbeat/executor/eligibility/pendingChoice semantics, own-write tracking, asset + pointer persistence, CSP rules, and the skill structure. All of it was debugged at cost; the city project should copy it, not rediscover it.
- **What improves on FMG:** the core is ours, so the operation registry, dependents and invariants are designed in, not retrofitted; and the headless path is plain Node.
- **Design tension:** community generality vs Alexey's era. The layer model resolves it: the era-specific layers are plugins over a neutral core, so medieval-only users never see railways.
- **Biggest risks, ranked:** (1) rendering quality; (2) data-model churn after M2; (3) rail layer; (4) scope creep in the editor.
- **Confirmed by Alexey:** GPL-3 for the whole repo; core library + web app + claude.ai artifact build; low-bloat tier; era span medieval–1930s; metres; name Burgwright.
- **Remaining assumptions:** European default morphology (OQ-2); npm + GitHub Pages as distribution.
