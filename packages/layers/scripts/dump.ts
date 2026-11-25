// M3a dev only: node scripts/dump.ts <preset|300k> <seed> <out.json> — writes {violations, model} for offline diagnosis.
import { writeFileSync } from "node:fs";
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import { registerLayers, planCity } from "@burgwright/layers";
const reg = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const [what, seed, out] = process.argv.slice(2);
let input: any = { preset: what, seed };
if (what === "300k") input = (planCity({ seed, population: 300000, year: 1900, capital: true, water: { rivers: [{ id: "r1", enter: 1, widthM: 60 }] } } as any) as any).input;
const r: any = generate(input, { registries: reg });
writeFileSync(out!, JSON.stringify(r.ok ? { violations: r.violations, model: r.model } : { refused: r }));
console.log("DONE", what, seed, r.ok ? r.violations.length : "refused");
