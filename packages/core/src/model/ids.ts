// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Id format (§8.3) and the allocator.
//   generated: <layerId>.<generation>.<prefix><n>     edit-created: e<seq>.<prefix><n>
// n is a base-36 counter per (scope, prefix), starting at 1, in deterministic creation order.
import type { EntityKind, Id, LayerId } from "./types.ts";
import { ENTITY_KINDS, ID_PREFIX } from "./types.ts";

export const LAYER_ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const ID_RE = /^(?:([a-z][a-z0-9-]{0,31})\.(0|[1-9][0-9]{0,8})|e([1-9][0-9]{0,14}))\.([a-z]+?)([0-9a-z]+)$/;

export interface ParsedId {
  scope: { kind: "generated"; layer: LayerId; generation: number } | { kind: "edit"; seq: number };
  prefix: string;
  n: string;
}

/**
 * ASSUMPTION: prefixes "w" (water) and "wl" (wall) collide when a water counter's base-36 text
 * starts with "l" ("w" + "l3" = "wl" + "3"). The allocator skips those water counter values so ids
 * stay unique across kinds (FR-08) without changing the id format. See DECISIONS.md.
 */
export function counterAllowed(prefix: string, n: number): boolean {
  return !(prefix === "w" && n.toString(36).startsWith("l"));
}

/** Parses an id expected to belong to `kind`; null if malformed for that kind. */
export function parseIdForKind(id: string, kind: EntityKind): ParsedId | null {
  if (typeof id !== "string" || id.length > 80) return null;
  const prefix = ID_PREFIX[kind];
  const m = ID_RE.exec(id);
  if (m === null) return null;
  const tail = id.slice(id.lastIndexOf(".") + 1);
  if (!tail.startsWith(prefix)) return null;
  const n = tail.slice(prefix.length);
  if (!/^[1-9a-z][0-9a-z]*$/.test(n)) return null;
  if (!counterAllowed(prefix, parseInt(n, 36))) return null;
  // The tail must not be read as a longer prefix of another kind (e.g. "wl3" is a wall, not water).
  for (const k of ENTITY_KINDS) {
    const p = ID_PREFIX[k];
    if (k !== kind && p.length > prefix.length && p.startsWith(prefix) && tail.startsWith(p)) return null;
  }
  if (m[1] !== undefined) return { scope: { kind: "generated", layer: m[1], generation: Number(m[2]) }, prefix, n };
  return { scope: { kind: "edit", seq: Number(m[3]) }, prefix, n };
}

/** Allocates ids for created entities (§8.3). */
export interface IdAllocator {
  next(kind: EntityKind): Id;
}

/** An allocator for one scope: "<layer>.<generation>" or "e<seq>". */
export function createIdAllocator(scope: string): IdAllocator {
  const counters = new Map<string, number>();
  return {
    next(kind: EntityKind): Id {
      const prefix = ID_PREFIX[kind];
      let n = (counters.get(prefix) ?? 0) + 1;
      while (!counterAllowed(prefix, n)) n++;
      counters.set(prefix, n);
      return `${scope}.${prefix}${n.toString(36)}`;
    },
  };
}

export const generatedScope = (layer: LayerId, generation: number): string => `${layer}.${generation}`;
export const editScope = (seq: number): string => `e${seq}`;
