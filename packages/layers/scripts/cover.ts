// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Dev only (M2 FR-82, amendment 12): block cover numbers per layer — lotCover (lot area ÷ block area),
// builtCover (derived footprint area ÷ block area), yardShare (yard lot area ÷ block area) — plus the
// built cover over core and suburb districts (§6.6) and the INV-L3 violation count.
// Usage: node scripts/cover.ts <preset[,preset…]> <seed>… (seeds are strings, e.g. s0 s1)
import { deriveBuildings, generate } from "@burgwright/core";
import { polygonArea } from "@burgwright/core/geom";
import type { Polygon, ReadonlyModel, Settlement } from "@burgwright/core";
import { INVL3 } from "../src/shared/invariants.ts";

export interface CoverNumbers {
  blockM2: number;
  lotCover: number;
  builtCover: number;
  yardShare: number;
}

export interface LayerCover extends CoverNumbers {
  layer: string;
  /** Built cover over the blocks of each district use ("core", "suburb", …). */
  byDistrict: Record<string, CoverNumbers>;
}

const r3 = (x: number): number => Math.round(x * 1000) / 1000;

/** Cover numbers of every layer that owns live blocks, in layer order. */
export function coverStats(m: Settlement): LayerCover[] {
  const ro = m as unknown as ReadonlyModel;
  const acc = new Map<string, { b: number; l: number; f: number; y: number }>();
  const get = (k: string): { b: number; l: number; f: number; y: number } => acc.get(k) ?? acc.set(k, { b: 0, l: 0, f: 0, y: 0 }).get(k)!;
  const useOf = (blockId: string): string => {
    const d = m.blocks[blockId]?.district;
    return d !== undefined && Object.hasOwn(m.districts, d) ? m.districts[d]!.use : "none";
  };
  for (const id of Object.keys(m.blocks).sort()) {
    const b = m.blocks[id]!;
    if (b.demolishedBy !== undefined) continue;
    const a = polygonArea(b.area as Polygon);
    get(b.layer).b += a;
    get(`${b.layer}|${useOf(id)}`).b += a;
  }
  for (const id of Object.keys(m.lots).sort()) {
    const l = m.lots[id]!;
    if (l.demolishedBy !== undefined) continue;
    const b = m.blocks[l.block];
    if (b === undefined || b.demolishedBy !== undefined) continue;
    const a = polygonArea(l.area as Polygon);
    const fp = deriveBuildings(ro, id).reduce((s, x) => s + polygonArea(x.footprint as Polygon), 0);
    for (const k of [b.layer, `${b.layer}|${useOf(l.block)}`]) {
      const c = get(k);
      c.l += a;
      c.f += fp;
      if (l.use === "yard") c.y += a;
    }
  }
  const nums = (c: { b: number; l: number; f: number; y: number }): CoverNumbers => ({ blockM2: Math.round(c.b), lotCover: r3(c.l / c.b), builtCover: r3(c.f / c.b), yardShare: r3(c.y / c.b) });
  const out: LayerCover[] = [];
  for (const L of m.layers) {
    const c = acc.get(L.id);
    if (c === undefined || c.b <= 0) continue;
    const byDistrict: Record<string, CoverNumbers> = {};
    for (const [k, v] of [...acc].sort((x, y) => (x[0] < y[0] ? -1 : 1))) if (k.startsWith(`${L.id}|`) && v.b > 0) byDistrict[k.slice(L.id.length + 1)] = nums(v);
    out.push({ layer: L.id, ...nums(c), byDistrict });
  }
  return out;
}

/** INV-L3 violations of the whole model. */
export const l3Count = (m: Settlement): number => INVL3.check(m as unknown as ReadonlyModel, "all").length;

if (process.argv[1]?.endsWith("cover.ts")) {
  const { fullRegistries } = await import("../test/helpers.ts");
  const [presets, ...seeds] = process.argv.slice(2);
  if (presets === undefined || seeds.length === 0) {
    process.stderr.write("usage: cover.ts <preset[,preset…]> <seed>…\n");
    process.exit(2);
  }
  for (const preset of presets.split(",")) for (const seed of seeds) {
    const t0 = performance.now();
    const r = generate({ preset, seed }, { registries: fullRegistries() });
    if (!r.ok) { console.log(`${preset} ${seed} refused: ${r.refusals.map((x) => x.message).join("; ")}`); continue; }
    const s = ((performance.now() - t0) / 1000).toFixed(0);
    const l3 = INVL3.check(r.model as unknown as ReadonlyModel, "all");
    for (const c of coverStats(r.model)) {
      const d = Object.entries(c.byDistrict).map(([u, v]) => `${u}:${v.builtCover}/${v.lotCover}`).join(" ");
      console.log(`${preset} ${seed} ${c.layer} lot ${c.lotCover} built ${c.builtCover} yard ${c.yardShare} | ${d}`);
    }
    const other = r.violations.filter((v) => v.invariant !== "INV-L3");
    console.log(`${preset} ${seed} INV-L3 ${l3.length} viol ${other.length} ${s}s ${l3.slice(0, 3).map((v) => v.message).join(" | ")}${other.length > 0 ? ` || ${other.slice(0, 3).map((v) => `${v.invariant} ${v.message}`).join(" | ")}` : ""}`);
  }
}
