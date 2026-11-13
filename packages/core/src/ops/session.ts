// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:fmg-assistant
//
// Sessions: propose → proposal (refusals or a previewed change), atomic apply, undo/redo (§7.1.2).
import { rectUnion } from "../geom/basic.ts";
import type { Rect } from "../geom/types.ts";
import { entityBBox } from "../generate/geomfields.ts";
import { checkInvariantsWith, violationKey } from "../invariants/check.ts";
import { EntityIndex, registerIndex } from "../invariants/spatial.ts";
import type { Scope, Violation } from "../invariants/types.ts";
import type { Logger } from "../log.ts";
import { noopLogger } from "../log.ts";
import { createIdAllocator, editScope } from "../model/ids.ts";
import type { IdAllocator } from "../model/ids.ts";
import type { AnyEntity, DeepReadonly, EditRecord, EntityKind, Id, Json, Layer, LayerId, Settlement, Terrain } from "../model/types.ts";
import { validateEntity } from "../model/validate.ts";
import { validateParams } from "../params.ts";
import type { Registries } from "../registry.ts";
import { defaultRegistries } from "../registry.ts";
import { streamFor } from "../rng/rng.ts";
import { DraftImpl, sameJson } from "./draft.ts";
import type { EntityChange } from "./draft.ts";
import { locatorOf } from "./locator.ts";
import type { Refusal } from "./refusal.ts";
import type {
  ApplyResult, ChangeSummary, Flag, Invalidation, OpCall, OperationDef, OpContext, Proposal, Session, SessionOptions,
} from "./types.ts";

/** Largest batch accepted by propose. [OVERRIDE IF NEEDED] */
export const MAX_BATCH = 1000;

/** What built-in ops with extra needs (layer.regenerate) see beyond OpContext. */
export interface InternalOpContext extends OpContext {
  internal: {
    registries: Registries;
    log: Logger;
    signal: AbortSignal | undefined;
    revision: number;
    /** Run the invariants on the whole model instead of scoped (§7.1.4 step 6). */
    requireFullCheck(): void;
    /** Mark entities as the op's direct product (not flagged as side effects). */
    markDirect(kind: EntityKind, id: Id): void;
    /** The draft as its concrete class (edit log, terrain). */
    draft: DraftImpl;
  };
}

type Ok = Extract<Proposal, { ok: true }>;

interface PlannedOp {
  index: number;
  def: OperationDef<any>;
  params: Json;
  targets: { param: string; id: Id; locator: EditRecord["targets"][number]["locator"] }[];
  created: { kind: EntityKind; id: Id }[];
  touched: Set<string>;
  seq: number | undefined;
}

interface Internal {
  draft: DraftImpl;
  changes: EntityChange[];
  records: EditRecord[];
}

interface UndoEntry {
  changes: EntityChange[];
  layers: [Layer[], Layer[]];
  name: [string, string];
  terrain: [Terrain | null, Terrain | null];
  edits: [EditRecord[], EditRecord[]];
  nextEditSeq: [number, number];
  summary: ChangeSummary;
  invalidates: Invalidation;
  batch: OpCall[];
}

let sessionCounter = 0;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

const NO_IDS: IdAllocator = {
  next() {
    throw new TypeError('operations with edit: "none" cannot allocate edit ids');
  },
};

class SessionImpl implements Session {
  private readonly sid = `s${++sessionCounter}`;
  private readonly m: Settlement;
  private readonly index: EntityIndex;
  private readonly reg: Registries;
  private readonly log: Logger;
  private readonly signal: AbortSignal | undefined;
  private readonly undoStack: UndoEntry[] = [];
  private readonly redoStack: UndoEntry[] = [];
  private readonly issued = new WeakMap<object, Internal>();
  private proposals = 0;

  constructor(model: Settlement, opts: SessionOptions) {
    this.m = structuredClone(model);
    this.index = new EntityIndex(this.m);
    registerIndex(this.m, this.index);
    this.reg = opts.registries ?? defaultRegistries;
    this.log = opts.logger ?? noopLogger;
    this.signal = opts.signal;
  }

  get model(): DeepReadonly<Settlement> {
    return this.m as DeepReadonly<Settlement>;
  }
  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  propose(batch: OpCall[]): Proposal {
    if (!Array.isArray(batch) || batch.length === 0) return refuse([{ code: "invalid-params", message: "a batch is a non-empty array of { op, params }" }]);
    if (batch.length > MAX_BATCH) return refuse([{ code: "invalid-params", message: `a batch holds at most ${MAX_BATCH} operations` }]);
    const refusals: Refusal[] = [];
    const defs: (OperationDef<any> | undefined)[] = batch.map((call, i) => {
      if (!isObj(call) || typeof call.op !== "string" || !Object.keys(call).every((k) => k === "op" || k === "params")) {
        refusals.push({ code: "invalid-params", opIndex: i, message: "each batch entry is { op: string, params: object }" });
        return undefined;
      }
      const def = this.reg.operations.get(call.op);
      if (def === undefined) {
        refusals.push({ code: "unknown-op", opIndex: i, message: `unknown operation "${call.op.slice(0, 64)}"` });
        return undefined;
      }
      for (const p of validateParams(def.params, call.params ?? {}, { model: this.m })) refusals.push({ ...p, opIndex: i });
      return def;
    });
    if (refusals.length > 0) return refuse(refusals);

    const draft = new DraftImpl(this.m, this.index);
    const planned: PlannedOp[] = [];
    let seq = this.m.nextEditSeq;
    let fullCheck = false;
    const direct = new Set<string>();
    for (let i = 0; i < batch.length; i++) {
      const def = defs[i]!;
      const params = structuredClone((batch[i]!.params ?? {}) as Json);
      const cp = draft.checkpoint();
      draft.resetTouched();
      const opRefusals: Refusal[] = [];
      const targets: PlannedOp["targets"] = [];
      for (const t of def.targets) {
        const id = (params as Record<string, unknown>)[t.param];
        if (typeof id !== "string") continue;
        const e = draft.get(t.kind, id) as AnyEntity | undefined;
        if (e === undefined) opRefusals.push({ code: "not-found", opIndex: i, param: t.param, entity: { kind: t.kind, id }, message: `no ${t.kind} "${id}" (removed earlier in this batch?)` });
        else if (e.demolishedBy !== undefined) opRefusals.push({ code: "demolished", opIndex: i, param: t.param, entity: { kind: t.kind, id }, message: `${t.kind} "${id}" is demolished by layer "${e.demolishedBy}"` });
        else {
          targets.push({ param: t.param, id, locator: locatorOf(t.kind, e) });
          direct.add(`${t.kind}:${id}`);
        }
      }
      if (opRefusals.length === 0 && def.check !== undefined) {
        for (const r of def.check(draft.model, params) ?? []) opRefusals.push({ ...r, opIndex: i });
      }
      const opSeq = def.edit === "record" ? seq : undefined;
      if (opRefusals.length === 0) {
        const ctx: InternalOpContext = {
          rng: (...path) => streamFor(this.m.seed, "op", def.type, this.m.revision, ...path),
          ids: opSeq !== undefined ? createIdAllocator(editScope(opSeq)) : NO_IDS,
          layers: draft.layers,
          internal: {
            registries: this.reg, log: this.log, signal: this.signal, revision: this.m.revision, draft,
            requireFullCheck: () => (fullCheck = true),
            markDirect: (kind, id) => direct.add(`${kind}:${id}`),
          },
        };
        const planR = def.plan(draft, params, ctx) ?? [];
        for (const r of planR) opRefusals.push({ ...r, opIndex: i });
      }
      if (opRefusals.length > 0) {
        refusals.push(...opRefusals);
        draft.rollback(cp);
        continue;
      }
      for (const c of draft.createdNow) direct.add(`${c.kind}:${c.id}`);
      planned.push({ index: i, def, params, targets, created: [...draft.createdNow], touched: new Set(draft.touched), seq: opSeq });
      if (opSeq !== undefined) seq++;
    }
    if (refusals.length > 0) return refuse(refusals);

    const changes = draft.changes();
    const layerIds = draft.layers.map((l) => l.id);
    for (const c of changes) {
      if (c.after === undefined) continue;
      const issues = validateEntity(c.kind, c.after, layerIds);
      if (issues.length > 0) {
        const op = attribute(planned, [{ kind: c.kind, id: c.id }]);
        throw new TypeError(`operation ${batch[op]!.op} produced an invalid ${c.kind} "${c.id}": ${issues[0]!.path} ${issues[0]!.message}`);
      }
    }

    // Invariants: new violations refuse, pre-existing ones are reported (§7.1.2).
    const bbox = changes.reduce<Rect | null>((r, c) => rectUnion(rectUnion(r, entityBBox(c.before)), entityBBox(c.after)), null);
    const scope: Scope = fullCheck ? "all" : { ids: changes.map((c) => c.id), bbox };
    const after = checkInvariantsWith(this.reg, draft.model, scope);
    const before = checkInvariantsWith(this.reg, this.m, scope);
    const beforeKeys = new Set(before.map(violationKey));
    const fresh = after.filter((v) => !beforeKeys.has(violationKey(v)));
    const preexisting = after.filter((v) => beforeKeys.has(violationKey(v)));
    if (fresh.length > 0) {
      return refuse(fresh.map((v) => {
        const r: Refusal = { code: "invariant-violation", invariant: v.invariant, message: v.message, opIndex: attribute(planned, v.entities) };
        if (v.entities[0] !== undefined) r.entity = v.entities[0];
        return r;
      }));
    }

    const records: EditRecord[] = [];
    for (const p of planned) {
      if (p.seq === undefined) continue;
      const layers = [...p.targets.map((t) => t.locator.layer), ...p.created.map((c) => (draft.get(c.kind, c.id) as AnyEntity | undefined)?.layer)].filter((x): x is string => x !== undefined);
      const order = new Map(draft.layers.map((l, i) => [l.id, i]));
      const top = layers.sort((a, b) => order.get(b)! - order.get(a)!)[0] ?? draft.layers[0]!.id;
      records.push({ seq: p.seq, op: p.def.type, opVersion: p.def.version, params: p.params, layer: top, targets: p.targets, created: p.created.map((c) => c.id) });
    }

    const summary = summarize(changes, draft.layers, this.m.layers);
    summary.settlement = settlementFields(this.m, draft);
    const flagged: Flag[] = [...draft.flags];
    for (const c of changes) {
      const ent = { kind: c.kind, id: c.id };
      const wasDem = c.before?.demolishedBy;
      const isDem = c.after?.demolishedBy;
      if (c.before !== undefined && c.after !== undefined && wasDem === undefined && isDem !== undefined) {
        flagged.push({ kind: "demolished", entity: ent, change: "updated", message: `${c.kind} ${c.id} demolished by layer ${isDem}` });
        continue;
      }
      if (c.before !== undefined && c.after !== undefined && wasDem !== undefined && isDem === undefined) {
        flagged.push({ kind: "restored", entity: ent, change: "updated", message: `${c.kind} ${c.id} restored (no longer demolished by ${wasDem})` });
        continue;
      }
      if (direct.has(`${c.kind}:${c.id}`)) continue;
      const change = c.before === undefined ? "created" : c.after === undefined ? "deleted" : "updated";
      flagged.push({ kind: "side-effect", entity: ent, change, message: `${c.kind} ${c.id} ${change} as a side effect` });
    }
    for (const v of preexisting) {
      const f: Flag = { kind: "preexisting-violation", message: `${v.invariant}: ${v.message}` };
      if (v.entities[0] !== undefined) f.entity = v.entities[0];
      flagged.push(f);
    }
    const proposal: Ok = {
      ok: true,
      id: `${this.sid}:p${++this.proposals}`,
      baseRevision: this.m.revision,
      batch: structuredClone(batch),
      changes: summary,
      flagged,
      invalidates: invalidation(changes, summary, draft.layers),
      preexisting,
    };
    this.issued.set(proposal, { draft, changes, records });
    this.log.debug("proposal", { id: proposal.id, ops: batch.length, changes: changes.length, flagged: flagged.length });
    return proposal;
  }

  apply(p: Proposal | OpCall[]): ApplyResult {
    const proposal = Array.isArray(p) ? this.propose(p) : p;
    if (!isObj(proposal)) return { ok: false, refusals: [{ code: "invalid-params", message: "apply takes a proposal or a batch" }] };
    if (proposal.ok !== true) return { ok: false, refusals: (proposal as { refusals: Refusal[] }).refusals };
    const internal = this.issued.get(proposal);
    if (internal === undefined) return { ok: false, refusals: [{ code: "stale-proposal", message: "this proposal was not made by this session" }] };
    if (proposal.baseRevision !== this.m.revision) {
      return { ok: false, refusals: [{ code: "stale-proposal", message: `proposal was made at revision ${proposal.baseRevision}; the model is at ${this.m.revision}` }] };
    }
    const { draft, changes, records } = internal;
    const editsBase = draft.editsChanged ? [...draft.edits] : this.m.edits;
    const entry: UndoEntry = {
      changes,
      layers: [this.m.layers, draft.layersChanged ? (draft.layers as Layer[]) : this.m.layers],
      name: [this.m.name, draft.name],
      terrain: [this.m.terrain, draft.terrain],
      edits: [this.m.edits, records.length > 0 || draft.editsChanged ? [...editsBase, ...records] : this.m.edits],
      nextEditSeq: [this.m.nextEditSeq, this.m.nextEditSeq + records.length],
      summary: proposal.changes,
      invalidates: proposal.invalidates,
      batch: proposal.batch,
    };
    this.commit(entry, "forward");
    this.undoStack.push(entry);
    this.redoStack.length = 0;
    this.issued.delete(proposal);
    this.log.info("applied", { proposal: proposal.id, revision: this.m.revision, changes: changes.length, edits: records.length });
    return { ok: true, revision: this.m.revision, proposal };
  }

  undo(): ApplyResult {
    const e = this.undoStack.pop();
    if (e === undefined) return { ok: false, refusals: [{ code: "nothing-to-undo", message: "nothing to undo" }] };
    const base = this.m.revision;
    this.commit(e, "back");
    this.redoStack.push(e);
    return { ok: true, revision: this.m.revision, proposal: this.synthetic("undo", base, e, true) };
  }

  redo(): ApplyResult {
    const e = this.redoStack.pop();
    if (e === undefined) return { ok: false, refusals: [{ code: "nothing-to-redo", message: "nothing to redo" }] };
    const base = this.m.revision;
    this.commit(e, "forward");
    this.undoStack.push(e);
    return { ok: true, revision: this.m.revision, proposal: this.synthetic("redo", base, e, false) };
  }

  private commit(e: UndoEntry, dir: "forward" | "back"): void {
    const pick = <T>(pair: [T, T]): T => (dir === "forward" ? pair[1] : pair[0]);
    for (const c of e.changes) {
      const map = this.m[c.kind] as Record<Id, AnyEntity>;
      const [from, to] = dir === "forward" ? [c.before, c.after] : [c.after, c.before];
      if (to === undefined) delete map[c.id];
      else map[c.id] = to;
      this.index.update(c.kind, c.id, from, to);
    }
    this.m.layers = pick(e.layers);
    this.m.name = pick(e.name);
    this.m.terrain = pick(e.terrain);
    this.m.edits = pick(e.edits);
    this.m.nextEditSeq = pick(e.nextEditSeq);
    this.m.revision += 1;
  }

  private synthetic(kind: "undo" | "redo", baseRevision: number, e: UndoEntry, inverse: boolean): Ok {
    const s = e.summary;
    const changes: ChangeSummary = inverse
      ? {
          created: s.deleted.map((x) => ({ ...x })),
          deleted: s.created.map((x) => ({ ...x })),
          updated: s.updated.map((x) => ({ ...x, fields: [...x.fields] })),
          demolished: [],
          restored: [],
          layers: [...s.layers],
          settlement: [...s.settlement],
        }
      : structuredClone(s);
    if (inverse) {
      for (const d of s.demolished) changes.restored.push({ kind: d.kind, id: d.id });
      for (const r of s.restored) {
        const c = e.changes.find((x) => x.kind === r.kind && x.id === r.id);
        changes.demolished.push({ kind: r.kind, id: r.id, by: c?.before?.demolishedBy ?? "" });
      }
    }
    return { ok: true, id: `${this.sid}:${kind}${this.m.revision}`, baseRevision, batch: [], changes, flagged: [], invalidates: structuredClone(e.invalidates), preexisting: [] };
  }
}

function refuse(refusals: Refusal[]): Proposal {
  return { ok: false, refusals };
}

/** The last op whose changes touched any of the entities; else the last op. */
function attribute(planned: PlannedOp[], entities: readonly { kind: EntityKind; id: Id }[]): number {
  for (let k = planned.length - 1; k >= 0; k--) {
    const p = planned[k]!;
    if (entities.some((e) => p.touched.has(`${e.kind}:${e.id}`))) return p.index;
  }
  return planned.length > 0 ? planned[planned.length - 1]!.index : 0;
}

/**
 * Top-level settlement fields a draft changed. ASSUMPTION: "name" and "terrain" are reported; layers
 * have their own list, and edits / nextEditSeq / revision are bookkeeping, not content.
 */
function settlementFields(base: Settlement, draft: DraftImpl): string[] {
  const out: string[] = [];
  if (draft.name !== base.name) out.push("name");
  if (draft.terrainChanged && !sameJson(draft.terrain, base.terrain)) out.push("terrain");
  return out.sort();
}

function summarize(changes: EntityChange[], layersAfter: readonly Layer[], layersBefore: readonly Layer[]): ChangeSummary {
  const s: ChangeSummary = { created: [], updated: [], deleted: [], demolished: [], restored: [], layers: [], settlement: [] };
  for (const c of changes) {
    const ent = { kind: c.kind, id: c.id };
    if (c.before === undefined) {
      s.created.push(ent);
      continue;
    }
    if (c.after === undefined) {
      s.deleted.push(ent);
      continue;
    }
    const b = c.before as unknown as Record<string, unknown>;
    const a = c.after as unknown as Record<string, unknown>;
    const fields = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => k !== "demolishedBy" && !sameJson(b[k], a[k])).sort();
    if (fields.length > 0) s.updated.push({ ...ent, fields });
    if (b["demolishedBy"] === undefined && a["demolishedBy"] !== undefined) s.demolished.push({ ...ent, by: a["demolishedBy"] as LayerId });
    if (b["demolishedBy"] !== undefined && a["demolishedBy"] === undefined) s.restored.push(ent);
  }
  for (const l of layersAfter) {
    const prev = layersBefore.find((x) => x.id === l.id);
    if (prev === undefined || !sameJson(prev, l)) s.layers.push(l.id);
  }
  return s;
}

function invalidation(changes: EntityChange[], s: ChangeSummary, layers: readonly Layer[]): Invalidation {
  const kinds = new Set<EntityKind>();
  const ls = new Set<LayerId>(s.layers);
  let bbox: Rect | null = null;
  for (const c of changes) {
    kinds.add(c.kind);
    const l = c.after?.layer ?? c.before?.layer;
    if (l !== undefined) ls.add(l);
    bbox = rectUnion(rectUnion(bbox, entityBBox(c.before)), entityBBox(c.after));
  }
  const order = new Map(layers.map((l, i) => [l.id, i]));
  return {
    kinds: [...kinds].sort(),
    layers: [...ls].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)),
    settlement: [...s.settlement],
    bbox,
  };
}

/** Opens an editing session over a copy of `model` (§7.1.2). */
export function openSession(model: Settlement, opts: SessionOptions = {}): Session {
  return new SessionImpl(model, opts);
}

export type { Violation };
