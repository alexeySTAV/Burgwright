import { createHash } from "node:crypto";
import { generate, validate } from "@burgwright/core";
import { fullRegistries } from "../test/helpers.ts";
for (const [p, seed] of (process.argv[2] ?? "town").split(",").map((x) => x.split(":") as [string, string?])) {
  const r = generate({ preset: p, seed: seed ?? "s1" }, { registries: fullRegistries() });
  if (!r.ok) { console.log(p, "refused"); continue; }
  console.log(p, seed ?? "s1", createHash("sha256").update(JSON.stringify(r.model)).digest("hex").slice(0, 16), "violations", validate(r.model).length);
}
