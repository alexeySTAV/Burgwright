// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvariants, createRegistries, generate, openSession, serialize, StrategyError, validate } from "@burgwright/core";
import type { Flag, Settlement } from "@burgwright/core";
import { registerBuiltins } from "../src/builtin.ts";
import { addPreset, addStrategy } from "../src/registry.ts";
import { testDemolisher } from "../src/strategies/test-demolisher.ts";
import { canonicalJson } from "../src/model/canonical.ts";

function hamlet(seed: string, river = false): Settlement {
  const r = generate({ preset: "test-hamlet", seed, ...(river ? { params: { base: { river: true } } } : {}) });
  if (!r.ok) throw new Error(JSON.stringify(r.refusals));
  return r.model;
}
const bytes = (m: unknown): string => serialize({ ...(m as Settlement), revision: 0 });
/** Canonical bytes of every base-layer entity and the terrain. */
function baseBytes(m: Settlement): string {
  const out: Record<string, unknown> = { terrain: m.terrain };
  for (const k of ["water", "streetNodes", "streetEdges", "lots", "landmarks"] as const) {
    out[k] = Object.fromEntries(Object.entries(m[k]).filter(([, e]) => e.layer === "base"));
  }
  return canonicalJson(out);
}
const editFlags = (fs: Flag[]): Flag[] => fs.filter((f) => f.kind === "edit-replayed" || f.kind === "edit-rebound" || f.kind === "edit-lost");

test("(c) edits on edit-created entities replay with their original ids", () => {
  for (const seed of ["s1", "s2", "s3"]) {
    const s = openSession(hamlet(seed, true));
    assert.ok(s.apply([{ op: "landmark.add", params: { layer: "hamlet", kind: "well", name: "Town Well", at: [-390, -390] } }]).ok);
    assert.ok(s.apply([{ op: "landmark.rename", params: { id: "e1.m1", name: "Old Well" } }]).ok);
    assert.ok(s.apply([{ op: "landmark.move", params: { id: "e1.m1", to: [-385, -390] } }]).ok);
    assert.ok(s.apply([{ op: "landmark.setProtected", params: { id: "e1.m1", protected: true } }]).ok);
    const r = s.apply([{ op: "layer.regenerate", params: { layer: "hamlet" } }]);
    assert.ok(r.ok, JSON.stringify(r));
    if (!r.ok) return;
    const flags = editFlags(r.proposal.flagged);
    assert.deepEqual(flags.map((f) => [f.edit!.seq, f.kind]), [[1, "edit-replayed"], [2, "edit-replayed"], [3, "edit-replayed"], [4, "edit-replayed"]]);
    const well = s.model.landmarks["e1.m1"]!;
    assert.deepEqual([well.name, well.at, well.protected, well.origin], ["Old Well", [-385, -390], true, "edit"]);
    assert.equal(s.model.layers[1]!.generation, 1);
    assert.ok(Object.keys(s.model.lots).every((id) => id.startsWith("hamlet.1.")));
    assert.deepEqual(s.model.edits.map((e) => e.seq), [1, 2, 3, 4]);
  }
});

test("(b) regenerating with a different seed classifies every edit exactly once; (d) base bytes unchanged", () => {
  const seen = { replayed: 0, rebound: 0, lost: 0 };
  for (let k = 0; k < 15; k++) {
    const m = hamlet(`rg${k}`, k % 2 === 0);
    const s = openSession(m);
    const chapel = Object.values(s.model.landmarks).find((l) => l.type === "chapel")!;
    const edge = Object.keys(s.model.streetEdges).sort()[0]!;
    assert.ok(s.apply([
      { op: "landmark.rename", params: { id: chapel.id, name: "St Botolph" } },
      { op: "landmark.move", params: { id: chapel.id, to: [chapel.at[0] + 2, chapel.at[1]] } },
      { op: "landmark.add", params: { layer: "hamlet", kind: "cross", name: "Market Cross", at: [395, 395] } },
      { op: "street.rename", params: { id: edge, name: "Mill Lane" } },
    ]).ok);
    const base = baseBytes(s.model as Settlement);
    const r = s.apply([{ op: "layer.regenerate", params: { layer: "hamlet", seed: `new${k}` } }]);
    assert.ok(r.ok, JSON.stringify(r));
    if (!r.ok) continue;
    const flags = editFlags(r.proposal.flagged);
    assert.deepEqual(flags.map((f) => f.edit!.seq), [1, 2, 3, 4], "one flag per edit, in seq order");
    for (const f of flags) seen[f.kind.slice(5) as keyof typeof seen]++;
    const lost = flags.filter((f) => f.kind === "edit-lost").map((f) => f.edit!.seq);
    assert.deepEqual(s.model.edits.map((e) => e.seq), [1, 2, 3, 4].filter((q) => !lost.includes(q)), "lost edits leave the log");
    for (const f of flags.filter((x) => x.kind === "edit-lost")) assert.match(f.message, /lost: \S+/);
    // Rebound records point at live entities of the new generation.
    for (const e of s.model.edits) for (const t of e.targets) assert.ok(s.model[t.locator.kind][t.id] !== undefined, `${e.seq} → ${t.id}`);
    assert.equal(baseBytes(s.model as Settlement), base, "(d) base layer untouched");
    assert.equal(s.model.layers[1]!.seed, `new${k}`);
    assert.deepEqual(checkInvariants(s.model), []);
    assert.deepEqual(validate(s.model), []);
    assert.equal(s.model.landmarks["e3.m1"]?.name, "Market Cross", "(c) edit-created landmark keeps its id");
  }
  assert.ok(seen.replayed >= 15 && seen.rebound + seen.lost >= 15, JSON.stringify(seen));
  assert.ok(seen.lost >= 1, `lost exercised: ${JSON.stringify(seen)}`);
});

test("(e) refused when the target or a layer above it is locked", () => {
  const s = openSession(hamlet("s4"));
  assert.ok(s.apply([{ op: "layer.setLocked", params: { layer: "hamlet", locked: true } }]).ok);
  for (const layer of ["hamlet", "base"]) {
    const p = s.propose([{ op: "layer.regenerate", params: { layer } }]);
    assert.ok(!p.ok);
    if (!p.ok) {
      assert.equal(p.refusals[0]!.code, "locked");
      assert.match(p.refusals[0]!.message, /"hamlet"/);
      assert.equal(p.refusals[0]!.opIndex, 0);
    }
  }
  assert.equal(s.model.edits.length, 0, "layer.setLocked is not an edit");
  assert.ok(s.apply([{ op: "layer.setLocked", params: { layer: "hamlet", locked: false } }]).ok);
  assert.ok(s.apply([{ op: "layer.regenerate", params: { layer: "base" } }]).ok);
});

test("(f) undo of a regenerate restores the byte-identical model and edit log; redo re-applies", () => {
  const s = openSession(hamlet("s5", true));
  const chapel = Object.values(s.model.landmarks)[0]!;
  assert.ok(s.apply([{ op: "landmark.rename", params: { id: chapel.id, name: "X" } }, { op: "landmark.add", params: { layer: "hamlet", kind: "well", at: [390, 390] } }]).ok);
  const before = bytes(s.model);
  const r = s.apply([{ op: "layer.regenerate", params: { layer: "base", seed: "zz" } }]);
  assert.ok(r.ok, JSON.stringify(r));
  const after = bytes(s.model);
  assert.notEqual(after, before);
  assert.ok(s.undo().ok);
  assert.equal(bytes(s.model), before);
  assert.ok(s.redo().ok);
  assert.equal(bytes(s.model), after);
});

test("regenerating restores entities a cascaded layer had demolished, and params/strategy errors refuse", () => {
  const reg = registerBuiltins(createRegistries());
  addStrategy(reg, testDemolisher);
  addPreset(reg, { id: "dem", summary: "", frame: { minX: -400, minY: -400, maxX: 400, maxY: 400 }, layers: [
    { id: "base", kind: "base", strategy: "base.empty", params: {} },
    { id: "hamlet", kind: "village", strategy: "test.hamlet", params: {} },
    { id: "rail", kind: "test", strategy: "test.demolisher", params: { kind: "lots", count: 2 } },
  ] });
  const g = generate({ preset: "dem", seed: "s6" }, { registries: reg });
  assert.ok(g.ok);
  if (!g.ok) return;
  const s = openSession(g.model, { registries: reg });
  const r = s.apply([{ op: "layer.regenerate", params: { layer: "rail", params: { kind: "lots", count: 0 } } }]);
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.equal(r.proposal.changes.restored.length, 2);
  assert.equal(r.proposal.flagged.filter((f) => f.kind === "restored").length, 2);
  assert.ok(Object.values(s.model.lots).every((l) => l.demolishedBy === undefined));
  const bad = s.propose([{ op: "layer.regenerate", params: { layer: "rail", params: { kind: "nope" } } }]);
  assert.ok(!bad.ok && bad.refusals[0]!.code === "invalid-params");
  const prot = s.propose([{ op: "layer.regenerate", params: { layer: "rail", params: { protectedOnly: true } } }]);
  assert.ok(!prot.ok && prot.refusals[0]!.code === "strategy-failed" && /protected-demolition/.test(prot.refusals[0]!.message));
});

test("(a) no new seed over unchanged lower layers: same layout under new ids, every edit replayed", () => {
  // Generation is part of ids, not of streams (amendment 1 C1).
  const norm = (m: Settlement): string => {
    const { edits: _e, layers: _l, revision: _r, nextEditSeq: _n, ...rest } = m;
    void _e; void _l; void _r; void _n;
    return canonicalJson(rest).replace(/(hamlet|base)\.\d+\./g, "$1.G.");
  };
  let edits = 0;
  for (const seed of ["s1", "s2", "s3", "s4", "s5", "s6"]) {
    const s = openSession(hamlet(seed, seed !== "s3"));
    const chapel = Object.values(s.model.landmarks).find((l) => l.type === "chapel")!;
    const edges = Object.keys(s.model.streetEdges).sort();
    assert.ok(s.apply([
      { op: "landmark.rename", params: { id: chapel.id, name: "St Botolph" } },
      { op: "landmark.move", params: { id: chapel.id, to: [chapel.at[0] + 2, chapel.at[1] + 1] } },
      { op: "street.rename", params: { id: edges[0]!, name: "Mill Lane" } },
      { op: "landmark.add", params: { layer: "hamlet", kind: "well", at: [-390, 390] } },
    ]).ok);
    assert.ok(s.apply([{ op: "street.rename", params: { id: edges[1]!, name: "" } }]).ok);
    assert.ok(s.apply([{ op: "landmark.rename", params: { id: chapel.id, name: "St Guthlac" } }]).ok);
    const before = norm(s.model as Settlement);
    for (const layer of ["hamlet", "base"]) {
      const r = s.apply([{ op: "layer.regenerate", params: { layer } }]);
      assert.ok(r.ok, JSON.stringify(r));
      if (!r.ok) continue;
      const flags = editFlags(r.proposal.flagged);
      assert.equal(flags.length, 6);
      assert.ok(flags.every((f) => f.kind === "edit-replayed"), `${seed}/${layer}: ${flags.map((f) => f.message).join("; ")}`);
      edits += flags.length;
      assert.equal(norm(s.model as Settlement), before, `${seed}/${layer}: same layout and edits apart from generation`);
      // ids changed; every surviving record now names live entities of the new generation
      assert.equal(s.model.landmarks[chapel.id], undefined);
      for (const e of s.model.edits) for (const t of e.targets) assert.ok(s.model[t.locator.kind][t.id] !== undefined, `${e.seq} → ${t.id}`);
    }
    assert.equal(s.model.layers[1]!.generation, 2);
  }
  assert.ok(edits >= 60);
});

test("a strategy may refuse: generate and layer.regenerate both report strategy-failed (amendment 3 C5)", () => {
  // Test-only strategy: refuses when asked to, otherwise produces a well.
  const reg = registerBuiltins(createRegistries());
  addStrategy(reg, {
    id: "test.refuser", version: 1, kind: "test",
    params: { refuse: { type: "boolean", optional: true, doc: "refuse" } },
    generate: (ctx) => (ctx.layer.params as { refuse?: boolean }).refuse === true
      ? { refuse: { message: "cannot place the confluence after 8 retries" } }
      : { entities: { landmarks: [{ id: ctx.ids.next("landmarks"), layer: ctx.layer.id, origin: "generated", type: "well", at: [0, 0], lot: null }] }, demolish: [] },
  });
  addPreset(reg, { id: "refusing", summary: "", frame: { minX: -100, minY: -100, maxX: 100, maxY: 100 }, layers: [
    { id: "base", kind: "base", strategy: "base.empty", params: {} },
    { id: "top", kind: "test", strategy: "test.refuser", params: {} },
  ] });
  const refused = generate({ preset: "refusing", seed: "x", params: { top: { refuse: true } } }, { registries: reg });
  assert.deepEqual(refused, { ok: false, refusals: [{ code: "strategy-failed", message: "test.refuser: cannot place the confluence after 8 retries" }] });
  const g = generate({ preset: "refusing", seed: "x" }, { registries: reg });
  assert.ok(g.ok);
  if (!g.ok) return;
  const s = openSession(g.model, { registries: reg });
  const before = serialize(s.model);
  const p = s.propose([{ op: "layer.regenerate", params: { layer: "top", params: { refuse: true } } }]);
  assert.deepEqual(p, { ok: false, refusals: [{ code: "strategy-failed", message: "test.refuser: cannot place the confluence after 8 retries", opIndex: 0 }] });
  const a = s.apply([{ op: "layer.regenerate", params: { layer: "base" } }, { op: "layer.regenerate", params: { layer: "top", params: { refuse: true } } }]);
  assert.ok(!a.ok);
  assert.equal(serialize(s.model), before, "session untouched");
  assert.equal(s.canUndo, false);
  // A malformed refusal is still a programmer error.
  addStrategy(reg, { id: "test.badRefuser", version: 1, kind: "test", params: {}, generate: () => ({ refuse: { message: "" } }) });
  addPreset(reg, { id: "bad-refusal", summary: "", frame: { minX: -100, minY: -100, maxX: 100, maxY: 100 }, layers: [{ id: "top", kind: "test", strategy: "test.badRefuser", params: {} }] });
  assert.throws(() => generate({ preset: "bad-refusal", seed: "x" }, { registries: reg }), (e: unknown) => e instanceof StrategyError && e.code === "bad-output");
});
