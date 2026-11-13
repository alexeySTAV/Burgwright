// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Same preset + seed + params → byte-identical output across separate processes (§2.1, FR-11).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate, serialize } from "@burgwright/core";

const SCRIPT = `
import { generate, serialize } from "@burgwright/core";
const [preset, seed, params] = process.argv.slice(1);
const r = generate({ preset, seed, ...(params ? { params: JSON.parse(params) } : {}) });
if (!r.ok) { console.error(JSON.stringify(r.refusals)); process.exit(3); }
process.stdout.write(serialize(r.model));
`;
const CWD = fileURLToPath(new URL("..", import.meta.url));

/** Under test:compiled the TS source cannot be imported by a child; use the bundled CLI instead. */
const CLI = process.env["BURGWRIGHT_CLI_ENTRY"];

function inChild(preset: string, seed: string, params?: object): string {
  let args = ["--input-type=module", "--disable-warning=ExperimentalWarning", "-e", SCRIPT, preset, seed, ...(params ? [JSON.stringify(params)] : [])];
  if (CLI !== undefined) {
    const file = join(mkdtempSync(join(tmpdir(), "bw-det-")), "params.json");
    writeFileSync(file, JSON.stringify(params ?? {}));
    args = [CLI, "generate", "--preset", preset, "--seed", seed, "--params", file, "--log-level", "error"];
  }
  const r = spawnSync(process.execPath, args, { cwd: CWD, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}
const sha = (s: string): string => createHash("sha256").update(s).digest("hex");

test("generate in two child processes gives byte-identical output (and equals in-process)", () => {
  const cases: [string, string, object | undefined][] = [
    ["test-hamlet", "s1", undefined],
    ["test-hamlet", "s1", { base: { river: true } }],
    ["test-hamlet", "Ünïcödé seed ✓", { base: { river: true, riverAngleDeg: 33 }, hamlet: { lots: 12 } }],
    ["empty", "s9", { base: { river: true } }],
  ];
  for (const [preset, seed, params] of cases) {
    const a = inChild(preset, seed, params);
    const b = inChild(preset, seed, params);
    assert.ok(a.length > 100);
    assert.equal(sha(a), sha(b), `${preset} ${seed}`);
    const r = generate({ preset, seed, ...(params ? { params: params as never } : {}) });
    assert.ok(r.ok);
    if (r.ok) assert.equal(serialize(r.model), a);
  }
});

test("seed and params change the output", () => {
  assert.notEqual(sha(inChild("test-hamlet", "s1")), sha(inChild("test-hamlet", "s2")));
});
