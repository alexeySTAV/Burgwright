// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { ENTITY_KINDS, ID_PREFIX, parse, registerMigration, serialize, validate } from "@burgwright/core";
import { createIdAllocator, parseIdForKind } from "../src/model/ids.ts";
import { kindOfId } from "../src/model/kinds.ts";
import { minimalModel } from "./fixtures/minimal.ts";
import { lcg } from "./testrng.ts";

test("the fixture is valid and exercises every entity kind", () => {
  const m = minimalModel();
  assert.deepEqual(validate(m), []);
  for (const k of ENTITY_KINDS) assert.ok(Object.keys(m[k]).length > 0, `fixture has ${k}`);
});

test("the id prefix table is prefix-free and every allocated id parses back to its kind", () => {
  const prefixes = Object.values(ID_PREFIX);
  for (const p of prefixes) for (const q of prefixes) if (p !== q) assert.ok(!q.startsWith(p), `${p} starts ${q}`);
  for (const kind of ENTITY_KINDS) {
    const ids = createIdAllocator("l.0");
    for (let i = 0; i < 2000; i++) {
      const id = ids.next(kind);
      assert.notEqual(parseIdForKind(id, kind), null, id);
      assert.equal(kindOfId(id), kind, id);
      for (const other of ENTITY_KINDS) if (other !== kind) assert.equal(parseIdForKind(id, other), null, `${id} as ${other}`);
    }
  }
});

test("canonical serialization: sorted keys, compact, trailing newline, -0 as 0", () => {
  const m = minimalModel();
  const s = serialize(m);
  assert.ok(s.endsWith("}\n") && !s.endsWith("\n\n"));
  assert.ok(!/\s(?=(?:[^"]*"[^"]*")*[^"]*$)/.test(s.slice(0, -1)), "no whitespace outside strings");
  assert.ok(s.startsWith('{"blocks":'), s.slice(0, 20));
  const keysInOrder = Object.keys(JSON.parse(s) as object);
  assert.deepEqual(keysInOrder, [...keysInOrder].sort());
  const neg = minimalModel();
  neg.terrain!.heights[0] = -0;
  assert.ok(serialize(neg).includes('"heights":[0,'));
  const bad = minimalModel();
  bad.terrain!.heights[0] = NaN;
  assert.throws(() => serialize(bad), TypeError);
});

test("canonical order holds for integer-like keys and __proto__ keys", () => {
  const m = minimalModel();
  m.landmarks["town.2.m1"]!.tags = JSON.parse('{"10":"a","9":"b","b":"c","__proto__":"d","A":"e"}');
  m.layers[0]!.params = { "2": 1, "10": [2, { "1": true, x: -0 }] };
  const s = serialize(m);
  assert.ok(s.includes('"tags":{"10":"a","9":"b","A":"e","__proto__":"d","b":"c"}'), s);
  assert.ok(s.includes('"params":{"10":[2,{"1":true,"x":0}],"2":1}'));
  const r = parse(s);
  assert.ok(r.ok);
  if (r.ok) assert.equal(serialize(r.model), s);
  const plain = minimalModel();
  plain.landmarks["town.2.m1"]!.tags = JSON.parse('{"__proto__":"d"}');
  assert.ok(serialize(plain).includes('"tags":{"__proto__":"d"}'));
});

test("round trip: parse(serialize(m)) deep-equals m and serialize(parse(s)) === s", () => {
  const m = minimalModel();
  const s = serialize(m);
  const r = parse(s);
  assert.equal(r.ok, true, JSON.stringify(!r.ok && r.issues));
  if (!r.ok) return;
  assert.deepEqual(r.model, m);
  assert.equal(serialize(r.model), s);
  assert.equal(r.migratedFrom, undefined);
  // key order of the input does not matter
  const reordered = JSON.stringify(reverseKeys(JSON.parse(s)));
  const r2 = parse(reordered);
  assert.ok(r2.ok);
  if (r2.ok) assert.equal(serialize(r2.model), s);
});

function reverseKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(reverseKeys);
  if (v !== null && typeof v === "object") {
    return Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reverseKeys((v as Record<string, unknown>)[k])]));
  }
  return v;
}

test("synthetic v0 migrates; v2 is refused with schema-too-new; missing migration is reported", () => {
  const v1 = JSON.parse(serialize(minimalModel())) as Record<string, unknown>;
  const v0: Record<string, unknown> = { ...v1, schemaVersion: 0, editLog: v1["edits"] };
  delete v0["edits"];
  delete v0["nextEditSeq"];
  const before = parse(JSON.stringify(v0));
  assert.equal(before.ok, false);
  if (!before.ok) assert.equal(before.issues[0]!.code, "no-migration");
  registerMigration(0, (j) => {
    const o = { ...(j as Record<string, unknown>) };
    o["edits"] = o["editLog"];
    delete o["editLog"];
    const edits = o["edits"] as { seq: number }[];
    o["nextEditSeq"] = edits.reduce((mx, e) => Math.max(mx, e.seq), 0) + 1;
    o["schemaVersion"] = 1;
    return o as never;
  });
  assert.throws(() => registerMigration(0, (j) => j), TypeError);
  assert.throws(() => registerMigration(1, (j) => j), TypeError);
  const r = parse(JSON.stringify(v0));
  assert.equal(r.ok, true, JSON.stringify(!r.ok && r.issues));
  if (r.ok) {
    assert.equal(r.migratedFrom, 0);
    assert.deepEqual(r.model, minimalModel());
  }
  const v2 = parse(JSON.stringify({ ...v1, schemaVersion: 2 }));
  assert.equal(v2.ok, false);
  if (!v2.ok) {
    assert.equal(v2.issues[0]!.code, "schema-too-new");
    assert.match(v2.issues[0]!.message, /schemaVersion 2.*\(1\)/);
  }
});

test("hostile input is rejected with issues and never throws", () => {
  const cases: [string, string, string][] = [];
  const add = (name: string, mutate: (m: Record<string, any>) => void, code: string): void => {
    const m = JSON.parse(serialize(minimalModel())) as Record<string, any>;
    mutate(m);
    cases.push([name, JSON.stringify(m), code]);
  };
  add("huge name", (m) => (m["name"] = "x".repeat(1_000_000)), "too-long");
  add("huge tag", (m) => (m["landmarks"]["town.2.m1"].tags.dedication = "y".repeat(300)), "too-long");
  {
    // Deep nesting is built as text: JSON.stringify of a 10 000-deep array overflows Node 22's stack.
    const n = 10_000;
    const m = JSON.parse(serialize(minimalModel())) as Record<string, any>;
    m["layers"][0].params = "__DEEP__";
    cases.push(["deep params", JSON.stringify(m).replace('"__DEEP__"', "[".repeat(n) + "1" + "]".repeat(n)), "too-deep"]);
  }
  add("unknown field", (m) => (m["lots"]["town.2.l1"].colour = "red"), "unknown-field");
  add("null optional", (m) => (m["lots"]["town.2.l1"].storeys = null), "type");
  add("off-grid coordinate", (m) => (m["streetNodes"]["town.2.sn1"].at = [-100.05, 0]), "not-quantized");
  add("id mismatch", (m) => (m["lots"]["town.2.l1"].id = "town.2.l9"), "id-mismatch");
  add("wrong kind prefix", (m) => {
    m["lots"]["town.2.m9"] = { ...m["lots"]["town.2.l1"], id: "town.2.m9" };
  }, "bad-id");
  add("wall-prefixed water id", (m) => {
    m["water"]["base.0.wl3"] = { ...m["water"]["base.0.wa1"], id: "base.0.wl3" };
  }, "bad-id");
  add("old water prefix", (m) => {
    m["water"]["base.0.w1"] = { ...m["water"]["base.0.wa1"], id: "base.0.w1" };
  }, "bad-id");
  add("stale generation", (m) => {
    m["lots"]["town.1.l1"] = { ...m["lots"]["town.2.l1"], id: "town.1.l1" };
  }, "id-generation");
  add("unknown layer", (m) => (m["lots"]["town.2.l1"].layer = "nope"), "unknown-layer");
  add("frame too big", (m) => (m["frame"] = { minX: -13000, minY: 0, maxX: 13000, maxY: 10 }), "frame");
  add("edits unsorted", (m) => (m["edits"] = [m["edits"][0], m["edits"][0]]), "order");
  add("duplicate layer", (m) => m["layers"].push({ ...m["layers"][0] }), "duplicate");
  add("terrain size", (m) => m["terrain"].heights.pop(), "terrain-size");
  add("bad enum", (m) => (m["streetEdges"]["town.2.se1"].class = "motorway"), "enum");
  add("protected false", (m) => (m["landmarks"]["town.2.m1"].protected = false), "value");
  add("proto key", (m) => (m["lots"] = JSON.parse('{"__proto__":{"x":1}}')), "bad-id");
  for (const [name, text, code] of cases) {
    let r;
    assert.doesNotThrow(() => (r = parse(text)), name);
    const res = r as unknown as ReturnType<typeof parse>;
    assert.equal(res.ok, false, name);
    if (!res.ok) assert.ok(res.issues.some((i) => i.code === code), `${name}: ${JSON.stringify(res.issues.slice(0, 3))}`);
  }
  // Raw text attacks.
  for (const text of ["", "{", "[]", "null", "1e999", "[".repeat(200_000) + "]".repeat(200_000), '{"format":"burgwright.settlement","schemaVersion":"1"}']) {
    let r;
    assert.doesNotThrow(() => (r = parse(text)));
    assert.equal((r as unknown as { ok: boolean }).ok, false);
  }
  // NaN and non-JSON values handed to validate directly.
  const m = minimalModel() as unknown as Record<string, any>;
  m["streetEdges"]["town.2.se1"].widthM = NaN;
  m["lots"]["town.2.l1"].density = Infinity;
  m["layers"][0].params = { f: () => 1 };
  const issues = validate(m);
  assert.ok(issues.some((i) => i.code === "not-finite" && i.path === "/streetEdges/town.2.se1/widthM"));
  assert.ok(issues.some((i) => i.path === "/lots/town.2.l1/density"));
  assert.ok(issues.some((i) => i.path === "/layers/0/params/f"));
  for (const x of [undefined, null, 42, "s", [], new Map()]) assert.doesNotThrow(() => validate(x));
});

test("issue output is bounded", () => {
  const m = minimalModel() as unknown as Record<string, any>;
  for (let i = 1; i < 5000; i++) m["lots"][`town.2.l${(i + 100).toString(36)}`] = { bogus: true };
  const issues = validate(m);
  assert.ok(issues.length <= 1001);
  assert.equal(issues.at(-1)!.code, "too-many-issues");
});

test("fuzz: random corruption never throws", () => {
  const rnd = lcg(99);
  const base = JSON.parse(serialize(minimalModel())) as unknown;
  const junk = [null, -0, 1e308, "", "x", [], {}, true, [1], { a: 1 }, 0.05, -1, "base", "town.2.l1"];
  let rejected = 0;
  for (let i = 0; i < 2000; i++) {
    const m = structuredClone(base) as Record<string, unknown>;
    // walk to a random node and replace it
    let node: any = m;
    for (let d = 0; d < 6; d++) {
      const keys = Object.keys(node);
      if (keys.length === 0) break;
      const k = keys[Math.floor(rnd() * keys.length)]!;
      if (d === 5 || typeof node[k] !== "object" || node[k] === null || rnd() < 0.25) {
        node[k] = junk[Math.floor(rnd() * junk.length)];
        break;
      }
      node = node[k];
    }
    assert.doesNotThrow(() => parse(JSON.stringify(m)));
    const r = parse(JSON.stringify(m));
    if (!r.ok) rejected++;
  }
  assert.ok(rejected > 1000, `most corruptions are caught (${rejected})`);
});
