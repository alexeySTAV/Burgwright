// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:fmg-assistant
//
// Operation registry types (§7.1). The pattern — typed operations, draft → diff → apply, refusals
// with reasons, side effects flagged by change, a redraw table — follows the FMG workbench assistant
// layer (see PROVENANCE.md References "fmg-assistant"); the code is Burgwright's own.
import type { Rect } from "../geom/types.ts";
import type { Logger } from "../log.ts";
import type { IdAllocator } from "../model/ids.ts";
import type { DeepReadonly, EntityKind, EntityOf, Id, Json, Layer, LayerId, ReadonlyModel, Settlement } from "../model/types.ts";
import type { ParamSpec } from "../params.ts";
import type { Registries } from "../registry.ts";
import type { Rng } from "../rng/rng.ts";
import type { Violation } from "../invariants/types.ts";
import type { Refusal } from "./refusal.ts";

export type { Refusal, RefusalCode } from "./refusal.ts";

export interface TargetSpec {
  param: string;
  kind: EntityKind;
}

export interface OperationDef<P extends Json = Json> {
  /** ^[a-z]+(\.[a-zA-Z]+)+$, e.g. "landmark.rename". */
  type: string;
  /** Bumped when params or semantics change; edit records store it. */
  version: number;
  summary: string;
  params: ParamSpec;
  targets: TargetSpec[];
  /** Kinds whose invariants this op may affect beyond its targets. */
  dependents: EntityKind[];
  check?(model: ReadonlyModel, params: P): Refusal[];
  plan(draft: Draft, params: P, ctx: OpContext): Refusal[] | void;
  edit: "record" | "none";
}

export interface OperationInfo {
  type: string;
  version: number;
  summary: string;
  params: ParamSpec;
  targets: TargetSpec[];
  dependents: EntityKind[];
  edit: "record" | "none";
}

export interface OpContext {
  /** Streams rooted at [settlementSeed, "op", type, revision]. */
  rng(...path: (string | number)[]): Rng;
  /** Allocates edit-created ids e<seq>.<prefix><n> (§8.3). */
  ids: IdAllocator;
  layers: ReadonlyArray<Layer>;
}

/**
 * Copy-on-write view over a model. Every call records into the draft's change set; coordinates are
 * quantized on create and update. Patches set a field to `undefined` to remove it.
 */
export interface Draft {
  get<K extends EntityKind>(kind: K, id: Id): DeepReadonly<EntityOf<K>> | undefined;
  /** Every entity of a kind (demolished included), sorted by id. */
  all<K extends EntityKind>(kind: K): DeepReadonly<EntityOf<K>>[];
  create<K extends EntityKind>(kind: K, entity: EntityOf<K>): Id;
  update<K extends EntityKind>(kind: K, id: Id, patch: Partial<{ [F in keyof EntityOf<K>]: EntityOf<K>[F] | undefined }>): void;
  delete(kind: EntityKind, id: Id): void;
  demolish(kind: EntityKind, id: Id, byLayer: LayerId): void;
  restore(kind: EntityKind, id: Id): void;
  setLayer(layer: Layer): void;
  /** Live entities of a kind whose bbox meets rect, sorted by id. */
  queryBox<K extends EntityKind>(kind: K, rect: Rect): DeepReadonly<EntityOf<K>>[];
  /** The draft state as a read-only model (for checks and invariants). */
  readonly model: ReadonlyModel;
  /** Reports a side effect the change set alone does not explain (e.g. a re-pointed reference). */
  flag(f: Flag): void;
  /** Settlement-level fields (settlement.rename). */
  setName(name: string): void;
}

export type OpCall = { op: string; params: Json };

export interface SessionOptions {
  logger?: Logger;
  registries?: Registries;
  /** Long operations (layer.regenerate) observe it (§9e). */
  signal?: AbortSignal;
}

export interface Session {
  readonly model: DeepReadonly<Settlement>;
  propose(batch: OpCall[]): Proposal;
  apply(p: Proposal | OpCall[]): ApplyResult;
  undo(): ApplyResult;
  redo(): ApplyResult;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

export type Proposal =
  | {
      ok: true; id: string; baseRevision: number; batch: OpCall[];
      changes: ChangeSummary; flagged: Flag[]; invalidates: Invalidation; preexisting: Violation[];
    }
  | { ok: false; refusals: Refusal[] };

export type ApplyResult =
  | { ok: true; revision: number; proposal: Extract<Proposal, { ok: true }> }
  | { ok: false; refusals: Refusal[] };

export interface ChangeSummary {
  created: { kind: EntityKind; id: Id }[];
  updated: { kind: EntityKind; id: Id; fields: string[] }[];
  deleted: { kind: EntityKind; id: Id }[];
  demolished: { kind: EntityKind; id: Id; by: LayerId }[];
  restored: { kind: EntityKind; id: Id }[];
  /** Layers whose metadata changed. */
  layers: LayerId[];
  /** Changed top-level settlement fields, e.g. ["name"]; sorted (amendment 1 C4). */
  settlement: string[];
}

export interface Flag {
  kind: "side-effect" | "demolished" | "restored" | "edit-replayed" | "edit-rebound" | "edit-lost" | "preexisting-violation" | "warning";
  message: string;
  entity?: { kind: EntityKind; id: Id };
  edit?: { seq: number; op: string };
  change?: "created" | "updated" | "deleted";
}

export interface Invalidation {
  kinds: EntityKind[];
  layers: LayerId[];
  /** Changed top-level settlement fields (amendment 1 C4). */
  settlement: string[];
  bbox: Rect | null;
}
