// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Strategy "planned.extension" (M3a §7.5). Step 2 registers it with its ParamSpec; generate refuses
// until Step 4 builds the geometry.
import type { LayerStrategy } from "@burgwright/core";
import { PERCEES_MAX } from "./tuning.ts";

export const PLANNED_PARAMS = {
  population: { type: "number", integer: true, min: 1, doc: "Inhabitants of the planned extension." },
  style: { type: "enum", values: ["grid", "radial", "mixed", "baroque"], doc: "Street plan style." },
  percees: { type: "number", integer: true, min: 0, max: PERCEES_MAX, doc: "Percée avenues cut through the old town (0..3)." },
  capital: { type: "boolean", doc: "A capital (palace, wider avenues)." },
  port: { type: "boolean", doc: "A port city." },
  culture: { type: "string", minLength: 1, maxLength: 64, doc: "Culture id; must have a plannedProfile." },
  townPopulation: { type: "number", integer: true, min: 1, doc: "Total city population, for landmark thresholds." },
} as const;

export const plannedExtension: LayerStrategy = {
  id: "planned.extension",
  version: 1,
  kind: "planned",
  params: PLANNED_PARAMS as unknown as LayerStrategy["params"],
  generate() {
    return { refuse: { message: "not implemented (Step 4)" } };
  },
};
