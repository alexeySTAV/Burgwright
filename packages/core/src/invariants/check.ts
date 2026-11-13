// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { kindOfId } from "../model/kinds.ts";
import type { EntityKind, ReadonlyModel } from "../model/types.ts";
import type { Registries } from "../registry.ts";
import type { Scope, Violation } from "./types.ts";

/**
 * Runs the registered invariants (sorted by id) on the model, whole or scoped. In scoped mode only
 * invariants whose `kinds` include a changed entity's kind run (their trigger kinds, §7.5).
 */
export function checkInvariantsWith(reg: Registries, model: ReadonlyModel, scope: Scope = "all"): Violation[] {
  let changed: Set<EntityKind> | null = null;
  if (scope !== "all") {
    changed = new Set();
    for (const id of scope.ids) {
      const k = kindOfId(id);
      if (k !== null) changed.add(k);
    }
  }
  const out: Violation[] = [];
  for (const id of [...reg.invariants.keys()].sort()) {
    const inv = reg.invariants.get(id)!;
    if (changed !== null && !inv.kinds.some((k) => changed.has(k))) continue;
    out.push(...inv.check(model, scope));
  }
  return out;
}

/** Stable identity of a violation, for comparing "before" and "after" sets. */
export function violationKey(v: Violation): string {
  const ents = v.entities.map((e) => `${e.kind}:${e.id}`).sort().join(",");
  return `${v.invariant}|${ents}|${v.message}`;
}
