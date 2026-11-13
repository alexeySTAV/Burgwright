// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import type { EntityKind } from "./types.ts";
import { ENTITY_KINDS, ID_PREFIX } from "./types.ts";

// The prefix table is prefix-free; longest-first order is kept as a safeguard.
const BY_PREFIX = ENTITY_KINDS.map((k) => [ID_PREFIX[k], k] as const).sort((a, b) => b[0].length - a[0].length || (a[0] < b[0] ? -1 : 1));

/** The entity kind encoded in an id's prefix; null if none matches. */
export function kindOfId(id: string): EntityKind | null {
  const tail = id.slice(id.lastIndexOf(".") + 1);
  for (const [p, k] of BY_PREFIX) if (tail.startsWith(p) && /^[0-9a-z]+$/.test(tail.slice(p.length)) && tail.length > p.length) return k;
  return null;
}
