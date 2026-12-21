# Burgwright M3a — Planned Extension and Population Across Eras — Design Document

**Produced by:** spec-to-design-doc-v4 (milestone mode, interview with Alexey 2026-11-24)
**Date:** 2026-11-24
**Status:** Approved by Alexey 2026-11-24. Every growth-model share, threshold and size constant is a
starting value for review at CP-M3a (Alexey: "can't test the numbers for now, I need to see that first").
**Intended consumer:** AI agent (one fresh agent per step card in §10)
**Milestone:** M3a — roadmap step 8 (planned layer), OQ-7 (population across era layers), roadmap
open question 5 (bridges after 1800). M3 was split by Alexey on 2026-11-24: M3b covers steps 10 (+W1)
and 11 and ends at CP2.
**Depends on:** `M1-headless-core.md` (done, amendments 1–4), `M2-water-organic-village.md` (done,
amendments 1–12)
**Amendments:** 1–9, folded, plus M2 amendment 61 (split and wording, 2026-12-22). The amendment files are in this folder; the list is in `archive/M3a-header.md`.

Read `AGENTS.md` first. This doc is self-sufficient: Section 0 restates every upstream contract M3a
uses. Do not open the M1 or M2 docs.

## File map

| File | Sections |
|------|----------|
| `M3a-planned-extension.md` (this file) | Section 0 intro, §1 to §5, §6.1, §9, §10 (live cards), §11 to §15 |
| `M3a-contracts.md` | Section 0 C1 (M1 contracts), §7, §8 |
| `M3a-consumed-M2.md` | Section 0 C2 to C10 (M2 contracts) |
| `M3a-planned-layer.md` | §6.2 to §6.10 |

A card's `Read:` line names the sections. Open only the files that hold them.
`archive/` holds history (done cards, amendment lists). Agents never read it.

---

## Section 0 — Consumed Contracts

Each entry is copied verbatim from the owning doc's current text (headings inside an entry were
turned into bold labels so they don't clash with this doc's numbering). A `§` or FR number inside
an entry refers to the upstream doc, not to this one. If an entry is wrong or
incomplete, report it; don't read the upstream doc.

## Section 1 — Project Identity

Roadmap objective, in one line: *a settlement generator and editor from hamlets to industrial port
cities, water-first, built as a stack of era layers.* M3a adds the first era layer above the
medieval town: the **planned extension**. Where the walls were demolished it lays a ring boulevard,
extends the old gate roads as avenues, and fills new land with grid or radial perimeter blocks bent
to rivers and coasts. Optionally it cuts Haussmann-style avenues (percées) through the old core.
Before 1800 it can instead add a baroque new town (Neustadt). M3a also adds the **city planner**
(`planCity`), which takes a final population, a target year and flags and splits the population
across era layers (roadmap OQ-7), and the **post-1800 bridge rules**. Everything ships in
`@burgwright/layers`, the M2 plugin package. M3b adds rail and industry on top.

---

## Section 2 — Behavioral Specification

1. Given a city request (seed, final population up to 300 000, target year 1300–1930, flags and
   water), `planCity` returns a `GenerateInput` whose layers are the base layer, the medieval town
   and, when the year and population call for it, a planned layer. Generating it gives a
   settlement valid under every M1, M2 and M3a invariant, byte-identical for identical input.
2. The population is split across layers by a growth model: the medieval core keeps the share it
   had when the extension began (never more than 80 000), and the planned layer carries the rest.
   Shares meant for M3b layers (industry) go to the planned layer until M3b exists, and the planner
   says so in its notes.
3. Flags M3a accepts but does not yet build (`rail`, `industrial`, `canals`) are validated and
   reported in the notes; they never silently vanish.
4. From 1800 on, a walled town that gets a planned layer loses its town wall and gates. A ring
   boulevard runs along the old wall line, its junctions sit where the gates were, and the gate
   roads continue outward as avenues.
5. Outside the ring, new streets follow a field that blends grids aligned to the river banks and
   coast, grids aligned to the avenues and the ring, and (for radial cities) a radial pattern around
   the old core. Streets form perimeter blocks of 4–6-storey apartment houses around courtyards,
   with villas at the wealthy outer edge in later years.
6. Medieval suburbs and shanties in the way of the extension are demolished. Landmarks of earlier
   layers are never demolished, and neither are their lots.
7. In large or capital cities after 1853, 1–3 straight avenues are cut through the medieval core
   from ring junctions towards the market, demolishing ordinary lots and never a landmark.
8. Between 1650 and 1800 a town may get a baroque new town beside it instead: walls stay, the new
   town has its own regular grid, and a capital gets a palace with streets radiating from it. A flag
   forces this.
9. Planned-era crossings get a fresh bridge budget. The medieval crossing monopoly lapses, iron
   bridges allow wider spans, and a grid street that meets a river with built land opposite gets
   its own bridge. Old fords and ferries in the extension may be replaced by bridges.
10. The extension has its own landmarks: squares at major junctions, parks, churches, schools,
    market halls, a theatre, and an opera and barracks in big cities.
11. A request above 300 000 people is refused with a message naming the stub that will lift the
    limit. Nothing is silently capped.

---

## Section 3 — Functional Requirements

### Planner
- FR-01 [REQUIRED] — `planCity(req: CityRequest)` per §7.1, exported from `@burgwright/layers`.
  `planSettlement` (C2) is unchanged and still serves the M2 presets.
- FR-02 [REQUIRED] — The growth model (§7.2) decides which layers exist and their populations.
- FR-03 [REQUIRED] — Planned-layer existence: from 1800, by the share rule of §7.2; from 1650 to
  1799, a baroque layer with probability `BAROQUE_P` (§8.2) drawn from stream
  `[seed, "planner", "baroque"]`; `planned: "force"` makes the probability 1.0 and `"none"` 0.
- FR-04 [REQUIRED] — `rail`, `industrial`, `canals` are validated (§7.1) and listed in `notes`.
  `industrial` already shifts the split (§7.2).

### Planned layer (`planned.extension`, kind `planned`, layer id `planned`)
- FR-10 [REQUIRED] — Extension area (§6.2): the land the planned layer may build on.
- FR-11 [REQUIRED] — Ring and avenues (§6.3): wall and gate demolition, the ring boulevard, gate
  junctions, approach roads re-emitted as avenues.
- FR-12 [REQUIRED] — Street network from a tensor field (§6.4), connected to the ring and avenues
  and so to the old street graph (INV-07).
- FR-13 [REQUIRED] — Perimeter blocks and lots (§6.5); medieval suburb demolition (§6.2). Planned
  residential lot count in base-lot equivalents within ±10% of the size-model target (§8.2).
- FR-14 [REQUIRED] — Building derivation cases `perimeter` and `villa` in core `derive/` (§6.6).
- FR-15 [REQUIRED] — Post-1800 crossings (§6.7).
- FR-16 [REQUIRED] — Percées (§6.8).
- FR-17 [REQUIRED] — Planned landmarks, wealth and districts (§6.9).
- FR-18 [REQUIRED] — Baroque style (§6.10).
- FR-19 [REQUIRED] — Every planned-layer edge, lot and landmark lies in the extension area, in a
  percée corridor or its re-lotted margin, or (bridges) over water.

### Invariants, presets, tools
- FR-30 [REQUIRED] — Register INV-P1…P7 (§7.4), scoped mode per C1. [Amendment 3]
- FR-31 [REQUIRED] — Presets of §7.3, generated by the CLI like M2's.
- FR-32 [REQUIRED] — The debug SVG draws boulevards, avenues, parks, squares and demolished walls
  (dashed, grey) and lists them in its legend. [Amendment 1] Layout: the map is cropped to the built
  extent (lots, streets, walls) plus 5% margin, not the whole frame; the legend sits outside the map
  (side or bottom panel) and never covers it. Colours: each street class (boulevard, avenue, highway,
  street, lane, path) has its own colour or stroke; each landmark type has its own colour and is
  drawn as a dot with no text label; district outlines are outlines only, in a hue family distinct
  from lot fills. `npm run gallery -w @burgwright/layers -- --set m3a`
  renders the §7.3 presets × 6 seeds into `spikes/M3a/gallery/`. Gardens (`yard` lots) and the per-layer cover numbers follow C4/M2 FR-82 as amended (same
script); the m3a gallery index shows them per map. [Amendment 3]
- FR-33 [REQUIRED] — Authorized edits outside `packages/layers`: `packages/core/src/derive/` (FR-14),
  `PROVENANCE.md`, `STUBS.md`, `DECISIONS.md`. Any other core change is reported (§14).

---

## Section 4 — Uncertainty Map

| Area | What's unknown | Stub approach | Who resolves | When needed |
|------|----------------|---------------|--------------|-------------|
| Visual quality | Whether the extension reads as a believable 19th-century city (the #1 project risk) | Not a code path. Gallery (FR-32) reviewed at CP-M3a; tunables in `planned/tuning.ts`. | Alexey | CP-M3a, CP-M3a2 |
| Historical constants | Growth shares by year, storeys, households per lot, block sizes, bridge popMin after 1800, landmark thresholds | Named constants in `planned/tuning.ts`, each with its invariant and `[VERIFY]`; all are starting values for Alexey's review at CP-M3a, where the gallery and the measured numbers are shown | Alexey (setting), agents (plausibility) | CP-M3a |
| Capital density (> 300k) | How a 1 000 000 capital stays inside time and memory (coarse block-only suburbs?) | `planCity` refuses P > `CITY_MAX_POPULATION` with `invalid-params` naming stub `capital-density` | Alexey + later amendment | After M3b |
| Rail, industry, canals | Built by M3b | `planCity` validates and notes them; industry share folded into planned (`industry-share-folded` note) | M3b doc | M3b |
| Bastion fortifications | Early-modern bastioned walls around a Neustadt | Not generated; a baroque Neustadt has no wall. Logged in §11. | Alexey | Can ship without |

---

## Section 5 — Constraints

- **Performance:** targets in §13. Every proximity query uses `SpatialGrid` (C1). No quadratic loops
  over lots, edges or streamline samples.
- **Platform, determinism, legal:** as M2 (C1): browser-safe, no DOM or Node APIs in `src`,
  detlint-clean, trig from `@burgwright/core/math`, stream paths name phase/attempt/entity,
  iteration by id or cell index. Idea sources: MapGenerator (tensor fields and streamlines after
  Chen et al. 2008; LGPL-3.0-only, **ideas only**, read from `.upstream/MapGenerator`), Chen et al.
  2008 "Interactive Procedural Street Modeling". Header comments and `PROVENANCE.md` rows name them.
- **Dependencies:** none new. Field, RK4 integration and streamline separation are written fresh in
  `packages/layers/src/planned/`.
- **Contract boundary:** M3a changes no M1 or M2 contract. It adds a new planner, a new strategy, a
  new derivation case and new invariants. It never edits M2 strategy modules; shared helpers
  (`packages/layers/src/shared/`) may be called, and a change to one is shared code (AGENTS.md: run
  the 20-seed sweeps of the M2 presets that use it).

---

## Section 6 — Domain-Specific Requirements

Domain: procedural geometry library (plugin layer).

### 6.1 Layer stack and eras
- Layer ids: `base`, `town` (M2 `organic.streets` or `organic.wards`), `planned`.
- Eras (calendar years) set by `planCity` through `GenerateInput.era`: `town` {1100, `start`};
  `planned` {`start`, `year`}. `start` = `RING_START` (1840) for ring style, clamped to ≤ `year`; for
  baroque, `BAROQUE_START` (1700) clamped to ≤ `year`. Strategies read `ctx.layer.era.to` as "the
  year" for all year-gated rules.
- The planned strategy reads the town layer through `ctx.below` only. It never mutates lower
  entities; it removes them through `demolish` and re-emits replacements in its own layer.

## Section 9 — Robustness Specification

### 9a — Logging
As M2 (C1/M2 convention): through `ctx.log` only. INFO per strategy completion with counts,
`lots_target` vs `lots_actual`, demolitions by reason, bridges by demand kind; INFO for skipped
landmarks and percées; WARNING per retry attempt; DEBUG per phase. `planCity` returns notes, it
doesn't log.

### 9b — Retries
Deterministic attempts only (`withAttempts`, max 3 for the §6.5 area re-grow, 8 for feature placement)
[OVERRIDE IF NEEDED], attempt index in the stream path, then a refusal naming the feature.

### 9c — Polite Pauses
Not applicable — no network.

### 9d — Web Safety
Not applicable to a library. `CityRequest` and `PlannedParams` are untrusted input: validated with
bounded sizes and ranges, never evaluated.

### 9e — Graceful Shutdown
Strategies check `ctx.signal` between phases and inside the streamline, growth and lot loops; Ctrl+C
on a 300k generate ends within 1 s [OVERRIDE IF NEEDED]. Gallery script as M2 (stop after the
current file, exit 130).

---

## Section 10 — Build Instructions

Cards are executed in order by fresh agents, one card per agent. Each card ends with a commit
`M3a: <title>` (named paths only, never `-a`) and a ≤15-line entry in `docs/design/M3a-progress.md`.
Every card that touches `packages/*/src` runs `npm run detlint` before committing. Budget your
turns: commit before any long test batch. The robustness layer (`withAttempts`, logging) and the
package exist from M2; no scaffold card.

Done cards (Steps 1 to 27a, P1 to P6) are in `archive/M3a-section10.md` (history).

**Step 27b — Ring only if bursting; inside first.**  model: opus · parallel-ok: no · depends: Step 27a · Amendment 8
Goal: §6.3 and §6.2 step 3, as amended. No ring goes around a half-empty town. Intra-mural land is planned before anything outside.
Read: §6.2, §6.3, §7.4 (INV-P2, INV-P3, INV-07), Section 0 C4
Files: packages/layers/src/planned/{area,ring,strategy,avenues}.ts, src/planned/tuning.ts, tests.
The tests carry the §13 kind assertion from the contradiction check.
Do:
- burstShare (planned/outline.ts) per §6.3 Amendment 9. Streets and squares count as filled. Report the share per preset × s0–s5 before using it [Amendment 9].
- The burst share decides the ring. When not bursting, demolish wall and gates (reason `planned-extension`) only where `E` reaches them.
  Gate streets continue into `E`. Avenues start from the old gate points.
- unwalled Gürtel on the outline when bursting
- growth takes intra-mural cells and `orchard=1` lots (`planned-infill`) first
Done-check: typecheck rc 0; detlint rc 0. Re-run the 27a table: the ring-city s17 inside-wall holes are gone.
The six presets × s0–s2 show 0 violations. Ring and no-ring cases both occur across ring-style presets (report counts).
Out of scope: `E` compactness (27c); deletion rules (27d).

**Step 27c — Compact E touching O.**  model: opus · parallel-ok: no · depends: Step 27b · Amendment 8
Goal: `E` has no gap to `O`, no thin rims, and no enclosed hole of any size.
Read: §6.2 step 3, §6.4 (block shape), C4 (OUTLINE_CLOSE_M)
Files: packages/layers/src/planned/{area,strategy}.ts, src/planned/tuning.ts
Do: close the gap to `O`. Run the opening test with re-scoring toward depth (≤ 3 re-grows). All enclosed holes join `E`.
Report the sector-depth ratio and the opening keep share per seed.
Done-check: typecheck rc 0; detlint rc 0. On open-town-1900 s3 s8 s16 s19 and planned-city s13: opening keep ≥ 0.9.
Report the largest settlement disk. The six presets × s0–s2 show 0 violations. Hand back one rendered image of open-town-1900 s16.
Out of scope: ring (27b), deletion (27d).

**Step 27d — No deleting built land; served stubs and links.**  model: sonnet · parallel-ok: no · depends: Step 27c · Amendment 8
Goal: §6.5 and §14 item 7, as amended. No planned block is dropped inside the settlement outline.
No planned stub or link leads into empty land.
Read: §6.5 (merge-or-drop, Served streets), §7.4 (INV-P5, INV-P6), §14
Files: packages/layers/src/planned/{strategy,lots,townscape,served}.ts, DECISIONS.md (mark the 25b3 entry superseded)
Do: an unbuilt block after the refit becomes an `open` `park=1` lot. Where a lot-derivation bug causes it, fix the cause first.
Log the counts. Merge-or-drop applies only at `E`'s outer edge. Served pruning follows the amended text.
Links stay exempt only while both ends reach served parts.
Done-check: typecheck rc 0; detlint rc 0. Runs: grid-port s6, planned-city s13, ring-city s17 and the six presets × s0–s2.
Each shows 0 violations and `unbuiltBlocksDropped` = 0. Report the park-from-unbuilt count.
Out of scope: registering INV-P8 (27e).

**Step 27e — Register INV-P8; orientation report-only; sweeps.**  model: sonnet · parallel-ok: no · depends: Step 27d · Amendment 8
Goal: INV-P8 registered and holding; orientation reported, not asserted; §13 as amended.
Read: §6.4 (Patchwork), §7.4, §13
Files: packages/layers/src/planned/index registration, packages/layers/test/m3a-sweep.ts and planned tests
Do: register INV-P8. Turn the orientation assert into a printed report.
Add the §13 kind assertion: a ring when bursting, else the wall demolished with `planned-extension`.
Hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; m3a-sweep shards at 3 seeds 0 failures.
Out of scope: generation changes.

**Perf track (Alexey, 2026-12-04).** It investigates generation time from a planning brief. The brief holds hypotheses, not findings.
Rules for every perf card:
- Measure before changing code.
- One fix per commit, each with its own before/after row.
- A fix leaves the canonical output hash of every benchmark preset and seed unchanged (`scripts/hash.ts`).
  Otherwise it is a behaviour change, and it goes back to the orchestrator for an amendment.
- Prefer removing work (algorithm, index, early exit) over doing the same work faster.
- No new dependency without a DECISIONS entry with measured numbers.

Targets: §13 Performance as approved. The brief's "every preset < 10 s on the i3-4370 under Node" is reported, not enforced.

**Step P7 — plain lower-layer geometry in hot loops (H6).**  model: sonnet · parallel-ok: no · depends: Step P5 · from PERF-REPORT §7, 2026-12-04
Goal: hot geometry loops do not read coordinates through the read-only Proxy.
Files: packages/layers/src/planned/strategy.ts (where lower lots/edges are indexed for an attempt),
percees.ts / lots.ts call sites; core view.ts allowed if needed (implementation only, same contract).
Do: when an attempt builds its lot/edge indexes from `below`, store plain copies of the rings
(the same clone the strategy already makes for O, once per attempt) instead of view objects.
Done-check: hash unchanged on all 12 runs; `view.ts get` self time in a haussmann s0 profile
before/after; bench row planned total before/after.
Saving: up to 6.2 s on haussmann s0 (re-measure after P5, which removes most of those reads).

**Step P8 — Measure the re-attempts (E1, measurement only).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §6 E1, 2026-12-04
Goal: for every benchmark run, count the planned `attempt()` and town `withAttempts` runs.
Record what each costs and why each earlier attempt was rejected.
Files: packages/layers/src/planned/strategy.ts and the town attempt loop, bench/bench.ts, bench/README.md.
The loop gets probe marks and a logged rejection reason only, never anything in the model.
Do: per attempt, write a bench span (`attempt 1`, `attempt 2`) and the rejection reason to bench JSON.
A reason is a lot target miss with numbers, a refusal id or an invariant. Run the fast set; hand the slow-set commands back.
Add a short table to PERF-REPORT.md §6 E1: preset/seed, attempts, seconds per attempt, reason.
Done-check: hash unchanged on all 12 runs; the E1 table filled for the fast set, slow-set commands handed back. Any change of retry behaviour is out of scope (amendment, Alexey).

**CP-M3a3 — Third gallery review.** After M2 Steps 21–23 and Steps 21–25: the orchestrator runs the
full sweeps (M2 and M3a), records the M2 baseline, re-renders both galleries, and puts them, the
cover numbers and the §13 numbers to Alexey.

---

## Section 11 — Extensibility Notes

- Later: roadmap step 10 + W1 — rail and stations (M3b); step 11 — industry and docks (M3b), which
  takes the industry share (§7.2 step 5) and builds canals.
- `planCity` is the entry M4's FMG import will call once CityParams carries a year; until then
  `planSettlement` stays the CityParams path.
- More styles (Cerdà chamfered blocks, garden-city suburbs after 1900) are new `style` values with
  their own basis-field mix; the field module takes any weighted basis list.
- Capital density above 300 000 (stub `capital-density`): likely block-level detail (no lots) in
  far suburbs; needs an amendment.
- Bastion fortifications around baroque new towns: not modelled (§4).
- Other cultures add a `plannedProfile`; the module dispatches on culture id.

---

## Section 12 — Stack

Tier: low-bloat — same stack as M1/M2, no overrides (Alexey, 2026-11-24). TypeScript (strict,
erasable, ESM) in `packages/layers` and `packages/core/src/derive`, Node ≥ 22.18, `node:test`. The
only polygon library remains polygon-clipping, vendored (upstream 82b0ac2 + hang fixes, with a
step budget, C9) [M2 Amendment 14], through
`geom2/boolean.ts`.

---

## Section 13 — Success Criteria

**Concrete**
- `npm run check` passes on Node 22.23.5 and 26.
- Every §7.3 preset × seeds s0…s19: zero violations, with per-preset kind assertions (ring,
  avenues, perimeter lots, bridges or a logged reason, landmarks).
- Same input → identical output hash on Node 22 and 26 (one seed per preset).
- M2 presets' output hashes are unchanged by M3a code (5 seeds each), against the M2 baseline
  recorded by M2 amendment 12's last card. [Amendment 3]
- `planCity` refuses every out-of-range field and P > 300 000, naming the stub.
- Planned residential lots within ±10% of target for every sweep run; gross density of `E` within
  §8.2's band for the preset's year (median over the sweep); block shape, INV-P8 (no holes),
  built cover and INV-P6/P7 hold. [Amendments 3, 8] Patchwork orientation is reported per seed
  (Amendment 8). Ring-style presets: a ring when the old town is bursting, else none and the wall
  demolished with reason `planned-extension`; both cases are counted over the sweep and each must
  occur ≥ 1 time across the ring-style presets, or the sweep reports which never occurred.
  [Amendment 8]

**Performance** (median of 3, dev machine i3-4370, Node 26) [OVERRIDE IF NEEDED]
- `planCity` P 300 000, year 1900, capital: generate ≤ 120 s, peak RSS < 2.5 GB.
- `ring-city` (P 100 000): ≤ 60 s.
- Ctrl+C during the 300k generate exits within 1 s.
- One 20-seed sweep of all §7.3 presets at concurrency 3 finishes in ≤ 2 h (CP-M3a: the sweeps took
  most of 48 h) [OVERRIDE IF NEEDED]. [Amendment 1]

**Behavioural**
- Alexey accepts the CP-M3a gallery as recognisably 19th-century cities: a ring on the old wall,
  avenues continuing the gate roads, grids following the river, radial Paris-like and baroque
  Residenz variants.
- No test passes vacuously: each asserts the entity kinds it exercised.

---

## Section 14 — Fallback Policy

When this document does not address a situation, the building agent must:
1. Choose the most conservative behaviour consistent with the stated goals.
2. Add a `// ASSUMPTION:` comment explaining the decision.
3. Log it in `DECISIONS.md`: `` `[DATE] [M3a] DECISION: … ALTERNATIVE: … REASON: …` ``
4. Not halt for reversible decisions (tuning constants, algorithm details within a §6 step, module
   layout).
5. Halt and report to the orchestrator if an M1 or M2 contract (Section 0) would have to change, a
   §7 signature here would have to change, a new runtime dependency is needed, or a requested
   feature cannot be guaranteed by the §6 approach.
6. For robustness decisions apply the more defensive choice and flag it [OVERRIDE IF NEEDED].
7. [Amendment 8] Never make an invariant pass by deleting built land inside the settlement outline
   (blocks, lots, or the streets that serve them): fix the cause, re-lot, merge into a neighbour, or
   make it a garden or park lot. Removal is allowed only at `E`'s outer edge (pruning to the target),
   for unplottable slivers (C4 FR-32), for unserved street parts (§6.5 Served streets) and for graph
   pieces before lots exist (§6.4 Graph). If none of these fits, stop and report.

---

## Section 15 — Web Access Policy

**Search when:** checking a historical value marked [VERIFY] (tenement storeys, block sizes, wall
demolition dates, iron bridge spans; cite it in the `tuning.ts` comment), or the published
description of Chen et al. 2008 tensor-field street modelling.

**Do not search when:** implementing behaviour this document specifies; looking for code to copy
(algorithms only; never paste or translate MapGenerator code); choosing architecture.

**Decision test:** "Is there something specific I need that isn't in this document and that my
training data lacks or gets wrong?" If yes, search once. If no, don't.
