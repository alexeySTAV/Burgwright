// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// INV-P8 (M3a §7.4, Amendment 8): no holes in the settlement. Exported, not registered (Step 27b registers it).
import type { Invariant, Violation } from "@burgwright/core";
import { HOLE_MAX_R_M } from "./holes.ts";
import { measureSettlementHoles } from "../planned/outline.ts";

export const INVP8: Invariant = {
  id: "INV-P8",
  summary: `No holes in the settlement: inside the settlement outline no empty disk of radius > ${HOLE_MAX_R_M} m.`,
  kinds: ["lots", "streetEdges", "walls", "landmarks", "water"],
  check(m) {
    const out: Violation[] = [];
    if (!m.layers.some((l) => l.kind === "planned")) return out;
    const r = measureSettlementHoles(m);
    if (r.r > HOLE_MAX_R_M) out.push({ invariant: "INV-P8", message: `empty disk of radius ${r.r.toFixed(1)} m at (${r.at[0].toFixed(0)}, ${r.at[1].toFixed(0)}) in the settlement outline`, entities: [] });
    return out;
  },
};
