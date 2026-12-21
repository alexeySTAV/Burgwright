# Burgwright M2 — Water, Organic Towns, Villages, Crossings — Design Document

**Produced by:** spec-to-design-doc-v3 (human + precursor path; interview 2026-11-14)
**Date:** 2026-11-14
**Status:** Approved by Alexey 2026-11-14 ("go ahead with M2 — once it's done, spawn an agent")
**Intended consumer:** AI agent (the M2 milestone agent)
**Precursor:** `docs/roadmap.md` Steps 5, 6, 7, 9
**Depends on:** `M1-headless-core.md` with amendments 1–3, all binding
**Amendments:** 1–61, folded. The amendment files are in this folder; the list is in `archive/M2-header.md`.

Read `AGENTS.md` first. M1's contracts (§7, §8 of the M1 doc) are not repeated here. This doc only
adds to them, through the M1 registries.

## File map

| File | Sections |
|------|----------|
| `M2-water-organic-village.md` (this file) | §1, §2, §3 (package and wiring, size model, planner and FMG mapping, invariants, tools, presets), §4, §4b, §5, §6.1, §9, §10, §11, §12, §14, §15 |
| `M2-contracts.md` | Consumed contracts (from M1), §6.7, §7, §8, §13 |
| `M2-water-crossings.md` | §3 water and terrain, §6.2, §6.3, §6.4, §6.9 |
| `M2-town-layout.md` | §3 town strategies, §6.5, §6.5.1, §6.5.2 |
| `M2-lots-buildings.md` | §3 shared settlement machinery (FR-30 to FR-45), §3 building derivation, §6.6, §6.8 |
| `M2-villages-townscape.md` | §3 village strategy, §6.5.3 to §6.5.9 |

A card's `Read:` line names the sections. Open only the files that hold them.
`archive/` holds history (done cards, amendment lists). Agents never read it.

---

## Section 1 — Project Identity

M2 gives Burgwright its first real settlements: pre-industrial places, from a farmstead hamlet to a
walled medieval city of up to ~80 000 people (the measured `ORGANIC_MAX_POPULATION`, amendment 3), with water treated as a first-class feature. It
delivers:
- a water and terrain base layer, built from a short description of the wanted water;
- one medieval town strategy, streets-first growth (the Watabou-style ward/cell strategy was
  removed by Amendment 19);
- one village strategy with five forms;
- the shared crossing, wall, quay, landmark and lot machinery;
- the real building derivation that replaces M1's placeholder;
- a population-driven planner that also maps FMG's CityParams v1 onto settlement requests.

Everything ships as a plugin package, `@burgwright/layers`, on top of the M1 core. M3 later adds the
19th-century layers to the same package. M2 has no renderer: M4 builds that. M2 ships a throwaway
debug SVG dumper and a seed gallery so that Alexey can judge the visual result.

---

## Section 2 — Behavioral Specification

1. Given a settlement request (seed, population, optional water description and options), the
   planner produces a `GenerateInput` (preset, frame, per-layer parameters). Generating from it gives
   a settlement that is valid under every M1 and M2 invariant, and byte-identical for identical
   input.
2. The water description states what water exists: coast side and shape, rivers with entry and exit
   and joins, lakes, a harbour basin. Every requested feature is present in the output,
   or generation is refused with a message naming the feature. Nothing requested is silently
   dropped.
3. The base layer also produces a coarse height map consistent with the water: rivers flow downhill
   and the sea is below the land. Later layers, M3's rail included, read slopes from it.
4. Settlement size follows from population. The planned number of lots tracks households, and the
   built area follows from lot sizes. A size class such as "village" is only a shortcut to a typical
   population.
5. Places below about 800 people become villages in one of five forms (hamlet, street, cluster,
   green, scattered). Larger places become organic towns, built either streets-first or
   ward-first.
6. Roads arrive from the frame edges and meet at a market. They cross water only at chosen crossings:
   bridges where the place is large enough and the river narrow enough, fords or ferries otherwise.
   Every bank that holds part of the settlement is connected to the rest.
7. Walls are optional (none, wall, auto). A walled town has gates wherever its streets cross the
   wall, is open at the waterfront, and may have a citadel inside or at the edge. Suburbs grow along
   the approach roads outside the gates. A shantytown, if requested, starts just outside the envelope,
   along the approach roads. [Amendment 2]
8. A waterfront town that is a port has quays along the bank near its market, lots that face them,
   and optionally a harbour basin.
9. Every lot faces a street or quay (an informal lot may face a path). In towns a lot is a
   household's plot: a strip from its street back to the middle of the block, holding a house on
   the street, rear wing and outbuildings, and an open garden tail. Party-walled street ranges form
   continuous fronts; corner plots build their corner; farmsteads cluster on village lots.
   [Amendment 23]
10. Every FMG CityParams v1 flag either changes the result or is reported as not yet supported.
11. A caller embedding Burgwright in a larger map can fix the approach roads (direction, class, name)
    and the terrain (a height grid or slope hints) before generation; absent inputs are synthesized.
    [Amendment 1]
12. Towns are compact: a densely filled, irregular, roughly convex core around the market; suburbs
    along the approach roads are a minor fringe. Villages keep their form (a street village is linear
    by nature) but cluster villages are compact knots, and nothing is geometrically regular (no
    symmetric road fans, no perfect arcs or circles). [Amendment 1]
13. A town has a recognisable social geography: lots get richer towards the market, along main
    streets and on the waterfront. Rich households are taller and take merchant houses (amalgamating 2–3 plots, sometimes round a
    court) or inns; poor ones take cottages and small row houses; the shantytown is poorest.
    [Amendments 4, 23]
14. Landmarks follow a culture profile: places of worship by rank, civic buildings by population
    (town hall, hospital, custom house in ports, …) and their names. M2 ships one profile,
    `western-european`. Larger towns have several markets with distinct goods. [Amendment 4]
15. (removed, amendment 7)
    (`farms` is recorded for the later fields milestone.)

---

## Section 3 — Functional Requirements

### Package and wiring
- FR-01 [REQUIRED] — New workspace package `packages/layers` (`@burgwright/layers`) depends on
  `@burgwright/core` and on a **vendored, patched build of polygon-clipping**: upstream `main` at
82b0ac2 (0.15.7 plus packaging fixes) with four local commits that fix the sweep-line hangs (branch
`fix-infinite-loop` at 4da7cb6: b0f5db9, 9499ca3, 34afb4b, 4da7cb6), in
`packages/layers/vendor/polygon-clipping/` (MIT; its `LICENSE.md` and copyright header kept, the
base commit, the local commits and the patch marked in a header comment and listed in
`PROVENANCE.md` as third-party code, not an idea source), plus its runtime dependencies
`robust-predicates` and `splaytree` pinned exactly (3.0.3, 3.2.3; both satisfy upstream's ranges).
On top of that build, the only patches are the step budget of §6.9 and fixed queue and sweep-line
limits (1 000 000 each) in place of upstream's `process.env` read. [Amendment 12, Amendment 14]
The vendored copy is replaced by an unmodified release if upstream ever ships these fixes
(orchestrator decision). It exports
  `registerLayers(reg?: Registries)`, `planSettlement`, `planFromCityParams` and the public types in §7.
- FR-02 [REQUIRED] — `packages/cli/src/plugins.ts` lists `registerLayers` (amendment 3 C4), so CLI
  `presets` shows the M2 presets.
- FR-03 [REQUIRED] — The M2 agent is authorized to edit, outside `packages/layers`:
  `packages/core/src/derive/` (the real derivation, FR-40); the values in the
  `REBIND_TOLERANCE_M` table (`packages/core/src/ops/rebind.ts`); `packages/cli/src/plugins.ts`;
  `PROVENANCE.md`, `STUBS.md`, `DECISIONS.md`, `CONTRIBUTING.md`. Any other change to core is reported,
  not made (Fallback §14).
- FR-04 [REQUIRED] — All geometry used by M2 that core lacks (boolean ops via an adapter, buffer,
  Voronoi/Delaunay, planar faces, RDP simplification, Chaikin smoothing, A* routing, value noise) is
  written fresh in `packages/layers/src/geom2/`. polygon-clipping is called only through
  `geom2/boolean.ts`, which re-quantizes its output to the 0.1 m grid and drops slivers under 1 m².
  Every call is bounded by the step budget (§6.9); a call over budget throws `PcBudgetError`,
  which `tryOp` treats like any clipper error (next snap/shift). [Amendment 12]
  `toPc` despikes the outer ring and every hole at the same default threshold (`SPIKE_M2`), never at
  a per-hole value. [Amendment 12]
  `intersectConvex(subject, convex)` returns exactly `subject ∩ convex` for any subject, including
  holes that cross or touch the convex boundary (a hole crossing it opens the result's outer ring;
  a hole inside stays a hole; a hole outside is dropped). A property test compares it with the
  general `intersection` on random holed subjects (area difference ≤ 0.5 m²). [Amendment 12]

### Size model
- FR-20 [REQUIRED] — `size/` turns population, form and era into a target lot count by type
  (residential, farm, non-residential), the lot dimension ranges, storeys and the built-area estimate
  (§8.2).
- FR-21 [REQUIRED] — Generated residential plus farm lot counts fall within ±10% of the target. A
  test asserts this for every preset and seed. In towns, residential lots are counted in **base-plot
  equivalents**: the summed frontage width of residential lots per zone (core, suburb, shanty)
  divided by that zone's mean `LOT_DIMS` width, where the core mean width is the mean series plot
  width of §6.5.1 step 8 (module × fraction), so an amalgamated plot counts as 2–3 base plots.
  [Amendments 6, 23]

### Planner and FMG mapping
- FR-70 [REQUIRED] — `planSettlement(req)` → `GenerateInput` per §7.1: it chooses the preset and
  strategy, sizes the frame from the built-area estimate, and fills the layer params.
- FR-71 [REQUIRED] — `planFromCityParams(p: CityParamsV1)` → `SettlementRequest` per the §6.7
  table. It takes the already decoded fields; M4 owns the fragment decoder and the UI.

### Invariants, tools, presets
- FR-80 [REQUIRED] — Register the M2 invariants (§7.4) through `registerInvariant(…, reg)`.
- FR-81 [REQUIRED] — Presets (§7.3) with default frames, so that CLI users can run
  `generate --preset town --seed x --params params.json` (a file such as `{"town":{"population":4000}}`).
- FR-82 [REQUIRED] — Debug tooling (dev only, not public API): `packages/layers/scripts/debug-svg.ts`
  renders a model as flat-colour SVG. `npm run gallery -w @burgwright/layers` renders every preset ×
  6 seeds into `spikes/M2/gallery/` with an `index.html`. The gallery output is git-ignored except for
  `index.html`, which is regenerated. Each map carries a legend, drawn inside the SVG in a corner
  box. It shows the symbols actually used on that map: water bodies, street classes, bridges, fords
  and ferries, walls and gates, lot uses, landmark types, and the wealth shading if drawn. It also has
  a scale bar and the preset and seed. [Amendment 7] `yard` lots are drawn as gardens (a green
  fill distinct from `open`/park), so remaining unbuilt land reads as intentional.
  [Amendment 22] Legend contrast: any two lot-use fills used on a map, and each fill versus the
  block background, differ by CIEDE2000 ΔE ≥ 15 (the gallery script asserts it on its palette).
  [Amendment 23] The gallery legend lists building types by household. Each household has its own
  hue; wings, outbuildings and warehouses of a household are drawn as a darker shade of its house,
  never in a fallback grey. Gallery zooms (~150 m across) are taken for a town core, a city core, a
  city waterfront and a port-town quay, at the same scale in every pane.
  The bare block background (block land no lot covers) is drawn in a loud debug colour (magenta,
  hatched) so any uncovered block land is obvious. `garden`/`orchard` yards stay green and differ
  from `open` by the same ΔE. Each map's
  `.meta.json` carries, per layer, `lotCover` (lot area ÷ block area), `builtCover` (footprint
  area ÷ block area) and `yardShare` (yard lot area ÷ block area); `index.html` shows them under
  each map. A dev script `scripts/cover.ts <preset> <seed>` prints the same numbers. [Amendment 12]
- FR-84 [REQUIRED] — Compactness and regularity are tested, not only eyeballed (§13 thresholds):
  core compactness, overall compactness, suburb share and arm length for towns; knot compactness for
  cluster villages; and a regularity check that fails symmetric road fans (all angular gaps within
  ±15° of equal, for 3+ roads that were not given by the caller). [Amendment 1]
- FR-85 [REQUIRED] — External inputs (§7.1, §7.2): `roads` fixes approach entries; `terrain` replaces
  the synthetic height map. When the water spec and the given terrain disagree, the water spec wins
  and the layer carves or raises terrain to match, logging the maximum change at INFO. [Amendment 1]
- FR-86 [REQUIRED] — INV-L1/L2 apply to `test.*` layers too (M1 amendment 4).
  [Amendment 1]
- FR-83 [REQUIRED] — Tune the `REBIND_TOLERANCE_M` values (amendment 3 C3) and the M1 [VERIFY] values
  `FRONTAGE_TOLERANCE_M` and `FORD_MIN_WIDTH_M` on real M2 output. Report measured spacing and drift
  per kind.

---

## Section 4 — Uncertainty Map

| Area | What's unknown | Stub approach | Who resolves | When needed |
|------|----------------|---------------|--------------|-------------|
| Visual quality | Whether the output reads as a believable medieval town or village to a human eye (the #1 project risk) | Not a code stub. The seed gallery (FR-82) is reviewed at CP-M2a, after `organic.streets` plus villages, and again at CP-M2b, after wards. The agent reports Alexey's review as an open question and does not judge it itself. Tunables live in `layers/src/tuning.ts` with comments. | Alexey | CP-M2a, CP-M2b |
| Historical size constants | Household size, households per lot, the walls/cathedral/parish thresholds, bridge caps, quay lengths, shanty share | A named constant for each in `layers/src/tuning.ts`, carrying its invariant (§Invariant notes in §8.2/§6.4) and `[VERIFY]` | Alexey (setting knowledge), M2 agent (plausibility) | Before M2 done |
| Fields / farmland | The whole fields milestone | `farms` flag recorded (FR-61). A `fields` layer kind is reserved in the presets as a comment. | Alexey | A later milestone |
| Non-European morphologies (roadmap OQ-2) | — | No stub. Strategies are pluggable per `culture`. | Alexey | Can ship without |
| CityParams `size` field | MFCG's own `size` (6–100) is redundant with population here | Ignored, with a DEBUG log; documented in §6.7 | — | Can ship without |
| Scale ceiling | Whether `organic.*` at 150k population stays within §13 time and memory | The planner refuses population > `ORGANIC_MAX_POPULATION` with a message pointing to M3 presets. The limit is measured and reported. | M2 agent | Before M2 done |

### §4b — Component status (added 2026-12-15, amendment 29)

| Component | Status | Proof | Checkpoint | Reference |
|---|---|---|---|---|
| Organic core layout (streets, plot series, back lanes of the medieval core) | JUDGED: society simulation, stage 1 (class and density per era on an owned-field cadastre), amendment 48; cogrowth closed (CP-A-cogrowth killed 2026-12-16), skeletons and O2 closed | `spikes/M2/society/SPIKE.md` | CP-A-sim1 v4 (automatic gate; amendment 54: outline (c) mechanisms, one calibration on research targets disjoint from the gate, G3 report-only, per-site box, m2pp by size class; v3 failed at S9d; amendment 53: gate fixed (G2 density sanity, G3 vs real direction, frames off-centre), flood and founding switches; v2 failed at S8b; amendment 50: terrain + co-evolution; amendment 51: terrain as cost and desire only after the S5 kill; amendment 52: market by trade, G1b report-only, plausibility gates G6; the amendment 49 gate failed at S3), then CP-A-sim2 (Alexey's eye + blind lineup on the held-out pool, stage 2) | 11 development sites (spikes/M2/realdata/sites); historic plans c. 1830–1890 (docs/research/sim-cadastral-maps.md); held-out pool (Beverley, Freistadt, Richmond, Telč) for stage 2 only. No Watabou. |
| Plot and building layer (frontage choice, plots, household buildings) | JUDGED: chosen B1 (CP-A-M2-2, 2026-12-16) | `spikes/M2/oracle/SPIKE.md` (B1 passed the blind lineup; B2 dropped; density per era from R1, amendment 36) | parked: the burgage module (34a–34e) stays standalone; whether stage 2 of the society simulation uses it is decided at CP-A-sim2 | fragment sources and held-out lineup pool from catalogue C1 (`spikes/M2/oracle/out/C1/catalogue.json`) |

Route (amendment 48): the town fabric is the output of a society simulation. Classes with desires and budgets live on an owned-field cadastre, landowners build, and each generation starts from the last one's town. It covers c. 1100–1930 and is written as Julia spikes, with no run-time limit. Stage 1 places classes and density per era (no detailed geometry). Stage 2 adds construction acts (streets, plots, buildings as logged geometric operations). Stage 3 searches the logged runs for invariants. Stage 4 is a fast TypeScript generator built from those invariants, written as an amendment. Calibration constants come from researcher cards. No numeric gates in judged spikes. The market is a widening of the through route, never a ring road round a bare place (Alexey, Q4, kept).

Cards 34a–34e build the burgage module standalone (§6.5.9): no preset uses it and no pin moves. Until CP-A-sim2, no card wires it into a preset or changes the organic core layout (amendment 37 D6). The parked land-first fix
queue in §10 (31a5 to 33h) stays parked; only a descope (amendment 29, option A3) revives it.

---

## Section 5 — Constraints

- **Performance:** targets are in §13. Generation code must use `SpatialGrid` (core/geom) for every
  proximity query. No quadratic loops over lots or edges.
- **Platform:** `packages/layers/src` follows the same rules as core: browser-safe, no DOM, no Node
  APIs, ESM, erasable TS, detlint-clean (amendment 3 C4). Trigonometry comes from
  `@burgwright/core/math`.
- **Dependencies:** polygon-clipping only (FR-01), logged in DECISIONS.md with the alternatives:
  polyclip-ts, which pulls in bignumber.js; martinez, which is less robust on degenerate input;
  clipper2-js, which is Boost-licensed and uses integer-scaled coordinates.
- **Legal:** algorithms only. Idea sources go in PROVENANCE.md and headers: TownGeneratorOS (wards,
  spiral patches, ward cutting), MapGenerator (lot subdivision, LGPL-3.0-only; ideas only), Parish &
  Müller 2001 (street growth), mapwright (size presets), plus standard computational geometry
  (Bowyer–Watson, RDP, Chaikin, Lloyd).
- **Determinism:** every stream path names its phase and, where relevant, its attempt and entity, for
  example `["streets", "growth", attempt]`. Iteration order is by id or by spatial cell index, never
  by insertion into a hash structure built from geometry.
- **Era scope:** pre-industrial only. No rail, factories, planned grids or ring boulevards (M3).

---

## Section 6 — Domain-Specific Requirements

Domain: procedural geometry library (plugin layers).

### 6.1 Checkpoints
- **CP-M2a** — after `base.water`, crossings, `organic.streets`, `village.forms` and the derivation:
  - every preset except `ward-*` passes the seed sweep (§13);
  - the gallery has been generated;
  - Alexey has reviewed it (relayed by the orchestrator).
  The agent stops here and reports. `organic.wards` starts only after the orchestrator relays the
  review. It may come with tuning feedback, which the agent applies first.
- **CP-M2b** — `organic.wards` is done; everything passes the sweep; the gallery has been reviewed
  again; `planFromCityParams` has been round-tripped over the fixture set (§13).

## Section 9 — Robustness Specification

### 9a — Logging
The library logs only through `ctx.log` (M1 §9a format via the CLI). Required events:
- INFO: one line per strategy on completion, with `strategy`, `layer`, `duration_ms`, entity counts,
  attempts used, and `lots_target` vs `lots_actual`.
- INFO: features requested but only recorded (e.g. `farms`).
- WARNING: a retry attempt (the feature, attempt n/8, the reason).
- DEBUG: the result of every phase.
No secrets exist. Seeds and names may be logged.

### 9b — Retries
There is no I/O. The only retries are **deterministic** generation attempts (FR-14): at most 8 per
feature [OVERRIDE IF NEEDED], with the attempt index in the stream path and a WARNING per attempt.
After the last attempt the strategy refuses with the feature name and the last reason. A retried
attempt never depends on wall-clock time or on the result of a previous attempt beyond its index.

### 9c — Polite Pauses
Not applicable. There is no network.

### 9d — Web Safety
Not applicable to a library. The input rules apply instead: `WaterSpec` and `SettlementRequest` are
untrusted. They are validated with bounded sizes (≤ 6 rivers, ≤ 4 lakes, ids ≤ 32 characters, numbers
finite and in range) and never evaluated.

### 9e — Graceful Shutdown
Strategies check `ctx.signal` between phases and inside every growth or ring loop iteration. Once it
is aborted, they return as soon as possible (M1 maps an abort to a `strategy-failed: aborted`
refusal), so a Ctrl+C on a 40k-city generate ends within 1 s [OVERRIDE IF NEEDED]. The debug and
gallery scripts follow M1 §9e: SIGINT stops after the current file, writes atomically, and exits 130.

---

## Section 10 — Build Instructions

Each step ends with a commit `M2: <step>` (stage explicit paths only, never `git add -A`; the
orchestrator works in the same repo). M1 amendment 3 must be implemented first; check that
`@burgwright/core/geom` resolves before starting.

Done and parked cards are in `archive/M2-section10.md` (history). A descope (amendment 29, option A3)
revives the parked queue 31a5–33h by copying it back here.

**Wave outline (not dispatched): wire the burgage module.** After CP-A-sim2 (amendment 48), the street source is known. Then the burgage module replaces §6.5.1's plot steps in the
organic presets, its result replaces lots, households and buildings, M3a's Section 0 plot
contract is updated, the old plot cards (parked 31a5–33h) are retired, and golden outputs are
re-pinned once.

### Wave: society simulation, stage 1 (amendment 48)

The cards and the checkpoints live in `spikes/M2/society/SPIKE.md`. Stage 1 ran in these rounds:
- Wave 1: S-R1, S-R2, S-REF, S0, S0b, S1, S2 and S3. CP-A-sim1 failed at S3 (amendment 49).
- Wave 2 (amendments 50, 51): S4 to S8b. CP-A-sim1 v2 failed.
- S9a to S9e. CP-A-sim1 v3 failed.
- S-R4 and S10a to S10i. CP-A-sim1 v4 failed. The S10j ablations and a strategy review followed.
- Wave 3: S11a to S11f, then CP-S11 (current).

Stages 2–4 are a wave outline in SPIKE.md.

## Section 11 — Extensibility Notes

- `scripts/inspect.ts` is the agents' standard map inspection (crop render + diagnostics, Step 28a) [Amendment 20].
- The attractor registry (§6.5.8) is the extension point for land value: M3a registers planned
  squares, boulevards and parks (`planned-frontage`, its own types), and M3b registers stations,
  industry and the wind source. A new attractor is a registry entry plus a tagged source entity;
  no consumer changes [Amendment 24].

- M3 adds `planned.*`, `rail.*`, `industry.*` strategies and their presets to `@burgwright/layers`.
  The shared machinery (routing, crossings, lots, walls) is written for reuse. M3's ring boulevards
  follow the M2 wall path, and its rail reads M2 terrain.
- New water types (canals in M3) extend `crossingAllowed()` (M1) and `WaterSpec`.
- Fields become their own layer kind `fields` between base and village. Villages already leave the
  land outside their lots free. Fields are destinations for tracks (§6.5.1 step 4): a town's field
  mains continue as tracks once fields exist [Amendment 22].
- A culture-specific strategy (OQ-2) is a new strategy id with the same layer kind. Presets choose it.
- The building derivation dispatches on lot `use`. New uses (factories in M3) add a deriver in core
  `derive/` through an amendment.
- Design tension carried from the roadmap: the debug SVG must not grow into the renderer. M4
  starts clean from the model.

---

## Section 12 — Stack

Tier: low-bloat. Alexey confirmed the same stack as M1, plus one polygon-clipping library chosen by
the orchestrator.
- TypeScript (strict, erasable syntax, ESM) in `packages/layers`, on Node ≥ 22.18, tested with
  `node:test`. Everything is the same as M1 [OVERRIDE IF NEEDED].
- polygon-clipping, vendored: upstream 82b0ac2 + the four hang fixes of FR-01, with the
  step-budget patch (§6.9) [Amendment 12, Amendment 14].
  Martinez–Rueda sweep-line boolean operations on floats, widely used, MIT. Called only from
  `geom2/boolean.ts`.
- No other runtime dependency. Voronoi, noise, A* and smoothing are written fresh.
- Spikes may be written in Julia (society simulation, amendment 48). Spike-only packages need a
  DECISIONS.md line and are pinned in the spike's Manifest. Product code stays TypeScript, and a
  winning approach is ported. Coq may later check invariants, by a separate decision.

---

## Section 14 — Fallback Policy

When this document does not address a situation, the building agent must:
1. Choose the most conservative behaviour consistent with the stated goals.
2. Add a `// ASSUMPTION:` comment explaining the decision.
3. Log it in `DECISIONS.md`: `` `[DATE] [M2] DECISION: … ALTERNATIVE: … REASON: …` ``
4. Not halt for reversible decisions. Tuning constants, algorithm details within a §6 step and
   internal module layout are reversible.
5. Halt and report to the orchestrator if:
   - any M1 contract or schema field would have to change (that is an M1 amendment);
   - a §7 signature here would have to change;
   - a new runtime dependency is needed;
   - a requested feature cannot be guaranteed by the §6 approach.
6. For robustness decisions (retry counts, abort latency, input bounds), apply the more defensive
   choice and flag it [OVERRIDE IF NEEDED].
7. [Amendment 19] Never make an invariant pass by deleting built land inside the town outline
   (blocks, lots, or the streets that serve them). Fix the cause, or re-lot, merge the land into a
   neighbouring lot, or make it a garden lot. Removal is allowed only outside the outline (edge
   trimming within the lot band), for unplottable slivers under COVER_THIN_M (FR-32), and for
   unserved street parts per §6.5.1 step 9. If none of these fits, stop and report.

---

## Section 15 — Web Access Policy

**Search when:**
- Verifying the vendored polygon-clipping's API (upstream 82b0ac2), its known degenerate-input issues, or its transitive
  licences.
- Looking up an algorithm's published description: Bowyer–Watson, Chaikin, Parish & Müller, or the
  ideas in TownGeneratorOS, which you read from `.upstream/` first.
- Checking a historical-plausibility value marked [VERIFY], such as household size, medieval bridge
  spans or village green dimensions. Cite the source in the tuning.ts comment.

**Do not search when:**
- Implementing behaviour that this document or M1 specifies.
- Looking for code to copy. Algorithms only; never paste or translate upstream code.
- Choosing architecture.

**Decision test:** "Is there something specific I need that isn't in this document and that my
training data lacks or gets wrong?" If yes, search once. If no, don't.
