// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Public API of @burgwright/core. Everything not exported here is internal (§6.2).
export { CORE_VERSION } from "./version.ts";
export type { Logger } from "./log.ts";
export { noopLogger } from "./log.ts";
export type { Rng } from "./rng/rng.ts";
export { streamFor, hashSeed } from "./rng/rng.ts";
