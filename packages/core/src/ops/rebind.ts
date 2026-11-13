// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Edit-replay rebinding (§8.6, §7.1.4).
// STUB constant — design doc M1 §4 Uncertainty Map, row "Edit rebinding tolerance": how far a
// regenerated entity may drift and still count as "the same" for edit replay is unknown until real
// organic and village layers exist. Resolves: M2 agent, tuned on real layers, before M2 is done.

/** Maximum distance (m) between a locator's point and a candidate's representative point. [OVERRIDE IF NEEDED] */
export const REBIND_TOLERANCE_M = 25;
