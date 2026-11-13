// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:fmg-assistant
//
// Copy-on-write draft over a base model (§7.1.1). The base is never touched: every changed entity
// is a new object in an overlay; `model` materializes a read-only view that shares unchanged maps.
import { rectsIntersect } from "../geom/basic.ts";
import type { Rect } from "../geom/types.ts";
import { entityBBox, quantizeEntity, quantizePatch } from "../generate/geomfields.ts";
import { referencesOf } from "../generate/refs.ts";
import type { ModelIndex } from "../invariants/spatial.ts";
import { registerIndex } from "../invariants/spatial.ts";
import type { AnyEntity, EditRecord, EntityKind, Id, Layer, ReadonlyModel, Settlement, Terrain } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";
import type { Draft, Flag } from "./types.ts";

type Overlay = Map<EntityKind, Map<Id, AnyEntity | null>>;

export interface EntityChange {
  kind: EntityKind;
  id: Id;
  before: AnyEntity | undefined;
  after: AnyEntity | undefined;
}

export interface DraftCheckpoint {
  ent: Overlay;
  layers: Layer[] | null;
  name: string | null;
  terrain: { v: Terrain | null } | null;
  edits: EditRecord[] | null;
  flags: number;
}

const cloneOverlay = (o: Overlay): Overlay => new Map([...o].map(([k, m]) => [k, new Map(m)]));

export class DraftImpl implements Draft {
  private ent: Overlay = new Map();
  private layersOv: Layer[] | null = null;
  private nameOv: string | null = null;
  private terrainOv: { v: Terrain | null } | null = null;
  private editsOv: EditRecord[] | null = null;
  private view: Settlement | null = null;
  readonly flags: Flag[] = [];
  /** Ids touched since the last resetTouched(), as "kind:id". */
  touched = new Set<string>();
  /** Ids created since the last resetTouched(). */
  createdNow: { kind: EntityKind; id: Id }[] = [];

  readonly base: Settlement;
  private readonly baseIndex: ModelIndex;

  constructor(base: Settlement, baseIndex: ModelIndex) {
    this.base = base;
    this.baseIndex = baseIndex;
  }

  // ---- reads ---------------------------------------------------------------------------------
  private raw(kind: EntityKind, id: Id): AnyEntity | undefined {
    const ov = this.ent.get(kind);
    if (ov !== undefined && ov.has(id)) return ov.get(id) ?? undefined;
    const map = this.base[kind] as Record<Id, AnyEntity>;
    return Object.hasOwn(map, id) ? map[id] : undefined;
  }

  get(kind: EntityKind, id: Id): never {
    return this.raw(kind, id) as never;
  }

  all(kind: EntityKind): never {
    const ids = new Set(Object.keys(this.base[kind]));
    for (const [id, v] of this.ent.get(kind) ?? []) {
      if (v === null) ids.delete(id);
      else ids.add(id);
    }
    return [...ids].sort().map((id) => this.raw(kind, id)!) as never;
  }

  queryBox(kind: EntityKind, rect: Rect): never {
    return this.index()
      .query(kind, rect)
      .map((id) => this.raw(kind, id))
      .filter((e): e is AnyEntity => e !== undefined && e.demolishedBy === undefined) as never;
  }

  get layers(): readonly Layer[] {
    return this.layersOv ?? this.base.layers;
  }
  get edits(): readonly EditRecord[] {
    return this.editsOv ?? this.base.edits;
  }

  // ---- writes --------------------------------------------------------------------------------
  private put(kind: EntityKind, id: Id, e: AnyEntity | null): void {
    let ov = this.ent.get(kind);
    if (ov === undefined) this.ent.set(kind, (ov = new Map()));
    ov.set(id, e);
    this.touched.add(`${kind}:${id}`);
    this.view = null;
  }

  create(kind: EntityKind, entity: AnyEntity): Id {
    const id = entity.id;
    if (typeof id !== "string" || this.raw(kind, id) !== undefined) throw new TypeError(`Draft.create: ${kind} "${id}" already exists or has no id`);
    this.put(kind, id, quantizeEntity(structuredClone(entity)));
    this.createdNow.push({ kind, id });
    return id;
  }

  update(kind: EntityKind, id: Id, patch: Record<string, unknown>): void {
    const cur = this.raw(kind, id);
    if (cur === undefined) throw new TypeError(`Draft.update: no ${kind} "${id}"`);
    if ("id" in patch || "layer" in patch || "origin" in patch) throw new TypeError("Draft.update: id, layer and origin are immutable");
    const next: Record<string, unknown> = { ...(cur as unknown as Record<string, unknown>) };
    const q = quantizePatch(structuredClone(patch));
    for (const [k, v] of Object.entries(q)) {
      if (v === undefined) delete next[k];
      else next[k] = v;
    }
    this.put(kind, id, next as unknown as AnyEntity);
  }

  delete(kind: EntityKind, id: Id): void {
    if (this.raw(kind, id) === undefined) throw new TypeError(`Draft.delete: no ${kind} "${id}"`);
    this.put(kind, id, null);
  }

  demolish(kind: EntityKind, id: Id, byLayer: string): void {
    this.update(kind, id, { demolishedBy: byLayer });
  }

  restore(kind: EntityKind, id: Id): void {
    this.update(kind, id, { demolishedBy: undefined });
  }

  setLayer(layer: Layer): void {
    const i = this.layers.findIndex((l) => l.id === layer.id);
    if (i < 0) throw new TypeError(`Draft.setLayer: no layer "${layer.id}"`);
    const next = [...this.layers];
    next[i] = structuredClone(layer);
    this.layersOv = next;
    this.view = null;
  }

  setName(name: string): void {
    this.nameOv = name;
    this.view = null;
  }

  setTerrain(t: Terrain | null): void {
    this.terrainOv = { v: t };
    this.view = null;
  }

  setEdits(edits: EditRecord[]): void {
    this.editsOv = edits;
    this.view = null;
  }

  /** Replaces the draft state with `work`: entity maps (by object identity), layers and terrain. */
  syncFrom(work: Settlement): void {
    const cur = this.model as unknown as Settlement;
    for (const kind of ENTITY_KINDS) {
      const a = cur[kind] as Record<Id, AnyEntity>;
      const b = work[kind] as Record<Id, AnyEntity>;
      if (a === b) continue;
      for (const id of Object.keys(a)) if (!Object.hasOwn(b, id)) this.put(kind, id, null);
      for (const id of Object.keys(b)) if (!Object.hasOwn(a, id) || a[id] !== b[id]) this.put(kind, id, b[id]!);
    }
    this.layersOv = work.layers.map((l) => structuredClone(l));
    if (work.terrain !== this.terrain) this.terrainOv = { v: work.terrain };
    this.view = null;
  }

  flag(f: Flag): void {
    this.flags.push(f);
  }

  // ---- bookkeeping ---------------------------------------------------------------------------
  resetTouched(): void {
    this.touched = new Set();
    this.createdNow = [];
  }

  checkpoint(): DraftCheckpoint {
    return { ent: cloneOverlay(this.ent), layers: this.layersOv, name: this.nameOv, terrain: this.terrainOv, edits: this.editsOv, flags: this.flags.length };
  }

  rollback(cp: DraftCheckpoint): void {
    this.ent = cloneOverlay(cp.ent);
    this.layersOv = cp.layers;
    this.nameOv = cp.name;
    this.terrainOv = cp.terrain;
    this.editsOv = cp.edits;
    this.flags.length = cp.flags;
    this.view = null;
  }

  /** Entity changes against the base, sorted by kind order then id; no-op writes are dropped. */
  changes(): EntityChange[] {
    const out: EntityChange[] = [];
    for (const kind of ENTITY_KINDS) {
      const ov = this.ent.get(kind);
      if (ov === undefined) continue;
      const base = this.base[kind] as Record<Id, AnyEntity>;
      for (const id of [...ov.keys()].sort()) {
        const before = Object.hasOwn(base, id) ? base[id] : undefined;
        const after = ov.get(id) ?? undefined;
        if (before === after) continue;
        if (before !== undefined && after !== undefined && sameJson(before, after)) continue;
        out.push({ kind, id, before, after });
      }
    }
    return out;
  }

  get layersChanged(): boolean {
    return this.layersOv !== null;
  }
  get nameChanged(): boolean {
    return this.nameOv !== null && this.nameOv !== this.base.name;
  }
  get terrainChanged(): boolean {
    return this.terrainOv !== null;
  }
  get editsChanged(): boolean {
    return this.editsOv !== null;
  }
  get name(): string {
    return this.nameOv ?? this.base.name;
  }
  get terrain(): Terrain | null {
    return this.terrainOv !== null ? this.terrainOv.v : this.base.terrain;
  }

  /** The draft state as a model. Unchanged entity maps are shared with the base (read-only!). */
  get model(): ReadonlyModel {
    if (this.view === null) {
      const v: Settlement = { ...this.base, name: this.name, layers: this.layers as Layer[], terrain: this.terrain, edits: this.edits as EditRecord[] };
      for (const [kind, ov] of this.ent) {
        const map = Object.assign({}, this.base[kind]) as Record<Id, AnyEntity>;
        for (const [id, e] of ov) {
          if (e === null) delete map[id];
          else map[id] = e;
        }
        (v as unknown as Record<string, unknown>)[kind] = map;
      }
      this.view = v;
      registerIndex(v, this.index());
    }
    return this.view as ReadonlyModel;
  }

  /** The base index overlaid with this draft's entity changes. */
  index(): ModelIndex {
    const ent = this.ent;
    const baseIdx = this.baseIndex;
    return {
      query(kind, r) {
        const ov = ent.get(kind);
        const out = new Set<Id>();
        for (const id of baseIdx.query(kind, r)) if (ov === undefined || !ov.has(id)) out.add(id);
        if (ov !== undefined) {
          for (const [id, e] of ov) {
            if (e === null) continue;
            const bb = entityBBox(e);
            if (bb !== null && rectsIntersect(bb, r)) out.add(id);
          }
        }
        return [...out].sort();
      },
      referrers(kind, id) {
        const out = new Map<string, { kind: EntityKind; id: Id }>();
        for (const r of baseIdx.referrers(kind, id)) {
          const ov = ent.get(r.kind);
          if (ov !== undefined && ov.has(r.id)) continue; // re-evaluated below from the overlay
          out.set(`${r.kind}:${r.id}`, r);
        }
        for (const [k, ov] of ent) {
          for (const [rid, e] of ov) {
            if (e === null) continue;
            if (referencesOf(k, e).some((x) => x.kind === kind && x.id === id)) out.set(`${k}:${rid}`, { kind: k, id: rid });
          }
        }
        return [...out.keys()].sort().map((key) => out.get(key)!);
      },
    };
  }
}

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => sameJson(x, bb[i]));
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const ak = Object.keys(ao).filter((k) => ao[k] !== undefined);
  const bk = Object.keys(bo).filter((k) => bo[k] !== undefined);
  return ak.length === bk.length && ak.every((k) => Object.hasOwn(bo, k) && sameJson(ao[k], bo[k]));
}

export { sameJson };
