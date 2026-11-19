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
| `river-town` | base (one river with one island), town (P 8 000, walls none) | 3 500 m | |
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
             widthM?: number /* 3..400, default 30 */; islands?: number /* 0..5 */ }[];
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

## Debug rendering (dev only, not public API)

`scripts/debug-svg.ts` draws a model as SVG (FR-82). `scripts/gallery.ts` writes every preset × seed
to `spikes/M2/gallery/` with an `index.html`:

```sh
npm run gallery -w @burgwright/layers -- --wards            # all 11 presets × 6 seeds
npm run gallery -w @burgwright/layers -- --presets town --seeds 3
```

Ward presets are skipped unless `--wards` is given. The SVG files are git-ignored; `index.html` is kept.
`scripts/timings.ts` prints generation times for the city presets.

## Tests

`test/*.test.ts`, run by `npm test`. Property tests over seeds assert zero invariant violations and that
the entity kinds under test were produced. Village ford/ferry tests at three seeds can fail with
"1 ferry, 0 fords" because the sample is small; that is a known artefact of the short run, not a bug in
the crossing code.
