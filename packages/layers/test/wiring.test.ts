// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegistries, generate, validate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { fullRegistries } from "./helpers.ts";

test("registerLayers fills an isolated registry set; m2-smoke generates a valid flat terrain", () => {
  const reg = createRegistries();
  registerLayers(reg);
  assert.ok(reg.strategies.has("base.water"));
  assert.ok(reg.presets.has("m2-smoke"));
  assert.ok(fullRegistries().invariants.has("INV-05"), "core invariants are checked too");
  const r = generate({ preset: "m2-smoke", seed: "s0" }, { registries: fullRegistries() });
  assert.equal(r.ok, true, JSON.stringify(!r.ok && r.refusals));
  if (!r.ok) return;
  assert.deepEqual(r.violations, []);
  assert.deepEqual(validate(r.model), []);
  assert.ok(r.model.terrain !== null && r.model.terrain.heights.length > 0, "terrain exercised");
  assert.equal(Object.keys(r.model.water).length, 0);
});
