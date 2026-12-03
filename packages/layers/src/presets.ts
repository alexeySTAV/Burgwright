// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 presets (§7.3). Layer ids: base, village, town (§8.1). Frames are centred on the origin.
import type { Preset } from "@burgwright/core";

const square = (side: number) => ({ minX: -side / 2, minY: -side / 2, maxX: side / 2, maxY: side / 2 });

/** Build Step 1 smoke preset: base.water, flat, no water. */
export const PRESET_M2_SMOKE: Preset = {
  id: "m2-smoke",
  summary: "M2 smoke test (800 × 800 m): base.water with flat relief and no water",
  frame: square(800),
  layers: [{ id: "base", kind: "base", strategy: "base.water", params: { relief: "flat" } }],
};

const ERA = { from: 1100, to: 1800 };
const base = (params: object = {}) => ({ id: "base", kind: "base", strategy: "base.water", params: params as never, era: ERA });
const village = (params: object) => ({ id: "village", kind: "village", strategy: "village.forms", params: params as never, era: ERA });

export const PRESET_HAMLET: Preset = {
  id: "hamlet",
  summary: "Hamlet (800 × 800 m): a few farmsteads at a crossroads, P 25",
  frame: square(800),
  layers: [base(), village({ population: 25, form: "hamlet" })],
};
export const PRESET_VILLAGE: Preset = {
  id: "village",
  summary: "Village (1 600 × 1 600 m), form auto, P 300",
  frame: square(1600),
  layers: [base(), village({ population: 300, form: "auto" })],
};
export const PRESET_RIVER_VILLAGE: Preset = {
  id: "river-village",
  summary: "River village (1 600 × 1 600 m): one 20–33 m river, form auto, P 300 — crossings are fords or ferries",
  frame: square(1600),
  layers: [base({ rivers: [{ id: "r1", enter: 1, widthM: 33 }] }), village({ population: 300, form: "auto" })],
};

const town = (params: object, strategy = "organic.streets") => ({ id: "town", kind: "organic", strategy, params: params as never, era: ERA });

export const PRESET_TOWN: Preset = { id: "town", summary: "Organic market town (3 000 m), streets-first, P 4 000, unwalled", frame: square(3000), layers: [base(), town({ population: 4000, walls: "none" })] };
export const PRESET_WALLED_TOWN: Preset = {
  id: "walled-town", summary: "Walled town with a citadel (3 000 m), P 6 000", frame: square(3000),
  layers: [base(), town({ population: 6000, walls: "wall", citadel: true })],
};
export const PRESET_RIVER_TOWN: Preset = {
  id: "river-town", summary: "River town (3 500 m): one river, P 8 000, unwalled", frame: square(3500),
  layers: [base({ rivers: [{ id: "r1", enter: 1, widthM: 60 }] }), town({ population: 8000, walls: "none" })],
};
export const PRESET_CONFLUENCE_TOWN: Preset = {
  id: "confluence-town", summary: "Confluence town (4 000 m): a tributary joins the river, P 12 000", frame: square(4000),
  layers: [base({ rivers: [{ id: "r1", enter: 1, widthM: 50 }, { id: "r2", enter: 0.5, exit: { joins: "r1" }, widthM: 30 }] }), town({ population: 12000 })],
};
export const PRESET_PORT_TOWN: Preset = {
  id: "port-town", summary: "Walled port town (4 000 m): coast and harbour basin, P 10 000", frame: square(4000),
  layers: [base({ coast: { dir: 1.5 }, harbour: { on: "coast", sizeM: [170, 85] } }), town({ population: 10000, port: true, walls: "wall" })],
};
export const PRESET_CITY: Preset = {
  id: "city", summary: "City (8 000 m): river and coast, P 40 000, walled, citadel, shantytown", frame: square(8000),
  layers: [base({ coast: { dir: 0 }, rivers: [{ id: "r1", enter: 1, widthM: 80 }] }), town({ population: 40000, walls: "wall", citadel: true, shanty: true })],
};

export const PRESET_WARD_TOWN: Preset = {
  id: "ward-town", summary: "Ward town (3 000 m), Watabou-style Voronoi wards, P 6 000", frame: square(3000),
  layers: [base(), town({ population: 6000 }, "organic.wards")],
};
export const PRESET_WARD_CITY: Preset = {
  id: "ward-city", summary: "Ward city (8 000 m): river, Voronoi wards, P 40 000", frame: square(8000),
  layers: [base({ rivers: [{ id: "r1", enter: 1, widthM: 60 }] }), town({ population: 40000 }, "organic.wards")],
};

// Reserved layer kind "fields" (M2 FR-61, §11): farmland becomes its own layer between base and
// village/town, e.g. { id: "fields", kind: "fields", strategy: "fields.<name>", params: {} }.
// Not generated in M2; villages already leave the land outside their lots free.

/** M3a (§7.3): the preset planCity fills in; frame, params and eras come from the planner. */
export const PRESET_PLANNED_CITY: Preset = {
  id: "planned-city", summary: "Planned city (12 000 m): organic core plus a planned extension; use planCity to fill the params", frame: square(12000),
  layers: [
    base(),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 40000, walls: "wall" } as never, era: { from: 1100, to: 1840 } },
    { id: "planned", kind: "planned", strategy: "planned.extension", params: { population: 60000, style: "grid", percees: 0, patchwork: true, capital: false, port: false, culture: "western-european", townPopulation: 100000 } as never, era: { from: 1840, to: 1900 } },
  ],
};

const planned = (params: object, era: { from: number; to: number }) => ({ id: "planned", kind: "planned", strategy: "planned.extension", params: params as never, era });
const PLANNED_COMMON = { percees: 0, patchwork: false, capital: false, port: false, culture: "western-european" };
const RIVER_60 = { rivers: [{ id: "r1", enter: 1, widthM: 60 }] };

/** M3a (§7.3) ring-city: walled river town whose walls became a ring boulevard. */
export const PRESET_RING_CITY: Preset = {
  id: "ring-city", summary: "Ring city (10 000 m, 1880): walled river town P 35 000, citadel; planned grid extension P 65 000 inside a ring boulevard", frame: square(10000),
  layers: [
    base(RIVER_60),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 35000, walls: "wall", citadel: true } as never, era: { from: 1100, to: 1840 } },
    planned({ ...PLANNED_COMMON, population: 65000, style: "grid", patchwork: true, townPopulation: 100000 }, { from: 1840, to: 1880 }),
  ],
};
/** M3a (§7.3) open-town-1900: unwalled river town that grew a mixed-plan extension (no ring: P < 20 000). */
export const PRESET_OPEN_TOWN_1900: Preset = {
  id: "open-town-1900", summary: "Open town (6 000 m, 1900): unwalled river town P 6 250; planned mixed extension P 18 750", frame: square(6000),
  layers: [
    base(RIVER_60),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 6250, walls: "none" } as never, era: { from: 1100, to: 1840 } },
    planned({ ...PLANNED_COMMON, population: 18750, style: "mixed", patchwork: true, townPopulation: 25000 }, { from: 1840, to: 1900 }),
  ],
};
/** M3a (§7.3) haussmann-city: walled river capital with a radial extension and two percées cut through the old core. */
export const PRESET_HAUSSMANN_CITY: Preset = {
  id: "haussmann-city", summary: "Haussmann city (16 000 m, 1900): walled river capital P 50 000; planned radial extension P 200 000 with 2 percées", frame: square(16000),
  layers: [
    base(RIVER_60),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 50000, walls: "wall", capital: true, mint: true } as never, era: { from: 1100, to: 1840 } },
    planned({ ...PLANNED_COMMON, population: 200000, style: "radial", percees: 2, capital: true, townPopulation: 250000 }, { from: 1840, to: 1900 }),
  ],
};
/** M3a (§7.3) baroque-residenz: walled capital town (1760) with a regular Neustadt outside the wall and a palace fan. */
export const PRESET_BAROQUE_RESIDENZ: Preset = {
  id: "baroque-residenz", summary: "Baroque Residenz (6 000 m, 1760): walled capital P 22 400; baroque Neustadt P 5 600 outside the wall with a palace and a fan of 3 or 5 avenues", frame: square(6000),
  layers: [
    base(),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 22400, walls: "wall", capital: true, mint: true } as never, era: { from: 1100, to: 1700 } },
    planned({ ...PLANNED_COMMON, population: 5600, style: "baroque", capital: true, townPopulation: 28000 }, { from: 1700, to: 1760 }),
  ],
};
/** M3a (§7.3) grid-port: walled port town whose planned grid extension runs along the harbour. */
export const PRESET_GRID_PORT: Preset = {
  id: "grid-port", summary: "Grid port (12 000 m, 1890): walled port town P 36 000 on a coast with a harbour; planned grid extension P 84 000", frame: square(12000),
  layers: [
    base({ coast: { dir: 1.5 }, harbour: { on: "coast", sizeM: [170, 85] } }),
    { id: "town", kind: "organic", strategy: "organic.streets", params: { population: 36000, port: true, walls: "wall" } as never, era: { from: 1100, to: 1840 } },
    planned({ ...PLANNED_COMMON, population: 84000, style: "grid", patchwork: true, port: true, townPopulation: 120000 }, { from: 1840, to: 1890 }),
  ],
};
export const M3A_PRESETS: readonly Preset[] = [PRESET_RING_CITY, PRESET_GRID_PORT, PRESET_OPEN_TOWN_1900, PRESET_HAUSSMANN_CITY, PRESET_BAROQUE_RESIDENZ];

export const M2_PRESETS: readonly Preset[] = [PRESET_M2_SMOKE, PRESET_HAMLET, PRESET_VILLAGE, PRESET_RIVER_VILLAGE, PRESET_TOWN, PRESET_WALLED_TOWN, PRESET_RIVER_TOWN, PRESET_CONFLUENCE_TOWN, PRESET_PORT_TOWN, PRESET_CITY, PRESET_WARD_TOWN, PRESET_WARD_CITY];
