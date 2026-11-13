// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// §13 performance targets on the scale fixture. Measurements are logged on every run
// (BURGWRIGHT_SCALE_REPORT=<file> also writes them as JSON). Targets are asserted only with
// BURGWRIGHT_SCALE_STRICT=1, because CI machines vary; misses are reported, not hidden.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { generate, openSession, parse, serialize, validate } from "@burgwright/core";
import { buildScaleModel } from "./fixtures/scale.ts";

const mb = (b: number): number => Math.round(b / 1024 / 1024);

test("scale fixture: ~200k lots, 60k street edges, 1 000 landmarks — §13 measurements", (t) => {
  const m: Record<string, number> = {};
  // Each stage drops its predecessor so at most one model copy (plus the text) is live, as in a
  // real load → edit → save cycle.
  let t0 = performance.now();
  let text: string;
  {
    const { model, violations } = buildScaleModel();
    m["generate_ms"] = Math.round(performance.now() - t0);
    const lots = Object.keys(model.lots).length;
    const edges = Object.keys(model.streetEdges).length;
    const landmarks = Object.keys(model.landmarks).length;
    m["lots"] = lots;
    m["streetEdges"] = edges;
    m["landmarks"] = landmarks;
    m["violations"] = violations;
    assert.ok(lots >= 190_000 && edges >= 59_000 && landmarks === 1000, `${lots} ${edges} ${landmarks}`);
    assert.equal(violations, 0);
    m["rss_after_generate_mb"] = mb(process.memoryUsage().rss);
    t0 = performance.now();
    text = serialize(model);
    m["serialize_ms"] = Math.round(performance.now() - t0);
    m["serialized_bytes"] = Buffer.byteLength(text, "utf8");
  }
  t0 = performance.now();
  let parsed: ReturnType<typeof parse> | undefined = parse(text);
  m["parse_ms"] = Math.round(performance.now() - t0); // parse() includes the structural validate()
  text = "";
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  t0 = performance.now();
  const issues = validate(parsed.model);
  m["validate_again_ms"] = Math.round(performance.now() - t0);
  assert.deepEqual(issues, []);
  m["parse_plus_validate_ms"] = m["parse_ms"]!;
  m["peak_rss_before_session_mb"] = mb(process.resourceUsage().maxRSS * 1024);

  t0 = performance.now();
  const s = openSession(parsed.model);
  parsed = undefined;
  m["openSession_ms"] = Math.round(performance.now() - t0);
  const id = Object.keys(s.model.landmarks).sort()[500]!;
  const lm = s.model.landmarks[id]!;
  const samples: number[] = [];
  for (let k = 0; k < 5; k++) {
    t0 = performance.now();
    const p = s.propose([{ op: "landmark.move", params: { id, to: [lm.at[0] + 1 + k, lm.at[1]] } }]);
    const r = s.apply(p);
    samples.push(performance.now() - t0);
    assert.ok(r.ok, JSON.stringify(r));
  }
  samples.sort((a, b) => a - b);
  m["landmark_move_propose_apply_ms_median"] = Math.round(samples[2]! * 10) / 10;
  m["landmark_move_propose_apply_ms_max"] = Math.round(samples[4]! * 10) / 10;

  t0 = performance.now();
  for (let k = 0; k < 5; k++) assert.ok(s.undo().ok);
  m["undo5_ms"] = Math.round(performance.now() - t0);

  const hamlet: number[] = [];
  for (let k = 0; k < 20; k++) {
    t0 = performance.now();
    assert.ok(generate({ preset: "test-hamlet", seed: `h${k}` }).ok);
    hamlet.push(performance.now() - t0);
  }
  hamlet.sort((a, b) => a - b);
  m["test_hamlet_generate_ms_median"] = Math.round(hamlet[10]! * 10) / 10;
  m["peak_rss_mb"] = mb(process.resourceUsage().maxRSS * 1024);

  t.diagnostic(`scale: ${JSON.stringify(m)}`);
  console.log(`scale measurements ${JSON.stringify(m)}`);
  const report = process.env["BURGWRIGHT_SCALE_REPORT"];
  if (report) writeFileSync(report, JSON.stringify({ node: process.version, ...m }, null, 2) + "\n");
  const misses: string[] = [];
  if (m["serialize_ms"]! >= 3000) misses.push(`serialize ${m["serialize_ms"]} ms ≥ 3000`);
  if (m["parse_plus_validate_ms"]! >= 6000) misses.push(`parse+validate ${m["parse_plus_validate_ms"]} ms ≥ 6000`);
  if (m["peak_rss_before_session_mb"]! >= 2048) misses.push(`peak RSS (generate+serialize+parse+validate) ${m["peak_rss_before_session_mb"]} MB ≥ 2048`);
  if (m["landmark_move_propose_apply_ms_median"]! >= 250) misses.push(`landmark.move ${m["landmark_move_propose_apply_ms_median"]} ms ≥ 250`);
  if (m["test_hamlet_generate_ms_median"]! >= 50) misses.push(`test-hamlet generate ${m["test_hamlet_generate_ms_median"]} ms ≥ 50`);
  if (misses.length > 0) console.log(`scale targets MISSED: ${misses.join("; ")}`);
  if (process.env["BURGWRIGHT_SCALE_STRICT"] === "1") assert.deepEqual(misses, []);
});
