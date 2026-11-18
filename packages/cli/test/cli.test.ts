// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { logLines, runCli, tempDir } from "./helpers.ts";

const dir = tempDir();
const model = join(dir, "hamlet.burg.json");

function stderrIsJsonLines(stderr: string): void {
  for (const l of logLines(stderr)) {
    assert.ok(["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"].includes(l.level));
    assert.match((l as unknown as { timestamp: string }).timestamp, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.equal(typeof l.context, "object");
  }
}

test("exit 0: help, generate (stdout and --out), validate, ops, presets", () => {
  const help = runCli(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage: burgwright/);
  const gen = runCli(["generate", "--preset", "test-hamlet", "--seed", "s1"]);
  assert.equal(gen.status, 0, gen.stderr);
  assert.ok(gen.stdout.startsWith("{") && gen.stdout.endsWith("}\n"));
  stderrIsJsonLines(gen.stderr);
  const out = runCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--out", model]);
  assert.equal(out.status, 0);
  assert.equal(out.stdout, "", "nothing on stdout with --out");
  assert.equal(readFileSync(model, "utf8"), gen.stdout, "same bytes on stdout and in the file");
  assert.ok(!readdirSync(dir).some((f) => f.includes(".tmp-")));
  const val = runCli(["validate", "--in", model]);
  assert.equal(val.status, 0);
  assert.deepEqual(JSON.parse(val.stdout), { issues: [], violations: [] });
  const ops = runCli(["ops"]);
  assert.equal(ops.status, 0);
  assert.ok((JSON.parse(ops.stdout) as { type: string }[]).some((o) => o.type === "layer.regenerate"));
  const presets = runCli(["presets"]);
  assert.equal(presets.status, 0);
  const ps = JSON.parse(presets.stdout) as { id: string; layers: { strategyParams: unknown }[] }[];
  // M1 presets plus whatever the plugins (packages/cli/src/plugins.ts) add, sorted by id.
  assert.ok(["empty", "test-hamlet"].every((id) => ps.some((p) => p.id === id)));
  assert.deepEqual(ps.map((p) => p.id), [...ps.map((p) => p.id)].sort());
  assert.ok(ps.every((p) => p.layers.every((l) => l.strategyParams !== null)));
  const river = join(dir, "params.json");
  writeFileSync(river, JSON.stringify({ base: { river: true } }));
  const g2 = runCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--params", river, "--name", "Riverton"]);
  assert.equal(g2.status, 0);
  const m2 = JSON.parse(g2.stdout) as { name: string; water: object };
  assert.equal(m2.name, "Riverton");
  assert.equal(Object.keys(m2.water).length, 1);
});

test("exit 0 / 3: apply with --out, --dry-run, and a protected-landmark refusal", () => {
  const m = JSON.parse(readFileSync(model, "utf8")) as { landmarks: Record<string, { type: string }> };
  const chapel = Object.keys(m.landmarks).find((id) => m.landmarks[id]!.type === "chapel")!;
  const ops = join(dir, "ops.json");
  writeFileSync(ops, JSON.stringify([{ op: "landmark.rename", params: { id: chapel, name: "St Ives" } }]));
  const dry = runCli(["apply", "--in", model, "--ops", ops, "--dry-run"]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(JSON.parse(dry.stdout).ok, true);
  const out = join(dir, "edited.burg.json");
  const ap = runCli(["apply", "--in", model, "--ops", ops, "--out", out]);
  assert.equal(ap.status, 0, ap.stderr);
  const edited = JSON.parse(readFileSync(out, "utf8")) as { revision: number; edits: unknown[]; landmarks: Record<string, { name: string }> };
  assert.equal(edited.revision, 1);
  assert.equal(edited.edits.length, 1);
  assert.equal(edited.landmarks[chapel]!.name, "St Ives");
  const rm = join(dir, "rm.json");
  writeFileSync(rm, JSON.stringify([{ op: "landmark.remove", params: { id: chapel } }]));
  const refused = runCli(["apply", "--in", model, "--ops", rm, "--out", join(dir, "never.json")]);
  assert.equal(refused.status, 3);
  assert.ok(refused.stdout.includes('"code":"protected"'));
  assert.equal(existsSync(join(dir, "never.json")), false);
  assert.ok(logLines(refused.stderr).some((l) => l.level === "ERROR"));
});

test("exit 2: bad arguments and unreadable or malformed input", () => {
  const cases: string[][] = [
    [],
    ["frobnicate"],
    ["generate", "--seed", "x"],
    ["generate", "--preset", "test-hamlet"],
    ["generate", "--preset", "test-hamlet", "--seed", "x", "--bogus"],
    ["validate"],
    ["validate", "--in", join(dir, "missing.json")],
    ["apply", "--in", model, "--ops", join(dir, "ops.json")],
    ["apply", "--in", model, "--ops", join(dir, "missing.json"), "--dry-run"],
    ["ops", "--log-level", "loud"],
    ["generate", "--preset", "test-hamlet", "--seed", "x", "--params", join(dir, "missing.json")],
  ];
  const badJson = join(dir, "bad.json");
  writeFileSync(badJson, "{not json");
  cases.push(["apply", "--in", model, "--ops", badJson, "--dry-run"]);
  const notArray = join(dir, "obj.json");
  writeFileSync(notArray, "{}");
  cases.push(["apply", "--in", model, "--ops", notArray, "--dry-run"]);
  for (const args of cases) {
    const r = runCli(args);
    assert.equal(r.status, 2, `${args.join(" ")}: ${r.stderr}`);
    assert.equal(r.stdout, "");
  }
});

test("exit 3: refused generation, invalid model, invariant violations", () => {
  const g = runCli(["generate", "--preset", "nope", "--seed", "x"]);
  assert.equal(g.status, 3);
  assert.equal(g.stdout, "");
  const broken = join(dir, "broken.burg.json");
  const m = JSON.parse(readFileSync(model, "utf8")) as Record<string, unknown>;
  writeFileSync(broken, JSON.stringify({ ...m, schemaVersion: 2 }));
  const v = runCli(["validate", "--in", broken]);
  assert.equal(v.status, 3);
  assert.equal((JSON.parse(v.stdout) as { issues: { code: string }[] }).issues[0]!.code, "schema-too-new");
  const viol = JSON.parse(readFileSync(model, "utf8")) as { lots: Record<string, { area: { outer: number[][] } }> };
  for (const l of Object.values(viol.lots)) l.area.outer.reverse();
  const vfile = join(dir, "viol.burg.json");
  writeFileSync(vfile, JSON.stringify(viol));
  const vv = runCli(["validate", "--in", vfile]);
  assert.equal(vv.status, 3);
  assert.ok((JSON.parse(vv.stdout) as { violations: unknown[] }).violations.length > 0);
});

test("exit 1: unexpected error is logged as CRITICAL", () => {
  const r = runCli(["generate", "--preset", "test-hamlet", "--seed", "x", "--out", join(dir, "no-such-dir", "x.json")]);
  assert.equal(r.status, 1);
  const lines = logLines(r.stderr);
  assert.equal(lines.at(-1)!.level, "CRITICAL");
  assert.ok(!readdirSync(dir).some((f) => f.includes(".tmp-")));
});

test("generate --era maps to GenerateInput.era (amendment 4 C1)", () => {
  const era = join(dir, "era.json");
  writeFileSync(era, JSON.stringify({ hamlet: { from: 1350, to: 1600 } }));
  const r = runCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--era", era]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual((JSON.parse(r.stdout) as { layers: { era?: unknown }[] }).layers[1]!.era, { from: 1350, to: 1600 });
  writeFileSync(era, JSON.stringify({ hamlet: { from: 900 } }));
  const bad = runCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--era", era]);
  assert.equal(bad.status, 3);
  assert.ok(logLines(bad.stderr).some((l) => l.level === "ERROR"));
  writeFileSync(era, "[1]");
  assert.equal(runCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--era", era]).status, 2);
  assert.equal(runCli(["validate", "--in", "x", "--era", era]).status, 2, "--era only for generate");
});
