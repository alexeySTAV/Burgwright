// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvariants, generate, listOperations, openSession, registerOperation, serialize, validate } from "@burgwright/core";
import type { OpCall, Settlement } from "@burgwright/core";
import { lcg } from "./testrng.ts";

function hamlet(seed: string, river = false): Settlement {
  const r = generate({ preset: "test-hamlet", seed, ...(river ? { params: { base: { river: true } } } : {}) });
  if (!r.ok) throw new Error(JSON.stringify(r.refusals));
  return r.model;
}
const chapelOf = (m: { landmarks: Record<string, { type: string; id: string }> } | any): string =>
  Object.values(m.landmarks as Record<string, { type: string; id: string }>).find((l) => l.type === "chapel")!.id;
/** Serialization with the revision counter blanked (undo restores everything else byte-identically). */
const bytes = (m: unknown): string => serialize({ ...(m as Settlement), revision: 0 });

test("listOperations: sorted, complete, with params and targets", () => {
  const ops = listOperations();
  const types = ops.map((o) => o.type);
  assert.deepEqual(types, [...types].sort());
  for (const t of ["landmark.add", "landmark.move", "landmark.remove", "landmark.rename", "landmark.setProtected", "settlement.rename", "street.rename"]) assert.ok(types.includes(t), t);
  assert.deepEqual(ops.find((o) => o.type === "landmark.move")!.dependents, ["lots", "water"]);
  assert.throws(() => registerOperation({ ...ops.find((o) => o.type === "street.rename")!, plan() {} } as never), TypeError);
});

test("propose never mutates; apply is atomic; undo/redo are byte-exact", () => {
  const m = hamlet("s1");
  const s = openSession(m);
  const chapel = chapelOf(s.model);
  const before = serialize(s.model);
  const p = s.propose([
    { op: "landmark.rename", params: { id: chapel, name: "St Wendreda's" } },
    { op: "settlement.rename", params: { name: "Little Hamlet" } },
  ]);
  assert.ok(p.ok, JSON.stringify(p));
  assert.equal(serialize(s.model), before, "propose did not mutate");
  if (!p.ok) return;
  assert.deepEqual(p.changes.updated, [{ kind: "landmarks", id: chapel, fields: ["name"] }]);
  assert.deepEqual(p.flagged, []);
  assert.deepEqual(p.invalidates.kinds, ["landmarks"]);
  assert.deepEqual(p.changes.settlement, ["name"]);
  assert.deepEqual(p.invalidates.settlement, ["name"]);
  const r = s.apply(p);
  assert.ok(r.ok);
  assert.equal(s.model.revision, 1);
  assert.equal(s.model.name, "Little Hamlet");
  assert.equal(s.model.landmarks[chapel]!.name, "St Wendreda's");
  assert.equal(s.model.edits.length, 2);
  assert.deepEqual(s.model.edits.map((e) => e.seq), [1, 2]);
  assert.equal(s.model.nextEditSeq, 3);
  const after = bytes(s.model);
  // stale: re-applying the same proposal
  const stale = s.apply(p);
  assert.ok(!stale.ok && stale.refusals[0]!.code === "stale-proposal");
  const u = s.undo();
  assert.ok(u.ok);
  if (u.ok) assert.deepEqual([u.proposal.changes.settlement, u.proposal.invalidates.settlement], [["name"], ["name"]]);
  assert.equal(s.model.name, m.name, "undo restores the settlement name");
  assert.equal(s.model.revision, 2, "undo increments revision");
  assert.equal(bytes(s.model), bytes(JSON.parse(before)));
  assert.equal(s.canRedo, true);
  assert.ok(s.redo().ok);
  assert.equal(bytes(s.model), after);
  assert.ok(s.undo().ok);
  const none = s.undo();
  assert.ok(!none.ok && none.refusals[0]!.code === "nothing-to-undo");
  // the input model object was never touched
  assert.equal(m.revision, 0);
  assert.equal(m.edits.length, 0);
});

test("refusals: protected removal, water, frame, unknown op, bad params, stale and foreign proposals", () => {
  const m = hamlet("s2", true);
  const s = openSession(m);
  const chapel = chapelOf(s.model);
  const water = Object.values(s.model.water)[0]!;
  const mid: [number, number] = [(water.centreline![0]![0] + water.centreline![1]![0]) / 2, (water.centreline![0]![1] + water.centreline![1]![1]) / 2];
  const p = s.propose([
    { op: "landmark.remove", params: { id: chapel } },
    { op: "landmark.add", params: { layer: "hamlet", kind: "well", at: mid } },
    { op: "nope.op", params: {} },
  ]);
  assert.ok(!p.ok);
  if (p.ok) return;
  // Param validation stops before planning: only the unknown op is reported at this stage.
  assert.deepEqual(p.refusals.map((r) => [r.code, r.opIndex]), [["unknown-op", 2]]);
  const p2 = s.propose([
    { op: "landmark.remove", params: { id: chapel } },
    { op: "landmark.add", params: { layer: "hamlet", kind: "well", at: mid } },
    { op: "landmark.move", params: { id: chapel, to: mid } },
  ]);
  assert.ok(!p2.ok);
  // Planning refusals end the proposal before invariants run (they need a fully planned draft).
  if (!p2.ok) assert.deepEqual(p2.refusals.map((r) => [r.code, r.opIndex]).sort(), [["op-specific", 1], ["protected", 0]].sort());
  const pw = s.propose([
    { op: "landmark.rename", params: { id: chapel, name: "Wet Chapel" } },
    { op: "landmark.move", params: { id: chapel, to: mid } },
  ]);
  assert.ok(!pw.ok);
  if (!pw.ok) {
    assert.deepEqual(pw.refusals.map((r) => [r.code, r.opIndex]), [["invariant-violation", 1]]);
    assert.equal(pw.refusals[0]!.invariant, "INV-05");
    assert.deepEqual(pw.refusals[0]!.entity, { kind: "landmarks", id: chapel });
  }
  const p3 = s.propose([
    { op: "landmark.move", params: { id: chapel, to: [5000, 0] } },
    { op: "landmark.rename", params: { id: "hamlet.0.m99", name: "x" } },
    { op: "settlement.rename", params: { name: "" } },
    { op: "street.rename", params: { id: 7 } },
    { op: "landmark.add", params: { layer: "ghost", kind: "well", at: [0, 0], extra: 1 } },
  ] as OpCall[]);
  assert.ok(!p3.ok);
  if (!p3.ok) {
    const got = p3.refusals.map((r) => `${r.opIndex}:${r.code}:${r.param ?? ""}`).sort();
    assert.deepEqual(got, ["0:out-of-frame:to", "1:not-found:id", "2:invalid-params:name", "3:invalid-params:id", "3:invalid-params:name", "4:invalid-params:extra", "4:not-found:layer"].sort());
  }
  // foreign proposal
  const other = openSession(m);
  const po = other.propose([{ op: "settlement.rename", params: { name: "X" } }]);
  const rf = s.apply(po);
  assert.ok(!rf.ok && rf.refusals[0]!.code === "stale-proposal");
  // stale after another apply
  const a = s.propose([{ op: "settlement.rename", params: { name: "A" } }]);
  assert.ok(s.apply([{ op: "settlement.rename", params: { name: "B" } }]).ok);
  const ra = s.apply(a);
  assert.ok(!ra.ok && ra.refusals[0]!.code === "stale-proposal");
  assert.ok(!s.propose([]).ok);
});

test("landmark.move re-points the lot reference and flags it; landmark.add creates edit ids", () => {
  const s = openSession(hamlet("s3"));
  const chapel = chapelOf(s.model);
  const lm = s.model.landmarks[chapel]!;
  const r = s.apply([{ op: "landmark.move", params: { id: chapel, to: [lm.at[0] + 300 > 390 ? lm.at[0] - 300 : lm.at[0] + 300, lm.at[1]] } }]);
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.equal(s.model.landmarks[chapel]!.lot, null);
  assert.ok(r.proposal.flagged.some((f) => f.kind === "side-effect" && f.message.includes("lot reference changed")));
  const add = s.apply([{ op: "landmark.add", params: { layer: "hamlet", kind: "well", name: "Town Well", at: [0, 0], protected: true } }]);
  assert.ok(add.ok);
  if (!add.ok) return;
  assert.deepEqual(add.proposal.changes.created, [{ kind: "landmarks", id: "e2.m1" }]);
  assert.equal(s.model.landmarks["e2.m1"]!.origin, "edit");
  assert.equal(s.model.edits[1]!.created[0], "e2.m1");
  assert.deepEqual(validate(s.model), []);
});

test("property: 20 seeds × 50 random batches keep invariants, undo is byte-exact, refusals carry code and opIndex", () => {
  const rnd = lcg(31337);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const applied = new Map<string, number>();
  const codes = new Map<string, number>();
  let undos = 0;
  let renamesSeen = 0;
  for (let si = 0; si < 20; si++) {
    const s = openSession(hamlet(`ops${si}`, si % 2 === 0));
    const original = bytes(s.model);
    const history: string[] = [original];
    for (let b = 0; b < 50; b++) {
      const lms = Object.keys(s.model.landmarks).sort();
      const edges = Object.keys(s.model.streetEdges).sort();
      const f = s.model.frame;
      const pt = (): [number, number] => [Math.round((f.minX + rnd() * (f.maxX - f.minX)) * 10) / 10, Math.round((f.minY + rnd() * (f.maxY - f.minY)) * 10) / 10];
      const gen = (): OpCall => {
        const r = rnd();
        if (r < 0.1) return { op: "settlement.rename", params: { name: rnd() < 0.8 ? `Town ${b}` : "" } };
        if (r < 0.3) return { op: "landmark.add", params: { layer: pick(["base", "hamlet", "ghost"]), kind: pick(["well", "cross", "inn"]), at: rnd() < 0.95 ? pt() : [99999, 0], ...(rnd() < 0.3 ? { protected: true } : {}) } };
        if (r < 0.45) return { op: "landmark.rename", params: { id: rnd() < 0.9 && lms.length ? pick(lms) : "hamlet.0.mzz", name: rnd() < 0.9 ? `Name ${b}` : "x".repeat(130) } };
        if (r < 0.65) return { op: "landmark.move", params: { id: lms.length ? pick(lms) : "x", to: pt() } };
        if (r < 0.75) return { op: "landmark.remove", params: { id: lms.length ? pick(lms) : "x" } };
        if (r < 0.85) return { op: "landmark.setProtected", params: { id: lms.length ? pick(lms) : "x", protected: rnd() < 0.5 } };
        if (r < 0.95) return { op: "street.rename", params: { id: pick(edges), name: `Road ${b}` } };
        return { op: rnd() < 0.5 ? "bogus.op" : "landmark.move", params: { nonsense: true } };
      };
      const batch = Array.from({ length: 1 + Math.floor(rnd() * 3) }, gen);
      const before = bytes(s.model);
      const res = s.apply(batch);
      if (!res.ok) {
        assert.ok(res.refusals.length > 0);
        for (const r of res.refusals) {
          assert.equal(typeof r.code, "string");
          assert.ok(Number.isInteger(r.opIndex) && r.opIndex! >= 0 && r.opIndex! < batch.length, JSON.stringify(r));
          codes.set(r.code, (codes.get(r.code) ?? 0) + 1);
        }
        assert.equal(bytes(s.model), before, "refused batch changed nothing");
        continue;
      }
      for (const c of batch) applied.set(c.op, (applied.get(c.op) ?? 0) + 1);
      assert.deepEqual(checkInvariants(s.model), [], `seed ${si} batch ${b}`);
      assert.deepEqual(validate(s.model), []);
      history.push(bytes(s.model));
      if (batch.some((c) => c.op === "settlement.rename") && res.proposal.changes.settlement.length > 0) renamesSeen++;
      if (rnd() < 0.3) {
        const after = bytes(s.model);
        assert.ok(s.undo().ok);
        undos++;
        assert.equal(bytes(s.model), before, "undo is byte-exact");
        assert.ok(s.redo().ok);
        assert.equal(bytes(s.model), after, "redo is byte-exact");
      }
    }
    // Unwind everything.
    for (let k = history.length - 1; k > 0; k--) {
      assert.equal(bytes(s.model), history[k]);
      assert.ok(s.undo().ok);
    }
    assert.equal(bytes(s.model), original);
    assert.equal(s.canUndo, false);
  }
  // Non-vacuous: every op type applied, every expected refusal class seen.
  for (const t of ["settlement.rename", "landmark.add", "landmark.rename", "landmark.move", "landmark.remove", "landmark.setProtected", "street.rename"]) {
    assert.ok((applied.get(t) ?? 0) >= 5, `${t} applied ${applied.get(t) ?? 0}×`);
  }
  for (const c of ["unknown-op", "invalid-params", "not-found", "protected", "out-of-frame", "op-specific", "invariant-violation"]) {
    assert.ok((codes.get(c) ?? 0) >= 1, `refusal ${c} seen ${codes.get(c) ?? 0}× (${JSON.stringify([...codes])})`);
  }
  assert.ok(undos >= 50);
  assert.ok(renamesSeen >= 5, `settlement renames applied and reported: ${renamesSeen}`);
});
