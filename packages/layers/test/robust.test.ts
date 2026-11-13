// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import type { LayerContext, Logger } from "@burgwright/core";
import { attempts, fail, runStrategy, withAttempts } from "../src/robust.ts";
import { MAX_ATTEMPTS } from "../src/tuning.ts";

function recorder(): { log: Logger; lines: { level: string; message: string; context?: object }[] } {
  const lines: { level: string; message: string; context?: object }[] = [];
  const rec = (level: string) => (message: string, context?: object) => void lines.push({ level, message, ...(context ? { context } : {}) });
  return { log: { debug: rec("debug"), info: rec("info"), warn: rec("warn"), error: rec("error") }, lines };
}

test("a feature that always fails gives 8 WARNINGs and a refusal naming it", () => {
  const { log, lines } = recorder();
  const ctx = { log, layer: { id: "base" } } as unknown as LayerContext;
  const seen: number[] = [];
  const out = runStrategy(ctx, "base.water", () => {
    attempts("confluence r2", (a) => {
      seen.push(a);
      return fail(`attempt ${a} self-intersects`);
    }, log);
    return { entities: {}, demolish: [] };
  });
  assert.equal(MAX_ATTEMPTS, 8);
  assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7], "attempt indexes are deterministic");
  const warns = lines.filter((l) => l.level === "warn");
  assert.equal(warns.length, 8);
  assert.deepEqual((warns[7]!.context as { attempt: string }).attempt, "8/8");
  assert.ok("refuse" in out);
  assert.match(out.refuse.message, /confluence r2/);
  assert.match(out.refuse.message, /attempt 7 self-intersects/);
  assert.equal(lines.filter((l) => l.level === "info").length, 0, "no completion line on refusal");
});

test("withAttempts returns the first success; runStrategy logs one INFO line; abort → empty output", () => {
  const { log, lines } = recorder();
  assert.equal(withAttempts("x", 8, (a) => (a < 2 ? fail("no") : a * 10), log), 20);
  assert.equal(lines.filter((l) => l.level === "warn").length, 2);
  const ctx = { log, layer: { id: "town" } } as unknown as LayerContext;
  const ok = runStrategy(ctx, "organic.streets", (run) => {
    run.info["lots_target"] = 5;
    return { entities: { lots: [] }, demolish: [] };
  });
  assert.ok(!("refuse" in ok));
  const info = lines.filter((l) => l.level === "info");
  assert.equal(info.length, 1);
  assert.equal((info[0]!.context as Record<string, unknown>)["strategy"], "organic.streets");
  assert.equal((info[0]!.context as Record<string, unknown>)["lots_target"], 5);
  const ac = new AbortController();
  ac.abort();
  const actx = { log, layer: { id: "town" }, signal: ac.signal } as unknown as LayerContext;
  assert.deepEqual(runStrategy(actx, "organic.streets", () => assert.fail("must not run")), { entities: {}, demolish: [] });
});
