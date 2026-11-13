// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Declarative parameter specs (§7.1.1), shared by operations and layer strategies.
import type { Rect } from "./geom/types.ts";
import { rectContainsPoint } from "./geom/basic.ts";
import { checkJson } from "./model/validate.ts";
import type { EntityKind, ReadonlyModel } from "./model/types.ts";
import { ENTITY_KINDS } from "./model/types.ts";
import type { RefusalCode } from "./ops/refusal.ts";

export type ParamType =
  | { type: "string"; minLength?: number; maxLength?: number; pattern?: string }
  | { type: "number"; min?: number; max?: number; integer?: true }
  | { type: "boolean" }
  | { type: "vec" }
  | { type: "id"; kind: EntityKind }
  | { type: "layerId" }
  | { type: "enum"; values: string[] }
  | { type: "json" };

export type ParamSpec = { [name: string]: ParamType & { optional?: true; doc: string } };

export interface ParamProblem {
  code: RefusalCode;
  param?: string;
  message: string;
  entity?: { kind: EntityKind; id: string };
}

export interface ParamEnv {
  model?: ReadonlyModel;
  frame?: Rect;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Checks a ParamSpec itself (at registration). Throws TypeError: a bad spec is a programmer error. */
export function assertParamSpec(owner: string, spec: ParamSpec): void {
  if (!isObj(spec)) throw new TypeError(`${owner}: params spec must be an object`);
  for (const [name, t] of Object.entries(spec)) {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) throw new TypeError(`${owner}: bad param name "${name}"`);
    if (!isObj(t) || typeof t.doc !== "string") throw new TypeError(`${owner}: param "${name}" needs a type and doc`);
    if (t.type === "id" && !ENTITY_KINDS.includes(t.kind)) throw new TypeError(`${owner}: param "${name}" has unknown kind`);
    if (t.type === "enum" && (!Array.isArray(t.values) || t.values.length === 0)) throw new TypeError(`${owner}: enum "${name}" needs values`);
    if (t.type === "string" && t.pattern !== undefined) new RegExp(t.pattern);
  }
}

/** Validates params against a spec. Returns every problem found (empty = valid). Never throws. */
export function validateParams(spec: ParamSpec, params: unknown, env: ParamEnv = {}): ParamProblem[] {
  const out: ParamProblem[] = [];
  if (!isObj(params)) return [{ code: "invalid-params", message: "params must be an object" }];
  for (const key of Object.keys(params).sort()) {
    if (!Object.hasOwn(spec, key)) out.push({ code: "invalid-params", param: key, message: `unknown parameter "${key.slice(0, 40)}"` });
  }
  for (const name of Object.keys(spec).sort()) {
    const t = spec[name]!;
    const v = Object.hasOwn(params, name) ? params[name] : undefined;
    if (v === undefined) {
      if (t.optional !== true) out.push({ code: "invalid-params", param: name, message: `missing required parameter "${name}"` });
      continue;
    }
    const p = checkOne(name, t, v, env);
    if (p !== null) out.push(p);
  }
  return out;
}

function checkOne(name: string, t: ParamType, v: unknown, env: ParamEnv): ParamProblem | null {
  const bad = (message: string, code: RefusalCode = "invalid-params"): ParamProblem => ({ code, param: name, message });
  switch (t.type) {
    case "string": {
      if (typeof v !== "string") return bad(`"${name}" must be a string`);
      const min = t.minLength ?? 0;
      const max = t.maxLength ?? 1000;
      if (v.length < min || v.length > max) return bad(`"${name}" length ${v.length} outside ${min}..${max}`);
      if (t.pattern !== undefined && !new RegExp(t.pattern).test(v)) return bad(`"${name}" does not match ${t.pattern}`);
      return null;
    }
    case "number":
      if (typeof v !== "number" || !Number.isFinite(v)) return bad(`"${name}" must be a finite number`);
      if (t.integer === true && !Number.isSafeInteger(v)) return bad(`"${name}" must be an integer`);
      if (t.min !== undefined && v < t.min) return bad(`"${name}" must be ≥ ${t.min}`);
      if (t.max !== undefined && v > t.max) return bad(`"${name}" must be ≤ ${t.max}`);
      return null;
    case "boolean":
      return typeof v === "boolean" ? null : bad(`"${name}" must be a boolean`);
    case "vec": {
      if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => typeof x === "number" && Number.isFinite(x))) {
        return bad(`"${name}" must be [x, y] with finite numbers`);
      }
      const frame = env.frame ?? env.model?.frame;
      if (frame !== undefined && !rectContainsPoint(frame, v as [number, number])) {
        return bad(`"${name}" [${v[0]}, ${v[1]}] is outside the frame`, "out-of-frame");
      }
      return null;
    }
    case "id": {
      if (typeof v !== "string" || v.length === 0 || v.length > 80) return bad(`"${name}" must be a ${t.kind} id`);
      const m = env.model;
      if (m === undefined) return null;
      const map = m[t.kind] as Readonly<Record<string, { demolishedBy?: string }>>;
      if (!Object.hasOwn(map, v)) return { code: "not-found", param: name, message: `no ${t.kind} with id "${v}"`, entity: { kind: t.kind, id: v } };
      const e = map[v]!;
      if (e.demolishedBy !== undefined) {
        return { code: "demolished", param: name, message: `${t.kind} "${v}" is demolished by layer "${e.demolishedBy}"`, entity: { kind: t.kind, id: v } };
      }
      return null;
    }
    case "layerId": {
      if (typeof v !== "string") return bad(`"${name}" must be a layer id`);
      const m = env.model;
      if (m !== undefined && !m.layers.some((l) => l.id === v)) return { code: "not-found", param: name, message: `no layer "${v.slice(0, 40)}"` };
      return null;
    }
    case "enum":
      return typeof v === "string" && t.values.includes(v) ? null : bad(`"${name}" must be one of ${t.values.join(", ")}`);
    case "json": {
      const issues = checkJson(v);
      return issues.length === 0 ? null : bad(`"${name}": ${issues[0]!.message}`);
    }
  }
}
