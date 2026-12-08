// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §6.6 Shape and Unbuildable lots (Amendment 22, Step 28q): every derived footprint of a town is sound, and no
// residential or commercial lot is left without a building (an unbuildable lot merged away or became a garden).
import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveBuildings, footprintSound, generate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";

for (const [preset, seed] of [["town", "s1"], ["walled-town", "s0"]] as const) {
  test(`${preset} ${seed}: footprints meet Shape; no residential/commercial lot without a building`, () => {
    const r = generate({ preset, seed }, { registries: fullRegistries() });
    assert.ok(r.ok);
    const m = r.model;
    let lots = 0, buildings = 0, gardens = 0;
    for (const id of Object.keys(m.lots).sort()) {
      const l = m.lots[id]!;
      if (l.demolishedBy !== undefined) continue;
      if (l.use === "yard" && l.tags?.["garden"] === "1") gardens++;
      if (l.use !== "residential" && l.use !== "commercial") continue;
      lots++;
      const bs = deriveBuildings(m as never, id);
      const landmark = Object.values(m.landmarks).some((x) => x.lot === id);
      assert.ok(bs.length > 0 || landmark, `${id}: no building`);
      for (const b of bs) { buildings++; assert.ok(footprintSound(b.footprint.outer), `${id}: unsound footprint`); }
    }
    assert.ok(lots > 100 && buildings > lots && gardens > 0, `exercised: ${lots} lots, ${buildings} buildings, ${gardens} gardens`);
  });
}
