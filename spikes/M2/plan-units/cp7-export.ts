// Throwaway: export the product (land-first, cp7) street graph in the G0 JSON format.
import { createRegistries, generate } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { registerBuiltins } from "../../../packages/core/src/builtin.ts";
import { writeFileSync } from "node:fs";
const [preset = "town", seed = "s0", outDir = "out/G0/"] = process.argv.slice(2);
const reg = registerBuiltins(createRegistries()); registerLayers(reg);
const res = generate({ preset, seed }, { registries: reg });
if (!res.ok) { console.log("REFUSED"); process.exit(1); }
const m = res.model as any;
const lots = Object.values(m.lots) as any[];
const edges = Object.values(m.streetEdges) as any[];
const plots = lots.filter((l) => l.area?.outer && l.use !== "open" && l.use !== "yard" && l.use !== "market").map((l) => l.area.outer);
const mk = lots.find((l) => l.use === "market" || l.tags?.role === "market");
const lm = (Object.values(m.landmarks ?? {}) as any[]).find((l) => l.type === "market" || l.type === "marketplace");
let c: number[] = [0, 0];
if (mk) { const o = mk.area.outer; c = [o.reduce((a: number, v: number[]) => a + v[0], 0) / o.length, o.reduce((a: number, v: number[]) => a + v[1], 0) / o.length]; }
else if (lm) c = lm.at;
console.log(preset, seed, "lots", lots.length, "plots", plots.length, "edges", edges.length, "centre", c, "market lot", !!mk, "landmark", !!lm, "classes", [...new Set(edges.map((e) => e.class))].join(","));
writeFileSync(`${outDir}graph-cp7-${preset}-${seed}.json`, JSON.stringify({ name: `cp7-${preset}-${seed}`, centre: c, streets: edges.filter((e) => e.path.length > 1).map((e) => ({ cls: e.class, pl: e.path })), plots }));
