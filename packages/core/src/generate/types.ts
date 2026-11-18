// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Layer strategies, presets and generation (§7.3).
import type { Logger } from "../log.ts";
import type { IdAllocator } from "../model/ids.ts";
import type { EntityKind, EntityOf, Id, Json, Layer, LayerId, ReadonlyModel, Rect, Settlement, Terrain } from "../model/types.ts";
import type { Refusal } from "../ops/refusal.ts";
import type { ParamSpec } from "../params.ts";
import type { Rng } from "../rng/rng.ts";
import type { Violation } from "../invariants/types.ts";

export interface LayerStrategy {
  id: string;
  version: number;
  kind: string;
  params: ParamSpec;
  /** Returns the layer's output, or a refusal (an expected failure, amendment 3 C5). Throwing is a bug. */
  generate(ctx: LayerContext): LayerOutput | StrategyRefusal;
}

/**
 * A strategy could not satisfy its parameters (e.g. a requested confluence that cannot be placed after
 * deterministic retries). generate() and layer.regenerate turn it into a "strategy-failed" refusal.
 */
export interface StrategyRefusal {
  refuse: { message: string };
}

export interface LayerContext {
  layer: Layer;
  /** Frozen view of all lower layers (demolitions applied so far). Object keys enumerate sorted. */
  below: ReadonlyModel;
  frame: Rect;
  /** Streams rooted at [settlementSeed, layer.seedKey] — not the generation (amendment 1 C1). */
  rng(...path: (string | number)[]): Rng;
  ids: IdAllocator;
  signal?: AbortSignal;
  log: Logger;
}

export interface LayerOutput {
  entities: Partial<{ [K in EntityKind]: EntityOf<K>[] }>;
  terrain?: Terrain;
  demolish: { kind: EntityKind; id: Id; reason: string }[];
}

export interface PresetLayer {
  id: LayerId;
  kind: string;
  strategy: string;
  params: Json;
  era?: { from: number; to?: number };
  culture?: string;
}

export interface Preset {
  id: string;
  summary: string;
  frame: Rect;
  layers: PresetLayer[];
}

export interface GenerateInput {
  preset: string;
  seed: string;
  params?: { [layerId: string]: Json };
  name?: string;
  frame?: Rect;
  /** Overrides the preset's era for the named layers (amendment 4 C1): years 1000..1950, to ≥ from. */
  era?: { [layerId: string]: { from: number; to?: number } };
}

export type GenerateResult = { ok: true; model: Settlement; violations: Violation[] } | { ok: false; refusals: Refusal[] };

/** A strategy broke the output contract (§7.3): a programmer error, thrown. */
export class StrategyError extends Error {
  override readonly name = "StrategyError";
  readonly code: string;
  readonly strategy: string;
  declare readonly entity?: { kind: EntityKind; id: Id };
  constructor(strategy: string, code: string, message: string, entity?: { kind: EntityKind; id: Id }) {
    super(`${strategy}: ${code}: ${message}${entity ? ` (${entity.kind} ${entity.id})` : ""}`);
    this.strategy = strategy;
    this.code = code;
    if (entity !== undefined) this.entity = entity;
  }
}

/** Internal: a strategy refused (StrategyRefusal); carries the ready refusal message. */
export class StrategyRefused extends Error {
  override readonly name = "StrategyRefused";
  readonly strategy: string;
  constructor(strategy: string, message: string) {
    super(`${strategy}: ${message}`);
    this.strategy = strategy;
  }
}
