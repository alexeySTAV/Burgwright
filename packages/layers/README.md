<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!-- Provenance: original -->

# @burgwright/layers

M2 of Burgwright: the era layers that sit on the M1 core. It adds the water and terrain base, the
organic village and town strategies, road crossings (fords, ferries, bridges), and a planner that turns
a plain settlement request into a `GenerateInput`. Everything is a plugin over `@burgwright/core`:
nothing here is loaded by the core itself.

```ts
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers, planSettlement } from "@burgwright/layers";

const reg = createRegistries();              // or defaultRegistries
registerLayers(reg);                         // strategies, presets and invariants (FR-01)

const plan = planSettlement({ seed: "river-1", population: 300, water: { rivers: [{ id: "r", enter: 0.5 }] } });
if (plan.ok) {
  const r = generate(plan.input, { registries: reg });   // or generate({ preset: "river-village", seed }, …)
}
```

Source: `src/`. Public entry point: `src/index.ts` (`registerLayers`, `planSettlement`,
`planFromCityParams`, and the `WaterSpec`, `TerrainInput`, `SettlementRequest`, `PlanResult` and
`CityParamsV1` types). Everything else is internal.

## Presets

Frames are centred on the origin, in metres. Layer ids are `base`, `village` and `town`.

| id | layers | frame | notes |
|---|---|---|---|
| `hamlet` | base, village (form `hamlet`, P 25) | 800 m | |
| `village` | base, village (form `auto`, P 300) | 1 600 m | |
| `river-village` | base (one river), village (`auto`, P 300) | 1 600 m | exercises fords and ferries |
| `town` | base, town (`organic.streets`, P 4 000, walls none) | 3 000 m | |
| `walled-town` | base, town (P 6 000, walls wall, citadel) | 3 000 m | |
| `river-town` | base (one river), town (P 8 000, walls none) | 3 500 m | |
| `confluence-town` | base (two rivers, one joining the other), town (P 12 000) | 4 000 m | |
| `port-town` | base (coast, harbour), town (P 10 000, port, walls wall) | 4 000 m | |
| `city` | base (river and coast), town (P 40 000, walls wall, citadel, shanty) | 8 000 m | |
| `ward-town` | base, town (`organic.wards`, P 6 000) | 3 000 m | |
| `ward-city` | base (river), town (`organic.wards`, P 40 000) | 8 000 m | |

The M1 presets `empty` and `test-hamlet` remain in core. `m2-smoke` is a flat, water-free base for
smoke tests. The village or town layer's `population` must fit inside the frame; if it does not, the
strategy refuses and suggests `planSettlement`.

Population limits: `VILLAGE_MAX_POPULATION` = 800 (the `auto` village/town split) and
`ORGANIC_MAX_POPULATION` = 80 000 (larger, industrial-era cities are later milestones). Both live in
`src/tuning.ts`, which states the invariant each constant keeps.

## Planner

`planSettlement(req: SettlementRequest): PlanResult` is pure and total. It returns
`{ ok: true, input, notes }` or `{ ok: false, refusals }`. `notes` lists every flag that was ignored or
only recorded (for example `farms`, whose fields are a later milestone).

- `strategy`: `auto` (default), `streets`, `wards` or `village`. `auto` picks a village for
  population < 800 and streets otherwise. `wards` below 800 people is refused.
- `villageForm`: `auto`, `hamlet`, `street`, `cluster`, `green` or `scattered`.
- Frame side = clamp(round100(2.5 × built diameter + 400), 600, 24 000) metres.
- Refusals: population outside 1..`ORGANIC_MAX_POPULATION`, `wards` below 800, a port without water.
- `approaches` (1..6) is ignored when `roads` is given.
- `culture` (default `western-european`) picks a culture profile (see below). An unknown id is refused.
- `capital` (default `false`) marks a capital. `mint` (default: equal to `capital`) overrides whether the
  town has a mint. The planner resolves `mint = mint ?? capital` and passes `culture`, `capital` and
  `mint` to the town or village layer params.
- `planFromCityParams(p: CityParamsV1)` maps the decoded field set of `docs/external/fmg-city-params-v1.md`
  §2 onto a request. It is pure and total; it never throws on odd input.

Roads: `roads: [{ dir, class?, name? }]`, at most 8, with directions at least 10° apart. `dir` uses the
CityParams unit (0 east, 0.5 north, 1 west, 1.5 south; × π rad). `class` is `highway`, `road` or `track`.

## WaterSpec (`base.water` params)

```ts
interface WaterSpec {
  relief?: "flat" | "rolling" | "hilly";                    // default "rolling"
  coast?: { dir: number; coverage?: number; shape?: "straight" | "bay" | "headland" };
  rivers?: { id: string; enter: number; exit?: number | "coast" | "lake" | { joins: string };
             widthM?: number /* 3..400, default 30 */ }[];
  lakes?: { id: string; at?: [number, number] /* frame fractions −1..1 */; radiusM: number }[];
  harbour?: { on: "coast" | string; sizeM?: [number, number] };
}
```

- `coast.coverage` is 0.1..0.6 (default 0.3).
- At most 6 rivers and 4 lakes. Validation errors are `invalid-params` refusals that name the JSON path:
  an unknown join target, a join cycle, `exit: "coast"` without a coast, or too many rivers or lakes.
- Rivers and coast are carved into or raised from the terrain (FR-85); a given terrain is never used to
  drop a requested water feature. A road entry that lands in the sea is moved along the frame edge; a
  road that conflicts with the coast in direction is refused, and the refusal names the road.

## Terrain input (`base.water` params, `terrain?`)

```ts
type TerrainInput =
  | { grid: { cellM: number; origin: [number, number]; cols: number; rows: number; heights: number[] } }
  | { hints: { slopeDir?: number; slopePct?: number /* 0..15 */; elevationM?: number;
               relief?: "flat" | "rolling" | "hilly" } };
```

- `grid` heights are metres, row-major, must cover the frame, and are capped at 1 000 000 cells. They
  are resampled bilinearly to the layer grid.
- `hints` shape a generated relief: a downhill direction (CityParams units), a slope percentage, an
  elevation and a relief class.

## Culture profiles (`src/culture/`)

A culture profile holds the names and set-pieces a town or village draws on: place-of-worship types and
name lists, the market and castle names, the spine street names, the market goods, and the civic
buildings. The registry is `src/culture/index.ts`; `cultureProfile(id)` and `cultureIds()` read it.

- `western-european` is the default and the only profile in M2. Its worship types are `church` (principal
  and minor and village) and `cathedral` (major). Names are the English lists the strategies used before
  profiles existed, so its output is the M2 baseline.
- Spine streets, markets and civic buildings all read their names from the profile, so a new profile
  changes the town's vocabulary without touching the strategies.
- Profile ids and landmark types are open strings. Mixing profiles within one town (for example by
  district) is roadmap OQ-2, not M2.

**How to add a profile.** Create a module in `src/culture/` that exports a `CultureProfile` object (copy
`western-european.ts` as the template), then add it to the `PROFILES` list in `src/culture/index.ts`.
The fields are:

| field | meaning |
|---|---|
| `id` | the value of the `culture` request param |
| `worship` | `principal`, `major`, `minor` and `village` places of worship: `{ type, names[] }` |
| `names` | `market`, `castle` and `marketCross` names |
| `streets` | `bridge`, `castle` and `worship` spine names, used in order (§6.5.7) |
| `marketGoods` | goods in siting priority after `fish`: `{ goods, name }[]` |
| `civic` | the rules of §6.5.6: `{ type, use, minPopulation, site, requires?, areaM2, name }[]` |

Then the profile's id is accepted by `culture`. An unknown id is refused with the list of known ids. Name lists are part of the determinism contract: changing a list or its order changes
generated output, so re-pin the affected tests.

## Town features

These apply to the town strategies (`organic.streets`, `organic.wards`), not to villages.

### Secondary markets

Markets are counted per FR-35. Candidate sites, in order: the waterfront (within 150 m of river or
quay water) for `fish`, if the town has water; then just inside a gate (walled) or where an approach
enters the envelope (unwalled) for the other goods, cycling through the profile's list. No market lies
within 250 m of another. Each market takes one frontage run, merged into one open lot of 600–1 500 m²,
with a `market` landmark, tag `goods`, and the profile's name (for example "Fish Market").

### Wealth and re-plotting

Each frontage point gets a wealth value from its distance to the main market, a bonus for facing a
market, for an approach or main street, and for a port's waterfront, plus small seeded noise. Suburban
and shanty lots are capped lower. Wealth sets storeys (poor lots 2 storeys, rich lots 3–4).

Lots are cut and selected at the base width first. After pruning, each frontage run (adjacent kept lots
along one frontage and one zone) is re-cut at a target width that grows with wealth: about 5.5 m for the
poorest frontage up to 20 m for the richest (merged burgage plots). The cut walks the run from the end
nearer the market, and a remainder under 5.5 m joins the previous lot. A run whose re-cut fails the
geometry checks keeps its base lots (about 10% of runs). The union of a run's land never changes. Yard
lots are not re-plotted. Lot uses are assigned after re-plotting (§6.5.5).

### Civic buildings

The profile's `civic` rules apply in list order, each to 1–3 adjacent lots on one frontage. Sites are
`market`, `cathedral` (next to the major place of worship), `gate`, `quay`, `edge` (core lot near the
envelope) and `core`. Preconditions are `port`, `major-worship` and `mint`. A rule with no free site is
skipped and logged at INFO. A civic building is a landmark with a footprint, and no derived building is
drawn under it.

### Merchant and courtyard houses

Derived buildings on town lots follow wealth. Narrow lots get terraced front ranges. Wide lots of low
wealth get a detached house. A town lot of wealth at or above the merchant threshold, at least 12 m
wide, gets a front range of 12–18 m depth and a rear warehouse or wing. A merchant lot of at least
600 m² may become a courtyard house: front range, two side ranges and a rear range around an open court
of at least a quarter of the enclosed area.

### Main-street spines

Spines turn the routes that draw traffic into the main market into main streets. Targets are, in order:
each bridge (nearest the market first), the citadel if any, and the
major place of worship only if it does not face the market (in the current model it always does, so
this target is empty). The path is the shortest route over existing streets from the target's anchor to
the market, and it stops at the first node already on an approach or main street. Edges on the path
without a crossing become `main` streets at the main-street width; bridges keep their class and width.
No edge or wall crossing is added. Unnamed spine edges take the profile's `streets` names in target
order; a spine past the end of the list stays unnamed. A target with no path is skipped and logged at
DEBUG.

### Crossings (fords, ferries, bridges)

Crossings are demand-driven (§6.4, Amendment 8). A road crosses water only where something needs it.
The constants are in `BRIDGE_PARAMS` in `src/tuning.ts`, all `[VERIFY]`.

- **Where.** A crossing is searched within ±`max(3 × width, 150 m)` of the straight line, and the
  narrowest site wins (ties go to the site nearer the centre).
- **Water classes** by width at the site: minor < 8 m (cost 0), small 8–30 m (1), medium 30–100 m (4),
  large 100–300 m (10), great > 300 m or tidal (30). Cost never falls as width grows.
- **Minor bridges.** A street that crosses a minor watercourse inside the built area gets a bridge of
  span `w + 2` m, with no population gate, budget or spacing rule. A moat gets one bridge per gate.
- **Demands.** A major crossing exists only for a demand, stored as tag `demand=through|straddle|district`:
  - `through`: an approach road crosses the river within 800 m of the settlement edge. Approach
    crossings within 400 m of each other merge into one demand.
  - `straddle`: both banks are built, the smaller holds ≥ 600 people, and no bridge lies within 250 m
    of that bank's main-street axis.
  - `district`: a built district across the water holds ≥ 1 200 people and no other demand reaches it.
- **First bridge.** The first demand becomes a bridge if the population reaches `popMin` for its class:
  small 300, medium 2 000 (800 on a trunk road), large 8 000 (4 000 on a trunk road), great 30 000
  (capital only). Timber if the width is under 20 m or the population under 3 000, otherwise stone.
- **Further bridges** come from a budget of population ÷ 3 000 points. Each costs its class cost ×
  monopoly (×2 large, ×3 great). Demands are served by population served per cost, provided the demand
  is unserved, the spacing along the river holds (≥ max(200 m, 4 × width), or 120 m on small rivers;
  a `through` demand lies > 1 000 m from every other bridge), the budget covers the cost, and a second
  large-river bridge has P ≥ 15 000.
- **Navigation.** No bridge lies downstream of a quay or port head on the same river. The lowest bridge
  above it is drawn as a span (`drawSpan`).
- **Fallbacks.** Every unbuilt demand becomes exactly one of: a **ford** (width ≤ 30 m, not tidal, route
  at most regional); a **pontoon** (width > 100 m, trunk road, P ≥ 15 000); otherwise a **ferry**. The
  reason (`popMin`, `budget`, `spacing` or `navigation`) is logged at DEBUG.
- **Site within a demand.** Candidate sites within 300 m of the ideal point are scored on width, distance
  to the main-street axis, being on the route, and nearness to a castle or market. A crossing never moves
  more than 300 m off its route's natural line.
- **Internal bridges** (`straddle`, `district`) also need a kept lot within `BRIDGE_LOT_REACH` (120 m) of
  each end after lot selection; otherwise the bridge is removed and its demand falls back.
- Villages and `organic.wards` use the same rules and demands; the old fill-to-cap bridge loop is gone.

### Streets and bridges serve houses

Every street and bridge in a town serves houses (§6.5.1 step 9, §6.4). After lot selection, a
non-approach street edge that no kept building lot touches (carriageway; open, yard and market lots don't
count) and no special site stands on is pruned, dead ends first and repeatedly. An edge whose removal would
disconnect nodes that were connected to the market stays (INV-07, logged), unless it is a house-less link to a
dead-end stub of at most `STUB_EDGES` (2) edges: both go, within a stub budget of
min(`STUB_LOT_SHARE` (3%) of lots, lots above `STUB_FLOOR` (0.93) · the size target), so the ±10% lot band holds. A link still house-less after that gets **infill lots** (`shared/infill.ts`): strips on both sides at the zone's lot dimensions (a last gap takes one narrower lot; a strip that hits a street or block edge is retried shallower, down to 10 m), skipping water plus a 3 m bank, the plaza, walls, special sites, other streets and existing lots, and stopping at +10% of the size target; a strip outside every block becomes a block of its own. Infill lots carry `wealth` from the wealth model and derived buildings, and are cut after re-plotting (at the zone's width, not wealth width). Edges where nothing fits stay logged exceptions. A non-approach bridge (an extra bridge, or a wards bridge) is kept only if
each bridgehead has a kept lot within `BRIDGE_LOT_REACH` (120 m, in `tuning.ts`); a bridge whose
removal would cut off a district goes with it, unless that district holds an approach route, a
special site or another bridge. Approach routes, fords and ferries are exempt. The served checks run
inside the town, city and wards sweeps.

## Debug rendering (dev only, not public API)

`scripts/debug-svg.ts` draws a model as SVG (FR-82). `scripts/gallery.ts` writes every preset × seed
to `spikes/M2/gallery/` with an `index.html`:

```sh
npm run gallery -w @burgwright/layers                       # all 11 presets × 6 seeds
npm run gallery -w @burgwright/layers -- --presets town --seeds 3
```

The ward presets (`ward-town`, `ward-city`) are included by default. The SVG files are git-ignored;
`index.html` is kept and has one section per preset. Each map carries a legend of the symbols it uses,
a scale bar, and its preset and seed.
`scripts/timings.ts` prints generation times for the city presets.

## Tests

`test/*.test.ts`, run by `npm test`. Property tests over seeds assert zero invariant violations and that
the entity kinds under test were produced. Village ford/ferry tests at three seeds can fail with
"1 ferry, 0 fords" because the sample is small; that is a known artefact of the short run, not a bug in
the crossing code.
