// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Seed gallery (M2 FR-82, dev only): every M2 preset (excluding the smoke
// preset) × 6 seeds → spikes/M2/gallery (or, with --set m3a, the six M3a presets into spikes/M3a/gallery)/<preset>-<seed>.svg plus index.html. Files are written
// atomically; SIGINT stops after the current file and exits 130 (M1 §9e).
// Usage: npm run gallery -w @burgwright/layers [-- --set m3a --presets a,b --seeds 6 | --seed-list s0,s7 --no-index | --index-only]
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRegistries, defaultRegistries, generate } from "@burgwright/core";
import type { Registries } from "@burgwright/core";
import { registerLayers, setLayersClock } from "@burgwright/layers";
import { coverStats } from "./cover.ts";
import type { LayerCover } from "./cover.ts";
import { assertPalette, debugSvg, writeAtomic, zoomView } from "./debug-svg.ts";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k: string): string | undefined => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : undefined;
};
assertPalette();
const set = opt("set") ?? "m2";
const OUT = resolve(here, `../../../spikes/${set === "m3a" ? "M3a" : "M2"}/gallery`);
// --seed-list s0,s7,s13 renders exactly those seeds (e.g. a sweep's failed seeds) instead of s0…s(N-1).
const seedList: string[] = opt("seed-list")?.split(",") ?? Array.from({ length: Number(opt("seeds") ?? 6) }, (_, i) => `s${i}`);

let stop = false;
process.on("SIGINT", () => {
  stop = true;
  process.stderr.write("SIGINT: stopping after the current file\n");
});

setLayersClock(() => performance.now());
const reg: Registries = createRegistries();
for (const [k, v] of defaultRegistries.strategies) reg.strategies.set(k, v);
for (const [k, v] of defaultRegistries.invariants) reg.invariants.set(k, v);
for (const [k, v] of defaultRegistries.operations) reg.operations.set(k, v);
registerLayers(reg);
const all = ["hamlet", "village", "river-village", "town", "walled-town", "river-town", "confluence-town", "port-town", "city"];
const M3A = ["planned-city", "ring-city", "grid-port", "open-town-1900", "haussmann-city", "baroque-residenz"];
const presets = (opt("presets")?.split(",") ?? (set === "m3a" ? M3A : all)).filter((p) => reg.presets.has(p));
mkdirSync(OUT, { recursive: true });

interface Row { preset: string; seed: string; file: string; extra?: string[]; ms: number; lots: number; violations: number; firstViolations?: string[]; cover?: LayerCover[]; error?: string }
const ZOOMED = ["town", "walled-town", "river-town", "confluence-town", "port-town", "city"];
const WATER_ZOOM = ["port-town", "city"];
const rows: Row[] = [];
// --index-only rebuilds index.html from the per-map .meta.json sidecars (so presets can be rendered by parallel processes).
const indexOnly = args.includes("--index-only");
const noIndex = args.includes("--no-index");
outer: for (const preset of indexOnly ? [] : presets) {
  for (const seed of seedList) {
    if (stop) break outer;
    const t0 = performance.now();
    const r = generate({ preset, seed }, { registries: reg });
    const ms = Math.round(performance.now() - t0);
    const file = `${preset}-${seed}.svg`;
    if (!r.ok) {
      rows.push({ preset, seed, file, ms, lots: 0, violations: 0, error: r.refusals.map((x) => x.message).join("; ") });
      writeAtomic(join(OUT, `${preset}-${seed}.meta.json`), JSON.stringify(rows[rows.length - 1]));
      process.stderr.write(`${preset} ${seed}: refused (${ms} ms)\n`);
      continue;
    }
    const lots = Object.keys(r.model.lots).length;
    writeAtomic(join(OUT, file), debugSvg(r.model, { title: `${preset} / ${seed} — ${lots} lots, ${ms} ms`, px: 1400 }));
    // [29h] Zooms (150 m, same scale) and the land-value pane, for towns and cities.
    const extra: string[] = [];
    if (ZOOMED.includes(preset) && !args.includes("--no-zoom")) {
      for (const where of ["core", "water"] as const) {
        if (where === "water" && !WATER_ZOOM.includes(preset)) continue;
        const view = zoomView(r.model, where);
        if (view === null) continue;
        writeAtomic(join(OUT, `${preset}-${seed}-${where}.svg`), debugSvg(r.model, { title: `${preset} / ${seed} — ${where} zoom (150 m)`, px: 1400, view }));
        extra.push(`${preset}-${seed}-${where}.svg`);
      }
      writeAtomic(join(OUT, `${preset}-${seed}-lv.svg`), debugSvg(r.model, { title: `${preset} / ${seed} — land value`, px: 1400, mode: "landvalue" }));
      extra.push(`${preset}-${seed}-lv.svg`);
    }
    rows.push({ preset, seed, file, extra, ms, lots, violations: r.violations.length, firstViolations: r.violations.slice(0, 3).map((v) => v.message.startsWith(v.invariant) ? v.message : `${v.invariant}: ${v.message}`), cover: coverStats(r.model) });
    writeAtomic(join(OUT, `${preset}-${seed}.meta.json`), JSON.stringify(rows[rows.length - 1]));
    process.stderr.write(`${preset} ${seed}: ${lots} lots, ${r.violations.length} violations, ${ms} ms\n`);
  }
}

if (indexOnly || !noIndex) {
  rows.length = 0;
  for (const preset of presets) for (const seed of seedList) {
    const mf = join(OUT, `${preset}-${seed}.meta.json`);
    if (existsSync(mf)) rows.push(JSON.parse(readFileSync(mf, "utf8")) as Row);
  }
}
const coverLine = (r: Row): string => (r.cover ?? []).map((c) => `<br>${esc(c.layer)}: lot ${c.lotCover} built ${c.builtCover} yard ${c.yardShare}`).join("");
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Burgwright ${set.toUpperCase()} seed gallery</title>
<style>
body { font-family: system-ui, sans-serif; margin: 16px; background: #faf8f2; color: #222; }
h2 { margin-top: 28px; border-bottom: 1px solid #ccc; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
figure { margin: 0; background: #fff; border: 1px solid #ddd; padding: 6px; }
figure img { width: 100%; height: auto; display: block; }
figcaption { font-size: 12px; color: #555; margin-top: 4px; }
.err { color: #a00; }
</style></head><body>
<h1>Burgwright ${set.toUpperCase()} — seed gallery</h1>
<p>Debug rendering only (flat colours, not the M4 renderer). Click a map to open it full size. Generated by
<code>npm run gallery -w @burgwright/layers</code>; the SVG files are git-ignored.</p>
<p>Each map is cropped to the built extent; its legend, title and scale bar are in the panel below the map.
Landmarks are coloured dots (no names; the legend lists the types). Streets differ by class (paths and tracks dashed,
lanes cream, streets white, avenues amber, boulevards orange, highways red, quays blue-grey); bridges brown, fords and
ferries dashed blue. Dashed saturated outlines are districts, drawn over the pastel lot fills. Walls dark, gates black
squares, demolished town walls dashed grey.</p>
${presets.map((p) => `<h2>${esc(p)}</h2><div class="grid">${rows.filter((r) => r.preset === p).map((r) => r.error !== undefined
    ? `<figure><figcaption class="err">${esc(r.seed)}: ${esc(r.error)}</figcaption></figure>`
    : `<figure><a href="${esc(r.file)}"><img loading="lazy" src="${esc(r.file)}" alt="${esc(p)} ${esc(r.seed)}"></a><figcaption>${esc(r.seed)} — ${r.lots} lots, ${r.violations} violations${(r.firstViolations ?? []).map((v) => `<br><b>${esc(v)}</b>`).join("")}${coverLine(r)}<br>${(r.extra ?? []).map((x) => `<a href="${esc(x)}">${esc(x.slice(r.preset.length + r.seed.length + 2, -4))}</a>`).join(" · ")}</figcaption></figure>`).join("")}</div>`).join("\n")}
</body></html>
`;
if (!noIndex) writeAtomic(join(OUT, "index.html"), html);
process.stderr.write(`wrote ${rows.length} maps and ${join(OUT, "index.html")}\n`);
if (stop) process.exit(130);
