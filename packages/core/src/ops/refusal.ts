// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import type { EntityKind, Id } from "../model/types.ts";

export type RefusalCode =
  | "unknown-op" | "invalid-params" | "not-found" | "demolished" | "protected" | "locked"
  | "out-of-frame" | "invariant-violation" | "stale-proposal" | "nothing-to-undo"
  | "nothing-to-redo" | "strategy-failed" | "op-specific";

/** Why something was refused (§7.1.2). Expected failures are values, never exceptions. */
export interface Refusal {
  code: RefusalCode;
  message: string;
  opIndex?: number;
  param?: string;
  entity?: { kind: EntityKind; id: Id };
  invariant?: string;
}
