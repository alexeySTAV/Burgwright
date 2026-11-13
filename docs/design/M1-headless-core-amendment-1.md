---
skill: design-doc-amender
applies-to: "M1-headless-core.md"
date: "2026-11-14"
caller-mode: "human"
change-count: 8
cross-cutting-count: 6
contradictions-found: 2
contradictions-resolved: 2
open-questions-count: 0
ready-to-apply: true
---

# M1 Headless Core — Amendment 1

Sources:
- The M1 implementation report of 2026-11-14 (open questions 1–3, 6 and 7, plus the spec gaps it
  worked around).
- The M2 interview (river crossings and quays).
- Alexey's decisions of 2026-11-14 on regenerate determinism, the water id prefix and ferry
  connectivity.

**Schema version policy for this amendment.** No Burgwright file exists outside the test suite, so
these shape changes are made to schema **v1 in place**: there is no v1→v2 migration and FR-09 is
unchanged. Test fixtures and golden hashes that change as a result are regenerated in the same
commit. From the first public release on, every shape change needs a migration.

## 1. Change Set

```
[C1] CROSS-CUTTING / changed invariant — a layer's random streams no longer depend on its
     generation counter, so regenerating with the same seed and the same lower layers reproduces
     the same layout. "Replayed" is redefined in terms of locators instead of ids.
[C2] CROSS-CUTTING / changed data contract — the water id prefix changes from `w` to `wa`, so that
     no prefix is the start of another (it collided with the wall prefix `wl`).
[C3] CROSS-CUTTING / changed invariant — INV-06 measures frontage from the carriageway edge.
[C4] CROSS-CUTTING / changed data contract — ChangeSummary and Invalidation can express changes to
     settlement-level fields.
[C5] CROSS-CUTTING / changed data contract — deriveBuildings takes an optional logger.
[C6] PURELY-ADDITIVE — writes into the doc the API the implementation added where the spec was
     silent: the Registries shape, BuildingShape, the StrategyError fields, Draft.flag and
     Draft.setName, SessionOptions.signal, and refusals without an opIndex.
[C7] CROSS-CUTTING / new entity kind — water crossings become bridge, ford or ferry. The
     `crossing` field replaces `bridge`, and a new node type `landing` is added.
[C8] CROSS-CUTTING / new entity kind — new street class `quay`.
```

## 2. Patches

#### [C1] Regenerate determinism

**§3 FR-12**
Replace:
> Layer strategies receive streams rooted at `[layerId, generation]`.

With:
> Layer strategies receive streams rooted at `[settlementSeed, layer.seedKey]` (§7.1.4). The
> generation counter is deliberately **not** part of the root. Regenerating a layer without a new
> seed, over unchanged lower layers, reproduces the same layout under new ids.

**§2 item 7** — append:
> Regenerating without a new seed, over unchanged lower layers, reproduces the same layout, so every
> edit comes back as replayed.

**§7.1.4 step 3**
Replace:
> `[settlementSeed, layer.seedKey, layer.generation]`. `layer.seedKey` is the layer's own `seed` if
> set, otherwise its id.

With:
> `[settlementSeed, layer.seedKey]`. `layer.seedKey` is the layer's own `seed` if set, otherwise its
> id. The generation counter is part of the layer's **ids** (§8.3) but **not** of its random streams.

**§7.1.4 step 4, third bullet**
Replace:
> Success means it is **replayed**, or
>      **rebound** if any target id changed.

With:
> Success means the edit is **replayed** if, for every target, either the original id still exists
> (edit-created entities) or the resolved entity's current locator equals the recorded locator
> exactly (same kind, layer, `at`, `name` and `class`). Otherwise the edit is **rebound**.

**§7.1.4 step 5**
Replace:
> Rebound edits get their targets and locators rewritten.

With:
> Every surviving edit's target ids are rewritten to the resolved ids. Rebound edits also get their
> locators rewritten.

**§7.3 LayerContext comment**
Replace:
> `// rooted at [settlementSeed, layer.seedKey, generation]`

With:
> `// rooted at [settlementSeed, layer.seedKey]`

**§10 Step 12 deliverable (a)**
Replace:
> (a) regenerating with the same seed replays every edit as `replayed`;

With:
> (a) regenerating with no new seed over unchanged lower layers reproduces the layer's entities
> (equal apart from the generation part of their ids) and reports every edit as `replayed`;

#### [C2] Water id prefix

**§8.3 Prefixes**
Replace:
> Prefixes: `w` water,

With:
> Prefixes: `wa` water,

Then append to that bullet:
> No prefix is the start of another prefix. The validator refuses an id whose prefix does not match
> its kind. Allocators need no special cases, so the allocator workaround of 2026-11-14 is removed.

#### [C3] INV-06

**§7.5 INV-06**
Replace:
> Every lot's `frontage` edge has a segment within 1.0 m of the lot's boundary [OVERRIDE IF NEEDED].

With:
> Every lot's boundary comes within `FRONTAGE_TOLERANCE_M` (1.0 m [VERIFY]) of the carriageway edge
> of its `frontage` street edge. The carriageway edge is the edge's `path` offset by `widthM / 2`; in
> practice, some lot-boundary point lies within `widthM / 2 + FRONTAGE_TOLERANCE_M` of the path.

#### [C4] Settlement-level changes

**§7.1.2 ChangeSummary** — add the field:
> `settlement: string[];                  // changed top-level fields, e.g. ["name"]; sorted`

**§7.1.2 Invalidation**
Replace:
> `interface Invalidation { kinds: EntityKind[]; layers: LayerId[]; bbox: Rect | null }`

With:
> `interface Invalidation { kinds: EntityKind[]; layers: LayerId[]; settlement: string[]; bbox: Rect | null }`

**§3 FR-29**
Replace:
> `invalidates` summary (kinds, layers, bbox)

With:
> `invalidates` summary (kinds, layers, settlement fields, bbox)

#### [C5] deriveBuildings logger

**§7.4**
Replace:
> `function deriveBuildings(model: ReadonlyModel, lotId: Id): BuildingShape[];`

With:
> `function deriveBuildings(model: ReadonlyModel, lotId: Id, opts?: { logger?: Logger }): BuildingShape[];`

**§4 row "Building derivation", Stub approach**
Replace:
> logs one WARNING per process:

With:
> logs one WARNING per process through `opts.logger`, which defaults to the library's no-op logger
> (§9a). The CLI and the app pass their own logger. The warning reads:

#### [C6] Additive API, written into the doc (insertions)

**§7.1.1, after the `Draft` paragraph** — insert:
> `Draft` also has `flag(f: Flag)`, which lets an op report a side effect it caused, and
> `setName(name: string)`, which changes the settlement name and is recorded in
> `ChangeSummary.settlement`.

**§7.1.2 SessionOptions**
Replace:
> `interface SessionOptions { logger?: Logger; registries?: Registries }`

With:
> `interface SessionOptions { logger?: Logger; registries?: Registries; signal?: AbortSignal }`

Also add: `openSession` clones its input, so the caller's object is never mutated. A batch holds
1–1000 ops.

**§7.1.2 Refusal** — append after the RefusalCode type:
> `opIndex` is present on every refusal caused by a specific op. Batch-level refusals
> (`stale-proposal`, `nothing-to-undo`, `nothing-to-redo`, and an empty or oversized batch reported
> as `invalid-params`) have none.

**§10 Step 11 deliverable**
Replace:
> Every refusal has a code and an opIndex.

With:
> Every refusal has a code, and every op-level refusal has an opIndex.

**§7.3** — insert after the `registerPreset` line:
```ts
interface Registries {
  strategies: Map<string, LayerStrategy>; presets: Map<string, Preset>;
  operations: Map<string, OperationDef>; invariants: Map<string, Invariant>;
  migrations: MigrationRegistry;
}
function createRegistries(): Registries;     // empty, for isolated tests
const defaultRegistries: Registries;         // what the register* functions write to
class StrategyError extends Error { code: string; strategy: string; entity?: { kind: EntityKind; id: Id } }
```

**§7.4** — insert before `deriveBuildings`:
```ts
interface BuildingShape { lot: Id; footprint: Polygon; storeys?: number; use?: string; id?: Id /* set for stored buildings */ }
```
`deriveBuildings` returns `[]` for an unknown or demolished lot.

#### [C7] Water crossings: bridge, ford, ferry

**§8.4 StreetEdge**
Replace:
> `widthM: number`; `bridge?: { over: Id }`

With:
> `widthM: number`; `crossing?: Crossing`

**§8.4 RailEdge**
Replace:
> `path: Polyline`; `bridge?: { over: Id }`

With:
> `path: Polyline`; `crossing?: Crossing` (in v1 the validator accepts only `type: "bridge"` on rail
> edges; M3 may widen this, for example to train ferries)

**§8.4** — insert after the table:
```ts
interface Crossing { type: "bridge" | "ford" | "ferry"; over: Id /* water body */ }
```
> A **ford** may only cross a `river` and must have `widthM` ≥ 2. A **ferry** may cross any water
> type, and its `path` is the ferry route. A **bridge** may cross any water type. An edge with no
> `crossing` never enters water.

**§8.4 StreetNode**
Replace:
> `"junction" \| "end" \| "gate" \| "bridgeHead" \| "frameEdge"`

With:
> `"junction" \| "end" \| "gate" \| "bridgeHead" \| "landing" \| "frameEdge"` (`landing` marks the
> bank end of a ford or ferry)

**§7.5 INV-05**
Replace:
> No lot, building, landmark point or street edge (except bridge edges) intersects a water body's
> area. Bridge edges cross exactly the water body named in `bridge.over`.

With:
> No lot, building, landmark point, street edge or rail edge enters the **interior** of a water body's
> area; touching the boundary is allowed, which is how quays and banks work. The exception is an edge
> with a `crossing`: it may enter exactly the water body named in `crossing.over` and no other, and
> its crossing type must be one that water type allows (§8.4).

**§7.5 INV-07**
Replace:
> The non-demolished street graph is connected.

With:
> The non-demolished street graph is connected. Edges of every crossing type, ferries included, count
> as connections.

#### [C8] Street class `quay`

**§8.4 StreetEdge `class`**
Replace:
> `"path" \| "lane" \| "street" \| "avenue" \| "boulevard" \| "highway"`

With:
> `"path" \| "lane" \| "street" \| "avenue" \| "boulevard" \| "highway" \| "quay"` (`quay` is a
> waterside street running along a bank; lots may front it like any street, and it never carries a
> `crossing`)

## 3. Impact Table

#### [C1] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §3 FR-12 stream root | UPDATE | patched; it also disagreed with §7.1.4 before (it said `layerId`, not `seedKey`) |
| §2 item 7 | UPDATE | patched, to state the same-seed guarantee |
| §7.1.4 step 2 (`generation += 1`) | UNAFFECTED | generation still increments, and it still feeds ids |
| §7.1.4 step 3 | UPDATE | patched |
| §7.1.4 step 4 replayed/rebound definition | UPDATE | patched to locator equality, because ids always change |
| §7.1.4 step 5 log rewrite | UPDATE | patched: every surviving edit's ids change, not only rebound ones |
| §7.3 LayerContext.rng comment | UPDATE | patched |
| §8.3 generated ids include generation | UNAFFECTED | kept on purpose, so a stale id still cannot bind silently |
| §8.6 locator capture before the op | UNAFFECTED | the pre-op capture is what makes locator equality hold on a same-seed replay; a chain (move, then rename) replays in seq order on the draft, so the later edit's locator matches the moved entity |
| §8.6 rebinding rule / REBIND_TOLERANCE_M | UNAFFECTED | rebinding is still used for different seeds and changed lower layers; equality is only the replayed test |
| §6.1 CP1 point 3 | UNAFFECTED | uses a new seed; the classification wording still holds |
| §10 Step 12 (a) | UPDATE | patched |
| §13 determinism criteria | UNAFFECTED | concern `generate`, which keeps generation 0 |
| §8.5 deriveBuildings stream `[seed,"buildings",lotId]` | UNAFFECTED | already keyed by lot id, and lot ids change with generation, so derived buildings change with the layer, as before |
| CLI golden hash (CI determinism step) | UNAFFECTED | `generate` streams at generation 0 were `[seed, seedKey, 0]` and become `[seed, seedKey]`, so the hash changes once; the CI step compares two runs, not a stored hash |

#### [C2] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.3 prefix list | UPDATE | patched |
| validator (`bad-id`) | UPDATE | implementation: the prefix table changes, the workaround is removed, and the "water/wall prefix clash" test becomes a "prefix-free table" test |
| DECISIONS.md entry 7 (allocator skip) | UPDATE | the implementer appends a superseding entry |
| FR-09 / migrations | UNAFFECTED | schema v1 is changed in place under this amendment's policy |
| test fixtures with `w` ids | UPDATE | regenerated in the same commit |

#### [C3] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.5 INV-06 | UPDATE | patched |
| §8.4 Lot.frontage | UNAFFECTED | the field meaning is unchanged |
| test.hamlet strategy | UNAFFECTED | already satisfies the implemented widthM/2 + 1.0 rule |
| §4 placeholder (inset from the frontage side) | UNAFFECTED | uses the frontage geometry, not the invariant |

#### [C4] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.1.2 ChangeSummary, Invalidation | UPDATE | patched |
| §3 FR-29 | UPDATE | patched |
| §7.1.3 `settlement.rename` | UNAFFECTED | its effect now shows up as `settlement: ["name"]`; no row change needed |
| §7.1.2 undo (inverse change set) | UPDATE | implementation: the inverse must restore settlement fields; covered by the existing undo property test once rename is in its op pool |

#### [C5] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.4 signature | UPDATE | patched |
| §4 Building-derivation row | UPDATE | patched |
| STUBS.md "fails how" column | UPDATE | implementation: say the warning goes to the caller's logger |
| §3 FR-19 | UNAFFECTED | determinism is unchanged; the logger has no influence on output |

#### [C7] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.4 StreetEdge, RailEdge, StreetNode | UPDATE | patched |
| §7.5 INV-05 | UPDATE | patched; this also makes "interior" explicit, which C8 needs |
| §7.5 INV-07 | UPDATE | patched (ferries connect) |
| §7.5 INV-01 references | UPDATE | implementation: `crossing.over` must resolve to a water body (the reference shape in `generate/refs.ts`) |
| §3 FR-17 test.hamlet river bridge | UPDATE | implementation: emits `crossing: {type:"bridge"}`; text unaffected |
| §6.1 CP1 river run | UNAFFECTED | re-run after the change; no wording depends on the field name |
| §11 rail note (W1 / A*) | UNAFFECTED | the rail strategies' interface is unchanged |

#### [C8] impact
| Consumer | Disposition | New text or reason |
|---|---|---|
| §8.4 StreetEdge.class | UPDATE | patched |
| §7.5 INV-05 | UPDATE | covered by the C7 patch (boundary contact allowed) |
| §7.5 INV-06 | UNAFFECTED | a quay is a street edge with a width, so frontage works unchanged |
| §7.5 INV-07 | UNAFFECTED | a quay is an ordinary edge for connectivity |

## 4. Contradiction Check

```
Paired: §3 FR-12 stream root ↔ §7.1.4 step 3 stream root
  Before: FR-12 said [layerId, generation]; §7.1.4 said [settlementSeed, seedKey, generation].
  Verdict: CONFLICT (pre-existing). Resolved by [C1]: both now read [settlementSeed, layer.seedKey].

Paired: §7.1.4 "replayed if no target id changed" ↔ §8.3 "ids contain generation"
  Verdict: CONFLICT (the defect the implementation reported): with generation in every id, no
  generated target keeps its id, so "replayed" could never happen. Resolved by [C1]: replayed is
  defined by locator equality.

Paired: §8.4 Crossing rules ↔ §7.5 INV-05 / INV-07
  Ford on river only, ferry on any water, all crossings connect. Both sides agree. No conflict.

Paired: §8.4 `quay` (along the bank) ↔ §7.5 INV-05 (no water interior)
  Boundary contact is allowed and the quay carries no crossing. Both hold. No conflict.
```

## 5. Invariant Ledger

| Value | Invariant it must satisfy | Supplied number | Verify? |
|---|---|---|---|
| `FRONTAGE_TOLERANCE_M` | Larger than quantization error (0.1 m) plus the gap a strategy leaves between a lot and its carriageway (a pavement or verge), and smaller than the depth of the narrowest lot, so a lot behind another lot can never claim the street. | 1.0 m | [VERIFY] in M2 against real lot layouts |
| `REBIND_TOLERANCE_M` (untouched, re-justified) | Larger than the typical drift of "the same" entity when the layers below change, and smaller than half the typical spacing between neighbouring entities of the same kind, so nearest-match never picks a neighbour. | 25 m (unchanged) | [VERIFY] in M2 (already a §4 row) |
| ford minimum `widthM` | A ford must be passable by a cart. | 2 m | [VERIFY] in M2 |

## 6. Open Questions

None. Alexey decided the regenerate semantics, the prefix rename and ferry connectivity on
2026-11-14. The other changes follow the implementing agent's recommendations without objection.
