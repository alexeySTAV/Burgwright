// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Edit-replay rebinding (§8.6, §7.1.4).
// STUB constant — design doc M1 §4 Uncertainty Map, row "Edit rebinding tolerance": how far a
// regenerated entity may drift and still count as "the same" for edit replay is unknown until real
// organic and village layers exist. Resolves: M2 agent, tuned on real layers, before M2 is done.
import { dist } from "../geom/basic.ts";
import type { ModelIndex } from "../invariants/spatial.ts";
import type { AnyEntity, EntityKind, Id, Locator, ReadonlyModel } from "../model/types.ts";
import { representativePoint } from "./locator.ts";

/** Maximum distance (m) between a locator's point and a candidate's representative point. [OVERRIDE IF NEEDED] */
export const REBIND_TOLERANCE_M = 25;

/**
 * Finds the entity a locator now points at: non-demolished entities of the same kind and layer whose
 * representative point lies within REBIND_TOLERANCE_M of locator.at, with the same class if one was
 * recorded; prefer the same name (if the locator has one), then the nearest, then the lowest id.
 */
export function rebind(model: ReadonlyModel, index: ModelIndex, loc: Locator): Id | null {
  const t = REBIND_TOLERANCE_M;
  const box = { minX: loc.at[0] - t, minY: loc.at[1] - t, maxX: loc.at[0] + t, maxY: loc.at[1] + t };
  const map = model[loc.kind] as Readonly<Record<Id, AnyEntity>>;
  const cands: { id: Id; d: number; named: boolean }[] = [];
  for (const id of index.query(loc.kind, box)) {
    if (!Object.hasOwn(map, id)) continue;
    const e = map[id] as AnyEntity;
    if (e.demolishedBy !== undefined || e.layer !== loc.layer) continue;
    const cls = (e as unknown as Record<string, unknown>)["class"];
    if (loc.class !== undefined && cls !== loc.class) continue;
    const d = dist(representativePoint(e), loc.at);
    if (d > t) continue;
    cands.push({ id, d, named: loc.name !== undefined && e.name === loc.name });
  }
  cands.sort((a, b) => Number(b.named) - Number(a.named) || a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return cands[0]?.id ?? null;
}

export type { EntityKind };
