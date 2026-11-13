// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { createJsonLogger } from "../src/logger.ts";

test("JSON-lines logger: fields, levels, threshold, child context", () => {
  const lines: string[] = [];
  const log = createJsonLogger({ level: "info", write: (l) => lines.push(l), now: () => new Date(Date.UTC(2026, 4, 30, 14, 22, 1, 345)) });
  log.debug("hidden");
  log.info("hello", { a: 1 });
  log.child({ command: "x" }).warn("w");
  log.critical("boom");
  assert.equal(lines.length, 3);
  assert.ok(lines.every((l) => l.endsWith("\n")));
  const [a, b, c] = lines.map((l) => JSON.parse(l));
  assert.deepEqual(a, { timestamp: "2026-05-30T14:22:01.345Z", level: "INFO", message: "hello", context: { a: 1 } });
  assert.equal(b.level, "WARNING");
  assert.deepEqual(b.context, { command: "x" });
  assert.equal(c.level, "CRITICAL");
});

test("logger survives unserializable context", () => {
  const lines: string[] = [];
  const log = createJsonLogger({ level: "debug", write: (l) => lines.push(l) });
  const cyc: Record<string, unknown> = {};
  cyc["self"] = cyc;
  log.info("cyclic", cyc);
  assert.equal(JSON.parse(lines[0]!).context.contextError, "unserializable");
});
