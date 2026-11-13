// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import type { ReadonlyModel } from "../model/types.ts";
import { defaultRegistries } from "../registry.ts";
import { checkInvariantsWith } from "./check.ts";
import type { Scope, Violation } from "./types.ts";

/** Runs the default registry's invariants on a model, whole (default) or scoped (§7.5). */
export function checkInvariants(model: ReadonlyModel, scope: Scope = "all"): Violation[] {
  return checkInvariantsWith(defaultRegistries, model, scope);
}
