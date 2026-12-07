// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// planSettlement (M2 FR-70, §7.1): a SettlementRequest → GenerateInput (preset, frame, layer params).
// Input is untrusted (§9d): every field is checked, bounded, and refused with invalid-params naming it.
import { cultureIds, cultureProfile } from "../culture/index.ts";
import type { GenerateInput, Json, Refusal } from "@burgwright/core";
import { ORGANIC_MAX_POPULATION, VILLAGE_MAX_POPULATION } from "../tuning.ts";
import { frameSide, sizePlan } from "../size/model.ts";
import { parseWaterSpec } from "../water/spec.ts";
import type { WaterSpec } from "../water/spec.ts";
import { parseRoads } from "../shared/roads.ts";
import { parseTerrainInput } from "../water/terrain-input.ts";
import type { TerrainInput } from "../water/terrain-input.ts";

export interface SettlementRequest {
  seed: string;
  name?: string;
  population: number;
  strategy?: "auto" | "streets" | "village";
  villageForm?: "auto" | "hamlet" | "street" | "cluster" | "green" | "scattered";
  water?: WaterSpec;
  walls?: "none" | "wall" | "auto";
  citadel?: boolean;
  citadelInside?: boolean;
  /** Where the citadel stands (FR-34): auto draws central or edge; default auto. */
  castleSite?: "auto" | "edge" | "central";
  plaza?: boolean;
  temple?: boolean;
  shanty?: boolean;
  port?: boolean;
  farms?: boolean;
  approaches?: number;
  /** Approach roads fixed by the caller (FR-85): ≤ 8, dirs ≥ 10° apart. */
  roads?: { dir: number; class?: "highway" | "road" | "track"; name?: string }[];
  /** External terrain (FR-85): a height grid or slope hints. */
  terrain?: TerrainInput;
  era?: { from: number; to?: number };
  /** Culture profile id (default "western-european"; §6.8). */
  culture?: string;
  /** A capital (default false); carried to the layer. */
  capital?: boolean;
  /** A mint (default = capital); carried to the layer. */
  mint?: boolean;
}

export type PlanResult = { ok: true; input: GenerateInput; notes: string[] } | { ok: false; refusals: Refusal[] };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const KEYS = ["seed", "name", "population", "strategy", "villageForm", "water", "walls", "citadel", "citadelInside", "castleSite", "plaza", "temple", "shanty", "port", "farms", "approaches", "roads", "terrain", "era", "culture", "capital", "mint"];
const BOOLS = ["citadel", "citadelInside", "plaza", "temple", "shanty", "port", "farms"] as const;

export function planSettlement(req: SettlementRequest): PlanResult {
  const refusals: Refusal[] = [];
  const bad = (param: string, message: string): void => void refusals.push({ code: "invalid-params", param, message });
  const r = req as unknown;
  if (!isObj(r)) return { ok: false, refusals: [{ code: "invalid-params", message: "request must be an object" }] };
  for (const k of Object.keys(r).sort()) if (!KEYS.includes(k)) bad(k.slice(0, 40), `unknown field "${k.slice(0, 40)}"`);
  if (typeof r["seed"] !== "string" || r["seed"].length > 256) bad("seed", "seed must be a string of at most 256 characters");
  if (r["name"] !== undefined && (typeof r["name"] !== "string" || r["name"].length < 1 || r["name"].length > 120)) bad("name", "name must be 1..120 characters");
  const P = r["population"];
  if (typeof P !== "number" || !Number.isSafeInteger(P) || P < 1 || P > ORGANIC_MAX_POPULATION) {
    bad("population", `population must be an integer in 1..${ORGANIC_MAX_POPULATION} (larger, industrial-era cities are the M3 presets)`);
  }
  const strategy = r["strategy"] ?? "auto";
  if (!["auto", "streets", "village"].includes(strategy as string)) bad("strategy", 'must be "auto", "streets" or "village" ("wards" was removed)');
  const form = r["villageForm"] ?? "auto";
  if (!["auto", "hamlet", "street", "cluster", "green", "scattered"].includes(form as string)) bad("villageForm", "must be auto | hamlet | street | cluster | green | scattered");
  const walls = r["walls"] ?? "none";
  if (!["none", "wall", "auto"].includes(walls as string)) bad("walls", 'must be "none", "wall" or "auto"');
  const cs = r["castleSite"];
  if (cs !== undefined && !["auto", "edge", "central"].includes(cs as string)) bad("castleSite", 'must be "auto", "edge" or "central"');
  for (const b of BOOLS) if (r[b] !== undefined && typeof r[b] !== "boolean") bad(b, `${b} must be a boolean`);
  const cu = r["culture"];
  if (cu !== undefined && (typeof cu !== "string" || cultureProfile(cu) === undefined)) bad("culture", `unknown culture; known: ${cultureIds().join(", ")}`);
  for (const b of ["capital", "mint"]) if (r[b] !== undefined && typeof r[b] !== "boolean") bad(b, `${b} must be a boolean`);
  const ap = r["approaches"];
  if (ap !== undefined && (typeof ap !== "number" || !Number.isSafeInteger(ap) || ap < 1 || ap > 6)) bad("approaches", "approaches must be an integer in 1..6");
  const era = r["era"];
  if (era !== undefined) {
    const ok = isObj(era) && Number.isSafeInteger(era["from"]) && (era["from"] as number) >= 1000 && (era["from"] as number) <= 1950
      && (era["to"] === undefined || (Number.isSafeInteger(era["to"]) && (era["to"] as number) >= (era["from"] as number) && (era["to"] as number) <= 1950));
    if (!ok) bad("era", "era must be { from: 1000..1950, to?: from..1950 }");
  }
  let water: Json = {};
  if (r["water"] !== undefined) {
    const w = parseWaterSpec(r["water"]);
    if (!w.ok) for (const e of w.errors) bad(`water${e.path === "" ? "" : "." + e.path}`, e.message);
    else water = structuredClone(r["water"]) as Json;
  }
  const pr = parseRoads(r["roads"] as Json | undefined);
  if (!pr.ok) for (const e of pr.errors) bad(e.path, e.message);
  if (refusals.length > 0) return { ok: false, refusals };
  const pop = P as number;
  const wSpec = (r["water"] ?? {}) as WaterSpec;
  const hasWater = (wSpec.coast !== undefined) || (wSpec.rivers?.length ?? 0) > 0 || (wSpec.lakes?.length ?? 0) > 0;
  if (r["port"] === true && !hasWater) bad("port", "a port needs water (a coast, river or lake)");
  if (refusals.length > 0) return { ok: false, refusals };

  const notes: string[] = [];
  const isVillage = strategy === "village" || (strategy === "auto" && pop < VILLAGE_MAX_POPULATION);
  const size = sizePlan(pop, isVillage ? "village" : "town", { shanty: r["shanty"] === true });
  const side = frameSide(size.builtDiameterM);
  const frame = { minX: -side / 2, minY: -side / 2, maxX: side / 2, maxY: side / 2 };
  if (isObj(water) && isObj(water["harbour"]) && water["harbour"]["sizeM"] === undefined) {
    const k = Math.sqrt(pop / 5000);
    water["harbour"]["sizeM"] = [Math.round(Math.min(2000, Math.max(40, 120 * k))), Math.round(Math.min(2000, Math.max(20, 60 * k)))];
  }
  if (r["terrain"] !== undefined) {
    const ti = parseTerrainInput(r["terrain"] as Json, frame);
    if (!ti.ok) return { ok: false, refusals: ti.errors.map((e) => ({ code: "invalid-params" as const, param: e.path, message: e.message })) };
    if (isObj(water)) water["terrain"] = structuredClone(r["terrain"]) as Json;
  }
  const layer: Record<string, Json> = { population: pop };
  if (r["roads"] !== undefined) {
    layer["roads"] = structuredClone(r["roads"]) as Json;
    if (r["approaches"] !== undefined) notes.push("approaches: ignored because roads are given");
  } else if (r["approaches"] !== undefined) layer["approaches"] = r["approaches"] as number;
  if (r["farms"] === true) {
    layer["farms"] = true;
    notes.push("farms: recorded only — fields and farmland are not generated yet (deferred, FR-61)");
  }
  if (typeof cu === "string") layer["culture"] = cu;
  if (r["capital"] !== undefined) layer["capital"] = r["capital"] as boolean;
  if ((r["mint"] ?? r["capital"]) !== undefined) layer["mint"] = (r["mint"] ?? r["capital"]) as boolean;
  let preset: string;
  let layerId: string;
  if (isVillage) {
    preset = "village";
    layerId = "village";
    layer["form"] = form as string;
    for (const k of ["walls", "citadel", "citadelInside", "castleSite", "shanty", "port"] as const) {
      if (r[k] !== undefined && r[k] !== false && r[k] !== "none" && r[k] !== "auto") notes.push(`${k}: not supported for villages, ignored`);
    }
    if (r["plaza"] !== undefined) notes.push("plaza: villages have no market plaza, ignored");
    if (r["temple"] !== undefined) notes.push("temple: a village church follows population, ignored");
  } else {
    preset = "town";
    layerId = "town";
    layer["walls"] = walls as string;
    for (const k of ["citadel", "citadelInside", "plaza", "temple", "shanty", "port"] as const) if (r[k] !== undefined) layer[k] = r[k] as boolean;
    if (r["castleSite"] !== undefined) layer["castleSite"] = r["castleSite"] as string;
    if (r["villageForm"] !== undefined) notes.push("villageForm: ignored for towns");
  }
  const input: GenerateInput = { preset, seed: r["seed"] as string, frame, params: { base: water, [layerId]: layer } };
  if (r["name"] !== undefined) input.name = r["name"] as string;
  if (era !== undefined) {
    // FR-39: the requested era applies to both layers (GenerateInput.era, M1 amendment 4).
    const e = era as { from: number; to?: number };
    const v = e.to !== undefined ? { from: e.from, to: e.to } : { from: e.from };
    input.era = { base: { ...v }, [layerId]: { ...v } };
  }
  return { ok: true, input, notes };
}
