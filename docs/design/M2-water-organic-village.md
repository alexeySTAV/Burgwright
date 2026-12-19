# Burgwright M2 — Water, Organic Towns, Villages, Crossings — Design Document

**Produced by:** spec-to-design-doc-v3 (human + precursor path; interview 2026-11-14)
**Date:** 2026-11-14
**Status:** Approved by Alexey 2026-11-14 ("go ahead with M2 — once it's done, spawn an agent")
**Intended consumer:** AI agent (the M2 milestone agent)
**Precursor:** `docs/roadmap.md` Steps 5, 6, 7, 9
**Depends on:** `M1-headless-core.md` with amendments 1–3, all binding
**Amendments:** [1](M2-water-organic-village-amendment-1.md) (2026-11-18, approved, folded in); [2](M2-water-organic-village-amendment-2.md) (2026-11-19, town Shape thresholds, approved, folded in); [3](M2-water-organic-village-amendment-3.md) (2026-11-19, measured ORGANIC_MAX_POPULATION 80 000, approved 2026-11-20, folded in); [4](M2-water-organic-village-amendment-4.md) (2026-11-20, townscape: islands, culture profile, markets, wealth, civic; approved, folded in); [5](M2-water-organic-village-amendment-5.md) (2026-11-19, main-street spines to bridges, castle, off-market cathedral; approved, folded in); [6](M2-water-organic-village-amendment-6.md) (2026-11-19, wealth re-plots lots after selection; approved, folded in); [7](M2-water-organic-village-amendment-7.md) (2026-11-20, no river islands; streets and bridges serve houses; map legend; approved, folded in); [8](M2-water-organic-village-amendment-8.md) (2026-11-21, demand-driven bridges; streets need fronting houses; approved, folded in). [9](M2-water-organic-village-amendment-9.md) (2026-11-24, served streets by touching + stub removal; approved, folded in). [10](M2-water-organic-village-amendment-10.md) (2026-11-24, infill lots on connector streets; approved, folded in). [11](M2-water-organic-village-amendment-11.md) (2026-11-26, finer market search fallback, from CP-M3a; approved, folded in). Doc fixes 2026-11-18: FR-81 CLI example, FR-39 era routing via M1 amendment 4; 2026-11-19: §6.5.7 anchor/market/naming wording per Step 17b2; §6.5.5 re-plot runs and fallback per Step 17c3; 2026-11-20: §13 city/ward-city performance target 25 s (Alexey).; [12](M2-water-organic-village-amendment-12.md) (2026-11-28, CP-M3a2: clipper hang guard, despike/intersectConvex fixes, INV-L3 covered blocks, built-up cores; folded in); [13](M2-water-organic-village-amendment-13.md) (2026-11-28, neighbour-walk cap in the clipper guard, ratifies Step 21; approved, folded in); [14](M2-water-organic-village-amendment-14.md) (2026-11-29, vendor the fixed polygon-clipping build; approved, folded in) [15](M2-water-organic-village-amendment-15.md) (2026-11-30, FR-32 block = lots' reach, unplottable slivers cut out, approved, folded in); [16](M2-water-organic-village-amendment-16.md) (2026-12-01, §13 Shape on every major bank ≥ 20% of lot area, castle on its own bank; approved, folded in); [17](M2-water-organic-village-amendment-17.md) (2026-12-02, citadel-spine guard in served pruning; castle on its spine, confirms Step 23k; approved, folded in); [18](M2-water-organic-village-amendment-18.md) (2026-12-03, ratifies Steps 23u and 23v: hole-free yards, informal gardens by shared-boundary majority; approved, folded in); [19](M2-water-organic-village-amendment-19.md) (2026-12-04, CP-M3a3: no holes (INV-T1), tight walls with gardens, castle sites (INV-T2), organic.wards removed, unserved stubs, no-delete rule; approved, folded in); [20](M2-water-organic-village-amendment-20.md) (2026-12-04, land-first organic towns replace streets-first growth (spike spikes/M2/land-first); inspect tool; cards 28a–28h; approved, folded in); Doc fix 2026-12-04: fix cards 28e3, 28e3b, 28e3c, 28e3d, 28e4, 28e5 added to §10 (orchestrator, from the 28e2 3-seed sweeps; no contract change). Doc fix 2026-12-07: 28e5 split into 28e5a–28e5d; 2026-12-08: cards 28e5c1 (determinism) and 28e5c2 (ribbon robustness) (Alexey; rules.ts cover constants unchanged). [21](M2-water-organic-village-amendment-21.md) (2026-12-08, built-cover ranges 45–60% / 25–40% from measured historic cores; approved, folded in); [22](M2-water-organic-village-amendment-22.md) (2026-12-08, gallery cp4c: block conservation INV-T3, building Shape rule and lot merge, tracks need a destination, no class dip, cross/well placement, legend contrast, ratifications; cards 28o–28t; approved, folded in); [23](M2-water-organic-village-amendment-23.md) (2026-12-09, household plots and buildings from spike spikes/M2/buildings: series strip plots, households and amalgamation (re-plot retired), household buildings, cover 35–50% / 20–35%, bigger core blocks, wharf and through plots, shanty paths, ≥ 2 gates; cards 29a–29j; approved, folded in). Doc fix 2026-12-10: card 29b split into 29b1 (partition, from the first attempt's WIP) and 29b2 (tests, served pass, runtime, pins); card 29b3 (green share test follows §6.5.1 step 7: no lower bound); card 29e2 (performance review after 29e, measure only; Alexey); card 29b4 (core yard, INV-T1 holes from CI 48162921550); card 29b5 (no block without a street, from CI 48177208972). 29c–29j on hold for Amendment 24 (land-value field; Alexey 2026-12-10). [24](M2-water-organic-village-amendment-24.md) (2026-12-09, land-value field before plots: attractor sites, commercial/amenity field, rank, wealth and households per slot, planned wide plots, noxious trades, exchange; cards 30a, 30b, 29c1, 29c2, changed 29e, 29e2, 29h, 29i, 29j; approved, folded in). Doc fix 2026-12-09: card 29b6 (thin remainder slivers join their strip; from the 29b5 probe; Alexey option b). Doc fix 2026-12-09: §6.5.8 interface ratifies 30a (`outlineDepth`, source `id`, `onlyIfGoods` on A only, `role` tags for the street factor); 30b exports the module. Doc fix 2026-12-09: 30b split into 30b1 (finish the generator WIP) and 30b2 (tests, pins). Doc fix 2026-12-09: card 30b3 (site points on the grid; field-equality report; from 30b2). Doc fix 2026-12-09: card 29c1 adds provisional gate/bridgehead/quay sources to the 7b field (from 30b3). Doc fix 2026-12-09: card 29b7 (29b6 leftovers from CI 48190520869; runs after 29c1). Doc fix 2026-12-09: card 30c (land-value calibration for the rank bands; from 29c1); 29c2 depends on 30c. Doc fix 2026-12-09: 30c blocked (no in-range weights meet the river-town bands); card 30c1 applies its closest set provisionally, bands asserted on town only, pending Alexey; 29c2 depends on 30c1. Doc fix 2026-12-09: card 30d (new reds from CI 48201512160; after 29c2). Doc fix 2026-12-09: card 29g also fixes walled-town gate-cut crossings (from 30d). Doc fix 2026-12-09: card 30e (city s11 non-simple lot, CI 48218780215; after 29e). Doc fix 2026-12-09: card 30f (waterfront leftovers from 29e). Doc fix 2026-12-09: card 29f2 (infill and ribbons as series plots; 29f remainder). Doc fix 2026-12-09: card 30g (new reds from CI 48230654539; after 29f2). Doc fix 2026-12-09: card 30h (town s0 field C mismatch, from 29i). Doc fix 2026-12-09: cards 30j, 30k (gallery cp6 defects). [25](M2-water-organic-village-amendment-25.md) (2026-12-09, research fidelity: relative ranks, relative merchant gate, LV_RING_V 0.6, A tolerance 0.015, core depth 20–30 by rank, research widths and type-fits-frontage, built depth per rank, back courts, §13 Households restated; cards 30j1, 31a–31f; approved, folded in). Doc fix 2026-12-09: card 31b2 (hair tails, empty corners; from 30j1). Doc fix 2026-12-09: cards 30j2 (CI 48304027839 regressions) and 31a2 (A residual, from 31a); 31b depends on 31a2. Doc fix 2026-12-09: card 30j3 (30j2 leftovers); 31b2 takes exact welds of cut pieces. [26](M2-water-organic-village-amendment-26.md) (2026-12-09, merchants and inns from a rich-slot mix; card 31a3; approved, folded in). Doc fix 2026-12-09: rich slots 20%, mix 60/35/5, shares pooled over seeds (Alexey, from 31a3), card 31a4; 4 m plot floor ratified (31b); card 31b3 (block thickness for rank 1 depth); order 31a4 → 31b3 → 31b2. Doc fix 2026-12-09: card 31a5 (gap/noxGap back to hard asserts, field tuning; from 31a4, which used RICH_SLOT_PCT 0.25); 31c depends on 31a5. Doc fix 2026-12-09: card 30k2 (port-town quay edges, CI 48326444517) between 31b3 and 31b2; 31a5 also takes the landvalue.test hump/A-tolerance tests and city rank-1 location. [27](M2-water-organic-village-amendment-27.md) (2026-12-09, reserves and frontage from research docs/research/reserves-and-frontage.md: strip floor along mains, market area 0.9 m²/inh, optional back lane at 45–60 m, secondary markets 600–3 000 m², castle size/esplanade/siting, quay strip (ratifies 30k2); cards 32a–32c; approved, folded in). Doc fix 2026-12-10: 32b also takes 32a's market-front depth reds. [28](M2-water-organic-village-amendment-28.md) (2026-12-11, square corners from the streets: cut ends 75–105°, corner houses square to the owner frontage (L only within 90 ± 10°), corner measure along the owner frontage, INV-T2 measured from the esplanade edge with the esplanade drawn 15–30 m; cards 33a–33c, changed 31e; approved, folded in). [29](M2-water-organic-village-amendment-29.md) (2026-12-15, strategy review of the organic core layout and the rules engine; decided: plan-units spike, rules engine → roadmap OQ-6). Doc fix 2026-12-15: §4b added. [30](M2-water-organic-village-amendment-30.md) (2026-12-15, strategy review of the plan-units spike; decided: option 2 revised). [31](M2-water-organic-village-amendment-31.md) (2026-12-15, G-AP re-cut: f3c plots on a curved multi-route armature with invented local roads, pre-registered kill test; approved, folded in). [32](M2-water-organic-village-amendment-32.md) (2026-12-15, WFC fabric spike: edge CSP on a relaxed quad mesh; G-AP closed; option-3 kill route withdrawn; approved, folded in). [33](M2-water-organic-village-amendment-33.md) (2026-12-15, W2a vetoed: street-shape gate (kill item 7), field-aligned quad mesh, line continuation for streets and lanes; cards W2c0, W2c; approved, folded in). [34](M2-water-organic-village-amendment-34.md) (2026-12-15, strategy review after W2c: WFC closed; oracle spike O1 first, blind lineup decides, OSM fragments spike-only, authored/Claude-proposed skeleton as the agreed exit; approved, folded in). [35](M2-water-organic-village-amendment-35.md) (2026-12-15, strategy review after the O1 lineup failed on buildings: plot and building layer first on real streets, spike cards B0–B2, CP-A-M2-2; approved, folded in). [36](M2-water-organic-village-amendment-36.md) (2026-12-16, CP-A-M2-2: B1 accepted, B2 dropped, density follows the burgage cycle by era, S1 streets-under-B1 lineup and R1 research, CP-A-M2-3; approved, folded in); [37](M2-water-organic-village-amendment-37.md) (2026-12-16, CP-A-M2-3 failed: O2 on a 20-town catalogue with a held-out lineup pool, licence deferred; burgage module on a StreetInput seam, era phases by eye, market frontage first; cards C1, O2a–O2c, 34a–34c, G-era; CP-A-M2-4 + CP-G-M2-era; approved, folded in). [38](M2-water-organic-village-amendment-38.md) (2026-12-16, C1 re-run: q3 over all non-path streets, 6 more continental towns; approved, folded in). [39](M2-water-organic-village-amendment-39.md) (2026-12-16, C1: q3 report-only, stratified split; §6.5.9 rank breaks are the settlement's own quartiles, ±15% on an exemplar-sized fixture, ratifies 34a; approved, folded in). [40](M2-water-organic-village-amendment-40.md) (2026-12-16, strategy review after O2b, blind reviews A/B: O2 closed; plan-type skeletons spike K0–K2 + L1, CP-K-skel, controlled lineup CP-A-M2-4; R-ERA era-dated streets in StreetInput; cards 34d, 34e; 34b/34c readings ratified; approved, folded in). [41](M2-water-organic-village-amendment-41.md) (2026-12-16, strategy review after CP-K-skel failed, blind reviews A/B: skeletons closed; lineup repair X1, perceptual ablation X2, plot/access co-growth on real armatures Y0–Y3 (spikes/M2/cogrowth), CP-X + CP-A-cogrowth; fallback on kill: descope 3b; market as a widening; approved, folded in). [42](M2-water-organic-village-amendment-42.md) (2026-12-16, CP-X passed (outcome i): full-size windows (crop dropped), eye cues 1–5 pre-registered, degraded control at X2 step d, Y2 split into Y2a (buildings on the cadastre, fronted market and streets) and Y2b (operators, line noise, one tuning round); approved, folded in). [48](M2-water-organic-village-amendment-48.md) (2026-12-16, branch society-sim: CP-A-cogrowth killed, society simulation replaces the fabric approach; Julia spike spikes/M2/society (S-R1, S-R2, S-REF, S0–S2), CP-A-sim1; cogrowth closed, burgage module parked; approved, folded in). [49](M2-water-organic-village-amendment-49.md) (2026-12-17, CP-A-sim1 becomes an automatic gate G1–G5 (Alexey can't judge stage 1 by eye), no placement rule on top of the sim, diagnosis card S3; approved, folded in). [50](M2-water-organic-village-amendment-50.md) (2026-12-17, strategy review after S3 (architecture), blind reviews A/B: terrain + co-evolving routes and market, gate v2, wave 2 cards S4, S-DEM, S5, S6a, S6b, S7; approved, folded in). [51](M2-water-organic-village-amendment-51.md) (2026-12-17, S5 kill: terrain as cost, actor desire and view amenity, not as locator; S-R3; G2 without cap exemption; approved, folded in). [52](M2-water-organic-village-amendment-52.md) (2026-12-17, market follows trade not footfall; G1b report-only; plausibility gates G6a–c; cards S7b, S8a, S8b; approved, folded in); [53](M2-water-organic-village-amendment-53.md) (2026-12-17, society gate fixed, flood and founding switches; approved, folded in); [54](M2-water-organic-village-amendment-54.md) (2026-12-17, outline (c) mechanisms + calibrate-then-validate protocol, gate v4; approved, folded in); [57](M2-water-organic-village-amendment-57.md) (2026-12-18, rent per band before the budget binds (S10e2 changed), sup_k ledger row, York local; approved, folded in); [58](M2-water-organic-village-amendment-58.md) (2026-12-18, [safety] switch, founding diagnostic S10g2, long runs on CI (S-CI, ci-runner), S10h split into S10h1/S10h2; approved, folded in); [59](M2-water-organic-village-amendment-59.md) (2026-12-18, charter-bound market: [charter] switch, S-R5 research, S10m1/S10m2, S10h1 changed; approved, folded in); [60](M2-water-organic-village-amendment-60.md) (2026-12-20, strategy review after gate v4: seat before market, gate v5, dated fixed assets, wave 3 S11a–S11f; approved, folded in).

Read `AGENTS.md` first. M1's contracts (§7, §8 of the M1 doc) are not repeated here. This doc only
adds to them, through the M1 registries.

---

## Consumed contracts (restated from M1 — the M2 agent does not read the M1 doc)

Restated verbatim from `M1-headless-core.md` with amendments 1–4 folded, as of 2026-11-18. If any of
this turns out wrong or incomplete, report it; do not go and read the M1 doc.

**Public surface.** `@burgwright/core` (index), `@burgwright/core/geom` (types, quantize, basic,
predicates, `SpatialGrid`, clip), `@burgwright/core/math` (det.ts: `sin cos tan asin acos atan atan2
exp log pow hypot` — the only allowed trig). Every `register*` function takes an optional trailing
`reg?: Registries`. The CLI applies `packages/cli/src/plugins.ts` (array of `(reg) => void`) at startup.

**Determinism.** `streamFor(seed, ...path)` / `ctx.rng(...path)`; a stream depends only on (seed,
path). Layer streams are rooted at `[settlementSeed, layer.seedKey]`. Coordinates are quantized to
0.1 m when they enter the model. detlint forbids `Math.random`, `Date.now`, `new Date`,
`performance.now`, `crypto.*` random, and direct transcendental `Math.*`, in `packages/*/src` except
cli. Iteration order must be defined (sorted keys / ids).

**Strategies, presets, generation (M1 §7.3):**
```ts
interface LayerStrategy {
  id: string;                    // "base.empty", "test.hamlet", later "organic.wards", ...
  version: number;
  kind: string;                  // the layer kind it produces ("base", "village", "organic", ...)
  params: ParamSpec;
  generate(ctx: LayerContext): LayerOutput;
}
interface LayerContext {
  layer: Layer;                  // includes params, seed, generation
  below: ReadonlyModel;          // frozen view of all lower layers (with demolitions applied so far)
  frame: Rect;
  rng(...path: (string | number)[]): Rng;   // rooted at [settlementSeed, layer.seedKey]
  ids: IdAllocator;
  signal?: AbortSignal;          // strategies check it between phases
  log: Logger;
}
interface LayerOutput {
  entities: Partial<{ [K in EntityKind]: EntityOf<K>[] }>;   // ids from ctx.ids, layer = ctx.layer.id
  terrain?: Terrain;             // only the bottom layer may set terrain
  demolish: { kind: EntityKind; id: Id; reason: string }[];
}
// generate(ctx) may instead return { refuse: { message: string } } — an expected failure (spec not
// satisfiable); generate()/layer.regenerate turn it into a `strategy-failed` refusal naming the
// strategy. Throwing stays a programmer error. [Amendment 3 C5]
interface Preset {
  id: string; summary: string;
  frame: Rect;                   // default frame; may be overridden by GenerateInput
  layers: { id: LayerId; kind: string; strategy: string; params: Json;
            era?: { from: number; to?: number }; culture?: string }[];
}

function registerStrategy(s: LayerStrategy): void;
function registerPreset(p: Preset): void;
interface Registries {
  strategies: Map<string, LayerStrategy>; presets: Map<string, Preset>;
  operations: Map<string, OperationDef>; invariants: Map<string, Invariant>;
  migrations: MigrationRegistry;
}
function createRegistries(): Registries;     // empty, for isolated tests
const defaultRegistries: Registries;         // what the register* functions write to
class StrategyError extends Error { code: string; strategy: string; entity?: { kind: EntityKind; id: Id } }
function generate(input: GenerateInput, opts?: GenerateOptions): GenerateResult;
interface GenerateInput { preset: string; seed: string; params?: { [layerId: string]: Json };
                          name?: string; frame?: Rect;
                          era?: { [layerId: string]: { from: number; to?: number } } }
// era overrides the preset's era for the named layers (1000..1950, to ≥ from); unknown layer or
// out-of-range → invalid-params. Strategies read ctx.layer.era. [Amendment 4]
interface GenerateOptions { logger?: Logger; signal?: AbortSignal; registries?: Registries }
type GenerateResult = { ok: true; model: Settlement; violations: Violation[] }
                    | { ok: false; refusals: Refusal[] };   // unknown preset, bad params, aborted
```

**Buildings.** `deriveBuildings(model, lotId, opts?: { logger?: Logger }): BuildingShape[]`
(`[]` for unknown/demolished lots); `interface BuildingShape { lot: Id; footprint: Polygon;
storeys?: number; use?: string; id?: Id }`; stream `[seed, "buildings", lotId]`; dispatches on
`lot.use`. M2 owns its implementation in core `derive/` (FR-03).

**Invariants (M1 §7.5).** `interface Invariant { id; summary; kinds: EntityKind[]; check(model,
scope: "all" | { ids, bbox }): Violation[] }`; `registerInvariant(inv, reg?)`; scoped and full
modes must find the same violations involving changed entities. M1's built-ins:

| id | rule |
|----|------|
| INV-01 | Every reference resolves to an existing entity of the right kind. References point only to the same or a lower layer, except demolition markers. |
| INV-02 | All geometry lies inside the frame. |
| INV-03 | Polygons are simple, with ≥ 3 distinct vertices, area > 1 m², and the outer ring counter-clockwise with holes clockwise. Polylines have ≥ 2 distinct points. |
| INV-04 | No protected entity is demolished. |
| INV-05 | No lot, building, landmark point, street edge or rail edge enters the **interior** of a water body's area (touching the boundary is allowed — quays, banks). Exception: an edge with a `crossing` must enter the interior of the water body named in `crossing.over`, and no other water body; both its end nodes lie outside every water interior; and its crossing type must be allowed for that water type (§8.4). |
| INV-06 | Every lot's boundary comes within `FRONTAGE_TOLERANCE_M` (1.0 m [VERIFY]) of the carriageway edge of its `frontage` street edge — the edge's `path` offset by `widthM / 2`; i.e. some lot-boundary point lies within `widthM / 2 + FRONTAGE_TOLERANCE_M` of the path. |
| INV-07 | The non-demolished street graph is connected; edges of every crossing type, ferries included, count as connections. Isolated components are allowed only when they touch the frame edge (they represent roads leaving the map). |
| INV-08 | Each street edge's `path` starts at its `from` node and ends at its `to` node (exact after quantization). The same holds for rail edges. Both end nodes of a street edge with `crossing.type` `ford` or `ferry` have `type: "landing"`, and every `landing` node is an end of at least one ford or ferry edge (bridge ends may, but need not, be `bridgeHead`). [Amendment 2] |

Crossing rules (M1 §8.4): `interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id }`; a
ford only over a `river` and `widthM` ≥ `FORD_MIN_WIDTH_M` (2); ferry and bridge over any water type;
an edge without a crossing never enters water; a `quay` never has a crossing.
Rebinding (M1 §8.6): per-kind `REBIND_TOLERANCE_M[kind]` in `core/src/ops/rebind.ts` (M2 tunes the
values, FR-83). `FRONTAGE_TOLERANCE_M` = 1.0.

**Model (M1 §8.1–8.4):**

#### C.8.1 Frame and geometry
- The frame is a rectangle `{ minX, minY, maxX, maxY }` in metres. x points east and y points north,
  so the frame's own y axis runs up; renderers flip it. The default frame for presets is centred on
  the origin. Each side must be > 0 and ≤ 24 000.
- `Vec = [number, number]`, quantized to 0.1 m (10 cm grid; see DECISIONS.md). `Ring = Vec[]` is implicitly closed, with no
  repeated last point. `Polygon = { outer: Ring; holes?: Ring[] }`. `Polyline = Vec[]`.
- `Rect = { minX, minY, maxX, maxY }`.

#### C.8.2 Top level

```ts
interface Settlement {
  format: "burgwright.settlement";
  schemaVersion: 1;
  name: string;
  seed: string;
  preset: string;
  frame: Rect;
  culture?: string;
  meta: {
    core: string;                              // @burgwright/core version that generated it
    source?: { kind: "cityParams-v1"; fragment: string };   // reserved for M4
  };
  revision: number;                            // 0 after generate
  layers: Layer[];                             // bottom → top; index 0 is the base layer
  terrain: Terrain | null;
  water: Record<Id, WaterBody>;
  districts: Record<Id, District>;
  streetNodes: Record<Id, StreetNode>;
  streetEdges: Record<Id, StreetEdge>;
  blocks: Record<Id, Block>;
  lots: Record<Id, Lot>;
  buildings: Record<Id, Building>;             // stored (edited) buildings only
  landmarks: Record<Id, Landmark>;
  walls: Record<Id, Wall>;
  gates: Record<Id, Gate>;
  railNodes: Record<Id, RailNode>;
  railEdges: Record<Id, RailEdge>;
  stations: Record<Id, Station>;
  edits: EditRecord[];                         // sorted by seq
  nextEditSeq: number;
}
type EntityKind = "water" | "districts" | "streetNodes" | "streetEdges" | "blocks" | "lots"
  | "buildings" | "landmarks" | "walls" | "gates" | "railNodes" | "railEdges" | "stations";
```

#### C.8.3 Layers and ids

```ts
type LayerId = string;          // ^[a-z][a-z0-9-]{0,31}$, unique; e.g. "base", "village", "planned"
interface Layer {
  id: LayerId;
  kind: string;                 // registry-checked open string
  strategy: { id: string; version: number };
  params: Json;
  seed?: string;                // per-layer seed override (set by layer.regenerate)
  generation: number;           // 0 at generate; +1 on every regeneration
  era?: { from: number; to?: number };   // calendar years, 1000..1950
  culture?: string;
  locked: boolean;
}
```

- **Generated ids** are `<layerId>.<generation>.<prefix><n>`. `n` is a base-36 counter per
  (layer, generation, prefix), assigned in the strategy's deterministic creation order.
- **Edit-created ids** are `e<seq>.<prefix><n>`. They are kept across replay (§7.1.4).
- Prefixes: `wa` water, `d` district, `sn` streetNode, `se` streetEdge, `b` block, `l` lot, `h` building,
  `m` landmark, `wl` wall, `g` gate, `rn` railNode, `re` railEdge, `st` station. No prefix is the start
  of another prefix; the validator refuses an id whose prefix does not match its kind.
- Because the generation counter is part of the id, an id from a superseded generation can never
  silently bind to a different entity. Consumers treat ids as opaque.

#### C.8.4 Entities

Common fields for all entities:
```ts
interface EntityBase {
  id: Id; layer: LayerId; origin: "generated" | "edit";
  name?: string; protected?: true; demolishedBy?: LayerId; tags?: Record<string, string>;
}
```

| Kind | Specific fields |
|------|-----------------|
| `Terrain` (not an entity) | `{ cellM: number; origin: Vec; cols: number; rows: number; heights: number[] }`. Heights are row-major, in metres, quantized to 0.1. |
| `WaterBody` | `type: "sea" \| "river" \| "lake" \| "canal" \| "basin" \| "pond"`; `area: Polygon[]`; `centreline?: Polyline` (rivers and canals; its direction is the flow direction); `widthM?: number` |
| `District` | `area: Polygon`; `use: string` (open, e.g. `core`, `residential`, `market`, `industrial`, `docks`, `farmland`); `wealth?: number` (0..1) |
| `StreetNode` | `at: Vec`; `type?: "junction" \| "end" \| "gate" \| "bridgeHead" \| "landing" \| "frameEdge"` (`landing`: bank end of a ford or ferry) |
| `StreetEdge` | `from: Id`; `to: Id`; `class: "path" \| "lane" \| "street" \| "avenue" \| "boulevard" \| "highway" \| "quay"` (`quay`: waterside street along a bank; lots may front it; never has a `crossing`); `path: Polyline`; `widthM: number`; `crossing?: Crossing` |
| `Block` | `area: Polygon`; `district?: Id` |
| `Lot` | `area: Polygon`; `block: Id`; `frontage: Id` (street edge); `use: string` (open, e.g. `residential`, `commercial`, `religious`, `civic`, `industrial`, `agricultural`, `open`, `yard`); `buildings: "derived" \| "stored"`; `density: number` (0..1); `storeys?: number` |
| `Building` | `lot: Id`; `footprint: Polygon`; `storeys?: number`; `use?: string` |
| `Landmark` | `type: string` (open, e.g. `chapel`, `church`, `cathedral`, `market`, `townhall`, `castle`, `well`, `monument`); `at: Vec`; `footprint?: Polygon`; `lot: Id \| null` |
| `Wall` | `path: Polyline`; `closed: boolean`; `type: "palisade" \| "wall" \| "bastioned"` |
| `Gate` | `wall: Id`; `at: Vec`; `street?: Id` |
| `RailNode` | `at: Vec`; `type: "end" \| "junction" \| "buffer" \| "frameEdge"` |
| `RailEdge` | `from: Id`; `to: Id`; `class: "main" \| "branch" \| "siding" \| "yard" \| "tram"`; `path: Polyline`; `crossing?: Crossing` (v1 validator accepts only `type: "bridge"` on rail edges; M3 may widen) |
| `Station` | `type: "halt" \| "through" \| "terminus" \| "goods"`; `at: Vec`; `footprint?: Polygon`; `railNodes: Id[]` |

```ts
interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id /* water body */ }
```
A **ford** may only cross a `river` and needs `widthM` ≥ 2 [VERIFY]; a **ferry** may cross any water
type (its `path` is the ferry route); a **bridge** may cross any water type. An edge without a
`crossing` never enters water.

Kinds that M1 strategies do not populate (districts, blocks other than the hamlet's, walls, gates,
rail, stations) are still fully typed and validated. M2 and M3 rely on them. Adding a field later is
an amendment to this doc plus a migration if the field is required.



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

### Water and terrain (Step 5)
- FR-10 [REQUIRED] — Strategy `base.water` (kind `base`) takes `WaterSpec` (§7.2) and produces
  `Terrain`, water bodies (`sea`, `river`, `lake`, `basin`) and no other entities.
- FR-11 [REQUIRED] — Rivers: any number, each entering at a frame edge. A river exits at another
  edge, at the coast, into a lake, or by joining another river (a confluence). Width tapers: a tributary is narrower than the river it joins.
- FR-12 [REQUIRED] — Coast: one sea body on the side given by `dir`, with shape `straight`, `bay` or
  `headland`. Lakes are basins of given radius. A harbour basin is cut into land next to its parent
  water.
- FR-13 [REQUIRED] — Terrain is a height map whose cell size is clamped to between 4 and 60 m, with
  noise relief (`flat`/`rolling`/`hilly`). Carved valleys make every river centreline
  non-increasing in height downstream. Sea cells are below 0 and land is above it.
- FR-14 [REQUIRED] — If a requested feature cannot be placed after 8 deterministic attempts
  (attempt index in the stream path), the strategy refuses (amendment 3 C5) and names the feature.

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

### Shared settlement machinery
- FR-30 [REQUIRED] — Approach routing: entry points on non-sea frame edges, spaced at least 60°
  apart, routed by A* over the terrain grid (§6.3).
- FR-31 [REQUIRED] — Crossings (Step 9): site selection and type choice per §6.4. Bridges are
  demand-driven and budgeted (§6.4) [Amendment 8]. Ford and ferry ends are `landing` nodes.
- FR-32 [REQUIRED] — Blocks come from the faces of the planarized street graph, clipped by water and the
  frame; a block is the part of its face within reach of its lots (COVER_REACH_M) plus the land they
  enclose, and a face holding no lot is no block. [Amendment 15] Lots come from block subdivision along frontage: strips perpendicular to the frontage edge. In
  organic towns there is no interior remainder: every piece of a block belongs to a street-fronting
  plot (§6.5.1 step 8) [Amendment 23]; elsewhere an interior remainder becomes `yard`/`open` lots, each
  with a valid `frontage`. A `yard`/`open` lot has no
  holes: a remainder that winds round strips is first cut into hole-free pieces, each then a yard or freed
  land under the rules below. [Amendment 18] Blocks stay
covered (INV-L3): any step that removes lots from a kept block (pruning, served-street passes,
amalgamation, dropped slivers) gives the freed land to an adjacent lot of the same block that shares
its frontage, or, failing that, makes it a `yard` lot tagged `garden=1` (tagged `informal=1` when informal lots hold more than half of the
boundary it shares, > 1 m each, with lots; its single neighbour decides only when it shares none
[Amendment 18]); a block left with no lot
is removed (and its streets per the served rule) only when it lies outside the town outline (§8.1);
inside the outline it becomes `yard` lots tagged `garden=1, orchard=1`, cut per its frontages like any
remainder. [Amendments 12, 19] Freed land no lot can take (mean width under COVER_THIN_M, 0.75 m, or a merge that would overlap
another lot or not be simple) is cut out of the block, splitting it if needed, and becomes street or
open margin. [Amendment 15] Blocks come from the recursive split of §6.5.1 step 6, so no block exceeds its maximum depth [Amendment 20]. In organic towns lots are cut as series plots (§6.5.1 step 8) and are not re-plotted; wealth picks
  the household type and amalgamation (§6.5.5) [Amendment 23]. The depth rule is unchanged. In organic towns every block is fully partitioned into lots (§6.5.1 step 8); the garden, orchard and freed-land rules above remain as safety rules for the later passes [Amendment 20].
- FR-33 [REQUIRED] — Walls: the `none | wall | auto` param. The default is `none`; `auto` (population
  ≥ `WALLS_AUTO_POPULATION`) applies only when requested. The wall line is a smooth ring
  tight around the **core**: the footprint polygon (§6.5.1 step 3) [Amendment 20], offset outward 15 m, simplified to 8–40 vertices, no interior angle under
  100°, inward noise ≤ 5% of the radius so it is not a perfect polygon. It may be concave; it is not
  the convex hull. It never follows suburb arms. [Amendments 1, 19] Land inside the wall that no lot
  holds after lot selection (between the outermost lots and the wall, or a face with no lot) becomes
  `yard` lots tagged `garden=1, orchard=1` (orchards and kitchen gardens; `orchard=1` marks intra-mural
  land a later planned layer may build over; doc fix from M3a Amendment 8), so INV-T1 holds inside the wall. It is open at
  water, so `Wall.closed` is false when it ends at the bank. Every street that crosses the wall line
  crosses at a `Gate`; lanes that would cross it elsewhere are cut back. [Amendment 23] A walled town
  has at least 2 gates. Every field main (§6.5.1 step 4) runs out to the wall and has a gate there,
  even when its track beyond the outline is cut back under the tracks rule. The gate stands at the
  wall, and the street does not continue past it unless a track or route does.
- FR-34 [REQUIRED] — Citadel (optional): a `castle` landmark with a footprint and its own closed
  `Wall` tagged `role=citadel`. [Amendment 19] Its site follows layer param `castleSite`
  (`auto | edge | central`, default `auto`; `auto` draws `central` with probability
  `CASTLE_CENTRAL_SHARE` (0.5 [VERIFY]) from stream `[seed, layer, "castle"]`, else `edge`):
  - `edge`: on high ground near the edge of the footprint, which is forced to include it (§6.5.1 step 3) [Amendment 20], or inside the walls if
    `citadelInside`, on the side the core grows toward. The town reaches it (INV-T2).
    [Amendment 27] (RF R14, §5) Its centroid lies 0.4–1.0 × R_core from the market and its outer
    edge reaches the outline (or the wall line, as a wall corner where the wall turns), never
    inside the core with town on all sides.
  - **Size** [Amendment 27]: castle with baileys 0.5–2 ha for P < 5 000, 1.5–6 ha above (RF: Lincoln
    bailey 2.4 ha, 5.6 ha with ditches). On the town side an open esplanade 15–30 m wide, drawn
    per castle from stream `[seed, layer, "esplanade", castleId]` (`ESPLANADE_MIN_M`–`ESPLANADE_MAX_M`;
    RF R14, inferred from Lincoln, medium confidence) [Amendment 28] (`yard`
    lot tagged `esplanade=1`, part of the castle reserve) separates it from the first plots;
    INV-T1 holds (a 30 m band leaves an empty disk ≤ 15 m < `HOLE_MAX_R_M`).
  - `central` (castle-town): the citadel is reserved first, at the best high ground within
    0.25 × R_core of the approach-route minimum (§6.5.1 step 2); the main market is then sited on
    the castle's approach axis, its plaza polygon 100–250 m from the castle gate [Amendment 27, RF
    R14; was within 30 m], on the side facing the most approach routes; the street between them is
    a main. The envelope is centred on the castle–market pair. `citadelInside` is implied.
    If no high-ground candidate admits a valid plaza at that distance, the site falls back to
    `edge` (logged at INFO).
  - In both, INV-T1 holds around the castle: it never stands in empty land.
- FR-35 [REQUIRED] — Markets and worship [Amendment 4]. The main market (plaza) is an `open` lot with
  a `market` landmark (§6.5.1 step 2). Secondary markets [Amendment 27]: `extraMarkets =
  clamp(floor((P − 3 000) / MARKET_EXTRA_POPULATION), 0, 5)` with `MARKET_EXTRA_POPULATION`
  2 000 [VERIFY] (RF R15: Nördlingen 4, Rothenburg 3, Salisbury 3 at P 6 000–10 000), each an
  `open` lot of 600–3 000 m² (median ~1 500) with a `market` landmark tagged
  `goods=<g>`, sited and reserved before the split per §6.5.4 [Amendment 24]. Worship comes from the culture profile (§6.8): a principal place of
  worship at the main market; a major one at P ≥ `CATHEDRAL_POPULATION`; minor ones at about one per
  `PARISH_POPULATION`. Landmark `type` and `name` come from the profile.
- FR-36 [REQUIRED] — Quays: for ports, `quay` street edges along the bank near the market, with
  length scaled by population and lots fronting them. If a harbour basin exists, quays line its
  landward sides. Quay frontage takes its street rank from the land-value field like any
  frontage (§6.5.1 step 8) [Amendment 24]; quay edges are `quay` attractors and the quay head
  (§6.5.1 step 5b) is the commercial peak of a port. Wharf plots and through plots follow §6.5.1 step 8 (Waterfront). [Amendment 23]
- FR-37 [REQUIRED] — Shantytown (optional): small irregular lots along approach roads, starting just
  outside the envelope [Amendment 2], as district `shanty`, lots with tag `informal=1`, at `SHANTY_SHARE` of population.
  [Amendment 23] An informal lot fronts a street or a `path` (a footway of ≥ 1.5 m, `StreetEdge`
  class `path`). Its frontage is 4–6 m, with no module rule, and its household is `cottage`.
  No informal lot is without a street or path.
- FR-38 [REQUIRED] — Districts for every settlement: polygons that hug the built-up area (the union of
  their lots, closed by +8 m / −4 m offsets), never road corridors or empty land, with `use`
  from `core`, `market`, `castle`, `suburb`, `waterfront`, `shanty`, `green`, `farmstead`,
  `religious`. Each connected component of a union is its own district.
- FR-39 [REQUIRED] — Everything M2 generates carries an `era` on its layer: default
  `{from: 1100, to: 1800}`, overridable through `GenerateInput.era` (M1 amendment 4), which the planner fills from
  `SettlementRequest.era`.
- FR-41 [REQUIRED] — Wealth [Amendment 4] (§6.5.5): every town lot carries tag `wealth=<0.00–1.00>`;
  every town district gets `District.wealth` = mean of its lots. Wealth comes from the land-value
  field at the plot's slot, before the plot is cut (FR-45) [Amendment 24], and drives the
  household type, the planned wide plots (§6.5.5) and `lot.storeys`. Villages: no wealth tags
  (unchanged).
- FR-42 [REQUIRED] — Civic buildings [Amendment 4] (§6.5.6): the culture profile's civic set is
  placed by population, year, site and preconditions, each as a `civic` (or `religious`) lot with a landmark
  and footprint. Site points are fixed before the split and claimed after the partition, and
  they act as land-value attractors (§6.5.8) [Amendment 24].
- FR-43 [REQUIRED] — Culture profiles [Amendment 4] (§6.8): param `culture` (town and village
  layers; default `western-european`). An unknown culture is refused (`invalid-params`, message lists
  the known profiles).
- FR-44 [REQUIRED] — Main-street spines [Amendment 5] (§6.5.7): in both town strategies, every
  bridge, the citadel and an off-market major place of worship are joined to the main market by
  main streets, named from the culture profile.

- FR-45 [REQUIRED] — Land-value field [Amendment 24] (§6.5.8): town layers build a commercial
  field C and an amenity field A from registered attractor sites, before plots. Street rank,
  wealth, household and plot width follow from it (§6.5.1 step 8, §6.5.5). Every attractor
  source entity carries tag `attractor=<type>`. `landValueFromModel` rebuilds the field from the
  model. Villages have no field.
### Building derivation
- FR-40 [REQUIRED] — Building derivation (§6.6). Town lots tagged `household=<type>` [Amendment 23]
  get the household's buildings:
  - a street range on the full frontage, with a pend or passage where the type has one;
  - an attached rear wing, then outbuildings, and an open tail;
  - an L corner house on a corner plot;
  - merchant houses and inns on amalgamated plots, courtyard houses on the largest.

  Lots without a `household` tag keep the earlier cases:
  - narrow lots get row houses with optional rear wings, wide lots get detached houses;
  - `agricultural` lots get farmsteads (house, barn and sheds in L, U, parallel or courtyard
    layouts);
  - rich lots get merchant and courtyard houses [Amendment 4].

  There are no buildings on `open` and `yard` lots, or on lots covered by a landmark footprint.

### Town strategies (Step 6)
- FR-50 [REQUIRED] — `organic.streets` (kind `organic`) implements §6.5.1 (land-first since Amendment 20). It has its own seed-gallery review checkpoint (CP-M2a).
- FR-51 — removed by Amendment 19 (`organic.wards` and its presets are deleted; CP-M3a3 found its
  output unacceptable).

### Village strategy (Step 7)
- FR-60 [REQUIRED] — `village.forms` (kind `village`) implements the forms `hamlet`, `street`,
  `cluster`, `green`, `scattered` and `auto` (§6.5.3). The green form creates a `green` district and a
  `pond` water body in the village layer.
- FR-61 [REQUIRED] — Fields and farmland are **not** generated (deferred by Alexey). A request with
  `farms: true` is accepted and recorded as tag `farms=requested` on the village/organic layer's
  params echo, with one INFO log line. Nothing is drawn.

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
- FR-86 [REQUIRED] — INV-L1/L2 no longer exempt `test.*` layers (M1 amendment 4 fixed test.hamlet).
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

### 6.2 Water synthesis (`base.water`)
Order of operations, each with its own stream:
1. **Frame grid.** `cellM = clamp(side / 200, 4, 60)`. The grid covers the frame.
2. **Coastline**, if a coast is requested. A polyline crosses the frame perpendicular to `dir`, at
   `coverage` of the frame from the sea-side edge. It is built by recursive midpoint displacement:
   amplitude 8% of its length, decaying by 0.55 per level, at least 6 levels. `bay` bends it landward
   at the centre and `headland` seaward. The sea polygon is the part of the frame beyond it.
3. **Lakes.** A noisy circle of `radiusM`, using a radial value-noise perturbation of ±15%.
4. **River centrelines**, in dependency order (a river that joins another is placed after it):
   - Entry is at the frame edge in direction `enter`, ± jitter. The target is the exit edge, coast,
     lake, or a join point on the parent's centreline within the central 60% of the frame.
   - The centreline is a straight line plus perpendicular offsets from 1-D value noise (meander
     amplitude about 2.5 × width, wavelength about 12 × width), then 3 Chaikin passes.
   - It is rejected and re-drawn (next attempt) if it self-intersects, crosses another river except
     at its own join, or leaves the frame.
5. **River polygons.** Each centreline is buffered by `width/2`, with width tapering linearly from
   0.6× at entry to 1× at the mouth, or 0.8× at the join.
   At a confluence the tributary polygon overlaps the parent; both bodies carry tag `joins=<other id>`.
6. **Harbour basin.** A rectangle of default `sizeM` 120×60 [VERIFY] (scaled by √(population/5000)
   when known through the planner), placed on the land side of the parent water, nearest the frame
   centre. Its long side lies along the bank, and it extends inland by its short side. It is a
   `basin` body tagged `joins=<parent>`.
7. **Terrain.**
   - Relief is fBm value noise (3 octaves, amplitude 3/15/50 m for flat/rolling/hilly).
   - Plus a coastal ramp (−4 m at the coastline falling to −10 m at the sea-side edge, rising inland
     to the noise).
   - Then valleys: within 4 river widths of a centreline, heights blend down to a river profile that
     is strictly decreasing from entry to mouth (total fall about 0.5–3 m per km).
   - Lakes and basins are flattened to their water level.
   - Water cells end up below the surrounding land.
8. **Emit.** Water bodies with `centreline` (rivers) and `widthM`, then `Terrain` with heights
   quantized to 0.1 m.

### 6.3 Approach routing
If the caller gives `roads` (§7.1), they fix the entries: each entry is where a ray from the frame
centre in direction `dir` meets the frame edge, jittered by ≤ 2% of the side. If that point is sea,
it moves along the edge to the nearest land within 15% of the side; otherwise the request is refused,
naming the road. The road's `class` maps to edge classes (highway → `highway` outside / `street`
inside; road → `street`; track → `lane`/`path`) and its `name` names its approach edges. Given roads
replace the generated ones entirely; `approaches` is then ignored. Without `roads`, generated entries
use random directions with a minimum separation of 50° and are re-drawn when they form a symmetric
fan (FR-84). [Amendment 1]

- The number of approaches is the `approaches` param (default 2 + (hub ? 2 : 0) + 1 per river not
  already crossed; at most 6).
- Entry points lie on frame edges that are not sea, spread at least 60° apart as seen from the frame
  centre. A road may follow a river valley.
- A* runs on the terrain grid with 8-neighbour moves. Cost = length × (1 + 40·slope²) [VERIFY]. Water
  cells are impassable except through crossing corridors chosen by §6.4.
- Ties are broken by cell index. The resulting path is simplified (RDP, 2 m), smoothed (2 Chaikin
  passes) and re-checked against water.
- Approach edges are class `highway` outside the built area and `street` inside it.
- **No class dip** [Amendment 22]: walking an approach route from its frame entry to the plaza, the
  class sequence is `highway` then `street` (or the given road's classes, §6.3); no `path` or `lane`
  piece sits between two higher-class pieces of the same route. A crossing edge on a route takes the
  route's class at that point. A lower-class piece found there is promoted, not rerouted.

### 6.4 Crossings (Step 9)
- **Where.** When the straight line from an entry to the centre crosses a water body, search the bank
  within ±`CROSSING_SEARCH_M` (default 3 × width, at least 150 m) of the crossing point. Pick the site
  with the minimum water width, measured perpendicular to the centreline. Ties go to the site nearer
  the centre.
All constants live in one `BRIDGE_PARAMS` object in `tuning.ts`, every value [VERIFY] (source:
`docs/research/medieval-bridges.md`, written without web access). [Amendment 8]
- **Water classes** by width `w` at the site: minor < 8 m (cost 0), small 8–30 m (1), medium
  30–100 m (4), large 100–300 m (10), great > 300 m or a tidal estuary (30). Invariant: cost is
  non-decreasing in `w`, and the class is taken at the site.
- **Minor bridges.** Wherever a street crosses a minor watercourse inside the built area, a bridge
  with span `w + 2` m is placed, with no population gate, no budget and no spacing rule. A moat
  gets one bridge per gate. Invariant: no street crosses water without a crossing edge.
- **Demands.** A major (non-minor) crossing exists only for a demand, and the demand is stored as
  tag `demand=through|straddle|district` on the crossing edge.
  - `through`: an approach road crosses the river within 800 m of the settlement edge.
    Approach crossings within 400 m of each other merge into one demand, with the roads bent to
    the shared site.
  - `straddle`: both banks are built, the smaller bank holds ≥ 600 people, and no bridge lies
    within 250 m of that bank's main-street axis.
  - `district`: a built district across the water holds ≥ 1 200 people and is reached by no other
    demand.
  There is no "fill up to a cap" step, and `bridgeCap` is removed.
- **First bridge.** The first demand becomes a bridge if P ≥ `popMin(class)`: small 300, medium
  2 000 (800 on a trunk road), large 8 000 (4 000 on a trunk road), great 30 000 (capital only).
  Material is timber if `w` < 20 m or P < 3 000, otherwise stone (tag `material`). Below
  `popMin` the fallback applies.
- **Further bridges** come from a budget of P / 3 000 points. Each costs its class cost × monopoly
  (1 for small and medium, 2 for large, 3 for great). Demands are served by descending
  population-served / cost, while all of these hold:
  (a) the demand is not yet served; a `through` demand must lie > 1 000 m along the river from
  every existing bridge;
  (b) spacing along the centreline to every other bridge is ≥ max(200, 4w) m, or ≥ 120 m on small
  rivers;
  (c) the budget is enough;
  (d) a second bridge on a large river needs P ≥ 15 000.
- **Navigation.** If a quay or port is generated on a river, no bridge lies downstream of the port
  head. The lowest bridge above it is tagged `drawSpan=1`.
- **Fallbacks.** Every unbuilt demand becomes exactly one of:
  - a ford, if `w` ≤ 30 m, the river isn't tidal and the route is at most regional;
  - a pontoon (`crossing.type` `bridge` with tag `pontoon=1`), if `w` > 100 m, the route is a trunk
    road and P ≥ 15 000;
  - a ferry otherwise.
  The reason is logged at DEBUG: `popMin`, `budget`, `spacing` or `navigation`.
- **Site within a demand.** Sites within 300 m of the demand's ideal point are scored:
  `−w/w_min − 0.5·d_main/100 + 0.5·on_route + 0.3·near_castle_or_market`, where `d_main` is the
  distance to the main-street axis. A crossing never moves more than 300 m off its route's natural
  line just to save span. Each bridge has a street at both ends, and a gate at the bridgehead if the
  town is walled.
- **Internal bridges** (`straddle`/`district`, no approach road) also need a kept lot within
  `BRIDGE_LOT_REACH` (120 m, i.e. the bridgehead stub plus one lot depth) of each end, after lot
  selection. If not, the bridge is removed, its demand falls back, and the street pruning runs again.
- The town strategy uses these rules. [Amendment 19]
  Villages use them too: a village of ≥ 300 people may now bridge a small river.
- **Geometry.** A ford or ferry edge runs straight across the water. Ford `widthM` equals the road
  width (≥ 2), and both ends are `landing` nodes on the bank. Bridge ends may be `bridgeHead`.

### 6.5 Strategies

#### 6.5.1 `organic.streets` — land-first [Amendment 20]
1. **Plan.** The size model gives the target lot count N and the growth radius R (from the built-area
   estimate).
2. **Market site.** [Amendment 19] With `castleSite` resolved to `central`, the citadel is reserved
   first and the market is sited at its gate per FR-34; the rule below applies otherwise. Choose the point that minimizes the sum of distances to the approach routes,
   subject to slope < 5%, dry land, at least 30 m from water, and (for ports) at most 150 m from a
   quayable bank. If no grid point qualifies, a second pass searches the same extent on a grid of
   step ≤ 50 m; the first pass is unchanged, so every output that found a market before is identical.
   [Amendment 11] Reserve the plaza polygon (a convex shape of clamp(0.9·P, 1 500, 12 000) m²,
   step 7 [Amendment 27]) and the citadel footprint.
3. **Footprint** [Amendment 20].
   - **Target area.** A_core is the built-area estimate (§8.2) of the core's share of lots: 1 minus
     the suburb share minus the shanty share.
   - **Growth.** Grow the footprint from the plaza on a `FOOTPRINT_CELL_M` (8 m) raster by cheapest
     path. Cell cost is 1 + value noise from stream `[seed, layer, "footprint"]`, lowered within
     40 m of an approach route, so growth leans along the roads.
     - Land steeper than 12% is excluded.
     - Water cells cost `WATER_COST` (2.5) and are never part of the footprint. Growth may continue
       past them onto another bank.
     - Stop when the footprint area reaches A_core (±1%).
   - **Castle.** A citadel footprint (FR-34) is forced in; its cells are seeds of the growth.
   - **Quay strip** [Amendment 27; ratifies Step 30k2]. For ports, the footprint is widened by
     `QUAY_STRIP_M` (32 m [VERIFY]: one rank 1 plot depth aim) along every quay, minus water, before
     mains, split and blocks. Invariant: every quay edge fronts at least one block, so FR-36's
     wharf and through plots exist on every seed.
   - **Clean-up.** Fill holes in the result. Its largest connected piece per bank is kept, and
     pieces under `MIN_PIECE_SHARE` (5%) of A_core are dropped and their area regrown.
   - **Outline.** Trace the boundary and smooth it with Chaikin, 2 rounds. The **footprint
     polygon** is the town outline of §8.1.
   - **Renamed terms.** The footprint replaces the old envelope. Everywhere else in this doc,
     "envelope" means the footprint, and `R_core = √(A_core/π)`.

4. **Main streets** [Amendment 20].
   - **Approach mains.** Each approach route is routed from the point where it enters the
     footprint to the plaza, by A* on the raster with slope and water costs. A main that crosses
     water becomes a crossing demand (§6.4).
   - **Bridge mains.** Every footprint piece on another bank that no main reaches gets its own
     bridge main, so it is never streetless.
   - **Field mains.** Field roads are added from the outline to the plaza until there are
     `MAINS_TOWN` (4) mains for P < 20 000, or `MAINS_CITY` (7) above. Each leaves the outline in
     the largest angular gap between existing mains.
   - **Plaza cap.** At most `MARKET_MAINS_MAX` (5) mains end on the plaza. The others end on a main
     at least `MARKET_ROW_M` (50 m [Amendment 27]) from it.
   - **Tracks** [Amendment 22]. A path exists because people walk it to somewhere. A field main
     continues outside the outline as a track (class `path`) of 100–200 m only if it ends at a
     destination: a village or farm lot (fields, when a fields layer exists, §11). An approach
     route or the frame is not a destination. Otherwise the track is cut back to the outline, so no
     path leads into nowhere and none runs to the frame.
   - **Spines.** Main-street spines (§6.5.7) are added after step 6.

5. **Walls, gates, citadel, quays, crossings** (FR-31…36). The wall ring follows FR-33, drawn from
   the footprint.

5b. **Attractor sites** [Amendment 24]. After walls, gates, quays and crossings, and before the
   split, every attractor that is a site (§6.5.8 registry, column "placed in") is fixed. All
   sites lie on mains, quays or the plaza boundary, because no other street exists yet.
   - **Secondary markets** (§6.5.4): each reserves an irregular convex polygon of 600–3 000 m²
     [Amendment 27] (scaled by P like the plaza), fronting a main at its site, 40–420 m from the
     main market (RF §7). The split treats it like the plaza.
   - **Civic sites** (§6.5.6): each civic rule that fires gets a site point on a frontage of its
     site kind. Points are ≥ 25 m apart. Nothing is reserved yet; the point is claimed after the
     partition (step 10).
   - **Noxious trades** (§6.8 `noxious`): each kind that fires gets a site point: on the
     downstream bank where the river leaves the town outline (within 80 m inside it, on the
     frontage of the nearest main or quay), or, without a river or for `site: gate`, on the
     street just inside a gate (unwalled: where an approach enters the footprint). Kinds of one
     town may share a site area; their points are ≥ 30 m apart.
   - **Quay head** (ports): the street node where the main street nearest the market meets a
     quay.
   - Every source entity gets the tag `attractor=<type>` (§8.1) when it is emitted, so
     `landValueFromModel` (§6.5.8) finds it. A site that finds no place is skipped and logged at
     INFO, as a civic rule is today.

   - **Strip floor** [Amendment 27] (RF §6.1, R4–R5: blocks along main streets are median 65 m
     thick, P25 43 m). Wherever plots will front a main (role `main`/spine) or the plaza, the land
     between that frontage and the next street, reserve edge, wall corridor or outline, measured
     along the frontage normal, is ≥ `STRIP_MIN_M` (45 m; aim 55–90 m). Every reserve placed from
     step 2 on (back lane, secondary markets, churchyards, parks, the castle ring lane) either
     fronts the main itself or keeps its edge ≥ `STRIP_MIN_M` from the main's frontage; a site that
     cannot is moved along its candidate list, and logged at INFO when none fits.
6. **Blocks: recursive split** [Amendment 20].
   - **What gets split.** The footprint minus streets, water, plaza, secondary-market reserves (step 5b) and reserves
     (step 7) forms cells. Each cell larger than its maximum block area, or longer than its maximum block length,
     is split by a new street.
   - **Density gradient.** Let g = smoothstep of d / R_core over the range 0.3 → 0.95, with d the
     distance to the plaza. Max block area runs `BLOCK_AREA_CORE` (8 000 m² [VERIFY], Amendment 23; was 5 500) →
     `BLOCK_AREA_EDGE` (26 000 m²). Max block length runs 150 → 250 m, and half-width 30 → 45 m
     [VERIFY; Amendment 25; was 40 → 54]. Invariant these serve: the median core plot depth (§6.5.1
     step 8) is 20–30 m (BR §4.2: D 20–30 in dense cores, blocks 40–60 m). Tune the constants, not
     the band. Coupling: block width ≈ 2 × median D, so `BLOCK_AREA_CORE` ÷ the core block length
     must stay ≥ 40 m. Each cell gets a size
     factor of 0.7–1.4 from stream `[seed, layer, "split", cellId]`.
   - **Direction.** A cut follows an orientation field, then its perpendicular. The field is smooth
     noise blended with the direction to the plaza and the tangent of the nearest main.
   - **Choosing a cut.** Candidates are scored on:
     - ending on a street at both ends, in T-junctions;
     - staying at least `JUNCTION_SPACING_M` (20 m) from other junctions;
     - square ends [Amendment 28]: at each end the cut meets the street it lands on at
       `CUT_ANGLE_MIN_DEG`–(180 − `CUT_ANGLE_MIN_DEG`) (75–105°), measured on the cut's straight end
       segment (the bend profile keeps ends straight). A candidate outside the band is rejected, not
       penalised; within the band, closeness to 90° still scores. If none of the best four passes, the
       next candidates are tried; a cell with no passing candidate stays unsplit, except the
       oversize last resort (a cell over 1.4 × its max area), which takes the candidate closest to 90°
       and counts it in the progress report. Streets followed the plots: the lane leaves the frontage
       square, so block corners on cuts are near-square. Mains, approach routes, the plaza edge and
       quays keep their own angles (§6.6 Corner house handles their oblique corners);
     - leaving every piece with street frontage. A cut that leaves a piece with none is rejected,
       and the next of the best four is tried.
     - **Strip floor** [Amendment 27]: a cut that would leave a piece fronting a main or the plaza
       thinner than `STRIP_MIN_M` is rejected (not penalised), like a cut that leaves a piece with no
       frontage; this replaces Step 31b3's `MAIN_THIN_PENALTY` term.
     - **Thickness** [Amendment 23]: in the core (g < 0.6), a cut that leaves a piece thinner than
       2 × `PLOT_DEPTH_MIN_M` (20 m [Amendment 25; was 25]) between opposite frontages is heavily penalised. A piece is
       measured by the depth of its largest inscribed strip perpendicular to its longest frontage.
       Such a piece is allowed only when no candidate among the best four avoids it. A cell that is
       already thinner is not split across its thin direction.
   - **Through cuts.** `THROUGH_CUT_SHARE` (0.08) of cuts continue across the street they land on
     (the continuation meets the square-ends band too [Amendment 28]),
     giving 4-way crosses. No junction has degree ≥ 5.
   - **Bends.** Lanes bend by up to ±16% of their length plus a wiggle; streets by up to ±6%. The
     bend profile keeps the ends straight.
   - **Classes.** A cut of ≥ 90 m at split depth ≤ 4 is a `street`; otherwise it is a `lane`. There
     are no paths inside the outline.
   - **Edge lanes.** A lane that would reach the outline stops one plot depth (30 m [VERIFY], Amendment 23) inside it. The
     rest of its line becomes a plot boundary.

7. **Reserves** [Amendment 20]. Reserves are placed before plots and count toward A_core.
   - **Market plaza** [Amendment 27]. An irregular convex polygon of clamp(0.9·P, 1 500, 12 000) m²
     (RF R7: organic towns 0.5–1.6 m² per inhabitant, median 0.9; Alnwick 2 068 m² at ~3 000,
     Salisbury 7 978 at ~7 000, Freiburg 14 678 at ~9 000). Larger towns get more and bigger
     secondary markets (§6.5.4), not one giant square; the 36 000–40 000 m² Rynek squares belong to
     planned founding-charter towns (roadmap OQ-8 / M3a), not to organic growth.
   - **Market rows** [Amendment 27] (RF R1–R3). Plots fronting the plaza are 30–45 m deep, never
     under 25 m. A back lane runs behind them only where it can lie 45–60 m from the plaza edge
     (`MARKET_ROW_M` 50 m, the band's target; was 30 m in this doc and 60 m in code); otherwise
     there is no back lane, and the next street lies about two plot depths away (New Salisbury
     "lacked the back lanes"; plots reached through passages). The strip floor (step 5b) applies.
     - **Market-ring corners** [doc fix 2026-12-10, Alexey]. In the cells between the plaza and the
       back lane (or the next street), a plaza/main corner is owned by one corner plot that takes both
       frontages and the corner itself; the plots beside it on the main and on the plaza run full
       depth to the back lane or the block's back. There are no corner-bisector wedges in these
       cells: the step 8 bisector rule does not apply here. The corner plot's depth is measured from
       its owner frontage and counts toward the market-front minimum (≥ 25 m).
   - **Churchyards.** Each churchyard is one piece: either a whole small block, or an octagon cut
     from a block on its street side. It never lies across the outline.
   - **Parks.** 1–6 parks, each a whole small block of 1 200–5 500 m², at least 250 m apart.
   - **Gardens** [Amendment 23]. There are no garden-belt lots. A plot's back is its own garden
     tail (step 8). Parks take at most `GREEN_SHARE`'s upper bound (8%) of the footprint, and there is
     no lower bound. `GARDEN_BELT_M` and `GARDEN_BELT_FRAC` are removed.
   - **Holes rule.** Every green is labelled, and its empty-disk radius is at most `HOLE_MAX_R_M`.

   - **Thin strips** [Amendment 27]. After reserves, any piece fronting a main or the plaza that is
     still thinner than `STRIP_MERGE_M` (35 m) is merged with the block behind it across the lesser
     street: that street edge is removed, or kept as a `path` passage (no plots front it) when the
     served pass's connectivity guard needs it. Never across a main, spine, approach route, bridge,
     quay or an edge tagged `attractor`. A piece of 35–45 m takes one row: its plots run from the
     main to the street behind (no opposite series), keeping their rank. Invariant: no plot
     fronting a main or the plaza lies in a piece thinner than 35 m **whose back is a lesser
     street**; counted per seed [doc fix 2026-12-10, Alexey]. Pieces whose back is another main,
     the citadel or a wall are reported, not asserted: wedges between mains are prevented by the
     **mains spacing** rule (two mains that are not meeting at a junction run no closer than
     `STRIP_MIN_M` along more than `STRIP_MIN_M` of their length; a later main that would, is
     rerouted or joins the earlier one, in `mains.ts`), and the plaza–citadel distance belongs to
     the castle placement (Step 32c).
7b. **Land-value field** [Amendment 24]. Build the §6.5.8 field from the sources placed so far
   (steps 2, 5, 5b, 7) and the footprint outline. It runs once per calibration pass, and the last
   pass's field is kept for steps 9–10.

8. **Plots: series strips** [Amendment 23; replaces the Amendment 20 partition]. Idea source: Conzen,
   *Alnwick* (1960), plot series and burgage plots; spike `spikes/M2/buildings` (it3).
   - **Street rank** [Amendment 24; Amendment 25: relative thresholds]. Each slot gets a rank from
     its frontage value V (§6.5.8) and its edge class, against two thresholds computed per town and
     per calibration pass:
     - **Frontage samples.** After step 7b, sample V every 1 m along every block frontage inside the
       town outline (street, lane, quay and plaza edges; both sides of an edge are separate frontage).
       Each sample weighs 1 m.
     - `V1` = the V above which the samples of plaza, `street`-class-or-wider and quay frontage,
       plaza first, then highest V first, make up `RANK1_SHARE` (0.14) of all frontage inside the
       outline. `V4` = the V below which the lowest samples make up `RANK4_SHARE` (0.17) of it.
       Ties are broken by sample order (edge id, then arc length), so both are deterministic.
     - 1: plaza frontage, or a `street`-class-or-wider or quay edge with V ≥ `V1`;
     - 2: any other `street`-class-or-wider or quay edge with V ≥ `V4`;
     - 3: a `lane` with V ≥ `V4`;
     - 4: V < `V4`, suburb ribbons, and edges outside the outline.

     `RANK1_V` and `RANK4_V` are removed. Shanty plots are rank 4 and `informal=1`. A series takes
     the rank of its first slot for its module draw. Each plot's `rank` tag is its own slot's rank.
     Invariants: rank 1 is 14% ± 3 points and rank 4 is 17% ± 3 points of the frontage length inside
     the outline (Alexey 2026-12-09: midpoints of the old 8–20% and 10–25% bands); all rank 1
     frontage lies within 0.6 R_core of the `market-main` or `quay-head` source; ≥ 80% of rank 4
     frontage inside the outline lies beyond 0.6 R_core. The two shares are constants by decision,
     not tuning knobs; if a location invariant fails, tune the field (§6.5.8), not the shares.
   - **Series.** A plot series is one street side of one block, ended at bends over 13° and at block
     corners. Each series draws a module m from stream `[seed, layer, "series", blockId, sideIdx]`:
     ranks 1–2 in [4.5, 6.5] m, ranks 3–4 in [3.6, 5] m [VERIFY; Amendment 25; was [6, 10] for all].
   - **Plot widths** [Amendment 25; supersedes the 2026-12-08 6–10 m rule]. Each plot is m × a
     fraction drawn from {0.5: 6, 0.75: 8, 1: 33, 1.25: 16, 1.5: 18, 1.75: 15, 2: 4} (Conzen,
     *Alnwick* Table I, raw frequencies 0.5a–1.75a renormalised to 96, plus BR's 2a at 4),
     restricted to the fractions whose width fits the slot's household frontage range (below), and
     clamped to [3.5, 14] m. The last plot absorbs the remainder within that range, or the series
     re-spreads its widths evenly.
     - A series shorter than 3.5 m is no series: its frontage joins the corner plot next to it.
     - Ordinary household plots are drawn ≥ `PLOT_W_FORMAL_MIN_M` (4 m) wide where the type's
       range allows; 3.5 m remains the clamp for remainders (ratifies Step 31b: at 3.5 m, 6–8% fell
       under 4 m and broke the 4–12 m invariant).
     - Informal plots: 4–6 m, no module.
     - Invariant (BR §2 rank table; tune the modules, not the bands): median plot width rank 1
       6–7.5 m, rank 2 5.5–7.5, ranks 3–4 4.5–6 m; ≥ 95% of non-amalgamated, non-corner formal
       plots 4–12 m wide.
   - **Type fits frontage** [Amendment 25] (BR §3). The household is drawn first (§6.5.5), then the
     plot width is drawn within its type's frontage range: cottage 3.3–5.5, row-house 3.3–6.5,
     shop-house 5–9, workshop 4.5–8, smithy 4.5–7, hall-house 7–10 m (merchant and inn: their
     planned ranges). If the series' remaining length cannot take the type's minimum, the slot
     redraws once among types that fit, then takes `row-house` or `cottage`.
   - **Strips.** A plot is a convex strip from its frontage piece back into the block.
     - Each side line runs along the street normal at its boundary point. The local normal is used on
       curves, relaxed until neighbouring side lines differ by ≤ 8°.
     - A plot's two sides stay within 15° of parallel. Past that the series ends, and the rest is a
       corner or residual plot.
     - Plots are exact polygons: strips are clipped to the block (minus reserves) with the geom2
       boolean gateway, and there is no raster.
     - Neighbouring plots share identical vertices on their common side. Snap shared edges after
       quantisation, so orphan and overlap area are 0 to 0.1 m² per block. INV-L1/L2/L3 hold by
       construction.
   - **Depth.**
     - A strip runs back until it meets the strips of the opposite series. A point belongs to the
       plot with the smallest d ÷ `DEPTH_AIM_M[rank]`, with d the distance to its street line
       [Amendment 25; was plain d]: the mid-line between opposite series shifts toward the
       lower-rank side, so a main-street plot backing onto a lane is the deeper one. The weighted
       bisector decides at block corners.
     - `DEPTH_AIM_M` by rank 1–4: 37, 32, 22, 22 m [VERIFY]. Depth is capped at
       `PLOT_DEPTH_MAX_M` by rank: 45, 40, 30, 30 m [Amendment 25; was 40 → 60 along g]. Land beyond
       the cap is remainder (below).
     - Invariant (BR §2, §4.2; tune `DEPTH_AIM_M` and the block constants, not the bands): median
       core plot depth 20–30 m; median by rank 1: 30–45, 2: 25–40, 3–4: 15–30 m.
     - Where the block is narrower than two plot depths, both sides shrink to the mid-line.
     - A strip is shortened where its converging sides narrow it below 60% of its frontage.
   - **Corners** (RESEARCH §4.1). Where two series meet at a block corner, the corner plot takes both
     frontages, cut by the corner bisector, not by a wedge.
     - It is tagged `corner=<second frontage edge id>`. Its `frontage` is the higher-rank edge (ties:
       the longer frontage).
     - The tag follows the final geometry (Alexey 2026-12-11): after every merge, remainder share
       and yard conversion, the plot whose frontage reaches a block corner (its end within 5 m of
       the other street) carries `corner=`, so the Corner house (§6.6) anchors there.
     - Two touching plots of different series that are both shallow (mean depth < 6.5 m), or a
       shallow plot and its touching neighbour, merge into one corner plot. The owner is the higher
       rank, then the longer front.
   - **V and triangular blocks** (RESEARCH §4 rule 7). Where a block's sides converge past 15°, the
     apex is one residual plot fronting both streets: a corner plot, or the garden of the corner
     plot when it is under 6 m deep. Apexes are never a scatter of small plots.
   - **Remainders.** Land no strip reaches is split among the plots whose backs touch it, never given
     whole to one. This covers corner triangles behind strips, an irregular middle, and land beyond
     the depth cap. Each point goes to the plot whose back line is nearest. A remainder never takes
     street frontage from a strip.
     Remainder land beyond the depth cap that touches a lane, street, wall-side street or the town
     wall corridor becomes a croft plot (rank 4, `household=cottage`) fronting it, when it is at least
     6 m wide there. Otherwise it is split as above.
   - **Waterfront** [C7].
     - Wharf plots: plots fronting a quay are rank 1–2 per FR-36. Their household is drawn from the
       wharf mix (§6.6: merchant house, warehouse, shop house).
     - Through plots: a block lying between a street and a quay, with depth ≤ `THROUGH_DEPTH_FACTOR`
       (1) × the street side's depth cap [Amendment 25; at 2 every quay block became through plots
       and no wharf plots were left (29e)],
       is cut as one series of through plots. Each runs from the street to the quay, with `frontage`
       on the street and tag `back=<quay edge id>`, and gets a warehouse at its quay end (§6.6).
     - Plots never front a bank without a quay. Land between plots and an unquayed bank stays the
       plots' tail.
   - **No parcels without a street.** Every plot touches a street, lane, quay or, if informal, a path.
     There are no `yard` or `open` interior lots in organic towns. `yard` lots remain only for the
     safety rules (FR-32, FR-33 orchards inside the wall, and unbuildable gardens of §6.6).
   - **Households** [Amendment 24]. The series walk draws each slot's wealth and household before
     it cuts the plot (§6.5.5). The plot's width then follows the household: a module plot
     (above) for ordinary types, a planned wide plot for merchant houses and inns.

9. **Calibration, ribbons, served pass** [Amendment 20].
   - **Calibration.** The lot count is set by the footprint area, never by removing lots. Run steps
     3–8 once, then rescale A_core by target ÷ count, bracketing and bisecting for up to
     `CALIB_PASSES` (6) passes; the result must be within ±5% of N, inside FR-21's ±10% band.
     The lot count is counted in FR-21 base-plot equivalents, and A_core starts scaled by
     `LF_COUNT_BIAS` (1.05). Suburb ribbons flex only within their normal range. [Amendment 22,
     ratifies 28d/28e]
   - **Suburb ribbons.** Suburbs are short ribbons of plots along approach routes just outside the
     outline. They take `RIBBON_SHARE` (0.05, ≤ `SUBURB_SHARE`) of the lot budget, and each arm is
     at most 0.5 × R_core long.
   - **Block conservation** [Amendment 22]. Every block cell that leaves step 6 (after reserves,
     step 7) ends in the model as lots of its planned use. No later stage (partition, quantize,
     green-hole capping, repair, assembly) may drop it, and none may back-fill its land as `yard`
     or `orchard` lots or leave it in district `none`. The garden rules (FR-32 interior remainders,
     FR-33 intra-mural land, Amendment 18 informal gardens) apply only to land that was never a
     planned block. Measured per layer: the area of step-6 blocks ≥ 200 m² that ends without
     non-yard lots is 0, and no lot inside the town outline has district `none`.
   - **Served pass.** The served-street rules below run unchanged, as a safety pass, once: after the
     last calibration pass and the plot partition (step 8), never inside the calibration loop. Nothing
     loops between street removal and plot cutting [Amendment 23]. They are expected to find almost
     nothing. They never remove an edge or node tagged `attractor` [Amendment 24]. They never remove a quay of ≥ `QUAY_KEEP_M` (60 m) for lack of frontage [Amendment 27; ratifies Step 30k2]. A lot is never removed to fix an invariant (the no-delete
     rule of Amendment 19). The rules, kept verbatim from the streets-first text:

     [Amendment 12] Then remove streets that serve no lots [Amendment 7]. A non-approach street edge is
   served if at least one kept lot that carries derived buildings touches its carriageway, or a
   landmark / special site stands on it (open, yard and market lots don't count unless a landmark
   stands on them). The castle stands on the citadel spine's edges at the spine's anchor node
   (§6.5.7). [Amendment 17] [Amendments 8, 9] Edges that fail are removed, dead ends first and repeatedly.
   An edge is kept anyway only if removing it would disconnect, from the market, a node that touches a
   served edge, a landmark, a gate or an approach route (INV-07) [Amendment 19]; an unserved part
   that would only cut off unserved edges and bare nodes is removed whole, so no lane or street
   chunk leads into empty land, or if it lies on the citadel's spine (§6.5.7) and removing it
   would leave the citadel's anchor with no path of `street`-class-or-wider edges to the main
   market [Amendment 17]; either is logged at DEBUG. [Amendment 9] Such an unserved link (never a
   guarded citadel-spine edge [Amendment 17]) may instead be removed together with a dead-end stub of at most `STUB_EDGES` (2) edges that only it
   connects, dropping the stub's lots, within a per-town budget of `STUB_LOT_SHARE` (3%) of lots
   and never taking the lot count below the ±10% band of N. [Amendment 10] **Infill.** Every
   non-approach street edge still unserved after that (kept by the connectivity guard) gets infill
   lots along it: both sides, cut as step 8 series plots of the edge's rank (strips, rank module, households per §6.5.5)
   [Amendment 23], skipping strips that overlap water (incl. the 3 m bank clearance), the plaza, walls, a
   special site or an existing lot. Infill lots get households and derived buildings like any plot (Step 19b3, Amendment 23). An edge where no lot fits (too short, water- or wall-lined), or where infill
   would take the lot count above the ±10% band of N, stays a logged connectivity exception. Main streets
   and spines get no exemption beyond this (the citadel-spine guard is part of the guard, so its
   edges still get infill); approach routes are kept. Town bridges are then
   checked per §6.4. [Amendments 5, 7]
   - **Bridges.** Town bridges are then checked per §6.4.
10. **Claims, landmarks, districts, shantytown** (FR-35, FR-37, FR-38, FR-42), in that order
    [Amendment 24]. Wealth and households are already set per slot (step 8, §6.5.5), and
    secondary markets are already reserves (step 5b). Claims:
    - each civic site point takes the 1–3 plots whose frontage lies within 15 m of it, merged
      (§6.5.6);
    - each noxious site point takes the 2–6 plots whose frontage midpoint lies within 40 m of
      it. They become `household=workshop`, tag `trade=<kind>`, with the kind's landmark
      (`lot` = the nearest plot) at the site point.
    - A claim never takes a plot already claimed, a merchant or inn plot, or a corner plot of
      another claim. Claimed plots keep their field wealth.

#### 6.5.2 `organic.wards` — Watabou-style cells (ideas from TownGeneratorOS)
Removed by Amendment 19. The code, its presets (`ward-town`, `ward-city`) and its tests are deleted;
PROVENANCE keeps a line that the idea source (TownGeneratorOS wards) is no longer used.

#### 6.5.3 `village.forms`
All village lots are `agricultural`, except the church lot (`religious`), the green (`open`) and
cottages (`residential`).
- **hamlet.** 2–5 farmstead lots at a crossroads or along a road. No church. A wayside `cross`
  stands at the crossroads [Amendment 22].
- **Cross / well placement** [Amendment 22]: the hamlet `cross` and the village `well` (`lot: null`)
  stand on dry land on a street carriageway verge, the green, or an `open` lot, at least 2 m from any
  building footprint and outside every non-open lot. Search outward from the focus up to 30 m; if no
  point qualifies, the landmark is omitted (logged at DEBUG).
- **street.**
  - One through road, routed along the river valley at +2 m above the river profile and 60–150 m
    from the bank if a river exists, otherwise along a contour.
  - Contiguous farm lots on both sides, with frontage 20–40 m and depth 60–120 m.
  - A church midway if P ≥ `VILLAGE_CHURCH_POPULATION` (150 [VERIFY]).
- **cluster.** [Amendment 1]
  - 2–4 roads (given or generated per §6.3, with unequal angles) meet at a junction.
  - The farms form a **compact knot** around the junction: within radius
    r_k = √(N · meanLotArea / (π · 0.6)), served by irregular lanes (depth 2) that loop where they can.
  - Road arms carry at most 25% of the farms and extend at most 1.0 × r_k beyond the knot.
  - The church sits at or next to the junction.
- **green.**
  - The road splits around a green, 200–600 m by 50–150 m, scaled by P [VERIFY]. Shape: spindle
    (60%), triangular (20%) or irregular four-sided (20%) [Amendment 1]. Its outline is irregular:
    boundary noise of 10–20% of the half-width, ends of unequal sharpness, never two clean arcs.
  - Lots face the ring road around it.
  - A pond (probability 0.6) of 20–60 m (a `pond` water body) sits off-centre on the green, with an
    irregular outline (radial noise ±25%), never a circle. [Amendment 1]
  - The church stands on the green or at one end of it.
- **scattered.**
  - Farmsteads spaced 150–400 m apart along `path` tracks, branching from 1–2 roads.
  - An optional hamlet core.
- **auto.**
  - Population < 40 → hamlet.
  - Otherwise, a river or a valley (mean slope across the frame > 6%) → street.
  - Otherwise choose by the `form` stream:
    - P < 120: scattered 30%, cluster 40%, green 30%;
    - P ≥ 120: cluster 50%, green 30%, street 20%.

The village church's `type` and name come from the culture profile's `village` worship rank.
[Amendment 4]

#### 6.5.4 Secondary markets [Amendment 4]
- Count per FR-35. Candidate sites, in order: the waterfront (river or quay bank, ≤ 150 m from water)
  for `fish` if the town has water; just inside a gate (walled) or where an approach road enters the
  envelope (unwalled) for `cattle`, `hay`, `corn`, cycling through the profile's goods list; never
  within `MARKET_SPACING_M` of another market (40 m apart at least, RF §7; 250 m until
  Amendment 27 [VERIFY]: aim ≥ 120 m where the footprint allows).
- Each is sited in §6.5.1 step 5b, before the split [Amendment 24]. It reserves a polygon of
  600–3 000 m² [Amendment 27] fronting a main, which becomes one `open` lot with a `market` landmark (tags
  `goods`, `attractor=market-secondary`) and a name from the profile (e.g. "Fish Market",
  "Haymarket"). Candidate sites are as above, on mains: the waterfront main or quay nearest the
  bank for `fish`, the main just inside a gate (or where an approach enters the footprint) for
  the others.

#### 6.5.5 Wealth [Amendment 4]
- [Amendment 24; replaces the distance formula] For a slot with frontage point p on edge e:
  `w = W(p)` from the land-value field (§6.5.8, `frontage(p, e).W`), plus noise ±0.05 from stream
  `[seed, layer, "wealth", blockId, sideIdx, slotIdx]` (infill and ribbon slots: the edge id in
  place of blockId), clamped to [0, 1]. Suburb lots: `min(w × 0.6, 0.5)`. Shanty lots:
  `min(w, 0.1)`. Quantized to 0.01. The plot's `wealth` tag is its slot's w; an amalgamated plot
  takes its first slot's w.
- **Households** [Amendment 23; Amendment 24: per slot]. The series walk takes the slots of a
  series in order. For each slot it evaluates w and the rank (§6.5.1 step 8) at the slot's
  frontage point, one module along from the previous plot's end. It then draws the household from
  stream `[seed, layer, "household", blockId, sideIdx, slotIdx]` (infill and ribbons: the edge id
  in place of blockId), weighted by rank (table below), with these adjustments:
  - **Rich slots** [Amendment 26; replaces Amendment 25's gate]. `W_merchant` is the
    (1 − `RICH_SLOT_PCT`) quantile (`RICH_SLOT_PCT` 0.20 [VERIFY; Alexey 2026-12-09, from 31a3]) of W over the rank 1–2 frontage
    samples (§6.5.1 step 8; W per sample from the field, no noise). A rank 1–2 slot with
    w ≥ `W_merchant` is rich and draws its household from the **rich mix**: merchant 60, inn 35,
    shop-house 5 [VERIFY]. Every other slot draws from the rank table below with merchant and inn
    weights set to 0. Wharf plots keep the wharf mix (§6.6), ungated. `WEALTH_MERCHANT` stays for
    lots without a `household` tag (§6.6). Invariant (§13 Wealth): merchants 3–8%, inns 1.5–5% of
    town households, pooled over the seeds of a run (a town has ~25 rich draws, ±0.4 points of
    noise per seed); tune `RICH_SLOT_PCT` (0.15–0.25) and the rich mix, never the rank table;
    expected shares ≈ (rank 1–2 share of household slots) × `RICH_SLOT_PCT` × mix weight.
  - inns and shop houses are weighted ×2 on corner plots;
  - `smithy` is weighted ×2 within 60 m of a gate or where an approach enters the footprint.

  | rank | shop-house | row-house | workshop | cottage | merchant | inn | smithy | hall-house |
  |---|---|---|---|---|---|---|---|---|
  | 1 | 50 | 12 | 8 | 2 | 12 | 4 | 0 | 5 |
  | 2 | 30 | 28 | 20 | 8 | 4 | 4 | 4 | 0 |
  | 3 | 12 | 40 | 15 | 25 | 0 | 0 | 2 | 0 |
  | 4 | 0 | 15 | 10 | 70 | 0 | 0 | 0 | 0 |

  (Spike weights [VERIFY]; the invariant is the frequencies of RESEARCH §3: cottages and row houses
  are the majority; merchant houses ≈ 5% and inns ≈ 3% of town households. Amendment 25: the code
  uses this table as written; 29c2's rank 1 merchant 140 / inn 10 / shop 25 and rank 2 merchant
  14 / inn 8 are retired. Merchant and inn columns apply only through the rich mix (above,
  Amendment 26); in the table they read as 0.)
- **Planned wide plots** [Amendment 24; replaces post-partition amalgamation]. A slot drawn as a
  type with a frontage range (merchant house 10–16 m, inn 12–22 m) is cut as one strip of that
  width, drawn in the range from the household stream as a whole number of module fractions. The
  next slot starts after it.
  - A merchant slot with w ≥ `W_courtyard`, the 98th percentile of the same samples
    [Amendment 25; was `WEALTH_COURTYARD` 0.85], aims for a plot of ≥ 600 m²:
    width ≥ 600 m² ÷ the strip's depth, up to 22 m.
  - If the series' remaining length cannot take the minimum, the slot falls back to
    `shop-house` (counted in the progress entry; invariant: ≤ 20% of merchant and inn draws).
  - A courtyard house is a merchant house on a plot of ≥ 600 m² (§6.6). Invariant: the city has
    ≥ 1 courtyard house in every seed.
  - Plot ids follow cutting order, as for every plot.
- **Back courts** [Amendment 25]. A rank 1–3 household plot (not merchant, inn or warehouse
  through plot) whose depth is ≥ `BACKCOURT_MIN_DEPTH_M` (28) gets tag `backcourt=1` with
  probability p(era.to): 0 for era.to ≤ 1450, linear to 0.10 at 1600, linear to 0.30 at 1750,
  0.30 to 1800 (1800 if `era.to` is absent; Alexey 2026-12-09). The draw uses stream
  `[seed, layer, "backcourt", plotId]`. Core derive reads only the tag, so it stays era-free.
  Invariant: share of eligible plots with the tag within ±5 points of p(era.to) for a preset with
  ≥ 40 eligible plots.
- **Uses.**
  - A household plot has `use: residential`. Shop houses, merchant houses, inns, smithies and hall
    houses also carry `shop=1`: commercial use is a ground-floor tag, never its own lot in a town.
  - Civic, religious, market and open lots are assigned after households, as before. Markets and
    civic sites take 1–3 adjacent plots and merge them.
  - The non-residential quota counts civic, religious and open lots only.
- Storeys (core): w < 0.3 → 2; 0.3–0.7 → 2–3; ≥ 0.7 → 3–4. Suburbs: 1–2. Shanty: 1. (unchanged)
- Invariants (§13 Wealth) [Amendment 24]:
  - the mean wealth of lots within 0.3 R_core of the `market-main` source exceeds that beyond
    0.7 R_core by ≥ 0.3;
  - the mean frontage of the top wealth decile is ≥ 1.5 × that of the bottom decile (planned wide
    plots carry it);
  - rank 1–2 plots are richer than rank 3 plots of the same blocks;
  - plots near a noxious trade are poorer;
  - after 1750, the richest decile does not sit at the busiest frontage.

#### 6.5.6 Civic buildings [Amendment 4]
- The profile's civic set is a list of rules `{ type, use, minPopulation, minYear?, site,
  requires? }`, applied in list order. A rule with `minYear` fires only when the layer's
  `era.to` (1800 if absent) ≥ `minYear` [Amendment 24]. Site kinds, each resolved to a site
  point in §6.5.1 step 5b and claimed in step 10 [Amendment 24]: `market` (the plaza frontage),
  `cathedral` (the frontage next to the major place of worship's reserve, step 7; its point is
  fixed when the reserve is placed), `gate` (the main just inside a gate, or where an approach
  enters the footprint), `quay` (quay frontage nearest the quay head), `main-street` (a main
  60–200 m from the plaza edge, not facing it), `edge` (a main within 60 m of the outline),
  `core` (a main within 0.4 R_core of the market).
- Preconditions: `port` (the layer is a port), `major-worship` (a major place of worship exists),
  `mint` (layer param `mint` is true).
- Each claims the 1–3 adjacent plots at its site point (§6.5.1 step 10; merged; the area per type
  is in the profile), with lot `use` from the rule, a landmark of the rule's `type` (tag
  `attractor=<type>` when the type is in the §6.5.8 registry) with a footprint (no derived
  buildings under it) and a name from the profile. The landmark's `at` is the site point. A rule
  with no site point or no free plot there is skipped and logged at INFO.

#### 6.5.7 Main-street spines [Amendment 5]
The town strategy, not villages. [Amendment 19] A spine joins a landmark that draws traffic to the main market
as a main street.
- **Targets**, in this order: each bridge, nearest the market first (ties by edge id); then the citadel, if
  any; then the major place of worship, **only if its site does not face the main market** (today
  it always does, so this target is empty).
- **Anchor.** For a bridge, its far bridgehead: the end that cannot reach the market without
  crossing the bridge (not the Euclid-farther end, which at river bends can lie on the market's bank).
  For the citadel, the street node nearest its footprint (the model has no citadel gate).
  For worship, the street node nearest its site.
- **Path.** The shortest path by length on the current street graph from the anchor to the main
  market (any node on a `plaza`-role edge, or the market node), over existing edges only. It stops early at the first node already on an approach
  route or main street. For a bridge, it also continues past the far bridgehead to the nearest
  approach route or main street on that bank within the town (core envelope or city patches), if
  there is one; otherwise it ends at the bridgehead.
- **Upgrade.** Every edge on the path without a `crossing` becomes role `main` and class `street`,
  at the main-street width (unless its class is already `street` or wider, which is kept). Edges with
  a `crossing` (the bridge itself) keep their class and width. No edge is added, and no wall crossing
  is created, so FR-33's gates are unaffected.
- **Names.** Edges that already have a `name` keep it, and crossing edges are never renamed. The rest take the profile's
  `streets.<kind>[k]`, where k is the 0-based index of the spine among targets of that kind. Past
  the end of the list they stay unnamed.
- A target with no path (unreachable) is skipped and logged at DEBUG.

#### 6.5.8 Land-value field [Amendment 24]
Idea sources: `docs/research/land-value.md`: Lesger 2013 (Amsterdam 1832, two fields and a quiet
ring), Hull 1347 rental (peak at the main-street × quay junction, decay d^-0.43), London 1693/4
(street : lane : court ≈ 1 : 0.7 : 0.6; wards 4–7 : 1), Deneweth (Bruges). The field does not
move streets. It is built in step 7b, after the reserves and before the plots, and evaluated at
each slot of each series (step 8), at infill and ribbon plots (step 9) and at shanty lots.

- **Two fields.** For a point p:
  - commercial value `C(p) = 1 − Π_i (1 − c_i(p))` over the commercial terms (saturating: the
    strongest attractor dominates, a second adds with diminishing returns);
  - residential amenity `A(p) = clamp(Σ_j a_j(p), −1, 1)` over the amenity terms.

  A term is `w × falloff(d)`, with d the distance to its source (point, polyline or polygon
  edge; 0 inside a polygon) and w × the source's `weight` (default 1).
- **Falloffs.** `power`: (1 + d/d0)^−k. `half`: 2^(−d/halfM). `band`: 1 within fullM, linear to
  0 at zeroM.
- **Registry** (`registerAttractor`; the type is the `attractor=` tag value). All weights and
  radii are [VERIFY] against the invariants of §13 (Wealth, Land value):

  | type | C term | A term | min year | placed in | source entity |
  |---|---|---|---|---|---|
  | `market-main` | 1.0, power d0 40 k 0.43 | −0.3, band 60/150 | — | step 2 | market landmark |
  | `quay-head` | 0.8, power d0 40 k 0.43 | — | — | 5b | street node |
  | `market-secondary` | 0.45, half 80 | −0.2, band 40/100 (goods `fish`, `cattle` only) | — | 5b | market landmark |
  | `gate` | 0.45, half 80 | — | — | 5 | gate, or street node where an approach enters the footprint |
  | `bridgehead` | 0.5, half 80 | — | — | 5 | bridgeHead node |
  | `quay` | 0.5, half 80 | −0.4, band 30/100 | — | 5 | quay edge (polyline) |
  | `customhouse` | 0.7, half 100 | +0.4, band 0/100 (cancels the working-quay penalty) | — | 5b | landmark |
  | `exchange` | 0.9, half 150 | −0.5, band 80/150 | 1550 | 5b | landmark |
  | `townhall`, `guildhall` | — | +0.4, half 250 | — | 5b | landmark |
  | `cathedral` | — | +0.5, half 300 | — | 7 | landmark (major worship) |
  | `castle` | — | +0.4, half 250 | — | 2 | landmark |
  | `park` | — | +0.2, half 100 | — | 7 | park lot (area) |
  | `tannery`, `dyehouse`, `slaughterhouse` | — | −0.8, band 100/250 | — | 5b | landmark |
  | `planned-frontage` | — | +0.6, band 0/40 | 1600 | (M3a) | street edge (polyline); M2 never places it |

  Implicit terms (no source entity): **periphery** A −0.3 × (1 − min(1, d_in/150 m)), with d_in
  the distance inside the town outline (−0.3 outside it); **floodplain** A −0.4 on land less than
  2 m above the nearest river's surface within 150 m of it; **wind** a stub (`STUBS.md`; resolved
  by M3b, coal smoke): M2 never supplies a wind source, and a call with one fails loudly naming
  the stub.
- **Street factor** s (London 1693/4): plaza frontage and role `main`/spine 1.0 (edge tag `role=main|spine|plaza` or `plaza=1`; generation writes `role`); other
  `street`-or-wider 0.85; `quay` 0.85; `lane` 0.7; `path` 0.5. The **frontage value** of a slot
  is V = C(p) × s(edge) at the slot's frontage point p.
- **Wealth base.** `W(p) = clamp(LV_W0 + LV_WA·A(p) + LV_WC·h(V), 0, 1)` with LV_W0 −0.1, LV_WA
  0.3, LV_WC 1.3 [VERIFY; Step 29c2, ratified by Amendment 25]. Invariant they serve: the §13
  Wealth core/edge gap (≥ 0.3) and decile ratio (≥ 1.5); tune them, not those numbers. The hump h:
  - h(V) = V for V ≤ `LV_RING_V` (0.6, Alexey 2026-12-09; was 0.75, which no town's V reached);
  - above it, h falls linearly to h(1) = LV_RING_V × (1 − drop);
  - drop = lerp(0.10, 0.35) over `era.to` 1600 → 1800 (clamped; 1800 if `era.to` is absent).
    Before 1600 the busiest frontage is still nearly the richest (Hull 1347); by 1800 the rich
    live in a ring just off it (Lesger).

  §6.5.5 adds the noise and the suburb/shanty clamps.
- **Rebuild from the model.** `landValueFromModel(model, layer)` collects the layer's entities
  tagged `attractor=<type>` (position: landmark `at`, node `at`, gate `at`, edge `path`, lot
  `area`), the town outline (§8.1), terrain and rivers, and `era.to`. For every plot frontage
  point, it returns the same C and A (A within §13's tolerance, 0.015 [Amendment 25]) as the field used during generation (paired contract,
  §13 Land value).
- **Interface** (`packages/layers/src/shared/landvalue/`, exported from the layers package):

  ```ts
  type Falloff = { kind: "power"; d0: number; k: number }
               | { kind: "half"; halfM: number }
               | { kind: "band"; fullM: number; zeroM: number };
  interface AttractorSpec { type: string; c?: { w: number; falloff: Falloff };
                            a?: { w: number; falloff: Falloff }; minYear?: number;
                            onlyIfGoods?: string[] /* gates the A term only */ }
  function registerAttractor(spec: AttractorSpec): void;   // refuses a duplicate type
  function attractorSpec(type: string): AttractorSpec | undefined;
  interface AttractorSource { type: string; id?: string /* sort key */; at?: Vec; line?: Polyline;
                              area?: Polygon; weight?: number; goods?: string }
  interface FieldContext { sources: AttractorSource[]; outline: Polygon[];
                           outlineDepth?: (p: Vec) => number;  // signed depth inside the outline, m (< 0 outside); used when the outline has no polygon form (unwalled raster outline)
                           terrain?: Terrain; rivers: WaterBody[]; year: number }
  interface LandValueField {
    at(p: Vec): { C: number; A: number };
    frontage(p: Vec, edge: StreetEdge): { C: number; A: number; V: number; W: number };
  }
  function buildLandValueField(ctx: FieldContext): LandValueField;
  function landValueFromModel(model: Settlement, layer: LayerId): LandValueField;
  function streetFactor(edge: StreetEdge): number;
  function hump(V: number, year: number): number;
  ```

  Pure, deterministic arithmetic: powers come from `math/det.ts`. Sources are evaluated in a
  fixed order (type, then entity id). A source whose type is unregistered is refused, naming the
  type.

#### 6.5.9 Burgage plot layer (`shared/burgage/`) [Amendment 37]

Standalone until the wiring wave (after CP-A-cogrowth). It takes a street graph and returns plots and
buildings. It knows nothing about how the streets were made: current generator, plan-type skeletons
and any later street source produce StreetInput. Idea source: spikes/M2/oracle/b1.ts (ours) after Conzen's
burgage cycle (docs/research/burgage-cycle-density.md); PROVENANCE.md lists the OSM-measured
constants (amendment 37 D4).

```ts
type Ring = [number, number][];                 // settlement-local metres, CCW outer
interface StreetInput {
  edges: { id: string;                         // stable id (streams key on it)
           cls: "market" | "main" | "street" | "lane" | "path";
           path: Ring;                         // polyline; edges share end vertices exactly
           since?: number; until?: number; widenedAt?: number }[];  // years; R-ERA [Amendment 40]
  market: [number, number];                    // demand origin: the main market landmark
  reserved: { kind: "water" | "market" | "yard" | "green" | "castle" | "wall";
              poly?: { outer: Ring; holes: Ring[] }; line?: Ring; width?: number }[];
  landmarks: { kind: string; footprint: Ring }[];   // drawn as given; nothing builds on them
  era: { from: number; to?: number };          // ctx.layer.era; `to` absent → 1800 (FR-39)
}
interface BurgageResult {
  plots: { id: string; edgeId: string; rank: 0 | 1 | 2 | 3 | 4; phase: Phase;
           area: { outer: Ring; holes: Ring[] }; wide: boolean }[];
  buildings: { id: string; plotId: string; role: "front" | "rear" | "backland";
               footprint: Ring }[];
  counts: { edgesFronted: number; edgesUnfronted: number; marketFrontM: number;
            amalgamated: number; rejectedOnReserved: number };
}
type Phase = "institutive" | "repletive" | "climax" | "recessive";
function burgage(input: StreetInput, streams: <M1 sub-stream factory, Section 0>): BurgageResult
```

Rules:
- **Mapping from product classes** (S1): highway → main, street → street, lane → lane. The market
  place boundary (product edges with role `plaza`) → `market`. Footways and paths → path, never
  fronted.
- **Era-dated streets** [Amendment 40]. An edge exists at era.to iff since ≤ era.to < until (absent
  since = era.from, absent until = ∞). burgage() uses only existing edges; plots on an edge get its
  since as their earliest date, so a plot's phase never precedes its street. widenedAt only changes
  drawn width. Producers (skeletons, L1, the current generator via its adapter) may leave the fields
  out: then every edge exists in every era (today's behaviour). Streets appear when the plots they
  serve are taken up (R-ERA).
- **Demand rank.** Rank 0 = `market` edges. Ranks 1–4 = graph distance from `market` over shared
  vertices, cut at settlement-relative breaks: the length-weighted quartiles of the settlement's own
  graph distance. Invariant: on an exemplar-sized town (Alnwick, Ludlow, or a synthetic radial town of
  that size; no OSM data in the repo) the breaks reproduce B1's metre breaks (351/542/721 m) within
  ±15%. Product towns are not held to B1's metres (dense core plus long highways); their breaks are
  logged [Amendment 39]. The breaks scale with
  the settlement, so a 20 km city still has all four ranks. Rank 0 is always fronted, continuous
  and has no setback (D7). `counts.marketFrontM` = fronted market length > 0 whenever a market
  edge exists. If marketFrontM = 0 while a market edge exists, the cause is reported in counts
  (rejectedOnReserved) and is a bug, not a valid result [Amendment 40].
- **Frontage, plots and buildings** follow B1 (SPIKE.md B1, constants in b1.ts): runs fronted by
  rank and class, burgage strips from the kerb to the block's spine or back lane, amalgamation at
  the exemplar rate, one footprint per plot (main range plus optional rear range, union polygon),
  footprint areas from the exemplar quantiles. Invariant: B1's one 0.5 m occupancy raster over the
  whole window does not scale to 20 km, so any raster is local (per block or per tile). Generate
  time stays within the §13 budgets.
- **Era phases.** phase(era.to, rank): institutive before Y1, repletive Y1–Y2, climax Y2–Y3,
  recessive from Y3. High-demand plots reach each phase earlier by ΔR per rank step. Starting
  values (tuned by eye at CP-G-M2-era): Y1 = 1550, Y2 = 1780, Y3 = 1880, ΔR = 50 years. Per-plot
  built cover follows the phase (Koster 2001 after Conzen): institutive 0.10–0.30 (frontage range
  only), repletive 0.30–0.65 (rear ranges and backland infill), climax 0.65–1.0 (courts and yards
  filled). Recessive falls back to the B1/OSM calibration (backland cleared first, frontage last,
  amalgamation up). Invariants: mean plot cover is non-decreasing in era.to up to Y3; recessive is
  not below the B1/OSM band; a 13th-century request never gets backland infill on ranks 3–4.
  These numbers are guidance for the eye, not asserts, until CP-G-M2-era.
- **Determinism**: streams `[seed, layer, "burgage", edgeId]` and `[seed, layer, "burgage",
  plotId]`. Same input → byte-identical result. Nothing is iterated in insertion order of an
  unordered source.
- **Hard validity**: no building on reserved land or landmarks, no overlapping footprints, no
  footprint crossing a street.

### 6.6 Building derivation (core `derive/`)
The stream is `[seed, "buildings", lotId]`, as in M1 §8.5. Each case below picks its shapes from
that stream.
- **Households** [Amendment 23] (lots tagged `household=<type>`; idea source: RESEARCH §1–§4 of
  `spikes/M2/buildings`; Wrocław burgage zones, York and Cheapside building depths). Parts are placed
  in the plot's own frame: u along the frontage, v inward, using the plot's side lines.
  - **Street range.** It covers the whole frontage from side line to side line, so neighbours share
    party walls, at the type's depth `sd`.
    - Exception, a gap passage at one side: foot 1.5 m or cart 2.6–3.8 m. Only on rank 3–4 plots
      (50% of types with a passage) or on 6% of wide rank 1–2 plots.
    - Rank 1–2 types with a passage get a pend instead: a passage through the ground floor, no gap
      in the footprint, recorded as tag `pend=1` on the building.
  - **Rear wing.** Width from the type table (3–5 m; never widened beyond it [Amendment 25]),
    attached to the back of the street range along one side line, away from a corner end. Its
    length is solved from the rank's built depth below, capped at a total depth (range + wing) of
    `BUILT_DEPTH_CAP_M` (15 m, BR §6; merchant and inn use their table dimensions) and 0.66 of
    plot depth. Both sides are tried.
  - **Outbuildings.** A shed or workshop against a side or rear boundary, abutting the wing's end
    where there is one, never floating.
  - **Tail.** On rank 1–3 plots the back 30% of plot depth stays open (RESEARCH §1 rule 5), except
    on a back-court plot (below).
  - **Back court** [Amendment 25] (BR §3 `alley_court_house`, `tenement_row_rear`; §4.8: 17th-c.
    repletion of burgage tails; Lübeck Gänge). A plot tagged `backcourt=1` gets a back range: a
    row 4–5 m deep across 60–100% of the plot width (short side ≥ 3 m; if the plot is narrower
    than 6 m, a range of 3.5–4.5 m along the side line instead), set against the rear boundary
    (or up to 4 m in front of it). Between it and the end of the wing or range stays an open court
    ≥ 4 m deep. Access: a pend through the street range (`pend=1`) on ranks 1–2, a foot gap
    passage (1.2–1.5 m) on rank 3. The back range has `use: house` and tag `backcourt=1`. If no
    back range fits the Shape rule, the plot keeps its open tail (counted in the progress entry).
  - **Corner house** [Amendment 28]. The main range is a rectangle square to the corner plot's
    owner frontage (its `frontage`, the higher-rank edge), starting at the corner end of that
    frontage; at an acute corner it starts where the shortest square fit clears the side street
    (the acute-tip setback). The setback is the nearer of that point and the first offset from
    the corner end where a square rectangle 3 m wide and of the house's range depth fits inside
    the lot, so a spiky corner end does not push it tens of metres back (Alexey 2026-12-11, from
    Step 33f). Where the two frontages meet within `CORNER_SQUARE_TOL_DEG` (10°) of
    90°, a return range of the same depth on the `corner` frontage completes an L of rectangles. At
    a more oblique corner there is no L: the side-street frontage beyond the main range's side gets
    its own house square to the side street (`row-house`, if that part is longer than 12 m) and
    the wedge between the two stays yard inside the plot. On a square corner, a second-frontage
    part longer than 12 m beyond the return range gets a side-street house as before. Corner plot
    outlines may stay oblique (the step 8 bisector); buildings do not follow them. An empty
    building corner on a rank 1–3 corner plot is a defect (§13 Households).
  - **Shallow plots.** A plot shallower than its type needs (`sd` > 0.62 × depth) takes `row-house`
    (depth ≥ 6.5 m) or `cottage`. The street range is at least 4 m deep. Below that the plot is
    unbuildable (Unbuildable lots).
  - **Waterfront.** A through plot (tag `back`) gets a warehouse range (`warehouse`, 6–8 m deep, full
    width less a 2.6 m cart passage) on its quay end, gable or long side to the quay. A wharf plot's
    merchant house faces the quay with a warehouse wing behind it.
  - **Shapes.** Every part is a rectangle, or an L or T composite of rectangles. Where the frontage
    curves (chord turn > 5° across the plot), a street range may be a quadrilateral whose sides
    taper by ≤ 10°. This applies to curved frontages only: corner buildings never taper or skew to
    fit a corner (Corner house) [Amendment 28]. No other non-rectangular footprints. Short side ≥ 3 m, except sheds under 20 m².
    Aspect ≤ 4 (BR §6) [Amendment 25; was 5], except named long types (inn wing, almshouse row,
    warehouse range). The Shape rule
    below holds.
  - **Types** (medieval–17th c., RESEARCH §3; m = metres, "—" = none):

    | type | street range depth | wing w × len | passage | shop | notes |
    |---|---|---|---|---|---|
    | cottage | 4–6 | — | — | no | shed 3×3 optional |
    | row-house | 6–8 | 3 × 3–5 (outshut, optional) | foot (rank 3–4) | no | |
    | shop-house | 6–9 | 4–5 × 5–10 | 2.2 if F ≥ 8 | yes | |
    | hall-house | 4.5–5.5 shop + hall | 6–7.5 × 10–12 (hall end-on) | 2.2 if F ≥ 8 | yes | rank 1 |
    | workshop | 5–7 | 4–5 × 7–9 | 2.0 if F ≥ 7 | no | |
    | smithy | 6–8 | 3.5–4.5 × 4–6 | 2.0 if F ≥ 7 | yes | |
    | merchant | 8–10 | 6–7 × 10–13, or warehouse | cart 3.0 (pend) | yes | F 10–16, amalgamated |
    | inn | 9 | galleried wing 5–6 × 12–20 + barn | carriage arch 3–3.5 (pend) | yes | F 12–22, amalgamated, yard 8–12 wide |
    | warehouse | 6–8 | — | cart 2.6 | no | quay end of through plots; wharf mix |

    Wharf mix (quay frontage): merchant 40, warehouse 30, shop-house 30 [VERIFY].
  - **Courtyard house.** A merchant house on a plot ≥ 600 m² builds front, two side and rear ranges
    round a court of ≥ 25% of the enclosed area (as the Amendment 4 rule).
  - **Built depth per rank** [Amendment 25; replaces the per-rank cover targets, which were spike
    tuning at D 16–18]. The street range plus the wing reach a built depth (measured along v from
    the frontage) drawn from the building stream: ranks 1–2 12–15 m, rank 3 9–11 m, rank 4 5–7 m
    (BR §6: range 5–9, total 15 with a rear wing; York 7.5 m). A type whose range alone exceeds the
    rank's depth keeps its range and gets no wing. Outbuildings and back courts come on top.
    Invariant: median built depth per rank within the band; the Built cover band below follows
    from it at research depths (cover × D ≈ 12 m). Tune plot depth (§6.5.1 steps 6, 8), never
    the built depths or the cover band.
  - **Building `use`**: `house` (street range, L corner house, side-street house), `wing`,
    `outbuilding`, `warehouse`, `inn-wing`, `barn`. The renderer reads the household from the lot's
    tag.
  - Lots without a `household` tag (villages, M3a planned layers, untagged lots) use the cases
    below, unchanged.
- **Narrow town lot** (`residential`/`commercial`, width < 14 m):
  - A front building takes the full lot width, with depth `min(0.6 × lotDepth, U[10, 16])` m, so
    neighbours share party walls and form terraces.
  - It has a rear wing, 40–60% of the width, with probability `REAR_WING_P` (core 0.7, else 0.4).
  - A lot deeper than `BACKHOUSE_MIN_DEPTH_M` (30) in a core district gets, with probability
    `BACKHOUSE_P` (0.6), a rear building (Hinterhaus) on 60–100% of the width, depth U[6, 10] m,
    at the back of the lot, leaving a court ≥ 4 m deep behind the front building. [Amendment 12]
- **Wide lot, no `wealth` tag or wealth < `WEALTH_MERCHANT`:** in a core district, a front range on
  the full width, depth U[9, 14] m, with an optional rear outbuilding (closed street frontage);
  elsewhere a detached house set back 2–6 m from the frontage, with an optional outbuilding.
  [Amendment 12]
- **Built cover** [Amendments 12, 21, 23]: for the M2 layer (era to 1800: burgage-cycle phases 1–2
  and 17th-c. repletion), building footprints cover 35–50% of block area over core districts and
  20–35% over suburb districts (median over 5 seeds of `town`, `walled-town`, `city`). These ranges
  are the invariant the constants above serve; tune the constants, not the ranges. Coupling
  [Amendment 25, research audit]: block cover ≈ built depth ÷ plot depth (≈ 12 m ÷ D for the
  research type mix, × ~0.9 for passages, unbuilt corners and gardens), so 35–50% needs median core
  D ≈ 20–30 m. Tune D and back courts, never the built depths. Amendment 21's
  45–60% / 25–40% was measured on today's footprints; it is the reference for later era layers
  (repletion and climax, M3), not for M2. Source [Amendment 21]: OSM footprints measured per block (streets, squares, parks, water
  excluded) on well-preserved cores, York 0.46, Chester 0.46, Lübeck 0.49, Nuremberg 0.48, Bruges 0.54,
  Tallinn 0.56; dense single blocks reach 0.64–0.71; suburb ribbons beyond the gates 0.30–0.38
  (spikes/M2/cover-research/REPORT.md). Today's footprints, so approximate [VERIFY: Nolli 1748,
  Merian town views, 19th-c. cadastral plans].
- **Merchant house** [Amendment 4] (town lot, wealth ≥ `WEALTH_MERCHANT`, width ≥ 12 m): a front
  range on the full width, depth U[12, 18] m, plus a rear warehouse or wing.
- **Courtyard house** [Amendment 4] (as above and lot area ≥ 600 m²): front range, two side ranges
  and a rear range around an open court of ≥ 25% of the enclosed area.
- **Farmstead** (`agricultural`):
  - The house sits at the frontage.
  - A barn is perpendicular or parallel to it, plus 0–2 sheds.
  - Layout `L | U | parallel | courtyard` comes from the stream; `courtyard` only on lots ≥ 1 500 m².
- **No buildings** on `open` or `yard` lots, or under landmark footprints.
- **Storeys** come from `lot.storeys`, else 1 in villages and 2–3 in town cores.
- **Properties:** every footprint lies inside the lot (touching the boundary is allowed), footprints
  do not overlap, each has area ≥ 12 m², and the output is quantized.
- **Shape** [Amendment 22]: every footprint is a sound building outline:
  - no interior angle under `BUILDING_MIN_ANGLE_DEG` (60 [VERIFY]) and none above 300°;
  - at least 4 vertices (no triangles);
  - rectangularity (area ÷ area of its minimum bounding rectangle) ≥ `BUILDING_MIN_RECT`
    (0.75 [VERIFY]); an L, U or courtyard range counts its own ranges, each of which meets it;
  - a court or yard left inside a building group is a quadrilateral meeting the same angle rule,
    never a triangular cut-out.
  A rectangle that clipping to the lot would turn into a sliver, triangle or kite is shrunk along
  the frontage frame until it fits whole, or dropped. Invariant the constants serve: no footprint
  reads as a triangle or kite at gallery scale; tune the constants, not the rule.
- **Unbuildable lots** [Amendment 22]: core exports `canHostBuilding(lot)`: true when a footprint
  meeting the Shape rule and ≥ 12 m² fits the lot. Before buildings are derived, each layer that
  plots lots (organic, village, planned) merges a residential/commercial lot that fails it into the
  neighbouring lot of the same block with which it shares the longest boundary, if the union is a
  simple polygon that passes; the union keeps that neighbour's id, use and frontage. If no neighbour
  can take it, the lot becomes a `yard` lot tagged `garden=1, unbuildable=1`; these stay rare: over core blocks
  (g < 0.6) their area is ≤ 1% of lot area (doc fix 2026-12-08, from CI 48072181650). Neighbours are
  tried in order of shared boundary length, not only the longest. Merges count toward FR-21's lot count
  like any other lot; calibration (§6.5.1 step 9) sees the merged count.

### 6.7 CityParams v1 → SettlementRequest
| CityParams | SettlementRequest |
|---|---|
| `seed`, `name` | `seed`, `name` |
| `population` | `population` (the planner chooses village/organic) |
| `size` | ignored, logged at DEBUG |
| `coast` + `sea` | `water.coast = { dir: sea, shape: by the stream }`; no coast if `coast` is false |
| `river` | `water.rivers = [one river]`. Entry is perpendicular to the coast if there is one, otherwise by the stream. Exit is the coast if there is one, otherwise the opposite edge. |
| `farms` | `farms: true` (FR-61, recorded only) |
| `citadel` / `urbanCastle` | `citadel: true` / `citadelInside: true` |
| `hub` | `approaches: 4` |
| `plaza` / `temple` | `plaza` / `temple` |
| `walls` | `walls: "wall"`, else `"none"` (never `auto` from FMG) |
| `shantytown` | `shanty: true` |
| `port` | `port: true`. With `coast` and population ≥ `HARBOUR_BASIN_POPULATION` (5 000 [VERIFY]), also `water.harbour = { on: "coast" }`. |
| (none) | `culture`, `capital`, `mint`: not in CityParams v1; default culture, `capital` and `mint` false. Listed for CityParams v2 (with road bearings and river flow). [Amendment 4] |

`castleSite` is not mapped from CityParams; it stays `auto`. [Amendment 19]

---

### 6.8 Culture profiles (`layers/src/culture/`) [Amendment 4]
```ts
interface CultureProfile {
  id: string;
  worship: Record<"principal" | "major" | "minor" | "village", { type: string; names: string[] }>;
  names: { market: string; castle: string; marketCross: string };
  streets: { bridge: string[]; castle: string[]; worship: string[] };   // spine names, §6.5.7 [Amendment 5]
  marketGoods: { goods: string; name: string }[];          // order = siting priority after `fish`
  civic: { type: string; use: "civic" | "religious"; minPopulation: number;
           minYear?: number;                                   // [Amendment 24] vs era.to
           site: "market" | "cathedral" | "gate" | "quay" | "main-street" | "edge" | "core";
           requires?: ("port" | "major-worship" | "mint")[];
           areaM2: [number, number]; name: string }[];
  noxious: { kind: string; minPopulation: number;              // [Amendment 24] §6.5.1 step 5b
             site: "downstream" | "gate";                     // downstream falls back to gate without a river
             name: string }[];
}
function cultureProfile(id: string): CultureProfile | undefined;   // registry, sorted ids
```
`western-european` (the default): worship principal/major/minor/village = `church`/`cathedral`/
`church`/`church`, names as today ("Cathedral Church of St Mary", "St X's Church" from the current
list); market names as today ("Market Place", "Market Cross"), castle "The Castle"; spine streets
bridge "Bridge Street", "Bridgegate", "Bridge End", castle "Castle Street", worship "Minster
Street" [Amendment 5]; goods
fish/cattle/hay/corn. Civic set [all VERIFY]:

| type | use | min P | site | requires | name |
|---|---|---|---|---|---|
| `townhall` | civic | 1 000 | market | | Town Hall |
| `guildhall` | civic | 10 000 | market | | Guildhall |
| `bishops-palace` | religious | — | cathedral | major-worship | Bishop's Palace |
| `hospital` | civic | 3 000 | gate | | St X's Hospital |
| `customhouse` | civic | — | quay | port | Custom House |
| `exchange` | civic | 25 000 | main-street | | The Exchange (minYear 1550) [Amendment 24] |
| `almshouse` | civic | 5 000 | edge | | Almshouses |
| `mint` | civic | — | core | mint | The Mint |

Noxious trades [Amendment 24; all VERIFY; each kind at most once per town]: `tannery` (P ≥ 1 500,
downstream, "Tan Yard"), `dyehouse` (P ≥ 6 000, downstream, "Dye House"), `slaughterhouse`
(P ≥ 4 000, gate, "Slaughterhouse"). Invariant: a town of P ≥ 4 000 has at least one noxious site,
and every downstream site lies within 80 m inside the outline on the river's downstream side.

Profile ids and landmark types are open strings; adding a profile is adding a module. Mixed
profiles (e.g. by district) are roadmap OQ-2, not M2. No school building in M2: pre-modern grammar
teaching happened in churches.

### 6.9 Clipper step budget [Amendment 12]
- The vendored polygon-clipping counts work in every loop that can fail to terminate on bad
  input: the sweep-line event loop and the ring-assembly walks (`RingOut` linking, enclosing-ring
  search). Each `union`/`intersection`/`difference`/`xor` call gets a budget computed from its
  input size `n` (total input vertices); exceeding it throws `PcBudgetError` (a named `Error`
  subclass carrying `n` and the loop that tripped).
- Each neighbour walk in the sweep-line step (stepping `prev()`/`next()` from a segment) is
  also capped at the sweep-line tree's current size; one more step throws `PcBudgetError`
  (loop `neighbour`). This cap is exact, not tuned: a walk longer than the tree has revisited
  a node, and since `prev()`/`next()` depend only on the node, it cycles forever. It catches
  every recorded hang well within the 2 s bound; the per-call budget stays as the guard for the
  other loops. [Amendment 13] The fixed build has the same cap (commit b0f5db9, a plain `Error`);
  the vendored copy keeps one cap, throwing `PcBudgetError` (loop `neighbour`). [Amendment 14]
- **Invariant:** the budget never trips on a call that would finish: it is ≥ 10× the largest
  count observed for that loop, normalised by its size term, over seeds s0–s2 of every M2 and
  M3a preset, measured on the vendored build in use [Amendment 14]; and a call whose budget is
  lowered for the test trips within 2 s on the dev machine.
  The formula and constants live in the vendored file's header with the measured maxima
  [VERIFY].
- No `process.env` read, no timers, no I/O: the guard is pure and deterministic (browser-safe),
  so the same input always trips or always passes.
- Hang fixtures: `packages/layers/test/fixtures/pc-hang/*.json`, each `{source, op, args}` with the
  exact arguments of a call that hung the unpatched library. `geom2.test.ts` asserts that each
  fixture returns within 2 s through the raw vendored call, with an area within 1e-9 relative of a
  reference area recorded in the fixture (computed once with an independent clipper, recorded with
  its source), and that geom2's public op on the same input returns. The budget path is exercised
  separately: a test-only budget scale (exported like the dev count hook, default 1, never read
  from the environment) set low makes a fixture throw `PcBudgetError`, and geom2's public op still
  returns through its retry ladder. [Amendment 14]

## Section 7 — Interface Contracts

### 7.1 Planner
```ts
interface SettlementRequest {
  seed: string; name?: string; population: number;            // 1..ORGANIC_MAX_POPULATION
  strategy?: "auto" | "streets" | "village";                    // default auto [Amendment 19: wards removed]
  villageForm?: "auto" | "hamlet" | "street" | "cluster" | "green" | "scattered";
  water?: WaterSpec;
  walls?: "none" | "wall" | "auto"; citadel?: boolean; citadelInside?: boolean;
  castleSite?: "auto" | "edge" | "central";                   // default auto [Amendment 19]
  plaza?: boolean; temple?: boolean; shanty?: boolean; port?: boolean; farms?: boolean;
  approaches?: number;                                          // 1..6; ignored when roads is given
  roads?: { dir: number /* CityParams units: 0 E, 0.5 N, 1 W, 1.5 S */;
            class?: "highway" | "road" | "track"; name?: string }[];   // ≤ 8; dirs ≥ 10° apart [Amendment 1]
  terrain?: TerrainInput;                                       // [Amendment 1]
  era?: { from: number; to?: number };
  culture?: string;                                             // default "western-european" [Amendment 4]
  capital?: boolean;                                            // default false [Amendment 4]
  mint?: boolean;                                               // default = capital; overridable [Amendment 4]
}
type PlanResult = { ok: true; input: GenerateInput; notes: string[] } | { ok: false; refusals: Refusal[] };
function planSettlement(req: SettlementRequest): PlanResult;
function planFromCityParams(p: CityParamsV1): SettlementRequest;    // pure, total
```
- `auto`: population < `VILLAGE_MAX_POPULATION` (800 [VERIFY]) → village, otherwise streets.
- Frame side = clamp(round100(2.5 × builtDiameter + 400), 600, 24 000).
- `notes` lists every flag that was ignored or recorded only (e.g. `farms`).
- Refusals: population out of range, `strategy: "wards"` (`invalid-params`, removed by Amendment 19), a port without water, an unknown
  culture.
- `culture`, `capital` and `mint` go to the town (or village) layer params; the planner resolves
  `mint = mint ?? capital`. [Amendment 4]
- `CityParamsV1` is the decoded field set of `docs/external/fmg-city-params-v1.md` §2, as a plain
  object.

### 7.2 WaterSpec (`base.water` params)
`base.water` also takes `terrain?: TerrainInput` [Amendment 1]:
```ts
type TerrainInput =
  | { grid: { cellM: number; origin: [number, number]; cols: number; rows: number; heights: number[] } }
      // metres, row-major; must cover the frame; ≤ 1 000 000 cells; resampled bilinearly to the layer grid
  | { hints: { slopeDir?: number /* downhill direction, CityParams units */; slopePct?: number /* 0..15 */;
               elevationM?: number; relief?: "flat" | "rolling" | "hilly" } };
```
Rivers and coast from the WaterSpec are then carved into or raised from it (FR-85); the given terrain
is never used to drop a requested water feature.

```ts
interface WaterSpec {
  relief?: "flat" | "rolling" | "hilly";                                   // default "rolling"
  coast?: { dir: number; coverage?: number; shape?: "straight" | "bay" | "headland" };
    // dir in CityParams units: 0 east, 0.5 north, 1 west, 1.5 south (×π rad); coverage 0.1..0.6, default 0.3
  rivers?: { id: string; enter: number; exit?: number | "coast" | "lake" | { joins: string };
             widthM?: number /* 3..400, default 30 */ }[];   // islands removed [Amendment 7]
  lakes?: { id: string; at?: [number, number] /* frame fractions −1..1 */; radiusM: number }[];
  harbour?: { on: "coast" | string /* river or lake id */; sizeM?: [number, number] };
}
```
Validation errors are `invalid-params` refusals that name the JSON path. Examples: an unknown join
target, a join cycle, `exit: "coast"` without a coast, more than 6 rivers or 4 lakes.

### 7.3 Presets (strategy ids in parentheses)
| id | layers | default frame | notes |
|---|---|---|---|
| `hamlet` | base (`base.water`), village (`village.forms`, form hamlet, P 25) | 800 m | |
| `village` | base, village (form auto, P 300) | 1 600 m | |
| `river-village` | base (one river), village (auto, P 300) | 1 600 m | exercises fords and ferries |
| `town` | base, town (`organic.streets`, P 4 000, walls none) | 3 000 m | |
| `walled-town` | base, town (P 6 000, walls wall, citadel) | 3 000 m | |
| `river-town` | base (one river), town (P 8 000, walls none) | 3 500 m | |
| `confluence-town` | base (two rivers, one joining the other), town (P 12 000) | 4 000 m | |
| `port-town` | base (coast, harbour), town (P 10 000, port, walls wall) | 4 000 m | |
| `city` | base (river + coast), town (P 40 000, walls wall, citadel, shanty) | 8 000 m | |

The village/town layer's `population` param must fit inside the frame. If it doesn't, the
strategy refuses and suggests `planSettlement`. The `empty` and `test-hamlet` presets from M1 remain.

### 7.4 M2 invariants (registered by `registerLayers`)
| id | rule |
|---|---|
| INV-W1 | Sampled every `cellM` along a river centreline, terrain height is non-increasing downstream (tolerance 0.1 m). |
| INV-W2 | Each end of a river centreline lies on the frame edge, on the boundary of a sea or lake body, or inside the area of the body named in its `joins` tag. |
| INV-W3 | Water bodies overlap only where a `joins` tag links them. |
| INV-L1 | Non-demolished lots do not overlap; pairwise intersection area ≤ 0.5 m². |
| INV-L2 | Each lot lies inside its block (area outside ≤ 0.5 m²), and blocks do not overlap. |
| INV-L3 | Each non-demolished block is covered by its lots: block area minus the union of its lots that are non-demolished or were demolished by another layer ≤ max(5 m², 1% of the block area); a non-demolished block with no such lot is a violation. [Amendment 12] "Block" is the block as FR-32 defines it (its lots' reach, unplottable slivers cut out). [Amendment 15] |
| INV-C1 | A gate lies within 0.5 m of its wall's path and of its street edge. Every non-demolished street edge that crosses a wall path crosses it within 2 m of a gate on that wall. |
| INV-T1 | No holes [Amendment 19]: inside the town outline (§8.1) there is no empty disk of radius > `HOLE_MAX_R_M` (25 m [VERIFY]). Empty = not covered by a non-demolished lot (any use, gardens and yards included), a street carriageway, the plaza, a water body plus its 3 m bank clearance, land steeper than 12%, a landmark footprint, or a wall or citadel-wall corridor (wall width + 2 m). Measured on a grid of step ≤ 5 m by the distance to the nearest covered point; the violation names the disk centre and radius. Town layers only; villages are exempt. |
| INV-T2 | Castle reached by the town [Amendment 19; Amendment 28]: along at least half of the perimeter of a `castle` footprint together with its `esplanade=1` lots that is not on water or the town wall, a core lot or a street carriageway lies within 20 m. The 20 m is a design guard against unexplained voids (no source); the esplanade is a labelled open space and counts as part of the castle. |
| INV-T3 | Districted land [Amendment 22]: every non-demolished lot inside the town outline (§8.1) belongs to a district. Town layers only. |

All of them support scoped mode, following the M1 §7.5 contract.

### 7.5 Strategy params
Each strategy's ParamSpec is JSON-typed for structured values (WaterSpec), and its validator lives
in the layers package. Unknown keys are refused. The full key list per strategy is the union of the
`SettlementRequest` fields that the planner routes to that layer. `planSettlement` is the
documented way to build them, and the CLI `presets` command lists them.

---

## Section 8 — Data Model

M2 adds **no** schema fields. It uses M1's v1 model as amended. The M2 conventions on top of it:

### 8.1 Conventions
- Layer ids in presets: `base`, `village` or `town`.
- Tags in use:
  - water: `joins=<id>`;
  - walls: `role=town|citadel`;
  - lots: `informal=1`, `wealth=<0.00–1.00>` [Amendment 4]; [Amendment 23] `household=cottage|row-house|shop-house|hall-house|workshop|smithy|merchant|inn|warehouse`,
    `rank=1|2|3|4` (street rank of its frontage), `corner=<edge id>` (second frontage),
    `back=<quay edge id>` (through plot), `shop=1` (ground-floor commercial), `backcourt=1` (back court, §6.5.5) [Amendment 25];
  - buildings: `use` per §6.6 (`house`, `wing`, `outbuilding`, `warehouse`, `inn-wing`, `barn`),
    tag `pend=1` [Amendment 23]; `backcourt=1` on a back-court range [Amendment 25];
  - landmarks: `rank=cathedral|parish` (major/minor worship in the profile), `goods=fish|cattle|hay|corn` [Amendment 4];
  - any entity: `attractor=<type>` (a §6.5.8 registry type; landmarks, gates, street nodes, quay
    edges, park lots) [Amendment 24];
  - lots: `trade=tannery|dyehouse|slaughterhouse` (noxious-trade workshop) [Amendment 24];
  - layer params echo: `farms=requested`.
- Landmark `type` values: `market`, `church`, `cathedral`, `castle`, `tower`, `well`, `cross`;
  [Amendment 4] `townhall`, `guildhall`, `bishops-palace`, `hospital`, `customhouse`, `almshouse`,
  `mint`; [Amendment 24] `exchange`, `tannery`, `dyehouse`, `slaughterhouse`; plus whatever a
  culture profile names.
  District `use` values as in FR-38. Lot `use` values: `residential`, `commercial`,
  `agricultural`, `religious`, `civic`, `open`, `yard`. In organic towns `commercial` is not used.
  Commercial use is the `shop=1` tag on a residential plot [Amendment 23].
- **Town outline** [Amendment 19]: for a walled town, the area inside the town wall (closed along
  the bank where the wall is open at water); for an unwalled town, the footprint polygon of §6.5.1 step 3 [Amendment 20]. Suburb, shanty and farm lots are outside it. Both are minus water.

### 8.2 Size model (`layers/src/size/`)
Every constant lives in `tuning.ts` with its invariant and is marked [VERIFY].
| Quantity | Rule | Invariant |
|---|---|---|
| households | P / `HOUSEHOLD_SIZE` (village 5.0, town 4.5) | a pre-industrial household is 4–6 people |
| residential lots (towns) | households / `HOUSEHOLDS_PER_LOT` (core 1.8, suburb 1.2) | a lot holds 1–2 households; denser in the core |
| farm lots (villages) | households × 0.85, the rest are cottages | most village households farm |
| non-residential share | 12% of lots in villages; in towns 4% [VERIFY] (civic, religious, open; shops are `shop=1` on residential plots) [Amendment 23] | civic and religious lots exist but are a minority |
| built-area estimate | lots × mean lot area / 0.65 (streets and open space); mean lot area from `LOT_DIMS` (core: mean series plot width ≈ 6.5 m × core depth 20–30 m) [Amendments 6, 23, 25] | gross density of a walled town about 150–300 people/ha; villages 10–40 people/ha |
| `WALLS_AUTO_POPULATION` | 2 000 | most towns past market-town size were walled |
| `CATHEDRAL_POPULATION` / `PARISH_POPULATION` | 20 000 / 3 000 | about one parish per few thousand people |
| `SHANTY_SHARE` | 6% of P | informal fringe is a small minority |
| `MARKET_EXTRA_POPULATION` | 2 000 | one secondary market per 2 000 inhabitants above 3 000, at most 5 (FR-35) [Amendment 27; was 12 000]; RF R15: trade towns of 6–10k had 3–4 markets |
| `BRIDGE_LOT_REACH` | 120 m [VERIFY] | the bridgehead stub plus one lot depth [Amendments 7, 8] |
| `BRIDGE_PARAMS` | §6.4 | water classes, popMin, budget, spacing, fallbacks; all [VERIFY] [Amendment 8] |
| `WEALTH_MERCHANT` | 0.7 | roughly the top 15–25% of core lots are merchants' [Amendment 4]; lots without a `household` tag only. Household slots use the relative gate `W_merchant` (§6.5.5) [Amendment 25] |
| `ORGANIC_MAX_POPULATION` | 80 000 | measured against §13 [Amendment 3]: P 80 000 = 33–42 s, ≤ 1.1 GB; P 95 000 = 92–122 s; P 150 000 = 261 s, 1.9 GB |

---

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

**Step 1 — Package scaffold and plugin wiring.**
Create `packages/layers` (package.json, tsconfig, `src/index.ts`, `registerLayers`), add
polygon-clipping pinned exactly (log it in DECISIONS.md with the §5 alternatives), wire it in
`packages/cli/src/plugins.ts`, and add PROVENANCE rows.
Deliverable: CLI `presets` lists an `m2-smoke` preset (base.water flat, no water), `npm run check`
passes, and detlint covers the new package.

**Step 2 — Robustness.** Add the logging events per §9a, the deterministic attempt helper
(`withAttempts(feature, n, fn)`), abort checks, and the `tuning.ts` skeleton.
Deliverable: a unit test where a feature that always fails produces 8 WARNINGs and a refusal that
names it.

**Step 3 — Stubs and placeholders.** Add the §4 rows to STUBS.md (the visual-review row is "not a
code path") and reserve the commented `fields` layer kind.
Deliverable: STUBS.md is updated.

**Step 4 — geom2.** Write the boolean adapter, buffer, Bowyer–Watson/Voronoi, Lloyd, planar
faces, RDP, Chaikin, value noise and A*.
Deliverable: unit tests and property tests against brute-force oracles. Boolean output is always
valid under M1 INV-03.

**Step 5 — base.water.** Implement §6.2 and INV-W1–W3.
Deliverable: a sweep of 20 seeds over these specs: none, coast ×3 shapes, 1 river, confluence, lake + river, harbour on coast, harbour on river. All valid, with every
requested feature present (asserted by kind and tag), and refusal tests for impossible specs.

**Step 6 — Size model and planner skeleton.** Implement §8.2 and `planSettlement` for village and
streets.
Deliverable: tests of frame sizing and targets for P ∈ {10, 100, 800, 5 000, 40 000, 150 000}.

**Step 7 — Shared machinery.** Approach routing (§6.3), crossings (§6.4), blocks and lots
(FR-32), INV-L1/L2.
Deliverable: synthetic-input tests show that bridges, fords and ferries are chosen by the rule
table, the cap holds, and every lot has a valid frontage.

**Step 8 — Building derivation.** Implement §6.6 in core `derive/` and remove the placeholder.
Deliverable: property tests over 5 000 random lots for containment, non-overlap and minimum area,
and the M1 determinism suite still passes. The hamlet hash changes once; record it.

**Step 9 — village.forms.** Implement all five forms and auto (§6.5.3).
Deliverable: a sweep per form × 20 seeds, asserting form-specific kinds (green → `green` district +
`pond` body; street → a single through road holding ≥ 70% of the lots' frontage; scattered → mean
nearest-farm spacing ≥ 150 m).

**Step 10 — organic.streets.** Implement §6.5.1 with walls, gates, citadel, market, temple, quays,
shantytown and districts, plus INV-C1.
Deliverable: the sweep for town, walled-town, river-town, confluence-town, port-town and city ×
20 seeds is all valid. Kinds are asserted per preset: walled → wall + ≥ 2 gates; river → ≥ 1 bridge;
port → ≥ 1 quay edge with fronting lots; confluence → 2 rivers + ≥ 2 crossings; city → cathedral +
shanty district.

**Step 11 — Debug SVG and gallery** (FR-82).
Deliverable: `npm run gallery -w @burgwright/layers` writes 6 seeds × every preset except `ward-*`.

**Checkpoint CP-M2a.** Reached 2026-11-18; Alexey reviewed the gallery and the result is
amendment 1.

**Steps 11b–15 are step cards** (restructured 2026-11-18 under the AGD revision; Steps 1–11 above
are done). One fresh step agent per card; progress in `docs/design/M2-progress.md`. Uncommitted work
from the paused milestone agent covers parts of 11b–14 and is unverified; the first card saves it.

**Step 11b-0 — Commit the WIP as a verified-compiling baseline.**  model: sonnet · parallel-ok: no · depends: Step 11
Goal: the uncommitted tree compiles and the quick test pass is green, saved as one baseline commit.
Read: §10 (this card list only)
Files: everything `git status --short` lists under packages/layers, PROVENANCE.md, DECISIONS.md
Do:
- delete `packages/layers/testdata/` (scratch scripts, never committed)
- `npm run typecheck`; fix only compile errors
- `BURGWRIGHT_SWEEP_SEEDS=3 npm test`; for any failing area, do not fix logic here, note it
- commit with subject `M2: baseline of amendment-1 and steps 12–14 WIP (unverified)`, listing in the
  body which test files failed
Done-check: `npm run typecheck` exits 0 and the commit exists; the progress entry lists failing tests.
Out of scope: fixing behaviour (the next cards).

**Step 11b-1 — Make towns compact with ring walls.**  model: sonnet · parallel-ok: no · depends: Step 11b-0
Goal: every town preset meets the §13 Shape thresholds, with walls only where requested.
Read: §6.5.1, FR-33, FR-38, §13 (Shape)
Files: packages/layers/src/shared/{envelope,growth,prune,walls,districts,town}.ts, src/strategies/organic-streets.ts, src/presets.ts, src/tuning.ts, test/{town,city}.test.ts, test/shape.ts
Do:
- make FR-84's town metrics pass (§13 Shape as amended by amendment 2: medians with per-seed floors, suburb share ≤ 12%, arm limit)
- presets per §7.3 (town and river-town unwalled, city walled); districts hug lots
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/town.test.ts packages/layers/test/city.test.ts` passes with the shape assertions active for every town preset.
Out of scope: villages, inputs, wards.

**Step 11b-2 — Make villages irregular and compact.**  model: sonnet · parallel-ok: no · depends: Step 11b-1
Goal: cluster villages are compact knots, greens and ponds irregular, no symmetric road fans.
Read: §6.5.3, §6.3 (generated entries), §6.4 (bridge threshold), §13 (Shape)
Files: packages/layers/src/strategies/village.ts, src/shared/approach.ts, test/village.test.ts, test/shape.ts
Do:
- FR-84 village metrics: knot compactness ≥ 0.60, no fan with all gaps within ±15° of equal, no green/pond fitting a circle or two arcs within 2% RMS
- river-village at P 300 shows fords or ferries (BRIDGE_MIN_POPULATION 600)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/village.test.ts` passes with those assertions.
Out of scope: towns.

**Step 11b-3 — Accept external roads, terrain and era.**  model: sonnet · parallel-ok: no · depends: Step 11b-2
Goal: given roads appear at their bearings with names and classes; a given terrain grid is used and still satisfies INV-W1; the request era reaches the layers.
Read: §6.3, §7.1, §7.2, FR-39, FR-85, FR-86
Files: packages/layers/src/shared/roads.ts, src/water/terrain-input.ts, src/water/{spec,base-water}.ts, src/planner/plan.ts, src/shared/invariants.ts, test/inputs.test.ts
Do:
- tests per FR-85 (roads incl. sea-edge relocation and refusal; terrain grid and hints; water spec wins)
- route SettlementRequest.era via GenerateInput.era; INV-L1/L2 without the test.* exemption
Done-check: `node --test packages/layers/test/inputs.test.ts packages/layers/test/water.test.ts` passes and `grep -n "test\\." packages/layers/src/shared/invariants.ts` finds no exemption.
Out of scope: CityParams mapping.

**Step 12 — Finish and verify organic.wards.**  model: sonnet (Voronoi/Delaunay already exist in geom2; escalate to opus after two failures) · parallel-ok: no · depends: Step 11b-3
Goal: ward-town and ward-city generate valid, compact towns from Voronoi ward cells.
Read: §6.5.2, FR-51, §7.3, §13 (Shape)
Files: packages/layers/src/strategies/organic-wards.ts, src/presets.ts, test/wards.test.ts
Do:
- complete §6.5.2 on top of the existing WIP; reuse the shared ring wall, lots and crossings
- sweep both presets with the town shape metrics and kind assertions (wall + gates for walled)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wards.test.ts` passes, 0 violations.
Out of scope: performance.

**Step 13 — Map CityParams onto settlement requests.**  model: sonnet · parallel-ok: no · depends: Step 12
Goal: every CityParams v1 fixture plans and generates valid output.
Read: §6.7, §7.1, FR-70, FR-71
Files: packages/layers/src/planner/{cityparams,plan}.ts, test/cityparams.test.ts
Do:
- 40 fixtures per the old Step 13 (all flag-combination classes, Brightwater example); `notes` lists `farms`
Done-check: `node --test packages/layers/test/cityparams.test.ts` passes with 40 fixtures generating 0 violations.
Out of scope: CityParams v2.

**Step 14a — Tune rebinding and verify replay.**  model: sonnet · parallel-ok: no · depends: Step 13
Goal: REBIND/FRONTAGE/FORD values are set from measurements and regenerate-replay behaves on real presets.
Read: FR-83, Consumed contracts (Rebinding, Crossing rules), §13 (Behavioural)
Files: packages/core/src/ops/rebind.ts (values only), packages/layers/test/replay.test.ts, DECISIONS.md
Do:
- measure spacing/drift per kind; set the table under its invariant; log measurements in DECISIONS.md
- replay test: no-new-seed regenerate → all replayed; reseed → sensible rebinding
Done-check: `node --test packages/layers/test/replay.test.ts` passes and DECISIONS.md has the measured table.
Out of scope: performance.

**Step 14b — Bring city generation under 20 s.**  model: sonnet · parallel-ok: no · depends: Step 14a
Goal: the city preset meets §13's performance target, or the measured best is reported.
Read: §13 (Performance), §9b
Files: packages/layers/src/** (profiling-driven), packages/layers/scripts/timings.ts
Do:
- profile; reduce retries via better yield calibration and cheaper lot clipping; output for fixed seeds may change but must stay valid
- also measure P 150 000 and Ctrl+C latency; lower ORGANIC_MAX_POPULATION if needed (§4 Scale ceiling)
Done-check: `node packages/layers/scripts/timings.ts` reports city median < 20 s (or the card reports the best measured figure as an open question).
Out of scope: changing shapes.

**Step 14c — Fix the city s15 stall.**  model: sonnet · parallel-ok: no · depends: Step 14b
Goal: `generate({ preset: "city", seed: "s15" })` finishes within the §13 city budget, and the 20-seed city sweep passes with the §13 Shape thresholds unchanged.
Read: §13 (Performance, Shape), §9b
Files: packages/layers/src/geom2/boolean.ts, packages/layers/test/geom2.test.ts, packages/layers/src/shared/{town,lots}.ts and src/strategies/organic-streets.ts (s15 shape only), DECISIONS.md
State left by the first attempt (uncommitted in the tree; repro in `.test-build/prof/last.json`):
- Cause: `polygon-clipping` loops forever in its sweep line on a tiny `difference` (3 lot pieces minus one 8-vertex operand on the 0.1 m grid). Two edges leave the shared vertex (18, 297.8) at near-parallel angles, forming a 0.2 m wedge. k=0 throws "Unable to find segment"; `tryOp`'s fine snaps (1e-4…0.05) then only change float noise on a 0.1 m grid and hang.
- Fix in the tree: for on-grid inputs, `tryOp` skips the fine snaps, retries with a uniform sub-mm shift (`SHIFTS = [0, 1e-6, 1e-5]`), and only then uses the coarse snaps (`SNAPS` extended to 0.2, 0.5, 1). It comes with a geom2 regression test with a 20 s timeout. Rejected variants: dropping the fine snaps entirely broke ward-city s5 (INV-05), `toFixed` rounding hung town and wards, and a 0.5 snap gave an INV-L1 overlap on s15.
- With the fix, town and wards pass at 20 seeds. City s15 fails "overall compactness 0.49" against the 0.5 per-seed city floor.
Do:
- check the regression test fails or hangs without the fix; keep `onGrid` cheap (only after k=0 fails) so the city median stays < 20 s
- bring s15 overall compactness to ≥ 0.5 through generation (e.g. selection smoothing, suburb or shanty placement), not by changing thresholds, exempting seeds, or special-casing s15. If you can't without breaking other seeds, stop and report the measured values. The threshold decision is Alexey's
- log the snap/shift policy in DECISIONS.md
Done-check: 20-seed city.test.ts, town.test.ts and wards.test.ts pass (one blocking command at the end); `node packages/layers/scripts/timings.ts` reports city median < 20 s on a quiet machine.
Out of scope: thresholds, other presets' shapes.

**Step 15 — Regenerate gallery and write docs.**  model: haiku · parallel-ok: no · depends: Step 14c
Goal: the gallery covers every preset and the layers package is documented.
Read: FR-82, §7.1–7.3
Files: packages/layers/README.md, CONTRIBUTING.md, spikes/M2/gallery/index.html
Do:
- `npm run gallery -w @burgwright/layers` (all presets × 6 seeds, ward-* included)
- README: presets, planner, WaterSpec, roads/terrain inputs; CONTRIBUTING "adding a layer strategy" example
- run `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` on Node 22 (~/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin) and 26 (the 20-seed sweeps were verified by the orchestrator at e9a1e6e; a 20-seed `npm test` takes > 2 h on this machine)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` exits 0 on both; gallery index lists all 11 presets.
Out of scope: setting M2 done (the orchestrator does that after CP-M2b).

**Step 16a — Ward-city bridges must lead somewhere.**  model: sonnet · parallel-ok: yes · depends: Step 15
Goal: every bridge in organic.wards joins street nodes that continue on both banks; no bridge ends in open land.
Read: §6.5.2, §6.4 (crossings), INV-07
Files: packages/layers/src/strategies/organic-wards.ts, packages/layers/test/wards.test.ts
Do:
- CP-M2b finding (Alexey, gallery ward-city s0 and s1): bridges lead to bare land with no road or lots. Step 12 creates bridges from Voronoi edges that cross the river, between their two land-side street nodes. Find why a far-bank end is left without streets: pruned later, outside the town, or never grown
- either keep the far-bank streets (and lots, if within the town) or don't build that bridge; the bridge cap and "nearest the market first" still apply
- add a wards.test.ts assertion: each bridge's endpoints have street degree ≥ 2 beyond the bridge, or one end touches the frame edge
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wards.test.ts` passes with the new assertion; if shared code changed, the sweeps of its other users too.
Out of scope: other presets, shapes.

**Step 16b — Cleanup: village crossing test sample, gallery wards default.**  model: haiku · parallel-ok: yes · depends: Step 15
Goal: `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` is clean, and the gallery includes ward-* by default.
Read: §13 (village crossings), FR-82
Files: packages/layers/test/village.test.ts, packages/layers/scripts/gallery.ts
Do:
- the river-village ford/ferry assertion samples max(SEEDS.length, 6) seeds (at 3 seeds it saw 1 ferry, 0 fords); other assertions keep SEEDS
- gallery.ts includes ward-* by default (drop the `--wards` requirement) and its stale header comment ("except ward-* until CP-M2a") is updated
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/village.test.ts` passes, and `node packages/layers/scripts/gallery.ts --help` (or reading the preset list) shows ward-* included.
Out of scope: regenerating the gallery.

**Step 16c — Bridge-end streets can still become main streets.**  model: sonnet · parallel-ok: no · depends: Step 16a
Goal: a main street whose route runs over a ward-city bridge is `street` class end to end, with no lane segment at a bridgehead.
Read: §6.5.2, §6.4 (crossings)
Files: packages/layers/src/strategies/organic-wards.ts, packages/layers/test/wards.test.ts
Do:
- 16a retagged the non-bridge edges at each bridgehead from role `growth` to `crossing` so the dead-end pruning keeps them; the main-street walk (approach → market) only upgrades `growth` edges, so those edges stay lanes. Make the walk also upgrade them (they become role `main`, which the pruning keeps too), without upgrading the bridge edge itself or any other `crossing` edge
- wards.test.ts: for every main-street route (edges with the same `route`, approach → market) that uses a bridge, every edge on it is `street` class or wider; the test counts such routes over all seeds and fails if the count is 0 (if no seed routes a main street over a bridge, stop and report instead of weakening the test)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wards.test.ts` passes.
Out of scope: making bridges, castles or cathedrals start main streets (amendment 5).

**Steps 17a–17g — amendment 4 (townscape).** Sequential. Every card that changes shared town code
runs the 20-seed town, city and wards sweeps once before handing back (AGENTS.md step 5).

**Step 17a — Culture profiles, output unchanged.**  model: sonnet · parallel-ok: no · depends: Step 16a
Goal: landmark types and names come from a culture profile; `western-european` reproduces today's output byte-for-byte.
Read: §6.8, FR-43, FR-35, §6.5.3 (last paragraph), §7.1, §8.1
Files: packages/layers/src/culture/** (new), src/shared/town.ts, src/strategies/{village,organic-streets,organic-wards}.ts, src/planner/plan.ts, src/presets.ts, test/culture.test.ts (new)
Do:
- the profile registry and `western-european`: move today's hard-coded names, saint lists and worship types into it
- `culture` param on town and village layers (default `western-european`; unknown → `invalid-params` listing known ids); `SettlementRequest.culture`, `capital`, `mint` routed per §7.1 (capital and mint are only carried here; 17f uses them)
- test: for one seed of every preset, the output hash equals the hash before this card (record the hashes first)
Done-check: `node --test packages/layers/test/culture.test.ts` passes, and `BURGWRIGHT_SWEEP_SEEDS=3 npm test` passes.
Out of scope: civic rules, markets, wealth.

**Step 17b — Islands in the town's reach, island bridges** (done, then removed by Step 18a, amendment 7).  model: sonnet · parallel-ok: no · depends: Step 17a
Goal: river-town's island sits in the town and bridges use it as a stepping stone.
Read: §6.2 (step 5), §6.4, INV-05, INV-07, §13 (Islands)
Files: packages/layers/src/water/base-water.ts, src/shared/crossings*.ts (or wherever §6.4 lives), src/tuning.ts, test/water.test.ts, test/town.test.ts
Do:
- first island at the eligible reach nearest the frame centre within `ISLAND_TOWN_REACH`; then as before
- crossing via an island = two bridges + `junction` node on the island; counts once for `bridgeCap`; site rule per §6.4
- assertions per §13 Islands (river-town, 20 seeds)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/water.test.ts packages/layers/test/town.test.ts` passes; plus city and wards sweeps if shared crossing code changed.
Out of scope: wealth, markets.

**Step 17b2 — Main-street spines to bridges, the castle and an off-market cathedral.**  model: sonnet · parallel-ok: no · depends: Step 17b
Goal: in both town strategies, every bridge and the citadel reach the main market along main streets named from the culture profile.
Read: §6.5.7, FR-44, §6.5.1 (steps 3, 7, 9), §6.5.2 (step 4), §6.8 (interface, `western-european`), §13 (Spines)
Files: packages/layers/src/shared/spines.ts (new), src/strategies/{organic-streets,organic-wards}.ts, src/culture/** (the `streets` field), test/spines.test.ts (new), test/wards.test.ts
Do:
- add `streets` to `CultureProfile` and to `western-european` per §6.8
- one shared `addSpines(g, …)` per §6.5.7, called in `organic.streets` after step 7 (crossings) and in `organic.wards` after the bridges and the gate→plaza walk, before the ward cuts
- test per §13 Spines; count bridge and citadel spines over all seeds and fail on 0
- wards.test.ts: the "river is bridged in most seeds" assertion uses `Math.floor(SEEDS.length * 0.75)` (was `ceil`; at 3 seeds ward-city s2, which has no far-bank streets, made it fail 2/3)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/spines.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts` passes (shared code: AGENTS.md step 5).
Out of scope: wealth, markets, civic; new street edges.

**Step 17c — Wealth and wealth-driven lots** (blocked after two attempts; superseded by Step 17c3, amendment 6).  model: sonnet (opus after two failures) · parallel-ok: no · depends: Step 17b2
Goal: every town lot has a wealth value that sets its frontage width and storeys, with a clear centre-to-edge gradient.
Read: §6.5.5, FR-41, FR-32, §6.5.1 (steps 8, 10), §6.5.2 (step 6), §8.2, §13 (Wealth, Shape, Performance)
Files: packages/layers/src/shared/{lots,town,districts}.ts, src/strategies/{organic-streets,organic-wards}.ts, src/size/**, src/tuning.ts, test/wealth.test.ts (new)
Do:
- wealth per frontage segment (§6.5.5) before subdivision; width = lerp(5.5, 20, w^1.5) ± 1 m; storeys by band; tags `wealth`; `District.wealth` = mean
- built-area estimate from the expected lot area under the width curve, so lot counts and compactness hold
- test the §6.5.5 invariants over 20 seeds for town, city and ward-town
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts` passes (shape and lot-count criteria unchanged); `node packages/layers/scripts/timings.ts --presets city` median < 20 s, or the figure reported.
Out of scope: building shapes (17d), markets, civic.
Attempt 1 (Sonnet, bbbb5f0, progress entry "blocked") — start from that commit, don't redo it:
- in: lots.ts `wealthAt`/`wealthWidth`, town.ts `wealthOf` per §6.5.5, tags, storeys, District.wealth; tuning `CORE_MEAN_W15` 0.18, `SUBURB_MEAN_W15` 0.05, `expectedWidth`; size/model mean lot area from the curve (210 m², measured ≈ 180 before and after); organic-streets growth `meanW` = core width + 0.5, rCore factor 1.3 → 1.38; wealth.test.ts (R_core proxy = 85th-percentile market distance; inner-sample floor relaxed 5 → 3, not re-run)
- still failing at 20 seeds: city core median 0.67 (< 0.70), overall 0.64; confluence-town core 0.79 (< 0.80); ward-city s10 INV-05 lot overlaps water (wards uses builtAreaM2 × 1.15 directly, target area ≈ 12% smaller now — suspect)
- agent's lead: suburb lots got narrower and spread outward; try a suburb width floor (≈ 8 m) or a higher `SUBURB_MEAN_W15`, then rCore. Measure one preset at 5 seeds per try (`BURGWRIGHT_SWEEP_SEEDS=5`), run the full 20-seed done-check once at the end
- §13 thresholds are Alexey's: don't relax them; if they can't be met, stop and report the measured medians
- then re-pin culture.test.ts hashes for the presets that changed, and run timings.ts

**Step 17c3 — Wealth re-plots lots after selection (delta on 17c).**  model: sonnet · parallel-ok: no · depends: Step 17b2
Goal: town lots carry wealth, widths and storeys per §6.5.5, and every §13 Shape threshold passes, because selection is the same as before 17c.
Read: §6.5.5, §6.5.1 (steps 8, 9), §6.5.2 (step 6), FR-21, FR-32, FR-41, §8.2 (built-area estimate), §13 (Wealth, Shape, Performance)
Files: packages/layers/src/shared/{lots,town,replot}.ts (replot new), src/strategies/{organic-streets,organic-wards}.ts, src/size/model.ts, src/tuning.ts, test/wealth.test.ts, test/culture.test.ts, the FR-21 count test
Do:
- keep from the 17c attempts: `wealthOf` and its bonuses and noise, `wealth` tags, storeys, `District.wealth`, the wards plaza clip to its largest dry piece, wealth.test.ts
- revert the selection and sizing tuning to its values at df7e479: lot cutting at `LOT_DIMS` width (no `wealthAt` at subdivision), the size/model mean lot area, the organic-streets rCore factor and growth `meanW`, the wards built-area factor. Drop `SUBURB_WEALTH_FLOOR` and `CORE_MEAN_W15`/`SUBURB_MEAN_W15` if they become unused
- implement re-plotting per §6.5.5 after pruning (both strategies), and FR-21 counting in base-plot equivalents
- re-pin culture.test.ts hashes for changed presets
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts packages/layers/test/culture.test.ts` passes, run once at the end as one blocking command (~35 min); `node packages/layers/scripts/timings.ts --presets city`: report the median and the load average (`uptime`) next to it.
Out of scope: building shapes (17d), markets, civic; changing any §13 threshold (if one can't be met, stop and report the measured medians).

**Step 17d — Merchant and courtyard houses.**  model: sonnet · parallel-ok: no · depends: Step 17c3
Goal: rich lots carry merchant houses and courtyard houses per §6.6.
Read: §6.6, FR-40, FR-19 (Consumed contracts: Buildings)
Files: packages/core/src/derive/{rules,buildings}.ts, packages/core/test/derive*.test.ts, packages/layers/test/wealth.test.ts
Do:
- the two new cases keyed on tag `wealth` ≥ `WEALTH_MERCHANT` (constant mirrored in core derive, with a comment naming the layers constant); lots without the tag are unchanged
- property test: footprints inside the lot, no overlaps, ≥ 12 m², court ≥ 25% of the enclosure; city has ≥ 1 courtyard house over 20 seeds
Done-check: core derive tests pass and `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts` passes.
Out of scope: lot geometry.

**Step 17e — Secondary markets.**  model: sonnet · parallel-ok: no · depends: Step 17d
Goal: towns get typed secondary markets by population at the waterfront and gates.
Read: §6.5.4, FR-35, §8.1, §13 (Markets)
Files: packages/layers/src/shared/town.ts, src/strategies/organic-wards.ts, src/culture/**, src/tuning.ts, test/markets.test.ts (new)
Do:
- count, sites and merged lots per §6.5.4; landmark `market` with tag `goods`, name from the profile
- assertions per §13 Markets
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/markets.test.ts` passes, plus the town, city and wards sweeps.
Out of scope: civic buildings.

**Step 17f — Civic buildings.**  model: sonnet · parallel-ok: no · depends: Step 17e
Goal: the profile's civic set appears by population, site and precondition.
Read: §6.5.6, §6.8, FR-42, §7.1 (capital, mint), §13 (Civic)
Files: packages/layers/src/shared/town.ts, src/strategies/organic-wards.ts, src/culture/**, test/civic.test.ts (new)
Do:
- apply rules in order; merged lots; landmark with footprint and profile name; skip with INFO when no site
- `mint` precondition from layer param `mint` (planner default = `capital`)
- `areaM2` per civic type in `western-european`: 17a left placeholders; set plausible ranges (medieval footprints), each with a one-line justification in DECISIONS.md, marked [VERIFY]
- assertions per §13 Civic, incl. `capital: true, mint: false` → no mint, and `mint: true` on a non-capital → a mint
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/civic.test.ts` passes, plus the town, city and wards sweeps.
Out of scope: new profiles.
Attempt 1 (Sonnet, 132b92c + e005394, blocked) — start from that commit, don't redo it:
- in: shared/civic.ts `placeCivic` (after markets in `finishTown`), lot claims (never market/parish lots; rich lots last), gate-site fallback to core lots nearest the envelope edge, `TownPlan.mint`, civic.test.ts, DECISIONS entries (areaM2 [VERIFY], lot claim, gate fallback). civic/town/city/wards/markets passed at 20 seeds before the rich-lot ordering
- failing: wealth.test "city: rich lots carry merchant and courtyard houses" → courtyard 0 over 20 seeds; culture.test pins are stale (re-pin the 8 town/city/ward presets)
- cause to fix first: 17d's courtyard rule (core `derive/rules.ts`) adds a 50% roll and a depth ≥ 26 m test that §6.6 doesn't have. Per §6.6 every lot meeting the merchant conditions and area ≥ 600 m² gets a courtyard house, falling back to a merchant house only when the court geometry fails. Remove the roll; keep a depth check only if the geometry needs it (say so in DECISIONS.md)
- then measure on city 20 seeds: eligible courtyard lots (wealth ≥ 0.7, width ≥ 12, area ≥ 600) before and after `placeCivic`; if civic takes them all, make civic skip courtyard-eligible lots while other sites exist
- don't weaken the §13 courtyard assertion. Done-check additionally: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts packages/layers/test/culture.test.ts` and core derive tests pass

**Step 17f2 — Find and fix the city generation slowdown.**  model: sonnet · parallel-ok: no · depends: Step 17f
Goal: city generation is back under the §13 Performance target (20 s median), or the cause is measured and reported.
Read: §13 (Performance), §6.5.1, §6.5.7, §6.5.5 (re-plotting)
Files: whatever the profile points at under packages/layers/src (shared/town.ts, shared/spines.ts, shared/replot.ts, shared/crossings.ts, strategies/*); packages/layers/scripts/timings.ts
Do:
- context: 14b measured city median 16.9 s at 43e280d (quiet machine); 17c3 measured 46.3 s (load 1.3). The dev machine is an i3-4370 (4 threads): always report `uptime` next to a timing
- find the regression: per-phase timings (`timings.ts` / phase logs) at HEAD vs 43e280d on city s0–s2; bisect the code commits between them if the phases don't point at it
- fix the cause without changing output where possible (same-seed hash unchanged); if the fix changes output, run the town/city/wards 20-seed sweeps once and re-pin culture.test.ts hashes
- if the regression is inherent to the features (spines, islands, re-plot, wealth, civic), don't trade features away: stop and report per-phase numbers; Alexey then decides whether to loosen the target for cities only
Done-check: `node packages/layers/scripts/timings.ts --presets city` median < 20 s with `uptime` load < 1.5, or a per-phase table before/after with the cause named; tests touched by the change pass at 20 seeds.
Out of scope: changing the §13 target; ward-city unless the same cause applies.

**Step 17f3 — Make wealth re-plotting cheap.**  model: sonnet · parallel-ok: no · depends: Step 17f2
Goal: city generation median ≤ 25 s (target 20 s) by re-implementing re-plotting's geometry; §6.5.5 behaviour unchanged, output may change.
Read: §6.5.5 (Re-plotting), §13 (Performance, Shape, Wealth), INV-L1, INV-L2
Files: packages/layers/src/shared/replot.ts, packages/layers/test/culture.test.ts (re-pin)
Do:
- 17f2 findings (profile, city s0): replot 18.9 s of ~40 s (subdivide 11.4, the rest < 2 each); about half is polygon-clipping difference/union/intersection per re-cut range, about 20% GC. 17f2's output-neutral fixes (bbox neighbour filter, `clash()` prefilter, cached grown outlines) are in; window-clipping the block to the run first gave 34 s (output changes)
- base lots in a run are strips perpendicular to one frontage chord: re-cut with half-plane cuts (`intersectConvex` or a strip-splitting routine) on the run's strips, merging by concatenation of adjacent strips, instead of general boolean ops on the run's union; use polygon-clipping only for non-convex leftovers
- keep the §6.5.5 rules and the geometry fallback (a run whose re-cut fails keeps its base lots); report the fallback share before/after
Done-check: `node packages/layers/scripts/timings.ts --presets city` median ≤ 25 s, reported with `uptime`; `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/wealth.test.ts packages/layers/test/town.test.ts packages/layers/test/city.test.ts packages/layers/test/wards.test.ts packages/layers/test/civic.test.ts packages/layers/test/markets.test.ts` passes in one run, then culture.test.ts after re-pinning.
Out of scope: changing §6.5.5 or the §13 target; subdivision speed.

**Step 17f4 — Fix the city/ward-city stall after 17f3.**  model: sonnet · parallel-ok: no · depends: Step 17f3
Goal: every city and ward-city seed s0–s19 generates within 120 s, and the 17f3 sweeps pass.
Read: §6.5.5 (Re-plotting), §13 (Performance), INV-L1, INV-L2
Files: packages/layers/src/shared/replot.ts (and src/geom2/boolean.ts only if the stall is in the clipper wrapper), packages/layers/test/culture.test.ts (re-pin)
Do:
- findings (orchestrator, 2026-11-20, at 7fe3e5f, load ≈ 2.3): per-file 20-seed runs with a 1 h timeout each — town.test passes (6/6, 19.5 min); wealth, city, wards, civic and markets all time out at 1 h with no TAP output; the combined run also timed out at 3 h. 17f3 measured city s0–s4 at 24.4 s median, so some later city/ward-city seed stalls (or is pathologically slow)
- find the seed(s): generate city and ward-city s0–s19 one at a time with a 120 s timeout each (one script, one blocking command), log seed → seconds or TIMEOUT
- on a stalling seed, locate the loop (e.g. `node --cpu-prof` with a timeout, or phase logs). Prime suspects: 17f3's new paths in replot.ts (the 0.5 m shifted-copy bridging union, the cheap/strict two-pass, `win()`), and the polygon-clipping sweep-line loop on near-parallel, on-grid edges seen in step 14c (boolean.ts has shift/snap retries — check the new calls go through them)
- fix without giving up the 17f3 speed (city median ≤ 25 s); keep the fallback rule (a run whose re-cut fails keeps its base lots) as the escape hatch, e.g. a per-run work bound
Done-check: per-seed script shows every city and ward-city seed < 120 s; then per file, three at a time (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{wealth,city,wards,civic,markets}.test.ts` all pass; culture.test.ts re-pinned and passing; timings.ts city median ≤ 25 s with `uptime`.
Out of scope: other re-plot behaviour, §13 targets.

**Step 17g — Gallery and docs for amendment 4.**  model: haiku · parallel-ok: no · depends: Step 17f4
Goal: the gallery shows the townscape changes and the README documents them.
Read: FR-82, §6.5.4–§6.5.6, §6.8, §7.1
Files: packages/layers/README.md, spikes/M2/gallery/index.html
Do:
- `npm run gallery -w @burgwright/layers`
- README: culture profiles (and how to add one), main-street spines, wealth, markets, civic buildings, `culture`/`capital`/`mint`
- `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` on Node 22 and 26
Done-check: the check exits 0 on both; the gallery lists all 11 presets.
Out of scope: setting M2 done.

**Step 17h — Clean the check after 17g: detlint and the 3-seed island test.**  model: sonnet · parallel-ok: no · depends: Step 17g
Goal: `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` exits 0 on Node 22.
Read: §13 (Islands), CONTRIBUTING.md (determinism)
Files: packages/layers/src/shared/{lots,town}.ts, packages/layers/test/town.test.ts, packages/layers/test/culture.test.ts (re-pin only if hashes move)
Do:
- detlint: `Math.pow(x, 1.5)` at shared/lots.ts:43 (`wealthWidth`) and shared/town.ts:116 (wealth) → the deterministic form detlint accepts (e.g. `x * Math.sqrt(x)`, or core `math/det.ts` if it has a power helper); if culture.test hashes move, re-pin them and say which
- town.test.ts river-town island assertions (≥ 80% in reach, ≥ 50% via island) sample `max(SEEDS.length, 6)` seeds, as village.test.ts does for crossings (at 3 seeds, 1/3 via island fails while 20 seeds gave 12/20)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 npm run check` exits 0 on Node 22 (one run, logged to a file; no 20-seed sweeps).
Out of scope: anything else in the check; the gallery.

**Step 18a — Remove river islands.**  model: sonnet · parallel-ok: no · depends: Step 17h
Goal: no river carries islands; the WaterSpec `islands` key is refused as unknown; the crossing code has no island path.
Read: §6.2 (step 5), §6.4, §6.5.7, §7.1 (WaterSpec), §7.3 (river-town), §8.2
Files: packages/layers/src/water/base-water.ts, src/shared/{crossings,approach,spines}.ts, src/presets.ts, src/tuning.ts, test/{water,town}.test.ts, test/culture.test.ts (re-pin)
Do:
- delete island generation, `ISLAND_TOWN_REACH`, `ISLAND_SPAN_SLACK`, the island branch of `measureSite`/`chooseSite`, `countBridges`' island pairing (a bridge counts once), multi-edge crossing records if they exist only for islands, and island handling in spines
- WaterSpec: drop `islands` (validator refuses it as an unknown key); river-town preset without islands; delete the island tests and the river-with-islands water sweep case
- `npm run detlint`; re-pin culture.test.ts hashes that move
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/water.test.ts packages/layers/test/town.test.ts` passes (one command, log to a file), then `node --test packages/layers/test/culture.test.ts`.
Out of scope: bridges/streets rule (18b), legend (18c).

**Step 18b — Streets and bridges serve houses.**  model: sonnet · parallel-ok: no · depends: Step 18a
Goal: no town street or non-approach bridge runs through empty land (Alexey's CP-M2b: ward-town s1, s2 and ward-city s2 empty streets; ward-city s0 west and east bridges onto 100–300 m of empty street).
Read: §6.4 (Town bridges land among houses), §6.5.1 (step 9), §6.5.2 (step 4), §6.5.7, §8.2, §13 (Served streets and bridges, Spines, Shape), INV-07
Files: packages/layers/src/shared/town.ts (pruning), src/strategies/organic-wards.ts, src/shared/{crossings,spines}.ts, src/tuning.ts, test/served.test.ts (new), test/culture.test.ts (re-pin)
Do:
- the served-street pruning and the town-bridge rule per §6.5.1 step 9 and §6.4, in both strategies; `crossing` role (16a's bridgehead retag) and main/spine roles no longer exempt an edge
- served.test.ts per §13; check the gallery cases named in the goal by generating those seeds and asserting no edge fails the rule
- `npm run detlint`; re-pin culture.test.ts
Done-check: per file, three at a time (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{served,town,city,wards,spines,wealth}.test.ts` all pass; then culture.test.ts. If the ward-city "bridged in most seeds" assertion fails, report the count; don't relax it.
Out of scope: islands, legend.

**Step 18b2 — Finish 18b: ward-city s13 bridge, served checks inside the sweeps.**  model: sonnet · parallel-ok: no · depends: Step 18b
Goal: §13 "Served streets and bridges" holds at 20 seeds, checked inside the existing town/city/wards sweeps (no separate regenerate-everything test), and culture hashes are re-pinned.
Read: §6.4 (Town bridges land among houses), §6.5.1 (step 9), §6.5.2 (step 4), §13 (Served streets and bridges)
Files: packages/layers/src/shared/{served,town}.ts, src/strategies/organic-wards.ts, packages/layers/test/{served.ts,town.test.ts,city.test.ts,wards.test.ts,culture.test.ts}; delete test/served.test.ts and test/served-city.test.ts
Do:
- 18b state (WIP commit ddd9ea4; its agent stopped on a usage limit): served pruning and the town-bridge rule are in (shared/served.ts, called from town.ts). 20-seed results: wards, spines, wealth, town, city pass; served.test passes; served-city.test fails only on `ward-city s13: town.0.se33` (a non-approach bridge without houses at a bridgehead)
- find why se33 survives (e.g. a bridge added or re-kept after the served check, such as `finishTown`'s second spines pass or a ward bridge outside the rule's view) and fix it in the rule's order, not by exempting it
- move the served assertions (helper in test/served.ts) into the existing per-seed loops of town.test.ts, city.test.ts and wards.test.ts, counting bridges checked over all seeds (fail on 0); delete served.test.ts and served-city.test.ts
- `npm run detlint`; re-pin culture.test.ts
Done-check: `ward-city` s13 generates with no served violation (one-off script); then per file, three at a time, ONE batch only (`xargs -P3`, 1 h timeout each; never start a second batch while one runs): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts` all pass; then culture.test.ts.
Out of scope: legend, islands.

**Step 18c — Map legend, regenerate gallery.**  model: haiku · parallel-ok: no · depends: Step 18b2
Goal: every gallery map carries a legend of the symbols it uses, a scale bar and its preset/seed.
Read: FR-82
Files: packages/layers/scripts/debug-svg.ts, spikes/M2/gallery/index.html
Do:
- legend box per FR-82, listing only symbol kinds present in the model, drawn last so it sits on top; readable at the gallery's thumbnail and full sizes
- `npm run gallery -w @burgwright/layers`; one rendered map checked by eye (one image)
Done-check: gallery regenerates 11 presets × 6 seeds with 0 violations; `npm run detlint` and `npm run typecheck` pass.
Out of scope: model changes.

**Step 19a — Demand-driven crossings.**  model: sonnet · parallel-ok: no · depends: Step 18c
Goal: every crossing in every town and village comes from a §6.4 demand, under the budget, spacing, navigation and fallback rules; the calibration setups give the §13 Bridges counts.
Read: §6.4, FR-31, §6.5.2 (step 4), §6.5.7, §8.2, §13 (Bridges, Served streets and bridges, Spines)
Files: packages/layers/src/shared/{crossings,approach,town,served}.ts, src/strategies/{organic-wards,village}.ts, src/tuning.ts (`BRIDGE_PARAMS`; remove `bridgeCap`, `BRIDGE_MIN_POPULATION`), test/bridges.test.ts (new: calibration setups + per-seed checks helper), test/{town,city,wards,village}.test.ts (wire the helper into the existing per-seed loops; replace 16a's 75% assertion), test/culture.test.ts (re-pin)
Do:
- `BRIDGE_PARAMS` and water classes; demands `through`/`straddle`/`district` with tag `demand`; first bridge by `popMin`; budget, spacing and navigation for further bridges; fallbacks with logged reasons; site scoring; internal-bridge 120 m check after lot selection
- remove `addExtraBridges`, `bridgeCap` and the wards crosser-ranked bridge loop; wards uses the shared demands
- minor bridges where streets cross water < 8 m (no preset may have any; then a unit test with a narrow stream spec covers it)
- `npm run detlint`; re-pin culture
Done-check: `node --test packages/layers/test/bridges.test.ts` (calibration setups, small) passes; then per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then `village.test.ts` and `culture.test.ts`.
Out of scope: served-street frontage rule (19b); era layers; editor.

**Step 19b — Streets need fronting houses.**  model: sonnet · parallel-ok: no · depends: Step 19a
Goal: no non-approach street without a fronting lot that has buildings or a landmark (Alexey's CP-M2b: town s2, ward-town s2).
Read: §6.5.1 (step 9), §13 (Served streets and bridges), INV-07
Files: packages/layers/src/shared/{served,town}.ts, src/tuning.ts (remove `STREET_LOT_REACH`), test/served.ts, test/culture.test.ts
Do:
- served test by touching (a kept lot with derived buildings touches the carriageway, or a landmark) [Amendment 9]; the connectivity exception stays (< 1% of edges)
- check town s2 and ward-town s2 by generating them; re-pin culture
Done-check: per file, three at a time, ONE batch: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges.

**Step 19b2 — Finish 19b: lot band under stub removal.**  model: sonnet · parallel-ok: no · depends: Step 19b (WIP d13cbd5)
Goal: §13 "Served streets and bridges" and the lot-count targets hold together at 20 seeds; town s2 and ward-town s2 have no house-less streets.
Read: §6.5.1 (step 9), §13 (Served streets and bridges, Shape), INV-07
Files: packages/layers/src/shared/{served,town}.ts, src/tuning.ts, test/served.ts, test/culture.test.ts, packages/layers/README.md (served section only)
Do:
- find the town seed at "lots 533 vs target 593" (20-seed town sweep at d13cbd5); confirm the cause (stub removal below the ±10% band, or the market-connectivity guard) with `STUB_EDGES=0`
- cap the stub budget at min(`STUB_LOT_SHARE` · lots, lots above 0.9 · N); fix the other cause if that is it
- generate town s2 and ward-town s2 and check no non-approach street lacks a touching house lot (one rendered image each at most)
- README served section matches §6.5.1 step 9; `npm run detlint`; re-pin culture
Done-check: per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges; strict frontage.

**Step 19b3 — Infill lots on connector streets.**  model: sonnet · parallel-ok: no · depends: Step 19b2
Goal: §13 "Served streets and bridges" (< 1% exceptions) holds for every preset at 20 seeds, ward presets included; town s2 and ward-town s2 have no house-less non-approach street.
Read: §6.5.1 (steps 8, 9), §6.5.5, §13 (Served streets and bridges, Shape), INV-07
Files: packages/layers/src/shared/{served,town,lots}.ts, test/served.ts (only if the tally needs the infill count), test/culture.test.ts, packages/layers/README.md (served section only)
Do:
- after the stub pass, cut infill lots along each still-unserved non-approach edge (both sides, zone lot dims, skip water + bank clearance, plaza, walls, special sites, existing lots); derived buildings; before wealth re-plotting
- band check after infill (stop infilling at +10% of N; log the rest as exceptions)
- debug: count infilled edges and lots per town at DEBUG
- generate town s2, ward-town s2 and ward-city s3 directly first (small script) and check exception counts drop; one rendered image each at most
- README served section; `npm run detlint`; re-pin culture
Done-check: per file, three at a time, ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; then culture.test.ts.
Out of scope: bridges; changing the stub rule or STUB_* constants.

**Step 19b4 — ward-city s11: lot-less lanes.**  model: sonnet · parallel-ok: no · depends: Step 19b3
Goal: ward-city s11 meets §13 "Served streets and bridges" within the ±10% lot band, so the ward presets' tally is < 1% at 20 seeds; the limit is not loosened.
Findings (19b3, 7ab20d7): s11 has 2548 street edges (other ward-city seeds ~1580) and 926 connectivity exceptions = 782 of the 785 unserved ward edges; infill filled 33 edges / 298 lots before the +10% band stopped it. Other 39 ward seeds: 3 unserved edges in ~37k.
Read: §6.5.1 (steps 5, 8, 9), §6.5.2, §13 (Served streets and bridges, Shape), INV-07
Files: packages/layers/src/strategies/organic-wards.ts, packages/layers/src/shared/{town,served,infill,graph}.ts, test/culture.test.ts
Do:
- generate ward-city s11 directly (small script) and find why it grows ~1000 extra lane edges without lots (one rendered image at most); compare with one normal seed
- fix the cause in generation (the street growth, not the served tally); if the fix needs a contract change, stop and report it
- `npm run detlint`; re-pin culture if hashes move
Done-check: ward-city s11 exception count < 1% of its edges (direct run); then ONE batch (`xargs -P3`, 1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts` (town/city only if shared/ files changed); then culture.test.ts.
Out of scope: infill, stub rule, served limits, bridges.

**Step 19c — Regenerate the gallery for CP-M2b.**  model: haiku · parallel-ok: no · depends: Step 19b4
Goal: the gallery shows amendment 8; the README describes demand-driven bridges.
Read: §6.4, FR-82
Files: spikes/M2/gallery/index.html, packages/layers/README.md
Do:
- `npm run gallery -w @burgwright/layers`; README bridge section per §6.4 (demands, budget, fallbacks, minor bridges); `npm run detlint`, `npm run typecheck`
Done-check: 66 maps, 0 violations; detlint and typecheck pass.
Out of scope: code changes.

**CP-M2b — Final gallery review.** After Step 15; re-review after Step 17g (amendment 4). The orchestrator puts spikes/M2/gallery/index.html,
shape metrics and timings to Alexey. M2 is set to `done` only after he accepts.

**Step 20 — Finer market search when the first finds none.**  model: sonnet · parallel-ok: yes (with M3a Step 16) · depends: — [Amendment 11]
Goal: a port town on a coast whose 150 m band falls between the first-pass grid points still gets a market.
Read: §6.5.1 step 2
Files: packages/layers/src/strategies/organic-streets.ts, packages/layers/test/markets.test.ts
Do: in `chooseMarket`, if the first pass finds nothing, search the same extent with a step ≤ 50 m
  (same filters and score); the first pass is untouched. Add a unit test with a site whose only dry
  band is narrower than the first-pass step. `npm run detlint`.
Done-check: the new test passes; the orchestrator then confirms the M2 preset hashes (12 presets × s0–s4)
  are unchanged and grid-port s7 s8 s10 s11 s17 s19 (M3a) generate.
Out of scope: market scoring; any other M2 rule.

**Step 21 — Bound every polygon-clipping call.**  model: opus · parallel-ok: yes (with M3a Step 21) · depends: — [Amendment 12]
Goal: no polygon-clipping call can loop forever; every recorded hang becomes a `PcBudgetError` that geom2's retry ladder absorbs; output hashes unchanged.
Read: FR-01, FR-04, §6.9, §12
Files: packages/layers/vendor/polygon-clipping/ (new), packages/layers/package.json, package-lock.json, packages/layers/src/geom2/boolean.ts, packages/layers/test/geom2.test.ts, packages/layers/test/fixtures/pc-hang/ (new), packages/layers/scripts/ (a dev capture script), PROVENANCE.md, DECISIONS.md
Do:
- Vendor `node_modules/polygon-clipping/dist/polygon-clipping.esm.js` (+ `.d.ts`, `LICENSE.md`) unchanged first, switch boolean.ts's import to it, keep `robust-predicates`/`splaytree` as exact-pinned deps; confirm hashes unchanged (commit this alone).
- Fixtures. (a) `city-s15`: `.test-build/prof/last.json` holds `[pa, pb]` for `pc.difference(pa, ...pb)`; snapped to 1e-4 (`Math.round(v/k)*k`) it hangs the stock library (raw: throws "Unable to find segment"). (b) `ring-city-s5`: at commit `87f9d94^`, `hash.ts ring-city s5` hangs in area.ts shrinkO (Step 19g). (c) `haussmann-city-s18`: at `a6fbe0c^` the hole grow in shrinkSafe hangs (Step 19j; `scripts/x19h-cache.ts` exists there). Capture (b)/(c) in a temporary git worktree (outside the repo tree, with its own node_modules copy) whose `node_modules/polygon-clipping` dist is wrapped to write each call's op and arguments to a file before calling; run with `timeout`; the last record is the hang. Store each fixture as `{source, op, args}` JSON.
- In each fixture, find the loop that spins (sweep loop vs ring walks) and record it in the vendored header comment; add counters there and in every other unbounded loop of that kind, throwing `PcBudgetError` per §6.9.
- Measure per-loop maxima over s0–s2 of every M2 and M3a preset with counting enabled (a dev-only hook, off in production), set the budget per §6.9's invariant, and note the numbers in the header.
- boolean.ts: `PcBudgetError` goes down the same path as other clipper errors in `tryOp`. Tests per §6.9.
- PROVENANCE.md (third-party vendored, MIT, patch summary), DECISIONS.md entry (vendoring; alternatives: input-cleanup only, worker watchdog — rejected by Alexey 2026-11-28).
Done-check: `node --test packages/layers/test/geom2.test.ts` passes, each fixture ≤ 2 s; `npm run detlint` rc 0; M2 hashes (12 presets × s0–s4) and M3a gallery seeds s0 of every preset identical to a5405bb. Full 20-seed sweeps: orchestrator, after hand-back. Copy the three fixture files to `~/opt/polygon-clipping-hang/fixtures/` (that directory exists; write only into `fixtures/`).
Out of scope: changing the SNAPS/SHIFTS ladder, despike, any output change.

**Step 21a — CityParams fixture fx18: a landing with no crossing.**  model: sonnet · parallel-ok: yes (with M3a Step 21a) · depends: Step 21
Goal: `cityparams.test.ts` passes for all 40 fixtures.
Read: §6.4, Section 0 INV-08, §12
Files: the water/crossing code that places landings (packages/layers/src/), packages/layers/test/cityparams.test.ts only if the test is wrong
Do:
- The orchestrator's M2-suite run at ceef58f fails "planFromCityParams + planSettlement + generate succeed for 40 fixtures": fx18 gives INV-08 "landing town.0.sne2 is not the end of any ford or ferry edge".
- First run that test at `a5405bb` (before Step 21): if it already fails there, the bug predates Step 21 — say so and find the commit with `git bisect` under `timeout`; if it passes there, Step 21's vendored clipper changed a result — report which call and stop (that is a contract question, not a local fix).
- Fix the landing so it is removed whenever its ford/ferry edge is dropped (or the edge kept).
Done-check: detlint rc 0 if src changed; `node --test packages/layers/test/cityparams.test.ts` passes; M2 hashes (12 presets × s0–s4) unchanged from ceef58f, or each change listed and explained.
Out of scope: everything else in the crossing planner.

**Step 22 — Despike every ring alike; intersectConvex with holes.**  model: sonnet · parallel-ok: no · depends: Step 21 [Amendment 12]
Goal: FR-04's despike and intersectConvex contracts hold; all hashes re-baselined once.
Read: FR-04
Files: packages/layers/src/geom2/boolean.ts, packages/layers/test/geom2.test.ts, packages/layers/test/culture.test.ts (re-pin), DECISIONS.md
Do:
- `toPc`: `(p.holes ?? []).map((h) => despike(h))`; unit test: a notched hole keeps its notch at any index.
- `intersectConvex`: correct for holes crossing/touching the clip boundary; the property test of FR-04 (≥ 200 random holed subjects, assert it hit crossing holes).
- Re-pin culture.test.ts; record the new M2 hashes (12 presets × s0–s4) in the progress entry as the new M2 baseline.
Done-check: geom2.test.ts passes; detlint rc 0; 3-seed sweeps (`BURGWRIGHT_SWEEP_SEEDS=3`) of every M2 and M3a preset 0 violations; record the M2 hash baseline commit. Full 20-seed sweeps: orchestrator.
Out of scope: M3a's `holesBySpike` (M3a Step 23 removes it); fromPc's default.

**Step 22a — town lot count below the ±10% band.**  model: sonnet · parallel-ok: no · depends: Step 22
Goal: FR-21 holds for every M2 preset at 20 seeds with margin: no seed below −8% or above +8%.
Read: FR-21, §6.5.1 (steps 8, 9), §6.5.5
Files: packages/layers/src/shared/{town,served,lots}.ts, packages/layers/src/tuning.ts, test/culture.test.ts (re-pin), DECISIONS.md
Do:
- The orchestrator's 20-seed run at 46ebb75 (after Step 22's despike fix) fails town.test.ts with "lots 529 vs target 593" (−10.8%); it passed at 90fb394. Find the seed and tabulate final lots / N for town, walled-town, city, ward-town, ward-city s0–s19 first (one script).
- Find which pass takes the count below the band (stub removal, served pruning, replot slivers, the market-connectivity guard) and make the rule of §6.5.1 hold: no removal pass takes the count below −10% of N. If the counts cluster near the band edge, fix the cause that biases them low rather than widen anything.
- Re-pin culture.test.ts; record the new M2 hash baseline (docs/design/M2-hash-baseline.txt).
Done-check: detlint rc 0; the table before/after in the progress entry; per file, two at a time, one batch (1 h timeout each): `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/{town,city,wards}.test.ts`; culture.test.ts passes.
Out of scope: planned-layer lots (M3a Step 21d); built cover (Step 23).

**Step 22b — Vendor the fixed polygon-clipping build.**  model: sonnet · parallel-ok: no · depends: Step 22a, M3a Step 23 [Amendment 14]
Goal: FR-01's vendored build (upstream 82b0ac2 + the four hang fixes at 4da7cb6) replaces 0.15.7, with §6.9's budget kept; all hashes re-baselined once.
Read: FR-01, §6.9
Files: packages/layers/vendor/polygon-clipping/, packages/layers/src/geom2/boolean.ts (only if the import or error names change), packages/layers/test/geom2.test.ts, packages/layers/test/fixtures/pc-hang/*.json (reference areas), packages/layers/test/culture.test.ts (re-pin), docs/design/M2-hash-baseline.txt, PROVENANCE.md, DECISIONS.md
Do:
- Build the ESM bundle from `~/opt/polygon-clipping-hang/polygon-clipping` at 4da7cb6 (its own `npm run build`; don't change that clone), or start from its `work/builds/final3.esm.js` if that is the same commit. Re-apply the step-budget patch from the current vendored file (every counter, `PcBudgetError`, the count hook); keep one neighbour-walk cap, throwing `PcBudgetError`. Replace the `process.env` read with the fixed 1 000 000 limits. Header: base commit, the four local commits, the patch.
- Re-measure the per-loop maxima over s0–s2 of every M2 and M3a preset with the count hook; set the constants to satisfy §6.9's invariant; record the maxima in the header.
- §6.9 tests: each fixture returns within 2 s with its reference area (compute once with polyclip-ts in a scratch dir outside the repo, as REPORT.md's `check-area.mjs` does; record the value and its source in the fixture; polyclip-ts is not a dependency); the test-only budget scale trips a fixture with `PcBudgetError` and geom2's op still returns.
- PROVENANCE row and one DECISIONS entry (alternatives: polyclip-ts, staying on 0.15.7). Re-pin culture.test.ts; write the new M2 baseline (12 presets × s0–s4) and M3a s0 hashes into the progress entry.
Done-check: detlint rc 0; geom2.test.ts passes; `hash.ts` on 12 M2 presets × s0–s4 and 6 M3a presets × s0–s2, 0 violations, before/after times (expect equal or faster); 3-seed sweeps of every M2 and M3a preset 0 violations. Full 20-seed sweeps: orchestrator.
Out of scope: removing M3a's clipper workarounds; upstreaming the fix.

**Step 23 — Covered blocks (FR-32, INV-L3).**  model: opus · parallel-ok: no · depends: Step 22 [Amendment 12] · split 2026-11-30 into 23, 23a, 23b (one agent ran out of turns on the whole)
Goal: no block land is lost: INV-L3 holds on every M2 and M3a preset.
Read: FR-32, §6.5.1 step 9, §7.4, §13 (Shape, Served streets)
Files: packages/layers/src/shared/{lots,town,replot,assemble,invariants}.ts, packages/layers/src/strategies/*.ts (only where lots are removed), packages/layers/src/geom2/boolean.ts (only if a boolean helper is missing), packages/layers/src/tuning.ts, packages/layers/scripts/cover.ts, packages/layers/test/*.ts, DECISIONS.md
Do:
- A first attempt (stopped at its turn limit, nothing committed) left its work uncommitted in the tree, backed up as `spikes/M2/step23-wip1.patch` (lots.ts, invariants.ts, assemble.ts, boolean.ts, tuning.ts, new scripts/cover.ts and x23*.ts diagnostics). It is unverified: read it, keep what is right, drop the rest; delete x23*.ts before committing.
- `scripts/cover.ts`; measure town, walled-town, city, ward-city s0–s4 at 463c087 (`git stash` or a worktree outside the repo) before your changes (baroque-residenz s3 town measured 79% lot cover, 35% built cover).
- Find every place block land is lost (prune, served passes, replot slivers, dropped pieces) and apply FR-32's rule; register INV-L3 (scoped mode).
Done-check: detlint rc 0; 3-seed sweeps of every M2 and M3a preset 0 violations, INV-L3 included (full 20-seed sweeps: orchestrator); cover.ts table before/after in the progress entry.
Out of scope: §6.6 derivation and built-cover tuning (Step 23a); gallery and hash baseline (Step 23b); planned-layer lots and derivation (M3a amendment 3).

**Step 23c — Street strips share their cut vertices.**  model: opus · parallel-ok: no · depends: Step 23 (partial: e93829b, a9100bf) [Amendment 12] · split 2026-11-30 into 23c, 23d, 23e (one agent ran out of turns on the whole; output-neutral fix 47180d3 from that attempt is kept)
Goal: the frontage strips of a block tile it along their cuts: neighbouring strips share identical cut vertices (no 0.1 m inset at a cut line). Measured, not yet INV-L3-clean.
Read: FR-32, §6.5.1 step 8, §7.4 (INV-L1, L2, L3 rows), §13 (time budget)
Files: packages/layers/src/shared/lots.ts, packages/layers/src/tuning.ts, packages/layers/test/*.ts (pinned hashes only), DECISIONS.md
Do:
- Earlier work on this, unverified, reusable where it fits: `spikes/M2/step23-wip2.patch` (after-the-fact gap closing), `spikes/M2/step23c-wip.patch` (a first go at cut-time conformity across lots, replot, infill, assemble, town), diagnostics in `spikes/M2/step23-diag/`. Take only the strip-cutting part here.
- Make strip subdivision cut neighbours on shared, identical vertices; the block's interior remainder (`yard`/`open`) shares the strips' inner vertices.
- `scripts/cover.ts` table (lot cover, INV-L3 blocks, other violations, seconds) for town, walled-town, city, ward-city s0–s2 at HEAD and after. INV-L3 stays unregistered; cover.ts reports it.
Done-check: detlint rc 0; the table in the progress entry with fewer INV-L3 blocks than HEAD; no new INV-L1/L2 on those seeds; 3-seed sweeps of town and city 0 violations (INV-L3 unregistered); pinned hashes re-pinned only where output changed, each named.
Out of scope: replot and infill (Step 23d); freed land, INV-L3 registration, time budget (Steps 23e1, 23e2).

**Step 23d — Replot and infill keep shared cut vertices.**  model: opus · parallel-ok: no · depends: Step 23c [Amendment 12]
Goal: wealth re-plotting (§6.5.5) and infill keep a block tiled: their new lots share identical vertices with their neighbours.
Read: FR-32, §6.5.5, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows)
Files: packages/layers/src/shared/{replot,infill,lots}.ts (lots.ts: yard pull-back only), packages/layers/test/*.ts (pinned hashes only), DECISIONS.md
Do:
- Reusable, unverified: the replot/infill parts of `spikes/M2/step23c-wip.patch`.
- Re-plotting merges or splits strips on the shared cut lines that Step 23c produces, so no gap or overlap appears at the new cuts. It keeps its neighbours' vertices: a re-plotted strip's back must not move into the yard behind it (Step 23c saw ~0.2 m, INV-L1 on city s1/s2).
- Carried over from Step 23c (DECISIONS.md, 2026-11-30): drop the 0.15 m yard pull-back in lots.ts so the yard/open remainder shares the strips' inner vertices, and drop re-plotting's 0.1 m band inset. Step 23c measured these, not strip cuts, as most of the uncovered land.
- cover.ts table for town, walled-town, city, ward-city s0–s2 before/after.
Done-check: detlint rc 0; the table in the progress entry, INV-L3 blocks down from Step 23c's table; no new INV-L1/L2; 3-seed sweeps of town, city, ward-city 0 violations (INV-L3 unregistered); pinned hashes re-pinned where changed, each named.
Out of scope: freed land, registration, time budget (Steps 23e1, 23e2).

**Step 23e1 — Freed land goes to neighbours or gardens.**  model: opus · parallel-ok: no · depends: Step 23d [Amendment 12] · split 2026-11-30 from 23e (one agent ran out of turns; its WIP is spikes/M2/step23e-wip.patch) · done dde53c4; its rule folded into FR-32 by Amendment 15
Goal: land freed by removed lots and lot-less block interiors is covered per FR-32, measured, not yet registered: INV-L3 blocks fall well below Step 23d's table, with no new INV-L1/L2.
Read: FR-32, §6.5.1 step 9, §7.4 (INV-L1, L2, L3 rows)
Files: packages/layers/src/shared/{lots,town,assemble}.ts, packages/layers/src/geom2/boolean.ts (only if the freed-land code needs it), packages/layers/src/strategies/*.ts (only where lots are removed), packages/layers/src/tuning.ts, packages/layers/scripts/cover.ts, packages/layers/test/*.ts (pinned hashes only), DECISIONS.md
Do:
- Reusable, unverified, never measured: `spikes/M2/step23e-wip.patch` (the previous 23e attempt: coverBlock-style freed-land pass in lots.ts, assemble.ts per face, COVER_*/GARDEN_* constants in tuning.ts, a boolean.ts change). Apply it first (`git apply`), measure with cover.ts, then keep, fix or drop parts. Also the freed-land parts of `spikes/M2/step23-wip2.patch`.
- Apply FR-32's rule to land freed by removed lots (prune, served passes, dropped slivers): the neighbour sharing its frontage, else a `yard` lot tagged `garden=1`; a block left with no lot is removed. Large lot-less interiors (e.g. town s0's outer block town.0.b1) are covered by the same rule.
- cover.ts table (lot cover, INV-L3 blocks, other violations, seconds) for town, walled-town, city, ward-city s0–s2 at HEAD and after.
- If a change touches boolean.ts (shared geometry), say so in the hand-back; the orchestrator runs the wider sweeps.
Done-check: detlint rc 0; the table in the progress entry, INV-L3 blocks down from Step 23d's (4100 over those 12 runs); no new INV-L1/L2 on those seeds; 3-seed sweeps of town, city, wards 0 violations (INV-L3 unregistered); pinned hashes re-pinned where changed, each named. Commit what is sound and hand back before ~80 tool calls.
Out of scope: residual INV-L3 blocks, registration, time budget, all-preset sweeps (Step 23e2).

**Step 23e2 — INV-L3 registered.**  model: opus · parallel-ok: no · depends: Step 23e1 [Amendment 12] [Amendment 15] · partial fd7624a (INV-L3 registered, residual slivers cut out; agent ran out of turns before its sweeps; rest in Step 23e3)
Goal: Step 23's goal: INV-L3 holds on every M2 preset and on the M2-strategy layers of the M3a presets, registered, with no new INV-L1/L2 violations and city/ward-city inside §13's time budget.
Read: FR-32, §6.5.1 step 9, §7.4 (INV-L1, L2, L3 rows), §13 (Shape, Served streets, time budget)
Files: packages/layers/src/shared/{lots,town,assemble,invariants}.ts, packages/layers/src/strategies/*.ts (only where lots are removed), packages/layers/src/tuning.ts, packages/layers/test/*.ts, DECISIONS.md
Do:
- Start from Step 23e1's table and hand-back: clear the residual INV-L3 blocks it lists (76 over town, walled-town, city, ward-city s0–s2: 12–120 m² slivers not yet cut out, and city s2's whole-face fallback), under FR-32 as Amendment 15 states it.
- Scope: INV-L3 checks blocks of the M2 strategies (organic.streets, organic.wards, village.forms); planned-layer blocks are extended by M3a Step 24. Log this in DECISIONS.md. Register INV-L3.
- Bring city and ward-city s0 inside §13's time budget.
- cover.ts table for town, walled-town, city, ward-city s0–s4 before/after, with seconds.
Done-check: detlint rc 0; 3-seed sweeps of every M2 and M3a preset 0 violations with INV-L3 registered (full 20-seed sweeps: orchestrator); city and ward-city s0 within §13's budget; the table in the progress entry; pinned hashes re-pinned where changed, each named.
Out of scope: §6.6 built-cover tuning (Step 23a); gallery and baseline file (Step 23b); planned-layer lots (M3a Step 24).

**Step 23e3 — INV-L3 on the M3a presets' town layer; Step 23e2's checks.**  model: opus · parallel-ok: no · depends: Step 23e2 (partial fd7624a) [Amendment 12] [Amendment 15] · done 7b492e5 except the time budget, deferred by Alexey to a perf card after Step 23a
Goal: Step 23e2's done-check holds at HEAD: INV-L3 (registered) holds on every M2 preset and on the M2-strategy layers of the M3a presets, no new INV-L1/L2, city and ward-city s0 inside §13's time budget.
Read: FR-32, §7.4 (INV-L1, L2, L3 rows), §13 (time budget)
Files: packages/layers/src/shared/{lots,town,assemble,invariants}.ts, packages/layers/src/geom2/boolean.ts, packages/layers/src/tuning.ts, packages/layers/test/*.ts, DECISIONS.md, docs/design/M2-progress.md
Do:
- First write Step 23e2's missing progress entry from `git show fd7624a` and its DECISIONS.md entry (state: partial, sweeps not run by it).
- Known failures at fd7624a (3-seed sweeps, INV-L3 registered): baroque-residenz s1 (town.0.b7v, 147 of 5420 m² uncovered) and s2 (town.0.bda, 458 of 4358 m²); haussmann-city s2 (town.0.b1, 3148 of 95 259 m²; town.0.b1a, 179 of 1812 m²); open-town-1900 s1 and planned-city s1 (town.0.bw, 852 of 4890 m², one of these two). All are town-layer (M2-strategy) blocks of M3a presets. Find why their land is uncovered (e.g. lots removed or clipped when the planned layer is built, after the town layer's cover pass) and cover it per FR-32 within the files above. If the fix needs planned-layer code (packages/layers/src/planned/), stop and report with the cause instead.
- Not yet run at fd7624a: town, walled-town, village, wards, water, ward-city sweeps; ring-city both shards; city/ward-city s0 time.
- cover.ts table for town, walled-town, city, ward-city s0–s4 at fd7624a and after, with seconds.
Done-check: detlint rc 0; 3-seed sweeps of every M2 and M3a preset 0 violations with INV-L3 registered (m3a-sweep-<preset>-a/-b both; one blocking run under `timeout` at the end; if out of turns, commit and hand back the exact command); city and ward-city s0 within §13's budget; the table in the progress entry; pinned hashes re-pinned where changed, each named.
Out of scope: §6.6 built-cover tuning (Step 23a); gallery and baseline file (Step 23b); planned-layer lots (M3a Step 24).

**Step 23a — Built-up cores (§6.6).**  model: opus · parallel-ok: no · depends: Step 23e3 [Amendment 12]
Goal: core and suburb built cover sit in §6.6's ranges; the built-cover test passes.
Read: §6.6, §7.4, §13 (Built cover)
Files: packages/core/src/derive/, packages/layers/src/tuning.ts, packages/layers/test/*.ts (built-cover test), DECISIONS.md
Do:
- §6.6 changes; tune the constants to the built-cover ranges (`scripts/cover.ts` from Step 23); built-cover test per §13.
- Report city and ward-city s0 seconds, run alone, before and after. §13's time budget is deferred to one perf card after this step (Alexey, 2026-12-01; at Step 23e3 city s0 took 30–32 s and ward-city s0 28 s against 25 s), so a slower result is reported, not fixed here.
Done-check: detlint rc 0; built-cover test passes; 3-seed sweeps of every M2 and M3a preset 0 violations; cover.ts table before/after in the progress entry.
Out of scope: gallery and hash baseline (Step 23b); planned-layer lots and derivation (M3a amendment 3).

**Step 23f — City time budget after Step 23's cover pass.**  model: opus · parallel-ok: no · depends: Step 23a [Amendment 12] · added 2026-12-01 (Alexey deferred the budget from Step 23e3 to one perf card after 23a)
Goal: city and ward-city s0 generate inside §13's budget (< 25 s each, run alone) with byte-identical output.
Read: §13 (Performance), FR-32, §7.4 (INV-L3 row)
Files: packages/layers/src/shared/{lots,assemble,replot,infill}.ts, packages/layers/src/geom2/boolean.ts, packages/layers/scripts/timings.ts, DECISIONS.md
Do:
- Measured: before Step 23, city s0 ~25 s and ward-city s0 ~22 s; after Steps 23e1–23a, city s0 26–32 s and ward-city s0 27–28 s. The extra time is the cover pass (lots.ts coverBlock, assemble.ts emitCovered/exact-land blocks, boolean.ts unionValid/ringRepair/differencePieces).
- Profile first (`--cpu-prof` or a per-phase timer), city s0 and ward-city s0, and put the top costs in the progress entry. Then speed up the hot spots without changing output: cheaper prefilters (bbox, area bounds) before boolean ops, skip work on blocks already within INV-L3's tolerance, reuse unions, avoid repeated quantize/validate passes.
- Output must stay byte-identical: `scripts/hash.ts` hashes of every M2 preset s0–s4 and every M3a preset s0–s2 at HEAD and after, all equal. A speed-up that changes a hash is dropped.
Done-check: detlint rc 0; hash lists equal (counts in the progress entry); city and ward-city s0 seconds, run alone, before/after (3 runs each, median); culture.test 4/4 unchanged. If 25 s cannot be reached with identical output, commit what is sound and report the best median and what stands in the way; the budget itself is Alexey's decision.
Out of scope: changing generation results; tuning constants; gallery and baseline (Step 23b).

**Step 23b — Gardens in the gallery; new M2 baseline.**  model: sonnet · parallel-ok: no · depends: Step 23f [Amendment 12]
Goal: the gallery shows gardens and the cover numbers; hashes re-pinned.
Read: FR-82, §13 (Built cover)
Files: packages/layers/scripts/{debug-svg,gallery}.ts, docs/design/M2-hash-baseline.txt, packages/layers/test/*.ts (pinned hashes only), DECISIONS.md
Do:
- debug SVG gardens + meta/index cover numbers (FR-82); M3a's gallery uses the same script, keep `--set m3a` working.
- Re-pin hashes; record the new M2 baseline.
Done-check: detlint rc 0; `node scripts/gallery.ts --presets town,city --seeds 1 --no-index` renders gardens and meta cover fields; `node scripts/gallery.ts --set m3a --seeds 1 --no-index` still runs.
Out of scope: planned-layer lots and derivation (M3a amendment 3).

**Step 23g — Town-layer lot overlaps after the cover pass (20 seeds).**  model: opus · parallel-ok: no · depends: Step 23b [Amendment 12] [Amendment 15] · fix card 2026-12-01
Goal: no INV-L1 on the town (M2-strategy) layer of any M2 or M3a preset over 20 seeds.
Read: FR-32, §7.4 (INV-L1, L2, L3 rows)
Files: packages/layers/src/shared/{lots,assemble,replot,infill,town}.ts, packages/layers/src/geom2/boolean.ts, packages/layers/src/tuning.ts, DECISIONS.md
Do:
- The full 20-seed sweep at da85f1a (green at 3 seeds) fails INV-L1 "lot town.0.X overlaps lot town.0.Y" on: walled-town s19 (lra/lrc); baroque-residenz s6 (l2pg/l2pj, l2pi/l2pm); grid-port s7 (l24l/l24m), s10 (l1sd/l1se), s12 (l38u/l38v); haussmann-city s9 (l419/l41a), s18 (l605/l607); open-town-1900 s16 (lsk/lsl); planned-city s13 (l4p9/l4pa); ring-city s8 (lgy/lgz), s17 (l4hi/l4hj). Before Step 23 these seeds were clean (full sweeps at 238860b, f93efde), so a Step 23c–23f pass (conformLots, replot neighbour update, infill shared side, coverBlock merges, exact-land blocks) makes the overlap.
- Reproduce with `scripts/hash.ts` on the fastest seeds first (walled-town s19, open-town-1900 s16), find which pass creates each pair (diff lots before/after each pass), fix the cause; check it covers all the listed seeds.
Done-check: detlint rc 0; `node scripts/hash.ts` on every listed preset/seed 0 violations; 3-seed sweeps of town, city, wards, village 0 violations; culture.test re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: the planned-layer INV-L2 failures (M3a Step 21j); the other M2 failures (Step 23h).

**Step 23h — Other Step 23 regressions at 20 seeds.**  model: opus · parallel-ok: no · depends: Step 23g [Amendment 12] [Amendment 15] · fix card 2026-12-01 · done 5589d2d except haussmann-city s16 (→ Step 23i)
Goal: the remaining M2-side failures of the da85f1a 20-seed sweep pass.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L2, L3 rows), M1 INV-06 as restated in §0, the civic rules (§6.5 civic set)
Files: packages/layers/src/shared/{lots,assemble,replot,infill,town}.ts, packages/layers/src/strategies/*.ts (only where the cause is), packages/layers/src/tuning.ts, DECISIONS.md
Do:
- Failures (check first whether Step 23g fixed some): city s16 INV-06 "lot town.0.l1m4 does not front its street edge town.0.se52" (also fails civic, markets, wealth tests for s16); ward-city s7 INV-L2 "block town.0.b4k overlaps block town.0.b4l"; haussmann-city s4 INV-L2 "block town.0.b1l overlaps block town.0.b1m"; INV-L3 grid-port s17 (town.0.b8j, 272 of 10 661 m²) and haussmann-city s16 (town.0.bsu, 6 of 481 m²); civic.test "ward-city s4: townhall area" (townhall lot area outside 0.7×min…1.35×max, likely a garden or merge grew it); village.test "village.forms cluster: knot compactness 0.58" (< 0.6; find the seed).
- One cause at a time, fastest seed first; fix causes, not tests.
Done-check: detlint rc 0; `node scripts/hash.ts` on each listed preset/seed 0 violations; civic.test and village.test pass at BURGWRIGHT_SWEEP_SEEDS=20 for the failing preset only if quick, else the named seeds; 3-seed sweeps of town, city, wards, village 0 violations; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-layer lots outside town blocks (M3a Step 21j).

**Step 23i — haussmann-city s16: yard with a hair-thin arm leaves a block uncovered.**  model: opus · parallel-ok: yes (with M3a Step 21j) · depends: Step 23h · fix card 2026-12-01
Goal: haussmann-city s16 has no INV-L3 violation; no yard lot carries a near-zero-width arm.
Read: FR-32, §6.5.1 step 8, §7.4 (INV-L1, L2, L3 rows)
Files: packages/layers/src/shared/{lots,assemble}.ts, packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Found by Step 23h: town.0.bs3 (481 m², 5.7 m² uncovered) is already uncovered in the town layer's output. One yard lot (a subdivide remainder piece) has an arm ~0.05 m wide running back along the block edge, so unionValid of the block's lots is not simple, emitCovered fails and the whole face is emitted uncovered. Giving the slivers to neighbours did not help.
- Drop or despike near-zero-width arms of yard/open remainder pieces in subdivide's yard pass (before cover), so the union stays simple; the dropped land is then freed land under FR-32.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s16` has no INV-L3 (the planned-lot INV-L2 is M3a Step 21j's); 3-seed sweeps of town, city, wards, village 0 violations; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-layer lots outside town blocks (M3a Step 21j).

**Step 23j — Town-layer failures of the 04da1eb 20-seed sweep.**  model: opus · parallel-ok: no · depends: Step 23i [Amendment 12] [Amendment 15] · fix card 2026-12-01
Goal: the town (M2-strategy) layer passes INV-L1, INV-L2 and M1 INV-03 on every seed listed below.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), M1 INV-03 as restated in §0
Files: packages/layers/src/shared/{lots,assemble,replot,infill,town}.ts, packages/layers/src/geom2/boolean.ts, packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 04da1eb (after Steps 23g–23i) fails only on these town-layer outputs:
  - INV-L2 "block town.0.X overlaps block town.0.Y": haussmann-city s4 (b1t/b1u; Step 23h had fixed b1l/b1m on this seed, so a later pass, likely Step 23i's dropArms, brings it back), planned-city s6 (bd2/bd3), ring-city s0 (bf9/bfb).
  - INV-L1 "lot town.0.l11k overlaps lot town.0.l11l": grid-port s9.
  - INV-03 "lots town.0.l41o: polygon area ≤ 1 m²": city s5 (fails the city, civic, markets, spines and wealth tests).
- Find which pass makes each one (diff blocks/lots before and after each pass), fastest seed first (city s5, then grid-port s9); fix causes, not tests. A lot under 1 m² should never be emitted: it is freed land under FR-32.
Done-check: detlint rc 0; `node scripts/hash.ts` on each listed preset/seed 0 violations; `node scripts/hash.ts haussmann-city s16` still 0 violations (Step 23i); 3-seed sweeps of town, city, wards, village 0 violations; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-area.test "E outside O" (pre-existing, M3a).

**Step 23k — INV-L3 and citadel reach after Step 23j (a404f3f 20-seed sweep).**  model: opus · parallel-ok: yes (with M3a Step 21k) · depends: Step 23j [Amendment 15] · fix card 2026-12-01
Goal: baroque-residenz s9 and confluence-town s10 have no INV-L3; city s13's citadel reaches the main market over main streets.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), the spines rule (§6.5 main streets)
Files: packages/layers/src/shared/{lots,assemble,replot,town}.ts, packages/layers/src/geom2/boolean.ts, packages/layers/src/strategies/*.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at a404f3f (after Step 23j) fails, all new since 04da1eb: INV-L3 "block town.0.b1v is not covered by its lots (9.8 of 717 m² uncovered)" baroque-residenz s9; INV-L3 "block town.0.b66 … (55.8 of 2145 m² uncovered)" confluence-town s10; spines.test "city s13 citadel" unreachable over main streets. Suspect Step 23j's `unpinch()` (land behind a neck freed but not cut out of the block) and `unionValid` unfold change; confirm by diffing before/after 50ff21d.
- Fix causes, not tests; keep Step 23j's six seeds (city s5, grid-port s9, planned-city s6, ring-city s0, haussmann-city s4, s16) at 0 violations.
Done-check: detlint rc 0; `node scripts/hash.ts` on baroque-residenz s9, confluence-town s10, city s13 and Step 23j's six seeds 0 violations; spines.test for city s13 (narrow it to the seed if the file allows); 3-seed sweeps of town, city, wards, village 0 violations; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-layer junctions (M3a Step 21k); planned-area "E outside O".

**Step 23l — Town streets crossing each other without a junction.**  model: opus · parallel-ok: no · depends: Step 23k · fix card 2026-12-01
Goal: no town-layer street edge crosses another street edge of the same graph except at a shared node, over 20 seeds of every preset; a test catches it.
Read: §6.3, §6.5.1, §6.5.2, FR-32 (blocks are faces of the planarized graph), INV-07
Files: packages/layers/src/shared/{approach,graph,town,roads,growth,prune,crossings}.ts (only where the cause is), packages/layers/test/town.test.ts (add the check), packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Found by M3a Step 21k: on ring-city s10 the town layer emits approach street town.0.se129 (gate snyo → west → back to end node sne) crossing town.0.se12a 1.3 m before sne, with no junction; all current checks report 0 violations, so the blocks there come from a non-planar graph.
- Find the pass that leaves the crossing (approach routing, growth, pruning, or a re-emit) and fix it there: split both edges at a junction, or keep the edge clear. Then add a segment-crossing check over the town layer's street edges to town.test (all its presets × its seeds; count the edges tested so the test cannot pass empty).
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s10` has no town-layer crossing (verify with the new check logic on the saved model) and 0 violations; town.test and the 3-seed sweeps of town, city, wards, village pass; Step 23k's seeds (baroque-residenz s9, confluence-town s10, city s13) still 0 violations; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-layer planarize (M3a Step 21k, done); planned-area "E outside O".

**Step 23m — Regressions from Step 23l's stricter `grow()` (da03a6c 20-seed sweep).**  model: opus · parallel-ok: no · depends: Step 23l · fix card 2026-12-01
Goal: keep Step 23l's planarity (town.test `assertPlanarTown` passes) while restoring what it broke: given roads, river crossings, spine names, city fan shape and generation speed.
Read: §6.3, §6.4, §6.5.1, §6.5.2, §13 (Spines, Shape), FR-30, FR-85, INV-07
Files: packages/layers/src/shared/{graph,approach,roads,growth,spines,crossings,town}.ts (only where the cause is), packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at da03a6c (after Step 23l, c506524) fails, all new since a404f3f:
  - inputs.test "town s0: edges named London Road": a given road no longer appears (FR-85: given roads replace generated ones; `grow()` now refuses its path?).
  - town.test confluence-town "≥ 2 crossings" (aggregate over 20 seeds): river crossings went missing.
  - spines.test "a ward-city street named "Bridge Street"" (aggregate).
  - city.test "s11: symmetric road fan" (§13 Shape).
  - Speed: Step 23l slowed generation 30–50% (m3a-sweep-haussmann-city-a 1441 → 2060 s, wards 499 → 746 s, grid-port-a 619 → 876 s); percees.test (haussmann-city × 20) now hits its 3000 s test timeout. Bring the crossing checks back to Step 23f's speed (bbox or grid prefilter; no change in output from that part).
- Refusing a path must not lose a road the design requires (approaches, given roads, bridge streets, spines): route around, split at a junction, or join the edge hit, as §6.3/§6.5.2 allow.
- After fixing, report (do not chase) whether these also clear: planned-city s8 INV-L1 "lot town.0.l336 overlaps lot town.0.l3fm"; baroque-residenz s3 INV-07 "component of 41 node(s) starting at planned.0.sn10 is disconnected" (planned layer).
Done-check: detlint rc 0; inputs.test, town.test, city.test pass (BURGWRIGHT_SWEEP_SEEDS=20 for town.test confluence-town and city.test only if under ~10 min each, else the named seeds plus 3-seed); spines.test ward-city Bridge Street check (narrow by a copy of its logic if needed); `node scripts/hash.ts haussmann-city s0` time within 10% of a404f3f's; Step 23k/23l seeds (ring-city s10, baroque-residenz s9, confluence-town s10, city s13) still 0 violations and planar; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: planned-area "E outside O".

**Step 23n — City compactness under planar growth.**  model: opus · parallel-ok: no · depends: Step 23m · fix card 2026-12-01
Goal: city.test passes at 20 seeds with Step 23l/23m's planarity kept.
Read: §6.5.1, §6.5.2, §13 (Shape, Spines), FR-30
Files: packages/layers/src/shared/{graph,growth,town,spines}.ts, packages/layers/src/strategies/organic-streets.ts, packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Found by Step 23m (e5e0c21): with planar `grow()`, city compactness dropped: 3-seed median core 0.67 (< 0.70; s0 core 0.73 → 0.67); s9 overall 0.47 (< 0.5 floor; a404f3f 0.68); s14 core 0.46 (< floor; already so at Step 23l). 20-seed median core ≈ 0.72.
- Bring them back through generation (e.g. how a cut-at-crossing path or a re-routed radial affects growth order, selection smoothing, suburb placement), not by changing thresholds, exempting seeds or special-casing seeds. If you can't without breaking other seeds, stop and report the measured values; the threshold decision is Alexey's.
- Keep: no town-layer crossings (town.test `assertPlanarTown`), London Road (inputs.test), confluence-town ≥ 2 crossings, ward-city Bridge Street, Step 23m's speed (`hash.ts haussmann-city s0` ≈ 118 s alone).
Done-check: detlint rc 0; city.test at BURGWRIGHT_SWEEP_SEEDS=20 (one blocking command, timeout); town, inputs, wards, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: thresholds, other presets' shapes.

**Step 23o — Shape on major banks; city far banks.**  model: opus · parallel-ok: no · depends: Step 23n [Amendment 16] · fix card 2026-12-01
Goal: Shape thresholds apply to every major bank (§13 as Amendment 16 states it), and city passes them at 20 seeds.
Read: §13 (Shape), §6.5.1, §6.5.2, FR-84
Files: packages/layers/test/{shape,city,town,wards}.test.ts and test/shape.ts (rule only), packages/layers/src/shared/{growth,town,graph}.ts, packages/layers/src/strategies/organic-streets.ts, packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Test rule: a major bank holds ≥ MAJOR_BANK_SHARE (0.20) of the measured lots' area (core lots for core, formal lots for overall). Per-seed floors and the medians take every major bank; smaller banks are recorded only. Keep the existing thresholds.
- Measured at 38f301b (spikes/M2/step23-diag/banks.ts; results in ~/.cache/burgwright-runs/banks/city.tsv): city core median becomes 0.74; three seeds fail the 0.5 core floor on a major far bank: s4 (23% of core area, 0.44), s14 (35%, 0.48), s15 (23%, 0.47). Towns and ward-city: every major bank ≥ 0.74.
- Bring those far banks to ≥ 0.5 through generation (how the far bank grows from its bridges, selection, suburb placement), not thresholds, exemptions or special-cased seeds. If you can't without breaking other seeds, stop and report the measured values.
- Keep: town.test `assertPlanarTown`, inputs London Road, confluence-town ≥ 2 crossings, ward-city Bridge Street, speed (`hash.ts haussmann-city s0` ≈ 140 s alone, current).
Done-check: detlint rc 0; city.test at BURGWRIGHT_SWEEP_SEEDS=20 (one blocking command, timeout) passes; town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: threshold values; planned-area "E outside O".

**Step 23p — Crossing and citadel reach after Step 23o (70f913e 20-seed sweep).**  model: opus · parallel-ok: no · depends: Step 23o · fix card 2026-12-02
Goal: confluence-town s6 has no town streets crossing without a junction; every citadel reaches the main market over main streets, over 20 seeds.
Read: §6.3, §6.5.1 (steps 8–9), §6.5.2, the spines rule (§6.5 main streets), FR-32
Files: packages/layers/src/shared/{graph,approach,town,spines,crossings,growth,prune}.ts, packages/layers/src/strategies/organic-streets.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 70f913e fails: town.test "confluence-town s6: town streets crossing without a junction: town.0.se18 × town.0.senr at -235.0,80.0"; spines.test "4 unreachable: walled-town s12 citadel, city s2 citadel, city s9 citadel, city s12 citadel" (at a404f3f it was city s13 only; Step 23k fixed that one; Steps 23l–23n changed `grow()` and radials since).
- Find which pass leaves the crossing (an edge added after the planarity check, e.g. an approach or a pruned/re-grown radial) and fix it there. For the citadels: find why the citadel's spine is no longer a main street to the market (pruned, cut at a crossing, regrown elsewhere) and fix the cause. Do not exempt the citadel from served pruning beyond what §6.5.1 states (that exemption is an open question to Alexey).
- Fix causes, not tests, thresholds or special-cased seeds. Keep: town.test `assertPlanarTown`, confluence-town ≥ 2 crossings, inputs London Road, ward-city Bridge Street, §13 Shape on major banks (city.test 20 seeds).
Done-check: detlint rc 0; `node scripts/hash.ts` on confluence-town s6, walled-town s12, city s2 s9 s12 0 violations; town.test and spines.test narrowed to those seeds (or BURGWRIGHT_SWEEP_SEEDS=13 for spines if not narrowable; one blocking command, timeout) pass; town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. 20-seed sweeps: orchestrator.
Out of scope: speed (Step 23q); planned-area "E outside O"; planned-layer bearings (M3a Step 21l).

**Step 23q — Generation slowed 3–6× since Step 23j.**  model: opus · parallel-ok: no · depends: Step 23r · fix card 2026-12-02
Goal: the 20-seed sweeps run in the time they took at 04da1eb, with byte-identical output.
Read: §6.5.1 steps 8–9, FR-32, §13 (Built cover)
Files: packages/layers/src/shared/{lots,replot,assemble,graph}.ts, packages/layers/src/geom2/boolean.ts (only where the cost is), DECISIONS.md
Do:
- Sweep wall times (2 files in parallel, 20 seeds) at 04da1eb → a404f3f (Step 23j, 50ff21d) → 70f913e: percees.test 681 s → 2920 s → 3916 s (now over its 50-min test timeout); planned-network 352 → 1647 → 1605 s; spines 274 → 925 → 1031 s. Town-only files (town, village) did not slow. Suspect Step 23j's `unpinch()` / `REPLOT_MIN_SHARE` replot / `unionValid` unfold on large (haussmann-city, city) seeds, or a retry loop added in 23k–23n (`GROW_RETRIES`, `emitCovered` hole-free retry).
- Profile (`--cpu-prof` or per-phase timer) haussmann-city s19 and city s2 at HEAD and at 04da1eb; put the top costs and seconds in the progress entry. Speed up the hot spots without changing output: `scripts/hash.ts` hashes of every M2 preset s0–s4 and every M3a preset s0–s2 equal before and after. A speed-up that changes a hash is dropped.
Done-check: detlint rc 0; hash lists equal (counts in the progress entry); haussmann-city s19 and city s2 seconds alone, before/after. If the old times cannot be reached with identical output, commit what is sound and report the best times and what stands in the way.
Out of scope: changing generation results; tuning constants.

**Step 23r — river-town s3: sliver lots leave a block uncovered (INV-L3).**  model: opus · parallel-ok: no · depends: Step 23p · fix card 2026-12-02
Goal: river-town s3 has 0 violations; no block's lots are cut into interleaved slivers, over 20 seeds of the town presets.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), §13 (Built cover)
Files: packages/layers/src/shared/{lots,replot,assemble}.ts, packages/layers/src/geom2/boolean.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- After Step 23p (8ed3235) river-town s3 breaks INV-L3: "block town.0.b1k is not covered by its lots (23.2 of 818 m² uncovered)". Step 23p's agent found the block's lots cut into interleaved slivers (re-plotting / infill); the street layout change only exposed it. It makes town.test (≥ 4 seeds) and spines.test fail.
- Find which pass produces the slivers and fix it there (cut, merge or drop slivers so the block stays covered), not by loosening INV-L3 or special-casing the seed.
- Keep: town.test `assertPlanarTown`, confluence-town ≥ 2 crossings, inputs London Road, ward-city Bridge Street, Step 23p's seeds (confluence-town s6, walled-town s12, city s2 s9 s12, port-town s10) at 0 violations.
Done-check: detlint rc 0; `node scripts/hash.ts` on river-town s3 and Step 23p's seeds 0 violations; the 6 town presets × s0–s19 0 violations (one blocking script, ≤ 2 processes, timeout; counts in the progress entry); town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: citadel spines vs served pruning (open question to Alexey); speed (Step 23q); planned-area "E outside O".

**Step 23s — haussmann-city s4: town block uncovered (INV-L3) after Step 23r.**  model: opus · parallel-ok: no · depends: Step 23r · fix card 2026-12-02
Goal: haussmann-city s4 has 0 violations; INV-L3 holds over 20 seeds of every preset.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), §13 (Built cover)
Files: packages/layers/src/shared/{lots,replot,assemble}.ts, packages/layers/src/geom2/boolean.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 75b10a4 fails m3a-sweep-haussmann-city-a and percees-a on haussmann-city s4: "INV-L3: block town.0.bgj is not covered by its lots (6249.2 of 77756 m² uncovered)". It had 0 violations at 70f913e; the only src changes since are Step 23p (graph.ts `firstCrossing` touch, `insertSplitting`) and Step 23r (boolean.ts `tryOp` T-junction weld before coarse snaps). First bisect which one; a 7.8 ha town block is itself unusual — check whether the block should exist (a face that should have been split by streets) or whether its lots were dropped by a clipper result that changed with the weld.
- Fix the cause, not INV-L3 or the seed. Keep Step 23r's river-town s3 and Step 23p's seeds (confluence-town s6, walled-town s12, city s2 s9 s12, port-town s10) at 0 violations.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s4` and `river-town s3` 0 violations; the 6 town presets × s0–s19 0 violations (one blocking script, ≤ 2 processes, timeout; counts in the progress entry); town, wards, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: city s14 Shape (Step 23t); citadel spines (open question to Alexey); planned-layer percées (M3a Step 21n).

**Step 23t — city s14: far bank compactness under the floor after Step 23p.**  model: opus · parallel-ok: no · depends: Step 23s · fix card 2026-12-02
Goal: city passes §13 Shape on every major bank at 20 seeds again.
Read: §13 (Shape), §6.5.1, §6.5.2, FR-84
Files: packages/layers/src/shared/{growth,town,graph}.ts, packages/layers/src/strategies/organic-streets.ts, packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 75b10a4 fails city.test "s14: overall compactness 0.45 (bank 34% of area)" (floor 0.5). It passed at 70f913e (Step 23o); Steps 23p/23r changed where radials cut and how crossings split. Find why the s14 far bank grows less compact and fix it through generation, as Step 23o did, not thresholds, exemptions or special-cased seeds. If you can't without breaking other seeds, stop and report the measured values (spikes/M2/step23-diag/banks.ts measures per bank).
- Keep: town.test `assertPlanarTown`, confluence-town ≥ 2 crossings, inputs London Road, ward-city Bridge Street, haussmann-city s4 and river-town s3 0 violations.
Done-check: detlint rc 0; city.test at BURGWRIGHT_SWEEP_SEEDS=20 (one blocking command, timeout) passes; town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: threshold values; citadel spines (open question to Alexey); planned-area "E outside O".

**Step 23u — city s13, s15: lot overlaps (INV-L1) after Step 23s.**  model: opus · parallel-ok: no · depends: Step 23t · fix card 2026-12-02
Goal: city passes city.test at 20 seeds (INV-L1 and §13 Shape), without losing Step 23s's fix.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), §13 (Built cover, Shape)
Files: packages/layers/src/shared/{lots,assemble,replot}.ts, packages/layers/src/geom2/boolean.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Step 23t (no code change) found: Step 23s (221e675, `despikeOk` accepting > 1 m² of hair-thin loss) fixed city s14 Shape (overall 0.45 → 0.71) and haussmann-city s4 INV-L3, but broke city s13 (INV-L1: `town.0.l4eo` overlaps `town.0.lo2`) and s15 (`town.0.l4e0` / `town.0.l6h`). Reverting 23s's first call site (free pieces in `coverBlock`) removes both; the second (in `grown()`) is not the cause. In s13 a later `coverBlock` call on a 341 m² block with 3 lots gets a yard lot (l4eo) whose outer ring is the whole block with the other two lots as holes (net 135.4 m²); its hole for lo2 does not match lo2 (1.05 m² overlap on the 0.1 m grid). Trace in spikes/M2/step23t-diag/ (ov.ts, cb.log).
- Find which step builds a lot with holes (garden/yard emission, re-plotting or infill) and why its hole no longer matches the neighbour after despiking; fix that cause. Whether lots may carry holes is not stated in the doc: if you make "a cut-out or merge splits the piece instead of leaving a hole" the rule, log it in DECISIONS.md and report it.
- Keep: city s14 Shape and haussmann-city s4, river-town s3 at 0 violations; Step 23p's seeds (confluence-town s6, walled-town s12, city s2 s9 s12, port-town s10); town.test `assertPlanarTown`, confluence-town ≥ 2 crossings, inputs London Road, ward-city Bridge Street.
Done-check: detlint rc 0; city.test at BURGWRIGHT_SWEEP_SEEDS=20 (one blocking command, timeout) passes; `node scripts/hash.ts haussmann-city s4` and `river-town s3` 0 violations; the 6 town presets × s0–s19 0 violations (one blocking script, ≤ 2 processes, timeout); town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: citadel spines (open question to Alexey); `union()`/`difference()` dropping a piece whose hole touches its outer ring after rounding (noted by Step 23s; separate card unless it is the cause here); planned layer (M3a).

**Step 23v — Duplicate `perimeter` in lots.ts disables Step 23i under Bun.**  model: opus · parallel-ok: no · depends: Step 23u · fix card 2026-12-02
Goal: lots.ts loads under Node 22 and Bun with the same behaviour; Steps 23i, 23s and 23u's fixes all hold together.
Read: FR-32, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), §13 (Built cover, Shape)
Files: packages/layers/src/shared/{lots,assemble,replot}.ts, packages/layers/src/geom2/boolean.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Step 23s (221e675) added `function perimeter(r: readonly Vec[])` at lots.ts:531, a second declaration next to Step 23i's `perimeter(p: Polygon)` at :299. Node 22 refuses the file ("Identifier 'perimeter' has already been declared"), so every `node scripts/*.ts` run fails; Bun keeps the second one, so `dropArms()` (Step 23i) gets perimeter 0 and never drops an arm — 23i has been off in every Bun test since 221e675, including Steps 23s, 23u and M3a 21n's checks. Rename the 23s helper (e.g. `ringPerimeter`) and update its caller.
- Then re-run the checks of Steps 23i (haussmann-city s16 INV-L3), 23s (haussmann-city s4, city s14 Shape), 23u (city s13, s15 INV-L1) and 23r (river-town s3) with both fixes active, under Node. Fix whatever breaks at its cause (the interaction of `dropArms` with `despikeOk` and the hole-free yard split), not by turning one of them off.
- Add `npm run typecheck` to this card's done-check so a duplicate declaration is caught next time.
Done-check: detlint rc 0; `npm run typecheck` rc 0; lots.ts loads under Node 22; `node scripts/hash.ts` 0 violations on haussmann-city s4 s16, river-town s3, city s13 s14 s15; city.test at BURGWRIGHT_SWEEP_SEEDS=20 passes; the 6 town presets × s0–s19 0 violations (one blocking script, ≤ 2 processes, timeout); town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: citadel spines (open question to Alexey); planned layer (M3a).

**Step 23w — Town layer under M3a presets: ring-city s14 INV-L2, grid-port s5 INV-L3 (ae9b871 sweep).**  model: opus · parallel-ok: no · depends: Step 23v · fix card 2026-12-02
Goal: the town layer of every M3a preset has 0 INV-L1/L2/L3 violations over 20 seeds.
Read: FR-32, §6.3, §6.5.1 steps 8–9, §7.4 (INV-L1, L2, L3 rows), §13 (Built cover)
Files: packages/layers/src/shared/{lots,assemble,replot,graph,town}.ts, packages/layers/src/geom2/boolean.ts (only where the cause is), packages/layers/src/tuning.ts, packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at ae9b871 passes every M2 test file except spines (citadel; open question to Alexey), but fails two M3a presets in the town layer: ring-city s14 "INV-L2: block town.0.bf overlaps block town.0.bg" (fails m3a-sweep-ring-city-a, planned-lots, planned-network, planned-ring, planned-townscape); grid-port s5 "INV-L3: block town.0.bhh is not covered by its lots (122.5 of 931 m² uncovered)". Both are new since 75b10a4; town-layer changes since: Steps 23s (despikeOk), 23u (hole-free yard split), 23v (23i's dropArms active again, garden informal rule).
- Two overlapping blocks are faces of the street graph that should not overlap: find whether an edge was added or moved after faces were taken (town graph), or whether block polygons were changed later (clipping/rounding). For the INV-L3 block, find which lot pass leaves land uncovered. Fix the causes, not the invariants or the seeds.
- Keep the M2 presets green: the 6 town presets × s0–s19 and city.test 20 seeds at 0 violations, haussmann-city s4 s16 at 0 violations.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts ring-city s14` and `grid-port s5` 0 violations; the 6 town presets × s0–s19 0 violations (one blocking script, ≤ 2 processes, timeout); city.test at BURGWRIGHT_SWEEP_SEEDS=20 passes; town, wards, inputs, village 3-seed pass; pins re-pinned where changed, each named. Other 20-seed sweeps: orchestrator.
Out of scope: citadel spines (open question to Alexey); planned layer (M3a Step 21p); planned-area "E outside O".

**Step 23x — Citadel-spine guard in served pruning.**  model: opus · parallel-ok: no · depends: Step 23w [Amendment 17] · fix card 2026-12-02
Goal: in both town strategies, served pruning never cuts the citadel's main-street link to the main market; spines.test passes at 20 seeds.
Read: FR-44, §6.5.1 step 9, §6.5.2 step 4, §6.5.7, §13 (Spines, Served streets and bridges)
Files: packages/layers/src/shared/{served,town,spines}.ts, packages/layers/src/strategies/organic-wards.ts (only if its pruning path differs), packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 1ef0e32 fails only spines.test: "2 unreachable: city s12 citadel, city s13 citadel". Cause (Step 23p): served pruning removes house-less citadel-spine edges beyond the castle's anchor edge; the castle stays connected over lanes, so the connectivity guard does not fire.
- Implement the §6.5.1 step 9 citadel-spine guard (an edge on the citadel spine whose removal would leave the anchor without a `street`-class-or-wider path to the main market is kept and logged at DEBUG), and exclude guarded edges from the stub-removal pass. Guarded edges then get infill per step 9 like other guard-kept edges. Keep Step 23k's castle-as-special-site reading (now in the doc).
- Report how many guarded citadel edges remain logged exceptions (no infill fit) over city and walled-town s0–s19.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts city s12` and `city s13` 0 violations with the citadel reaching the market over main streets; the 6 town presets and city × s0–s19 0 violations and every citadel reaching the main market over `street`-class-or-wider edges (spines.test's check in one blocking diag script, ≤ 2 processes, each call under 10 min); spines.test at BURGWRIGHT_SWEEP_SEEDS=3 passes; town, city, wards, village 3-seed pass; pins re-pinned where changed, each named. spines.test at 20 seeds and other 20-seed sweeps: orchestrator.
Out of scope: bridge spines; planned layer (M3a); planned-area "E outside O".

**Step 26a — Remove organic.wards and the ward presets.**  model: sonnet · parallel-ok: no · depends: Step 23x · Amendment 19
Goal: the repo has one town strategy; `strategy: "wards"` is refused; no ward preset, test, sweep or gallery entry remains.
Read: §1, FR-50/51, §6.5.2, §7.1, §7.3, §13 (preset lists)
Files: packages/layers/src/strategies/organic-wards.ts (delete), src/presets.ts, src/planner/plan.ts, src/index.ts (registration), test/wards.test.ts (delete), tests that list ward presets (spines, served, built-cover, culture pins), scripts/gallery.ts, .github/workflows/sweep.yml and gallery.yml matrices, PROVENANCE.md, DECISIONS.md
Do:
- delete the strategy, its presets and tests; refuse `strategy: "wards"` with `invalid-params`; remove ward entries from test preset lists and CI matrices; keep geom2 Voronoi/Delaunay only if another module imports them (else delete with the strategy)
- PROVENANCE: mark TownGeneratorOS wards as no longer used
Done-check: typecheck rc 0; detlint rc 0; `grep -rn "wards\|ward-town\|ward-city" packages .github scripts` finds only the refusal and its test; 3-seed sweeps of town, city, inputs, culture pass (re-pin culture if only ward pins changed).
Out of scope: any other generation change.

**Step 26b — Measure holes: INV-T1, INV-T2 checks and the town outline.**  model: sonnet · parallel-ok: no · depends: Step 26a · Amendment 19
Goal: INV-T1 and INV-T2 exist as checks (not yet registered) and a table shows, per town preset × s0–s5, the largest empty disk and where it is.
Read: §7.4 (INV-T1, INV-T2), §8.1 (Town outline), FR-33, FR-34
Files: packages/layers/src/shared/outline.ts (new: town outline), packages/layers/src/invariants/holes.ts (new, exported, not registered), packages/layers/test/holes.test.ts (new, report-only), scripts/holes.ts (table)
Do:
- town outline per §8.1; empty-disk measure per INV-T1 on a ≤ 5 m grid (distance transform, deterministic); INV-T2 per its row
- table: preset, seed, outline area, largest empty disk radius and centre, INV-T2 pass; include the seeds Alexey named (city s2 s4 s5) and the M2 town layer of ring-city s17, planned-city s13, grid-port s6
- confirm HOLE_MAX_R_M 25 m and OUTLINE_CLOSE_M 60 m against the table: every named hole fails, and the densest built core passes; if not, report the numbers (don't tune silently)
Done-check: typecheck rc 0; detlint rc 0; the table in the progress entry; holes.test reports without failing.
Out of scope: changing generation.

**Step 26c — Tight wall and intra-mural gardens.**  model: opus · parallel-ok: no · depends: Step 26b · Amendment 19
Goal: walls follow the built core (FR-33 as amended), and no land inside a wall is left without a lot.
Read: FR-32 (block-with-no-lot rule), FR-33, §8.1 (Town outline), §7.4 (INV-C1, INV-T1)
Files: packages/layers/src/shared/{walls,town,lots}.ts, src/tuning.ts, tests of walls/gates
Do:
- wall from the outline of the core lots (closing by OUTLINE_CLOSE_M), offset 15 m, simplified to 8–40 vertices, interior angles ≥ 100°, inward noise ≤ 5%
- faces inside the wall with no lot → garden yard lots; land between outermost lots and the wall → garden lots on the faces that hold it; tag those lots `garden=1, orchard=1` (M3a Amendment 8)
- gates and INV-C1 unchanged in rule
Done-check: typecheck rc 0; detlint rc 0; holes table (26b script) for walled-town, port-town, city × s0–s5: INV-T1 inside the wall passes or the remaining disks are listed with cause; 0 violations on those seeds; one rendered image of city s2 before/after.
Out of scope: growth order (26d); castle (26e).

_Superseded by Amendment 20 (see Steps 28b–28h); not dispatched._
**Step 26d — Fill before reach; pruning never opens holes.**  model: opus · parallel-ok: no · depends: Step 26c · Amendment 19
Goal: unwalled and walled towns grow compactly; INV-T1 holds on every town preset × s0–s5 without deleting built land.
Read: §6.5.1 steps 5 and 9, FR-32, §7.4 (INV-T1), §8.1, §14 item 7, §13 (lot band)
Files: packages/layers/src/shared/{growth,town,served,infill,lots}.ts, src/strategies/organic-streets.ts, src/tuning.ts
Do:
- growth: each pass seeds into the largest empty disk of the current outline before extending reach; main/depth-1 streets don't lengthen the reach while a disk > HOLE_MAX_R_M exists
- prune: skip lots whose removal opens a hole; empty blocks inside the outline become garden lots; stub removal only at the outline edge
- report any seed where the ±10% lot band and INV-T1 can't both hold (amendment, not loosening)
Done-check: typecheck rc 0; detlint rc 0; holes table for every town preset × s0–s5: INV-T1 passes; town/city 3-seed sweeps 0 violations, lot band held; Shape medians reported; one image each of city s2 and town s0.
Out of scope: castle (26e); registering the invariant (26g).

_Superseded by Amendment 20 (see Steps 28b–28h); not dispatched._
**Step 26e — Castle sites: edge reached by the town, castle-town.**  model: sonnet · parallel-ok: no · depends: Step 26d · Amendment 19
Goal: `castleSite` works per FR-34; both sites appear across seeds; INV-T2 holds.
Read: FR-34, §6.5.1 steps 2 and 4, §6.5.7, §7.1, §7.4 (INV-T2)
Files: packages/layers/src/shared/{town,citadel,spines}.ts, src/strategies/organic-streets.ts, src/planner/plan.ts, src/tuning.ts, tests
Do:
- param + planner field; `auto` draw from stream `[seed, layer, "castle"]`
- central: reserve the citadel first, plaza within 30 m at its gate on the side facing most approaches; if no valid plaza site, fall back to edge and log at INFO
- edge: on the side the core grows toward; the hole fill (26d) reaches it; check INV-T2
Done-check: typecheck rc 0; detlint rc 0; walled-town and city × s0–s5: both sites appear, INV-T1 and INV-T2 pass, 0 violations; spines.test 3 seeds pass.
Out of scope: wall shape, growth.

_Superseded by Amendment 20 (see Steps 28b–28h); not dispatched._
**Step 26f — Unserved parts leading into empty land are removed.**  model: sonnet · parallel-ok: no · depends: Step 26e · Amendment 19
Goal: no lane or street chunk leads into empty land (§6.5.1 step 9 guard as amended).
Read: §6.5.1 step 9, §13 (Served streets)
Files: packages/layers/src/shared/{served,town}.ts, test/served.ts
Do: guard keeps an unserved edge only if removing it cuts off a node touching a served edge, landmark, gate or approach route; otherwise remove the cut-off part whole; add a served assertion: no unserved dead-end chain longer than STUB_EDGES ends in a node with no lot within 30 m.
Done-check: typecheck rc 0; detlint rc 0; town/city/river-town × s0–s5 0 violations with the new assertion; exceptions count reported.
Out of scope: M3a planned streets (its own amendment).

_Superseded by Amendment 20 (see Steps 28b–28h); not dispatched._
**Step 26g — Register INV-T1/INV-T2; 20-seed sweeps; gallery.**  model: sonnet · parallel-ok: no · depends: Step 26f · Amendment 19
Goal: INV-T1 and INV-T2 are registered and §13 Holes holds; the M2 gallery is ready for Alexey.
Read: §7.4, §13
Files: packages/layers/src/index.ts (registration), test/holes.test.ts (assert), culture pins
Do: register both; holes.test asserts per §13; re-pin culture; hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; 3-seed sweeps of every M2 preset 0 violations.
Out of scope: M3a layers (their INV-T1 scope comes from the M3a amendment).

**Step 28a — Map-inspection tool.**  model: sonnet · parallel-ok: no · depends: Step 26c · Amendment 20
Goal: one command gives an agent a cropped render and a diagnostics table of a generated settlement, so no card rebuilds its own debug script.
Read: §11 (inspect.ts), §7.4 (INV-T1), §13 (Holes, street-net criterion)
Files: packages/layers/scripts/inspect.ts (new), CONTRIBUTING.md (one paragraph)
Do:
- Usage: `node scripts/inspect.ts <preset> <seed> [--model file.burg.json] [--at x,y] [--r metres] [--out file.png]`. It writes a model cache file next to the PNG, so a second call on the same seed does not regenerate.
- PNG: the debug-svg rendering, cropped to the window, with overlays:
  - the 5 largest empty disks (the INV-T1 measure);
  - junctions of degree ≥ 5 and junctions with an angle under 60°;
  - dead-end chains;
  - unserved street edges;
  - paths/tracks outside the town outline that end on nothing.

  Use the same SVG → PNG path as scripts/gallery.ts.
- Table on stdout:
  - lots vs target (FR-21 counting);
  - the 5 largest holes, with centre and radius;
  - junction degree histogram;
  - share of junctions under 60°;
  - km of street by class;
  - green share of the outline;
  - mains ending on the plaza;
  - violations by invariant id.
- `--json` prints the same table as JSON.
Done-check: typecheck rc 0; detlint rc 0; `node scripts/inspect.ts city s2 --at <market> --r 400` writes a PNG and the table in < 60 s with a cold cache and < 5 s warm; one PNG checked by eye.
Out of scope: generation changes.

**Step 28b — Land-first: footprint and main streets.**  model: opus · parallel-ok: no · depends: Step 28a · Amendment 20
Goal: the footprint (§6.5.1 step 3) and the main streets (step 4) exist as tested modules, not yet wired into the strategy.
Read: §6.5.1 steps 2–4, §6.4 (demand), §8.1 (town outline), FR-34
Files: packages/layers/src/shared/landfirst/{footprint,mains}.ts (new), src/tuning.ts, test/landfirst.test.ts (new), PROVENANCE.md
Do:
- Promote the footprint and mains logic of spikes/M2/land-first/landfirst2.ts. It is original code written in this repo, and promotion is allowed. Rewrite it to repo conventions: det.ts transcendentals, streams keyed `[seed, layer, …]`, constants in tuning.ts.
- footprint(site, plaza, citadel?, A_core, rng) → pieces + polygon:
  - water crossable at WATER_COST;
  - slope > 12% excluded;
  - citadel forced in;
  - fill holes, drop small pieces;
  - Chaikin smoothing.
- mains(...) → main edges:
  - approach mains from the outline entry to the plaza;
  - bridge mains, one per unreached piece;
  - field mains up to MAINS_TOWN / MAINS_CITY;
  - MARKET_MAINS_MAX on the plaza;
  - tracks per step 4 (end at a village or farm lot, else cut back) [Amendment 22].
Done-check: typecheck rc 0; detlint rc 0; landfirst.test over town, river-town, port-town and city × s0–s2 passes and asserts:
- footprint area within ±1% of A_core;
- citadel inside;
- every piece reached by a main;
- ≤ 5 mains end on the plaza;
- no track ends on nothing;
- two runs byte-identical;
- the test asserts it exercised a multi-bank footprint and a bridge main.

Out of scope: blocks, lots, wiring into organic.streets.

**Step 28c — Land-first: recursive block split.**  model: opus · parallel-ok: no · depends: Step 28b · Amendment 20
Goal: the footprint is split into blocks by T-ended streets and lanes per §6.5.1 step 6.
Read: §6.5.1 steps 6–7 (reserves are holes in the cell set), §13 (street-net criterion)
Files: packages/layers/src/shared/landfirst/split.ts (new), src/tuning.ts, test/landfirst.test.ts
Do:
- Promote the split logic of spikes/M2/land-first/landfirst2.ts:
  - orientation field;
  - candidate scoring (T ends, JUNCTION_SPACING_M, angle penalty, frontage for every piece);
  - THROUGH_CUT_SHARE;
  - bends;
  - density gradient g;
  - classes;
  - edge lanes stop 22 m inside the outline.
- Output: street edges (class, role) plus block polygons.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test on the same cases asserts:
- no junction of degree ≥ 5;
- 4-way share > 0 over the cases;
- every block has frontage;
- no block above its max area × 1.4;
- share of junctions under 60° reported (≤ 10% median is the target, reported, not asserted here);
- no path inside the outline;
- deterministic.

Out of scope: plots, reserves' contents.

**Step 28d — Land-first: reserves, plot partition, calibration.**  model: opus · parallel-ok: no · depends: Step 28c · Amendment 20
Goal: every block is fully partitioned into lots, reserves are placed, and the lot count is set by the footprint area (§6.5.1 steps 7–9 first half).
Read: §6.5.1 steps 7–9, FR-21, FR-32, §6.5.5 (re-plot input), §7.4 (INV-L1/L2/L3, INV-T1)
Files: packages/layers/src/shared/landfirst/{reserves,plots,calibrate}.ts (new), src/tuning.ts, test/landfirst.test.ts
Do:
- Reserves: plaza with market rows and back lane; churchyards in one piece, never across the outline; parks; garden belts ≤ GARDEN_BELT_M in edge blocks only; GREEN_SHARE.
- Partition: strips perpendicular to the frontage; 13° frontage split; depth and width along g; sliver/wedge merge; back land joins its plot.
- Calibration: ≤ 2 passes rescaling A_core; result within ±5% of N.
- Suburb ribbons at RIBBON_SHARE.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test on the same cases asserts:
- INV-L1/L2/L3 hold on the standalone output;
- lot count within ±5% of N;
- largest empty disk inside the outline ≤ HOLE_MAX_R_M, with greens counted as empty;
- green share in 3–8%;
- every churchyard one piece;
- deterministic.

Out of scope: wiring into organic.streets, wealth, civic.

**Step 28e — Switch organic.streets to land-first.**  model: opus · parallel-ok: no · depends: Step 28d · Amendment 20
Goal: `organic.streets` runs §6.5.1 as amended; the town presets generate land-first with 0 violations.
Read: §6.5.1 (all), FR-32, FR-33, FR-34, §8.1, §7.4
Files: packages/layers/src/strategies/organic-streets.ts, src/shared/{town,walls,outline}.ts, src/shared/landfirst/*, test/town.test.ts, test/city.test.ts
Do:
- Steps 3–9 of organic.streets call the landfirst modules. Steps 1, 2 and 10 and the served pass (step 9) are unchanged.
- Wall ring (FR-33) from the footprint polygon; the town outline (outline.ts) is the footprint for unwalled towns.
- Crossings: approach and bridge mains are handed to §6.4 as demands.
- Leave the old growth/envelope/prune code unreferenced, not deleted yet (28e2 deletes it).
Done-check: typecheck rc 0; detlint rc 0; town.test and city.test at BURGWRIGHT_SWEEP_SEEDS=3 pass (lot band, walls/gates, INV-T1 checked via holes.ts); inspect.ts PNG of city s2, town s0, river-town s0 checked by eye; city s2 solo time under Node 22 reported (target < 25 s). Hand back pins that change, without re-pinning.
Out of scope: deleting old code, other test files, castle sites (28f).

**Step 28e2 — Remove the streets-first code; re-pin; 3-seed sweeps.**  model: sonnet · parallel-ok: no · depends: Step 28e · Amendment 20
Goal: no dead streets-first code remains, and every M2 test passes at 3 seeds.
Read: §6.5.1, §13
Files: packages/layers/src/shared/{envelope,growth,prune,infill,lots,outline}.ts (delete what has no importer), src/tuning.ts (delete obsolete constants incl. LOT_SELECT_BIAS, OUTLINE_CLOSE_M if unused), tests (culture pins), PROVENANCE.md, DECISIONS.md
Do:
- Delete modules and constants with no importer after 28e. Keep anything M3a imports. Check with grep across packages before deleting.
- Re-pin culture.test; list every changed pin.
- Run 3-seed sweeps of every M2 test file, each run under its own `timeout`.
Done-check: typecheck rc 0; detlint rc 0; 3-seed sweeps of town, city, inputs, culture, spines, served, wealth, civic, built-cover, holes, landfirst, village pass; the list of deleted files is in the progress entry.
Out of scope: behaviour changes.

**Step 28e3 — Fix: land-first geometry at 3 seeds.**  model: opus · parallel-ok: no · depends: Step 28e2 · Doc fix 2026-12-04 (orchestrator, from 28e2 sweeps)
Goal: landfirst.test and landfirst-plots.test pass at BURGWRIGHT_SWEEP_SEEDS=3 on the generated (wired) towns.
Read: §6.5.1 steps 6–9, §7.4 (INV-L1/L2/L3), FR-32
Files: packages/layers/src/shared/landfirst/{split,plots,wire,calibrate}.ts, src/tuning.ts, test/landfirst*.ts
Do:
- 28e2 failures: city s1 block c4.1.0.0.1.1 = 33549 m² (> 1.4 × max 13123): the split must keep cutting (fallback cuts) until every block is under the cap; river-town s1 INV-L3 (5.2 m² uncovered); city s0 INV-L2 (a lot 1.20 m² outside its block); landfirst-plots test 5 ("exercised") fails — find which kind is no longer exercised and restore it, or correct the test if the kind is legitimately gone (log why).
- Shared vertices stay identical (quantizeLots); never fix an invariant by deleting built land (Amendment 19 no-delete rule): uncovered slivers join a neighbour lot.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test and landfirst-plots.test pass at 3 seeds; town.test and city.test still pass at 3 seeds; changed culture pins listed (re-pin culture.test and list old → new).
Out of scope: wealth, civic, spines.

**Step 28e3b — Fix: river-town s0 minor-bank compactness.**  model: opus · parallel-ok: no · depends: Step 28e3 · Doc fix 2026-12-04 (orchestrator, from 28e3)
Goal: town.test passes at 3 seeds: river-town s0 overall compactness on its 21%-area minor bank is ≥ 0.55 (now 0.549).
Read: §6.5.1 steps 3–4 (footprint, mains), §13 (Shape, Amendment 16)
Files: packages/layers/src/shared/landfirst/{footprint,mains,calibrate}.ts, src/tuning.ts
Do:
- Find why the minor-bank piece is ragged (footprint growth on a small bank, smoothing, piece clean-up, or ribbons counted in the shape) and fix the generator, e.g. smoothing or filling the footprint on small banks. Never change the 0.55 threshold or MAJOR_BANK_SHARE.
Done-check: typecheck rc 0; detlint rc 0; town, city, landfirst, landfirst-plots pass at 3 seeds; culture pins re-pinned and listed.
Out of scope: spines, wealth, civic.

**Step 28e3c — Final lot/block repair pass on the 0.1 m grid (INV-L1/L2/L3 by construction).**  model: opus · parallel-ok: no · depends: Step 28e3b · Doc fix 2026-12-05 (Alexey chose option A after the 28d–28e3b sliver pattern)
Goal: land-first towns satisfy INV-L1/L2/L3 by construction, so later geometry changes stop exposing 1–40 m² overlaps and gaps seed by seed.
Read: §6.5.1 steps 6–10, §7.4 (INV-L1/L2/L3, INV-T1), FR-32
Files: packages/layers/src/shared/landfirst/{repair.ts (new),wire,plots}.ts, src/shared/{town,assemble}.ts, src/tuning.ts, test/landfirst-repair.test.ts (new), PROVENANCE.md
Do:
- One repair pass, run last on land-first towns (after every pass that creates or edits blocks and lots, i.e. after assemble's block/lot emission and any later lot rewrite), working on the 0.1 m integer grid:
  - blocks: overlapping block area goes to one block (deterministic rule, e.g. the larger or the reserve), the other is clipped;
  - lots: area claimed by two lots goes to one (the one whose frontage it lies behind, else the larger); lots are clipped to their block;
  - uncovered block land joins the neighbour lot sharing the most edge with it (no-delete rule, Amendment 19); when it runs along several lots, each takes the part in front of its own edge (as 28e3);
  - results stay simple polygons on the grid with identical shared vertices; a lot that would become non-simple keeps its largest simple piece and the rest joins a neighbour.
- Ad-hoc local fixes from 28d–28e3 that the pass makes redundant may be removed if the gate stays green; list what you removed.
- 28e3b's uncommitted fix (ribbon arms stop at wet cells, plots.ts; DECISIONS entry) is in the working tree: keep it and commit it with this card.
Done-check: typecheck rc 0; detlint rc 0; landfirst-repair.test asserts 0 INV-L1/L2/L3 on town, walled-town, river-town, confluence-town, port-town × s0–s19 and city × s0–s5 (gate; run it per preset under `timeout`, or hand the exact command to the orchestrator for CI), and that the pass exercised all three repairs on at least one case; town, city, landfirst, landfirst-plots pass at 3 seeds; culture pins re-pinned and listed.
Out of scope: spines, wealth, civic, built-cover.

**Step 28e3d — landfirst-plots checks lots after the repair pass.**  model: sonnet · parallel-ok: no · depends: Step 28e3c · Doc fix 2026-12-05 (orchestrator, from 28e3c)
Goal: landfirst-plots.test passes at 3 seeds; its INV-L1/L2/L3 asserts check the assembled model's lots (after repair.ts), since the repair pass, not landFirst's intermediate plots, guarantees those invariants.
Read: §6.5.1 steps 8–10, §7.4 (INV-L1/L2/L3)
Files: packages/layers/test/landfirst-plots.test.ts, test/landfirst-input.ts
Do:
- Move the INV-L1/L2/L3 asserts from landFirst's standalone output to the generated model (as landfirst-repair.test does); keep the count, holes, green-share, churchyard, determinism and "exercised" asserts on the standalone output.
- Keep the 3-seed run under ~180 s (reuse genCached models).
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test 5/5 at 3 seeds.
Out of scope: generator changes.

**Step 28e4 — Fix: spines over land-first mains.**  model: opus · parallel-ok: no · depends: Step 28e3d · Doc fix 2026-12-04 (orchestrator, from 28e/28e2)
Goal: spines.test passes at 3 seeds and on town s6.
Read: §6.5.7, §6.5.1 (step 4 "Spines", step 9 served pass), FR-34
Files: packages/layers/src/shared/{spines,town,served,crossings}.ts, src/shared/landfirst/{mains,wire}.ts, test/spines.test.ts (only if the assertion encodes streets-first geometry; log why)
Do:
- Failures: river-town s0 "bridge town.0.se1 unreachable"; town s6 spines from bridges/citadel do not reach the market over main streets.
- Spines route along existing street edges (orchestrator ruling, 28e), never through partitioned lots. If a bridge or citadel has no main to the market, the fix belongs in mains.ts (a main per bridge landing / citadel gate, reaching the plaza or a main), not in a carved spine.
Done-check: typecheck rc 0; detlint rc 0; spines.test at 3 seeds plus town s6 pass; town, city, landfirst, landfirst-plots still pass at 3 seeds; culture pins re-pinned and listed.
Out of scope: wealth, civic, built-cover.

**Step 28e5 — Fix: wealth, civic and built-cover on land-first towns.**  model: sonnet · parallel-ok: no · depends: Step 28e4 · Doc fix 2026-12-04 (orchestrator, from 28e2 sweeps)
Goal: wealth.test, civic.test and built-cover.test pass at 3 seeds.
Read: §6.5.5, FR-40, FR-41, FR-42, §8.2 (built-area estimate), §13 (Wealth)
Files: packages/layers/src/shared/{replot,civic,town,assemble}.ts, src/shared/landfirst/plots.ts (frontage along g only), src/tuning.ts
Do:
- Failures: wealth town s0 "frontage deciles 9.1 vs 15.3" and city s0 "10.3 vs 14.1" (top decile must be ≥ 1.5× bottom; land-first plots are too uniform — the wealth re-plot (FR-41/§6.5.5) must widen rich frontages, or plots.ts's width gradient along g must be stronger); city "courtyard 0" (FR-40: rich lots must be deep/wide enough for 4-sided courtyard houses); civic port-town "customhouse in 2/3 seeds" (find the seed and why the customhouse finds no quay-side lot); built-cover walled-town core median 0.498 vs [0.5, 0.7].
- Fix the generator, not the thresholds. If a threshold is provably a streets-first artefact, stop and report instead of changing it.
Done-check: typecheck rc 0; detlint rc 0; wealth, civic, built-cover pass at 3 seeds; town, city, spines, landfirst, landfirst-plots, culture still pass at 3 seeds (re-pin culture and list).
Out of scope: geometry of the split, spines.
Status: split 2026-12-07 into 28e5a–28e5d after three WIP attempts (Alexey); the work in progress is spikes/M2/step28e5-wip2.patch.

**Step 28e5a — Land-first lots in the wealth re-plot (chords).**  model: sonnet · parallel-ok: no · depends: Step 28e4 · Doc fix 2026-12-07 (split of 28e5)
Goal: the §6.5.5 wealth re-plot re-cuts land-first block strip plots; wealth.test's frontage-decile checks pass on town and city.
Read: §6.5.5, FR-41, §13 (Wealth)
Files: packages/layers/src/shared/{replot,town}.ts, src/shared/landfirst/{plots,wire}.ts
Do:
- The working tree holds the approach (also spikes/M2/step28e5-wip2.patch; apply it if the tree is clean): land-first block strip plots carry `chord` (frontage run id, x range along the front); wire.ts passes it to LotOut; replot.ts `wholeRun` cuts each new lot from every base lot its band crosses and lets the run's end bands reach past its ends; town.ts re-keys the land-first kinds after the re-plot. At 3 seeds it passed town 3/3 and city's decile checks.
- Verify it, keep it free of debug code, and commit. Do not touch core derive/rules.ts or tuning constants.
Done-check: typecheck rc 0; detlint rc 0; wealth.test decile checks pass at 3 seeds (the "courtyard" check may still fail: 28e5b); town, city, spines, landfirst, landfirst-plots pass at 3 seeds; culture re-pinned and listed. city.test at 3 seeds may exceed the foreground limit: hand its command back.
Out of scope: courtyards, built cover, civic.

**Step 28e5b — Courtyard-sized rich lots.**  model: sonnet · parallel-ok: no · depends: Step 28e5a · Doc fix 2026-12-07 (split of 28e5)
Goal: city carries courtyard houses (FR-40, §6.6: merchant conditions and lot area ≥ 600 m²); wealth.test passes at 3 seeds.
Read: §6.5.5, FR-40, FR-41, §6.6 (merchant and courtyard houses), §13 (Wealth)
Files: packages/layers/src/shared/replot.ts, src/tuning.ts
Do:
- At 28e5a rich lots (wealth ≥ WEALTH_MERCHANT) are ~1.4% of city lots, mostly 100–400 m². Make the wealth re-plot give rich run segments lots that reach 600 m² (wider rich frontage bands, or joining neighbouring rich bands of one run), keeping the decile checks.
- Tried and rejected: PLOT_DEPTH_M[0] 40–44 (breaks the decile checks; INV-06 on city s2, lot town.0.l330 13 m from its frontage).
Done-check: typecheck rc 0; detlint rc 0; wealth.test passes at 3 seeds; town, landfirst-plots pass at 3 seeds; culture re-pinned and listed.
Out of scope: built cover, civic, plots.ts depth.

**Step 28e5c — Built cover on land-first towns.**  model: sonnet · parallel-ok: no · depends: Step 28e5b · Doc fix 2026-12-07 (split of 28e5) · Amendment 21
Goal: built-cover.test passes at 3 seeds against Amendment 21's ranges (core median in [0.45, 0.6], suburb median in [0.25, 0.4]).
Read: §6.6 (Built cover), §6.5.1 step 8 (ribbons), §13 (Built cover)
Files: packages/layers/src/tuning.ts, packages/layers/test/built-cover.test.ts
Do:
- Test: CORE [0.45, 0.6], SUBURB [0.25, 0.4]; update its header comment (cite Amendment 21).
- Suburbs: tuning.ts RIBBON_W_M [9,14] → [12,17], RIBBON_D_M [24,34] → [28,40] (from spikes/M2/step28e5c-wip.patch; do NOT take its LOT_REL_AREA change). Measured in the WIP: suburb median ~0.28; core medians at 9e1744b town 0.488, walled-town 0.471, city 0.527.
- Do not change core derive/rules.ts or other plot geometry.
- Doc fix 2026-12-08 (after the first re-issue, spikes/M2/step28e5c-wip2.patch = test ranges only): ribbon width max ≥ 15 m breaks other tests (INV-L1 river-town s2, INV-06 port-town s0, wealth courtyard 0); W [12,14] × D [28,40] generates cleanly with suburb 0.429; baseline W [9,14] × D [24,34] gives 0.506. Lower the suburb median by depth: try, in order, W [12,14] × D [34,48], W [12,14] × D [40,56], W [10,14] × D [40,56]; per candidate first built-cover at 3 seeds, then town and wealth at 3 seeds; take the first that passes all three. If none does, stop and report the table (no other levers).
- Record the overlap at ribbon W ≥ 15 m in STUBS.md (a repair-pass gap: INV-L1 survives the final repair), with river-town s2 as the reproducer.
Done-check: typecheck rc 0; detlint rc 0; built-cover and wealth pass at 3 seeds; town, landfirst, landfirst-plots pass at 3 seeds; culture re-pinned and listed. city.test at 3 seeds: hand its command back.
Out of scope: rules.ts, civic, core plot geometry, fixing the W ≥ 15 m overlap.

**Step 28e5c1 — Determinism: local and CI outputs differ.**  model: sonnet · parallel-ok: no · depends: Step 28e5c · Doc fix 2026-12-08 (orchestrator, roadmap determinism rule)
Goal: the same commit gives byte-identical models in any process: culture.test hashes are the same locally, on CI, and with each preset generated in a fresh process.
Read: AGENTS.md "Engineering rules: Determinism" (no doc section needed)
Files: whatever module holds the leaking state (packages/layers/src/**, packages/core/src/**), test/determinism-process.test.ts (new)
Do:
- Evidence: at 07566f1 under Node v22.23.5 both places, culture.test locally passes; on CI (sweep run 47919483285, 3 seeds) the hashes differ for river-town (CI 8f66d70e86c00d7b, pinned e7e315740b97d83e), walled-town (CI 18c494bbdaf0c222, pinned 3b4795ffb493c0fb) and city (CI 33391c75b44808b8, pinned 579e2c9ac9898f84); CI also fails city s2 INV-06 (lot town.0.lfz, edge town.0.se4q), which passes locally. No clock, env, untracked file or Node-version difference was found.
- First: compute those three hashes locally (a) in culture.test's order and (b) each in a fresh `node` process; and (c) with BURGWRIGHT_SWEEP_SEEDS unset vs 3. Whichever matches CI's values names the leak (order dependence → module-level mutable state reused across generate calls: caches, memo maps, counters, tuning holders, registries).
- Fix it so each generate() is independent of earlier calls in the process. Do not re-pin culture until (a) = (b).
- New test determinism-process.test.ts: for river-town and city s0, the model hash after generating other presets first equals the hash in a fresh child process (node:child_process, same Node). Assert both ran.
Done-check: typecheck rc 0; detlint rc 0; determinism-process passes; culture re-pinned only if the fix changes outputs (list old → new). Report the cause in one line; the orchestrator confirms on CI.
Out of scope: any lot geometry; the 28e5c2 WIP (branch wip/28e5c2).

**Step 28e5c3 — Determinism: find where CI output first differs.**  model: sonnet · parallel-ok: no · depends: Step 28e5c1 · Doc fix 2026-12-08 (orchestrator, roadmap determinism rule)
Goal: a tool that shows the first layer and JSON path where two machines' models for the same commit, preset and seed differ, a CI workflow that runs it, and detlint closing its known gaps.
Read: AGENTS.md "Engineering rules: Determinism"; CONTRIBUTING.md determinism bullets (no doc section needed)
Files: packages/layers/scripts/dethash.ts (new, committed), .github/workflows/dethash.yml (new), tools/internal/detlint/detlint.go + detlint_test.go
Do:
- Evidence: 28e5c1 found no leak locally. At f55fc2d, Node v22.23.5, seed s1, river-town/walled-town/city match the local pins (e7e315740b97d83e, 3b4795ffb493c0fb, 579e2c9ac9898f84) in one process, in fresh processes and with BURGWRIGHT_SWEEP_SEEDS=3. CI (run 47919483285, same Node version) gives 8f66d70e86c00d7b, 18c494bbdaf0c222 and 33391c75b44808b8. The cause is outside process state: machine, checkout contents, or numerics.
- dethash.ts `dump --presets a,b --seeds s1 --out <dir>`: prints process.versions.node/v8, os.cpus()[0].model and the platform, then per preset/seed the whole-model hash (same function culture.test uses) and one hash per layer/entity kind. Writes canonical JSON per preset/seed to <dir>. `compare <dirA> <dirB>`: per preset/seed, the first differing layer and the first differing JSON path with both values (numbers printed with 17 significant digits).
- dethash.yml: workflow_dispatch (inputs presets, seeds; default river-town,walled-town,city / s1) on ubuntu-latest with Node 22.x like sweep.yml. It runs `dump` and uploads <dir> as artifact `dethash-<sha7>`. The orchestrator runs it and runs `compare` against a local dump. You don't trigger CI.
- Checkout check: list files that generation code reads at runtime (fs reads, JSON imports, cache paths under packages/*/src and anything they load), and report any that are git-ignored or untracked locally (`git status --ignored`, `git check-ignore`). A cached or ignored input present only locally is a prime suspect. Report the findings; don't fix them in this card.
- detlint: also refuse the `**` operator and `Math.pow`-like `Math.(log2|log10|log1p|expm1)` in packages/*/src outside math/det.ts. Integer-literal exponents (`x ** 2`) are allowed; flag others. Add test cases. Run it; if it now flags src lines, list them (file:line) in the report and don't change them (a fix card follows).
Done-check: typecheck rc 0; `npm run detlint` result reported (new findings listed, not fixed); detlint_test passes (`go -C tools test ./internal/detlint/`); `dethash.ts dump` locally reproduces the three local pins above; `compare` on two local dumps reports "identical", and on a hand-edited copy reports the edited path.
Out of scope: changing generation code; the 28e5c2 WIP (branch wip/28e5c2); re-pinning culture.

**Step 28e5c4 — detlint clean: route `**` through det.ts.**  model: sonnet · parallel-ok: no · depends: Step 28e5c3 · Doc fix 2026-12-08 (orchestrator, roadmap determinism rule)
Goal: `npm run detlint` rc 0 on main again, with no change to any generated model under Node.
Read: AGENTS.md "Engineering rules: Determinism"; CONTRIBUTING.md determinism bullets (no doc section needed)
Files: packages/core/src/derive/rules.ts, packages/layers/src/shared/envelope.ts, packages/layers/src/shared/landmarks.ts, packages/layers/src/strategies/village.ts, packages/layers/src/water/base-water.ts
Do:
- Since 28e5c3, detlint refuses `**` with a non-literal exponent. Findings: rules.ts:219 (`0.85 ** k`) and :365 (`0.92 ** k`); envelope.ts:30 (`2 ** o`); landmarks.ts:37–38 (`0.88 ** k`); village.ts:427 (`(2*tt) ** sharpA`, `(2*(1-tt)) ** sharpB`) and :428 (`(1-tt) ** 0.8`); base-water.ts:254 (`2 ** levels`).
- Replace each with `pow` from math/det.ts (core) or `@burgwright/core/math` (layers). Don't rewrite them as loops or other formulas: V8's `**` and Math.pow give the same bits, so outputs must not change.
Done-check: typecheck rc 0; `npm run detlint` rc 0; `node packages/layers/scripts/dethash.ts dump --presets river-town,walled-town,city --seeds s1 --out <tmp>` then `compare spikes/M2/dethash-local <tmp>` prints "identical"; culture.test passes unchanged (no re-pin).
Out of scope: making det.ts engine-independent (M5); the 28e5c2 WIP.

**Step 28e5c2 — Ribbon lots stay valid when resized; suburb cover.**  model: sonnet · parallel-ok: no · depends: Step 28e5c4 · Doc fix 2026-12-08 (Alexey: robustness first, then tune)
Goal: ribbon lots pass INV-05/INV-06/INV-L1 for any RIBBON_W_M / RIBBON_D_M in [9,17] × [24,56]; then W [10,14] × D [40,56] brings built-cover.test's suburb median into [0.25, 0.4].
Read: §6.5.1 step 8 (ribbons), FR-32, FR-84, §6.6 (Built cover), §7.4 (INV-L1 row), M1 INV-05/INV-06 as restated in §0
Files: packages/layers/src/shared/landfirst/{plots,wire,repair}.ts, src/tuning.ts, test/landfirst-repair.test.ts
Do:
- Reproducers (28e5c, spikes/M2/step28e5c-wip3.patch holds the tuning): W [10,14] × D [40,56]: town.test port-town s0–s2 fail (find which check); W [12,14] × D [34,48]: INV-06 confluence-town, INV-L1 city; W [12,14] × D [40,56]: INV-05 river-town; W ≥ 15 m: INV-L1 river-town s2, INV-06 port-town s0. Start with the first; check the others are the same cause.
- Fix by construction in the ribbon builder (plots.ts): a ribbon lot is clipped to free land (no overlap with blocks, water, other ribbons) and keeps a frontage on its street edge within FRONTAGE_TOLERANCE_M; a lot that cannot is shortened or dropped, never left invalid. If the repair pass is the right place for a part of it, say why in DECISIONS.md.
- landfirst-repair.test: add a case that generates with the ribbon range's corners ([9,14]×[24,34], [15,17]×[24,34], [10,14]×[40,56]) on the reproducer seeds, asserts 0 INV-05/06/L1, and asserts ribbons were exercised.
- Then set RIBBON_W_M [10,14], RIBBON_D_M [40,56] and remove the STUBS.md row "Suburb built cover above §6.6's 25–40%".
Done-check: typecheck rc 0; detlint rc 0; built-cover, wealth, town, landfirst, landfirst-plots, landfirst-repair pass at 3 seeds; culture re-pinned and listed. city.test 3 seeds: hand the command back.
Out of scope: core plot geometry, rules.ts, test ranges.

**Step 28e5c2b — 28e5c2 continuation: street crossings, spine reach, re-pin.**  model: sonnet · parallel-ok: no · depends: Step 28e5c2 (WIP on branch wip/28e5c2) · Doc fix 2026-12-08 (orchestrator)
Goal: branch wip/28e5c2 passes town, spines, built-cover, wealth, landfirst, landfirst-plots, landfirst-repair and culture at 3 seeds on Node, so it can merge into main.
Read: 28e5c2's card and its WIP entry in the progress file; §6.5.1 (land-first steps, quays and lanes), §7.4 (INV-L rows), M1 INV-05/INV-06 as restated in §0
Files: packages/layers/src/shared/landfirst/** (streets, quays, lanes, spines, plots, wire, repair), src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Work on branch wip/28e5c2 (checkout; main is already merged into it at 24b335d). Commit there; don't merge into main and don't push.
- CI baseline on Node (run 47925061493, 3 seeds), new red on this branch versus main: (1) town.test port-town s0 "town streets crossing without a junction": quay se1l × se1m at (170.3,-486.9), a quay hairpin spike; lane se2f × se43 at (103.8,-301.9). Absent at ribbons [9,14]×[24,34], present at [10,14]×[40,56]. (2) spines.test "bridges and the citadel reach the main market over main streets": 1 unreachable. (3) culture: hashes changed (expected).
- Fix (1) by construction where quays/lanes are laid: a new street that would cross an existing one either gets a junction at the crossing (split both edges) or is cut back before it; a quay never doubles back on itself (no hairpin). Then (2): find which bridge or citadel loses its main-street path and why the ribbon change caused it; fix in the same spirit (keep the main-street connection, don't relax the test).
- Then re-pin culture, listing old → new for each preset.
Done-check: typecheck rc 0; detlint rc 0; at BURGWRIGHT_SWEEP_SEEDS=3: town, spines, built-cover, wealth, landfirst, landfirst-plots, culture pass (run spines and town alone; each must finish in your foreground limit, else hand the command back); landfirst-repair corners: `BURGWRIGHT_REPAIR_SEEDS=s0 node --test --test-name-pattern=corners packages/layers/test/landfirst-repair.test.ts`. city.test and the M3a sweeps: the orchestrator runs them on CI.
Out of scope: rules.ts; test ranges; M3a code (baroque-residenz, planned-bridges failures go to another card); the five files red on main too (civic, baroque-residenz-b, grid-port-b, planned-city-a, ring-city-a).

**Step 28e5d — Customhouse on a quay-side lot.**  model: sonnet · parallel-ok: no · depends: Step 28e5c2b · Doc fix 2026-12-07 (split of 28e5)
Goal: civic.test passes at 3 seeds (port-town has a customhouse in every seed).
Read: §6.5 civic set (customhouse: site quay, port), FR-42
Files: packages/layers/src/shared/civic.ts, src/tuning.ts
Do:
- Now (main 035c701, CI 47934749163 on Node): customhouse in 2 of 3 port-town seeds; first find which seed lacks it and which of the two causes below applies. At 28e5 it appeared in 1 of 3: s0: the only free quay-side lot is 653 m², over the area cap 650 (1.3 × 500), so build() refuses it — let an over-cap quay candidate be cut down to the cap instead of refused. s1, s2 pass build() and fail later (footprintIn): find why and fix.
Done-check: typecheck rc 0; detlint rc 0; civic.test passes at 3 seeds; wealth, built-cover, town pass at 3 seeds; culture re-pinned and listed.
Out of scope: lot geometry.

**Step 28f — Castle sites: edge reached by the town, castle-town.**  model: sonnet · parallel-ok: no · depends: Step 28e2 · Amendment 20 (was 26e)
Goal: `castleSite` works per FR-34; both sites appear across seeds; INV-T2 holds.
Read: FR-34, §6.5.1 steps 2–3, §6.5.7, §7.1, §7.4 (INV-T2)
Files: packages/layers/src/shared/{town,citadel,spines}.ts, src/strategies/organic-streets.ts, src/planner/plan.ts, src/tuning.ts, tests
Do:
- The param and its planner field; `auto` draws from stream `[seed, layer, "castle"]`.
- central: reserve the citadel first, plaza within 30 m at its gate on the side facing most approaches. If there is no valid plaza site, fall back to edge and log at INFO.
- edge: on high ground near the footprint edge, forced into the footprint.
Done-check: typecheck rc 0; detlint rc 0; walled-town and city × s0–s5: both sites appear, INV-T1 and INV-T2 pass, 0 violations; spines.test 3 seeds pass.
Out of scope: wall shape, footprint growth.

**Step 28g — Tracks and stubs into nowhere; street-net test.**  model: sonnet · parallel-ok: no · depends: Step 28f · Amendment 20 (was 26f)
Goal: no path or street leads into empty land, and §13's street-net criterion is tested.
Read: §6.5.1 steps 4 and 9, §13 (Served streets, street-net criterion)
Files: packages/layers/src/shared/{served,town}.ts, src/shared/landfirst/mains.ts, test/served.test.ts, test/streetnet.test.ts (new)
Do:
- Served assertion: no unserved dead-end chain longer than STUB_EDGES ends in a node with no lot within 30 m.
- Every track outside the outline ends at a village or farm lot (else cut back) [Amendment 22].
- streetnet.test asserts the §13 criterion: degree ≤ 4; median share under 60° ≤ 10%; ≤ 5 mains on the plaza; no track into nowhere. It asserts it exercised tracks and 4-way junctions.
Done-check: typecheck rc 0; detlint rc 0; town, city, river-town, port-town × s0–s5 0 violations with the new assertions; streetnet.test at 3 seeds passes.
Out of scope: M3a planned streets.

**Step 28f2 — city regressions after castle sites.**  model: sonnet · parallel-ok: no · depends: Step 28g · Doc fix 2026-12-08 (orchestrator)
Goal: landfirst, markets and wealth pass again at 3 seeds with castleSite in place.
Read: FR-34, §6.5.1 steps 2–3 and 5–8, §6.5.5 (wealth re-plot), §6.5.7, FR-40; 28f's progress entry
Files: packages/layers/src/shared/landfirst/**, src/shared/{citadel,markets}.ts if that is where the cause is, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence: CI 47943073668 at 162499b (after 28f 5d5d89e), Node, 3 seeds; all passed at 035c701: (1) landfirst "footprint and mains on city s0–s2": city s2 block c4.0.0.0.0.0.0.0.0.0.0 8182 m² > 1.4 × max 4470. (2) markets "city × 3": city s2 has 3 markets, expects 4. (3) wealth "city: rich lots carry merchant and courtyard houses (FR-40)": courtyard 0.
- First record which castleSite each failing city seed drew (central or edge). Likely: a central castle near the market changes the split (a block left unsplit next to the citadel), takes a market site, and moves the rich ring off courtyard-sized lots. Fix by construction (split the citadel's neighbours, keep the market count, keep rich lots courtyard-sized); don't relax the tests.
Done-check: typecheck rc 0; detlint rc 0; at 3 seeds: landfirst, markets, wealth, castle, spines pass (each alone; hand back any run over 170 s); culture re-pinned and listed if outputs change.
Out of scope: M3a code; castle placement rules of 28f beyond what the fix needs.

**Step 28f3 — Rich lots stay courtyard-shaped in the re-plot.**  model: sonnet · parallel-ok: no · depends: Step 28f2 · Doc fix 2026-12-08 (orchestrator; rules.ts stays at spec values per Alexey 2026-12-07)
Goal: wealth.test "city: rich lots carry merchant and courtyard houses (FR-40)" passes at 3 seeds again.
Read: §6.5.5 (wealth re-plot), FR-40; 28e5b's and 28f2's progress entries
Files: packages/layers/src/shared/replot.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence (28f2, 74d757f): city s0–s2 each have 3–4 rich lots ≥ 600 m² (e.g. A 832, W 28, D ≈ 29), but deriveBuildings returns 1–2 buildings, never the 4-wing courtyard: the courtyard's four rectangles don't fit the irregular (skewed) lot polygon. REPLOT_RICH_WIDEN 2.0 and 2.4 gave no courtyard.
- In the re-plot, cut a rich lot (wealth ≥ WEALTH_MERCHANT) as a near-rectangle: sides square to its frontage, depth bounded (so the back line is parallel to the frontage where the block allows), so the courtyard of core/src/derive/rules.ts fits. Read rules.ts' courtyard fit (around lines 361–390) to learn what shape it needs; don't change rules.ts.
- Count courtyards on city s0–s2 before and after.
Done-check: typecheck rc 0; detlint rc 0; at 3 seeds: wealth, built-cover, landfirst, markets pass (each alone; hand back any run over 170 s); culture re-pinned and listed if outputs change.
Out of scope: rules.ts; lot split geometry outside the re-plot.

**Step 28f3b — Courtyard wings fit on the 0.1 m grid.**  model: sonnet · parallel-ok: no · depends: Step 28f3 · Doc fix 2026-12-08 (orchestrator; a geometry bug fix in rules.ts, its constants stay at spec values per Alexey 2026-12-07)
Goal: wealth.test "city: rich lots carry merchant and courtyard houses (FR-40)" passes at 3 seeds, because a courtyard that fits its lot is never refused by rounding.
Read: §6.6 (courtyard house), FR-40; 28f3's progress entry
Files: packages/core/src/derive/rules.ts (courtyard construction only, around lines 361–390), packages/core/test (derive tests), packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- Cause (28f3, 81e95a3): on rich lots that fit (e.g. 885 m², 25.7 × 34.5 m, square within 2°), all four rects pass insideLot, but accept() refuses a side rect as overlapping the front or rear rect: each rect is quantized on its own, so in a non-axis-aligned frame the side rect's inner corner lands ~0.04 m inside the front rect's quantized edge (e.g. [134.2,44.6] vs edge (153.8,41.2)–(129.3,45.5)); polygonsOverlap is exact, so each joint passes ~1 in 16.
- Fix: build the four rects so they meet without overlap after quantization: shared quantized vertices (preferred), or inset the side rects 0.1–0.2 m from the front and rear ranges. No constant changes. Add a core unit test: a courtyard on a lot rotated by a non-axis angle (e.g. 17°) gets all four wings.
- Log the fix in DECISIONS.md (rules.ts touched for a rounding bug, constants unchanged).
Done-check: typecheck rc 0; detlint rc 0; core derive tests pass; at 3 seeds: wealth, built-cover pass (each alone; hand back any run over 170 s); courtyard count on city s0–s2 before → after; culture re-pinned and listed.
Out of scope: rules.ts constants; replot.ts; lot geometry.

**Step 28f4a — Port-town regressions: quays, customhouse, unserved edges.**  model: sonnet · parallel-ok: no · depends: Step 28f3b · Doc fix 2026-12-08 (orchestrator, from CI 47954764965)
Goal: town.test and civic.test pass at 3 seeds again.
Read: §6.5.1 steps 4 and 9 (tracks, quays), §6.5 civic set (customhouse), §13 (Served streets); 28g's, 28f2's and 28e5d's progress entries
Files: packages/layers/src/shared/landfirst/** (quays, mains), src/shared/{served,civic}.ts, src/tuning.ts, test/served.ts, test/town.test.ts (only if a check miscounts by the doc's rules), test/culture.test.ts (pins only)
Do:
- Evidence: CI 47954764965 at 50fbef8 (Node, 3 seeds). All three passed at e356aec (after 28e5d); they broke between 28g (ddc1671) and 28f2 (74d757f). (1) town.test "port-town × s0…s2: valid, on target, kinds present": assertion "quay edges" false (a port-town seed has no quay edge). (2) town.test "served streets and bridges": 36 of 1961 edges unserved (limit 1%). (3) civic.test: port-town customhouse in 2/3 seeds.
- First find the failing seed(s) and list the 36 unserved edges by role. Suspects: 28g exempted role=track from served pruning, so tracks may now count as unserved in the test's tally (if §13 exempts tracks, exclude them from the tally; otherwise give tracks the frontage rule §13 gives them); 28f2's `onOutline`/`exitAlong` change in mains.ts moved field mains and may have taken the quay's waterfront or the customhouse's quay lot.
- Fix by construction; don't relax any limit.
Done-check: typecheck rc 0; detlint rc 0; at 3 seeds: town, civic, streetnet, landfirst pass (each alone; hand back any run over 170 s); culture re-pinned and listed if outputs change.
Out of scope: M3a code; ribbon geometry (28f4b).

**Step 28f4b — Geometry regressions: ribbon lot in water, block overlap, acute junctions.**  model: sonnet · parallel-ok: no · depends: Step 28f4a · Doc fix 2026-12-08 (orchestrator, from CI 47954764965)
Goal: landfirst-repair, cityparams and streetnet pass at 3 seeds again.
Read: §6.5.1 steps 5–8, §7.4 (INV-L rows), §13 (street-net criterion); 28e5c2b's and 28f2's progress entries
Files: packages/layers/src/shared/landfirst/{split,plots,repair}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence: CI 47954764965 at 50fbef8 (Node, 3 seeds); re-check them after 28f4a first, as outputs may have moved. (1) landfirst-repair corners test "narrow-shallow river-town s1": lot town.0.lpl overlaps water base.0.wa1. (2) cityparams fixture fx36: INV-L2 block town.0.b13 overlaps block town.0.b20. (3) streetnet: median share of junctions under 60° = 0.103 over 12 settlements (limit 0.10); port-town's quay lane junctions are the main contributor (28g).
- (1) and (2): fix by construction (clip ribbon lots to dry land; find where the two blocks are made and why they overlap, likely 28f2's second-pass split anchors at ±0.45–0.75). (3): reduce acute lane junctions at quays (a lane meeting a quay or lane under 60° bends to meet it at ≥ 60° or ends on the nearest node), not the limit.
Done-check: typecheck rc 0; detlint rc 0; at 3 seeds: landfirst-repair (corners: `BURGWRIGHT_REPAIR_SEEDS=s1 node --test --test-name-pattern=corners packages/layers/test/landfirst-repair.test.ts`), streetnet, landfirst, town pass; cityparams fx36 alone validates clean (hand back the full cityparams run); culture re-pinned and listed if outputs change.
Out of scope: M3a code.

**Step 28f5a — Repair clearance without gaps.**  model: sonnet · parallel-ok: no · depends: Step 28f4b · Doc fix 2026-12-08 (orchestrator, from CI 47961209886)
Goal: landfirst-repair, castle and cityparams pass at 3 seeds: a block that loses an overlap ends clear of the winner and its lots still cover it and stay inside it.
Read: §7.4 (INV-L1–L3 rows), §6.5.1 step 8; 28e3c's and 28f4b's progress entries
Files: packages/layers/src/shared/landfirst/repair.ts, src/tuning.ts, test/landfirst-repair.test.ts (only if its synthetic expectation contradicts §7.4), test/culture.test.ts (pins only)
Do:
- Evidence: CI 47961209886 at a01085f, after 28f4b added REPAIR_CLEAR_M = 0.1 (the losing block is cut 0.1 m clear of the winner). New red: (1) landfirst-repair synthetic case "b2 loses the overlap to b1 (equal areas → id order)". (2) castle "castleSite central on a walled town": walled-town s0 INV-L2 lot town.0.lhv lies outside its block town.0.b2c. (3) cityparams fx19: INV-L3 block town.0.b5n not covered by its lots (10.1 of 715 m² uncovered).
- Likely one cause: the loser block is cut back but its lots are not cut by the same polygon (lot outside block), or lots are cut and the block is not (uncovered strip), or the cut changes which block "loses" on equal area. Make block and lot cuts use the same clearance polygon, in the same order, with the same tie-break as before.
Done-check: typecheck rc 0; detlint rc 0; landfirst-repair synthetic tests pass; castle at 3 seeds; fx36 and fx19 alone validate clean; landfirst at 3 seeds (each alone; hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: ribbon water rule and junction bends of 28f4b; M3a code.

**Step 28f5b — Courtyards and the customhouse appear by construction.**  model: sonnet · parallel-ok: no · depends: Step 28f5a · Doc fix 2026-12-08 (orchestrator, from CI 47961209886)
Goal: wealth "city: rich lots carry merchant and courtyard houses (FR-40)" and civic "port-town: customhouse" pass at 3 seeds and stay passing when unrelated geometry shifts.
Read: §6.5.5 (wealth re-plot), §6.6 (courtyard house), FR-40, §6.5 civic set (customhouse: site quay), FR-42; 28e5b's, 28e5d's, 28f3's and 28f3b's progress entries
Files: packages/layers/src/shared/{replot,civic}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence: both have flipped red/green with every geometry change since 28e5 (courtyard 0 again at a01085f; customhouse 2/3 again). 28f3b: on city s0–s2 only 0–1 courtyards from 35–52 rich lots; courtyards fail on ~34.5 m deep lots because the random wing depths can sum past D − 1 (rules.ts stays as is, Alexey 2026-12-07). Customhouse: needs a quay-side lot that passes build() and footprintIn.
- Courtyard: in the re-plot, give the richest lots (at least the top few per city, wealth ≥ WEALTH_MERCHANT, area ≥ 600 m²) a depth that fits rules.ts' worst-case courtyard (read its depth ranges; don't change rules.ts), so courtyards no longer depend on the dice. Report the courtyard count on city s0–s2 before → after.
- Customhouse: when no quay-side lot qualifies, re-plot the best quay-side lot (merge neighbours or cut a regular lot on the quay frontage) so one does; never silently skip in a port. Report which seeds needed it.
Done-check: typecheck rc 0; detlint rc 0; at 3 seeds: wealth, civic, built-cover pass (each alone; hand back runs over 170 s); culture re-pinned and listed.
Out of scope: rules.ts; lot split geometry outside the re-plot.

**Step 28h — Register INV-T1/INV-T2; 20-seed sweeps; gallery.**  model: sonnet · parallel-ok: no · depends: Step 28g · Amendment 20 (was 26g)
Goal: INV-T1 and INV-T2 are registered and §13 Holes holds; the M2 gallery is ready for Alexey.
Read: §7.4, §13
Files: packages/layers/src/index.ts (registration), test/holes.test.ts (assert), culture pins
Do: register both; holes.test asserts per §13; re-pin culture; hand the 20-seed CI sweep and gallery commands to the orchestrator.
Done-check: typecheck rc 0; detlint rc 0; 3-seed sweeps of every M2 preset 0 violations.
Out of scope: M3a layers.

**Step 28i — 20-seed invariant failures.**  model: sonnet · parallel-ok: no · depends: Step 28h · Doc fix 2026-12-09 (orchestrator, from CI 47973299347, 20 seeds at b9f4322)
Goal: the four seeds below generate with 0 violations, so castle, city, civic, landfirst-repair, spines, streetnet, town and wealth pass at 20 seeds for them.
Read: §6.5.1 (steps 4–9), §6.5.7 (walls, gates), §7.4 (INV-L rows), M1 INV-05 / INV-C1 as restated in §0
Files: packages/layers/src/shared/landfirst/**, src/shared/{walls,served,town}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence (each seed fails every test file that generates it): city s16 INV-C1 street edge town.0.se22 crosses wall town.0.wl2 away from its gates (also city.test "gates"); port-town s4 INV-05 street edge town.0.se1n enters water base.0.wa2 without a crossing; confluence-town s4 INV-05 street edge town.0.sez enters water base.0.wa2, not its crossing.over base.0.wa1; walled-town s7 INV-L1 lot town.0.lbc overlaps lot town.0.ll5.
- One seed at a time: find which step makes the edge or lot (mains, lanes/quays, cut bends of 28f4b, ribbons, repair) and fix it by construction there. No retry-on-violation, no deleting built land.
Done-check: typecheck rc 0; detlint rc 0; each of the four seeds validates clean alone; at 3 seeds: town, landfirst, streetnet pass (hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: M3a code; target-only failures (28j).

**Step 28i2 — Orchard yard ring folds back on itself (walled-town s7).**  model: sonnet · parallel-ok: no · depends: Step 28i · Doc fix 2026-12-09 (orchestrator, from 28i's hand-back)
Goal: walled-town s7 validates clean; no orchard/yard ring made in assemble.ts comes back within 0.3 m of itself.
Read: §6.5.1 step 8 (yards, orchards), §7.4 (INV-L1, L_TOLERANCE); 28i's progress entry
Files: packages/layers/src/shared/assemble.ts (orchard place() and host merge), packages/core geometry helpers only if a helper is wrong (say which), test/culture.test.ts (pins only)
Do:
- Evidence (28i, ef0dda0): walled-town s7 INV-L1 lot town.0.lbc (residential, block br) overlaps town.0.ll5 (intramural orchard yard, block b2q, 3228 m², made in assemble.ts). ll5's ring runs along lbc's south-west side and returns 0.1–0.3 m offset (neck vertices (225.4,-294.8), (224.8,-295.1), (224.9,-295.1)); the true overlap is ~0.0075 m² but intersectionArea on the degenerate ring returns 1.0 m² > L_TOLERANCE.
- Fix where the ring is made: after the union with grow(p, ORCHARD_BRIDGE_M) and fit, clean the ring (remove spikes/necks narrower than ~0.3 m, e.g. a small negative-then-positive buffer or the existing despike helper) before it becomes a lot; then clip it against neighbour lots. Don't touch INV-L1 or L_TOLERANCE.
Done-check: typecheck rc 0; detlint rc 0; walled-town s7 validates clean alone; at 3 seeds: town, landfirst, holes pass (hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: wire.ts crossing.over assignment (logged by 28i as a soft spot); M3a code.

**Step 28j — 20-seed target failures: markets and frontage.**  model: sonnet · parallel-ok: no · depends: Step 28i2 · Doc fix 2026-12-09 (orchestrator, from CI 47973299347)
Goal: markets.test and wealth.test pass at 20 seeds.
Read: §6.5.5 (wealth re-plot, frontage deciles), §6.5.7 (markets), FR-40; 28f2's and 28f5b's progress entries
Files: packages/layers/src/shared/{markets,replot}.ts, src/shared/landfirst/split.ts (market sites only), src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence: city s8 has 3 markets, expects 4 (city s2 had the same cause at 28f: no lots next to an unsplit cell around a central castle; check castleSite first). town s10 wealth "frontage deciles 13.0 vs 8.7" (rich vs poor frontage ratio, after 28f5b's courtyard merge of up to 6 rich lots, which may skew deciles in a small town; consider scaling COURTYARD_PLOTS by town size).
- Fix by construction; don't relax the tests.
Done-check: typecheck rc 0; detlint rc 0; city s8 has 4 markets; town s10 passes the decile check; markets and wealth at 3 seeds pass (hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: M3a code; rules.ts.

**Step 28k — Repair leaves no residual: INV-L1/L2/L3 by construction.**  model: opus · parallel-ok: no · depends: Step 28j · Doc fix 2026-12-09 (orchestrator; ten Sonnet fix cards since 28e3c each fixed their seeds and moved the failures to others)
Goal: `repairLandFirst` ends with `residual` empty on every seed; INV-L1/L2/L3 can no longer fail on land-first towns, whatever earlier steps produce.
Read: §6.5.1 step 8, §7.4 (INV-L1–L3, L_TOLERANCE, REPAIR_* constants); the progress entries of 28e3c, 28f4b, 28f5a and 28i2
Files: packages/layers/src/shared/landfirst/repair.ts (+ a small geometry helper beside it if needed), src/shared/town.ts (only the call site), src/tuning.ts, test/landfirst-repair.test.ts, test/culture.test.ts (pins only)
Do:
- Evidence: CI 47983382800 (20 seeds at d458b8c): repair runs last (town.ts ~l.584) but logs `land-first repair left …` and moves on. Escaped INV-L1: city s2 l18g (orchard yard, 655 m²) × l3yl (residential, 14 442 m², 181 vertices) by 1.5 m²; walled-town s9 lej × lek; port-town s13 l11c × l11d; a castle-test walled-town seed l1i × l1t. Earlier rounds: walled-town s7 (degenerate orchard ring), fx36/fx19, river-town s1. Common causes seen: exact overlap tests vs 0.1 m quantization, degenerate rings (necks, 181-vertex lots), clipping that regrows on re-quantization.
- Design a final pass that is total: every overlap pair is resolved (loser by a fixed rule, cut on the 0.1 m grid with the least clearance that makes the quantized result disjoint, re-checked after quantization), slivers and necks below REPAIR_THIN_M go to a neighbour or become yard, lots stay inside their block, blocks stay covered; it iterates to a fixed point with a bound, and if the bound is hit it falls back to a rule that cannot fail (e.g. merge the two lots, or turn the loser into yard of the winner) rather than leaving a residual. Determinism: order by stable ids only.
- Assert `residual.length === 0` in landfirst-repair.test over every land-first preset at the sweep seeds, and keep a synthetic test per failure class (quantization overlap, neck, many-vertex lot).
Done-check: typecheck rc 0; detlint rc 0; landfirst-repair synthetic tests pass; city s2, walled-town s9, port-town s13, walled-town s7 validate clean alone with residual 0; town, river-town, port-town, walled-town, confluence-town, city × s0–s5 residual 0 (run seeds in batches ≤ 170 s; hand back what doesn't fit); culture re-pinned and listed.
Out of scope: changes to earlier land-first steps (split, plots, assemble) except to stop them depending on the old residual behaviour; M3a code.

**Step 28l — Leftover 20-seed target failures after 28k.**  model: sonnet · parallel-ok: no · depends: Step 28k · Doc fix 2026-12-09 (orchestrator, from CI 47988979790, 20 seeds at 241be07; 0 INV violations after 28k)
Goal: town, city, civic and streetnet pass at 20 seeds.
Read: §6.5.1 steps 4–9, §6.5.7 (walls, gates), §6.5 civic set (customhouse), §13 (street-net, served streets, lot count); 28f4a's, 28g's, 28i's and 28e5d's progress entries
Files: packages/layers/src/shared/landfirst/{split,calibrate,mains}.ts, src/shared/{civic,served,walls}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence (each is one seed; find the seed where not named): (1) walled-town s16 and confluence-town s5: "town streets crossing without a junction". (2) town.test port-town "quay edges" (a port-town seed with no quay edge; 28f4a linked isolated quays within 80 m, 28i drops links through water). (3) civic port-town s17 "customhouse footprint/lot". (4) streetnet port-town s13 "dead-end chain into empty land". (5) town.test town "lots 658 vs target 593" (+11%). (6) city.test "gates".
- One at a time: name the seed and the step that makes the offending edge/lot; fix by construction there; don't relax limits.
Done-check: typecheck rc 0; detlint rc 0; each failing seed passes its check alone; town, streetnet, civic at 3 seeds (hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: repair.ts (28k); M3a code.

**Step 28m — Customhouse candidates must touch their quay.**  model: sonnet · parallel-ok: no · depends: Step 28l · Doc fix 2026-12-09 (orchestrator, from 28l's hand-back)
Goal: port-town has a customhouse with a lot in every seed s0–s19.
Read: §6.5 civic set (customhouse: site quay), FR-42; 28e5d's, 28f5b's and 28l's progress entries
Files: packages/layers/src/shared/civic.ts, src/shared/landfirst/{plots,wire}.ts (only if lot.edge is set wrong there), src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence (28l, 447c421): port-town s17 (and s0 at HEAD) customhouse `landmark.lot` null. The chosen lot's frontage edge is a quay edge ~160 m away; repair step 2 (`!fronts`) finds no other edge and drops the lot. civic.ts picks quay-site lots by `g.edges[l.edge].role === "quay"`, but a land-first lot's `l.edge` can name a quay edge it doesn't touch.
- Fix: a quay candidate must lie within lot-width/2 + 2 m of the quay path (measure distance, don't trust l.edge); if lot.edge is wrong at its source (plots/wire), fix it there too and say so. Don't touch repair.ts.
Done-check: typecheck rc 0; detlint rc 0; port-town s0–s19 each have a customhouse with a lot (script, seeds in batches ≤ 170 s; hand back what doesn't fit); civic at 3 seeds (hand back if over 170 s); culture re-pinned and listed if outputs change.
Out of scope: repair.ts; M3a code.

**Step 28n — 20-seed invariant failures, round 2.**  model: sonnet · parallel-ok: no · depends: Step 28m · Doc fix 2026-12-09 (orchestrator, from CI 47996071354, 20 seeds at 447c421 code)
Goal: the three cases below generate with 0 violations.
Read: §6.5.1 steps 2–4 and 8, §6.5.7 (castle, INV-T2), §7.4 (INV-T1, INV-T2), M1 INV-05 as restated in §0; 28f's, 28i's and 28l's progress entries
Files: packages/layers/src/shared/landfirst/**, src/shared/{town,citadel}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence: (1) city s10 INV-05: street edge town.0.se2o enters water base.0.wa2 without a crossing (fails civic, markets, spines, streetnet, wealth). (2) walled-town s14 INV-T2: castle town.0.m3 has only 39% of its perimeter within 20 m of the town (castle.test). (3) cityparams fixture fx9 INV-T1: empty disk of radius 25.6 m at (72, 247) in layer town.
- One case at a time: name the step that makes the edge / leaves the castle bare / leaves the hole (28i's MAIN_CONFLUENCE_COST is soft; 28l's new quay/link rules; 28f's edge-castle radius 0.55) and fix by construction there. Repair.ts is total since 28k; don't change it.
Done-check: typecheck rc 0; detlint rc 0; each case validates clean alone; castle and culture at 3 seeds (hand back runs over 170 s); culture re-pinned and listed if outputs change.
Out of scope: target-only checks (lot count, deciles, quay-lot share, gates, crossings count; held for Alexey's gallery verdict); repair.ts; M3a code.

**Step 28n2 — Castle ring lane leaves no hole.**  model: sonnet · parallel-ok: no · depends: Step 28n · Doc fix 2026-12-09 (orchestrator, from CI 48001216941, 20 seeds at 5b739a9)
Goal: 28n's castleLane keeps INV-T2 without opening holes: city s0 and walled-town s11 validate clean, and every city seed still has a citadel.
Read: §6.5.1 steps 2–3 and 8, §6.5.7, §7.4 (INV-T1, INV-T2); 28n's progress entry
Files: packages/layers/src/shared/landfirst/{reserves,calibrate}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Evidence (new since 28n c318b1b): city s0 INV-T1 empty disk of radius 29.1 m at (396, 1027) in layer town (fails city, civic, markets, spines, streetnet, wealth, landfirst, landfirst-plots); walled-town s11 INV-T2 castle town.0.m3 only 36% of its perimeter within 20 m of the town; city.test "a citadel" (a city seed without a citadel) and city "served/bridge checks exercised 0" (the same seed fails early).
- Likely: the ring lane's clearance (≥ 8 m + lane from the plaza, ≥ 3 m from water, inside the footprint) leaves land between lane and castle or lane and plaza that no block claims; or the lane blocks the citadel's site. Make the land the lane cuts off part of the adjacent blocks (or skip lane segments that would isolate land), and keep the castle's site.
Done-check: typecheck rc 0; detlint rc 0; city s0, walled-town s11, walled-town s14 (central and auto), city s10, fx9 validate clean alone; castle at 3 seeds (hand back runs over 120 s); culture: compute s1 hashes with a probe, re-pin and list.
Out of scope: target-only checks; repair.ts; M3a code.

**Step 28o — Blocks never vanish (block conservation, INV-T3).**  model: sonnet · parallel-ok: no · depends: Step 28n2 · Amendment 22 (C1)
Goal: every step-6 block ends with lots of its planned use; no back-filled yard/orchard or district-`none` lots stand where a block was planned.
Read: §6.5.1 steps 6–9 (incl. Block conservation), FR-32, FR-33 (intra-mural gardens), §7.4 (INV-T1, INV-T3); 28n2's progress entry
Files: packages/layers/src/shared/landfirst/{plots,split,repair,calibrate}.ts, src/shared/town.ts (assembly), src/invariants (INV-T3), test/landfirst.test.ts, test/culture.test.ts (pins only)
Do:
- Evidence: city s0 pre-partition block c2.0.0.0.0.0.0.0.0 (9024 m² at -464,582) and a churchyard (-466,635) are missing from the final model; repair drops nothing there (28n2). Town s1 (gallery): a district `none` of 2369 m², 99.9% yard. Also city s10 INV-T1 26.8 m at (235,-946) and fx9 25.6 m at (72,247).
- Add a DBG trace (block id → lot ids) after reserves, partition, quantizeLots, capGreenHoles, repair and assembly; find the stage(s) that lose blocks or turn them into yards/none. Fix at that stage so the block keeps plotted lots of its use. Don't delete or back-fill built land (no-delete rule).
- Register INV-T3. landfirst.test asserts step-6 block loss = 0 and asserts it exercised at least one block that the old code lost (city s0 or town s1).
Done-check: typecheck rc 0; detlint rc 0; town s1, city s0, city s10, fx9 validate clean alone; landfirst.test at 3 seeds passes; culture: compute s1 hashes with a probe, re-pin and list.
Out of scope: building shapes; castle lane; M3a code.

**Step 28o2 — 28o regressions: undistricted towns, river-town s19, port-town s0.**  model: sonnet · parallel-ok: no · depends: Step 28o · Doc fix 2026-12-08 (orchestrator, from CI 48045979719, 20 seeds at edc0b89)
Goal: the 20-seed sweep has no failure that 28o introduced; INV-T3 holds on every town seed.
Read: §6.5.1 steps 6–9 (incl. Block conservation), FR-32, FR-33, §7.4 (INV-05, INV-T3); 28o's progress entry
Files: packages/layers/src/shared/landfirst/plots.ts, src/shared/town.ts, src/invariants/holes.ts, test/culture.test.ts (pins only)
Do:
- Evidence, new since 28o (CI 48045979719 vs 48006968760):
  - INV-T3 fires on whole towns: city s6 (lots l100… at (229,-169) and many more, every lot in no district), walled-town s0 with castleSite central (castle.test; l1 1465 m² at (-140,103)), cityparams fx36 (l1 66 m² at (-379,-28)). It looks like district assignment fails for the whole layer on these seeds, not a few yard lots; find why (e.g. the re-keyed kind/church maps after the wall trim, or the new `.fN` plots / green districts upsetting the district pass).
  - river-town s19: INV-05 street edge town.0.se16 enters water base.0.wa1 without a crossing (new).
  - port-town s0: town.test "town streets crossing without a junction" (new).
- Cleared by 28o, keep them clear: city s10 INV-05, walled-town s14 INV-T2, fx9 INV-T1, town lot count, city s1 deciles, city gates, port-town quay lots.
- Fix at the cause; no-delete rule holds; don't weaken INV-T3.
Done-check: typecheck rc 0; detlint rc 0; city s6, walled-town s0 (castleSite central and auto), fx36, river-town s19, port-town s0 validate clean alone, and town s1, city s0 still clean; culture: compute s1 hashes with a probe, re-pin only if they moved, and list.
Out of scope: target-only checks (town s2 frontage deciles, confluence ≥ 2 crossings, port-town s19 dead end); M3a code; castle lane.

**Step 28p — Castle ring lane only where needed.**  model: sonnet · parallel-ok: no · depends: Step 28o2 · Amendment 22 (C7)
Goal: walled-town s11/s14 and fx9 keep INV-T2 with a castle lane added only for a citadel that is central or has no street within 20 m; no INV-T1 holes anywhere.
Read: §6.5.1 steps 2–3 and 8, §6.5.7, §7.4 (INV-T1, INV-T2); 28n2's progress entry
Files: packages/layers/src/shared/landfirst/{reserves,split}.ts, src/tuning.ts, test/culture.test.ts (pins only)
Do:
- Re-apply 28n's castleLane (c318b1b, reverted in 45b4f85) gated as above, with the ringIsland link from spikes/M2/step28n2-wip.patch (a closed ring that crosses nothing starts at the vertex nearest a street within QUAY_LINK_FAR_M and links that end).
Done-check: typecheck rc 0; detlint rc 0; walled-town s11, s14 (central and auto), fx9, city s0, city s10, town s1 validate clean alone; castle at 3 seeds; culture re-pin and list.
Out of scope: repair.ts; building shapes.

**Step 28p2 — 28p regressions: degenerate district (walled-town s11), city s5 street into water.**  model: sonnet · parallel-ok: no · depends: Step 28p · Doc fix 2026-12-08 (orchestrator, from CI 48059205971, 20 seeds at 55d96d1)
Goal: no invariant failure that 28p introduced; walled-town s14 central stays clean.
Read: §6.5.1 steps 2–3 and 8–9, §7.4 (INV-05, INV-T1, INV-T2), M1 INV-03 as restated in Consumed contracts; 28p's and 28o2's progress entries
Files: packages/layers/src/shared/landfirst/{reserves,split}.ts, src/shared/districts.ts, src/shared/town.ts, test/culture.test.ts (pins only)
Do:
- Evidence, new since 28p (CI 48059205971 vs 48053997164):
  - castle.test walled-town s11: INV-03 "districts town.0.dm: polygon area ≤ 1 m²" (a district polygon degenerates; likely a sliver district next to the castle lane, or 28o2's margin retry leaving a tiny piece). A district whose polygon is ≤ 1 m² must not be emitted (merge its lots' land into the adjacent district) — find why it arises.
  - city s5: INV-05 "street edge town.0.se39 enters water base.0.wa2 without a crossing" (city output moved under 28p; check whether it is the castle lane, a ring-island link, or a street the 28o2 bank cut did not catch because it is not a degree-1 end).
- Cleared by 28p, keep them clear: walled-town s14 central INV-T2, city gates.
- Fix at the cause; no-delete rule holds.
Done-check: typecheck rc 0; detlint rc 0; walled-town s11 (central, auto, edge), city s5, walled-town s14 (central, auto), city s0/s6/s10, town s1, fx9, fx36 validate clean alone; culture: compute s1 hashes with a probe, re-pin only if they moved, and list.
Out of scope: target-only checks; building shapes; M3a code.

**Step 28q — Sound building footprints; unbuildable lots merge.**  model: sonnet · parallel-ok: no · depends: Step 28p2 · Amendment 22 (C2)
Goal: no triangle, kite or triangular yard cut-out among derived buildings; lots that can't hold one merge into a neighbour or become gardens.
Read: §6.6 (all, incl. Shape and Unbuildable lots), FR-21, §6.5.1 step 9 (Calibration)
Files: packages/core/src/derive/{rules,buildings}.ts (Shape rule, canHostBuilding), packages/core/test/derive.test.ts, packages/layers/src/shared/landfirst/plots.ts (merge before derivation), src/strategies/village.ts if it plots residential lots, src/tuning.ts, test/built-cover.test.ts, test/culture.test.ts (pins only)
Do:
- Cause: rules.ts clips rectangles to the lot (clipPart), so on oblique lots it yields triangles and kites. Shrink along the frontage frame until the rectangle fits whole, or drop it; never emit a clipped sliver.
- derive.test: property test over random lot shapes (incl. acute and triangular) asserts every footprint meets Shape, and that it exercised rejected/shrunk cases.
- Merge pass per C2-a; test asserts merges happened on town/city seeds and that no residential/commercial lot without a building remains unless it is a garden.
- Report built cover (core/suburb medians, built-cover.test) before/after; if core drops under 45%, tune rect constants, not the range.
Done-check: typecheck rc 0; detlint rc 0; derive.test, derive-planned.test pass; built-cover.test passes; town s1 and city s0 validate clean; one inspect crop of town s1 east of the core; culture re-pin and list.
Out of scope: lot partition geometry (plots stay as they are except merges); M3a code.

**Step 28r — Tracks need a destination; no class dip; cross/well clear of buildings.**  model: sonnet · parallel-ok: no · depends: Step 28q · Amendment 22 (C3, C4, C5)
Goal: no track runs to the frame or onto a route; no highway → path → street sequence; hamlet cross and village well never touch a building.
Read: §6.3 (incl. No class dip), §6.5.1 step 4 (Tracks), §6.5.3 (hamlet, Cross / well placement), §13 (Street net)
Files: packages/layers/src/shared/landfirst/mains.ts, src/shared/approach.ts, src/strategies/village.ts, src/tuning.ts (remove TRACK_FRAME_MAX_M, TRACK_FAN), test/streetnet.test.ts, test/village.test.ts, test/culture.test.ts (pins only)
Do:
- Tracks: only village/farm-lot ends; drop the frame and route ends. streetnet.test: no track ends on the frame or only on a route; asserts it exercised a cut-back track.
- Class dip: find where a path/lane piece lands inside an approach route (track overlap, crossing, outline gap) and promote it; streetnet.test walks every approach route and asserts no dip, and that it exercised a route with a crossing.
- Cross/well per §6.5.3; village.test asserts ≥ 2 m from every footprint on hamlet and village × s0–s5 and that it exercised a hamlet cross (hamlet s0 had it inside a building).
Done-check: typecheck rc 0; detlint rc 0; streetnet.test and village.test at 3 seeds pass; hamlet s0 validates clean; culture re-pin and list.
Out of scope: fields layer; M3a code.

**Step 28q2 — 28q regressions: unbuildable gardens in core blocks, crescent block, quay edges.**  model: sonnet · parallel-ok: no · depends: Step 28r · Doc fix 2026-12-08 (orchestrator, from CI 48072181650, 20 seeds at f780829)
Goal: the failures 28q introduced are gone; the Shape rule and the merge stay.
Read: §6.6 (Shape, Unbuildable lots), §6.5.1 steps 6–9 (garden belts, Block conservation), §6.5.1 step 5 (quays); 28q's and 28o's progress entries
Files: packages/layers/src/shared/landfirst/{plots,calibrate}.ts, src/shared/assemble.ts, test/landfirst-plots.test.ts, test/landfirst.test.ts, test/culture.test.ts (pins only)
Do:
- Evidence (CI 48072181650 vs 48065230716):
  - landfirst-plots: "garden … in a block of g 0.05" on town s0 (c0.0.1.0.p0), river-town s0 (c1.0.1.1.0.p29), port-town s0 (c0.0.0.0.1.1.0.0.p0), city s0 (c0.1.1.1.0.0.0.1.1.p6), plus an "Expected values to be strictly equal" at landfirst-plots.test.ts:138 (find what it compares). These are 28q's unbuildable→garden conversions in core blocks.
  - landfirst: "town s1's crescent block at (10,93) has plotted lots (exercised)" now fails (28o's conservation case; its plots were merged or turned to gardens).
  - town.test "quay edges" fails (find the preset/seed; probably a quay lot merged away or gardened so the quay is unserved).
- Per §6.6 (doc fix today): try every same-block neighbour by shared boundary length; tag leftover gardens `unbuildable=1`; landfirst-plots exempts them from the belt rule and asserts their core share ≤ 1% of lot area. A lot on a quay or at a block-conservation site is merged, never gardened, when any neighbour can take it.
- Keep: 0 unsound footprints; built-cover in range; 28r's track/cross changes.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test and landfirst.test at 3 seeds (split by preset under timeout 115, or hand back the command); town s1, town s0, river-town s0, port-town s0, city s0 validate clean alone; the quay-edge seed passes; culture: probe s1 hashes, re-pin only if moved, list.
Out of scope: building-rule constants (awaiting Alexey); M3a code; target-only checks.

**Step 28q3 — Leftovers after 28q2/28r: cut-off quay, gate count, stale track check, culture pins.**  model: sonnet · parallel-ok: no · depends: Step 28q2 · Doc fix 2026-12-08 (orchestrator, from CI 48082725242, 20 seeds at 8600b9a)
Goal: the sweep has no failure introduced by 28q, 28q2 or 28r.
Read: FR-33 (walls, gates, cut-back lanes), §6.5.1 step 4 (Tracks, Amendment 22) and step 5 (quays), §13 (Street net); 28q2's and 28r's progress entries
Files: packages/layers/src/shared/walls.ts, src/shared/town.ts, src/shared/landfirst/mains.ts, test/landfirst.test.ts, test/town.test.ts (only if an assertion is stale), test/culture.test.ts (pins only)
Do:
- Evidence (CI 48082725242):
  - town.test "quay edges": port-town s15 — all three quay edges (62–64) are removed by `removeIsland` (walls.ts ~408, called from gatesAndCuts, town.ts ~160): after the wall cuts the quay component reaches neither the market nor the frame. Reconnect a cut-off quay through a gate (or a water gate/postern on the wall) before removeIsland, as other cuts are reconnected. A quay is never removed while quay lots front it.
  - town.test "gates 1" in walled-town × s0…s19 (find the seed): a walled town now has one gate; likely 28r cut field-main tracks back, so fewer streets cross the wall. A walled town keeps a gate on every approach route and every field main that leaves the outline (FR-33); check which is missing. Also check whether city.test "gates" (≥ 2) is the same cause.
  - landfirst.test "a track (28g: tracks are produced, not all cut back)" is stale under Amendment 22 C3 (tracks only to farm/village lots; towns usually have none): replace it with the §13 assertion (no track into nowhere or to the frame) and assert a cut-back case was exercised, or tracks where a farm lot is in reach.
  - culture.test: pins stale since 28q2's `unbuildable` tag; probe s1 hashes for every preset and re-pin.
Done-check: typecheck rc 0; detlint rc 0; port-town s15 and the "gates 1" seed validate clean and pass their town.test checks alone; landfirst.test track test passes at 3 seeds; culture re-pinned (list all).
Out of scope: target-only checks (frontage deciles, confluence crossings, port-town s19 dead end); house constants; M3a code.

**Step 28s — High-contrast gallery legend.**  model: sonnet · parallel-ok: yes · depends: Step 28n2 · Amendment 22 (C6)
Goal: every lot-use fill, garden/yard and the bare block background are distinguishable at a glance.
Read: FR-82 (incl. Amendment 22 legend contrast)
Files: packages/layers/scripts/debug-svg.ts, packages/layers/scripts/gallery.ts
Do:
- New palette: lot uses (residential, commercial, civic, religious, open, yard/garden, orchard, agricultural, industrial) distinct hues, pairwise CIEDE2000 ΔE ≥ 15, and ≥ 15 from the block background; bare block background magenta, hatched. Keep streets/water/walls readable on top.
- gallery.ts asserts the palette ΔE at start (fails loudly naming the pair).
Done-check: typecheck rc 0; detlint rc 0 (scripts only, still run); render town s1 and hamlet s0 once with the gallery script and check the legend visually (one PNG each).
Out of scope: model/generator code; M4 renderer.

**Step 28t — 20-seed sweeps and gallery cp5.**  orchestrator (no agent): push, CI 20-seed sweep, compare red lists with CI 48006968760, regenerate gallery (`gallery.yml`, set m2) for Alexey's review.

**Step 29a — Bigger core blocks, thickness rule.**  model: sonnet · parallel-ok: no · depends: Step 28q3 · Amendment 23 (C6)
Goal: core blocks are big enough for 25–40 m plots on both sides; the street net criteria still hold.
Read: §6.5.1 step 6 (all), step 9 (Calibration), §13 (Street net, Shape)
Files: packages/layers/src/shared/landfirst/split.ts, src/tuning.ts, test/landfirst.test.ts, test/culture.test.ts (pins only)
Do:
- BLOCK_AREA_CORE 8 000, half-width 40 → 54, length 150 → 250, edge-lane stop 30 m; thickness penalty per step 6 (PLOT_DEPTH_MIN_M 25 in tuning.ts with its invariant).
- Probe (script under packages/layers/scripts/, untracked): per seed, core block count, median block thickness (inscribed strip depth), share of core pieces thinner than 50 m; town s0–s2, city s0. Report before/after.
- The plots are still today's partition (29b replaces it). Don't tune plots here.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test and streetnet.test at 3 seeds pass; town s1 and city s0 validate clean; FR-21 lot count within ±10% on town/city s0–s2; probe numbers in the progress entry; culture re-pin and list.
Out of scope: plot partition; buildings; M3a code.

**Step 29b — Series strip plots** is split into 29b1 and 29b2 (doc fix 2026-12-10: the first attempt reached its turn limit with the partition mostly written and nothing committed; its work is in the tree, backed up as `spikes/M2/step29b-wip1.patch`). Cards that depend on Step 29b depend on 29b2.

**Step 29b1 — Series strip plots: the partition.**  model: opus · parallel-ok: no · depends: Step 29a · Amendment 23 (C1, C8, C11)
Goal: every organic-town block is cut into series strip plots per §6.5.1 step 8, exactly (orphan and overlap 0 to the 0.1 m grid), with no interior yard lots.
Read: §6.5.1 steps 7–9, FR-21, FR-32, §7.4 (INV-L1/L2/L3, INV-T1); spike `spikes/M2/buildings/spike.ts` only where the WIP is missing a piece.
Files: packages/layers/src/shared/landfirst/{plots,reserves,calibrate,wire}.ts, src/shared/assemble.ts (only for yard/belt emission), src/tuning.ts, test/landfirst-plots.test.ts (only to compile: drop the stats fields the partition no longer has), PROVENANCE.md
Start from the tree: `git diff` holds the first attempt (plots.ts ~950 lines, calibrate.ts, tuning.ts; it typechecks except two removed `PartitionStats` fields used by landfirst-plots.test.ts). Its probe is `packages/layers/scripts/_29b.ts` (per-block orphan/overlap, widths, fan, kinds). Read the diff, keep what works, finish the rest; don't restart from the spike.
Do:
- Street rank; series; module × fraction widths (stream per step 8); strips with relaxed normals; ownership by nearest street line; depth cap; corners (bisector, `corner=` tag); V apex; remainders split by nearest back line; crofts; snapped shared edges.
- Garden belts removed (GARDEN_BELT_M/FRAC gone); parks cap only. Emit `rank` on every plot. Plots carry `use: residential` and no household tag (29c).
- Informal plots: 4–6 m, may front a path where one exists (29f builds paths).
Done-check: typecheck rc 0; detlint rc 0; probe `_29b.ts` on town s0–s2 and city s0 (one preset per call, `timeout 115`): orphan/overlap per block ≤ 0.1 m² × vertices, ≥ 99% plot widths 6–10 m (non-corner, non-informal), fan ≤ 15°, no core yard beyond unbuildable ≤ 1%, counts of corner plots, V apices, crofts and remainder splits all > 0; town s1 validates clean alone. Numbers in the progress entry. Commit the partition.
Out of scope: test rewrite, served pass, runtime, culture pins (29b2); households and buildings (29c, 29d); quays (29e); infill and shanty paths (29f); M3a code.

**Step 29b2 — Series strip plots: tests, served pass, runtime, pins.**  model: sonnet · parallel-ok: no · depends: Step 29b1 · Amendment 23 (C1, C8, C11)
Goal: the 29b1 partition is covered by tests, the served pass runs once after it, and city runtime and culture pins are current.
Read: §6.5.1 step 9, FR-21, §13 (Households, Performance); the 29b1 progress entry.
Files: packages/layers/test/landfirst-plots.test.ts, packages/layers/src/shared/landfirst/{calibrate,wire}.ts (served pass only), test/culture.test.ts (pins only)
Do:
- landfirst-plots.test: orphan/overlap per block ≤ 0.1 m² × vertices; no core yard beyond unbuildable ≤ 1%; fan ≤ 15°; ≥ 99% plot widths 6–10 m (non-corner, non-informal); asserts it exercised corner plots, V apices, crofts and remainder splits.
- Served pass: confirm it runs once after the partition (§6.5.1 step 9); if it does not, make it so.
- Measure city s0 runtime before (at 29b1's parent commit, in a worktree outside the repo) and after (median of 3). Over 25 s: report the phase split; don't trade features.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test and landfirst.test at 3 seeds, one preset per call under `timeout 115` (or hand back the command); town s1, city s0, walled-town s0, port-town s0 validate clean alone; city s0 runtime reported; culture re-pin and list.
Out of scope: changing the partition (report a defect instead); households and buildings; quays; paths; M3a code.

**Step 29b3 — Green share has no lower bound in the test.**  model: sonnet · parallel-ok: no · depends: Step 29b2 · Amendment 23 (C1)
Goal: landfirst-plots.test checks the green share as §6.5.1 step 7 states it since Amendment 23: parks at most `GREEN_SHARE`'s upper bound (8%) of the footprint, no lower bound. (The 3–8% assertion came from the done-check of the card that first built land-first reserves; that card's text is history.)
Read: §6.5.1 step 7 (Gardens)
Files: packages/layers/test/landfirst-plots.test.ts
Do:
- Replace the 3–8% green assertion with ≤ the upper bound; keep the measured share in the failure message. Assert it exercised a non-zero green somewhere across the cases.
Done-check: typecheck rc 0; landfirst-plots.test on town, river-town, port-town s0 (one preset per call, `timeout 115`) passes.
Out of scope: anything else in the test; src code.

**Step 29b4 — 29b leftovers from CI 48162921550: a core yard, new holes.**  model: sonnet · parallel-ok: no · depends: Step 29b3 · Amendment 23 (C1, C8)
Goal: the 29b partition leaves no core yard that is not unbuildable, and adds no INV-T1 holes on M2 presets.
Read: §6.5.1 steps 7–8, §7.4 (INV-T1), the 29b1 and 29b2 progress entries
Files: packages/layers/src/shared/landfirst/{plots,reserves}.ts, src/tuning.ts (only if a constant is the cause)
Evidence (CI 48162921550 at 4d0037c, new against 48135670531):
- landfirst-plots.test: "core yards that are not unbuildable" → `['c5.h1.y0']` in one case not run locally (city or port-town s1–s2; the test loop stopped, 10 of 12 cases ran).
- INV-T1: cityparams fx9 empty disk 28.8 m at (60, 262); river-town s10 25.3 m at (−81, −375) (spines.test). Expect a croft or a back-split garden left as open land, or an unbuildable garden counted as empty.
Do:
- Find the case for `c5.h1.y0` (city s0–s2, port-town s1–s2; one per call). Fix its cause in the partition: a core remainder becomes part of an owner's plot, or `unbuildable` only when §6.5.1 step 8 allows it. Don't touch the test.
- Reproduce fx9 and river-town s10 alone; fix the cause, not the measure.
Done-check: typecheck rc 0; detlint rc 0; the yard case passes `landfirst-plots.test` (that preset alone; hand back the command if it can't fit in 115 s); cityparams fx9 and river-town s10 validate clean alone; town s1 still clean; culture re-pin if hashes move.
Out of scope: wealth/courtyard (29c); M3a presets.

**Step 29b5 — No block without a street.**  model: sonnet · parallel-ok: no · depends: Step 29b4 · Amendment 23 (C8: no parcels without a street)
Goal: every block that leaves the split touches a street, lane or quay, so no core land becomes an unbuildable no-frontage garden.
Read: §6.5.1 step 6 (all), step 8 (No parcels without a street), step 9 (Block conservation, Served pass), §7.4 (INV-T3)
Files: packages/layers/src/shared/landfirst/{split,plots}.ts, src/shared/town.ts (served pass only), src/tuning.ts
Evidence (CI 48177208972 at b7bcab9): landfirst-plots.test city s2 "unbuildable gardens 6419 m2 over core blocks" (> 1% cap). 29b4 tags a no-frontage block (`<block>.y0`) `garden=1, unbuildable=1`; that relabel is a stop-gap, not the fix.
Do:
- Probe (scripts/_29b5.ts, untracked): per case, no-frontage blocks (count, m², where) and the step that leaves them streetless (split cut that encloses, or the served pass removing their last street). Cases: city s0–s2, town s0–s2, port-town s0–s2; one per call under `timeout 115`.
- Fix the cause at that step: the split never closes a cell off from every street (link it with a lane, or don't take the cut), and the served pass never removes a block's last street. Keep the 29b4 tag only as a fallback that should not fire; report how often it does.
Done-check: typecheck rc 0; detlint rc 0; probe shows 0 no-frontage blocks on all listed cases (or names the rest with cause); town s1, city s2 validate clean alone; landfirst-plots.test town alone passes; hand back the city/port landfirst-plots command; culture re-pin if hashes move.
Out of scope: wealth, households, land-value field (next amendment); quays; M3a.

**Step 29b6 — Thin remainder slivers join their strip.**  model: sonnet · parallel-ok: yes (with 30a) · depends: Step 29b5 · Amendment 23 (C1, C8); Alexey 2026-12-09 (option b)
Goal: core unbuildable gardens are ≤ 1% of core lot area in every case, because thin remainder slivers join the strip plot that owns them before quantize and never become plots of their own.
Read: §6.5.1 step 8 (Strips, Depth, Remainders, No parcels without a street), §6.6 (Unbuildable lots), §13 (Households: unbuildable ≤ 1%)
Files: packages/layers/src/shared/landfirst/plots.ts, src/tuning.ts, test/landfirst-plots.test.ts, test/culture.test.ts (pins only)
Evidence (29b5 probe, f9799fa; probe packages/layers/scripts/_29b5.ts, untracked): unbuildable share town s0 1.42%, city s2 1.24% (77 `.pNN` slivers with frontage ≈ 4 880 m², 32 `.kN` pinch loops ≈ 154 m²); others 0.2–0.9%. `mergeUnbuildable` (plots.ts ~275) leaves a plot a garden when no neighbour union is simple and passes canHostBuilding (≈ 463 of 650 joins succeed but fail canHostBuilding; 186 null joins). No-frontage blocks are 2 tiny cells (≈ 0.03%); the 29b4 tag stays as fallback. 29b4 reported landfirst-plots town passing at the 1% cap while the probe shows town s0 1.42%: reconcile.
Do:
- Before quantize, a remainder piece or sliver that could not host a building on its own (canHostBuilding false, or narrower than the 6 m minimum plot width) joins the strip plot that owns its longest shared side in the same block, so it never becomes a `.pNN` plot. The owner's frontage is unchanged. Pinch loops (`.kN`) likewise rejoin their owner where the union is simple.
- mergeUnbuildable stays as fallback; report how often it still fires.
- Reconcile town s0 1.42% with 29b4's pass (name the command and seed set that differ).
Done-check: typecheck rc 0; detlint rc 0; probe shows core unbuildable ≤ 1% on town, port-town, city s0–s2 (one case per call under `timeout 115`); landfirst-plots.test town alone passes; town s1, city s2 validate clean; hand back the city/port-town landfirst-plots commands; culture re-pin if hashes move.
Out of scope: rank, wealth, households (Amendment 24 cards); the block split.

**Step 29b7 — 29b6 leftovers from CI 48190520869.**  model: sonnet · parallel-ok: no · depends: Step 29c1 · Amendment 23 (C1, C8), Amendment 22 (INV-T3)
Goal: the reds that are new since 29b6 are gone, and the 29b6 sliver merge keeps its gains (core unbuildable ≤ 1%).
Read: §6.5.1 step 8 (Remainders, No parcels without a street), step 9 (Block conservation), §6.6 (Unbuildable lots), §7.4 (INV-T3), §13 (Households)
Files: packages/layers/src/shared/landfirst/{plots,calibrate}.ts, src/shared/town.ts (districts only, if the cause is there), test/landfirst*.test.ts (only if a test is wrong; report), test/culture.test.ts (pins only)
Evidence (CI 48190520869 at 9caf95a; baseline 48177208972 at b7bcab9). New reds:
- landfirst "block conservation": "town s1: block town.0.b4 is only unbuildable gardens";
- civic, spines and markets: INV-T3 "lot town.0.l90 (308 m2 at 1, 39) / l8z (172 m2 at 23, 54) / l91 (90 m2 at 26, 60) is in no district" (probably the same block);
- landfirst-plots: "c0.1.1.1.1.0.2: orphan 1.5 overlap 0.0 over 14 vertices" and an exercised-kinds count of 10 where 12 is expected;
- landfirst-repair: hit the 2 700 s job deadline (was green).
Do:
- Reproduce on HEAD (which also carries 30b1–30b3 and 29c1); one case per call under `timeout 115`.
- Fix at the cause. Likely the pre-quantize `mergeUnbuildable(garden=false)` path in calibrate.ts or plots.ts, merging a whole block's plots into gardens or leaving merged lots out of districts. A whole block never becomes gardens only, and every lot keeps its district.
- landfirst-repair: time its cases locally before and after 29b6 (`git stash`-free: use a worktree at 9caf95a~2 vs HEAD for one case) and report. Fix only if 29b6 caused the slowdown.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test, landfirst-plots.test (town), civic.test (town) pass at 3 seeds; town s1 validates clean; the 29b6 probe (scripts/_29b6.ts) still shows core unbuildable ≤ 1% on town s0–s2; hand back city/port commands; culture re-pin if hashes move.
Out of scope: wealth, households, gates, port dead ends (parked reds).

**Step 30a — Land-value field module.**  model: sonnet · parallel-ok: yes · depends: Step 29b4 · Amendment 24 (C2)
Goal: a pure, tested `landvalue` module: registry, field, hump, street factor, rebuild from the model; nothing calls it yet.
Read: §6.5.8 (all), §8.1 (tags), FR-45
Files: packages/layers/src/shared/landvalue/{registry,field,model,index}.ts (new; constants in landvalue/constants.ts, not tuning.ts), packages/layers/test/landvalue.test.ts (new), STUBS.md (wind row), PROVENANCE.md
Do:
- Registry with the §6.5.8 table; duplicate type refused; unregistered source type refused naming it.
- buildLandValueField: C by probabilistic OR, A additive clamped; falloffs power/half/band; point/polyline/polygon distance; periphery, floodplain; wind stub fails loudly naming itself; sources sorted by (type, id).
- streetFactor, hump (era 1600 → 1800), frontage(p, edge) → {C, A, V, W}.
- landValueFromModel: collect `attractor=`-tagged entities of the layer + outline + terrain + rivers + era.to.
- landvalue.test (synthetic sources, no generation): saturation (two C = 1 sources give 1, two 0.5 give 0.75); A clamp; power falloff × 0.74 per doubling ± 0.01; hump h(1)/h(LV_RING_V) = 0.90 at 1600 and 0.65 at 1800; minYear gating; goods-gated term; a model built by hand with tagged entities rebuilds the same field (≤ 1e-12).
Done-check: typecheck rc 0; detlint rc 0; `node --experimental-strip-types --test packages/layers/test/landvalue.test.ts` passes; no other file under packages/*/src changed.
Out of scope: calling the field from generation (30b, 29c1); tuning.ts.

**Step 30b — Attractor sites before the split; claims after the partition.**  model: sonnet · parallel-ok: no · depends: Steps 29b6, 30a · Amendment 24 (C1, C5, C6)
Goal: towns place secondary-market reserves, civic and noxious site points and the quay head before the split, tag every attractor source, build the field in step 7b, and claim civic and noxious plots in step 10.
Read: §6.5.1 steps 5b, 6 (What gets split), 7b, 9 (Served pass, last sentence), 10; §6.5.4; §6.5.6; §6.5.8 (Registry, Rebuild from the model); §6.8 (interface, civic table, noxious); FR-35, FR-42, FR-45; §8.1
Files: packages/layers/src/shared/landfirst/{sites (new),index,split}.ts, src/shared/{markets,civic,town,quays,walls}.ts (tags and claims only), src/culture/{types,western-european}.ts, src/tuning.ts, test/markets.test.ts, test/civic.test.ts, test/culture.test.ts (pins only)
Do:
- Step 5b sites per §6.5.1; secondary markets as reserves the split excludes; replace the lot-merge path in markets.ts.
- Tag sources `attractor=<type>` (market landmarks, gates or approach-entry nodes, bridgeHead nodes, quay edges, quay head node, civic and noxious landmarks, castle, cathedral, park lots).
- Step 7b: build the field per pass, keep the last; served pass keeps attractor-tagged entities.
- Step 10 claims (civic 1–3 plots within 15 m; noxious 2–6 within 40 m → workshop + `trade=`); claim exclusions per step 10.
- Profile: `minYear`, `main-street`, `exchange` row, `noxious` list.
- Export the landvalue module from packages/layers/src/index.ts. Generation passes the field the same outline as `landValueFromModel` derives (wall interior for walled towns, `outlineDepth` from the raster outline otherwise), and plaza and main edges carry `role` tags, so the §13 rebuild equality holds (30a notes, doc fix 2026-12-09).
- civic.test: exchange on city s0–s2, none on town; markets.test: spacing ≥ 250 m, counts unchanged; a noxious site on river-town and city seeds.
Done-check: typecheck rc 0; detlint rc 0; markets.test, civic.test at 3 seeds pass; town s1, river-town s1, port-town s1, city s0 validate clean; per case the sources by type in the progress entry; culture re-pin and list.
Out of scope: rank, wealth and households (29c1/29c2); building shapes.

**Step 30b** is split into 30b1 and 30b2 (doc fix 2026-12-09: the first attempt reached its turn limit with the work typechecking but uncommitted; it is in the tree, backed up as `spikes/M2/step30b-wip1.patch`). Cards that depend on Step 30b depend on 30b2.

**Step 30b1 — Attractor sites and claims: finish the generator part.**  model: sonnet · parallel-ok: no · depends: Steps 29b6, 30a · Amendment 24 (C1, C5, C6)
Goal: the 30b generator work in the tree is complete and committed: step 5b sites, secondary-market reserves, attractor tags, the step 7b field, step 10 claims, profile changes, the landvalue export.
Read: §6.5.1 steps 5b, 6 (What gets split), 7b, 9 (Served pass, last sentence), 10; §6.5.4; §6.5.6; §6.5.8 (Registry, Street factor, Rebuild from the model, Interface); §6.8 (interface, civic table, noxious); FR-35, FR-42, FR-45; §8.1
Files: as Step 30b; the WIP touches culture/{profile,western-european}.ts, shared/{civic,graph,markets,town}.ts, shared/landfirst/{sites (new),calibrate,wire}.ts, strategies/organic-streets.ts, test/civic.test.ts
Do:
- First call: `git diff --stat` and read the WIP diff of the files you will finish (not the whole patch). List each Step 30b Do item as done / partial / missing in your first progress note to yourself.
- Finish the missing and partial items of Step 30b's first five Do bullets (sites, tags, 7b field + outline equality + role tags, claims, profile, export). Don't rewrite working parts.
- Smoke: town s1 and city s0 generate and validate clean (one per call); print sources by type for each.
Done-check: typecheck rc 0; detlint rc 0; town s1, river-town s1, port-town s1 validate clean; city s0 validate clean (or hand back the command); sources by type per case in the progress entry; commit.
Out of scope: markets.test/civic.test assertions and culture pins (30b2); rank, wealth and households.

**Step 30b2 — Attractor sites: tests and pins.**  model: sonnet · parallel-ok: no · depends: Step 30b1 · Amendment 24 (C1, C5, C6)
Goal: markets.test and civic.test cover the new sites, and the culture pins are current.
Read: §6.5.4, §6.5.6, §6.8 (civic table, noxious), §13 (Markets, Civic, Land value: attractor types exercised)
Files: test/markets.test.ts, test/civic.test.ts, test/culture.test.ts (pins only); generator files only for a fix the tests show (report it)
Do:
- civic.test: exchange on city s0–s2, none on town; a noxious site (landmark + `trade=` plots) on river-town and city seeds; claims never take merchant/inn or another claim's plots.
- markets.test: spacing ≥ 250 m, counts unchanged (city 4 incl. fish, town 1), secondary markets are reserves (`open` lot + landmark tagged `attractor=market-secondary`).
- landValueFromModel on town s1 and city s0 equals the generation field at plot frontage points (≤ 1e-9); report the max difference.
Done-check: typecheck rc 0; detlint rc 0; markets.test, civic.test at 3 seeds pass (hand back any city run that doesn't fit 115 s); culture re-pin and list.
Out of scope: rank, wealth and households.

**Step 30b3 — Site points on the grid; field-equality report.**  model: sonnet · parallel-ok: no · depends: Step 30b2 · Amendment 24 (C2)
Goal: the C field rebuilt from the model equals the generation field exactly, and the remaining A difference is measured per preset and explained term by term.
Read: §6.5.8 (Rebuild from the model, Interface), §6.5.1 steps 5, 5b, 7b, §13 (Land value)
Evidence (30b2, 69da5d3): town s1, 603 frontage points: max |ΔC| 4.3e-3, max |ΔA| 9.9e-2. Causes: (1) generation's 7b field uses site points before quantisation, while the rebuild uses the stored entity positions; (2) generation's periphery outline is the footprint polygon, while the rebuild uses the wall interior or the raster of closed core lots. The strict check is a `todo` test in test/landvalue.test.ts.
Files: packages/layers/src/shared/landfirst/{sites,calibrate}.ts, src/shared/landvalue/model.ts (outline derivation only), test/landvalue.test.ts, test/culture.test.ts (pins only)
Do:
- Quantise every attractor source position (5b sites, quay head, gate and approach-entry nodes, bridgeheads, park lots) to the model grid when it is created, so that generation and the emitted entities use identical coordinates.
- Where the wall ring exists before 7b, generation uses the wall interior as the rebuild does. Where it doesn't, report which step draws it and whether moving it is local.
- Make the rebuild's unwalled outline match the footprint polygon as closely as the model allows (e.g. the closed union of core lots), and report the residual.
- Test: assert max |ΔC| ≤ 1e-9 on town s1, walled-town s1 and port-town s1. Report max |ΔA| per case, split by term (periphery vs. the rest). The A assertion stays `todo` until Alexey sets its tolerance.
Done-check: typecheck rc 0; detlint rc 0; landvalue.test passes (C asserted); ΔC/ΔA table in the progress entry; town s1 and walled-town s1 validate clean; culture re-pin if hashes move.
Out of scope: rank, wealth, households; changing §13's tolerance (Alexey).

**Step 29c** is replaced by 29c1 and 29c2 (Amendment 24). Cards that depend on Step 29c depend on 29c2.

**Step 29c1 — Field rank and per-slot wealth (delta on 29b1).**  model: sonnet · parallel-ok: no · depends: Step 30b3 · Amendment 24 (C3, C4)
Goal: the series walk evaluates the field at each slot; rank and wealth come from it; nothing else in the partition changes.
Read: §6.5.1 step 8 (Street rank, Series, Households), §6.5.5 (first bullet), §6.5.8 (Street factor, Wealth base), FR-36, FR-41
Files: packages/layers/src/shared/landfirst/{plots,wire}.ts, src/shared/{town,infill}.ts (rank/wealth calls only), src/tuning.ts (RANK1_V, RANK4_V), test/landfirst-plots.test.ts, test/culture.test.ts (pins only)
Do:
- The 7b field must hold provisional sources for gates (where each main crosses the footprint outline), bridgeheads (the crossing ends from §6.4 demand) and quays (the planned quay lines), because in code their entities are only made after landFirst. town.ts re-issues the final field (30b3). Report max |ΔC| and |ΔA| between the field used at slots and the final field at plot frontage points (town s1, river-town s1, port-town s1) (doc fix 2026-12-09, from 30b3).
- Replace rankOf (distance/g) with the V rule; series module from its first slot's rank; plot `rank` and `wealth` tags from its slot; wealth noise stream per §6.5.5; infill/ribbon/shanty slots too.
- Remove the old wealth formula's call for town plots (wealth.ts keeps only what villages or M3a need; report what remains).
- landfirst-plots.test: rank bands per §6.5.1 step 8 (report shares per seed; assert exercised ranks 1–4).
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test town and river-town (s0–s2) pass; town s1 and city s0 validate clean; rank shares and wealth core/edge gap per case in the progress entry; hand back the city/port landfirst-plots command; culture re-pin and list.
Out of scope: household draw and wide plots (29c2); constants other than RANK1_V/RANK4_V.

**Step 30c — Land-value calibration: rank bands.**  model: sonnet · parallel-ok: no · depends: Step 29b7 · Amendment 24 (C2, C3)
Goal: §6.5.1 step 8's rank invariants hold on town, river-town, port-town and city (s0–s2) by tuning the §6.5.8 [VERIFY] weights, not the bands.
Read: §6.5.8 (Registry, Falloffs, Street factor, Wealth base), §6.5.1 step 8 (Street rank: invariants), §13 (Wealth: core/edge gap), §5 of the Amendment 24 invariant ledger as restated in §6.5.8's [VERIFY] marks
Files: packages/layers/src/shared/landvalue/constants.ts, src/tuning.ts (RANK1_V, RANK4_V), test/landfirst-plots.test.ts (rank-band assertions), test/landvalue.test.ts (only expectations derived from changed constants), test/culture.test.ts (pins only)
Evidence (29c1, 187b7a3): V spans only ≈ 0.32–0.65, so 29c1 set RANK1_V 0.68 and RANK4_V 0.39. Rank shares r1/r2/r3/r4 %: town s0–s2 ≈ 7–8 / 45–54 / 17–25 / 19–23; river-town s0 8.0/42.8/23.8/25.5, s1 3.5/48.1/7.3/41.1, s2 3.5/47.0/9.5/40.1. River-town s0 has rank 1 out to 0.99 R_core on mains near bridgeheads and gates, because the C terms of market, gate and bridgehead saturate together.
Do:
- Probe (untracked): per case, rank shares, rank-1 frontage share within 0.6 R_core of market-main/quay-head, rank-4 share beyond 0.6 R_core, wealth core/edge gap, V percentiles (5/50/95).
- Tune within the research ranges (docs/research/land-value.md): gate/bridgehead C weight and half-distance, the power-falloff d0, the street factor, RANK1_V/RANK4_V. Keep the market-main k (0.43) and the hump. Prefer changes that widen V's spread (a market peak near 1, an edge near 0.2).
- Assert the bands in landfirst-plots.test (town, river-town; port-town and city handed back).
- If no tuning in range meets all bands, stop and report the closest set with its numbers. The bands are Alexey's, and they are not relaxed here.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test town and river-town (s0–s2) pass with the bands asserted; landvalue.test passes; probe table (before/after) in the progress entry; town s1 validates clean; culture re-pin and list (city command handed back).
Out of scope: household draw (29c2); new attractor types; the §13 bands themselves.

**Step 30c1 — Apply the closest calibration set (provisional).**  model: sonnet · parallel-ok: no · depends: Step 30c · Amendment 24 (C2, C3); orchestrator 2026-12-09 overnight, pending Alexey's decision on the rank bands
Goal: the 30c closest weight set is in the code, the rank bands are asserted where they hold (town), and river-town and port-town numbers are reported, so 29c2 can proceed.
Read: §6.5.8 (Registry, Falloffs), §6.5.1 step 8 (Street rank: invariants); the 30c progress entry (closest set and table)
Files: packages/layers/src/shared/landvalue/constants.ts (or registry.ts where the weights live), src/tuning.ts, test/landfirst-plots.test.ts, test/landvalue.test.ts (expectations derived from changed constants only), test/culture.test.ts (pins only)
Do:
- Set: gate C 0.3, half 60; bridgehead C 0.2, half 60; market-main and quay-head d0 60; RANK1_V 0.62; RANK4_V 0.39. Each constant gets a comment "provisional, 30c closest set; bands pending Alexey (2026-12-09)".
- landfirst-plots.test: assert the §6.5.1 step 8 rank bands on town (s0–s2). Print them for river-town and port-town without asserting (TODO naming this card).
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots.test town and river-town (s0–s2) and landvalue.test pass; town s1 validates clean; rank table for town s0–s2, river-town s0–s2 and port-town s1 in the progress entry; culture re-pin and list (hand back the city command `node --experimental-strip-types packages/layers/scripts/_29c1h.ts city`).
Out of scope: relative thresholds or band changes (Alexey).

**Step 29c2 — Per-slot households and planned wide plots; re-plot retired.**  model: sonnet · parallel-ok: no · depends: Step 30c1 · Amendment 23 (C2, C3, C8), Amendment 24 (C4)
Goal: every town residential plot carries `household`, `rank`, `wealth`, storeys and `shop=1` where due; merchant houses and inns are cut as planned wide plots; replot.ts is gone; §13 Wealth holds.
Read: §6.5.5 (all), §6.5.1 step 8 (Plot widths, Households), §6.5.4, §6.5.6, FR-21, FR-35, FR-41, §8.1, §8.2, §13 (Wealth, Households)
Files: packages/layers/src/shared/{replot (delete),town,civic,markets,lots,assemble}.ts, src/shared/landfirst/{plots,wire}.ts, src/size/model.ts, src/tuning.ts, test/wealth.test.ts, test/size.test.ts, test/culture.test.ts (pins only)
Do:
- Household draw per slot (§6.5.5 table, adjustments, stream); planned wide plots (merchant 10–16 m, inn 12–22 m, courtyard aim at w ≥ WEALTH_COURTYARD); fallback count; `shop=1`; no `commercial` lots in towns; non-residential quota civic/religious/open 4%.
- Remove replot.ts and its call sites; claims (30b) keep working on household plots.
- FR-21 counting with LOT_DIMS core width = mean series width; size model built-area estimate per §8.2.
- wealth.test per §13 Wealth (every bullet, numbers per seed; exercised noxious site, courtyard, merchant, inn).
Done-check: typecheck rc 0; detlint rc 0; wealth.test, size.test, landfirst.test at 3 seeds pass; town s1 and city s0 validate clean; household counts per type and fallback count in the progress entry; culture re-pin and list.
Out of scope: building shapes (29d); quays (29e); tuning the §6.5.8 weights beyond LV_W0/LV_WA/LV_WC (report if the registry needs changing).

**Step 30d — New reds from CI 48201512160 (at 187b7a3, 29c1).**  model: sonnet · parallel-ok: no · depends: Step 29c2 · Amendments 22, 23, 24
Goal: the reds new since CI 48190520869 are fixed at the cause, or named with a cause and handed back.
Read: §6.5.1 steps 5b, 7b, 8, 9 (Served pass, Block conservation), 10; §6.5.8 (Rebuild from the model); §7.4 (INV-L1/L3); §13 (Land value)
Files: whatever the cause needs among packages/layers/src/shared/{assemble,town,civic}.ts, src/shared/landfirst/{plots,calibrate,sites}.ts, src/shared/landvalue/model.ts; the failing tests only if a test is wrong (report it); test/culture.test.ts (pins only)
Evidence (CI 48201512160, log summary in the progress entry by the orchestrator; parked reds excluded):
- cityparams: one of the 40 fixtures throws "organic.streets: … assemble: lot 2143 fronts a dead edge 67" (find the fixture; likely a claim or served-pass removal leaving a plot on a removed edge).
- landvalue (30b3 tests): "generation field C equals landValueFromModel (port-town s1)" fails (ΔC ≠ 0 after 29c1's provisional sources); an asserted "deep-interior max |ΔA| 0.011" fails. The ΔA-vs-periphery tests stay todo.
- landfirst-plots: "c2.0.0.0.0.1.0: orphan 115.4 overlap 0.0 over 308 vertices" and the exercised-kinds count 9 (12 expected; 10 at CI 48190520869): name the missing kinds and why.
- town: a street-edge crossing "town.0.seg × town.0.se1a at 22.1,66.9" (find the preset and seed in the town sweep).
- landvalue.test cases 12 and 14 (after 29c2, 5acbade): deep-interior ΔA walled-town s1 0.006, port-town s1 0.013 (passed at 30c1). Deep interior means ≥ 165 m inside both outlines, where only non-periphery terms act, so any ΔA there is a source mismatch, not the outline.
- civic: job timeout 2 700 s at 20 seeds (was green at 20 seeds before 30b2's city cases): measure per-case time and report; reduce the test's city cases only if the per-case time is unchanged.
Do:
- Reproduce on HEAD (one case per call, `timeout 115`; hand back runs that don't fit). Some may already be gone after 29b7, 30c1 and 29c2: report those as gone with the command that shows it.
- Fix each at its cause; the 1e-9 C equality is a contract (§13), the A tolerance is not (Alexey).
Done-check: typecheck rc 0; detlint rc 0; each red's case reproduces green (commands listed); landvalue.test passes; town s1, port-town s1 validate clean; culture re-pin and list.
Out of scope: parked reds (gates, port-town s9 dead end, city s19 degree-5, M3a sweeps, streetnet city); wealth and courtyard (29c2).

**Step 29d — Household buildings in core derive.**  model: sonnet · parallel-ok: no · depends: Step 29c2 · Amendment 23 (C4, C5)
Goal: household-tagged lots derive §6.6 household buildings; untagged lots are byte-identical to before.
Read: §6.6 (Households, Built cover, Shape, Properties, Unbuildable lots), FR-40, §8.1
Files: packages/core/src/derive/{buildings,rules}.ts (new households.ts allowed), packages/core/test/derive.test.ts, packages/layers/test/built-cover.test.ts, packages/layers/test/unbuildable.test.ts, test/culture.test.ts (pins only), PROVENANCE.md
Do:
- Plot frame from the lot and its frontage edge; street range across the frontage (rect, or ≤ 10° taper on curved frontage); pend/gap passages; wing (both sides tried); outbuildings abutting; tail open; L corner house with return range and side-street house; shallow retyping; inn and merchant/courtyard; Building `use` values and `pend=1`.
- canHostBuilding understands household lots (a cottage of ≥ 4 m depth fits).
- derive.test: property test over strip, corner and curved lots asserting rect/L/T or ≤ 10° taper, short side ≥ 3 m (sheds < 20 m² excepted), aspect ≤ 5 (named types excepted), inside lot, no overlaps; untagged-lot hash unchanged (derive-planned.test passes untouched).
- built-cover.test: band core 35–50%, suburb 20–35%; report medians before/after.
Done-check: typecheck rc 0; detlint rc 0; derive.test, derive-planned.test, built-cover.test (5 seeds), unbuildable.test pass; town s1, city s0 validate clean; wing share and built frontage on rank 1–3 for town s1 and city s0 in the progress entry; one rendered zoom of town s1 core; culture re-pin and list.
Out of scope: plot geometry; warehouses on through plots (29e); renderer (29h); M3a cases.

**Step 29e — Waterfront: wharf and through plots.**  model: sonnet · parallel-ok: no · depends: Step 29d · Amendment 23 (C7), Amendment 24 (C1, C3)
Goal: port quays are lined with merchant houses and warehouses; blocks between a street and a quay are through plots with warehouses at the quay end.
Read: FR-36, §6.5.1 step 8 (Waterfront, Street rank), §6.5.1 step 5b (Quay head, Civic sites), §6.5.5 (Households), §6.5.6 (`quay` site), §6.6 (Households: Waterfront, Types), §13 (Households)
Files: packages/layers/src/shared/landfirst/plots.ts, src/shared/{quays,civic}.ts, packages/core/src/derive/ (warehouse part only), src/tuning.ts, test/town.test.ts (port checks), test/civic.test.ts, test/culture.test.ts (pins only)
Do:
- Quay rank from the field (29c1's rule; check quay plots are rank 1–2 near the quay head); wharf mix; through-plot series with `back=` tag; warehouse range at the quay end; the customhouse claims 1–3 wharf plots at its reserved quay point.
- town.test port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house over 3 seeds; quay edges still fronted.
Done-check: typecheck rc 0; detlint rc 0; town.test (port parts) and civic.test at 3 seeds pass; port-town s0, s15 and city s0 validate clean; culture re-pin and list.
Out of scope: harbour basin geometry; quay siting.

**Step 30e — City s11 non-simple lot (CI 48218780215).**  model: sonnet · parallel-ok: no · depends: Step 29e · Amendments 23, 24
Goal: no lot polygon is non-simple; city s11 validates clean.
Read: §6.5.1 step 8 (Plot widths, Strips, Remainders), §6.5.5 (Planned wide plots), §7.4 (M1 INV-03 via Consumed contracts)
Files: packages/layers/src/shared/landfirst/{plots,calibrate}.ts, src/shared/assemble.ts (only if the cause is there), test/culture.test.ts (pins only)
Evidence (CI 48218780215 at f6d6cf4): city s11 "INV-03 lots town.0.l20d: polygon is not simple" (fails city, markets, civic, spines and the wealth noxious case on that seed). Other new reds: none. Candidates: the 29c2 planned wide plot narrowing on a bend, the 29b6 pre-quantize sliver union (`joinUnion`), or the 29b7 gardens-only keep.
Do:
- Reproduce city s11 alone (generation ~80–110 s: one call under `timeout 115`; if it doesn't fit, hand back a probe command that dumps l20d's provenance (which function created or last changed its polygon) and its vertices, and the orchestrator runs it).
- Fix at the cause; add a guard that a merged or planned plot is simple, falling back to the unmerged plots when not (log the count).
Done-check: typecheck rc 0; detlint rc 0; city s11 validates clean (or the orchestrator's run of the handed-back command); town s1, port-town s1 validate clean; landfirst-plots.test town passes; culture re-pin and list (city command handed back).
Out of scope: wealth calibration (merchant share city s10 2.21%: Alexey's question); parked reds.

**Step 30f — Waterfront leftovers: warehouses on every through plot, customhouse on the quay.**  model: sonnet · parallel-ok: no · depends: Step 30e · Amendment 23 (C7), Amendment 24 (C1)
Goal: every through plot carries a warehouse at its quay end, and the customhouse claims quay-fronted plots.
Read: §6.5.1 step 8 (Waterfront), §6.5.1 step 10 (claims), §6.5.6 (`quay` site), §6.6 (Households: Waterfront)
Files: packages/core/src/derive/{households,buildings,rules}.ts (warehouse part), packages/layers/src/shared/{civic,town}.ts, src/shared/landfirst/{plots,sites}.ts (quay-end shape, customhouse point), test/town.test.ts (port checks), test/civic.test.ts, test/culture.test.ts (pins only)
Evidence (29e, 4a2bd09): through plots with a warehouse s0 3/5, s15 8/19. The quay ends are ragged, and inn and row-house through plots fall back to the legacy derive rules. Customhouse s0 and s15 on street-fronted lots (lwy, lxx) despite the quay-first preference. `THROUGH_DEPTH_FACTOR` is 1, not 2 (29e deviation, pending Alexey; keep 1).
Do:
- Warehouse range on every `back=` plot whatever its household (fit to the quay end: square the range to the quay edge, shorten to fit, ≥ 4 m deep); report the residual failures by cause.
- The customhouse site point (5b) lies on quay frontage, and its claim takes quay-fronted plots; find why it lands on a street lot.
- town.test: every through plot has a warehouse (≥ 95% over 3 seeds); civic.test: customhouse lot fronts or backs onto a quay.
Done-check: typecheck rc 0; detlint rc 0; town.test (port parts) and civic.test (port-town) at 3 seeds pass; port-town s0, s15 validate clean; culture re-pin and list.
Out of scope: through-depth factor (Alexey); harbour basins.

**Step 29e2 — Performance review (measure only).**  model: sonnet · parallel-ok: no · depends: Step 29e · Alexey 2026-12-10, Amendment 24 (C2)
Goal: a measured runtime picture after the plot, field and household rework, for Alexey to decide on a perf card. City s0 was 32.1 s before 29b and 37.2 s after it (§13 target 25 s); landFirst dominates with 3–4 calibration passes.
Read: §13 (Performance, Land value: field cost); the 29b2 progress entry
Files: none in src; probe under packages/layers/scripts/_29e2*.ts (untracked); `docs/design/M2-progress.md`
Do:
- Full generate, median of 3, run alone (report `uptime`): city s0, s1; town s0; port-town s0; walled-town s0 (`scripts/timings.ts` where it fits).
- Phase split for city s0: landFirst per calibration pass and its sub-phases (sites 5b, split, field 7b and per-slot evaluation, partition, served pass), claims, buildings, the rest; share of total each.
- Name the top three costs with a concrete, behaviour-preserving way to cut each, and the expected saving. Change no code.
Done-check: a table in the progress entry (case × seconds, phase × seconds/share) and the three proposals; field share on town s0 vs the 5% bound; one run per call under `timeout 115` (hand back any that can't fit).
Out of scope: any code change; tuning.

**Step 29f — Infill, ribbons and shanty paths.**  model: sonnet · parallel-ok: no · depends: Step 29c2 · Amendment 23 (C1 infill, C8)
Goal: infill and suburb ribbons are series plots with households; every informal plot fronts a street or a path.
Read: §6.5.1 step 9 (Suburb ribbons, Served pass incl. Infill), FR-37, §6.5.1 step 8 (Series, Strips), §6.5.5 (Households)
Files: packages/layers/src/shared/{infill,town}.ts, src/shared/landfirst/{plots,calibrate}.ts, src/tuning.ts, test/landfirst.test.ts, test/city.test.ts (shanty checks), test/culture.test.ts (pins only)
Do:
- Infill cuts series strips of the edge's rank; ribbons are rank 4 series.
- Shanty: lay `path` edges (≥ 1.5 m) through informal land so each informal plot (4–6 m, `cottage`) touches a street or path; paths end at plots (tracks rule holds).
- Test: no informal plot without a street/path; asserts it exercised a shanty path on city seeds.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test and city.test at 3 seeds; city s0 and town s0 validate clean; FR-21 within band; culture re-pin and list.
Out of scope: core plots; buildings.

**Step 29f2 — Infill and ribbons as series plots.**  model: sonnet · parallel-ok: no · depends: Steps 29f, 29g · Amendment 23 (C1 infill), Amendment 24 (C4)
Goal: infill lots and suburb ribbons are cut as §6.5.1 step 8 series strips with per-slot wealth, rank and household (the 29f remainder).
Read: §6.5.1 step 9 (Suburb ribbons, Served pass incl. Infill), §6.5.1 step 8 (Series, Plot widths, Strips), §6.5.5 (Households, Planned wide plots)
Files: packages/layers/src/shared/{infill,town,assemble}.ts, src/shared/landfirst/{plots,calibrate}.ts, test/landfirst.test.ts, test/culture.test.ts (pins only)
Evidence (29f, 79066f8): shanty paths done. Infill isn't re-cut as series strips, ribbons are unchanged (rank 4), and infill/ribbon households are still drawn in assemble.ts via `drawHousehold` with the edge's rank.
Do:
- Infill: cut both sides of an unserved edge as one series per side using `walkSeries` (module, fractions, per-slot field values), skipping strips per §6.5.1 step 9.
- Ribbons: rank-4 series via `walkSeries`; households from the slot walk, not assemble.
- Test: infill and ribbon plots satisfy the 6–10 m width rule (≥ 99%, informal and wide plots excepted), asserting it exercised infill and ribbons.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test town (3 seeds) passes; town s0, s1 validate clean; FR-21 within band; culture re-pin and list (city command handed back).
Out of scope: shanty paths; core plots.

**Step 29g — Walled towns keep ≥ 2 gates.**  model: sonnet · parallel-ok: yes · depends: Step 29a · Amendment 23 (C9)
Goal: every walled town has ≥ 2 gates; each field main reaches the wall at a gate even when its track is cut back.
Read: FR-33 (incl. Amendment 23), §6.5.1 step 4 (Field mains, Tracks), INV-C1
Files: packages/layers/src/shared/{walls,town}.ts, src/shared/landfirst/mains.ts, test/town.test.ts, test/city.test.ts, test/culture.test.ts (pins only)
Do:
- Extend a cut-back field main from the outline to the wall and put a gate there; the track rule still cuts what lies outside.
- Crossings at gate cuts (from 30d, HEAD d571525): walled-town s3 `se5 × se2j at -4.8,319.2` and s5 `se4 × se2h at 172.2,-430.7`. A street starting at the wall overlaps a highway piece, probably two overlapping approach pieces left by `gatesAndCuts` (walls.ts). Fix at the cause; probe `packages/layers/scripts/_30d5.ts <preset> a b` (untracked).
- town.test/city.test "gates ≥ 2" stay; add a check that every field main of a walled town ends at a gate, asserting it exercised a cut-back main (walled-town s16).
Done-check: typecheck rc 0; detlint rc 0; walled-town s16 and s0, city s0 validate clean and pass the gate checks; town.test at 3 seeds; culture re-pin and list.
Out of scope: wall line; plots.

**Step 29h — Gallery legend by household; zooms; land-value pane.**  model: sonnet · parallel-ok: yes · depends: Step 29d · Amendment 23 (C10), Amendment 24 (C2, C5)
Goal: gallery images show building types by household with wings in a darker shade, a legend, core/water/port zooms, and one land-value pane per city/town image for the cp6 review.
Read: FR-82 (incl. Amendments 22, 23), §6.6 (Building `use`), §8.1 (lot tags, `attractor`, `trade`), §6.5.8 (Interface)
Files: packages/layers/scripts/{debug-svg,gallery}.ts, .github/workflows/gallery.yml (only if zoom args are needed)
Do:
- Household hues (pairwise ΔE ≥ 15, also vs lot fills and block background, asserted at start as in 28s); wing/outbuilding/warehouse = the same hue darker; legend entries per household present in the image; noxious-trade landmarks marked.
- Zooms ~150 m: town core, city core, city waterfront, port-town quay; same scale in each pane.
- Land-value pane: lots filled by `wealth` (sequential ramp, legend), attractor sources marked by type (via `landValueFromModel`).
Done-check: typecheck rc 0; detlint rc 0; render town s1 and port-town s0 with zooms and the land-value pane once each and check visually (one PNG each).
Out of scope: generator code; M4 renderer.

**Step 30g — New reds from CI 48230654539 (at f210e17).**  model: sonnet · parallel-ok: no · depends: Step 29f2 · Amendments 22, 23, 24
Goal: the new reds are fixed at the cause, or named with a cause and handed back.
Read: §6.5.1 step 8 (Strips, Plot widths, Waterfront), §6.5.5 (Planned wide plots), §6.5.1 step 9 (Block conservation), FR-36, §13 (Households)
Files: packages/layers/src/shared/landfirst/{plots,calibrate}.ts, src/shared/{town,quays,assemble}.ts (only where the cause is), failing tests only if a test is wrong (report it), test/culture.test.ts (pins only)
Evidence (CI 48230654539 at f210e17; parked reds and Alexey's questions excluded):
- cityparams fx17: "INV-03 lots town.0.lcc: polygon is not simple". 30e's quantize guard did not cover this path; find the producer.
- landfirst "reserves, plots and calibration on city s0–s2": "city s0: fan 43.5 deg" (limit 15°). Likely a planned wide plot on a bend (29c2 narrowed some, not all).
- landfirst "exercised market rows, back lanes, garden belts, parks, both churchyard forms, merges, ribbons": a kind is no longer exercised; name it.
- town "port-town × s0…s19": "lots fronting a quay" fails on some seed (find it). Likely 29e/30f's through plots taking the quay frontage (their `frontage` is the street). Decide with FR-36 whether a through plot's `back` counts as fronting.
- landfirst-plots town (after 29f2, 850610a): town s2 rank-4 share 25.0% vs the 10–25% band. §6.5.1 step 8 measures rank 4 over plots inside the outline; suburb ribbons are outside it. Make the test follow the doc (exclude plots outside the outline), and report the shares again. 29f2 also notes infill is almost never hit in generation (0 in ~20 runs): report whether that is expected (served pass finds nothing) or a bug.
- civic and landfirst-repair hit the 2 700 s job deadline (city ~78 s per generate; perf is Alexey's decision). Report per-case times only.
Do:
- Reproduce on HEAD (one case per call, `timeout 115`; hand back what doesn't fit, with a probe command).
- Fix each at its cause.
Done-check: typecheck rc 0; detlint rc 0; each red's case green (commands listed, orchestrator runs the long ones); town s1, port-town s1 validate clean; culture re-pin and list.
Out of scope: perf; wealth calibration; parked reds (gates on city, confluence ≥ 2 crossings, port-town dead ends, city degree-5, streetnet city, M3a).

**Step 29i — Households, land value and cover tests; culture pins.**  model: sonnet · parallel-ok: no · depends: Steps 29e, 29f, 29g, 29h · Amendment 23 (§13), Amendment 24 (C7)
Goal: the §13 Households, Land value and cover criteria are tested on every town preset, and the sweep is green at 3 seeds.
Read: §13 (Built cover, Households, Wealth, Land value), §6.6 (Households), §6.5.1 step 8, §6.5.8 (Rebuild from the model)
Files: packages/layers/test/households.test.ts (new), test/landvalue-town.test.ts (new), test/sweep.ts (wire the new kind checks), test/built-cover.test.ts, test/culture.test.ts (pins only)
Do:
- households.test per §13 (town, walled-town, port-town, city; 5 seeds), each number reported per seed, asserting exercised corner, amalgamated, through and shallow-retyped plots.
- landvalue-town.test per §13 Land value (fromModel equality, rank bands, exercised attractor types, field-cost share).
- Run every town/city sweep at 3 seeds (BURGWRIGHT_SWEEP_SEEDS=3) and the M3a 3-seed sweeps (shared code changed); fix only test wiring here, and report real regressions with seeds.
Done-check: typecheck rc 0; detlint rc 0; households.test, landvalue-town.test, built-cover.test pass; 3-seed sweeps listed with results; culture pins current.
Out of scope: generator changes (report them).

**Step 30h — Town s0 field C differs from the model (29i).**  model: sonnet · parallel-ok: no · depends: Step 29i · Amendment 24 (C2)
Goal: `landValueFromModel` equals the final generation field in C (≤ 1e-9) on town s0, as on every other case.
Read: §6.5.8 (Rebuild from the model, Interface), §6.5.1 steps 5b, 7b, §13 (Land value)
Files: packages/layers/src/shared/{town,civic}.ts, src/shared/landfirst/{sites,calibrate}.ts, src/shared/landvalue/model.ts (whichever holds the cause), test/culture.test.ts (pins only)
Evidence (29i, 8c1ce7f): landvalue-town.test "C equality" fails on town s0 only, max |dC| 3.3e-4. Town s1–s2, river-town and port-town s0–s2 are 0. Earlier mismatches came from park sources, wall outlines and pre-quantisation sites (30b3, 30d).
Do:
- Find the source(s) whose C term differs on town s0: per-source diff of the two contexts (type, id, position, weight). Fix where the generation context and the emitted entity disagree.
Done-check: typecheck rc 0; detlint rc 0; `node --experimental-strip-types --test --test-name-pattern="town" packages/layers/test/landvalue-town.test.ts` passes (C asserted on s0–s2); town s0, s1 validate clean; culture re-pin if hashes move (city command handed back).
Out of scope: the A tolerance (Alexey).

**Step 30i — New reds from CI 48249418697 (at adf89e2).**  model: sonnet · parallel-ok: no · depends: Step 30h · Amendments 22, 23, 24
Goal: the new reds are fixed at the cause, or named with a cause and handed back.
Read: §6.5.1 steps 5b, 8 (Strips, Waterfront), 9 (Block conservation), 10; §6.5.5 (corner plots); §7.4 (INV-05, INV-T1, INV-T3); FR-36; §13 (Households)
Files: whatever the cause needs among packages/layers/src/shared/{town,assemble,quays,civic,gates}.ts, src/shared/landfirst/{plots,calibrate,sites}.ts, src/shared/derive/households.ts; failing tests only if a test is wrong (report it); test/culture.test.ts (pins only)
Evidence (CI 48249418697 at adf89e2; parked reds and Alexey's questions excluded):
- city s16 (city, markets, spines, streetnet sweeps): INV-05 "street edge town.0.sed1 enters water base.0.wa2 without a crossing". New since CI 48230654539; the city-gates red is gone, so suspect 29g's gate-cut crossings (or 30h).
- cityparams fx6: INV-T1 "empty disk of radius 33.9 m at (45, -133) in layer town" (fx17's not-simple polygon is gone).
- landfirst "block conservation (INV-T3)": "city s0: block town.0.b3o is only unbuildable gardens".
- households.test.ts:128 "city: corner plots exercised" fails over 5 city seeds (29i's test; first CI run). Find why city has no corner plots (§6.5.5) when town has them.
- town "port-town waterfront": "through plots with a warehouse (>= 95%): 32/37" (town.test.ts:159).
Do:
- Reproduce on HEAD (one case per call, `timeout 115`; hand back what doesn't fit, with a probe command).
- Fix each at its cause.
Done-check: typecheck rc 0; detlint rc 0; each red's case green (commands listed; orchestrator runs the long ones); town s1, port-town s1, city s16 validate clean; culture re-pin and list (city command handed back).
Out of scope: perf (civic job deadline); wealth calibration (deciles, merchant share); §13 household numbers; A tolerance and rank bands; parked reds (confluence ≥ 2 crossings, port-town dead ends, city degree-5, M3a).

**Step 30i1 — Finish 30i: verify, corner tags, city s16.**  model: sonnet · parallel-ok: no · depends: Step 30i · Amendments 22, 23, 24
Goal: 30i's three uncommitted fixes are verified and committed; city corner plots reach the model; city s16 INV-05 is fixed or named with a cause.
Read: §6.5.1 steps 8 (Strips, Waterfront), 9 (Block conservation); §6.5.5 (corner plots); §7.4 (INV-05, INV-T1, INV-T3); §13 (Households)
Files: packages/layers/src/shared/{wire,town,assemble,gates}.ts, src/shared/landfirst/{footprint,plots}.ts, packages/core/src/derive/buildings.ts, packages/layers/test/households.test.ts (measure only), test/culture.test.ts (pins only)
State (30i hit its turn limit; uncommitted tree at f89f03b, backup spikes/M2/step30i-wip1.patch; typecheck and detlint rc 0):
- footprint.ts: build() re-closes the final mask by FOOTPRINT_CLOSE_M + 20 (2 iterations), adding non-steep, non-wet, non-banned cells. Fixes cityparams fx6 INV-T1 (a notch between lobes). It moves every land-first footprint and is not swept.
- plots.ts: backAt only when area ≥ 120 m² and area / longest bbox extent ≥ 5.5 (THROUGH_MIN_AREA_M2, THROUGH_MIN_SPAN_M). Fixes port-town through-plot warehouses (s0–s2 all with a warehouse).
- assemble.ts: a block whose lots are all unbuildable and total < 200 m² (TINY_BLOCK_M2) loses the unbuildable tag. Aimed at the city s0 b3o conservation red; not verified on a case that still shows it. Keep it only if a case needs it, else drop it.
- Corner plots: landfirst makes 422 on city s0, but the model has 0. wire.ts never passes corner/cornerAt into LotOut. buildings.ts sideStreet and deriveHousehold measure to the centreline with 0.5 m tolerance, missing the half width. 30i's proposal: emit a `corner` edge id wire → town → assemble, following `back`. Use it in buildings.ts, add the half width in deriveHousehold, and count the tag in households.test. Leave sideStreet alone (core/test/side-street.test.ts pins it).
- city s16 INV-05 "street edge town.0.sed1 enters water base.0.wa2 without a crossing" (CI 48249418697): not reproduced yet; suspects 29g gate-cut crossings, then 30h.
Do:
- Reproduce and fix city s16 (one case per call, `timeout 115`; hand back runs that don't fit, with the command).
- Implement the corner tag path.
- Run town, walled-town, river-town, confluence-town, port-town at BURGWRIGHT_SWEEP_SEEDS=3; landfirst-plots, households (town), landvalue-town (C equality), built-cover, cityparams. Hand back the city runs and the 20-seed sweeps as commands.
- Commit in two commits: 30i's three fixes, then corner + s16.
Done-check: typecheck rc 0; detlint rc 0; the runs above green or each red named; town s1, port-town s1, city s16 validate clean; culture re-pin (city command handed back).
Out of scope: perf; wealth calibration; §13 household numbers; A tolerance and rank bands; parked reds.

**Step 30i2 — Reds from CI 48268435851 (at b3818d1, after 30i1's footprint re-close).**  model: sonnet · parallel-ok: no · depends: Step 30i1 · Amendments 22, 23, 24
Goal: the new reds are fixed at the cause, or named with a cause and handed back.
Read: §6.5.1 steps 8 (Strips, Waterfront), 9; §6.5.5 (through plots); §6.6 (built cover); §7.4 (INV-05); FR-36; §13 (Households)
Files: whatever the cause needs among packages/layers/src/shared/{town,assemble,gates}.ts, src/shared/landfirst/{footprint,plots,calibrate}.ts; failing tests only if a test is wrong (report it); test/culture.test.ts (pins only)
Evidence (CI 48268435851; parked reds and Alexey's questions excluded):
- landfirst-repair "ribbons at the corners of the width × depth range": narrow-shallow city s0 "street edge town.0.sedb enters water base.0.wa2 without a crossing" (INV-05). City s16 had the same message (sed1, wa2) at CI 48249418697 and now passes; find the producer of street edges entering water without a crossing.
- households.test "city: through plots exercised" fails over 5 city seeds. Suspect 30i1's through-plot filter (area ≥ 120 m², area / longest bbox extent ≥ 5.5): check that it fits city plot shapes, and the city corner test passes alongside it.
- landfirst-plots "exercised market rows, back lanes, …": 9 kinds vs 12. Name the missing kinds and why (the town s0 rank-1 failure in the same file may stop its counts; rank bands are Alexey's decision).
- built-cover: walled-town core built cover median 0.348, outside [0.35, 0.5] (0.344, 0.341, 0.368, 0.36, 0.348). Moved by the footprint re-close; find the cause.
Do:
- Reproduce on HEAD (one case per call, `timeout 115`; hand back what doesn't fit, with a probe command).
- Fix each at its cause.
Done-check: typecheck rc 0; detlint rc 0; each red's case green (commands listed; orchestrator runs the long ones); town s1, port-town s1 validate clean; culture re-pin (commands handed back).
Out of scope: perf; wealth calibration; §13 household numbers; A tolerance and rank bands (town s0 rank 1 20.0%, city rank 1 7.7%); parked reds (port-town s8 dead end, city s17 degree-5, M3a).

**Step 30j — Gallery cp6 lot and building defects (town s0).**  model: sonnet · parallel-ok: no · depends: Step 30i2 · Amendments 22, 23, 24
Goal: each defect Alexey found in town s0 is fixed at its cause, or named with a cause and handed back.
Read: §6.5.1 steps 8 (Strips, Plot widths), 9 (Served pass, Block conservation), 10; §6.5.5 (corner plots, Planned wide plots); §6.6 (building placement); §7.4 (INV-L1/L3); §13 (Households)
Files: whatever the cause needs among packages/layers/src/shared/{town,assemble}.ts, src/shared/landfirst/{plots,calibrate,sites,wire}.ts, packages/core/src/derive/{buildings,households}.ts; test/culture.test.ts (pins only)
Evidence (Alexey's review of gallery cp6, rendered at adf89e2; spikes/M2/gallery-cp6/town-s0.svg; HEAD has since changed the footprint, through plots and corner tags, so reproduce on HEAD first with scripts/inspect.ts crops):
- A stray lot about 100 m east of the church is served by no street, path or lane, and holds a building.
- In the north, one lot takes both a small corner at an intersection and a large chunk to the north; its building sits illogically in that chunk.
- About 50 m west of the tannery, a workshop building is cut up by lot borders so it reads as 1 × 10 m.
- Some buildings run their walls along their lot borders whatever the lot's shape, so they come out absurd (slivers, odd outlines).
- Empty block corners remain here and there (a known, still open defect).
Do:
- Reproduce each on HEAD (crop render + diagnostics, at most one small image per defect per iteration; `timeout 115`).
- Fix each at its cause. Add an assertion that would have caught each (unserved built lot, lot made of disjoint or near-disjoint parts, building narrower than the §6.6 minimum) to the relevant test, swept over town presets at 3 seeds.
Done-check: typecheck rc 0; detlint rc 0; one crop per defect after the fix; the new assertions pass on town, walled-town, river-town, confluence-town, port-town at 3 seeds; town s1, port-town s1 validate clean; culture re-pin (city command handed back).
Out of scope: the port-town quay (Step 30k); perf; wealth and rank calibration (Alexey).

**Step 30k — Port-town s0 quay inside the town (gallery cp6).**  model: sonnet · parallel-ok: no · depends: Step 30j1 · Amendments 22, 23, 24
Goal: no quay sits away from the bay or a navigable bank; the cause is fixed.
Read: §6.5.1 step 8 (Waterfront); §6.8 (quays, customhouse); FR-36; §7.4
Files: packages/layers/src/shared/{quays,town}.ts, src/shared/landfirst/{sites,plots}.ts (only where the cause is); test/town.test.ts (a new assertion); test/culture.test.ts (pins only)
Evidence (Alexey, gallery cp6 at adf89e2, spikes/M2/gallery-cp6/port-town-s0.svg): a quay inside port-town s0, nowhere near the bay. Also from 29j: the port s2 customhouse is 28 m off the quay.
Do:
- Reproduce on HEAD (crop render); find what produced the inland quay (a stale water reference, a filled or reclaimed shore, a quay line on a removed water body).
- Fix at the cause; add an assertion that every quay edge lies within a few metres of navigable water (port-town × 20 seeds in the sweep, 3 seeds locally); check the customhouse distance.
Done-check: typecheck rc 0; detlint rc 0; port-town s0–s2 crops; the assertion passes at 3 seeds; port-town s1 validates clean; culture re-pin.
Out of scope: perf; calibration (Alexey).

**Step 29j — 20-seed sweeps and gallery cp6.**  orchestrator (no agent): push, CI 20-seed sweep (`sweep.yml`, seeds 20), compare red lists with CI 48177208972 (expected to clear: wealth deciles/courtyard, markets city s17 spacing; parked: gates, confluence ≥ 2 crossings, port-town s19 dead end and quay-fronting lots, city s19 degree-5 junction, M3a sweeps); gallery (`gallery.yml`, set m2, seeds s0,s1,s2) with land-value panes for Alexey's review (checkpoint cp6).

**Amendment 25 cards** (2026-12-09). Common to every 31x card: Node 22 PATH per CONTRIBUTING; `timeout 115` per command; long runs
handed back as exact commands; typecheck + detlint before commit; culture pins re-pinned for the
presets the card moves (city pin command handed back).

**Step 30j1 — Finish 30j: verify and commit the lot/building WIP.**  model: sonnet · parallel-ok: no · depends: Step 30j · Amendments 22, 23, 24
Goal: Step 30j's uncommitted fixes are verified on all town presets and committed, with the
remaining cp6 defects fixed or named.
Read: §6.5.1 step 8 (Remainders, Corners, No parcels without a street); §6.6 (Shapes, Shape rule, Unbuildable lots); §13 (Households); tail of M2-progress.md (30j entry if any)
Files: packages/layers/src/shared/landfirst/plots.ts, packages/core/src/derive/{households,buildings,rules}.ts, packages/layers/test/lots-sound.test.ts (in the tree, untracked), test/culture.test.ts (pins only)
State: the tree holds 30j's WIP (croft/remainder compactLot guards in plots.ts, narrower band
fallback in households.ts, `fitRectangle`/`rectLike` in rules.ts, fallback footprint rectangle in
buildings.ts, new lots-sound.test.ts). Backup: spikes/M2/step30j-wip1.patch, spikes/M2/step30j-lots-sound.test.ts.
Known open: confluence-town s2 has a household 47 m from its street; port-town not verified;
ordinary plots with hair-thin tails (5/9/8 per preset); empty block corners.
Do:
- Run lots-sound.test on town, walled-town, river-town, confluence-town, port-town at 3 seeds (one preset per call).
- Fix the confluence s2 household at its cause (a remainder or croft lot reaching far from its street); fix hair tails (remainder pieces thinner than 2 m attached to a plot go to the neighbour sharing the longest boundary, or to the plot behind).
- Empty corners: name the cause with one crop; fix if local to plots.ts/buildings.ts, else hand back.
- Commit (named paths, include lots-sound.test.ts).
Done-check: typecheck rc 0; detlint rc 0; lots-sound.test green on the five presets at 3 seeds; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: Amendment 25 widths/depths/cover (31b–31d); the port-town quay (30k); rank calibration.


**Step 31a — Relative ranks, relative merchant gate, hump 0.6, A tolerance.**  model: sonnet · parallel-ok: no · depends: Step 30k · Amendment 25
Goal: ranks are length quantiles of V per town; merchants and inns are gated by the town's W
percentile with the spec weights; `LV_RING_V` 0.6; A equality asserted at 0.015.
Read: §6.5.1 step 8 (Street rank), step 9 (Calibration); §6.5.5 (Households, Planned wide plots); §6.5.8 (Wealth base, Rebuild); §8.2 (`WEALTH_MERCHANT`); §13 (Wealth, Land value)
Files: packages/layers/src/tuning.ts, src/shared/landvalue/{constants,field}.ts, src/shared/landfirst/{plots,calibrate,infill}.ts (where rank and household draws happen), test/{landvalue-town,landfirst-plots,households,wealth}.test.ts (assertions per §13), test/culture.test.ts (pins)
Do:
- Frontage samples (1 m, both sides, inside the outline) after step 7b each pass; compute `V1`, `V4` (plaza first, deterministic tie order); `W_merchant` = P90 and `W_courtyard` = P98 of W over the same samples. Remove `RANK1_V`, `RANK4_V`, `WEALTH_COURTYARD`.
- Rank, merchant/inn gate and courtyard aim use them. Restore HOUSEHOLD_WEIGHTS to the §6.5.5 table. `LV_RING_V` 0.6. Log in DECISIONS (weights restored; LV_W0/LV_WC ratified).
- Tests: rank shares 14 ± 3 / 17 ± 3 and location checks (hard, all four presets); A equality hard at 0.015; merchant/inn shares and courtyard per §13 Wealth.
- If merchants miss 3–8%: tune the percentile within 0.85–0.95; report.
Done-check: typecheck rc 0; detlint rc 0; landvalue-town town, river-town, port-town s0–s2 green (city: command handed back); landfirst-plots town s0–s2 green; wealth town s0–s2 with numbers (gap, deciles, merchant %, inn %) reported; culture re-pin.
Out of scope: plot widths, depths (31b); buildings (31c); perf.

**Step 30j2 — Regressions from CI 48304027839 (at 044c874, after 30j1).**  model: sonnet · parallel-ok: no · depends: Step 31a · Amendments 19, 22, 23
Goal: the new reds are fixed at the cause (most trace to 30j1's plots.ts changes), or named with a cause and handed back.
Read: §6.5.1 steps 8 (Remainders, No parcels without a street), 9 (Block conservation, Served pass); §6.6 (Unbuildable lots); §7.4 (INV-03, INV-05, INV-L1, INV-T1); §13 (Holes, Households yard)
Files: packages/layers/src/shared/landfirst/{plots,split}.ts, src/shared/{town,assemble}.ts (only where the cause is); test/streetnet.test.ts (only the TypeError if the test is wrong); test/culture.test.ts (pins)
Evidence (CI 48304027839 at 044c874; HEAD also has 30k and 31a, so reproduce on HEAD):
- landfirst-plots: city s0 "unbuildable gardens 21037 m2 over core blocks" (30j1 turns plot backs beyond the depth cap into garden yards; §6.5.1 step 8 says they are remainder or croft, never yards).
- INV-03 non-simple lots: walled-town s6 `lbb` (castle job); also in M3a sweeps on the town layer.
- INV-L1: town s12 `l8f` overlaps `l8h` (markets, spines, landfirst-repair).
- INV-T1: cityparams fx19 empty disk 33.0 m at (-233, 48).
- unbuildable: town s1 `la5` residential lot without a building.
- INV-05: city s16 "street edge secr does not cross its crossing.over wa2" (city, civic, streetnet).
- town.test: port-town s1 dead-end chain into empty land (after 30k's sea quay removal?).
- streetnet "tracks and dead-end rules were exercised": TypeError reading toFixed of undefined.
Do:
- Reproduce each on HEAD (one case per call, `timeout 115`; hand back what doesn't fit, with a probe command).
- Fix at the cause. The depth-cap back goes to the remainder rule (shared among neighbours by nearest back line), not to a yard; keep the confluence s2 fix (no household 47 m from its street) by a different route if needed.
Done-check: typecheck rc 0; detlint rc 0; each red's case green (commands listed; orchestrator runs the long ones); lots-sound.test green on the five town presets (3 seeds); town s1, port-town s1 validate clean; culture re-pin.
Out of scope: Amendment 25 calibration (merchant shares, A residual: 31a2), rank bands, built cover, M3a orientation peaks (parked).

**Step 30j3 — Remaining reds of CI 48304027839 (30j2 leftovers).**  model: sonnet · parallel-ok: no · depends: Step 30j2 · Amendments 19, 22, 23
Goal: each red below is fixed at its cause, or named with a cause and a probe command and handed back.
Read: §6.5.1 steps 8 (Remainders, No parcels without a street), 9 (Served pass); §6.6 (Unbuildable lots); §7.4 (INV-03, INV-05, INV-L1, INV-T1); §13 (Holes)
Files: packages/layers/src/shared/landfirst/{plots,split}.ts, src/shared/{town,assemble,served}.ts (only where the cause is); test/streetnet.test.ts (only if the test is wrong); test/culture.test.ts (pins)
State: 30j2 (61b91f9) moved 30j1's garden yards back into neighbouring plots (`capBacks` in plots.ts; union depth bound cap + 12 m). Its variant is unchecked on landfirst-plots town and lots-sound town s0.
Evidence (CI 48304027839; reproduce on HEAD, one case per call, `timeout 115`):
- INV-03 non-simple lot: walled-town s6 `lbb`.
- INV-L1: town s12 `l8f` overlaps `l8h`.
- INV-T1: cityparams fx19 empty disk 33.0 m at (-233, 48).
- unbuildable: town s1 `la5` residential lot without a building.
- INV-05: city s16 "street edge secr does not cross its crossing.over wa2".
- town.test: port-town s1 dead-end chain into empty land.
- streetnet "tracks and dead-end rules were exercised": TypeError reading toFixed of undefined.
Do:
- First run 30j2's unchecked cases: landfirst-plots "on town" s0, s1, s2 (one seed per call, BURGWRIGHT_PLOT_SEEDS) and lots-sound town s0; report.
- Then each red above, in the order listed; fix at the cause. Lot ids may differ on HEAD: find the same defect by position.
Done-check: typecheck rc 0; detlint rc 0; each red's case green (long ones handed back as commands); lots-sound.test green on town, walled-town, river-town, confluence-town, port-town (3 seeds, one preset per call); town s1, port-town s1 validate clean; culture re-pin of the five town presets.
Out of scope: residual unbuildable gardens on town s0/s2 (~100 m² over; Step 31b2 replaces the clipper unions with exact welds); Amendment 25 calibration.

**Step 31a2 — A residual above 0.015 on some seeds.**  model: sonnet · parallel-ok: no · depends: Step 30j3 · Amendment 25
Goal: `landValueFromModel`'s A matches the generation field within 0.015 on town, river-town, port-town, city s0–s2; the cause of each larger residual is fixed.
Read: §6.5.8 (terms, Rebuild from the model, Interface); §8.1 (outline, `attractor` tags); §13 (Land value)
Files: packages/layers/src/shared/landvalue/*.ts, src/shared/{town,outline}.ts (only where the cause is), test/landvalue-town.test.ts
Evidence (31a, 4a3bf0e): max |dA| town 0.012 / 0.057 / 0.012 (s0–s2), river-town 0.013 / 0.027 / 0.300; port-town s2 not finished; city s0 0.001. Earlier (30b3, 30d): residuals came from the periphery term (outline), park lots grown after the field, and the wall chain.
Do:
- Report max |dA| per term (periphery, floodplain, each attractor type) for each failing seed; fix the term whose source differs between generation and model (a source missing its tag, a lot grown after 7b, a different outline).
Done-check: typecheck rc 0; detlint rc 0; landvalue-town A equality green on town, river-town, port-town s0–s2 (city command handed back); culture re-pin if hashes move.
Out of scope: the tolerance (Alexey: 0.015); merchant shares; rank shares.

**Step 31a3 — Merchants and inns from the rich-slot mix.**  model: sonnet · parallel-ok: no · depends: Step 31a2 · Amendments 25, 26
Goal: rich rank 1–2 slots draw from the rich mix; merchants 3–8% and inns 1.5–5% of town households.
Read: §6.5.5 (Rich slots, rank table, Planned wide plots); §6.6 (Wharf mix); §13 (Wealth)
Files: packages/layers/src/tuning.ts, src/shared/landfirst/plots.ts (`frontageThresholds`), src/shared/households.ts, src/shared/town.ts (where 31a put the gate), test/wealth.test.ts, test/culture.test.ts (pins)
Do:
- `W_merchant` = quantile over rank 1–2 samples; rich mix draw; merchant/inn 0 in the table; wharf mix untouched.
- Tune `RICH_SLOT_PCT` (0.15–0.25) and the mix if shares miss; report the numbers.
- Make the merchant/inn/courtyard asserts in wealth.test hard (town, walled-town, port-town; city command handed back).
Done-check: typecheck rc 0; detlint rc 0; wealth town, walled-town s0–s2 green on merchant/inn shares with numbers (gap, deciles, merchant %, inn %) reported; culture re-pin.
Out of scope: gap and deciles (report only; 31b's widths may move them); A residual (31a2).

**Step 31b — Research plot depths and widths.**  model: sonnet · parallel-ok: no · depends: Step 31a3 · Amendment 25
Goal: median core depth 20–30 m with rank 1 deepest; widths per rank from the full Conzen table;
each household's width within its type's frontage range; through plots at factor 1.
Read: §6.5.1 step 6 (Density gradient, Thickness), step 8 (Series, Plot widths, Type fits frontage, Depth, Remainders, Waterfront), step 9 (Calibration, Infill); §6.5.5 (Planned wide plots); §8.2; §13 (Households widths/depth, Holes, Lot-count)
Files: packages/layers/src/tuning.ts (block half-width, `PLOT_DEPTH_MIN_M`, `PLOT_DEPTH_MAX_M` by rank, `DEPTH_AIM_M`, `SERIES_W_M` by rank, `SERIES_FRACTIONS`, `LOT_DIMS.core`), src/shared/landfirst/{split,plots,infill,calibrate}.ts (split = the step 6 module, whatever its name), test/{landfirst-plots,households}.test.ts (width/depth numbers), test/culture.test.ts (pins)
Do:
- Weighted ownership d ÷ `DEPTH_AIM_M[rank]` for strip backs and corner bisectors; per-rank caps.
- Module per rank, full fraction table restricted to the household type's frontage range, clamp [3.5, 14], series < 3.5 m joins the corner.
- Block half-width and thickness per §6.5.1 step 6; tune half-width (and `BLOCK_AREA_CORE` if area ÷ length < 40) until median core D is 20–30 on town, walled-town, city.
- `LOT_DIMS.core` from the new mean width × depth; FR-21 within ±5%.
- Report per preset (3 seeds): median D overall and by rank, median width by rank, share 4–12 m, type-range fallbacks, unbuildable area share, INV-T1, city s0 time.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots town s0–s2 green; households widths and depth numbers within §13 on town, walled-town (3 seeds); town s1, port-town s1 validate clean; culture re-pin; 20-seed sweeps of land-first presets handed back as commands (shared code).
Out of scope: building derivation (31c, 31d); rank thresholds (31a).

**Step 31a4 — Rich slots at 20%, pooled share asserts.**  model: sonnet · parallel-ok: no · depends: Step 31b · Amendments 25, 26
Goal: merchants 3–8% and inns 1.5–5% of town households pooled over each preset's seeds; per-seed shares reported only.
Read: §6.5.5 (Rich slots); §13 (Wealth)
Files: packages/layers/src/tuning.ts (`RICH_SLOT_PCT`, `RICH_MIX`), test/wealth.test.ts, test/culture.test.ts (pins)
State: 31a3 (de139cf) runs `RICH_SLOT_PCT` 0.15, mix 63/35/2, per-seed asserts: town s0 merchant 2.40%, walled-town s1 inn 1.32% red.
Do:
- `RICH_SLOT_PCT` 0.20, `RICH_MIX` merchant 60 / inn 35 / shop-house 5; tune within 0.15–0.25 only if the pooled shares miss.
- wealth.test: assert merchant/inn shares on the pooled total of each preset's seeds; print each seed's share.
Done-check: typecheck rc 0; detlint rc 0; wealth town, walled-town (s0–s2) green on merchant/inn/courtyard with pooled and per-seed numbers reported (port-town, city commands handed back); culture re-pin.
Out of scope: gap and deciles (report only); plots.

**Step 31b3 — Core block thickness near mains (rank 1 depth).**  model: sonnet · parallel-ok: no · depends: Step 31a4 · Amendment 25
Goal: median rank 1 plot depth 30–45 m and median core depth 20–30 m on town, walled-town, port-town (3 seeds each); type-range fallbacks ≤ 5%.
Read: §6.5.1 step 6 (Density gradient, Choosing a cut, Thickness), step 8 (Depth, Type fits frontage); §13 (Households depth, widths)
Files: packages/layers/src/tuning.ts, src/shared/landfirst/{split,plots}.ts (split = the step 6 module), test/households.test.ts (numbers), test/culture.test.ts (pins)
Evidence (31b, c25c388/7419793; probe scripts/_31b.ts): rank 1 median D town 31/32/29, walled-town 21–27 (band 30–45); blocks beside rank 1 mains are 35–45 m thick, and `BLOCK_AREA_CORE`/length don't bind; half-width 30–45 dropped median D to 17–20 (kept 40–54). Other misses: town s2 r3 14.9 (15–30), walled-town s0 median D 16.7; type-range fallbacks 7–9% (≤ 5%).
Do:
- Make the split keep blocks fronting a `main`/spine (and the plaza back lane) thick enough for rank 1 aims (≥ `DEPTH_AIM_M[1]` + the opposite side's aim): a cut-spacing or thickness term by the fronting edge's role, not a global constant. Keep §6.5.1 step 6's other scores.
- Type-range fallbacks: find which types miss (report a table) and fix where the series walk causes it.
- Report per preset: median D overall and by rank, widths by rank, fallbacks, INV-T1, FR-21.
Done-check: typecheck rc 0; detlint rc 0; households depth numbers within §13 on town, walled-town, port-town (3 seeds); landfirst.test town; town s1, port-town s1 validate clean; culture re-pin; 20-seed sweeps handed back as commands.
Out of scope: gardens, tails, corners, welds (31b2); buildings.

**Step 30k2 — Port-town "quay edges" kind over 20 seeds.**  model: sonnet · parallel-ok: no · depends: Step 31b3 · Amendments 22, 23
Goal: every port-town seed has quay edges (town.test kinds), or the seed without one is explained and the cause fixed.
Read: §6.5.1 step 8 (Waterfront); §6.8 (quays); FR-36; §13 (Households port-town)
Files: packages/layers/src/shared/landfirst/split.ts, src/shared/{quays,town,served}.ts (only where the cause is); test/town.test.ts (only if the test is wrong); test/culture.test.ts (pins)
Evidence (CI 48326444517 at 53dfeed): town.test "port-town × s0…s19: valid, on target, kinds present" fails "quay edges" (seed not printed); suspect 30k (b4b779f): quay-link pieces became street edges, and the served pass may remove an unlotted sea quay entirely. Also "port-town waterfront: a wharf merchant house" failed at 53dfeed (before 31a3's ungated wharf mix): re-check on HEAD.
Do:
- Find the seed(s): loop port-town s0–s19 with a probe printing quay edge count per seed (one call per ~5 seeds, `timeout 115`).
- Fix at the cause (a quay that FR-36 requires must carry wharf plots, or stay as a served exception); make the test print the seed.
Done-check: typecheck rc 0; detlint rc 0; port-town s0–s19 quay-edge counts all ≥ 1 (probe output); town.test port-town waterfront 3 seeds green; port-town s1 validates clean; culture re-pin.
Out of scope: through-plot shapes (31b2); wealth.

**Amendment 27 cards** (2026-12-09).

**Step 32a — Market area and market rows.**  model: sonnet · parallel-ok: no · depends: Step 30k2 · Amendment 27
Goal: the plaza is clamp(0.9·P, 1 500, 12 000) m²; market-front plots are 30–45 m deep (≥ 25); a back lane exists only 45–60 m from the plaza edge; `MARKET_ROW_M` 50.
Read: §6.5.1 steps 2, 4 (Plaza cap), 7 (Market plaza, Market rows); §13 (Markets)
Files: packages/layers/src/tuning.ts, src/strategies/organic-streets.ts (plaza size), src/shared/landfirst/reserves.ts (back lane), test/{landfirst-plots,markets}.test.ts (assertions), test/culture.test.ts (pins)
Do:
- Plaza area law; back lane only where it fits the 45–60 m band, else none; `MARKET_ROW_M` 50.
- Tests: plaza area ±10% of the law; market-front plot depth median 30–45, min ≥ 25; back lane present on ≥ 1 seed per preset; landfirst-plots "exercised" list updated (back lanes optional).
- Report per preset (3 seeds): plaza area, market-front depth median/min, back lane yes/no, FR-21, rank 1 depth.
Done-check: typecheck rc 0; detlint rc 0; markets town s0–s2 green; landfirst-plots town s1 (gardens red allowed, 31b2); town s1, port-town s1 validate clean; culture re-pin.
Out of scope: strip floor (32b); secondary markets, castle (32c).

**Step 32b — Strip floor and thin-strip merge.**  model: opus · parallel-ok: no · depends: Step 32a · Amendment 27
Goal: no plot fronting a main or the plaza lies in a piece thinner than 35 m; pieces of 35–45 m are one row; rank 1 median depth 30–45 m on town, walled-town, port-town.
Read: §6.5.1 steps 5b (Strip floor), 6 (Choosing a cut, Strip floor, Thickness), 7 (Thin strips), 8 (Depth), 9 (Block conservation, Served pass); §13 (Households depth)
Files: packages/layers/src/tuning.ts, src/shared/landfirst/{split,reserves,sites,plots}.ts, test/{households,landfirst-plots}.test.ts, test/culture.test.ts (pins)
Do:
- Reserve placement respects `STRIP_MIN_M` (step 5b); cuts that break the floor are rejected (retire 31b3's `MAIN_THIN_PENALTY`, `MAIN_BLOCK_T_M`, `MAIN_FRONT_MIN_M`).
- After reserves: merge pieces under 35 m across the lesser street (drop it, or keep as a `path` passage when connectivity needs it; never across mains, spines, approaches, bridges, quays, attractor edges); 35–45 m pieces become one row.
- Tests: a per-seed count of plots fronting a main/plaza in pieces < 35 m (must be 0); rank 1 depth median 30–45 hard.
- Also make 32a's market-front asserts green (landfirst-plots: median 30–45, min ≥ 25). At 32a (see progress): town s0–s2 median 19.9/28.0/32.3, min 5.4–11.1; river-town 37.8/43.5, min 8.6/11.5; port-town s0 21.4, min 5.9. Cause: split cuts near the plaza leave wedges between mains, short plaza fronts and 5–13 m corner remnants.
- Report per preset (3 seeds): strip thickness histogram along mains, merges, one-row pieces, rank 1 and core depth medians, INV-T1, INV-T3, FR-21, city s0 time.
Done-check: typecheck rc 0; detlint rc 0; households depth numbers within §13 on town, walled-town, port-town (3 seeds); landfirst.test town; town s1, port-town s1 validate clean; culture re-pin; 20-seed sweeps handed back as commands.
Out of scope: plaza area (32a); secondary markets, castle (32c); welds (31b2).

**Step 30k4 — Reds from CI 48432257545 (at adf44b3, after 30k3).**  model: sonnet · parallel-ok: no · depends: Step 32b2 · Amendments 22, 23, 27
Goal: the reds that are new in CI 48432257545 against CI 48367411248 (3b6102b) are fixed at their cause or named with one; the planned/percées jobs finish inside their deadline again.
Read: §6.4 (Crossings); §6.5.1 steps 6 (Strip floor), 9 (Served pass, Block conservation); §6.6 (Unbuildable lots); §7.4 (INV-05); §13 (Concrete, Performance)
Files: packages/layers/src/shared/landfirst/{split,plots,reserves,calibrate}.ts, src/shared/{graph,town}.ts (only where the cause is); test/landfirst-plots.test.ts (failure collection); tests only if a test is wrong; test/culture.test.ts (pins)
Evidence (new since 3b6102b; cards 30k3 adf44b3, and 32b1/32b2 landed after this sweep, so re-check each on HEAD first):
- town.test walled-town s15 "town streets crossing without a junction" (confluence-town s7 "≥ 2 crossings" is the parked one; report if still red).
- unbuildable.test town s1 `town.0.l8k`, walled-town s0 `town.0.ldv`: residential/commercial lot with no building.
- baroque.test: "baroque-residenz: walls kept, palace, fan, regular Neustadt" (baroque-residenz s0) and "INV-P7 fires on a baroque capital without its palace, fan or side" newly red.
- Perf: planned-lots, planned-townscape, percees-a hit the 3 000 s test timeout (0 tests finished); at 3b6102b planned-lots took 2 221 s, planned-townscape 2 240 s. Suspects: 30k3's last-resort cut past the strip floor (split.ts), 32b's floor retries (more applyCut attempts). Measure one planned-city s0 generate on HEAD vs 3b6102b (git worktree; `timeout 115` per run, or hand the commands back) and fix the hot spot.
Do:
- Reproduce each red on its seed on HEAD; fix at the cause or name it in the progress entry.
- Report the planned-city s0 / town s0 / city s0 generate time on HEAD and on 3b6102b.
- landfirst-plots.test (32b2 Q1): a red assert stops the seed loop, so the known 31b2 gardens red (town s1 2172 m²) hides later asserts and seeds. Collect failures per seed and preset and fail once at the end, listing all (test change only; thresholds unchanged).
- Also re-check on HEAD after 32b2 (`MAIN_SPACING_CELLS` 6 moved every organic layout): eq/target port-town s0/s1 1496/1487 of 1543 (−3%); report FR-21 per preset at s0–s2 and retune calibration if any is outside ±10%.
Done-check: typecheck rc 0; detlint rc 0; walled-town s15, town s1, walled-town s0, baroque-residenz s0 validate clean and the named tests pass on those seeds; generate times reported; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: lots-sound confluence/port-town defects (31b2); castle edge plaza (32c); households open/yard (31d/31e); wealth (31a5).

**Step 32c — Secondary markets and castle per research.**  model: sonnet · parallel-ok: no · depends: Step 30k4 · Amendment 27
Goal: secondary markets by the new count, 600–3 000 m², 40–420 m from the main market; castles 0.5–2 / 1.5–6 ha with an esplanade, edge castles on the outline/wall, central castles with the plaza 100–250 m from the gate.
Read: FR-34, FR-35; §6.5.1 step 5b; §6.5.4; §6.5.7 (citadel spine); §7.4 (INV-T1, INV-T2); §8.2; §13 (Markets, Holes, Spines)
Files: packages/layers/src/tuning.ts, src/shared/{markets,walls}.ts, src/strategies/organic-streets.ts (castle sites), src/shared/landfirst/{sites,reserves}.ts, test/{markets,castle,spines}.test.ts, test/culture.test.ts (pins)
Do:
- Market count/size/spacing per FR-35 and §6.5.4; tune `MARKET_SPACING_M` aim, report.
- Citadel distance [doc fix 2026-12-10]: the citadel reserve lies at least `STRIP_MIN_M` + a lane from the plaza edge, so no plaza/main strip is pinned under 35 m against it (walled-town s2 at 32b: citadel 23 m from the plaza, 12 thin plots). Report the strip histogram of walled-town s0-s2.
- Castle: measure today's castle area first (report); size by P; esplanade yard (`esplanade=1`); edge centroid 0.4–1.0 R_core with the outer edge on the outline; central plaza 100–250 m on the approach axis. Check INV-T2's distance against the esplanade width; report if they conflict (do not loosen INV-T2).
- Tests per §13 Markets; castle area and esplanade in castle.test.
- Also (CI 48432257545 at adf44b3): castle.test "castleSite edge on a walled town holds INV-T1/INV-T2" fails "an edge castle has no plaza within 30 m"; fix with the castle placement.
Done-check: typecheck rc 0; detlint rc 0; markets town s0–s2 and city s0 (command handed back if over 115 s); castle.test walled-town and castle-town cases 3 seeds; spines town; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: strip floor (32b); parish counts, precincts, market shapes and middle rows (RF R8–R13, a later amendment).

**Doc fix 2026-12-10 cards** (Alexey took the recommendations on 32b's two questions; CI 48367411248 at 3b6102b and ci 48380293857 at bfeb16d).

**Step 30k3 — City s0 INV-05 and new landfirst reds (CI 48367411248 at 3b6102b).**  model: sonnet · parallel-ok: no · depends: Step 32b · Amendments 22, 23, 27
Goal: city s0 validates clean again; the landfirst reds that are new since CI 48326444517 (53dfeed) are fixed at their cause or named with one.
Read: §6.4 (Crossings); §6.5.1 steps 3 (mains), 5b, 8 (Infill, Ribbons), 9 (Block conservation); §7.4 (INV-05, INV-T3); §13 (Landfirst)
Files: packages/layers/src/shared/landfirst/{calibrate,mains,split,plots}.ts, src/shared/{crossings,town,served}.ts (only where the cause is); test/landfirst.test.ts (only if a test is wrong); test/culture.test.ts (pins)
Evidence: new between 53dfeed and 3b6102b (cards 31a2–30k2): city s0 INV-05 "street edge town.0.seaf does not cross its crossing.over base.0.wa2". It turns city.test, markets, civic, spines, streetnet, wealth (city) and the M3a city sweeps red. Suspect 30k2's QUAY_STRIP_M footprint widening (calibrate.ts) or 31b3/32b cuts moving a bridge main. Also new in landfirst.test: "footprint and mains on city s0–s2" (block c2.0.1.1.0.0.0.1 22967 m² > 1.4 × max 15337; river-town s0 block c0.0 21915 > 1.4 × 13118); "exercised … a bridge main"; "block conservation" (city s0 wall-trimmed block at (-464,582) keeps no plotted lot); "infill and ribbon plots keep the 6-10 m width rule" (132 of 165 outside, town s0-s2).
Do:
- Bisect the INV-05 by probe on city s0 (generate + validate; `timeout 115`; one call) against the suspects; fix at the cause.
- For each landfirst red: reproduce on one seed, fix or name the cause in the progress entry.
Done-check: typecheck rc 0; detlint rc 0; city s0 validates clean; landfirst.test town and river-town green except reds this card names with a cause; town s1, port-town s1 validate clean; culture re-pin incl. city (`scripts/_29c1h.ts city`, or hand the command back).
Out of scope: market-front depth and rank 1 depth (32b1); wealth numbers (31a5); open/yard share (31d/31e).

**Step 32b1 — Market-ring corner ownership.**  model: sonnet · parallel-ok: no · depends: Step 30k3 · Amendment 27, doc fix 2026-12-10
Goal: rank 1 median depth 30–45 m on town, walled-town, port-town (3 seeds); market-front depth min ≥ 25 on town, river-town, port-town, city s0.
Read: §6.5.1 steps 7 (Market rows, Market-ring corners, Thin strips), 8 (Depth, Corners, V and triangular blocks, Remainders); §13 (Households depth)
Files: packages/layers/src/shared/landfirst/{plots,sites,reserves}.ts, src/tuning.ts, test/{households,landfirst-plots}.test.ts, test/culture.test.ts (pins)
Evidence (32b): every town rank 1 plot lies in the market-ring cells (plaza to back lane, T ≈ 50); main-front plots there are corner-bisector triangles 4–20 m deep, plaza plots at short plaza sides between two mains likewise. Numbers at 32b: rank 1 median town 25.5/22.8/43.0, walled-town 32.4/24.0/26.5; market-front min town s0 8.4, river-town s0 9.9, port-town s0 4.4, city s0 8.6.
Do:
- Market-ring cells: one corner plot per plaza/main corner (takes the corner); main and plaza series run full depth to the back lane / block back; no bisector wedges.
- Report per preset (3 seeds): rank 1 median, market-front median/min, corner plots in ring cells, FR-21.
Done-check: typecheck rc 0; detlint rc 0; households rank 1 median hard test green on town, walled-town, port-town (`HH_SEEDS=s0,s1,s2`); landfirst-plots market-front asserts green on town s0–s2 (others handed back as commands if over 115 s); town s1, port-town s1 validate clean; culture re-pin.
Out of scope: strip count scope and mains spacing (32b2); citadel distance (32c).

**Step 32b2 — Strip count scope and mains spacing.**  model: sonnet · parallel-ok: no · depends: Step 32b1 · Amendment 27, doc fix 2026-12-10
Goal: the thin-strip invariant counts only pieces whose back is a lesser street and is 0 on every seed; no wedge between two mains thinner than 35 m.
Read: §6.5.1 steps 3 (mains), 5b (Strip floor), 7 (Thin strips); §13 (Households depth)
Files: packages/layers/src/shared/landfirst/{mains,reserves}.ts, src/tuning.ts, test/landfirst-plots.test.ts, test/culture.test.ts (pins)
Evidence (32b): port-town s0 c7 wedge between two mains, T 32 after one merge, 22 thin plots; walled-town s2 citadel 23 m from the plaza, 12 thin plots (that one is 32c's).
Do:
- Test: count thin plots by the back of their piece (lesser street → asserted 0; main / citadel / wall → reported).
- mains.ts: the mains spacing rule (§6.5.1 step 7, Thin strips); report pieces between mains per preset before/after.
- Plaza-vertex remnants (32b1 report): river-town s0 `c1.1.1.1.p39`, a 49 m² triangle at a plaza vertex beside a remainder gap, is market-front min 12.4 m. Give the remainder to the neighbouring plot or merge across the gap (§6.5.1 step 8, Remainders), so market-front min ≥ 25 on river-town s0–s1. Ring corner plots carry no `corner=` tag (orchestrator, overnight).
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots thin-strip assert green on town, walled-town, port-town s0–s2 (handed back if over 115 s); river-town s0 market-front min ≥ 25 (probe); port-town s0 wedge ≥ 35 m or gone; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: corner ownership (32b1); castle (32c).

**Step 32b3 — Regressions from CI 48444189844 (at 2f129e7, after 32b1/32b2).**  model: sonnet · parallel-ok: no · depends: Step 32c · Amendment 27, doc fix 2026-12-10
Goal: the reds that are new in CI 48444189844 against CI 48432257545 (adf44b3) are fixed at their cause or named with one. Suspects: 32b2's `MAIN_SPACING_CELLS` join corridor (mains.ts), its closed-ring `mergeAcross` and plaza apex remnants (reserves.ts, plots.ts); 32b1's market-ring corner series (plots.ts).
Read: §6.5.1 steps 3 (mains), 7 (Market rows, Market-ring corners, Thin strips), 8 (Corners, Remainders), 9 (Served pass); §7.4 (INV-03, INV-L3, INV-T1); §13 (Concrete, Street net)
Files: packages/layers/src/shared/landfirst/{mains,reserves,plots,assemble}.ts, src/tuning.ts (only where the cause is); tests only if a test is wrong; test/culture.test.ts (pins)
Evidence (re-check each on HEAD first; 30k4 and 32c landed after this sweep):
- city s1 INV-03 "lots town.0.l1uh: polygon is not simple" (city.test, markets, civic, spines, streetnet, wealth city cases red through it).
- town.test "town streets crossing without a junction": town s0, port-town s3, walled-town s15 (the last also at adf44b3; 30k4 did not reproduce it then).
- cityparams.test: a fixture throws "assemble: lot 565 fronts a dead edge 48" (print the fixture id).
- planned-lots.test (M3a presets on the organic core): open-town-1900 s0 INV-T1 empty disk 32.2 m at (296,-684) in layer town; ring-city s7 INV-L3 block planned.0.bp 135.7 of 2234 m² uncovered; "≥ 1 yard lot" and "≥ 1 demolished suburb lot" not exercised (report whether the organic core change removed them).
- town.test port-town waterfront: through plots with a warehouse 4/5 (< 95%).
- Timeouts are gone in this sweep (planned-lots 1 429 s); no perf work.
- From 32c (0805491): walled-town s0 edge castle gets no esplanade lot: it is in `town.ts`'s final lot list but missing from the model (assemble drops it); central castles and other edge seeds have one. The city culture pin is stale since 32b1: `node scripts/_32cp.ts city` (untracked probe, > 120 s; hand back if over the limit). Unverified after 32c: spines.test 3 seeds, markets city case ("at most half beyond 420 m").
Do:
- Reproduce each on its seed (one preset per call, `timeout 115`); fix at the cause or name it.
Done-check: typecheck rc 0; detlint rc 0; city s1, town s0, port-town s3, walled-town s15, open-town-1900 s0, ring-city s7 validate clean (city/ring-city handed back if over 115 s); the cityparams fixture generates; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: depth numbers (32b1/32b2 targets stay); lots-sound and confluence-town s7 crossings (31b2); open/yard share (31d/31e).

**Step 32b4 — Esplanade lots lost in assemble; culture re-pin.**  model: sonnet · parallel-ok: no · depends: Step 32b3 · Amendment 27
Goal: every castle's esplanade lot reaches the model; cityparams fx24 generates without INV-T2; culture pins current (all six town presets incl. city).
Read: FR-34; §6.5.1 steps 5b, 9 (Block conservation, Served pass); §7.4 (INV-T2); §13 (Holes)
Files: packages/layers/src/shared/landfirst/{assemble,wire}.ts, src/shared/town.ts (only where the cause is); test/castle.test.ts (esplanade on every castle seed it runs); test/culture.test.ts (pins)
Evidence (32b3, 8bf3db8): cityparams fx24 (P 1 200, edge castle) INV-T2 "castle 0% reached", castle 92 m from the nearest street: its esplanade lot is in `allLots` before `assemble` (wire found lane edge 34), but no lot or block near the castle is in the model. Same loss on walled-town s0's edge castle (32c). Central castles and other edge seeds keep theirs.
Do:
- Trace the esplanade lot and its block through assemble (one probe, fx24 then walled-town s0); fix where they drop out.
- castle.test: assert an `esplanade=1` lot on every castle seed it generates.
- Culture re-pin of town, walled-town, river-town, confluence-town, port-town, and city (`node scripts/_32cp.ts city`, untracked probe; > 120 s → hand the command back).
Done-check: typecheck rc 0; detlint rc 0; cityparams fx24 and walled-town s0 generate with 0 violations and an esplanade lot; `node --test packages/layers/test/cityparams.test.ts` green (or handed back); town s1, port-town s1 validate clean.
Out of scope: city s1 INV-03 and planned-lots reds (next card, after CI 48453267366).

**Step 32b5 — Non-simple lots (INV-03) and walled-town s9 crossing.**  model: sonnet · parallel-ok: no · depends: Step 32b4 · Amendment 27
Goal: no lot polygon is non-simple on the seeds below; walled-town s9 streets are planar.
Read: §6.5.1 steps 8 (Corners, Remainders), 9 (Block conservation); §7.4 (INV-03); §13 (Street net)
Files: packages/layers/src/shared/landfirst/{plots,repair,assemble,wire,split}.ts (only where the cause is); test/culture.test.ts (pins)
Evidence (CI 48453267366 at 478fcea, before 32b3/32b4): INV-03 "polygon is not simple": city s19 `town.0.l49l` (city, markets, spines red through it), baroque-residenz s6 `town.0.lmp`; city s1 `town.0.l1uh` at 2f129e7. town.test walled-town s9 "town streets crossing without a junction" (new; 32b3 fixed town s0/port-town s3 crossings by a route/main stub retarget and a quay bend check).
Do:
- Re-check on HEAD (one preset per call, `timeout 115`; city s19 ~80 s). For each non-simple lot, name the step that made it (corner series, remainder share, repair piece, quantize) and fix there; never by deleting the lot.
- Walled-town s9: find the crossing pair and fix at its cause.
Done-check: typecheck rc 0; detlint rc 0; city s19, baroque-residenz s6, walled-town s9 validate clean (city s1 too if time allows); town s1, port-town s1 validate clean; culture re-pin (city via `node scripts/_32cp.ts city`, or hand back).
Out of scope: holes (32b6); gardens (32b6, 31b2).

**Step 32b6 — Holes (INV-T1) and gardens-only block.**  model: sonnet · parallel-ok: no · depends: Step 32b5 · Amendment 27
Goal: ring-city s7 and cityparams fx39 have no empty disk over `HOLE_MAX_R_M`; city s0 has no block made only of unbuildable gardens.
Read: §6.5.1 steps 7 (Holes rule), 9 (Block conservation); §6.6 (Unbuildable lots); §7.4 (INV-T1); §14 rule 7
Files: packages/layers/src/shared/landfirst/{plots,repair,reserves,split}.ts, src/shared/town.ts (only where the cause is); test/culture.test.ts (pins)
Evidence: CI 48453267366 (478fcea): ring-city s7 INV-T1 empty disk 28.3 m at (-31,-988) in layer town (planned-lots, -network, -ring, -townscape red through it); landfirst.test "city s0: block town.0.b2u is only unbuildable gardens". Local cityparams.test at b76282b: fx39 INV-T1 empty disk 40.8 m at (-199,734). Suspect 32b4's repair change (a holed lot keeps the largest piece that fronts its street) or 32c's castle/esplanade sizes.
Do:
- Reproduce each (ring-city s7 and city s0 may exceed 115 s: hand the command back and probe fx39 first); name what occupies the hole's land (dropped lot, unlabelled green, esplanade, castle ring) and fix at the cause (§14 rule 7: never delete built land to pass).
Done-check: typecheck rc 0; detlint rc 0; fx39 generates with 0 violations; ring-city s7, city s0 checks run or handed back; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: lot geometry beyond the hole (31b2).

**Step 31b2 — Hair-thin plot tails and lots-sound defects.**  model: sonnet · parallel-ok: no · depends: Step 32b6 · Amendments 22, 23, 25 (split into 31b2/31b2b/31b2c on 2026-12-10)
Goal: no plot has a hair-thin tail (lots-sound area ÷ hull ≥ 0.35 asserted); lots-sound green on all five town presets.
Read: §6.5.1 step 8 (Strips, Depth, Remainders); §6.6 (Shape rule, Unbuildable lots)
Files: packages/layers/src/shared/landfirst/plots.ts, packages/layers/test/lots-sound.test.ts, test/culture.test.ts (pins)
Evidence (30j1, 4e72983): lots with area ÷ convex hull < 0.35: town 4–5, walled-town 10, river-town 10, port-town 1–6 per preset (3 seeds); origin plot not traced. CI 48453267366 (478fcea): lots-sound confluence-town 1 defect, walled-town 1 defect (20 seeds); earlier port-town 2.
Do:
- Probe: trace each failing lot to the step that made it (strip, remainder share, croft, merge); fix there (remainder pieces thinner than 2 m go to the neighbour sharing the longest boundary, or to the plot behind).
- Make the hull check a hard assert in lots-sound.test.
Done-check: typecheck rc 0; detlint rc 0; lots-sound.test green (hull assert on) on town, walled-town, river-town, confluence-town, port-town at 3 seeds; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: welds and capBacks (31b2b); corners, through plots (31b2c).

**Step 32b7 — Non-simple lots (INV-03), re-issue of 32b5.**  model: sonnet · parallel-ok: no · depends: Step 31b2 · Amendment 27
Goal: no INV-03 violation on city s19, baroque-residenz s6, port-town s16; ring-city s7 INV-T1 fixed or named.
Read: §6.5.1 steps 8 (Corners, Remainders), 9 (Block conservation); §7.4 (INV-03, INV-T1); §14 rule 7
Files: packages/layers/src/shared/landfirst/{plots,repair,assemble,wire,split}.ts (only where the cause is); test/culture.test.ts (pins)
Evidence (CI 48465655622 at eb9e8d4, after 32b3/32b4): generate's `r.violations` has INV-03 "polygon is not simple" for city s19 `town.0.l49l`, baroque-residenz s6 `town.0.lmp`, port-town s16 `town.0.l122` (city, markets, streetnet, town, baroque red through them); ring-city s7 INV-T1 empty disk 28.3 m at (-31,-988) (planned-* red through it). 32b5 reported them "not reproduced" because its probe checked only `validate(r.model)`: INV-03 is in `r.violations`. **Probe with `gen(preset, seed)` from packages/layers/test/sweep.ts**, which asserts both.
Do:
- Reproduce each with `gen()` (one preset per call, `timeout 115`; city s19 ~190 s and ring-city s7 may need a handed-back command); name the step that made each non-simple lot and fix there, never by deleting the lot.
Done-check: typecheck rc 0; detlint rc 0; `gen()` passes on baroque-residenz s6, port-town s16 (city s19, ring-city s7 run or handed back); town s1, port-town s1 pass `gen()`; culture re-pin.
Out of scope: gardens (31b2b).

**Step 31b2b — Exact welds and bounded cap-back joins (gardens).**  model: sonnet · parallel-ok: no · depends: Step 32b7 · Amendments 22, 23, 25
Goal: core unbuildable gardens ≤ 1% of core lot area (landfirst-plots "unbuildable gardens" green) on town s0–s2 and walled-town s0–s2; no joined plot reaches its street only at a corner.
Read: §6.5.1 step 8 (Remainders, No parcels without a street); §6.6 (Unbuildable lots); §13 (Households quantity)
Files: packages/layers/src/shared/landfirst/plots.ts, test/landfirst-plots.test.ts (only if a test is wrong), test/culture.test.ts (pins)
Evidence: (30j2, 61b91f9) cut pieces joined to plots by clipper unions (area tolerance 0.3 m², depth bound cap + 12 m) leave chaotic results (town s0 740 m², s2 655 m² unbuildable core gardens); replace the unions with exact welds on shared vertices. (30j3, 357e3b3) `capBacks` joins bound depth but not lateral width, so a 10 m-front plot takes a 1 500–7 000 m² back touching its street only at a corner (confluence-town s0 "house 46 m from any street", walled-town s0 `l9j`); bound the joined plot's lateral extent (a tried `hi − lo ≤ 2·width + 12` fixed those lots but moved garden totals chaotically, so do it with the exact welds). 30k4 (1ef85cc) ranked the cap-back join by shared boundary. At 32b2: town s1 gardens 2 172 m². (31b) walled-town core open/yard share 0.04–0.07 (≤ 0.01): find which lots and fix with the rest. CI 48453267366: landfirst city s0 block `town.0.b2u` only unbuildable gardens (if 32b6 did not fix it).
Do:
- Exact welds on shared vertices instead of clipper unions for cut-piece joins; lateral bound on cap-back joins.
- Report per preset (3 seeds): core unbuildable garden m², open/yard share.
Done-check: typecheck rc 0; detlint rc 0; landfirst-plots town s0–s2 gardens assert green; unbuildable walled-town s0–s2 and lots-sound confluence-town green; town s1, port-town s1 validate clean; culture re-pin.
Out of scope: hair tails (31b2); corners (31b2c).

**Step 31b2d — Reach rule out of the cap-back passes; town s0 streetless leftovers.**  model: sonnet · parallel-ok: no · depends: Step 31b2b · Amendments 22, 23, 25
Goal: town s0 core unbuildable gardens ≤ 1%; lots-sound stays green without `PLOT_REACH_M` in the cap-back passes.
Read: §6.5.1 step 8 (Remainders, No parcels without a street); §6.6 (Unbuildable lots); §13 (Households quantity)
Files: packages/layers/src/shared/landfirst/plots.ts, test/culture.test.ts (pins)
Evidence (31b2b, 123b29d): core unbuildable town s0 780 m² (1.7%), s1 117, s2 123. With no reach rule and no lateral bound town s0 gave 47 m² and lots-sound walled-town s0 / confluence-town s0 stayed green: `PLOT_REACH_M` in `depthOk` and the strip-level far-land cut refuses big interior fields (blocks deeper than 84 m), and `HAIR_HULL_MIN` now covers the tails it guarded. Town s0 leftovers `c3.y3` (358 m²), `c3.y0` (114), `c0.0.0.0.y3` (87) touch no plot and have no ≥ 6 m kerb edge (nearest vertex 2.2–3.6 m); cause unknown.
Do:
- Drop `PLOT_REACH_M` from `depthOk` and the far-land cut (orchestrator decision 2026-12-10; keep the hull rule and 31b2b's lateral bounds). Measure gardens town s0–s2 and lots-sound defects confluence-town and walled-town s0–s2 (one preset-seed per call; `LS_SEEDS=s0 node --test --test-name-pattern="lots-sound: <preset>$" packages/layers/test/lots-sound.test.ts`). If tails return, keep reach only where the hull rule does not catch them.
- Trace the town s0 `c3` leftovers through the final pass (one probe) and fix at the cause.
Done-check: typecheck rc 0; detlint rc 0; town s0–s2 gardens ≤ 1% (probe); lots-sound confluence-town and walled-town s0–s2 green; town s1, port-town s1 pass `gen()`; culture re-pin of the five town presets (city: hand back `node scripts/_32cp.ts city`).
Out of scope: corners (31b2c).

**Step 31b2c — Empty block corners, port through plot, confluence crossings.**  model: sonnet · parallel-ok: no · depends: Step 31b2d · Amendments 22, 23, 25
Goal: rank 1–3 block corners are built (≥ 90% households corner number); port-town waterfront through plots ≥ 95% warehouses; confluence-town s7 has ≥ 2 crossings or a named cause.
Read: §6.5.1 step 8 (Corners, V and triangular blocks, Waterfront); §6.4 (Crossings); §6.6 (Corner house, Shape rule); §13 (Households corner building, port-town)
Files: packages/layers/src/shared/landfirst/plots.ts, packages/core/src/derive/buildings.ts (corner house only), src/shared/{crossings,town}.ts (crossings only where the cause is), test/culture.test.ts (pins)
Evidence: empty block corners (gallery cp6, town s0) not investigated. (30k, b4b779f) town.test "port-town waterfront" through plots with a warehouse < 95%: port-town s1 `lqx` 47-vertex irregular through plot (row-house, no warehouse); CI 48444189844: 4/5. town.test confluence-town s7 "≥ 2 crossings" (1 bridge, 0 violations; parked since 30k4).
Do:
- Empty corners: one crop per preset showing them; fix at the cause (corner plot not cut, corner house not fitting, or unbuildable merge).
- Through plot shape at the source; confluence s7 crossing count: fix or name the cause (demand/budget).
Done-check: typecheck rc 0; detlint rc 0; households corner-building number ≥ 90% on town, walled-town (3 seeds); town.test port-town waterfront green (3 seeds); town s1, port-town s1 validate clean; culture re-pin.
Out of scope: widths, depths (31b); built depth (31c).

**Step 31b2e — Shallow corner remnants and ragged corner rings.**  model: sonnet · parallel-ok: no · depends: Step 31b2c · Amendments 22, 23, 25
Goal: households corner-building number ≥ 90% on town and walled-town (3 seeds), by fixing corner plots at their source.
Read: §6.5.1 step 8 (Corners, V and triangular blocks, Remainders); §6.6 (Corner house, Shape rule); §13 (Households corner building)
Files: packages/layers/src/shared/landfirst/plots.ts, test/culture.test.ts (pins)
Evidence (31b2c, d67842d; derive now tries a ≤ 15° quad range, corner-hugging rectangles and a corner-end fallback): corner share town 0.857/0.727/0.917, walled-town 0.720/0.857/0.727. Remaining misses: (a) corner plots of 50–110 m², only 3.5–4.5 m deep with 8–15 m frontage, below the household floor, so derive places the generic fallback far from the corner; (b) ragged corner rings (12–25 vertices, spikes) whose corner vertex is a spike tip. §6.5.1 step 8 Corners already says two shallow plots (< 6.5 m) merge into one corner plot; these escaped it.
Do:
- Find where (a) and (b) are made (probe; the 31b2c probe `scripts/_31b2c.ts <preset> <seed>` lists them); shallow corner remnants merge into the deeper neighbour per Corners; clean spikes at the corner (snap/simplify) before emission.
Done-check: typecheck rc 0; detlint rc 0; corner number ≥ 0.90 town and walled-town s0–s2 (households.test measure or the probe); town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: quay through plots (31b2f); derive changes.

**Step 31b2f — Quay-block through plots.**  model: sonnet · parallel-ok: no · depends: Step 31b2e · Amendments 22, 23
Goal: port-town s0–s2 each have through plots (`back=` a quay edge) and ≥ 95% of them carry a warehouse (town.test port-town waterfront green).
Read: §6.5.1 step 8 (Waterfront, Through plots); §6.8 (quays); FR-36; §13 (Households port-town)
Files: packages/layers/src/shared/landfirst/plots.ts, test/culture.test.ts (pins)
Evidence (31b2c): port-town s0–s2 have zero `back`-tagged lots at HEAD. Quay blocks are 13–23 m deep with 1 quay edge; their plots are 31–111 m² and almost none touch the quay edge (`sharedLen` 0 in the through branch, plots.ts ~line 1331), so `backAt` is never set. `THROUGH_MIN_AREA_M2` 120 → 30 changed nothing. 30k2 widened the footprint by `QUAY_STRIP_M` along quays; 32b6 trims quays to `QUAY_REACH_M` 40 of the base footprint (suspect: plots now end short of the quay line).
Do:
- Probe one quay block on port-town s0: which edge the strips front, where their backs end relative to the quay edge; fix so plots in blocks between a street and a quay run street-to-quay and get `backAt`.
Done-check: typecheck rc 0; detlint rc 0; port-town s0–s2 through plots ≥ 1 each, warehouse share ≥ 95% (probe or `node --test --test-name-pattern="port-town waterfront" packages/layers/test/town.test.ts`, handed back if over 115 s); port-town s1 passes `gen()`; culture re-pin.
Out of scope: corners (31b2e).

**Step 31b2g — Generation time after the cap-back rounds (CI timeouts).**  model: sonnet · parallel-ok: no · depends: Step 31b2f · Amendments 22, 23, 25
Goal: generation time back to the 8c13c18 level (or better) on town s0, port-town s0, planned-city s0; CI jobs finish inside their deadlines.
Read: §6.5.1 step 8 (Remainders); §13 (Performance)
Files: packages/layers/src/shared/landfirst/{plots,calibrate}.ts (only where the hot spot is)
Evidence: CI 48485124434 at 774c08a (after 31b2b 123b29d, 31b2d 774c08a): planned-lots and planned-network hit the 3 000 s test timeout (0 tests finished; at eb9e8d4 they finished); wealth hit its 2 700 s job deadline (rc 124; it took 2 191 s at adf44b3, 854 s at 2f129e7). Suspects: 31b2b's second cap-back round and last-resort whole join (clipper unions over many neighbour pairs), 31b2d's snap + `JOIN_AREA_TOL_M2`, 31b2e's `despikeLots` per lot.
Do:
- Time one generate of town s0, port-town s0 and planned-city s0 on HEAD and on 8c13c18 (git worktree; `timeout 115` per run, hand back what does not fit); profile HEAD (`--cpu-prof`, summarise the top 10 self-time functions in one script) and fix the hot spot (prefilters, memoised hull/area, fewer union attempts) without changing output where possible.
- If output changes, re-pin the five town presets and say why.
Done-check: typecheck rc 0; detlint rc 0; times before/after reported; town s1, port-town s1 pass `gen()`.
Out of scope: gardens totals, corners.

**Step 31b2h — Town generation back to ~9 s (reach test, frontage thresholds).**  model: sonnet · parallel-ok: no · depends: Step 31b2g · Amendments 22, 23, 25
Goal: town s0 generate ≤ 9.5 s on Node (was 9.2 s at 8c13c18, 12.9–14.3 s at 2494c93); port-town s0 and open-town-1900 s0 not slower.
Read: §6.5.1 step 8 (Remainders); §13 (Performance)
Files: packages/layers/src/shared/landfirst/plots.ts, test/culture.test.ts (pins, only if output changes)
Evidence (31b2g, 93dd7b5; output unchanged by its micro-optimisations): town s0 ~13 s, partition 7.2 s (clipper ~4.5 s): `reachArea` union 2.1 s (`reachOk` ~2.3 s total), `joinUnion` 1.7 s, `mergeUnbuildable` 1.6 s, `frontageThresholds` 0.8 s. CI 48485124434: wealth job (town presets × 20 seeds) at its 2 700 s deadline, planned-lots / planned-network at the 3 000 s test timeout; deadline hits are findings, not to be raised.
Do:
- Cheaper `reachOk`: a sampled or distance-field prefilter that decides most plots without a polygon difference (output may change slightly: re-pin and report garden totals town s0–s2 and lots-sound defects walled-town s1, the case that needed reach); then `frontageThresholds` if still over.
- Measure under Node, machine idle, 3 runs median per preset.
Done-check: typecheck rc 0; detlint rc 0; town s0 ≤ 9.5 s (median of 3); port-town s0 and open-town-1900 s0 times reported; town s1, port-town s1 pass `gen()`; lots-sound walled-town s1 green; culture re-pin if output changed.
Out of scope: gardens totals beyond keeping town s0–s2 ≤ 1%.

**Step 32c1 — Secondary market areas to the research distribution.**  model: sonnet · parallel-ok: no · depends: Step 31b2h · Amendment 27
Goal: secondary market areas follow FR-35: 600–3 000 m², median ~1 500 m² over the run's markets (Alexey 2026-12-11: "needs to be tuned; the spec mandates market area based on research").
Read: FR-35; §6.5.1 step 5b (Secondary markets); §6.5.4; §13 (Markets)
Files: packages/layers/src/tuning.ts, src/shared/markets.ts, src/shared/landfirst/{sites,reserves}.ts (only where the area is drawn), test/markets.test.ts, test/culture.test.ts (pins)
Evidence (32c, 0805491): `marketTarget` draws 700–1 400 m²; city s0 secondary markets ≈ 1 370 m² each; not tuned.
Do:
- Draw each secondary market's target area from a distribution over 600–3 000 m² with median ~1 500 (per-market stream keyed by market id); make the reserved polygon hit it (±10%).
- markets.test: every secondary market 600–3 000 m²; pooled median over the run's seeds within 1 300–1 700; report per seed.
Done-check: typecheck rc 0; detlint rc 0; markets.test town presets 3 seeds green (city s0 handed back if over 115 s); town s1, port-town s1 pass `gen()` (from packages/layers/test/sweep.ts); culture re-pin (five town presets).
Out of scope: plaza area (32a); market count and spacing (32c).

**Step 32b8 — Street graph reds from CI 48485124434 (at 774c08a).**  model: sonnet · parallel-ok: no · depends: Step 32c1 · Amendments 20, 22, 27
Goal: the street-graph reds below are fixed at their cause or named with one.
Read: §6.4 (Crossings); §6.5.1 steps 3 (mains), 9 (Served pass); §7.4 (INV-05); §13 (Street net)
Files: packages/layers/src/shared/landfirst/{mains,wire,split}.ts, src/shared/{graph,town,served}.ts (only where the cause is); test/culture.test.ts (pins)
Evidence (CI 48485124434 at 774c08a; probe with `gen(preset, seed)` from test/sweep.ts plus `assertPlanarTown` from town.test.ts):
- town.test "town streets crossing without a junction": town s7, port-town s12.
- streetnet.test "junction of degree 5": city s9, river-town s3 (city s17 degree 5 was parked earlier; report if still there).
- open-town-1900 s18 (planned-bridges, planned-ring): INV-05 "street edge town.0.se9 / sea / sec enters water base.0.wa1 without a crossing".
- baroque.test baroque-residenz s0: "street graph component of 33 node(s) starting at planned.0.sn1 is disconnected and does not reach the frame edge".
Do:
- Reproduce each on its seed (one preset per call, `timeout 115`; hand back what does not fit); fix at the cause or name it.
Done-check: typecheck rc 0; detlint rc 0; the seeds above pass `gen()` and planarity (or handed back with the command); town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: confluence-town s7 crossings count (parked); port through plots (31b2f).

**Amendment 28 cards** (2026-12-11).

**Step 33a — Square cut ends.**  model: sonnet · parallel-ok: no · depends: Step 32b8 · Amendment 28
Goal: every split cut meets the street it lands on at 75–105° at both ends; FR-21 holds.
Read: §6.5.1 step 6 (Choosing a cut, Through cuts, Bends, Strip floor); §13 (Street net)
Files: packages/layers/src/tuning.ts (`CUT_ANGLE_MIN_DEG`), src/shared/landfirst/split.ts, test/landfirst.test.ts (cut-angle assert), test/culture.test.ts (pins)
Do:
- Reject candidates whose end segment meets the landed street outside the band (through-cut continuations too); keep closeness-to-90° scoring; oversize last resort takes the closest-to-90° candidate and counts it.
- landfirst.test: every `cut` edge end at a T-junction with a non-cut street is within 75–105° (report the count of last-resort exceptions, asserting it is ≤ 2% of cuts); probe with `gen()` from test/sweep.ts.
- Report per preset (3 seeds): cut-angle histogram before/after, unsplit cells, FR-21, block-size median, generate time.
Done-check: typecheck rc 0; detlint rc 0; landfirst.test town green; town s1, port-town s1 pass `gen()`; FR-21 within ±10% on town, walled-town, port-town s0–s2; culture re-pin (five town presets).
Out of scope: mains/plaza/quay angles; corner buildings (33b).

**Step 33b — Square corner houses and the new corner measure (delta of 31b2c).**  model: sonnet · parallel-ok: no · depends: Step 33a · Amendment 28
Goal: corner buildings are rectangles square to the owner frontage (L only within 90 ± 10°); the §13 corner number, measured along the owner frontage, is ≥ 90% on town and walled-town.
Read: §6.6 (Corner house, Shapes, Shape rule); §13 (Households corner line)
Files: packages/core/src/derive/households.ts, packages/core/src/derive/buildings.ts (corner house only), packages/layers/test/households.test.ts (corner measure), test/culture.test.ts (pins only if the model hash moves)
Do:
- Remove 31b2c's corner quadrilateral ranges (≤ 15° taper); keep its rectangle searches only when square to the owner frontage; place the main range from the corner end (or the acute-tip setback); L only within `CORNER_SQUARE_TOL_DEG`; oblique: separate side-street house square to the side street, wedge stays yard.
- households.test: corner measure per §13 [Amendment 28]; report per seed.
Done-check: typecheck rc 0; detlint rc 0; core derive tests green; corner number ≥ 0.90 on town and walled-town s0–s2 (the 31b2c probe `scripts/_31b2c.ts` or households.test); town s1, port-town s1 pass `gen()`.
Out of scope: plot outlines; cut angles (33a).

**Step 33c — Esplanade width per castle; INV-T2 from its edge.**  model: sonnet · parallel-ok: no · depends: Step 33b · Amendment 28
Goal: each castle's esplanade is 15–30 m wide (drawn per castle); INV-T2 counts the esplanade as part of the castle; INV-T1 and INV-T2 hold.
Read: FR-34; §6.5.1 castle (Size); §7.4 (INV-T1, INV-T2); §13 (Holes)
Files: packages/layers/src/tuning.ts (`ESPLANADE_MIN_M`, `ESPLANADE_MAX_M` replace `ESPLANADE_M`), src/shared/landfirst/reserves.ts (ring lane at the drawn width), the INV-T2 check (where it is registered), test/castle.test.ts (width range, exercised widths > 20 m), test/culture.test.ts (pins)
Do:
- Draw the width from `[seed, layer, "esplanade", castleId]`; place the ring lane beyond it; INV-T2 measures from the castle ∪ esplanade outline.
- castle.test: every esplanade 15–30 m wide (measured as its mean width); at least one seed with a width > 20 m passes INV-T2.
Done-check: typecheck rc 0; detlint rc 0; castle.test walled-town cases 3 seeds green (handed back if over 115 s); cityparams fx24 and walled-town s0 pass `gen()` (test/sweep.ts); town s1, port-town s1 pass `gen()`; culture re-pin.
Out of scope: castle size and siting (32c).

**Step 33d — Ragged corner remnants merge into their neighbour (walled-town corners).**  model: sonnet · parallel-ok: no · depends: Step 33c · Amendment 28
Goal: the §13 corner number (Amendment 28 measure) ≥ 0.90 on walled-town s0–s2 and stays ≥ 0.90 on town; no corner plot where no rectangle ≥ 4 m deep, square to the owner frontage, fits at the corner end.
Read: §6.5.1 step 8 (Corners, V and triangular blocks, Remainders); §6.6 (Corner house); §13 (Households corner line)
Files: packages/layers/src/shared/landfirst/plots.ts, test/culture.test.ts (pins)
Evidence (33b, 4b044ef): walled-town 0.875/0.792/0.688 (town 0.857/1.0/0.917). Nearly all misses are corner remnants of 40–120 m², ragged outlines, 6–9 m deep, where no square rectangle ≥ 4 m deep fits at the corner; derive then falls back to a generic rectangle away from the corner. Per Amendment 28 the land, not the building, absorbs the oblique leftover. `HH_DEBUG=1` in households.test prints each miss; probe `scripts/_33b.ts` (untracked).
Do:
- At emission, a corner plot whose square fit at the corner end is shallower than 4 m (or under ~120 m² with a ragged outline) merges into the neighbouring plot of the higher-rank series (which becomes the corner plot), per Corners' shallow-plot merge; never leave a scatter.
Done-check: typecheck rc 0; detlint rc 0; corner number ≥ 0.90 on walled-town and town s0–s2 (households.test measure); town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: derive (33b); cut angles (33a).

**Step 33e — Corner tag follows the final plots; pooled corner number.**  model: sonnet · parallel-ok: no · depends: Step 33d · Amendment 28, doc fix 2026-12-11
Goal: every plot whose frontage reaches a block corner carries `corner=` after all plot passes; the §13 corner number, pooled over 3 seeds, ≥ 0.90 on town and walled-town.
Read: §6.5.1 step 8 (Corners incl. "The tag follows the final geometry"); §6.6 (Corner house); §13 (Households corner line)
Files: packages/layers/src/shared/landfirst/{plots,wire}.ts (corner tag), packages/layers/test/households.test.ts (pooled number, per-seed report; geometric corner test = the tag rule), test/culture.test.ts (pins)
Evidence: 33d (053c0e0, no code kept): walled-town 0.667/0.810/1.0 at HEAD (55/68 pooled 0.81); the test finds corner plots geometrically (end within 5 m of the side street), generation builds a corner house only on `corner=`-tagged plots; after merges/yarding, untagged neighbours (often rank-1 amalgamated plots, 20–50 m front) become geometric corners and their house stands mid-frontage. 31b2c/31b2e/33b/33d attempts listed in their progress entries.
Do:
- Re-derive the `corner=` tag (and `frontage` owner per Corners) on the final plots, after every pass that changes them; wire must carry it to the model.
- households.test: one corner definition shared with generation (the tag), plus a check that no untagged plot meets the geometric rule; pooled number asserted, per seed reported.
Done-check: typecheck rc 0; detlint rc 0; pooled corner number ≥ 0.90 on town and walled-town (3 seeds); town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: plot outlines; derive.

**Step 33f — Corner houses at the corner end on every tagged corner plot (33e patch + derive).**  model: opus · parallel-ok: no · depends: Step 33e · Amendment 28, doc fix 2026-12-11
Goal: the pooled §13 corner number ≥ 0.90 on town and walled-town (3 seeds), with the tag rule of §6.5.1 step 8 and the Corner house of §6.6.
Read: §6.5.1 step 8 (Corners incl. "The tag follows the final geometry"); §6.6 (Corner house, Shapes, Shape rule, Shallow plots, Types); §13 (Households corner line)
Files: packages/layers/src/shared/{town.ts,landfirst/wire.ts} (tag, from the patch), packages/core/src/derive/{households,buildings}.ts, packages/layers/test/households.test.ts (from the patch), test/culture.test.ts (pins)
Evidence: 33e (1e60788; code in spikes/M2/step33e-wip.patch, untracked: `retagCorners` in wire.ts called from town.ts after repair; households.test shares the tag, asserts tag ⇔ geometry, pooled number): with the patch, tag and geometry agree (0 stale, 0 untagged) but pooled corner number is town 0.855 (130/152), walled-town 0.759 (161/212). Misses are derive: merchant/inn lots (12–50 m front) whose house or wing stands mid-frontage; narrow strips (e.g. town s1 `lc5`, 4.3 × 38 m row-house at the far end); spiky lots whose corner end is a sliver (`l2a`, house ~20 m away). Earlier attempts: 31b2c, 31b2e, 33b, 33d (progress entries).
Do:
- Apply the 33e patch (verify it still applies; adapt if HEAD moved).
- Derive, tagged corner lots: every household type (merchant, inn, row-house, cottage…) places its street range from the corner end (or the acute-tip setback) per Corner house; a thin or spiky end takes the nearest clear square rectangle ≥ 3.2 m deep (§6.6 short side ≥ 3 m) starting within 1 m of the end; wide lots put the main range at the corner, not centred.
- Decide the 33e agent's 100 m² "remnant is not a corner plot" floor: keep only if the doc's Corners merge rule makes it true; log in DECISIONS.
Done-check: typecheck rc 0; detlint rc 0; core derive tests green; pooled corner number ≥ 0.90 on town and walled-town (3 seeds, households.test); town s1, port-town s1 pass `gen()` (test/sweep.ts); culture re-pin (five town presets).
Out of scope: plot outlines; cut angles.

**Step 32b9 — Approach route along a river channel (open-town-1900 s18 INV-05).**  model: sonnet · parallel-ok: no · depends: Step 33f · Amendments 20, 22
Goal: no approach route runs along a water channel or ends in water; open-town-1900 s18 passes `gen()`.
Read: §6.3 (Approach routing); §6.4 (Crossings); §7.4 (INV-05)
Files: packages/layers/src/shared/approach.ts (route generation), src/shared/landfirst/wire.ts (`addAlong` guard), test/culture.test.ts (pins)
Evidence (32b8, 24bd5f6): open-town-1900 s18 INV-05 on edges `se1r`, `se1t`, `sea`: approach route 0 runs down the river channel (vertical line x = -155.84, y -56 to -10); its end node `snc` (-155.8,-26) lies in the water. `wire.ts` `addAlong` treats the wet stretch as a graze and `pushOut` throws the points to the far bank, leaving a 50 m hop with no crossing flag, while the real bridge `se1w` is a separate crossing edge.
Do:
- Routing: water cells cost as impassable except at a demanded crossing; a route never ends inside water.
- wire.ts: `addAlong` refuses (or snaps to the bank on the same side) a stretch whose end node is wet; never pushes points across the water.
Done-check: typecheck rc 0; detlint rc 0; open-town-1900 s18 passes `gen()` (test/sweep.ts; hand back if over 115 s); river-town s0–s2 and town s1, port-town s1 pass `gen()`; culture re-pin.
Out of scope: bridge counts (Bridges).

**Step 32b10 — Streets crossing without a junction and degree-5 junctions (reproduce with the tests' own checks).**  model: sonnet · parallel-ok: no · depends: Step 32b9 · Amendments 20, 27, 28
Goal: town.test planarity and streetnet degree checks pass on the seeds below; each cause fixed or named.
Read: §6.5.1 steps 3 (mains), 6 (Through cuts), 9 (Served pass); §13 (Street net)
Files: packages/layers/src/shared/landfirst/{mains,wire,split}.ts, src/shared/{graph,town}.ts (only where the cause is); test/culture.test.ts (pins)
Evidence (CI 48501569919 at 6f1f9e9; before 32b8's plaza-ring cut and 33a's square ends, so re-check on HEAD): town.test "town streets crossing without a junction" river-town s11, walled-town s12 (town s7 fixed by 32b8; port-town s12 earlier); streetnet.test "junction of degree 5" river-town s3 — 32b8 reported it "not reproduced" with its own probe of town-layer edges, while CI still fails it: **reproduce with the exact functions the tests call** (`assertPlanarTown` from town.test.ts; streetnet.test's degree check, imported or copied verbatim into the probe) on `gen(preset, seed)` from test/sweep.ts. Also check city s9 and s17 (degree 5; hand back the command if over 115 s).
Do:
- Reproduce each with the tests' checks; fix at the cause or name it.
Done-check: typecheck rc 0; detlint rc 0; river-town s3 and s11, walled-town s12 pass the tests' checks; town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: confluence-town s7 crossing count (parked).

**Step 33g — City s9 INV-T2 after the drawn esplanade.**  model: sonnet · parallel-ok: no · depends: Step 32b10 · Amendment 28
Goal: city s9 passes `gen()`; every castle's town-side perimeter (castle ∪ esplanade) is reached per INV-T2 on the castle presets.
Read: FR-34; §6.5.1 castle (Size); §7.4 (INV-T1, INV-T2)
Files: packages/layers/src/shared/landfirst/{reserves,mains}.ts, src/invariants/holes.ts (only where the cause is), test/culture.test.ts (pins)
Evidence (orchestrator probe at 755c015, `gen("city","s9")`): INV-T2 "castle town.0.m3: only 49% of its perimeter is within 20 m of the town". New since 33c (732922f: esplanade drawn 15–30 m, ring lane beyond it, INV-T2 measured from the castle ∪ esplanade outline; `measureCastles` skips stretches where two esplanade pieces meet and falls back to the footprint ring).
Do:
- Find which stretch is unreached (outline vs ring lane vs clipped esplanade pieces) on city s9 (generate takes ~150 s: one probe with `timeout 300`, or hand the command back); fix at the cause (ring lane closure, esplanade clipping, or the measure's outline), not by loosening INV-T2.
Done-check: typecheck rc 0; detlint rc 0; city s9 passes `gen()` (or the command handed back with the probe's output); walled-town s0–s2 and cityparams fx24 pass `gen()`; culture re-pin (five town presets).
Out of scope: castle size and siting.

**Step 33h — Reds from CI 48517070253 (at c64bd14: 32c1–33c).**  model: sonnet · parallel-ok: no · depends: Step 33g · Amendments 27, 28
Goal: the reds new in CI 48517070253 against CI 48501569919 (6f1f9e9) are fixed at their cause or named with one.
Read: §6.5.1 steps 5b, 6 (Choosing a cut: square ends, oversize last resort), 9 (Block conservation); §7.4 (INV-T1, INV-T3); §13 (Holes, Performance)
Files: packages/layers/src/shared/landfirst/{split,reserves,plots,calibrate}.ts, src/shared/town.ts (only where the cause is); test/landfirst.test.ts (only if a test is wrong); test/culture.test.ts (pins)
Evidence (CI 48517070253; re-check each on HEAD, which also has 33f, 32b9, 32b10, 33g):
- city s0 INV-T3 "lot town.0.l4or (436 m2 at 698, 31) is in no district" — turns city, civic, markets, spines, streetnet, wealth (city), households (city), landfirst red; landfirst "exercised … a citadel" probably falls with it. Suspects: 33a's square-end refusals leaving an unsplit cell, 33c's esplanade sizing of the castle reserve, 32c1's larger market reserves. City s0 generate ~150 s: one probe with `timeout 300` via `gen()` from test/sweep.ts, or hand the command back.
- landfirst.test "port-town s1: 2 last-resort cuts of 32" > max(1, 2%): the 33a cap; look at the two cells (cell shape, why no square-ended cut passes); fix the candidate search (e.g. directions square to the host street) rather than the cap.
- ring-city s3 INV-T1 empty disk 28.3 m at (-282,-394) in layer town (planned-lots, -network, -ring, -townscape red through it).
- landfirst-repair hit its 2 700 s deadline (was 2 587 s at 6f1f9e9, just under): report the per-case times on one case locally; a deadline hit is a finding, not to be raised.
Do:
- Reproduce each on HEAD; fix at the cause or name it.
Done-check: typecheck rc 0; detlint rc 0; city s0 and ring-city s3 pass `gen()` (or commands handed back with probe output); port-town s1 last-resort cuts ≤ 1; town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: wealth numbers (31a5); open/yard share (31d/31e); confluence-town s7 crossings (parked).

**Step 31b2i — Leftovers from CI 48501569919: gardens-only city block, quay warehouses, confluence hair tail.**  model: sonnet · parallel-ok: no · depends: Step 33h · Amendments 22, 23, 25
Goal: landfirst "only unbuildable gardens" green on city s0; port-town through plots with a warehouse ≥ 95% over 20 seeds; lots-sound confluence-town free of hair tails.
Read: §6.5.1 step 8 (Remainders, Waterfront); §6.6 (Waterfront, Unbuildable lots); §13 (Households port-town)
Files: packages/layers/src/shared/landfirst/plots.ts, packages/core/src/derive/buildings.ts (warehouse only), test/town.test.ts (print seeds), test/culture.test.ts (pins)
Evidence (CI 48501569919 at 6f1f9e9): landfirst.test "city s0: block town.0.brj is only unbuildable gardens" (b2u/b1n at earlier commits: persistent); town.test port-town waterfront "through plots with a warehouse (>= 95%): 12/14" (20 seeds; 4/6 at c64bd14; seeds not printed: make the test print them); lots-sound "confluence-town: 1 hair-tail lots" (20 seeds; at c64bd14: port-town 1, river-town 2 defects).
Do:
- Find the city s0 block (probe `gen("city","s0")`, hand back if over 115 s; the town presets first if the same shape shows there) and give its land to plots or a croft per §6.5.1 step 8.
- The two through plots without a warehouse: why the range does not fit; fix in the plot or the warehouse placement.
- The confluence hair tail: find the seed (print it), fix at its step.
- Mega-lot cap (33h, 728f9a2): a plot taking a whole deep-cell remainder (`owners.length < 2` branch in plots.ts) grew to 5 272 m² (ring-city s3 `town.0.l1dk`, shop-house); planned boulevards then demolish it whole and leave a 28 m INV-T1 hole. Cap what one plot takes from a remainder (above ~1 500 m² the rest becomes a croft if it fronts a street, else is split among back-touching plots per Remainders); report the largest household plot per preset.
Done-check: typecheck rc 0; detlint rc 0; the named cases pass (or handed back); town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: wealth (31a5); open/yard share (31d/31e).

**Step 31a5 — Wealth gap: hard asserts back, field tuned.**  model: sonnet · parallel-ok: no · depends: Step 31b2i · Amendments 24, 25
Goal: §13 Wealth's core/edge gap (≥ 0.3) and near-noxious gap (≤ median − 0.1) are hard asserts again and pass on town, walled-town, port-town (3 seeds).
Read: §6.5.5 (wealth, invariants); §6.5.8 (Wealth base, terms); §13 (Wealth)
Files: packages/layers/src/shared/landvalue/constants.ts (`LV_W0`, `LV_WA`, `LV_WC`, term weights), test/{wealth,landvalue,landvalue-town}.test.ts, test/culture.test.ts (pins)
Evidence (31a4, cf5d436): gap town 0.28/0.20/0.22, walled-town 0.28/0.22/0.36 (s0–s2); town s1 noxGap 0.08; 31a4 made both asserts report-only, which §13 does not allow. Deciles now 1.65–2.34 (pass); merchants/inns pooled pass at `RICH_SLOT_PCT` 0.25.
Do:
- Restore both asserts as hard (per seed, as §13 says).
- Tune `LV_W0`/`LV_WA`/`LV_WC` (§6.5.8: they serve the gap and deciles) and, if needed, the noxious A term weight, until gap and noxGap pass; keep deciles ≥ 1.5 and pooled merchant/inn shares in band (re-check them).
- Report per seed: gap, noxGap, deciles, merchant %, inn %.
- Also (CI 48501569919 at 6f1f9e9, wealth was 12/0 at eb9e8d4, now 3/6): port-town s0 "commercial lots in a town", frontage deciles 1.35 (core only 1.14); gradient port-town s1 0.68 vs 0.42, town s0 0.54 vs 0.25; city s4 top-decile median V 0.60 vs p90 0.60; city s9 rank 1–2 vs rank 3 0.05 over 64 blocks. The plot changes 31b2–33a moved them; tune the field per §6.5.8, not the asserts.
- Also from CI 48326444517: landvalue.test "hump: h(1)/h(LV_RING_V) is 0.90 at 1600" gives 0.935 (check the test still assumes 0.75; §6.5.8 says h(1) = LV_RING_V × (1 − drop)); landvalue.test A equality (town s1) still asserts 1e-9: use §13's 0.015; landvalue-town city s0 "rank 1 beyond 0.6 R_core 6.2%" (all rank 1 must lie within): report the cause, tune the field if local, else hand back (§6.5.1 step 8: shares are fixed, tune the field).
Done-check: typecheck rc 0; detlint rc 0; wealth.test town, walled-town, port-town (3 seeds, one preset per call) green; culture re-pin.
Out of scope: plots, buildings; `RICH_SLOT_PCT` (0.25 accepted) unless the shares leave the band.

**Step 31c — Built depth per rank.**  model: sonnet · parallel-ok: no · depends: Step 31a5 · Amendment 25
Goal: household buildings reach the rank's built depth with table-width wings, a 15 m total cap and
aspect ≤ 4; the per-rank cover constants are gone.
Read: §6.6 (Households: Street range, Rear wing, Shapes, Types, Built depth per rank, Built cover, Shape rule); §13 (Built cover, Households wings, built depth)
Files: packages/core/src/derive/{households,buildings,rules}.ts, test/{households,built-cover}.test.ts (built-depth numbers), test/culture.test.ts (pins)
Do:
- Remove `COVER` and the 1.6× wing widening; draw built depth per rank from the building stream; wing length = built depth − range depth, capped at `BUILT_DEPTH_CAP_M` 15 (merchant, inn: table) and 0.66 D; aspect ≤ 4 except named long types.
- Report built cover (core, suburb) per preset at 5 seeds. If below 35%, do not touch built depths: report it with median D (31d adds back courts; 31b owns D).
Done-check: typecheck rc 0; detlint rc 0; core derive unit tests green; households built depth and wing numbers on town, walled-town (3 seeds); built-cover numbers reported (town, walled-town, city command handed back); culture re-pin.
Out of scope: back courts (31d); plot geometry (31b).

**Step 31d — Back courts.**  model: sonnet · parallel-ok: no · depends: Step 31c · Amendment 25
Goal: eligible rank 1–3 plots get era-scaled back courts with a back range and access passage.
Read: §6.5.5 (Back courts); §6.6 (Tail, Back court, pend, gap passage, Shape rule, Properties); §8.1 (tags); §13 (Households back courts, exercised)
Files: packages/layers/src/shared/landfirst/plots.ts (or where household tags are written), packages/core/src/derive/{households,buildings}.ts, test/households.test.ts, test/culture.test.ts (pins)
Do:
- Layers: tag `backcourt=1` per §6.5.5 (stream `[seed, layer, "backcourt", plotId]`, p(era.to)).
- Core: back range, court ≥ 4 m, pend (rank 1–2) or foot gap (rank 3); fallback keeps the open tail, counted.
- Test: share within ±5 points of p(era.to); exercised on a preset with era.to ≥ 1600 (or a `town` request with era.to 1700).
- Report built cover per preset at 5 seeds after the change.
Done-check: typecheck rc 0; detlint rc 0; households back-court case green (town era 1700, 3 seeds); town s1 validates clean; culture re-pin.
Out of scope: built depth (31c); widths/depths (31b).

**Step 31e — §13 Households numbers become hard asserts.**  model: sonnet · parallel-ok: no · depends: Step 31d · Amendments 25, 28
Goal: every §13 Households number is asserted (not todo) with the Amendment 25 definitions.
Read: §13 (Households, Built cover); §6.6 (`rectLike` via Shapes); §6.5.1 step 8 (Plot widths, Depth)
Files: packages/layers/test/{households,built-cover}.test.ts, packages/layers/scripts/sweep.ts (only if a new case needs wiring)
Do:
- Rewrite the "§13 numbers" case per §13 (widths by rank, depth by rank, yard quantity, frontage incl. own passage, wings over rectLike plots, built depth, aspect, back courts) and make it hard. The corner number uses the Amendment 28 measure (along the owner frontage; 33b wrote it).
- Run per preset (town, walled-town, port-town; 3 seeds each locally; city handed back). A miss is reported with its numbers, not relaxed.
Done-check: typecheck rc 0; households.test town, walled-town, port-town green at 3 seeds; built-cover town, walled-town green.
Out of scope: generator changes (report misses to the orchestrator).

**Step 33i — Reds from CI 48541648004 (at f3ec0ce: through 31b2i).**  model: sonnet · parallel-ok: no · depends: Step 31e · Amendments 19, 27, 28
Goal: the correctness reds below are fixed at their cause or named; probe with `gen(preset, seed)` from test/sweep.ts on HEAD (31a5 tests, 31c, 31d landed after this sweep).
Read: §6.5.1 steps 5b, 7 (Holes rule), 8 (Remainders); §6.5.4; §6.5.8 (equality); §7.4 (INV-T1, INV-T2); §13 (Markets, Land value)
Files: packages/layers/src/shared/landfirst/{plots,reserves,sites}.ts, src/invariants/holes.ts, src/shared/landvalue/*.ts (only where the cause is); test/culture.test.ts (pins)
Evidence (CI 48541648004):
- INV-T1 empty disks: ring-city s0 32.0 m at (391,840) (planned-* red through it); river-town s8 32.2 m at (197,10) (town, spines). Suspect 31b2i's remainder cap (a capped remainder with no compact neighbour becomes a yard: is it labelled, and is it inside the outline?).
- cityparams fx24 INV-T2 "castle town.0.m2: only 47%" (it passed at 33c/33g; 33g's measure has a thin margin: the footprint's free sides are mostly unreached). Find which sides; fix the reach (ring lane closure / mains to the castle) rather than the measure.
- markets.test city s17 "area 592" < 600: 32c1's draw reaches 600 but the reserved polygon comes out ~3% under target; make the polygon hit at least the band floor (draw ≥ 620 or grow to the floor).
- landvalue.test "max |ΔC| 8.7e-5 over 1454 points" (C must be exact, 1e-9): new since 209a4aa; find which source moved between generation and `landValueFromModel` (33h's district fallback? 31b2i's through-plot reclassification removing a `back` quay source?).
Do:
- Reproduce each (city/ring-city > 115 s: hand back the command with probe output); fix at the cause.
Done-check: typecheck rc 0; detlint rc 0; river-town s8 and fx24 pass `gen()`; landvalue.test town case green; town s1, port-town s1 pass `gen()`; culture re-pin (five town presets).
Out of scope: city performance (Alexey checkpoint); baroque-residenz s4 planned street (M3a, parked); wealth (31a5, blocked on Alexey).

**Step 31f — 20-seed sweeps and gallery cp7.**  orchestrator (no agent): push; CI 20-seed sweep
(`sweep.yml`, seeds 20) and background watch; compare reds with CI 48283120534 (expected to clear:
rank bands, A equality, households §13, built-cover walled-town, wealth deciles/merchant; parked:
port-town s8 dead end, city s17 degree-5, M3a); gallery (`gallery.yml`, set m2, seeds s0,s1,s2)
for Alexey's review (checkpoint cp7).

### Wave: burgage module (amendment 37)

Ran in parallel with the skeleton spike cards (closed by amendment 41). No preset wiring, no pins. The cogrowth spike is closed (CP-A-cogrowth killed 2026-12-16). The current spike is spikes/M2/society/SPIKE.md (amendment 48).

**Step 34a — StreetInput, demand rank and frontage runs.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: — · Amendment 37
Goal: `burgage()` exists with the §6.5.9 contract and returns fronted runs ranked from the market, market frontage first.
Read: §6.5.9; SPIKE.md B1 section; spikes/M2/oracle/b1.ts (frontage and rank parts); spikes/M2/oracle/s1_adapter.ts
Files: packages/layers/src/shared/burgage/{input.ts,frontage.ts}, packages/layers/src/tuning.ts, packages/layers/test/burgage.test.ts
Do:
- Types and `burgage()` per §6.5.9 (plots and buildings empty until 34b). Rank 0 for `market` edges, ranks 1–4 by settlement-relative graph distance.
- Test fixture: a test-side adapter from `gen(preset, seed)` (test/sweep.ts) to StreetInput, per §6.5.9 mapping (plaza → market). Fronted runs per rank and class, from B1's constants.
- burgage.test: town, walled-town, river-town s0–s2: all four ranks present; marketFrontM > 0; rank breaks within ±15% of B1's on a fixture of exemplar size (report the size used); same input → identical JSON.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; `npm test` for packages/layers has no new reds (no pins move).
Out of scope: plots and buildings (34b); era (34c); preset wiring.

**Step 34b — Plots and buildings.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: Step 34a · Amendment 37
Goal: B1's plots and buildings in product code, at B1's (recessive/OSM) calibration, at settlement scale.
Read: §6.5.9; SPIKE.md B1; spikes/M2/oracle/b1.ts (plots, buildings); out/B0/targets.json (the keys b1.ts reads)
Files: packages/layers/src/shared/burgage/{plots.ts,buildings.ts}, packages/layers/src/tuning.ts, packages/layers/test/burgage.test.ts
Do:
- Strips, amalgamation, main plus rear range, backland, footprint quantiles, per B1. Occupancy is local (per block or tile), never one raster over the settlement.
- burgage.test: hard validity (§6.5.9) 0 violations on the 34a fixtures; footprint p10/p50/p90 within B1's S1 band (key.json values); buildings exist on every rank 0–3 (assert counts > 0).
- Report generate time for burgage() on city s0 and town s0 (fixture), and built cover per preset.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; burgage() on city s0 ≤ 5 s.
Out of scope: era phases (34c).

**Step 34c — Era phases.**  model: sonnet · parallel-ok: yes (with O2 spike cards) · depends: Step 34b · Amendment 37
Goal: built cover follows the burgage cycle by era.to and rank (§6.5.9 Era phases), at the starting constants.
Read: §6.5.9 (Era phases); docs/research/burgage-cycle-density.md (Table per phase)
Files: packages/layers/src/shared/burgage/{density.ts,buildings.ts}, packages/layers/src/tuning.ts (`BURGAGE_Y1/Y2/Y3/DR`), packages/layers/test/burgage.test.ts
Do:
- phase(era.to, rank) and per-phase backland, rear-range and infill rates. Recessive = 34b's calibration.
- burgage.test: the §6.5.9 era invariants on town s0 at era.to 1250, 1600, 1850, 1930 (cover non-decreasing to Y3; no rank 3–4 backland at 1250; recessive ≥ the 34b band); each phase is exercised (assert a plot of each phase exists).
- Report mean plot cover per phase and rank on town s0.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green.
Out of scope: tuning by eye (CP-G-M2-era); preset wiring.

**Step 34d — Market frame fronted.**  model: sonnet · parallel-ok: yes (with skeleton spike cards) · depends: Step 34c · Amendment 40
Goal: rank 0 (market edges) is always fronted with buildings, as §6.5.9 requires; G-era showed a bare
market frame in every era.
Read: §6.5.9; spikes/M2/oracle/out/G-era/FINDINGS.md; packages/layers/src/shared/burgage/{frontage.ts,plots.ts}
Files: packages/layers/src/shared/burgage/{frontage.ts,plots.ts}, packages/layers/test/burgage.test.ts, spikes/M2/oracle/era_sheet.ts (only if its adapter drops the market edges)
Do:
- Find why the G-era inputs give no market-front buildings while the 34a fixtures pass (suspects:
  market edges rejected against the reserved market polygon; era_sheet's adapter not emitting
  `market` edges). Fix the cause, not the test.
- burgage.test: on the G-era inputs (town s0, walled-town s0) at all four eras, every market edge
  side facing non-reserved land has front buildings; marketFrontM > 0 and buildings with rank 0 > 0.
Done-check: typecheck rc 0; detlint rc 0; burgage.test green; G-era sheet re-rendered shows a built
market frame (one image).
Reports: market front length and rank-0 building count per era, before/after; the cause found.

**Step 34e — Era-dated streets in StreetInput.**  model: sonnet · parallel-ok: yes (with skeleton spike cards; not with 34d) · depends: Step 34d · Amendment 40
Goal: burgage() honours `since`/`until` on edges (§6.5.9 Era-dated streets).
Read: §6.5.9; packages/layers/src/shared/burgage/{input.ts,frontage.ts,density.ts}
Files: packages/layers/src/shared/burgage/{input.ts,frontage.ts,density.ts}, packages/layers/test/burgage.test.ts
Do:
- Optional fields on edges; filter at era.to; a plot's phase is computed from max(its date by rank,
  its edge's since).
- burgage.test: a fixture with edges at since 1200/1500/1800 and one with until 1850: edge counts
  and plot counts per era match the rule; no plot on a non-existing edge; no fields → identical JSON
  to before (byte-equal on the 34a fixtures).
Done-check: typecheck rc 0; detlint rc 0; burgage.test green.
Reports: plots per era on the fixture.

K2 is dropped (amendment 41). Y3 ran; CP-A-cogrowth killed the cogrowth route (amendment 48).

**Wave outline (not dispatched): wire the burgage module.** After CP-A-sim2 (amendment 48), the street source is known. Then the burgage module replaces §6.5.1's plot steps in the
organic presets, its result replaces lots, households and buildings, M3a's Section 0 plot
contract is updated, the old plot cards (parked 31a5–33h) are retired, and golden outputs are
re-pinned once.

### Wave: society simulation, stage 1 (amendment 48)

The cards and the checkpoint live in spikes/M2/society/SPIKE.md: S-R1 and S-R2 (research), S-REF
(historic reference maps), S0 (harness, cadastre, routes), S0b (routes before fields, fix, 2026-12-17), S1 (society loop), S2 (era board, one tuning round), S3 (diagnosis: constants or
architecture, amendment 49) → **CP-A-sim1** (automatic gate, amendment 49; failed at S3). Wave 2 (amendments 50, 51): S4, S-DEM,
S5, S6a, S6a2, S6a3, S-R3, S6b1, S6b1b, S6b2, S7, S7b, S8a, S8b → CP-A-sim1 v2 (failed) → S9a, S9b1, S9b2, S9c, S9e, S9d → CP-A-sim1 v3 (failed) → S-R4 ∥ S10a, S10b, S10c, S10d1, S10d2, S10e1, S10e2, S10f, S10g, S10h, S10i → **CP-A-sim1 v4** (fail → S10j1–S10j4 ablation → strategy review). S-R1, S-R2, S-REF and S0 may run in parallel; S1 waits for
S0b, S-R1 and S-R2; S2 waits for S1 and S-REF. Stages 2–4 are a wave outline there.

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

## Section 13 — Success Criteria

**Concrete**
- `npm ci && npm run check` passes on Node 22.23.5 and 26 (all M1 tests plus the M2 tests).
- Seed sweep: every preset × seeds `s0…s19` generates with zero violations, and every per-preset
  kind assertion (Steps 9–10, 12) holds.
- For the same input, the output hash is identical on Node 22 and 26 (asserted for one seed of every
  preset).
- Lot-count accuracy: within ±10% of the size-model target for every sweep run.
- Built cover [Amendments 12, 21, 23]: §6.6's ranges (core 35–50%, suburb 20–35%) hold (5 seeds of `town`, `walled-town`, `city`); [Amendment 37] Cover is era-dependent (§6.5.9 Era phases). The 35–50% / 20–35% ranges apply to the old plot pass only. The burgage module has no hard cover assert until CP-G-M2-era fixes the phase constants by eye.
  INV-L3 holds in every sweep run. The test asserts it measured ≥ 1 core district.
- Holes [Amendment 19]: INV-T1 holds on every town preset × s0…s19 (registered, so every sweep
  checks it); the test also reports the largest empty disk per seed and asserts it measured ≥ 1
  town outline per preset.
- Shape [Amendments 1, 2; all thresholds VERIFY]: core compactness = area of the union of core lots
  ÷ area of their convex hull; overall compactness = the same over all formal lots (informal/shanty
  lots excluded). Over a sweep:

  | Presets | Core median | Overall median | Per-seed floor (core / overall) |
  |---|---|---|---|
  | towns (town, river-town, walled-town, port-town) | ≥ 0.80 | ≥ 0.60 | 0.65 / 0.55 |
  | city | ≥ 0.70 | ≥ 0.60 | 0.5 / 0.5 |

  Per-seed floors and sweep medians apply to every major bank: a bank (side of every river) holding ≥ MAJOR_BANK_SHARE = 20% of the measured lots' area (core lots for core compactness, formal lots for overall). Smaller banks are recorded only. The castle counts toward the core of its own bank only. [Amendment 16] Suburb
  lots ≤ 12% of lots; each arm ≤ 0.55 × nominal R_core + 40 m (generation caps it at 0.5 × R_core).
  Cluster-village knot compactness ≥ 0.60 per seed; no generated 3+ road fan with all angular gaps within ±15° of equal; no
  village green or pond whose outline fits a circle or two arcs within 2% RMS.
- Every requested water feature is present, or generation is refused with a message naming it. Both
  are asserted.
- `planFromCityParams` + `planSettlement` + `generate` succeed for all 40 fixtures.
- [Amendment 4; thresholds VERIFY] Culture: the culture refactor alone (Step 17a) leaves every
  preset's output hash unchanged; an unknown culture is refused naming the known ones.
- Wealth [Amendment 24] (towns and city, 20 seeds; each number reported per seed):
  - core/edge gap ≥ 0.3 and frontage deciles ≥ 1.5 (§6.5.5);
  - in blocks with both, mean wealth of rank 1–2 plots ≥ that of rank 3 plots + 0.05;
  - mean wealth of plots within 150 m of a noxious site ≤ the layer median − 0.1, asserting it
    exercised a noxious site;
  - when `era.to` ≥ 1750, the median V of the top wealth decile is below the 90th percentile of V
    over all plots;
  - merchant houses 3–8% and inns 1.5–5% of town households, pooled over the run's seeds per preset
    (3 in the test, 20 in the sweep); each seed's share is reported, not asserted (Alexey 2026-12-09);
  - the city has ≥ 1 courtyard house.
- Land value [Amendment 24] (`town`, `river-town`, `port-town`, `city`; 3 seeds in the test, 20
  in the sweep):
  - `landValueFromModel` equals the generation field at every plot frontage point: |ΔC| ≤ 1e-9,
      |ΔA| ≤ 0.015 (Alexey 2026-12-09; A's periphery term reads the model's outline, which differs
      from the pre-plot outline by quantisation and the closed wall chain; W moves ≤ 0.005);
  - rank shares per §6.5.1 step 8 (rank 1 14% ± 3 and rank 4 17% ± 3 points of frontage length
      inside the outline; all rank 1 within 0.6 R_core of its source; ≥ 80% of rank 4 beyond
      0.6 R_core);
  - attractor types exercised: `market-main` and `gate` everywhere, `bridgehead` (river-town),
    `quay`, `quay-head` and `customhouse` (port-town), `exchange` and `market-secondary` (city),
    ≥ 1 noxious type (river-town, city);
  - field build and evaluation take ≤ 5% of town s0 generation time.
- Households [Amendment 23] (`town`, `walled-town`, `port-town`, `city`; 5 seeds in the test, 20 in
  the sweep):
  - plot widths per §6.5.1 step 8: median by rank (1: 6–7.5, 2: 5.5–7.5, 3–4: 4.5–6 m) and
    ≥ 95% of non-amalgamated, non-corner formal plots 4–12 m; every household's plot width within
    its type's frontage range (§6.5.1 step 8, Type fits frontage) or counted as a fallback (≤ 5%);
  - quantity: the area of `yard` and `open` lots without a landmark inside core blocks (g < 0.6),
    unbuildable gardens included, ÷ core lot area ≤ 1%. Open plot tails and courts are part of
    their plots and do not count [Amendment 25];
  - median core plot depth 20–30 m; medians by rank within §6.5.1 step 8's bands (rank 1 30–45,
    rank 2 25–40, ranks 3–4 15–30 m), reported per rank;
  - largest fan angle between a plot's sides ≤ 15°;
  - built frontage ≥ 90% on every rank 1–3 street: the share of frontage within 0.8 m of a building
    of the fronting plot, or across that plot's own gap passage (a passage is part of the plot,
    BR §3) [Amendment 25];
  - rear wings on ≥ 85% of wing-eligible plots (type has a wing, the plot passes `rectLike`
    (§6.6, Step 30j), F ≥ 4.5 m, the rank's built depth exceeds the type's range depth by ≥ 3 m,
    and depth for ≥ 3.4 m of wing under the 0.66 D cap) [Amendment 25];
  - median built depth (range + wing, along v) per rank within §6.6's bands; no wing wider than
    its type's table width; aspect ≤ 4 except named long types [Amendment 25];
  - back-court share per §6.5.5 (±5 points of p(era.to)), and every `backcourt=1` plot either has
    a back range with its access passage or is counted as a fallback [Amendment 25];
  - ≥ 90% of rank 1–3 corner plots have a building whose front reaches the corner end of the
    owner frontage within 1 m, measured along that frontage from the acute-tip setback point
    as §6.6 Corner house defines it (including the 3 m square-fit offset) [Amendment 28]; pooled over the run's seeds per preset (each seed reported),
    since a seed has only ~20 corners (Alexey 2026-12-11);
  - every footprint is a rectangle or an L/T of rectangles, or a ≤ 10° taper on a curved frontage;
  - every informal plot touches a street or path;
  - port-town: ≥ 1 through plot with a warehouse and ≥ 1 wharf merchant house.

  The test reports each number per seed and asserts it exercised corner, amalgamated, through,
  shallow-retyped and back-court plots (back courts on at least one preset with era.to ≥ 1600; if
  no M2 preset has one, the test sets era.to 1700 on a `town` request) [Amendment 25].
- Markets [Amendment 27]: city (P 40 000) has 6 markets including a `fish` market; town (P 4 000)
  has 1; the plaza area is within ±10% of clamp(0.9·P, 1 500, 12 000) m²; every secondary market
  is 600–3 000 m² and 40–420 m from the main market.
- Civic: city has townhall, guildhall, bishops-palace, hospital, almshouse; port-town has a
  customhouse; a town with `mint: true` has a mint, one with `capital: true, mint: false` none; no
  rule fires below its population or without its precondition.
- Spines [Amendment 5] (20 seeds; town, river-town, walled-town, city): from
  each bridge's far bridgehead and from the citadel's anchor, a path of `street`-class-or-wider
  edges (plus the bridge) reaches the main market. The test counts bridge spines and citadel
  spines over all seeds and fails if either count is 0.
- Served streets and bridges [Amendments 7, 8] (20 seeds; town, river-town, walled-town,
  confluence-town, port-town, city): every non-approach street edge is touched
  by a kept lot with buildings or carries a landmark [Amendment 9], or is a logged connectivity exception, with fewer than 1% of
  edges as exceptions. Every non-approach bridge has a lot within 120 m of both bridgeheads. The test
  counts bridges checked and fails if the count is 0.
- Bridges [Amendment 8] (20 seeds, all river presets, villages included). Every major crossing
  carries a `demand` tag. Every demand ends as exactly one bridge, ford, ferry or pontoon. Bridge
  spacing holds. No town has more bridges than its budget allows. Calibration setups with fixed
  water and population (York-like: P 11 000, medium river, one road → 1 bridge; Norwich-like:
  P 15 000, small river straddled → 4–6; Durham-like: two routes 1.5 km apart → 2; Cologne-like:
  great river, P 40 000, no trunk road → 0 bridges, a ferry) give those counts. The test asserts
  which demand kinds were exercised.

**Performance** (median of 5 on the dev machine, Node 26; all [OVERRIDE IF NEEDED])
- hamlet < 300 ms; village (P 300) < 1 s; town (P 4 000) < 4 s; city (P 40 000) < 25 s.
  [2026-11-20, Alexey: cities relaxed from 20 s after the townscape features; measured city median 22.6 s at load 0.4–1.5, i3-4370]
- P 150 000 (streets) < 90 s and peak RSS < 2 GB, otherwise `ORGANIC_MAX_POPULATION` is lowered to
  the largest size that meets it, with the number reported. [Amendment 3: measured, lowered to 80 000.]
- Ctrl+C during a city generate exits within 1 s.

**Behavioural**
- Alexey accepts the CP-M2a and CP-M2b galleries as recognisably a medieval town, a walled town, a
  river town, a port and the five village forms. This is his call, relayed by the orchestrator.
- An edit made on an M2 town survives a no-new-seed regenerate as `replayed`, and a reseed gives
  rebinding that looks sensible: renamed landmarks stay with the nearest comparable landmark.
- No test passes vacuously. Every sweep asserts the entity kinds it exercises.

**Street net** [Amendment 20] (town presets and city, sweep): no junction of degree ≥ 5; the sweep median of the share of junctions with an angle under 60° ≤ 10% (soft goal, tested); at most 5 main streets end on the main plaza; no path or track outside the town outline ends on nothing (it ends at a village or farm lot) [Amendment 22]. Alexey accepts the land-first gallery (city s2 v2 of the spike was "perfect").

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
training probably doesn't have accurately?" If yes, search once. If no, don't.
