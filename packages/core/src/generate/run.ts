// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Runs one layer's strategy against the model and commits its validated output (§7.3).
// Shared by generate() and layer.regenerate.
import type { Logger } from "../log.ts";
import { createIdAllocator, generatedScope, parseIdForKind } from "../model/ids.ts";
import type { IdAllocator } from "../model/ids.ts";
import type { AnyEntity, EntityKind, Id, Settlement, Terrain } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";
import { validateEntity } from "../model/validate.ts";
import { q, qVec } from "../geom/quantize.ts";
import type { Registries } from "../registry.ts";
import { streamFor } from "../rng/rng.ts";
import { quantizeEntity } from "./geomfields.ts";
import { referencesOf } from "./refs.ts";
import { StrategyError, StrategyRefused } from "./types.ts";
import type { LayerOutput, StrategyRefusal } from "./types.ts";
import { readonlyView } from "./view.ts";

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * The stream root of a layer: [settlementSeed, seedKey] (§7.1.4 step 3, amendment 1 C1). The
 * generation counter is part of the layer's ids but deliberately not of its streams, so a regenerate
 * without a new seed over unchanged lower layers reproduces the same layout under new ids.
 */
export function layerRng(model: { seed: string }, layer: { id: string; seed?: string }) {
  const seedKey = layer.seed ?? layer.id;
  return (...path: (string | number)[]) => streamFor(model.seed, seedKey, ...path);
}

/**
 * Runs the strategy of model.layers[index] with the current model as `below` and commits the output
 * in place. Entities of this and higher layers must already be cleared. Throws StrategyError when
 * the strategy breaks the output contract or is missing.
 */
export function runLayer(model: Settlement, index: number, reg: Registries, log: Logger, signal?: AbortSignal): { created: { kind: EntityKind; id: Id }[]; demolished: { kind: EntityKind; id: Id }[] } {
  const layer = model.layers[index]!;
  const strategy = reg.strategies.get(layer.strategy.id);
  if (strategy === undefined) throw new StrategyError(layer.strategy.id, "unknown-strategy", `no strategy "${layer.strategy.id}" is registered`);
  const sid = strategy.id;
  const inner = createIdAllocator(generatedScope(layer.id, layer.generation));
  const issued = new Set<string>();
  const ids: IdAllocator = {
    next(kind) {
      const id = inner.next(kind);
      issued.add(id);
      return id;
    },
  };
  const ctx = {
    layer: readonlyView(layer) as unknown as typeof layer,
    below: readonlyView(model),
    frame: { ...model.frame },
    rng: layerRng(model, layer),
    ids,
    log,
    ...(signal !== undefined ? { signal } : {}),
  };
  let out: LayerOutput | StrategyRefusal;
  try {
    out = strategy.generate(ctx);
  } catch (e) {
    if (e instanceof StrategyError) throw e;
    if (signal?.aborted === true) throw e;
    throw new StrategyError(sid, "threw", `strategy threw: ${(e as Error)?.stack ?? String(e)}`);
  }
  if (isObj(out) && Object.hasOwn(out, "refuse")) {
    const r = (out as { refuse: unknown }).refuse;
    if (!isObj(r) || typeof r["message"] !== "string" || r["message"].length === 0 || r["message"].length > 1000) {
      throw new StrategyError(sid, "bad-output", "a refusal is { refuse: { message: string (1–1000 chars) } }");
    }
    throw new StrategyRefused(sid, r["message"]);
  }
  const output = out as LayerOutput;
  if (!isObj(out) || !isObj(output.entities) || !Array.isArray(output.demolish)) {
    throw new StrategyError(sid, "bad-output", "output must be { entities: {...}, demolish: [...] }");
  }
  const layerIds = model.layers.map((l) => l.id);
  const batch = new Map<Id, { kind: EntityKind; e: AnyEntity }>();
  for (const key of Object.keys(output.entities)) {
    if (!ENTITY_KINDS.includes(key as EntityKind)) throw new StrategyError(sid, "bad-output", `unknown entity kind "${key}"`);
  }
  for (const kind of ENTITY_KINDS) {
    const list = (output.entities as Record<string, unknown>)[kind];
    if (list === undefined) continue;
    if (!Array.isArray(list)) throw new StrategyError(sid, "bad-output", `entities.${kind} must be an array`);
    for (const raw of list) {
      const id = isObj(raw) && typeof raw["id"] === "string" ? raw["id"] : "?";
      const ent = { kind, id };
      if (!issued.has(id)) throw new StrategyError(sid, "foreign-id", "entity ids must come from ctx.ids", ent);
      if (batch.has(id) || Object.hasOwn(model[kind], id)) {
        throw new StrategyError(sid, "duplicate-id", "id used twice", ent);
      }
      const e = quantizeEntity(structuredClone(raw) as AnyEntity);
      if (e.layer !== layer.id) throw new StrategyError(sid, "wrong-layer", `entity layer must be "${layer.id}"`, ent);
      if (e.origin !== "generated") throw new StrategyError(sid, "wrong-origin", 'entity origin must be "generated"', ent);
      const issues = validateEntity(kind, e, layerIds);
      if (issues.length > 0) {
        throw new StrategyError(sid, "invalid-entity", issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join("; "), ent);
      }
      if (e.demolishedBy !== undefined) throw new StrategyError(sid, "invalid-entity", "new entities cannot be demolished", ent);
      batch.set(id, { kind, e });
    }
  }
  // The allocator encodes the kind in the prefix; a strategy must not file an id under another kind.
  for (const [id, { kind }] of batch) {
    if (!kindMatchesId(kind, id)) throw new StrategyError(sid, "foreign-id", "id prefix does not match the entity kind", { kind, id });
  }
  for (const [id, { kind, e }] of batch) {
    for (const ref of referencesOf(kind, e)) {
      const inBatch = batch.get(ref.id);
      const ok = inBatch !== undefined ? inBatch.kind === ref.kind : Object.hasOwn(model[ref.kind], ref.id);
      if (!ok) throw new StrategyError(sid, "dangling-reference", `${ref.field} → ${ref.kind} "${ref.id}" does not exist`, { kind, id });
    }
  }
  let terrain: Terrain | undefined;
  if (output.terrain !== undefined) {
    if (index !== 0) throw new StrategyError(sid, "terrain-not-bottom", "only the bottom layer may set terrain");
    const t = structuredClone(output.terrain);
    if (!isObj(t) || !Array.isArray(t.heights)) throw new StrategyError(sid, "bad-output", "terrain must be a Terrain");
    terrain = { cellM: q(t.cellM), origin: qVec(t.origin), cols: t.cols, rows: t.rows, heights: t.heights.map(q) };
    if (!(terrain.cellM > 0) || terrain.heights.length !== terrain.cols * terrain.rows || !terrain.heights.every(Number.isFinite)) {
      throw new StrategyError(sid, "bad-output", "terrain: cellM > 0, finite heights, heights.length = cols × rows");
    }
  }
  const demolished: { kind: EntityKind; id: Id }[] = [];
  const seenDemolish = new Set<string>();
  for (const d of output.demolish) {
    if (!isObj(d) || typeof d["id"] !== "string" || !ENTITY_KINDS.includes(d["kind"] as EntityKind) || typeof d["reason"] !== "string") {
      throw new StrategyError(sid, "bad-output", "demolish entries are { kind, id, reason }");
    }
    const kind = d["kind"] as EntityKind;
    const id = d["id"];
    const ent = { kind, id };
    const target = (model[kind] as Record<string, AnyEntity>)[id];
    if (!Object.hasOwn(model[kind], id) || target === undefined) throw new StrategyError(sid, "demolish-invalid", "demolition target does not exist in a lower layer", ent);
    if (target.protected === true) throw new StrategyError(sid, "protected-demolition", "protected entities cannot be demolished", ent);
    if (target.demolishedBy !== undefined || seenDemolish.has(`${kind}:${id}`)) {
      throw new StrategyError(sid, "demolish-invalid", `already demolished by "${target.demolishedBy ?? layer.id}"`, ent);
    }
    seenDemolish.add(`${kind}:${id}`);
    demolished.push(ent);
  }
  // Commit.
  const created: { kind: EntityKind; id: Id }[] = [];
  for (const [id, { kind, e }] of batch) {
    (model[kind] as Record<string, AnyEntity>)[id] = e;
    created.push({ kind, id });
  }
  // Replace, never mutate: lower-layer entity objects may be shared with an undo history.
  for (const { kind, id } of demolished) {
    const map = model[kind] as Record<string, AnyEntity>;
    map[id] = { ...map[id]!, demolishedBy: layer.id };
  }
  if (terrain !== undefined) model.terrain = terrain;
  log.debug("layer generated", { layer: layer.id, strategy: sid, generation: layer.generation, created: created.length, demolished: demolished.length });
  return { created, demolished };
}

function kindMatchesId(kind: EntityKind, id: string): boolean {
  return parseIdForKind(id, kind) !== null;
}
