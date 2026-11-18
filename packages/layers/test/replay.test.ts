// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 build Step 14 / §13 behavioural: edits on an M2 town survive a no-new-seed regenerate as
// `replayed`; a reseed rebinds sensibly (a renamed church stays with the nearest church) or names
// the edit as lost — never silently.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate, openSession } from "@burgwright/core";
import type { Json, OpCall, Settlement } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";

const reg = fullRegistries();

function town(preset: string, seed: string): Settlement {
  const r = generate({ preset, seed }, { registries: reg });
  assert.ok(r.ok);
  if (!r.ok) throw new Error("unreachable");
  return r.model;
}

for (const [preset, layer] of [["town", "town"], ["village", "village"], ["ward-town", "town"]] as const) {
  test(`${preset}: edits replay on a same-seed regenerate and rebind or are named lost on a reseed`, () => {
    const m = town(preset, "s1");
    const church = Object.values(m.landmarks).find((l) => l.type === "church" || l.type === "cathedral")!;
    const other = Object.values(m.landmarks).find((l) => l.id !== church.id)!;
    const street = Object.values(m.streetEdges).filter((e) => e.class === "street" || e.class === "lane").sort((a, b) => (a.id < b.id ? -1 : 1))[3]!;
    const s = openSession(m, { registries: reg });
    const batch: OpCall[] = [
      { op: "landmark.rename", params: { id: church.id, name: "St Alexey's" } },
      { op: "landmark.move", params: { id: other.id, to: [other.at[0] + 3, other.at[1] - 2] as Json } },
      { op: "street.rename", params: { id: street.id, name: "Cartwright Lane" } },
      { op: "landmark.add", params: { layer, kind: "well", name: "New Well", at: [church.at[0] + 15, church.at[1]] as Json } },
    ];
    const a = s.apply(batch);
    assert.ok(a.ok, JSON.stringify(!a.ok && a.refusals));
    // Same seed: everything replays.
    const same = s.apply([{ op: "layer.regenerate", params: { layer } }]);
    assert.ok(same.ok, JSON.stringify(!same.ok && same.refusals));
    if (!same.ok) return;
    const kinds = same.proposal.flagged.filter((f) => f.kind.startsWith("edit-")).map((f) => f.kind);
    assert.equal(kinds.length, 4, "one flag per edit");
    assert.ok(kinds.every((k) => k === "edit-replayed"), JSON.stringify(kinds));
    assert.ok(Object.values(s.model.landmarks).some((l) => l.name === "St Alexey's"));
    // New seed: each edit is replayed, rebound or lost — one flag each; the church name follows a church.
    const re = s.apply([{ op: "layer.regenerate", params: { layer, seed: "other" } }]);
    assert.ok(re.ok, JSON.stringify(!re.ok && re.refusals));
    if (!re.ok) return;
    const flags = re.proposal.flagged.filter((f) => f.kind.startsWith("edit-"));
    assert.equal(flags.length, 4);
    const renamed = Object.values(s.model.landmarks).find((l) => l.name === "St Alexey's");
    if (renamed !== undefined) assert.ok(renamed.type === "church" || renamed.type === "cathedral", "rebound to a church");
    else assert.ok(flags.some((f) => f.kind === "edit-lost"), "a lost rename is named");
    assert.ok(Object.values(s.model.landmarks).some((l) => l.name === "New Well"), "edit-created landmarks keep their identity");
  });
}
