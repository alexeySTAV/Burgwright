// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Step 5: tensor field and streamline tracing (§6.4). Asserts both families are non-empty for
// each field kind, grid spacing within ±20% of dsep, rings and spokes for a radial field, no
// streamline inside an obstacle or outside the region, and byte-identical output for one seed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pointInPolygon } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { streamFor } from "@burgwright/core";
import { TensorField, globalGrid, gridBasis, gridBasesAlong, majorOf, radialBasis } from "../src/planned/field.ts";
import { segIntersect } from "../src/geom2/util.ts";
import { STREAMLINE_DEFAULTS, traceStreamlines } from "../src/planned/streamlines.ts";
import type { Streamline, StreamlineResult } from "../src/planned/streamlines.ts";

const square = (h: number, c: Vec = [0, 0]): Polygon => ({
  outer: [[c[0] - h, c[1] - h], [c[0] + h, c[1] - h], [c[0] + h, c[1] + h], [c[0] - h, c[1] + h]],
});
const rng = (s = "t") => streamFor(s, "planned", "field", "seeds");
const mid = (a: Vec, b: Vec): Vec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function segments(r: StreamlineResult): [Vec, Vec][] {
  const out: [Vec, Vec][] = [];
  for (const l of [...r.major, ...r.minor]) for (let i = 1; i < l.points.length; i++) out.push([l.points[i - 1]!, l.points[i]!]);
  return out;
}

/** Offsets along `n` of lines that cross the transect band |t| < 50 m; asserts each line is straight. */
function offsets(lines: Streamline[], d: Vec): number[] {
  const n: Vec = [-d[1], d[0]];
  const out: number[] = [];
  for (const l of lines) {
    const off = l.points.map((p) => p[0] * n[0] + p[1] * n[1]);
    const along = l.points.map((p) => p[0] * d[0] + p[1] * d[1]);
    const lo = Math.min(...off), hi = Math.max(...off);
    // Joined ends may bend by < joinDist; check straightness on the body only.
    const body = off.slice(1, -1);
    if (body.length > 2) assert.ok(Math.max(...body) - Math.min(...body) < 1, `line ${l.id} not straight (${lo}..${hi})`);
    if (Math.min(...along) < -50 && Math.max(...along) > 50) out.push(body.length > 0 ? body[0]! : off[0]!);
  }
  return out.sort((a, b) => a - b);
}

test("field: grid and radial eigenvectors", () => {
  const g = new TensorField([gridBasis([0, 0], [1, 1], 1, null)]);
  const m = g.major([10, -3])!;
  assert.ok(Math.abs(Math.abs(m[0]) - Math.SQRT1_2) < 1e-9 && Math.abs(m[0] - m[1]) < 1e-9);
  const r = new TensorField([radialBasis([0, 0], 1, null)]);
  const rm = r.major([100, 0])!; // ring tangent at (100, 0) is ±y
  assert.ok(Math.abs(rm[0]) < 1e-9 && Math.abs(Math.abs(rm[1]) - 1) < 1e-9);
  const rn = r.minor([0, 50])!; // spoke at (0, 50) is ±y
  assert.ok(Math.abs(rn[0]) < 1e-9);
  assert.equal(majorOf([0, 0]), null);
  // Decay: near a far-away aligned basis the local one dominates.
  const mix = new TensorField([gridBasis([0, 0], [1, 0], 1, 350), gridBasis([3000, 0], [0, 1], 1, 350)]);
  assert.ok(Math.abs(mix.major([0, 10])![0]) > 0.999);
  assert.ok(Math.abs(mix.major([3000, 10])![1]) > 0.999);
  const along = gridBasesAlong([[0, 0], [600, 0]], false, 150);
  assert.equal(along.length, 5);
  assert.ok(along.every((b) => b.kind === "grid" && Math.abs(b.dir[0]) === 1));
});

test("grid field: parallel lines, spacing within ±20% of dsep, both families", () => {
  const ang = 0.3;
  const field = new TensorField([globalGrid(ang, 1)]);
  const d = field.major([0, 0])!;
  const res = traceStreamlines({ field, region: square(700), centre: [0, 0], rng: rng() });
  assert.ok(res.major.length >= 5, `majors ${res.major.length}`);
  assert.ok(res.minor.length >= 10, `minors ${res.minor.length}`);
  for (const [lines, dir, dsep] of [
    [res.major, d, STREAMLINE_DEFAULTS.dsepMajor],
    [res.minor, [-d[1], d[0]] as Vec, STREAMLINE_DEFAULTS.dsepMinor],
  ] as const) {
    const off = offsets(lines, dir);
    assert.ok(off.length >= 4, `transect lines ${off.length}`);
    for (let i = 1; i < off.length; i++) {
      const gap = off[i]! - off[i - 1]!;
      assert.ok(gap >= 0.8 * dsep && gap <= 1.2 * dsep, `gap ${gap.toFixed(1)} vs dsep ${dsep}`);
    }
  }
});

test("radial field: majors are rings, minors are spokes, both families", () => {
  const field = new TensorField([radialBasis([0, 0], 1, null)]);
  const res = traceStreamlines({ field, region: square(900), centre: [0, 0], rng: rng() });
  assert.ok(res.major.length >= 3 && res.minor.length >= 8, `major ${res.major.length} minor ${res.minor.length}`);
  assert.ok(res.major.some((l) => l.closed), "at least one closed ring");
  for (const l of res.major) {
    const rs = l.points.slice(1, -1).map((p) => Math.hypot(p[0], p[1]));
    if (rs.length < 3) continue;
    const mean = rs.reduce((a, b) => a + b, 0) / rs.length;
    assert.ok(Math.max(...rs.map((r) => Math.abs(r - mean))) < 0.02 * mean + 1, `ring ${l.id} radius varies`);
  }
  for (const l of res.minor) {
    const body = l.points.slice(1, -1);
    for (let i = 1; i < body.length; i++) {
      const [a, b] = [body[i - 1]!, body[i]!];
      const m = mid(a, b);
      const t: Vec = [b[0] - a[0], b[1] - a[1]];
      const sin = Math.abs(t[0] * m[1] - t[1] * m[0]) / (Math.hypot(...t) * Math.hypot(...m));
      assert.ok(sin < 0.02, `spoke ${l.id} not radial`);
    }
  }
});

test("obstacles and region: no streamline enters an obstacle or leaves the region", () => {
  const region: Polygon = { outer: [[-800, -600], [800, -600], [900, 500], [0, 800], [-700, 600]] };
  const lake: Polygon = { outer: [[-300, -200], [-50, -250], [0, 50], [-250, 120]] };
  const lot: Polygon = square(60, [350, 200]);
  const field = new TensorField([
    ...gridBasesAlong([[-800, -400], [800, -100]], false),
    radialBasis([100, 300], 1.5),
    globalGrid(1.1),
  ]);
  const res = traceStreamlines({ field, region, obstacles: [lake, lot], centre: [100, 300], prioritySeeds: [[100, 300], [600, -300]], rng: rng("o") });
  assert.ok(res.major.length > 0 && res.minor.length > 0);
  const all = [...res.major, ...res.minor];
  assert.ok(all.some((l) => l.ends.includes("obstacle")), "some streamline stops at an obstacle");
  assert.ok(all.some((l) => l.ends.includes("boundary")), "some streamline stops at the boundary");
  for (const l of all) {
    // No tight spirals around the radial centre: arc length stays within a few bbox diagonals.
    const xs = l.points.map((p) => p[0]), ys = l.points.map((p) => p[1]);
    const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    let arc = 0;
    for (let i = 1; i < l.points.length; i++) arc += Math.hypot(l.points[i]![0] - l.points[i - 1]![0], l.points[i]![1] - l.points[i - 1]![1]);
    assert.ok(arc <= 4 * diag, `streamline ${l.id} spirals (arc ${arc.toFixed(0)} m, diag ${diag.toFixed(0)} m)`);
  }
  const edges: [Vec, Vec][] = [];
  for (const o of [lake, lot]) for (let i = 0; i < o.outer.length; i++) edges.push([o.outer[i]!, o.outer[(i + 1) % o.outer.length]!]);
  for (const [a, b] of segments(res)) {
    const m = mid(a, b);
    assert.ok(!pointInPolygon(m, lake) && !pointInPolygon(m, lot), `segment midpoint ${m} inside an obstacle`);
    assert.ok(pointInPolygon(m, region), `segment midpoint ${m} outside region`);
    for (const [c, d] of edges) {
      const h = segIntersect(a, b, c, d);
      assert.ok(h === null || h.t < 1e-6 || h.t > 1 - 1e-6, `segment crosses an obstacle edge at ${h?.pt}`);
    }
  }
});

test("determinism: same inputs give byte-identical output", () => {
  const run = () => {
    const field = new TensorField([...gridBasesAlong([[-500, -500], [500, 200]], false), radialBasis([0, 0], 1.5), globalGrid(0.7)]);
    return JSON.stringify(traceStreamlines({ field, region: square(600), centre: [0, 0], prioritySeeds: [[0, 0]], rng: rng("d") }));
  };
  const a = run();
  assert.equal(a, run());
  assert.ok(a.length > 1000);
});
