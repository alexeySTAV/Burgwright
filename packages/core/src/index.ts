// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Public API of @burgwright/core. Everything not exported here is internal (§6.2).
import "./builtin.ts";

export { CORE_VERSION } from "./version.ts";
export type { Logger } from "./log.ts";
export { noopLogger } from "./log.ts";
export type { Rng } from "./rng/rng.ts";
export { streamFor, hashSeed } from "./rng/rng.ts";
export type * from "./model/types.ts";
export { ENTITY_KINDS, ID_PREFIX, FORMAT, SCHEMA_VERSION } from "./model/types.ts";
export type { IdAllocator } from "./model/ids.ts";
export { validate, LIMITS } from "./model/validate.ts";
export type { ParseResult, Migration } from "./model/io.ts";
export { serialize, parse, registerMigration } from "./model/io.ts";
export type { ParamSpec, ParamType } from "./params.ts";
export type { Refusal, RefusalCode } from "./ops/refusal.ts";
export type { Invariant, Scope, Violation } from "./invariants/types.ts";
export type { LayerStrategy, LayerContext, LayerOutput, StrategyRefusal, Preset, PresetLayer, GenerateInput, GenerateResult } from "./generate/types.ts";
export { StrategyError } from "./generate/types.ts";
export type { GenerateOptions } from "./generate/generate.ts";
export { generate } from "./generate/generate.ts";
export type { Registries } from "./registry.ts";
export { registerStrategy, registerPreset, registerInvariant, createRegistries, defaultRegistries } from "./registry.ts";
export type { BuildingShape } from "./derive/buildings.ts";
export { deriveBuildings } from "./derive/buildings.ts";
export { canHostBuilding, footprintSound, BUILDING_MIN_ANGLE_DEG, BUILDING_MIN_RECT } from "./derive/rules.ts";
export { checkInvariants } from "./invariants/public.ts";
export type {
  OperationDef, OperationInfo, TargetSpec, OpContext, Draft, OpCall, SessionOptions, Session, Proposal, ApplyResult,
  ChangeSummary, Flag, Invalidation,
} from "./ops/types.ts";
export { registerOperation, listOperations } from "./ops/registry.ts";
export { openSession } from "./ops/session.ts";
