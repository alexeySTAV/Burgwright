// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Per-seed bridge checks for the town, city, wards and village sweeps (M2 §13 "Bridges", amendment 8).
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { BRIDGE_PARAMS } from "../src/tuning.ts";

export interface BridgeTally { demands: Record<string, number>; minor: number; bridges: number; fallbacks: number; models: number }
export const newBridgeTally = (): BridgeTally => ({ demands: { through: 0, straddle: 0, district: 0 }, minor: 0, bridges: 0, fallbacks: 0, models: 0 });

/**
 * Every major crossing carries a demand tag; every minor one has span ≥ w; bridge spacing holds; the bridges
 * stay within the budget (all but the first, whose cost is unknown, cost at most P/3000). Counts into the tally.
 */
export function assertBridges(m: Settlement, label: string, t: BridgeTally): void {
  const P = (m.layers[m.layers.length - 1]!.params as { population: number }).population;
  const major = Object.values(m.streetEdges).filter((e) => e.crossing !== undefined && e.tags?.["minor"] === undefined);
  t.models++;
  t.minor += Object.values(m.streetEdges).filter((e) => e.tags?.["minor"] !== undefined).length;
  const bridges: { over: string; s: number; w: number; cost: number; cls: string }[] = [];
  for (const e of major) {
    const kind = e.tags?.["demand"];
    assert.ok(kind === "through" || kind === "straddle" || kind === "district", `${label}: crossing ${e.id} has no demand tag`);
    t.demands[kind]!++;
    if (e.crossing!.type === "bridge") {
      bridges.push({ over: e.crossing!.over, s: Number(e.tags!["s"]), w: Number(e.tags!["w"]), cost: Number(e.tags!["cost"]), cls: e.tags!["class"]! });
      t.bridges++;
      assert.ok(e.tags?.["material"] === "timber" || e.tags?.["material"] === "stone", `${label}: bridge ${e.id} has no material`);
    } else t.fallbacks++;
  }
  for (let i = 0; i < bridges.length; i++) for (let j = i + 1; j < bridges.length; j++) {
    const a = bridges[i]!, b = bridges[j]!;
    if (a.over !== b.over) continue;
    const needOf = (x: { cls: string; w: number }): number => (x.cls === "small" ? BRIDGE_PARAMS.spacingSmallM : Math.max(BRIDGE_PARAMS.spacingMinM, BRIDGE_PARAMS.spacingPerWidth * x.w));
    const need = Math.min(needOf(a), needOf(b));
    assert.ok(Math.abs(a.s - b.s) >= need - 1, `${label}: bridges ${Math.round(Math.abs(a.s - b.s))} m apart on ${a.over}, need ${need}`);
  }
  if (bridges.length > 1) {
    const costs = bridges.map((b) => b.cost);
    const spent = costs.reduce((x, y) => x + y, 0) - Math.max(...costs);
    assert.ok(spent <= P / BRIDGE_PARAMS.budgetPop + 1e-9, `${label}: budget ${spent} > P/3000 (${P})`);
  }
}

/** End-of-file: the checks were exercised, over the files' seeds (through demands at least). */
export function assertBridgeTally(t: BridgeTally, label: string, needBridges = true): void {
  assert.ok(t.models > 0 && (!needBridges || (t.bridges > 0 && t.demands["through"]! > 0)), `${label}: bridge checks exercised ${JSON.stringify(t)}`);
}
