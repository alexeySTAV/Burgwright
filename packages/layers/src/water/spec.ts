// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// WaterSpec (M2 §7.2): validation of untrusted input with bounded sizes (§9d) and JSON-path errors,
// plus normalization (defaults filled in).
import type { Json } from "@burgwright/core";

export interface WaterSpec {
  relief?: "flat" | "rolling" | "hilly";
  coast?: { dir: number; coverage?: number; shape?: "straight" | "bay" | "headland" };
  rivers?: { id: string; enter: number; exit?: number | "coast" | "lake" | { joins: string }; widthM?: number; islands?: number }[];
  lakes?: { id: string; at?: [number, number]; radiusM: number }[];
  harbour?: { on: "coast" | string; sizeM?: [number, number] };
}

export type RiverExit = { kind: "edge"; dir: number } | { kind: "coast" } | { kind: "lake" } | { kind: "joins"; id: string };
export interface RiverSpecN { id: string; enter: number; exit: RiverExit; widthM: number; islands: number }
export interface LakeSpecN { id: string; at: [number, number] | null; radiusM: number }
export interface WaterSpecN {
  relief: "flat" | "rolling" | "hilly";
  coast: { dir: number; coverage: number; shape: "straight" | "bay" | "headland" | null } | null;
  rivers: RiverSpecN[];
  lakes: LakeSpecN[];
  harbour: { on: string; sizeM: [number, number] | null } | null;
}

export interface SpecError {
  path: string;
  message: string;
}

export const LIMITS_WATER = { rivers: 6, lakes: 4, idLength: 32 } as const;
const ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

/** Directions in CityParams units (×π rad) normalized to [0, 2). */
export const normDir = (d: number): number => ((d % 2) + 2) % 2;

/** Validates and normalizes; returns every error found (paths like "rivers[1].exit.joins"). */
export function parseWaterSpec(raw: unknown): { ok: true; spec: WaterSpecN } | { ok: false; errors: SpecError[] } {
  const errors: SpecError[] = [];
  const err = (path: string, message: string): void => void errors.push({ path, message });
  const unknownKeys = (o: Record<string, unknown>, allowed: string[], path: string): void => {
    for (const k of Object.keys(o).sort()) if (!allowed.includes(k)) err(path === "" ? k.slice(0, 40) : `${path}.${k.slice(0, 40)}`, "unknown key");
  };
  if (!isObj(raw)) return { ok: false, errors: [{ path: "", message: "water spec must be an object" }] };
  unknownKeys(raw, ["relief", "coast", "rivers", "lakes", "harbour"], "");
  const out: WaterSpecN = { relief: "rolling", coast: null, rivers: [], lakes: [], harbour: null };
  if (raw["relief"] !== undefined) {
    if (raw["relief"] === "flat" || raw["relief"] === "rolling" || raw["relief"] === "hilly") out.relief = raw["relief"];
    else err("relief", 'must be "flat", "rolling" or "hilly"');
  }
  const c = raw["coast"];
  if (c !== undefined) {
    if (!isObj(c)) err("coast", "must be an object");
    else {
      unknownKeys(c, ["dir", "coverage", "shape"], "coast");
      const coast = { dir: 0, coverage: 0.3, shape: null as "straight" | "bay" | "headland" | null };
      if (!isNum(c["dir"])) err("coast.dir", "must be a finite number (0 east, 0.5 north, 1 west, 1.5 south)");
      else coast.dir = normDir(c["dir"]);
      if (c["coverage"] !== undefined) {
        if (!isNum(c["coverage"]) || c["coverage"] < 0.1 || c["coverage"] > 0.6) err("coast.coverage", "must be a number in 0.1..0.6");
        else coast.coverage = c["coverage"];
      }
      if (c["shape"] !== undefined) {
        if (c["shape"] === "straight" || c["shape"] === "bay" || c["shape"] === "headland") coast.shape = c["shape"];
        else err("coast.shape", 'must be "straight", "bay" or "headland"');
      }
      out.coast = coast;
    }
  }
  const ids = new Map<string, "river" | "lake">();
  const lakes = raw["lakes"];
  if (lakes !== undefined) {
    if (!Array.isArray(lakes)) err("lakes", "must be an array");
    else if (lakes.length > LIMITS_WATER.lakes) err("lakes", `at most ${LIMITS_WATER.lakes} lakes`);
    else
      lakes.forEach((l, i) => {
        const p = `lakes[${i}]`;
        if (!isObj(l)) return err(p, "must be an object");
        unknownKeys(l, ["id", "at", "radiusM"], p);
        const lake: LakeSpecN = { id: "", at: null, radiusM: 0 };
        if (typeof l["id"] !== "string" || !ID_RE.test(l["id"])) err(`${p}.id`, "must match ^[a-z][a-z0-9-]{0,31}$");
        else if (ids.has(l["id"])) err(`${p}.id`, `duplicate id "${l["id"]}"`);
        else {
          lake.id = l["id"];
          ids.set(l["id"], "lake");
        }
        if (!isNum(l["radiusM"]) || l["radiusM"] < 10 || l["radiusM"] > 5000) err(`${p}.radiusM`, "must be a number in 10..5000");
        else lake.radiusM = l["radiusM"];
        if (l["at"] !== undefined) {
          const at = l["at"];
          if (!Array.isArray(at) || at.length !== 2 || !at.every((x) => isNum(x) && x >= -1 && x <= 1)) err(`${p}.at`, "must be [x, y] frame fractions in −1..1");
          else lake.at = [at[0] as number, at[1] as number];
        }
        out.lakes.push(lake);
      });
  }
  const rivers = raw["rivers"];
  if (rivers !== undefined) {
    if (!Array.isArray(rivers)) err("rivers", "must be an array");
    else if (rivers.length > LIMITS_WATER.rivers) err("rivers", `at most ${LIMITS_WATER.rivers} rivers`);
    else {
      rivers.forEach((r, i) => {
        const p = `rivers[${i}]`;
        if (!isObj(r)) return err(p, "must be an object");
        unknownKeys(r, ["id", "enter", "exit", "widthM", "islands"], p);
        const river: RiverSpecN = { id: "", enter: 0, exit: { kind: "edge", dir: 0 }, widthM: 30, islands: 0 };
        if (typeof r["id"] !== "string" || !ID_RE.test(r["id"])) err(`${p}.id`, "must match ^[a-z][a-z0-9-]{0,31}$");
        else if (ids.has(r["id"])) err(`${p}.id`, `duplicate id "${r["id"]}"`);
        else {
          river.id = r["id"];
          ids.set(r["id"], "river");
        }
        if (!isNum(r["enter"])) err(`${p}.enter`, "must be a finite number (direction of the entry edge)");
        else river.enter = normDir(r["enter"]);
        if (r["widthM"] !== undefined) {
          if (!isNum(r["widthM"]) || r["widthM"] < 3 || r["widthM"] > 400) err(`${p}.widthM`, "must be a number in 3..400");
          else river.widthM = r["widthM"];
        }
        if (r["islands"] !== undefined) {
          if (!Number.isSafeInteger(r["islands"]) || (r["islands"] as number) < 0 || (r["islands"] as number) > 5) err(`${p}.islands`, "must be an integer in 0..5");
          else river.islands = r["islands"] as number;
        }
        const x = r["exit"];
        if (x === undefined) river.exit = out.coast !== null ? { kind: "coast" } : { kind: "edge", dir: normDir(river.enter + 1) };
        else if (isNum(x)) river.exit = { kind: "edge", dir: normDir(x) };
        else if (x === "coast") {
          if (c === undefined) err(`${p}.exit`, 'exit "coast" needs a coast');
          river.exit = { kind: "coast" };
        } else if (x === "lake") {
          if (lakes === undefined || !Array.isArray(lakes) || lakes.length === 0) err(`${p}.exit`, 'exit "lake" needs a lake');
          river.exit = { kind: "lake" };
        } else if (isObj(x)) {
          unknownKeys(x, ["joins"], `${p}.exit`);
          if (typeof x["joins"] !== "string" || !ID_RE.test(x["joins"])) err(`${p}.exit.joins`, "must be a river id");
          else river.exit = { kind: "joins", id: x["joins"] };
        } else err(`${p}.exit`, 'must be a direction, "coast", "lake" or { joins: <river id> }');
        out.rivers.push(river);
      });
      // Join targets exist, are rivers, and form no cycle.
      out.rivers.forEach((r, i) => {
        if (r.exit.kind !== "joins") return;
        const t = ids.get(r.exit.id);
        if (t === undefined) err(`rivers[${i}].exit.joins`, `unknown join target "${r.exit.id}"`);
        else if (t !== "river") err(`rivers[${i}].exit.joins`, `"${r.exit.id}" is a lake, not a river`);
        else if (r.exit.id === r.id) err(`rivers[${i}].exit.joins`, "a river cannot join itself");
      });
      const byId = new Map(out.rivers.map((r) => [r.id, r]));
      out.rivers.forEach((r, i) => {
        const seen = new Set<string>([r.id]);
        let cur: RiverSpecN | undefined = r;
        while (cur !== undefined && cur.exit.kind === "joins") {
          const nx: string = cur.exit.id;
          if (seen.has(nx)) {
            err(`rivers[${i}].exit.joins`, `join cycle through "${nx}"`);
            break;
          }
          seen.add(nx);
          cur = byId.get(nx);
        }
      });
    }
  }
  const h = raw["harbour"];
  if (h !== undefined) {
    if (!isObj(h)) err("harbour", "must be an object");
    else {
      unknownKeys(h, ["on", "sizeM"], "harbour");
      const hb = { on: "coast", sizeM: null as [number, number] | null };
      if (h["on"] === "coast") {
        if (c === undefined) err("harbour.on", 'harbour on "coast" needs a coast');
      } else if (typeof h["on"] !== "string" || !ids.has(h["on"])) err("harbour.on", 'must be "coast" or a river or lake id');
      if (typeof h["on"] === "string") hb.on = h["on"];
      if (h["sizeM"] !== undefined) {
        const s = h["sizeM"];
        if (!Array.isArray(s) || s.length !== 2 || !s.every((v) => isNum(v) && v >= 20 && v <= 2000)) err("harbour.sizeM", "must be [length, depth] in 20..2000 m");
        else hb.sizeM = [Math.max(s[0] as number, s[1] as number), Math.min(s[0] as number, s[1] as number)];
      }
      out.harbour = hb;
    }
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, spec: out };
}

/** The refusal message for spec errors (an `invalid-params` refusal through the strategy). */
export const specErrorMessage = (errors: readonly SpecError[], prefix = "water"): string =>
  "invalid-params: " + errors.slice(0, 8).map((e) => `${prefix}.${e.path}: ${e.message}`.replace(/\.$/, "")).join("; ");

/** Params as stored on the base layer (the WaterSpec itself, Json-typed). */
export type WaterParams = Json;
