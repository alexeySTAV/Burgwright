// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// planCity (M3a §7.1): a CityRequest → PlanResult. Step 1: validation and refusals only; the growth
// model arrives in Step 2. Input is untrusted (§9d): every field is checked and refused naming its
// JSON path.
import { streamFor } from "@burgwright/core";
import type { GenerateInput, Json, Refusal } from "@burgwright/core";
import { VILLAGE_MAX_POPULATION, ORGANIC_MAX_POPULATION } from "../tuning.ts";
import { sizePlan, frameSide } from "../size/model.ts";
import {
  BAROQUE_CORE_SHARE, BAROQUE_MAX_YEAR, BAROQUE_MIN_YEAR, BAROQUE_P, BAROQUE_START, CITY_MAX_POPULATION, CORE_SHARE_CAPITAL, CORE_SHARE_FLOOR, CORE_SHARE_INDUSTRIAL,
  CORE_SHARE_POINTS, FORCE_PLANNED_SHARE, INDUSTRY_SHARE, INDUSTRY_START, PERCEES_MAX, PLANNED_DENSITY_PER_HA, PLANNED_MIN_POPULATION, RAIL_MAX_DIRS, RAIL_MIN_SEPARATION_DEG,
  RING_START, STYLE_WEIGHTS, PATCHWORK_MIN_YEAR, PERCEES_MIN_YEAR, PERCEES_CITY_POPULATION,
} from "../planned/tuning.ts";
import { planSettlement } from "./plan.ts";
import type { SettlementRequest, PlanResult } from "./plan.ts";

export interface CityRequest extends Omit<SettlementRequest, "population" | "era"> {
  population: number;
  year: number;
  planned?: "auto" | "force" | "none";
  style?: "auto" | "grid" | "radial" | "mixed";
  percees?: number;
  patchwork?: "auto" | boolean;
  industrial?: boolean;
  rail?: false | { from: number[] };
  canals?: boolean;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const PLANNED_DENSITY_MID_PER_HA = (PLANNED_DENSITY_PER_HA.min + PLANNED_DENSITY_PER_HA.max) / 2;
const CITY_KEYS = ["year", "planned", "style", "percees", "patchwork", "industrial", "rail", "canals"];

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
  if (r["patchwork"] !== undefined && r["patchwork"] !== "auto" && typeof r["patchwork"] !== "boolean") bad("patchwork", 'patchwork must be "auto" or a boolean');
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

  const seed = r["seed"] as string;
  const year = y as number;
  const capital = r["capital"] === true;
  const port = r["port"] === true;
  const industrial = r["industrial"] === true;
  const planned = (r["planned"] ?? "auto") as "auto" | "force" | "none";
  const notes: string[] = [...cr.notes];
  const split = splitPopulation({ P: P as number, year, capital, port, industrial, planned, baroqueRoll: () => streamFor(seed, "planner", "baroque").chance(baroqueProbability(P as number, capital)) });
  if (!split.ok) return { ok: false, refusals: [{ code: "invalid-params", param: "population", message: split.message }] };
  if (r["rail"] !== undefined && r["rail"] !== false) notes.push("rail recorded for M3b");
  if (industrial) notes.push("industrial recorded for M3b");
  if (r["canals"] === true) notes.push("canals recorded for M3b");
  if (split.baroqueRolled !== undefined) notes.push(`baroque roll: ${split.baroqueRolled ? "succeeded" : "failed"}${planned === "force" ? " (planned: force)" : ""}`);
  const eraBase = { from: 1100, to: year };
  if (split.planned === 0) {
    if (planned === "force") notes.push("planned: force ignored: no planned layer before the baroque window (year < 1650)");
    if (r["style"] !== undefined && r["style"] !== "auto") notes.push("style: ignored, no planned layer");
    if (r["percees"] !== undefined && r["percees"] !== 0) notes.push("percees: ignored, no planned layer");
    notes.push(`shares: core 100%, planned 0% (core ${split.core})`);
    const input = structuredClone(cr.input);
    const lid = input.params?.["village"] !== undefined ? "village" : "town";
    (input.params?.[lid] as Record<string, Json>)["population"] = split.core;
    input.era = { base: { ...eraBase }, [lid]: { ...eraBase } };
    return { ok: true, input, notes };
  }
  if (r["strategy"] === "wards") notes.push('strategy: "wards" ignored, the planned-city preset has an organic.streets core');
  let style: string;
  if (split.baroque) {
    style = "baroque";
    if (r["style"] !== undefined && r["style"] !== "auto") notes.push("style: ignored, a baroque layer is always baroque");
  } else if (r["style"] === undefined || r["style"] === "auto") {
    const w = STYLE_WEIGHTS[capital ? "capital" : "other"];
    const u = streamFor(seed, "planner", "style").next();
    const order = capital ? (["radial", "mixed", "grid"] as const) : (["grid", "mixed", "radial"] as const);
    let acc = 0;
    style = order[order.length - 1] as string;
    for (const k of order) { acc += w[k as keyof typeof w]; if (u < acc) { style = k; break; } }
  } else style = r["style"] as string;
  let percees: number;
  if (split.baroque) {
    percees = 0;
    if (r["percees"] !== undefined && r["percees"] !== 0) notes.push("percees: ignored, a baroque layer has none");
  } else percees = (r["percees"] as number | undefined) ?? (year < PERCEES_MIN_YEAR ? 0 : capital ? 2 : (P as number) >= PERCEES_CITY_POPULATION ? 1 : 0);
  // §7.1 [Amendment 3]: patchwork auto = not a capital and year >= 1850; never baroque.
  const pw = r["patchwork"] as "auto" | boolean | undefined;
  let patchwork: boolean;
  if (split.baroque) {
    patchwork = false;
    if (pw === true) notes.push("patchwork: ignored, a baroque layer has none");
  } else patchwork = pw === undefined || pw === "auto" ? !capital && year >= PATCHWORK_MIN_YEAR : pw;
  if (split.industryShare > 0) notes.push(`industry-share-folded: ${Math.round(split.industryShare * 100)}% of the planned population (${Math.round(split.planned * split.industryShare)}) is folded into planned until M3b`);
  notes.push(`shares: core ${split.core} (${Math.round((100 * split.core) / (P as number))}%), planned ${split.planned} (${Math.round((100 * split.planned) / (P as number))}%), style ${style}`);

  const start = Math.min(split.baroque ? BAROQUE_START : RING_START, year);
  const town = structuredClone(cr.input.params?.["town"] ?? {}) as Record<string, Json>;
  town["population"] = split.core;
  const baseParams = structuredClone(cr.input.params?.["base"] ?? {}) as Json;
  const coreSize = sizePlan(split.core, "town", { shanty: r["shanty"] === true });
  const areaM2 = coreSize.builtAreaM2 + (split.planned / PLANNED_DENSITY_MID_PER_HA) * 10_000;
  const side = frameSide(2 * Math.sqrt(areaM2 / Math.PI));
  const plannedParams: Record<string, Json> = {
    population: split.planned, style, percees, patchwork, capital, port,
    culture: (r["culture"] as string | undefined) ?? "western-european", townPopulation: P as number,
  };
  const input: GenerateInput = {
    preset: "planned-city", seed,
    frame: { minX: -side / 2, minY: -side / 2, maxX: side / 2, maxY: side / 2 },
    params: { base: baseParams, town: town as Json, planned: plannedParams as Json },
    era: { base: { ...eraBase }, town: { from: 1100, to: start }, planned: { from: start, to: year } },
  };
  if (r["name"] !== undefined) input.name = r["name"] as string;
  return { ok: true, input, notes };
}

export function baroqueProbability(P: number, capital: boolean): number {
  return capital ? BAROQUE_P.capital : P >= BAROQUE_P.largeMinPopulation ? BAROQUE_P.large : BAROQUE_P.other;
}

export function coreShare(year: number, capital: boolean, industrial: boolean): number {
  if (year < 1800) return 1;
  const pts = CORE_SHARE_POINTS;
  let s = (pts[pts.length - 1] as readonly [number, number])[1];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as readonly [number, number];
    const b = pts[i] as readonly [number, number];
    if (year <= b[0]) { s = a[1] + ((b[1] - a[1]) * (year - a[0])) / (b[0] - a[0]); break; }
  }
  return Math.max(CORE_SHARE_FLOOR, s + (capital ? CORE_SHARE_CAPITAL : 0) + (industrial ? CORE_SHARE_INDUSTRIAL : 0));
}

export type Split = { ok: true; core: number; planned: number; baroque: boolean; baroqueRolled?: boolean; industryShare: number } | { ok: false; message: string };

/** §7.2 as a pure function. `baroqueRoll` is called only when a roll is needed (auto planned, 1650 ≤ year < 1800). */
export function splitPopulation(a: { P: number; year: number; capital: boolean; port: boolean; industrial: boolean; planned: "auto" | "force" | "none"; baroqueRoll: () => boolean }): Split {
  const { P, year } = a;
  const tooBig = (): Split => ({ ok: false, message: `population ${P} cannot be placed: the core holds at most ${ORGANIC_MAX_POPULATION} and no planned layer applies` });
  if (a.planned === "none") return P > ORGANIC_MAX_POPULATION ? tooBig() : { ok: true, core: P, planned: 0, baroque: false, industryShare: 0 };
  let core = Math.min(Math.round(P * coreShare(year, a.capital, a.industrial)), ORGANIC_MAX_POPULATION);
  let baroque = false;
  let rolled: boolean | undefined;
  if (year >= BAROQUE_MIN_YEAR && year < BAROQUE_MAX_YEAR) {
    rolled = a.planned === "force" ? true : a.baroqueRoll();
    if (rolled) { baroque = true; core = Math.min(Math.round(BAROQUE_CORE_SHARE * P), ORGANIC_MAX_POPULATION); }
  }
  let planned = P - core;
  const exists = baroque || (year >= 1800 && (planned >= PLANNED_MIN_POPULATION || a.planned === "force"));
  if (!exists) {
    if (P > ORGANIC_MAX_POPULATION) return tooBig();
    return { ok: true, core: P, planned: 0, baroque: false, ...(rolled !== undefined ? { baroqueRolled: rolled } : {}), industryShare: 0 };
  }
  if (!baroque && a.planned === "force") {
    planned = Math.max(planned, Math.round(FORCE_PLANNED_SHARE * P));
    core = P - planned;
  }
  const industryShare = baroque || year < INDUSTRY_START ? 0 : a.industrial ? INDUSTRY_SHARE.industrial : a.port ? INDUSTRY_SHARE.port : INDUSTRY_SHARE.other;
  return { ok: true, core, planned, baroque, ...(rolled !== undefined ? { baroqueRolled: rolled } : {}), industryShare };
}
