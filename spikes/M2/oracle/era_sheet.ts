// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/oracle G-era). Product burgage() on town s0 and walled-town s0 at era.to 1250/1600/1850/1930 ->
// scratch/G-era-in/<id>.json (window) + <id>.out.json (buildings), for `lineup.py G-era`. Run s1_adapter.ts first (reserved land, landmarks).
import { readFileSync, writeFileSync } from "node:fs";
import { streamFor } from "@burgwright/core";
import { burgage } from "../../../packages/layers/src/shared/burgage/index.ts";
import type { StreetInput } from "../../../packages/layers/src/shared/burgage/index.ts";
import { streetInputFor } from "../../../packages/layers/test/burgage-adapter.ts";
const ROOT = new URL("../../../", import.meta.url).pathname;
const ERAS = [1250, 1600, 1850, 1930];
const rd = (p: number[]): [number, number] => [Math.round(p[0]! * 100) / 100, Math.round(p[1]! * 100) / 100];
const cases = [["town", "S1-town"], ["walled-town", "S1-walled-town"]] as const;
const panels: unknown[] = [];
for (const [preset, s1] of cases) {
  const base = streetInputFor(preset, "s0");
  const [cx, cy] = base.market;
  const sh = (p: number[]): [number, number] => rd([p[0]! - cx, p[1]! - cy]);
  const S1 = JSON.parse(readFileSync(`${ROOT}scratch/oracle-in/${s1}.json`, "utf8"));
  const edges = base.edges.map((e) => ({ ...e, path: e.path.map(sh) }));
  const reserved = S1.reserved.map((r: any) => r.poly ? { kind: r.kind, poly: { outer: r.poly, holes: r.holes ?? [] } } : { kind: r.kind, line: r.line, width: r.w });
  const landmarks = S1.landmarks.map((l: any) => ({ kind: l.kind, footprint: l.p }));
  const window = { streets: S1.streets, buildings: [], reserved: S1.reserved, landmarks: S1.landmarks, market: [0, 0] };
  for (const era of ERAS) {
    const input: StreetInput = { edges, market: [0, 0], reserved, landmarks, era: { from: 1100, to: era } };
    const res = burgage(input, (...path) => streamFor("s0", "town", "burgage", ...path));
    const id = `G-${preset}-${era}`;
    writeFileSync(`${ROOT}scratch/G-era-in/${id}.json`, JSON.stringify(window));
    writeFileSync(`${ROOT}scratch/G-era-in/${id}.out.json`, JSON.stringify({ buildings: res.buildings.map((b) => b.footprint.map(rd)) }));
    const inCrop = res.buildings.filter((b) => b.footprint.every((p) => Math.abs(p[0]) < 300 && Math.abs(p[1]) < 300));
    const area = inCrop.reduce((a, b) => a + Math.abs(b.footprint.reduce((s, p, i, f) => s + p[0] * f[(i + 1) % f.length]![1] - f[(i + 1) % f.length]![0] * p[1], 0)) / 2, 0);
    panels.push({ id, preset, era, plots: res.plots.length, buildings: res.buildings.length, bInCrop: inCrop.length, builtCoverOfCrop: +(area / 360000).toFixed(3), phases: Object.fromEntries(["institutive", "repletive", "climax", "recessive"].map((ph) => [ph, res.plots.filter((p) => p.phase === ph).length])) });
  }
}
writeFileSync(`${ROOT}scratch/G-era-in/panels.json`, JSON.stringify(panels, null, 1));
console.log(panels.map((p: any) => `${p.id}: plots ${p.plots} bld ${p.buildings} crop ${p.bInCrop} cover ${p.builtCoverOfCrop} ${JSON.stringify(p.phases)}`).join("\n"));
