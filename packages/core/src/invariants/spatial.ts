// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Spatial and reverse-reference index over a model, for scoped invariants (FR-22, §5).
// A session registers an index it keeps up to date; anything else gets a freshly built one.
import { SpatialGrid } from "../geom/grid.ts";
import type { Rect } from "../geom/types.ts";
import { entityBBox } from "../generate/geomfields.ts";
import { referencesOf } from "../generate/refs.ts";
import type { EntityKind, Id, ReadonlyModel } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";

export interface ModelIndex {
  /** Ids of `kind` whose bbox intersects r, sorted (demolished included; callers filter). */
  query(kind: EntityKind, r: Rect): Id[];
  /** Entities whose references point at (kind, id), sorted by kind then id. */
  referrers(kind: EntityKind, id: Id): { kind: EntityKind; id: Id }[];
}

/** Grid cell size in metres. [OVERRIDE IF NEEDED] */
export const INDEX_CELL_M = 100;

const refKey = (kind: EntityKind, id: Id): string => `${kind}:${id}`;

/** A mutable index built from a model, updatable entity by entity. */
export class EntityIndex implements ModelIndex {
  private readonly grids = new Map<EntityKind, SpatialGrid>();
  private readonly refsTo = new Map<string, Set<string>>();

  constructor(model?: ReadonlyModel) {
    for (const k of ENTITY_KINDS) this.grids.set(k, new SpatialGrid(INDEX_CELL_M));
    if (model !== undefined) {
      for (const k of ENTITY_KINDS) {
        const map = model[k] as Readonly<Record<Id, unknown>>;
        for (const id of Object.keys(map)) this.add(k, id, map[id]);
      }
    }
  }

  add(kind: EntityKind, id: Id, e: unknown): void {
    const bb = entityBBox(e);
    if (bb !== null) this.grids.get(kind)!.insert(id, bb);
    for (const r of referencesOf(kind, e)) {
      const key = refKey(r.kind, r.id);
      let s = this.refsTo.get(key);
      if (s === undefined) this.refsTo.set(key, (s = new Set()));
      s.add(refKey(kind, id));
    }
  }

  remove(kind: EntityKind, id: Id, e: unknown): void {
    this.grids.get(kind)!.remove(id);
    for (const r of referencesOf(kind, e)) {
      const key = refKey(r.kind, r.id);
      const s = this.refsTo.get(key);
      if (s === undefined) continue;
      s.delete(refKey(kind, id));
      if (s.size === 0) this.refsTo.delete(key);
    }
  }

  /** Replaces the indexed state of one entity: before → after (either may be undefined). */
  update(kind: EntityKind, id: Id, before: unknown, after: unknown): void {
    if (before !== undefined) this.remove(kind, id, before);
    if (after !== undefined) this.add(kind, id, after);
  }

  query(kind: EntityKind, r: Rect): Id[] {
    return this.grids.get(kind)!.query(r);
  }

  referrers(kind: EntityKind, id: Id): { kind: EntityKind; id: Id }[] {
    const s = this.refsTo.get(refKey(kind, id));
    if (s === undefined) return [];
    return [...s].sort().map((k) => {
      const i = k.indexOf(":");
      return { kind: k.slice(0, i) as EntityKind, id: k.slice(i + 1) };
    });
  }
}

const registered = new WeakMap<object, ModelIndex>();

/** Associates a maintained index with a model object (or draft view). */
export function registerIndex(model: object, index: ModelIndex): void {
  registered.set(model, index);
}
export function unregisterIndex(model: object): void {
  registered.delete(model);
}

/** The registered index of a model, or a freshly built one (never cached: models may be mutated). */
export function indexFor(model: ReadonlyModel): ModelIndex {
  return registered.get(model) ?? new EntityIndex(model);
}
