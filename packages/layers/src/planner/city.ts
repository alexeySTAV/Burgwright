// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// planCity (M3a §7.1): a CityRequest → PlanResult. Step 1: validation and refusals only; the growth
// model arrives in Step 2. Input is untrusted (§9d): every field is checked and refused naming its
// JSON path.
import type { Refusal } from "@burgwright/core";
import { VILLAGE_MAX_POPULATION, ORGANIC_MAX_POPULATION } from "../tuning.ts";
import { CITY_MAX_POPULATION, PERCEES_MAX, RAIL_MAX_DIRS, RAIL_MIN_SEPARATION_DEG } from "../planned/tuning.ts";
import { planSettlement } from "./plan.ts";
import type { SettlementRequest, PlanResult } from "./plan.ts";

export interface CityRequest extends Omit<SettlementRequest, "population" | "era"> {
  population: number;
  year: number;
  planned?: "auto" | "force" | "none";
  style?: "auto" | "grid" | "radial" | "mixed";
  percees?: number;
  industrial?: boolean;
  rail?: false | { from: number[] };
  canals?: boolean;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const CITY_KEYS = ["year", "planned", "style", "percees", "industrial", "rail", "canals"];

export function planCity(req: CityRequest): PlanResult {
  const refusals: Refusal[] = [];
  const bad = (param: string, message: string): void => void refusals.push({ code: "invalid-params", param, message });
  const r = req as unknown;
  if (!isObj(r)) return { ok: false, refusals: [{ code: "invalid-params", message: "request must be an object" }] };
  const P = r["population"];
  if (typeof P !== "number" || !Number.isSafeInteger(P) || P < 1) bad("population", "population must be a positive integer");
  else if (P > CITY_MAX_POPULATION) bad("population", `population ${P} exceeds ${CITY_MAX_POPULATION}: not supported yet (stub capital-density)`);
  else if (P < VILLAGE_MAX_POPULATION) bad("population", `population below ${VILLAGE_MAX_POPULATION} is not a city; use planSettlement`);
  const y = r["year"];
  if (typeof y !== "number" || !Number.isSafeInteger(y) || y < 1300 || y > 1930) bad("year", "year must be an integer in 1300..1930");
  if (r["planned"] !== undefined && !["auto", "force", "none"].includes(r["planned"] as string)) bad("planned", 'planned must be "auto", "force" or "none"');
  if (r["style"] !== undefined && !["auto", "grid", "radial", "mixed"].includes(r["style"] as string)) bad("style", 'style must be "auto", "grid", "radial" or "mixed"');
  const pc = r["percees"];
  if (pc !== undefined && (typeof pc !== "number" || !Number.isSafeInteger(pc) || pc < 0 || pc > PERCEES_MAX)) bad("percees", `percees must be an integer in 0..${PERCEES_MAX}`);
  for (const b of ["industrial", "canals"]) if (r[b] !== undefined && typeof r[b] !== "boolean") bad(b, `${b} must be a boolean`);
  const rail = r["rail"];
  if (rail !== undefined && rail !== false) {
    const from = isObj(rail) ? rail["from"] : undefined;
    if (!Array.isArray(from) || from.length < 1 || from.length > RAIL_MAX_DIRS) bad("rail.from", `rail.from must be an array of 1..${RAIL_MAX_DIRS} directions`);
    else {
      const ok = from.every((d, i) => (typeof d === "number" && Number.isFinite(d) && d >= 0 && d < 2) || (bad(`rail.from[${i}]`, "direction must be a number in 0..2 (CityParams units)"), false));
      if (ok) {
        const min = RAIL_MIN_SEPARATION_DEG / 180;
        for (let i = 0; i < from.length; i++) for (let j = i + 1; j < from.length; j++) {
          const d = Math.abs((from[i] as number) - (from[j] as number));
          if (Math.min(d, 2 - d) < min) bad(`rail.from[${j}]`, `rail.from directions must be at least ${RAIL_MIN_SEPARATION_DEG}° apart (${i} and ${j} are not)`);
        }
      }
    }
  }
  const st = r["strategy"];
  if (st !== undefined && !["auto", "streets", "wards"].includes(st as string)) bad("strategy", 'strategy must be "auto", "streets" or "wards" (no villages in a city; use planSettlement)');
  if (r["planned"] === "none" && typeof P === "number" && P > ORGANIC_MAX_POPULATION && P <= CITY_MAX_POPULATION) {
    bad("planned", `planned: "none" needs population ≤ ${ORGANIC_MAX_POPULATION} (the core cannot hold more)`);
  }
  if (refusals.length > 0) return { ok: false, refusals };

  // Core-request refusals: everything planSettlement refuses that applies to the core request.
  const core: Record<string, unknown> = {};
  for (const k of Object.keys(r).sort()) if (!CITY_KEYS.includes(k)) core[k] = r[k];
  core["population"] = Math.min(P as number, ORGANIC_MAX_POPULATION);
  const cr = planSettlement(core as unknown as SettlementRequest);
  if (!cr.ok) return cr;
  return { ok: false, refusals: [{ code: "invalid-params", message: "not-implemented: growth model (Step 2)" }] };
}
