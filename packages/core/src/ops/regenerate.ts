// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// layer.regenerate (§7.1.4) and layer.setLocked. Regenerating layer N cascades to every layer above
// it, then replays the logged edits of those layers in seq order: each is replayed, rebound to a
// different entity, or lost with a reason, and named by exactly one flag.
import { StrategyError, StrategyRefused } from "../generate/types.ts";
import { runLayer } from "../generate/run.ts";
import { EntityIndex } from "../invariants/spatial.ts";
import { createIdAllocator, editScope } from "../model/ids.ts";
import { kindOfId } from "../model/kinds.ts";
import { canonicalJson } from "../model/canonical.ts";
import type { AnyEntity, EditRecord, EntityKind, Id, Json, Layer, Settlement } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";
import { validateParams } from "../params.ts";
import { streamFor } from "../rng/rng.ts";
import { DraftImpl } from "./draft.ts";
import { locatorOf } from "./locator.ts";
import { rebind } from "./rebind.ts";
import type { Refusal } from "./refusal.ts";
import type { InternalOpContext } from "./session.ts";
import type { Flag, OperationDef } from "./types.ts";

export const layerSetLocked: OperationDef<{ layer: string; locked: boolean }> = {
  type: "layer.setLocked",
  version: 1,
  summary: "Lock or unlock a layer; locked layers cannot be regenerated.",
  params: { layer: { type: "layerId", doc: "Layer id." }, locked: { type: "boolean", doc: "true to lock." } },
  targets: [],
  dependents: [],
  edit: "none",
  plan(draft, p) {
    const l = draft.model.layers.find((x) => x.id === p.layer)!;
    draft.setLayer({ ...(structuredClone(l) as Layer), locked: p.locked });
  },
};

type Outcome = { status: "replayed" | "rebound"; record: EditRecord } | { status: "lost"; reason: string };

export const layerRegenerate: OperationDef<{ layer: string; seed?: string; params?: Json }> = {
  type: "layer.regenerate",
  version: 1,
  summary: "Regenerate a layer and every layer above it, replaying their edits (replayed / rebound / lost).",
  params: {
    layer: { type: "layerId", doc: "Layer to regenerate (layers above it cascade)." },
    seed: { type: "string", minLength: 0, maxLength: 256, optional: true, doc: "New per-layer seed for this layer." },
    params: { type: "json", optional: true, doc: "New strategy params for this layer (replace the old ones)." },
  },
  targets: [],
  dependents: [...ENTITY_KINDS],
  edit: "none",
  plan(_draft, p, ctxIn) {
    const ctx = ctxIn as InternalOpContext;
    const { registries: reg, log, signal } = ctx.internal;
    const d = ctx.internal.draft;
    const cur = d.model as unknown as Settlement;
    const i = cur.layers.findIndex((l) => l.id === p.layer);
    const locked = cur.layers.slice(i).find((l) => l.locked);
    if (locked !== undefined) {
      return [{ code: "locked", param: "layer", message: locked.id === p.layer ? `layer "${locked.id}" is locked` : `regenerating "${p.layer}" would cascade into locked layer "${locked.id}"` }];
    }
    const target = cur.layers[i]!;
    const strategy = reg.strategies.get(target.strategy.id);
    if (strategy === undefined) return [{ code: "strategy-failed", param: "layer", message: `strategy "${target.strategy.id}" is not registered` }];
    if (p.params !== undefined) {
      const probs = validateParams(strategy.params, p.params, { frame: cur.frame });
      if (probs.length > 0) return probs.map((x) => ({ ...x, param: `params${x.param !== undefined ? "." + x.param : ""}` }));
    }

    // 2. Working copy: shared entity objects, own maps; clear layers ≥ i, restore what they demolished.
    const upper = new Set(cur.layers.slice(i).map((l) => l.id));
    const work: Settlement = { ...cur, layers: cur.layers.map((l) => structuredClone(l) as Layer) } as Settlement;
    for (const kind of ENTITY_KINDS) {
      const src = cur[kind] as Record<Id, AnyEntity>;
      const dst: Record<Id, AnyEntity> = {};
      for (const id of Object.keys(src)) {
        const e = src[id]!;
        if (upper.has(e.layer)) continue;
        if (e.demolishedBy !== undefined && upper.has(e.demolishedBy)) {
          const { demolishedBy: _gone, ...rest } = e;
          void _gone;
          dst[id] = rest as AnyEntity;
        } else dst[id] = e;
      }
      (work as unknown as Record<string, unknown>)[kind] = dst;
    }
    if (i === 0) work.terrain = null;
    for (let k = i; k < work.layers.length; k++) work.layers[k]!.generation += 1;
    if (p.seed !== undefined) work.layers[i]!.seed = p.seed;
    if (p.params !== undefined) work.layers[i]!.params = structuredClone(p.params);

    // 3. Re-run strategies bottom-up.
    for (let k = i; k < work.layers.length; k++) {
      if (signal?.aborted === true) return [{ code: "strategy-failed", message: "aborted" }];
      try {
        runLayer(work, k, reg, log, signal);
      } catch (e) {
        if (e instanceof StrategyRefused) return [{ code: "strategy-failed", message: e.message }];
        if (e instanceof StrategyError) return [{ code: "strategy-failed", param: "layer", message: e.message }];
        throw e;
      }
    }

    // 4–5. Replay edits of layers ≥ i in seq order.
    const order = new Map(work.layers.map((l, k) => [l.id, k]));
    const index = new EntityIndex(work);
    const kept: EditRecord[] = [];
    const flags: Flag[] = [];
    for (const rec of d.edits) {
      if ((order.get(rec.layer) ?? -1) < i) {
        kept.push(rec);
        continue;
      }
      const out = replayOne(rec, work, index, ctx);
      const edit = { seq: rec.seq, op: rec.op };
      if (out.status === "lost") {
        flags.push({ kind: "edit-lost", edit, message: `edit ${rec.seq} (${rec.op}) lost: ${out.reason}` });
        log.warn("edit lost on replay", { seq: rec.seq, op: rec.op, reason: out.reason });
      } else {
        kept.push(out.record);
        flags.push({ kind: out.status === "replayed" ? "edit-replayed" : "edit-rebound", edit, message: `edit ${rec.seq} (${rec.op}) ${out.status}` });
      }
    }

    // Commit the working state into the draft.
    d.syncFrom(work);
    if (work.name !== d.name) d.setName(work.name);
    d.setEdits(kept);
    for (const f of flags) d.flag(f);
    for (const c of d.changes()) {
      if ((c.after ?? c.before)!.layer === p.layer) ctx.internal.markDirect(c.kind, c.id);
    }
    ctx.internal.requireFullCheck();
    return [];
  },
};

function replayOne(rec: EditRecord, work: Settlement, index: EntityIndex, ctx: InternalOpContext): Outcome {
  const reg = ctx.internal.registries;
  const def = reg.operations.get(rec.op);
  if (def === undefined) return { status: "lost", reason: `unknown-op: operation "${rec.op}" is not registered` };
  if (def.version !== rec.opVersion) return { status: "lost", reason: `op-version: recorded v${rec.opVersion}, registry has v${def.version}` };
  // Resolve targets. Replayed = every target kept its id or resolves to an entity whose current
  // locator equals the recorded one exactly (amendment 1 C1); otherwise rebound.
  const params = structuredClone(rec.params) as Record<string, Json>;
  let rebound = false;
  const resolved: { param: string; id: Id; kind: EntityKind; sameLocator: boolean }[] = [];
  for (const t of rec.targets) {
    const kind = t.locator.kind;
    const map = work[kind] as Record<Id, AnyEntity>;
    const existing = Object.hasOwn(map, t.id) ? map[t.id] : undefined;
    if (existing !== undefined && existing.demolishedBy === undefined && kindOfId(t.id) === kind) {
      // The original id still exists (an edit-created entity already re-created, or an entity of a
      // layer that was not regenerated): use it directly.
      resolved.push({ param: t.param, id: t.id, kind, sameLocator: true });
      continue;
    }
    const id = rebind(work, index, t.locator);
    if (id === null) return { status: "lost", reason: `target-not-found: no ${kind} within the rebind tolerance of ${t.param} ${t.id}` };
    const same = canonicalJson(locatorOf(kind, map[id]!)) === canonicalJson(t.locator);
    if (!same) rebound = true;
    params[t.param] = id;
    resolved.push({ param: t.param, id, kind, sameLocator: same });
  }
  for (const pr of validateParams(def.params, params, { model: work })) return { status: "lost", reason: `${pr.code}: ${pr.message}` };
  const sub = new DraftImpl(work, index);
  // Every surviving edit gets its target ids rewritten; only rebound edits get new locators.
  const targets: EditRecord["targets"] = rec.targets.map((t, k) => {
    const r = resolved[k]!;
    const locator = rebound ? locatorOf(r.kind, sub.get(r.kind, r.id) as AnyEntity) : t.locator;
    return { param: t.param, id: r.id, locator };
  });
  const refusals: Refusal[] = def.check?.(sub.model, params) ?? [];
  if (refusals.length === 0) {
    const opCtx = {
      rng: (...path: (string | number)[]) => streamFor(work.seed, "op", def.type, ctx.internal.revision, ...path),
      ids: createIdAllocator(editScope(rec.seq)),
      layers: sub.layers,
    };
    refusals.push(...(def.plan(sub, params, opCtx) ?? []));
  }
  if (refusals.length > 0) return { status: "lost", reason: `${refusals[0]!.code}: ${refusals[0]!.message}` };
  const created = sub.createdNow.map((c) => c.id);
  if (created.join(",") !== rec.created.join(",")) {
    return { status: "lost", reason: `identity: replay created [${created.join(", ")}], the edit created [${rec.created.join(", ")}]` };
  }
  // Commit the sub-draft into the working model.
  for (const c of sub.changes()) {
    const map = work[c.kind] as Record<Id, AnyEntity>;
    if (map === (ctx.internal.draft.base[c.kind] as unknown)) throw new TypeError("replay must not write into the session model");
    if (c.after === undefined) delete map[c.id];
    else map[c.id] = c.after;
    index.update(c.kind, c.id, c.before, c.after);
  }
  if (sub.nameChanged) work.name = sub.name;
  const record: EditRecord = { ...rec, params, targets };
  return { status: rebound ? "rebound" : "replayed", record };
}
