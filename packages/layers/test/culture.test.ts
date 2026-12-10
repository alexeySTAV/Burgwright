// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 17a: culture profiles. western-european reproduces the pre-profile output byte-for-byte
// (hashes recorded before the refactor, seed s1); an unknown culture is refused naming the known ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { generate } from "@burgwright/core";
import { fullRegistries } from "./helpers.ts";
import { M2_PRESETS } from "../src/presets.ts";
import { cultureIds, cultureProfile, planSettlement } from "../src/index.ts";

// river-town re-pinned in 17b, again in 18a (river islands removed).
// walled-town, city re-pinned in 17b2 (main-street spines).
// all organic town/city presets re-pinned in 17c3 (wealth re-plots lots after selection).
// confluence-town, city re-pinned in 17e (secondary markets).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in 17f (civic buildings), again in 17f attempt 2 (rich-lot ordering),
// all organic town/city presets in 17f4 (re-plot unions replaced by a band-clipped hull),
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31b2d (reach rule out of the first cap-back round and the far-land cut; join area tolerance 4 m2; cut pieces snapped to the plot); city pin stale.
// port-town re-pinned in Step 31b2f (quay-block strips run to the quay; link edges of a quay chain are no quay).
// all organic town/city presets re-pinned in 19b2 (stub budget). Again in 18b2 (served streets and bridges; approach tags on town edges), river presets and city in 19a (demand-driven crossings). walled-town, port-town, city in 19b3 (infill lots).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 22 (toPc despikes every hole at the default threshold; Amendment 12).
// port-town and city re-pinned in Step 22b (the fixed vendored polygon-clipping build; Amendment 14).
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 33h (frontage cuts from several anchors per side; yards pick the nearest district).
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 33a (square cut ends; Amendment 28).
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 29c2 (per-slot households, planned wide plots, replot retired); the city pin is stale until the orchestrator runs _29c1h.ts city.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 32b (strip floor, thin-strip merge, one-row strips; Amendment 27); city pin stale until _29c1h.ts city is run.
// walled-town, river-town, city re-pinned in Step 30k3 (unsplit oversize cells are cut past the strip floor; a shanty path never splits a crossing).
// port-town re-pinned in Step 29e (wharf mix, through plots with a `back` tag, customhouse on the quay); the other presets are unchanged.
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 23d (re-plotting and infill share cut vertices; yards not pulled back; Amendment 12).
// walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28l (hook-free cut ends, quay links, far quay link).
// all but m2-smoke re-pinned in Step 23e1 (freed block land goes to neighbours or gardens; blocks cut to their lots; Amendment 12).
// walled-town, river-town, confluence-town, port-town, city re-pinned in Step 23i (yards drop hair-thin arms).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 23j
// (re-plot keeps base lots over slivers; pinched strips keep their street part; unionValid leaves gaps between pieces open).
// city re-pinned in Step 23n (radials grown through the streets they meet; unpinch ignores keyhole loops).
// walled-town, port-town, city re-pinned in Step 23p (a touch at an inner vertex counts as a crossing in grow(); insertSplitting starts/ends at a hit within 1 m of a bare end).
// All presets but m2-smoke re-pinned in Step 23s (a free piece or merged lot drops a hair-thin wedge over 1 m² when despiked).
// walled-town, river-town, confluence-town, city re-pinned in Step 23v (duplicate `perimeter` in lots.ts had disabled Step 23i under Bun since 23s).
// walled-town, port-town, city re-pinned in Step 26c (tight wall round the core outline; intra-mural gardens, Amendment 19).
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31a (relative rank thresholds, restored household table, LV_RING_V 0.6); city pin stale until _29c1h.ts city is run.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 30g (junction normals revalidated after each ownership rerun; rounding area drift capped per vertex; RANK1_V 0.615); city pin stale until _29c1h.ts city is run.
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28e2 (organic.streets is land-first; Amendment 20).
// walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28e3c (ribbon arms stop at water, Step 28e3b; final lot/block repair pass).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28e5a (wealth re-plot re-cuts land-first strip plots by chord).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28e5b (rich frontage re-cut REPLOT_RICH_WIDEN wider for courtyard lots).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28e5c2b (ribbons [10,14]x[40,56]; street junctions at lane/quay crossings; plaza ring keeps a link to a wide street).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28o (block conservation: crescent blocks keep plots, wall-touched lots are trimmed not dropped, green districts for yards).
// port-town re-pinned in Step 28o2 (edge paths drop 0.1 m hooks at nodes).
// all organic town/city presets re-pinned in Step 28j (secondary markets fall back to free lots when there are fewer gate sites than markets; a lot fronts the edge it borders most).
// walled-town, city re-pinned in Step 28p (castle ring lane only for a central citadel or one with no street within 20 m).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28q (sound footprints: Shape rule, bestFit; unbuildable lots merge or become gardens).
// hamlet, village, river-village, town, walled-town re-pinned in Step 28r (tracks need a farm-lot destination; cross/well clear of buildings).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 28q3 (28q2's `unbuildable` lot tag; a quay chain across a basin links round it).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 29b4 (footprint closing 60 m: no outline notch wider than the hole limit; no-frontage block yard is an unbuildable garden).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 29b6 (thin remainder slivers join their strip plot before quantize).
// town, walled-town, river-town, confluence-town, port-town, city re-pinned in Step 30b2 (attractor sites, secondary-market reserves, claims, role tags).
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 30c1 (provisional closest calibration set); city pinned by the orchestrator.
// walled-town, port-town re-pinned in Step 29g (field mains gated, route/main overlap); city pinned by the orchestrator.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 30j1 (compact-lot guards, depth-cap back to yards, rectangle fallback footprints); city pin stale until _29c1h.ts city is run.
// port-town re-pinned in Step 30k (a quay's link to its street is a street edge, not a quay edge); the other presets are unchanged.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31a3 (rich-slot mix draws merchants and inns); city pin stale until _29c1h.ts city is run.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31b (weighted depth ownership, rank depth caps, research widths, LOT_DIMS.core); city pin stale until _29c1h.ts city is run.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31a4 (RICH_SLOT_PCT 0.25, mix 60/35/5); city pin stale.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 32a (plaza 0.9 P exact area, MARKET_ROW_M 50); city pin stale.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 32b1 (market-ring corners: plaza plots run full depth, MARKET_CORNER_M); city pin stale.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 32b2 (mains spacing, ring-lane merge, plaza apex remnants); city pin stale.
// walled-town, river-town, confluence-town, port-town re-pinned in Step 32c (castle area, esplanade, 100-250 m central plaza; secondary markets per Amendment 27; 30k4 derive fallback); town unchanged; city pin stale.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31b2h (frontage thresholds sampled every 2 m); city pin stale.
// walled-town, river-town, confluence-town, port-town re-pinned in Step 32c1 (secondary-market area drawn from 600-3 000 m2, median 1 500); town unchanged (no secondary market); city pin stale.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 33f (corner tags follow the final plots, retagCorners); city pin stale.
// port-town re-pinned in Step 31b2i (remainder mega-lot cap, through plots need 150 m2 / hull 0.7 / under 700 m2, hair-thin plots go to the cap-back pass); others unchanged.
// town, walled-town, river-town, confluence-town, port-town re-pinned in Step 31d (`backcourt=1` lot tag, back ranges); city pin stale.
const BEFORE: Record<string, string> = {
  "m2-smoke": "2073d7113a6208a3",
  "hamlet": "2cf453f9c6f00bf1",
  "village": "dc3e997fdda507c4",
  "river-village": "66966ed862d8fdab",
  "town": "728369f601565747",
  "walled-town": "0b45f8a7cd5ac4c1",
  "river-town": "7afb8a8f17922702",
  "confluence-town": "af93ef03358f06bc",
  "port-town": "5a7c9bc9069f88f7",
  "city": "0a6cde1d80e0f3c8",
};

const hash = (preset: string, params?: object): string => {
  const r = generate({ preset, seed: "s1", ...(params !== undefined ? { params: params as never } : {}) }, { registries: fullRegistries() });
  assert.equal(r.ok, true, preset);
  return r.ok ? createHash("sha256").update(JSON.stringify(r.model)).digest("hex").slice(0, 16) : "";
};

test("every preset's output hash is unchanged by the culture refactor", () => {
  assert.deepEqual(M2_PRESETS.map((p) => p.id).sort(), Object.keys(BEFORE).sort());
  const now = Object.fromEntries(M2_PRESETS.map((p) => [p.id, hash(p.id)]));
  assert.deepEqual(now, BEFORE);
});

test("naming culture explicitly equals the default; landmarks of each kind are exercised", () => {
  const lm = (params?: object): string => {
    const g = generate({ preset: "town", seed: "s1", ...(params !== undefined ? { params: params as never } : {}) }, { registries: fullRegistries() });
    assert.ok(g.ok);
    return g.ok ? JSON.stringify(g.model.landmarks) : "";
  };
  // The explicit id is echoed in the layer params, but landmarks (types, names, places) are identical.
  assert.equal(lm({ town: { population: 4000, walls: "none", culture: "western-european" } }), lm({ town: { population: 4000, walls: "none" } }));
  const r = generate({ preset: "city", seed: "s1" }, { registries: fullRegistries() });
  assert.ok(r.ok);
  if (!r.ok) return;
  const types = new Set(Object.values(r.model.landmarks).map((l) => l.type));
  for (const t of ["market", "church", "cathedral"]) assert.ok(types.has(t), `landmark ${t} exercised`);
});

test("registry: sorted ids, lookup, unknown refused with the known ids", () => {
  assert.deepEqual(cultureIds(), [...cultureIds()].sort());
  assert.equal(cultureProfile("western-european")?.worship.village.type, "church");
  assert.equal(cultureProfile("nope"), undefined);
  for (const [preset, layer] of [["village", "village"], ["town", "town"]] as const) {
    const r = generate({ preset, seed: "s1", params: { [layer]: { population: preset === "village" ? 300 : 4000, culture: "nope" } } }, { registries: fullRegistries() });
    assert.equal(r.ok, false, preset);
    assert.match(JSON.stringify(!r.ok && r.refusals), /invalid-params.*nope.*western-european/, preset);
  }
});

test("planner routes culture, capital and mint; mint defaults to capital; unknown culture refused", () => {
  const ok = planSettlement({ seed: "x", population: 4000, culture: "western-european", capital: true });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual([ok.input.params!["town"]!["culture" as never], ok.input.params!["town"]!["capital" as never], ok.input.params!["town"]!["mint" as never]], ["western-european", true, true]);
  const v = planSettlement({ seed: "x", population: 300, capital: true, mint: false });
  assert.ok(v.ok);
  if (v.ok) assert.deepEqual([v.input.params!["village"]!["capital" as never], v.input.params!["village"]!["mint" as never]], [true, false]);
  const bad = planSettlement({ seed: "x", population: 4000, culture: "nope" });
  assert.equal(bad.ok, false);
  assert.match(JSON.stringify(!bad.ok && bad.refusals), /invalid-params.*western-european/);
});
