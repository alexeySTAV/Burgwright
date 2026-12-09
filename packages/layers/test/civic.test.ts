// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 17f: civic buildings (§6.5.6, FR-42, §13 Civic): the city has a townhall, guildhall,
// bishops-palace, hospital and almshouse; the port-town a customhouse; `mint` follows the layer param
// (a capital's default is the planner's); no rule fires below its population or without its precondition.
import { test } from "node:test";
import assert from "node:assert/strict";
import { polygonArea, distPointSegment } from "@burgwright/core/geom";
import type { Settlement } from "@burgwright/core";
import { SEEDS, gen } from "./sweep.ts";
import { WEALTH_MERCHANT } from "../src/tuning.ts";
import { westernEuropean } from "../src/culture/western-european.ts";

// A generated (preset, seed) is shared by the cases below: a city seed costs ~75 s (Step 30d).
const memo = new Map<string, Settlement>();
const genM = (preset: string, seed: string): Settlement => { const k = `${preset} ${seed}`; let m = memo.get(k); if (m === undefined) { m = gen(preset, seed); memo.set(k, m); } return m; };
const rules = new Map(westernEuropean.civic.map((r) => [r.type, r]));
const types = new Set(rules.keys());
const civics = (m: Settlement) => Object.values(m.landmarks).filter((l) => types.has(l.type));
const count = (m: Settlement, t: string) => civics(m).filter((l) => l.type === t).length;

function check(preset: string, seed: string, m: Settlement, P: number, port: boolean, mint: boolean, got: Map<string, number>): void {
  for (const l of civics(m)) {
    const r = rules.get(l.type)!;
    got.set(l.type, (got.get(l.type) ?? 0) + 1);
    assert.ok(P >= r.minPopulation, `${preset} ${seed}: ${l.type} below its population`);
    if (r.requires?.includes("port")) assert.ok(port, `${preset} ${seed}: ${l.type} without port`);
    if (r.requires?.includes("mint")) assert.ok(mint, `${preset} ${seed}: ${l.type} without mint`);
    assert.ok(l.footprint !== undefined && l.lot !== undefined && l.lot !== null, `${preset} ${seed}: ${l.type} footprint/lot`);
    assert.equal(m.lots[l.lot!]!.use, r.use, `${preset} ${seed}: ${l.type} lot use`);
    assert.ok(polygonArea(m.lots[l.lot!]!.area) >= r.areaM2[0] * 0.7 && polygonArea(m.lots[l.lot!]!.area) <= r.areaM2[1] * 1.35, `${preset} ${seed}: ${l.type} area`);
    assert.equal(Object.values(m.buildings).filter((b) => b.lot === l.lot).length, 0, `${preset} ${seed}: ${l.type} has derived buildings`);
  }
  for (const t of types) assert.ok(count(m, t) <= 1, `${preset} ${seed}: ${count(m, t)} ${t}`);
}

for (const [preset, P, port] of [["city", 40000, false], ["port-town", 10000, true], ["town", 4000, false]] as const) {
  test(`${preset} × ${SEEDS.length}: civic set by population and precondition`, () => {
    const got = new Map<string, number>();
    for (const seed of SEEDS) check(preset, seed, genM(preset, seed), P, port, false, got);
    const need = preset === "port-town" ? ["customhouse", "townhall", "hospital", "almshouse"] : preset === "town" ? ["townhall", "hospital"] : ["townhall", "guildhall", "hospital", "almshouse", "bishops-palace", "exchange"];
    for (const t of need) assert.ok((got.get(t) ?? 0) >= SEEDS.length * 0.7, `${preset}: ${t} in ${got.get(t) ?? 0}/${SEEDS.length} seeds`);
    if (preset === "city") assert.ok((got.get("customhouse") ?? 0) === 0 && !got.has("mint"));
    if (preset === "city") assert.ok((got.get("exchange") ?? 0) >= Math.min(3, SEEDS.length), `city: exchange in ${got.get("exchange") ?? 0} seeds (s0-s2 all)`);
    if (preset === "town") for (const t of ["guildhall", "almshouse", "exchange"]) assert.ok(!got.has(t), `town has ${t}`);
  });
}

// Step 30f: the customhouse's lot fronts or backs onto a quay (a lot vertex within 35 m of a quay edge's path: a through plot's quay end lies one depth cap away, and the civic lot keeps no `back` tag).
test("port-town: the customhouse lot fronts or backs onto a quay (3 seeds)", () => {
  let n = 0;
  for (const seed of SEEDS.slice(0, 3)) {
    const m = genM("port-town", seed);
    const quays = Object.values(m.streetEdges).filter((e) => e.class === "quay");
    const ch = Object.values(m.landmarks).filter((l) => l.type === "customhouse" && l.lot !== undefined && l.lot !== null);
    for (const l of ch) {
      n++;
      let d = Infinity;
      for (const v of m.lots[l.lot!]!.area.outer) for (const q of quays) for (let k = 1; k < q.path.length; k++) d = Math.min(d, distPointSegment(v, q.path[k - 1]!, q.path[k]!));
      assert.ok(d <= 35, `port-town ${seed}: customhouse ${l.lot} is ${d.toFixed(1)} m from the nearest quay`);
    }
  }
  assert.ok(n >= 2, `customhouses exercised: ${n}`);
});

test("mint follows the mint param: capital with mint false has none, mint true on a non-capital has one", () => {
  let withMint = 0, without = 0;
  for (const seed of SEEDS) {
    const a = gen("town", seed, { town: { capital: true, mint: false } });
    check("town", seed, a, 4000, false, false, new Map());
    without += count(a, "mint");
    const b = gen("town", seed, { town: { mint: true } });
    check("town", seed, b, 4000, false, true, new Map());
    withMint += count(b, "mint");
  }
  assert.equal(without, 0);
  assert.ok(withMint >= SEEDS.length * 0.7, `mint in ${withMint}/${SEEDS.length}`);
});

// [Amendment 24] Noxious trades (§6.8): a town of P >= 4 000 has at least one; each kind's site claims 2-6 workshop plots tagged
// `trade=<kind>` and its landmark carries the attractor tag.
for (const [preset, P] of [["river-town", 7000], ["city", 40000]] as const) {
  test(`${preset} × ${SEEDS.length}: noxious trades sited and claimed`, () => {
    let sites = 0;
    for (const seed of SEEDS) {
      const m = genM(preset, seed);
      const kinds = westernEuropean.noxious.map((n) => n.kind);
      const marks = Object.values(m.landmarks).filter((l) => kinds.includes(l.type));
      const civicLots = new Set(civics(m).map((l) => l.lot));
      assert.ok(marks.length >= 1, `${preset} ${seed}: no noxious site (P ${P})`);
      for (const l of marks) {
        sites++;
        assert.equal(l.tags?.["attractor"], l.type, `${preset} ${seed}: ${l.type} attractor tag`);
        const lots = Object.values(m.lots).filter((x) => x.tags?.["trade"] === l.type);
        assert.ok(lots.length >= 2 && lots.length <= 6, `${preset} ${seed}: ${lots.length} ${l.type} workshop plots`);
        assert.ok(lots.every((x) => x.tags?.["household"] === "workshop"), `${preset} ${seed}: ${l.type} household`);
        // A claim never takes a merchant plot (wealth >= WEALTH_MERCHANT) or a plot another claim (civic or other trade) holds.
        assert.ok(lots.every((x) => Number(x.tags?.["wealth"] ?? 0) < WEALTH_MERCHANT), `${preset} ${seed}: ${l.type} claim took a merchant plot`);
        for (const x of lots) assert.ok(!civicLots.has(x.id), `${preset} ${seed}: ${l.type} claim took a civic lot ${x.id}`);
      }
    }
    assert.ok(sites >= SEEDS.length, `${preset}: ${sites} noxious sites`);
  });
}
