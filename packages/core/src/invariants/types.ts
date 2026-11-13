// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import type { Rect } from "../geom/types.ts";
import type { EntityKind, Id, ReadonlyModel } from "../model/types.ts";

/** "all", or the changed ids plus their bounding box (FR-22). */
export type Scope = "all" | { ids: readonly Id[]; bbox: Rect | null };

export interface Violation {
  invariant: string;
  message: string;
  entities: { kind: EntityKind; id: Id }[];
}

export interface Invariant {
  id: string;
  summary: string;
  /** Kinds whose change triggers it. */
  kinds: EntityKind[];
  check(model: ReadonlyModel, scope: Scope): Violation[];
}
