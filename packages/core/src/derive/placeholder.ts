// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// STUB — design doc M1 §4 Uncertainty Map, row "Building derivation".
// The real building-footprint algorithm (street-front rows, courtyards, density by era and wealth)
// is unknown until M2. This placeholder derives ONE rectangle per lot, inset 2 m from the lot's
// frontage side and sized by `density`. It is deterministic and satisfies the invariants.
// It logs one WARNING per process (PLACEHOLDER_WARNING). Resolves: M2 agent, before CP2.
// Replace `placeholderBuildings` (same signature) and delete the warning.

/** The exact once-per-process warning text required by §4. */
export const PLACEHOLDER_WARNING =
  'deriveBuildings: placeholder derivation (M1 stub, see Uncertainty Map "Building derivation")';

let warned = false;

/**
 * Emits PLACEHOLDER_WARNING once per process.
 * ASSUMPTION: deriveBuildings(model, lotId) (§7.4) takes no logger, so the warning goes to
 * console.warn — the one channel a headless library has in both Node and browsers.
 */
export function warnPlaceholderOnce(): void {
  if (warned) return;
  warned = true;
  globalThis.console?.warn(`WARNING ${PLACEHOLDER_WARNING}`);
}
