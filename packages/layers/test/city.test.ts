// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 10: the city preset (P 40 000) × 20 seeds — cathedral and shantytown present.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEEDS, gen, lotAccuracy } from "./sweep.ts";

test(`city × ${SEEDS[0]}…${SEEDS[SEEDS.length - 1]}: valid, on target, cathedral + shanty district`, () => {
  for (const seed of SEEDS) {
    const m = gen("city", seed);
    lotAccuracy(m, "town");
    assert.ok(Object.values(m.landmarks).some((l) => l.type === "cathedral" && l.tags?.["rank"] === "cathedral"), "cathedral");
    assert.ok(Object.values(m.districts).some((d) => d.use === "shanty"), "shanty district");
    assert.ok(Object.values(m.lots).some((l) => l.tags?.["informal"] === "1"), "informal lots");
    assert.ok(Object.keys(m.gates).length >= 2, "gates");
  }
});
