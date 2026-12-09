// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 §13 "Built cover" [Amendment 21, supersedes 12]: over 5 seeds of town, walled-town and city, building
// footprints cover 35–50% of the block area of core districts and 20–35% (Amendment 23; Amendment 21 values 45–60% and 25–40% are the later-era reference) of suburb districts (§6.6),
// ranges taken from measured historic cores.
// Core: the median per preset over its 5 seeds. Suburb: one median over every (preset, seed) that has a
// suburb district (most of these presets have none on most seeds). DECISIONS.md, Step 23a.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { coverStats } from "../scripts/cover.ts";

const PRESETS = ["town", "walled-town", "city"];
const SEEDS = ["s0", "s1", "s2", "s3", "s4"];
const CORE: [number, number] = [0.35, 0.5];
const SUBURB: [number, number] = [0.2, 0.35];

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const k = s.length >> 1;
  return s.length % 2 === 1 ? s[k]! : (s[k - 1]! + s[k]!) / 2;
};

test("built cover of core and suburb districts lies in §6.6's ranges", () => {
  const suburb: number[] = [];
  const lines: string[] = [];
  for (const preset of PRESETS) {
    const core: number[] = [];
    for (const seed of SEEDS) {
      const r = generate({ preset, seed }, { registries: fullRegistries() });
      assert.ok(r.ok, `${preset} ${seed} refused`);
      const town = coverStats(r.model).find((c) => c.layer === "town");
      assert.ok(town !== undefined, `${preset} ${seed}: no town layer blocks`);
      const c = town.byDistrict["core"];
      if (c !== undefined && c.blockM2 > 0) core.push(c.builtCover);
      const s = town.byDistrict["suburb"];
      if (s !== undefined && s.blockM2 > 0) suburb.push(s.builtCover);
    }
    assert.ok(core.length >= 1, `${preset}: no core district measured`);
    const m = median(core);
    lines.push(`${preset} core ${core.join(" ")} median ${m}`);
    assert.ok(m >= CORE[0] && m <= CORE[1], `${preset}: core built cover median ${m} outside [${CORE}] (${core.join(", ")})`);
  }
  assert.ok(suburb.length >= 1, "no suburb district measured");
  const ms = median(suburb);
  lines.push(`suburb ${suburb.join(" ")} median ${ms}`);
  process.stdout.write(`# ${lines.join("\n# ")}\n`);
  assert.ok(ms >= SUBURB[0] && ms <= SUBURB[1], `suburb built cover median ${ms} outside [${SUBURB}] (${suburb.join(", ")})`);
});
