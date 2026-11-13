// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Public API of @burgwright/core. Everything not exported here is internal (§6.2).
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
