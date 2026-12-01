// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 10 (sharded in Step 21m; body for percees-{a,b}.test.ts, not itself a test file): percées (§6.8) on haussmann-city. Every seed generates with zero violations, has at
// least one `role=percee` avenue and one margin lot fronting it, and no lower landmark or landmark lot
// is demolished (INV-P1, asserted directly as well).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Settlement } from "@burgwright/core";
import { gen, SEEDS } from "./sweep.ts";
import { PERCEE_WIDTH_M } from "../src/planned/tuning.ts";

const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => e.demolishedBy === undefined);

function check(m: Settlement, label: string): { percees: number; margins: number; copies: number } {
  const layer = m.layers.find((l) => l.kind === "planned")!;
  const percee = live(m.streetEdges).filter((e) => e.tags?.["role"] === "percee");
  assert.ok(percee.length >= 1, `${label}: no role=percee edge`);
  for (const e of percee) {
    assert.equal(e.class, "avenue", `${label}: percée ${e.id} class`);
    assert.equal(e.widthM, PERCEE_WIDTH_M, `${label}: percée ${e.id} width`);
    assert.equal(e.layer, layer.id);
  }
  const mine = live(m.lots).filter((l) => l.layer === layer.id && l.tags?.["margin"] === "percee");
  const margins = mine.filter((l) => l.tags?.["form"] === "perimeter");
  assert.ok(margins.length >= 1, `${label}: no margin lot`);
  for (const l of mine) {
    const e = m.streetEdges[l.frontage]!;
    assert.ok(e.demolishedBy === undefined && e.tags?.["role"] === "percee", `${label}: margin lot ${l.id} fronts a live percée`);
  }
  for (const l of margins) {
    assert.ok(l.storeys === 5 || l.storeys === 6, `${label}: margin lot ${l.id} storeys ${l.storeys}`);
    assert.ok(Number(l.tags?.["wealth"]) >= 0.7, `${label}: margin lot ${l.id} wealth`);
    assert.equal(l.use, "residential");
  }
  const copies = live(m.lots).filter((l) => l.layer === layer.id && l.tags?.["replaces"] !== undefined);
  for (const l of copies) {
    const src = m.lots[l.tags!["replaces"]!]!;
    assert.ok(src.demolishedBy === layer.id, `${label}: lot ${l.id} replaces a demolished lot`);
    assert.ok(m.streetEdges[l.frontage]?.demolishedBy === undefined, `${label}: lot ${l.id} fronts a live street`);
  }
  // INV-P1: no lower landmark, nor its lot, is demolished.
  for (const lm of Object.values(m.landmarks)) {
    if (lm.layer === layer.id) continue;
    assert.equal(lm.demolishedBy, undefined, `${label}: landmark ${lm.id} demolished`);
    if (lm.lot !== null) assert.equal(m.lots[lm.lot]?.demolishedBy, undefined, `${label}: landmark lot ${lm.lot} demolished`);
  }
  // Cut lower streets are re-emitted as parts that end on the percée.
  const nodesOnPercee = new Set(percee.flatMap((e) => [e.from, e.to]));
  const parts = live(m.streetEdges).filter((e) => e.layer === layer.id && e.tags?.["replaces"] !== undefined && m.streetEdges[e.tags["replaces"]]?.demolishedBy === layer.id && (nodesOnPercee.has(e.from) || nodesOnPercee.has(e.to)));
  assert.ok(parts.length >= 1, `${label}: no re-emitted street part ends on a percée`);
  return { percees: new Set(percee.map((e) => e.tags?.["percee"])).size, margins: margins.length, copies: copies.length };
}

export function percees(shard: 0 | 1): void {
  SEEDS.forEach((seed, i) => {
    if (i % 2 !== shard) return;
    test(`haussmann-city ${seed}: percées cut through the old core, margins re-lotted, landmarks kept`, { timeout: 3_000_000 }, () => {
      const t = check(gen("haussmann-city", seed), `haussmann-city ${seed}`);
      console.log(`# haussmann-city ${seed}: ${t.percees} percées, ${t.margins} margin lots, ${t.copies} re-fronted lots`);
    });
  });
}
