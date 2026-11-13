// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegistries } from "@burgwright/core";
import { PLUGINS } from "../src/plugins.ts";

test("the CLI plugin list is a static array of register functions (M2: @burgwright/layers)", () => {
  assert.ok(Array.isArray(PLUGINS));
  assert.equal(PLUGINS.length, 1);
  const reg = createRegistries();
  for (const p of PLUGINS) p(reg);
  assert.ok(reg.strategies.has("base.water"), "the layers plugin registered its strategies");
  assert.ok(reg.presets.has("m2-smoke"));
});
