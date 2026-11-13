// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The registries are the extension points (§6.2, §11): strategies, presets, operations, invariants,
// migrations. register* functions add to the process-wide defaults; createRegistries() gives an
// isolated copy (tests, embedders).
import type { LayerStrategy, Preset } from "./generate/types.ts";
import type { Invariant } from "./invariants/types.ts";
import { defaultMigrations, MigrationRegistry } from "./model/io.ts";
import { LAYER_ID_RE } from "./model/ids.ts";
import type { OperationDef } from "./ops/types.ts";
import { assertParamSpec } from "./params.ts";
import { qRect } from "./geom/quantize.ts";

export interface Registries {
  strategies: Map<string, LayerStrategy>;
  presets: Map<string, Preset>;
  operations: Map<string, OperationDef<any>>;
  invariants: Map<string, Invariant>;
  migrations: MigrationRegistry;
}

export const defaultRegistries: Registries = {
  strategies: new Map(),
  presets: new Map(),
  operations: new Map(),
  invariants: new Map(),
  migrations: defaultMigrations,
};

/** A new registry set, pre-filled with copies of everything registered in `from` (default: the defaults). */
export function createRegistries(from: Registries = defaultRegistries): Registries {
  return {
    strategies: new Map(from.strategies),
    presets: new Map(from.presets),
    operations: new Map(from.operations),
    invariants: new Map(from.invariants),
    migrations: from.migrations,
  };
}

const STRATEGY_ID_RE = /^[a-z][a-z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/;

export function addStrategy(r: Registries, s: LayerStrategy): void {
  if (typeof s !== "object" || s === null || typeof s.generate !== "function") throw new TypeError("registerStrategy: not a LayerStrategy");
  if (!STRATEGY_ID_RE.test(s.id)) throw new TypeError(`registerStrategy: bad id "${s.id}"`);
  if (!Number.isSafeInteger(s.version) || s.version < 1) throw new TypeError(`registerStrategy ${s.id}: version must be an integer ≥ 1`);
  if (!/^[a-zA-Z][a-zA-Z0-9_.-]{0,63}$/.test(s.kind)) throw new TypeError(`registerStrategy ${s.id}: bad kind "${s.kind}"`);
  assertParamSpec(`registerStrategy ${s.id}`, s.params);
  if (r.strategies.has(s.id)) throw new TypeError(`registerStrategy: duplicate strategy "${s.id}"`);
  r.strategies.set(s.id, s);
}

export function addPreset(r: Registries, p: Preset): void {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(p.id)) throw new TypeError(`registerPreset: bad id "${p.id}"`);
  if (r.presets.has(p.id)) throw new TypeError(`registerPreset: duplicate preset "${p.id}"`);
  if (!Array.isArray(p.layers) || p.layers.length === 0) throw new TypeError(`registerPreset ${p.id}: needs at least one layer`);
  const seen = new Set<string>();
  for (const l of p.layers) {
    if (!LAYER_ID_RE.test(l.id) || seen.has(l.id)) throw new TypeError(`registerPreset ${p.id}: bad or duplicate layer id "${l.id}"`);
    seen.add(l.id);
  }
  const f = qRect(p.frame);
  if (!(f.maxX - f.minX > 0 && f.maxY - f.minY > 0 && f.maxX - f.minX <= 24000 && f.maxY - f.minY <= 24000)) {
    throw new TypeError(`registerPreset ${p.id}: frame sides must be > 0 and ≤ 24000 m`);
  }
  r.presets.set(p.id, p);
}

export function addInvariant(r: Registries, inv: Invariant): void {
  if (!/^[A-Z][A-Z0-9]*-[0-9A-Za-z-]+$/.test(inv.id)) throw new TypeError(`registerInvariant: bad id "${inv.id}"`);
  if (r.invariants.has(inv.id)) throw new TypeError(`registerInvariant: duplicate invariant "${inv.id}"`);
  r.invariants.set(inv.id, inv);
}

export function registerStrategy(s: LayerStrategy): void {
  addStrategy(defaultRegistries, s);
}
export function registerPreset(p: Preset): void {
  addPreset(defaultRegistries, p);
}
export function registerInvariant(inv: Invariant): void {
  addInvariant(defaultRegistries, inv);
}
