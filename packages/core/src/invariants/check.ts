// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import type { ReadonlyModel } from "../model/types.ts";
import type { Registries } from "../registry.ts";
import type { Scope, Violation } from "./types.ts";

/** Runs every registered invariant (sorted by id) on the model, whole or scoped. */
export function checkInvariantsWith(reg: Registries, model: ReadonlyModel, scope: Scope = "all"): Violation[] {
  const out: Violation[] = [];
  for (const id of [...reg.invariants.keys()].sort()) out.push(...reg.invariants.get(id)!.check(model, scope));
  return out;
}

/** Stable identity of a violation, for comparing "before" and "after" sets. */
export function violationKey(v: Violation): string {
  const ents = v.entities.map((e) => `${e.kind}:${e.id}`).sort().join(",");
  return `${v.invariant}|${ents}|${v.message}`;
}
