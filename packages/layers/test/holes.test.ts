// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 26b: INV-T1 / INV-T2 measures (report-only until Step 26g registers them): the distance transform
// is exact and deterministic, and the measures run on a town preset and report; they never fail on holes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gen } from "./sweep.ts";
import { fullRegistries } from "./helpers.ts";
import { HOLE_MAX_R_M, INVT1, INVT2, measureCastles, measureHoles } from "../src/invariants/holes.ts";

test("holes: measure reports radius, centre and outline area on a walled town (report only)", () => {
  const m = gen("walled-town", "s0");
  const h = measureHoles(m, "town");
  assert.ok(h.walled && h.outlineArea > 10000, "outline exercised (walled)");
  assert.ok(Number.isFinite(h.r) && h.r >= 0 && Number.isFinite(h.at[0]));
  assert.deepEqual(measureHoles(m, "town"), h, "deterministic");
  const c = measureCastles(m, "town");
  assert.ok(c.length === 1 && c[0]!.samples > 10, "a castle exercised");
  console.log(`holes walled-town s0: r ${h.r.toFixed(1)} m at ${h.at.map((x) => x.toFixed(0))}, castle reach ${(c[0]!.reachedShare * 100).toFixed(0)}%`);
  // Registered (§7.4, §13 Holes): both hold on the generated town.
  assert.ok(h.r <= HOLE_MAX_R_M, `largest hole ${h.r}`);
  assert.deepEqual(INVT1.check(m, "all"), []);
  assert.deepEqual(INVT2.check(m, "all"), []);
  assert.ok(fullRegistries().invariants.has("INV-T1") && fullRegistries().invariants.has("INV-T2"), "registered");
});
