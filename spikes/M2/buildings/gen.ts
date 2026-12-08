// Spike: cache the generated input model. node spikes/M2/buildings/gen.ts town s1
import { generate } from "@burgwright/core";
import { writeFileSync } from "node:fs";
const { fullRegistries } = await import("../../../packages/layers/test/helpers.ts");
const [preset, seed] = process.argv.slice(2);
const r = generate({ preset: preset!, seed: seed! }, { registries: fullRegistries() });
if (!r.ok) throw new Error("refused");
writeFileSync(new URL(`in/${preset}-${seed}.burg.json`, import.meta.url).pathname, JSON.stringify(r.model));
