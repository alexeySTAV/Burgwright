// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 17a: culture profiles. western-european reproduces the pre-profile output byte-for-byte
// (hashes recorded before the refactor, seed s1); an unknown culture is refused naming the known ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { generate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { M2_PRESETS } from "../src/presets.ts";
import { cultureIds, cultureProfile, planSettlement } from "../src/index.ts";

// river-town re-pinned in 17b, again in 18a (river islands removed).
// walled-town, city, ward-city re-pinned in 17b2 (main-street spines).
// all organic town/city presets re-pinned in 17c3 (wealth re-plots lots after selection).
// confluence-town, city, ward-city re-pinned in 17e (secondary markets).
// town, walled-town, river-town, confluence-town, port-town, city, ward-town, ward-city re-pinned in 17f (civic buildings), again in 17f attempt 2 (rich-lot ordering),
// all organic town/city presets in 17f4 (re-plot unions replaced by a band-clipped hull),
// all organic town/city presets re-pinned in 19b2 (stub budget). Again in 18b2 (served streets and bridges; approach tags on town edges), river presets and city in 19a (demand-driven crossings). walled-town, port-town, city in 19b3 (infill lots).
// town, walled-town, river-town, confluence-town, port-town, city, ward-town, ward-city re-pinned in Step 22 (toPc despikes every hole at the default threshold; Amendment 12).
// port-town and city re-pinned in Step 22b (the fixed vendored polygon-clipping build; Amendment 14).
// town, walled-town, river-town, confluence-town, port-town, city, ward-town, ward-city re-pinned in Step 23d (re-plotting and infill share cut vertices; yards not pulled back; Amendment 12).
// all but m2-smoke re-pinned in Step 23e1 (freed block land goes to neighbours or gardens; blocks cut to their lots; Amendment 12).
// walled-town, river-town, confluence-town, port-town, city re-pinned in Step 23i (yards drop hair-thin arms).
// town, walled-town, river-town, confluence-town, port-town, city, ward-town, ward-city re-pinned in Step 23j
// (re-plot keeps base lots over slivers; pinched strips keep their street part; unionValid leaves gaps between pieces open).
// city re-pinned in Step 23n (radials grown through the streets they meet; unpinch ignores keyhole loops).
// walled-town, port-town, city, ward-city re-pinned in Step 23p (a touch at an inner vertex counts as a crossing in grow(); insertSplitting starts/ends at a hit within 1 m of a bare end).
const BEFORE: Record<string, string> = {
  "m2-smoke": "2073d7113a6208a3",
  "hamlet": "2fa783b360b8e022",
  "village": "550a3fbdc84f0523",
  "river-village": "0079766d30a3f8ab",
  "town": "0fa5ae8ee088957d",
  "walled-town": "41ab1d05a9e16307",
  "river-town": "2e7beccfaa383bd5",
  "confluence-town": "74b451de28d69f5a",
  "port-town": "2a4e5e1fc1c61b78",
  "city": "b2cfc9d919187319",
  "ward-town": "8817f29d6159f717",
  "ward-city": "4d316d8ee4146df0",
};

const hash = (preset: string, params?: object): string => {
  const r = generate({ preset, seed: "s1", ...(params !== undefined ? { params: params as never } : {}) }, { registries: fullRegistries() });
  assert.equal(r.ok, true, preset);
  return r.ok ? createHash("sha256").update(JSON.stringify(r.model)).digest("hex").slice(0, 16) : "";
};

test("every preset's output hash is unchanged by the culture refactor", () => {
  assert.deepEqual(M2_PRESETS.map((p) => p.id).sort(), Object.keys(BEFORE).sort());
  const now = Object.fromEntries(M2_PRESETS.map((p) => [p.id, hash(p.id)]));
  assert.deepEqual(now, BEFORE);
});

test("naming culture explicitly equals the default; landmarks of each kind are exercised", () => {
  const lm = (params?: object): string => {
    const g = generate({ preset: "town", seed: "s1", ...(params !== undefined ? { params: params as never } : {}) }, { registries: fullRegistries() });
    assert.ok(g.ok);
    return g.ok ? JSON.stringify(g.model.landmarks) : "";
  };
  // The explicit id is echoed in the layer params, but landmarks (types, names, places) are identical.
  assert.equal(lm({ town: { population: 4000, walls: "none", culture: "western-european" } }), lm({ town: { population: 4000, walls: "none" } }));
  const r = generate({ preset: "city", seed: "s1" }, { registries: fullRegistries() });
  assert.ok(r.ok);
  if (!r.ok) return;
  const types = new Set(Object.values(r.model.landmarks).map((l) => l.type));
  for (const t of ["market", "church", "cathedral"]) assert.ok(types.has(t), `landmark ${t} exercised`);
});

test("registry: sorted ids, lookup, unknown refused with the known ids", () => {
  assert.deepEqual(cultureIds(), [...cultureIds()].sort());
  assert.equal(cultureProfile("western-european")?.worship.village.type, "church");
  assert.equal(cultureProfile("nope"), undefined);
  for (const [preset, layer] of [["village", "village"], ["town", "town"], ["ward-town", "town"]] as const) {
    const r = generate({ preset, seed: "s1", params: { [layer]: { population: preset === "village" ? 300 : 4000, culture: "nope" } } }, { registries: fullRegistries() });
    assert.equal(r.ok, false, preset);
    assert.match(JSON.stringify(!r.ok && r.refusals), /invalid-params.*nope.*western-european/, preset);
  }
});

test("planner routes culture, capital and mint; mint defaults to capital; unknown culture refused", () => {
  const ok = planSettlement({ seed: "x", population: 4000, culture: "western-european", capital: true });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual([ok.input.params!["town"]!["culture" as never], ok.input.params!["town"]!["capital" as never], ok.input.params!["town"]!["mint" as never]], ["western-european", true, true]);
  const v = planSettlement({ seed: "x", population: 300, capital: true, mint: false });
  assert.ok(v.ok);
  if (v.ok) assert.deepEqual([v.input.params!["village"]!["capital" as never], v.input.params!["village"]!["mint" as never]], [true, false]);
  const bad = planSettlement({ seed: "x", population: 4000, culture: "nope" });
  assert.equal(bad.ok, false);
  assert.match(JSON.stringify(!bad.ok && bad.refusals), /invalid-params.*western-european/);
});
