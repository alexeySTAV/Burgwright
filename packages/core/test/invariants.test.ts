// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvariants, generate } from "@burgwright/core";
import type { EntityKind, Settlement, Violation } from "@burgwright/core";
import { entityBBox } from "../src/generate/geomfields.ts";
import { rectUnion } from "../src/geom/basic.ts";
import { violationKey } from "../src/invariants/check.ts";
import { minimalModel } from "./fixtures/minimal.ts";
import { lcg } from "./testrng.ts";

const ids = (vs: Violation[]): string[] => [...new Set(vs.map((v) => v.invariant))].sort();

test("the hand-made fixture is invariant-clean", () => {
  assert.deepEqual(checkInvariants(minimalModel()), []);
});

const CASES: [string, string, (m: Settlement) => void][] = [
  ["INV-01", "dangling reference", (m) => (m.landmarks["town.2.m1"]!.lot = "town.2.l9")],
  ["INV-01", "reference into a higher layer", (m) => (m.lots["town.2.l1"]!.layer = "base")],
  ["INV-02", "landmark outside the frame", (m) => (m.landmarks["town.2.m1"]!.at = [300, 0])],
  ["INV-03", "self-intersecting lot", (m) => (m.lots["town.2.l1"]!.area = { outer: [[-50, 3], [-30, 30], [-30, 3], [-50, 30]] })],
  ["INV-03", "clockwise outer ring", (m) => m.lots["town.2.l1"]!.area.outer.reverse()],
  ["INV-03", "tiny polygon", (m) => (m.buildings["e1.h1"]!.footprint = { outer: [[-28, 5], [-27.5, 5], [-27.5, 5.5]] })],
  ["INV-03", "degenerate polyline", (m) => (m.walls["town.2.wl1"]!.path = [[0, 50], [0, 50]])],
  ["INV-04", "protected landmark demolished", (m) => (m.landmarks["town.2.m1"]!.demolishedBy = "town")],
  ["INV-05", "landmark in the river", (m) => (m.landmarks["town.2.m1"]!.at = [160, 0])],
  ["INV-05", "street crossing water without a crossing", (m) => {
    m.streetNodes["town.2.sn2"]!.at = [190, 0];
    m.streetEdges["town.2.se1"]!.path = [[-100, 0], [190, 0]];
  }],
  ["INV-05", "rail edge entering water without a crossing", (m) => {
    m.railNodes["town.2.rn2"]!.at = [190, -150];
    m.railEdges["town.2.re1"]!.path = [[-200, -150], [190, -150]];
  }],
  ["INV-06", "lot far from its frontage", (m) => (m.lots["town.2.l1"]!.area = { outer: [[-50, 20], [-30, 20], [-30, 30], [-50, 30]] })],
  ["INV-07", "disconnected street component", (m) => {
    m.streetNodes["town.2.sn3"] = { id: "town.2.sn3", layer: "town", origin: "generated", at: [0, 100] };
    m.streetNodes["town.2.sn4"] = { id: "town.2.sn4", layer: "town", origin: "generated", at: [50, 100] };
    m.streetEdges["town.2.se2"] = { id: "town.2.se2", layer: "town", origin: "generated", from: "town.2.sn3", to: "town.2.sn4", class: "lane", path: [[0, 100], [50, 100]], widthM: 4 };
  }],
  ["INV-08", "edge path detached from its node", (m) => (m.streetEdges["town.2.se1"]!.path = [[-99, 0], [100, 0]])],
];

test("each invariant catches its hand-made violating fixture", () => {
  for (const [inv, name, mutate] of CASES) {
    const m = minimalModel();
    mutate(m);
    const vs = checkInvariants(m);
    assert.ok(vs.some((v) => v.invariant === inv), `${inv} (${name}): got ${JSON.stringify(vs)}`);
    for (const v of vs) assert.ok(v.entities.length > 0 && v.message.length > 0);
  }
  assert.deepEqual([...new Set(CASES.map((c) => c[0]))], ["INV-01", "INV-02", "INV-03", "INV-04", "INV-05", "INV-06", "INV-07", "INV-08"]);
});

test("disconnected components touching the frame edge are allowed", () => {
  const m = minimalModel();
  m.streetNodes["town.2.sn3"] = { id: "town.2.sn3", layer: "town", origin: "generated", at: [0, 100] };
  m.streetNodes["town.2.sn4"] = { id: "town.2.sn4", layer: "town", origin: "generated", at: [0, 200], type: "frameEdge" };
  m.streetEdges["town.2.se2"] = { id: "town.2.se2", layer: "town", origin: "generated", from: "town.2.sn3", to: "town.2.sn4", class: "lane", path: [[0, 100], [0, 200]], widthM: 4 };
  assert.deepEqual(checkInvariants(m), []);
});

type Perturb = { kind: EntityKind; id: string; before: unknown; after: unknown };

function perturb(m: Settlement, rnd: () => number): Perturb {
  const kinds = (["water", "streetNodes", "streetEdges", "blocks", "lots", "landmarks"] as EntityKind[]).filter((k) => Object.keys(m[k]).length > 0);
  const kind = kinds[Math.floor(rnd() * kinds.length)]!;
  const map = m[kind] as unknown as Record<string, Record<string, unknown>>;
  const keys = Object.keys(map).sort();
  const id = keys[Math.floor(rnd() * keys.length)]!;
  const before = structuredClone(map[id]);
  const e = map[id]!;
  const r = rnd();
  const shift = (v: unknown, dx: number, dy: number): unknown =>
    Array.isArray(v) && v.length === 2 && typeof v[0] === "number" ? [Math.round(((v[0] as number) + dx) * 10) / 10, Math.round(((v[1] as number) + dy) * 10) / 10]
      : Array.isArray(v) ? v.map((x) => shift(x, dx, dy))
      : v !== null && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shift(x, dx, dy)]))
      : v;
  if (r < 0.15) {
    delete map[id];
    return { kind, id, before, after: undefined };
  }
  if (r < 0.65) {
    const dx = (rnd() - 0.5) * 400;
    const dy = (rnd() - 0.5) * 400;
    for (const f of ["at", "path", "area", "centreline"]) if (e[f] !== undefined) e[f] = shift(e[f], dx, dy);
  } else if (r < 0.75 && e["area"] !== undefined && !Array.isArray(e["area"])) {
    (e["area"] as { outer: unknown[] }).outer.reverse();
  } else if (r < 0.85 && kind === "lots") {
    const edges = Object.keys(m.streetEdges).sort();
    e["frontage"] = edges[Math.floor(rnd() * edges.length)];
  } else if (kind === "landmarks") {
    e["demolishedBy"] = "hamlet";
  } else {
    for (const f of ["at", "path", "area"]) if (e[f] !== undefined) e[f] = shift(e[f], rnd() * 30, 0);
  }
  return { kind, id, before, after: structuredClone(e) };
}

test("property: scoped checks find every new violation and no false ones (200 single-entity perturbations)", () => {
  const rnd = lcg(4242);
  const exercised = new Set<string>();
  let withNew = 0;
  for (let i = 0; i < 200; i++) {
    const r = generate({ preset: "test-hamlet", seed: `p${i % 25}`, params: { base: { river: i % 2 === 0 } } });
    assert.ok(r.ok);
    if (!r.ok) continue;
    const m = r.model;
    const fullBefore = new Set(checkInvariants(m).map(violationKey));
    const p = perturb(m, rnd);
    const bbox = rectUnion(entityBBox(p.before), p.after === undefined ? null : entityBBox(p.after));
    const scope = { ids: [p.id], bbox };
    const full = checkInvariants(m);
    const scoped = checkInvariants(m, scope);
    const fullKeys = new Set(full.map(violationKey));
    const scopedKeys = new Set(scoped.map(violationKey));
    const fresh = full.filter((v) => !fullBefore.has(violationKey(v)));
    for (const v of fresh) assert.ok(scopedKeys.has(violationKey(v)), `perturbation ${i} (${p.kind} ${p.id}): scoped missed ${JSON.stringify(v)}`);
    for (const k of scopedKeys) assert.ok(fullKeys.has(k), `perturbation ${i}: scoped-only violation ${k}`);
    if (fresh.length > 0) withNew++;
    for (const id of ids(fresh)) exercised.add(id);
  }
  assert.ok(withNew >= 60, `perturbations that broke something: ${withNew}`);
  assert.ok(exercised.size >= 7, `invariants exercised: ${[...exercised].join(", ")}`);
  if (process.env["BW_VERBOSE"]) console.log(withNew, [...exercised].sort());
});
