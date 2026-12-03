// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 25e: the block fill's gap fill (§6.5, INV-L3). Fixture: haussmann-city s11's block planned.0.b7b at
// fill time — a missing strip lot whose gap also runs as slivers along its neighbours' fronts. Joining the whole
// gap made every candidate overlap a neighbour; its body (spurs removed) joins one lot and the block is covered.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon } from "@burgwright/core/geom";
import { joinGap } from "../src/planned/lots.ts";
import { differencePieces, intersectionArea } from "../src/geom2/boolean.ts";

test("gap fill joins a pinched strip gap to one lot without overlap (haussmann-city s11 b7b)", () => {
  const D = JSON.parse(readFileSync(new URL("./fixtures/gapfill-haussmann-s11.json", import.meta.url), "utf8")) as { leaf: Polygon; lots: Polygon[]; g: Polygon };
  assert.ok(polygonArea(D.g) > 800, "the fixture holds the 887 m² gap");
  const lots = D.lots.map((poly) => ({ poly }));
  const k = joinGap(D.leaf, lots, D.g);
  assert.ok(k >= 0, "a lot took the gap");
  for (let j = 0; j < lots.length; j++) if (j !== k) assert.ok(intersectionArea(lots[k]!.poly, lots[j]!.poly) <= 0.4, `no overlap with lot ${j}`);
  const left = differencePieces(D.leaf, lots.map((l) => l.poly)).reduce((s, p) => s + polygonArea(p), 0);
  assert.ok(left < 10, `block left uncovered: ${left.toFixed(1)} m²`);
});
