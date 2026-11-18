// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// generate(): preset + seed + params → settlement (§7.3, §2.1–2.2).
import { qRect } from "../geom/quantize.ts";
import { checkInvariantsWith } from "../invariants/check.ts";
import type { Logger } from "../log.ts";
import { noopLogger } from "../log.ts";
import type { Json, Layer, Rect, Settlement } from "../model/types.ts";
import { FORMAT, SCHEMA_VERSION } from "../model/types.ts";
import { LIMITS } from "../model/validate.ts";
import type { Refusal } from "../ops/refusal.ts";
import { validateParams } from "../params.ts";
import type { Registries } from "../registry.ts";
import { defaultRegistries } from "../registry.ts";
import { CORE_VERSION } from "../version.ts";
import { runLayer } from "./run.ts";
import type { GenerateInput, GenerateResult } from "./types.ts";
import { StrategyRefused } from "./types.ts";

export interface GenerateOptions {
  logger?: Logger;
  signal?: AbortSignal;
  registries?: Registries;
}

export const DEFAULT_NAME = "Unnamed settlement";

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const aborted = (): GenerateResult => ({ ok: false, refusals: [{ code: "strategy-failed", message: "aborted" }] });

/** Merges preset layer params with caller params: objects merge shallowly, anything else replaces. */
export function mergeParams(base: Json, override: Json | undefined): Json {
  if (override === undefined) return structuredClone(base);
  if (isObj(base) && isObj(override)) return { ...structuredClone(base), ...structuredClone(override) } as Json;
  return structuredClone(override);
}

/** Era bounds of Layer.era (§8.3): integer calendar years 1000..1950, to ≥ from; null when valid. */
export function checkEra(e: unknown): string | null {
  if (!isObj(e)) return "era must be { from: number, to?: number }";
  const keys = Object.keys(e);
  if (keys.some((k) => k !== "from" && k !== "to")) return "era has only the fields from and to";
  const year = (v: unknown): boolean => typeof v === "number" && Number.isInteger(v) && v >= 1000 && v <= 1950;
  if (!year(e["from"])) return "era.from must be an integer year in 1000..1950";
  if (e["to"] !== undefined) {
    if (!year(e["to"])) return "era.to must be an integer year in 1000..1950";
    if ((e["to"] as number) < (e["from"] as number)) return "era.to must be ≥ era.from";
  }
  return null;
}

export function checkFrame(f: unknown): Refusal | null {
  if (!isObj(f) || !["minX", "minY", "maxX", "maxY"].every((k) => typeof f[k] === "number" && Number.isFinite(f[k]))) {
    return { code: "invalid-params", param: "frame", message: "frame must be { minX, minY, maxX, maxY } with finite numbers" };
  }
  const r = qRect(f as unknown as Rect);
  const w = r.maxX - r.minX;
  const h = r.maxY - r.minY;
  if (!(w > 0 && h > 0 && w <= LIMITS.frameSide && h <= LIMITS.frameSide)) {
    return { code: "invalid-params", param: "frame", message: `frame sides must be > 0 and ≤ ${LIMITS.frameSide} m` };
  }
  return null;
}

export function generate(input: GenerateInput, opts: GenerateOptions = {}): GenerateResult {
  const reg = opts.registries ?? defaultRegistries;
  const log = opts.logger ?? noopLogger;
  const refusals: Refusal[] = [];
  if (!isObj(input)) return { ok: false, refusals: [{ code: "invalid-params", message: "input must be an object" }] };
  const preset = typeof input.preset === "string" ? reg.presets.get(input.preset) : undefined;
  if (preset === undefined) {
    return { ok: false, refusals: [{ code: "invalid-params", param: "preset", message: `unknown preset ${JSON.stringify(input.preset)?.slice(0, 64)}; known: ${[...reg.presets.keys()].sort().join(", ")}` }] };
  }
  if (typeof input.seed !== "string" || input.seed.length > LIMITS.seedLength) {
    refusals.push({ code: "invalid-params", param: "seed", message: `seed must be a string of at most ${LIMITS.seedLength} characters` });
  }
  if (input.name !== undefined && (typeof input.name !== "string" || input.name.length < 1 || input.name.length > LIMITS.nameLength)) {
    refusals.push({ code: "invalid-params", param: "name", message: `name must be 1..${LIMITS.nameLength} characters` });
  }
  const frameIn = input.frame ?? preset.frame;
  const frameProblem = checkFrame(frameIn);
  if (frameProblem !== null) refusals.push(frameProblem);
  const params = input.params ?? {};
  if (!isObj(params)) refusals.push({ code: "invalid-params", param: "params", message: "params must be an object keyed by layer id" });
  else {
    for (const k of Object.keys(params).sort()) {
      if (!preset.layers.some((l) => l.id === k)) refusals.push({ code: "invalid-params", param: `params.${k}`, message: `preset "${preset.id}" has no layer "${k}"` });
    }
  }
  const eraIn = input.era ?? {};
  if (!isObj(eraIn)) refusals.push({ code: "invalid-params", param: "era", message: "era must be an object keyed by layer id" });
  else {
    for (const k of Object.keys(eraIn).sort()) {
      const problem = checkEra(eraIn[k]);
      if (!preset.layers.some((l) => l.id === k)) refusals.push({ code: "invalid-params", param: `era.${k}`, message: `preset "${preset.id}" has no layer "${k}"` });
      else if (problem !== null) refusals.push({ code: "invalid-params", param: `era.${k}`, message: problem });
    }
  }
  const frame = frameProblem === null ? qRect(frameIn) : { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  const layers: Layer[] = [];
  for (const pl of preset.layers) {
    const strategy = reg.strategies.get(pl.strategy);
    if (strategy === undefined) {
      refusals.push({ code: "strategy-failed", param: `params.${pl.id}`, message: `preset "${preset.id}" layer "${pl.id}" uses unregistered strategy "${pl.strategy}"` });
      continue;
    }
    if (strategy.kind !== pl.kind) {
      refusals.push({ code: "strategy-failed", message: `preset layer "${pl.id}" has kind "${pl.kind}" but strategy "${strategy.id}" produces "${strategy.kind}"` });
    }
    const merged = mergeParams(pl.params, isObj(params) ? (params[pl.id] as Json | undefined) : undefined);
    for (const p of validateParams(strategy.params, merged, { frame })) {
      refusals.push({ ...p, param: `params.${pl.id}${p.param !== undefined ? "." + p.param : ""}` });
    }
    const layer: Layer = { id: pl.id, kind: pl.kind, strategy: { id: strategy.id, version: strategy.version }, params: merged, generation: 0, locked: false };
    const eraOverride = isObj(eraIn) && Object.hasOwn(eraIn, pl.id) ? eraIn[pl.id] : undefined;
    const era = eraOverride ?? pl.era;
    if (era !== undefined) layer.era = era.to !== undefined ? { from: era.from, to: era.to } : { from: era.from };
    if (pl.culture !== undefined) layer.culture = pl.culture;
    layers.push(layer);
  }
  if (refusals.length > 0) return { ok: false, refusals };

  const model: Settlement = {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    name: input.name ?? DEFAULT_NAME,
    seed: input.seed,
    preset: preset.id,
    frame,
    meta: { core: CORE_VERSION },
    revision: 0,
    layers,
    terrain: null,
    water: {}, districts: {}, streetNodes: {}, streetEdges: {}, blocks: {}, lots: {}, buildings: {},
    landmarks: {}, walls: {}, gates: {}, railNodes: {}, railEdges: {}, stations: {},
    edits: [],
    nextEditSeq: 1,
  };
  for (let i = 0; i < layers.length; i++) {
    if (opts.signal?.aborted === true) return aborted();
    try {
      runLayer(model, i, reg, log, opts.signal);
    } catch (e) {
      if (e instanceof StrategyRefused) return { ok: false, refusals: [{ code: "strategy-failed", message: e.message }] };
      throw e;
    }
  }
  if (opts.signal?.aborted === true) return aborted();
  const violations = checkInvariantsWith(reg, model, "all");
  if (violations.length > 0) log.warn("generated model has invariant violations", { count: violations.length, first: violations[0] });
  return { ok: true, model, violations };
}
