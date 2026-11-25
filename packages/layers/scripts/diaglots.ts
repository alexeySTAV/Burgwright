// M3a dev only: node scripts/diaglots.ts <preset|300k> <seed> — dumps the lots, block and edge named by INV-L1/L2/06/P2 violations.
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers, planCity } from "@burgwright/layers";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [what, seed] = process.argv.slice(2);
let input: any = { preset: what, seed };
if (what === "300k") input = (planCity({ seed, population: 300000, year: 1900, capital: true, water: { rivers: [{ id: "r1", enter: 1, widthM: 60 }] } } as any) as any).input;
const r: any = generate(input, { registries: reg });
if (!r.ok) { console.log("REFUSED", JSON.stringify(r.refusals).slice(0, 500)); process.exit(0); }
const m = r.model;
const fmt = (p: number[]) => p.map((x) => x.toFixed(1)).join(",");
const box = (poly: any) => { const o = poly.outer; return `bbox ${fmt([Math.min(...o.map((p: any) => p[0])), Math.min(...o.map((p: any) => p[1]))])}..${fmt([Math.max(...o.map((p: any) => p[0])), Math.max(...o.map((p: any) => p[1]))])} n=${o.length}`; };
const seen = new Set<string>();
for (const v of r.violations) {
  console.log(v.invariant, v.message);
  for (const e of v.entities ?? []) {
    const k = e.kind + e.id; if (seen.has(k)) continue; seen.add(k);
    const x = m[e.kind]?.[e.id]; if (x === undefined) continue;
    if (e.kind === "lots") console.log("  lot", x.id, "layer", x.layer, "block", x.block, "front", x.frontage, "use", x.use, JSON.stringify(x.tags ?? {}), box(x.area), "holes", x.area.holes?.length ?? 0, "demo", x.demolishedBy ?? "");
    else if (e.kind === "blocks") console.log("  block", x.id, box(x.area), JSON.stringify(x.tags ?? {}));
    else if (e.kind === "streetEdges") console.log("  edge", x.id, x.class, x.widthM, JSON.stringify(x.tags ?? {}), JSON.stringify(x.path.map(fmt)).slice(0, 300));
  }
  const lot = v.entities?.map((e: any) => m.lots?.[e.id]).find((x: any) => x !== undefined && m.blocks?.[x.block] !== undefined);
  if (lot !== undefined && !seen.has("b" + lot.block)) { seen.add("b" + lot.block); const b = m.blocks[lot.block]; console.log("  its block", b.id, "layer", b.layer, box(b.area), JSON.stringify(b.tags ?? {})); }
}
