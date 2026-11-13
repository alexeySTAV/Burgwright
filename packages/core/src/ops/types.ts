// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
// Operation definitions (§7.1.1). Filled in by build step 11.
export interface OperationDef<P = unknown> {
  type: string;
  __params?: P;
}
