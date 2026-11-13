// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Water crossings (bridge / ford / ferry) and quays — amendment 1 C7, C8.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvariants, validate } from "@burgwright/core";
import type { Settlement, StreetEdge, StreetNode } from "@burgwright/core";
import { minimalModel } from "./fixtures/minimal.ts";
import { entityBBox } from "../src/generate/geomfields.ts";
import { rectUnion } from "../src/geom/basic.ts";
import { violationKey } from "../src/invariants/check.ts";

// The fixture's river base.0.wa1 covers x 150..170 over the whole frame height.
const node = (id: string, at: [number, number], type?: StreetNode["type"]): StreetNode => ({ id, layer: "town", origin: "generated", at, ...(type ? { type } : {}) });
const edge = (id: string, from: StreetNode, to: StreetNode, cls: StreetEdge["class"], widthM: number, extra: Partial<StreetEdge> = {}): StreetEdge => ({
  id, layer: "town", origin: "generated", from: from.id, to: to.id, class: cls, path: [from.at, to.at], widthM, ...extra,
});

/** High Street's east end (100,0) → lane to the west bank → ford across the river → far bank. */
function withFord(): Settlement {
  const m = minimalModel();
  const sn2 = m.streetNodes["town.2.sn2"]!;
  const a = node("town.2.sn3", [145, -60], "landing");
  const b = node("town.2.sn4", [175, -60], "landing");
  m.streetNodes[a.id] = a;
  m.streetNodes[b.id] = b;
  m.streetEdges["town.2.se2"] = edge("town.2.se2", sn2, a, "lane", 4);
  m.streetEdges["town.2.se3"] = edge("town.2.se3", a, b, "path", 3, { crossing: { type: "ford", over: "base.0.wa1" } });
  return m;
}

/** Quays along the river's west bank (x = 150), with two lots fronting them. */
function withQuay(): Settlement {
  const m = minimalModel();
  const sn2 = m.streetNodes["town.2.sn2"]!;
  const s = node("town.2.sn3", [150, -100], "end");
  const j = node("town.2.sn4", [150, 0], "junction");
  const n = node("town.2.sn5", [150, 100], "end");
  for (const x of [s, j, n]) m.streetNodes[x.id] = x;
  m.streetEdges["town.2.se2"] = edge("town.2.se2", sn2, j, "street", 6);
  m.streetEdges["town.2.se3"] = edge("town.2.se3", s, j, "quay", 6, { name: "South Quay" });
  m.streetEdges["town.2.se4"] = edge("town.2.se4", j, n, "quay", 6, { name: "North Quay" });
  m.blocks["town.2.b2"] = { id: "town.2.b2", layer: "town", origin: "generated", area: { outer: [[110, -45], [146.5, -45], [146.5, 45], [110, 45]] } };
  const lot = (id: string, y0: number, y1: number, frontage: string) => ({
    id, layer: "town", origin: "generated" as const, area: { outer: [[120, y0], [146.5, y0], [146.5, y1], [120, y1]] as [number, number][] },
    block: "town.2.b2", frontage, use: "industrial", buildings: "derived" as const, density: 0.7,
  });
  m.lots["town.2.l3"] = lot("town.2.l3", 10, 40, "town.2.se4");
  m.lots["town.2.l4"] = lot("town.2.l4", -40, -10, "town.2.se3");
  return m;
}

const invs = (m: Settlement): string[] => checkInvariants(m).map((v) => `${v.invariant}: ${v.message}`);

test("a ford across a river is valid and connects the far bank (INV-05, INV-07)", () => {
  const m = withFord();
  assert.deepEqual(validate(m), []);
  assert.deepEqual(invs(m), []);
  // Without the ford the far landing is an isolated component.
  delete m.streetEdges["town.2.se3"];
  assert.ok(invs(m).some((v) => v.startsWith("INV-07")));
});

test("a ferry may cross a lake; a ford may not (INV-05 crossing type per water type)", () => {
  const ferry = withFord();
  ferry.water["base.0.wa1"]!.type = "lake";
  ferry.streetEdges["town.2.se3"]!.crossing = { type: "ferry", over: "base.0.wa1" };
  assert.deepEqual(validate(ferry), []);
  assert.deepEqual(invs(ferry), [], "ferry over a lake");
  const ford = withFord();
  ford.water["base.0.wa1"]!.type = "lake";
  const v = invs(ford);
  assert.equal(v.length, 1);
  assert.match(v[0]!, /INV-05: street edge town\.2\.se3: a ford cannot cross lake base\.0\.wa1/);
  const bridge = withFord();
  bridge.water["base.0.wa1"]!.type = "sea";
  bridge.streetEdges["town.2.se3"]!.crossing = { type: "bridge", over: "base.0.wa1" };
  for (const id of ["town.2.sn3", "town.2.sn4"]) bridge.streetNodes[id]!.type = "bridgeHead";
  assert.deepEqual(invs(bridge), [], "bridge over the sea");
  for (const id of ["town.2.sn3", "town.2.sn4"]) delete bridge.streetNodes[id]!.type;
  assert.deepEqual(invs(bridge), [], "bridge ends need not be bridgeHeads");
});

test("a crossing enters exactly crossing.over and no other water body (INV-05, INV-01)", () => {
  const m = withFord();
  m.water["base.0.wa2"] = { id: "base.0.wa2", layer: "base", origin: "generated", type: "lake", area: [{ outer: [[100, 150], [140, 150], [140, 190], [100, 190]] }] };
  m.streetEdges["town.2.se3"]!.crossing = { type: "ferry", over: "base.0.wa2" };
  assert.ok(invs(m).some((v) => /INV-05: street edge town\.2\.se3 enters water base\.0\.wa1, not its crossing\.over base\.0\.wa2/.test(v)), invs(m).join("\n"));
  m.streetEdges["town.2.se3"]!.crossing = { type: "ferry", over: "base.0.wa9" };
  assert.ok(invs(m).some((v) => /INV-01: streetEdges town\.2\.se3: crossing\.over → water base\.0\.wa9 does not exist/.test(v)), invs(m).join("\n"));
  const plain = withFord();
  delete plain.streetEdges["town.2.se3"]!.crossing;
  assert.ok(invs(plain).some((v) => /enters water base\.0\.wa1 without a crossing/.test(v)));
});

test("validator: ford width, quay crossings, rail crossings (bridge only), landing node type", () => {
  const narrow = withFord();
  narrow.streetEdges["town.2.se3"]!.widthM = 1.5;
  assert.ok(validate(narrow).some((i) => i.code === "crossing" && i.path === "/streetEdges/town.2.se3/widthM"));
  const quay = withQuay();
  quay.streetEdges["town.2.se3"]!.crossing = { type: "bridge", over: "base.0.wa1" };
  assert.ok(validate(quay).some((i) => i.code === "crossing" && i.path === "/streetEdges/town.2.se3/crossing"));
  const rail = minimalModel();
  rail.railEdges["town.2.re1"]!.crossing = { type: "ferry", over: "base.0.wa1" };
  assert.ok(validate(rail).some((i) => i.code === "enum" && i.path === "/railEdges/town.2.re1/crossing/type"));
  rail.railEdges["town.2.re1"]!.crossing = { type: "bridge", over: "base.0.wa1" };
  assert.deepEqual(validate(rail), []);
  const old = minimalModel() as unknown as { streetEdges: Record<string, Record<string, unknown>> };
  old.streetEdges["town.2.se1"]!["bridge"] = { over: "base.0.wa1" };
  assert.ok(validate(old).some((i) => i.code === "unknown-field"), "the pre-amendment `bridge` field is gone");
  const lnd = withFord();
  assert.equal(lnd.streetNodes["town.2.sn3"]!.type, "landing");
  assert.deepEqual(validate(lnd), []);
});

test("quays along a bank: lots front them, boundary contact is allowed, the interior is not", () => {
  const m = withQuay();
  assert.deepEqual(validate(m), []);
  assert.deepEqual(invs(m), [], "quays on the bank line and lots fronting them are valid");
  for (const id of ["town.2.l3", "town.2.l4"]) assert.equal(m.streetEdges[m.lots[id]!.frontage]!.class, "quay");
  const wet = withQuay();
  for (const id of ["town.2.sn3", "town.2.sn5"]) wet.streetNodes[id]!.at = [155, wet.streetNodes[id]!.at[1]];
  wet.streetEdges["town.2.se3"]!.path = [[155, -100], [150, 0]];
  wet.streetEdges["town.2.se4"]!.path = [[150, 0], [155, 100]];
  assert.ok(invs(wet).some((v) => /INV-05: street edge town\.2\.se3 enters water base\.0\.wa1 without a crossing/.test(v)));
  const far = withQuay();
  far.lots["town.2.l3"]!.area = { outer: [[110, 10], [140, 10], [140, 40], [110, 40]] };
  assert.ok(invs(far).some((v) => /INV-06: lot town\.2\.l3 does not front its street edge town\.2\.se4/.test(v)));
  const soaked = withQuay();
  soaked.lots["town.2.l3"]!.area = { outer: [[120, 10], [152, 10], [152, 40], [120, 40]] };
  assert.ok(invs(soaked).some((v) => /INV-05: lot town\.2\.l3 overlaps water/.test(v)));
});

test("scoped checks agree with full checks on crossing and quay edits", () => {
  const cases: [Settlement, string, (m: Settlement) => void][] = [
    [withFord(), "town.2.se3", (m) => (m.streetEdges["town.2.se3"]!.crossing = { type: "ford", over: "base.0.wa1" })],
    [withFord(), "base.0.wa1", (m) => (m.water["base.0.wa1"]!.type = "lake")],
    [withFord(), "town.2.se3", (m) => delete m.streetEdges["town.2.se3"]!.crossing],
    [withQuay(), "town.2.l3", (m) => (m.lots["town.2.l3"]!.area = { outer: [[120, 10], [152, 10], [152, 40], [120, 40]] })],
  ];
  for (const [m, id, mutate] of cases) {
    const before = new Set(checkInvariants(m).map(violationKey));
    const kind = id.includes(".wa") ? "water" : id.includes(".se") ? "streetEdges" : "lots";
    const b0 = entityBBox((m[kind] as Record<string, unknown>)[id]);
    mutate(m);
    const scope = { ids: [id], bbox: rectUnion(b0, entityBBox((m[kind] as Record<string, unknown>)[id])) };
    const fresh = checkInvariants(m).filter((v) => !before.has(violationKey(v)));
    const scoped = new Set(checkInvariants(m, scope).map(violationKey));
    assert.ok(fresh.length > 0 || id === "town.2.se3");
    for (const v of fresh) assert.ok(scoped.has(violationKey(v)), `${id}: scoped missed ${v.message}`);
  }
});

test("amendment 2: crossings must cross, ends stay dry, ford/ferry ends are landings, no orphan landings", () => {
  // A bridge that never touches its water.
  const dry = minimalModel();
  dry.streetEdges["town.2.se1"]!.crossing = { type: "bridge", over: "base.0.wa1" };
  assert.ok(invs(dry).some((v) => /INV-05: street edge town\.2\.se1 does not cross its crossing\.over base\.0\.wa1/.test(v)), invs(dry).join("\n"));
  // A crossing edge whose end node is in the water.
  const wet = withFord();
  wet.streetNodes["town.2.sn4"]!.at = [165, -60];
  wet.streetEdges["town.2.se3"]!.path = [[145, -60], [165, -60]];
  assert.ok(invs(wet).some((v) => /INV-05: street edge town\.2\.se3 has an end node inside water base\.0\.wa1/.test(v)), invs(wet).join("\n"));
  // A ferry ending at a junction.
  const junction = withFord();
  junction.streetEdges["town.2.se3"]!.crossing = { type: "ferry", over: "base.0.wa1" };
  junction.streetNodes["town.2.sn4"]!.type = "junction";
  assert.deepEqual(invs(junction).filter((v) => v.startsWith("INV-08")), ["INV-08: ferry edge town.2.se3 ends at street node town.2.sn4, which is not a landing"]);
  // An orphan landing.
  const orphan = minimalModel();
  orphan.streetNodes["town.2.sn1"]!.type = "landing";
  assert.deepEqual(invs(orphan), ["INV-08: landing town.2.sn1 is not the end of any ford or ferry edge"]);
  // Scoped: removing a ford orphans its landings, and changing a node's type triggers INV-08.
  const m = withFord();
  const before = entityBBox(m.streetEdges["town.2.se3"]);
  delete m.streetEdges["town.2.se3"];
  const scoped = checkInvariants(m, { ids: ["town.2.se3"], bbox: before }).map((v) => v.message);
  assert.ok(scoped.includes("landing town.2.sn3 is not the end of any ford or ferry edge"), scoped.join("\n"));
  assert.ok(scoped.includes("landing town.2.sn4 is not the end of any ford or ferry edge"));
  const n = withFord();
  n.streetNodes["town.2.sn4"]!.type = "end";
  const sc = checkInvariants(n, { ids: ["town.2.sn4"], bbox: entityBBox(n.streetNodes["town.2.sn4"]) }).map((v) => v.message);
  assert.deepEqual(sc, ["ford edge town.2.se3 ends at street node town.2.sn4, which is not a landing"]);
});
