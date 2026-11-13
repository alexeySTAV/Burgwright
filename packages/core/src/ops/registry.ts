// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { assertParamSpec } from "../params.ts";
import type { Registries } from "../registry.ts";
import { defaultRegistries } from "../registry.ts";
import { ENTITY_KINDS } from "../model/types.ts";
import type { OperationDef, OperationInfo } from "./types.ts";

const OP_TYPE_RE = /^[a-z]+(\.[a-zA-Z]+)+$/;

export function addOperation(r: Registries, def: OperationDef<any>): void {
  if (typeof def !== "object" || def === null || typeof def.plan !== "function") throw new TypeError("registerOperation: not an OperationDef");
  if (typeof def.type !== "string" || !OP_TYPE_RE.test(def.type)) throw new TypeError(`registerOperation: bad type "${String(def.type)}"`);
  if (!Number.isSafeInteger(def.version) || def.version < 1) throw new TypeError(`registerOperation ${def.type}: version must be an integer ≥ 1`);
  if (def.edit !== "record" && def.edit !== "none") throw new TypeError(`registerOperation ${def.type}: edit must be "record" or "none"`);
  assertParamSpec(`registerOperation ${def.type}`, def.params);
  for (const t of def.targets) {
    const p = def.params[t.param];
    if (p === undefined || p.type !== "id" || p.kind !== t.kind) throw new TypeError(`registerOperation ${def.type}: target "${t.param}" must be an id param of kind ${t.kind}`);
  }
  for (const k of def.dependents) if (!ENTITY_KINDS.includes(k)) throw new TypeError(`registerOperation ${def.type}: unknown dependent kind "${k}"`);
  if (r.operations.has(def.type)) throw new TypeError(`registerOperation: duplicate operation "${def.type}"`);
  r.operations.set(def.type, def);
}

/** Registers an operation (§7.1.1) in `reg` (default: the process-wide registries). Throws TypeError on duplicate type. */
export function registerOperation(def: OperationDef<any>, reg: Registries = defaultRegistries): void {
  addOperation(reg, def);
}

export function listOperationsOf(r: Registries): OperationInfo[] {
  return [...r.operations.keys()].sort().map((type) => {
    const d = r.operations.get(type)!;
    return {
      type: d.type, version: d.version, summary: d.summary, params: structuredClone(d.params),
      targets: d.targets.map((t) => ({ ...t })), dependents: [...d.dependents], edit: d.edit,
    };
  });
}

/** type, version, summary, params, targets (sorted by type). */
export function listOperations(): OperationInfo[] {
  return listOperationsOf(defaultRegistries);
}
