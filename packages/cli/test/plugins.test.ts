// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRegistries } from "@burgwright/core";
import { PLUGINS } from "../src/plugins.ts";

test("the CLI plugin list is a static array of register functions, empty in M1", () => {
  assert.ok(Array.isArray(PLUGINS));
  assert.equal(PLUGINS.length, 0);
  const reg = createRegistries();
  for (const p of PLUGINS) p(reg);
  assert.equal(reg.strategies.size, 0);
});
