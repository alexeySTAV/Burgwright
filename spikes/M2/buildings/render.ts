// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike). Usage: node spikes/M2/buildings/render.ts <preset> <seed> [zoom cx cy size] [px]
// out/<preset>-<seed>.png (current | spike, whole settlement) or out/<preset>-<seed>-zoom.png
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { debugSvg } from "../../../packages/layers/scripts/debug-svg.ts";
import { runSpike } from "./spike.ts";

const HERE = new URL(".", import.meta.url).pathname;
const [preset, seed, mode, ...rest] = process.argv.slice(2);
const m = JSON.parse(readFileSync(`${HERE}in/${preset}-${seed}.burg.json`, "utf8"));
const zoom = mode === "zoom";
const [cx, cy, size, px] = zoom ? rest.map(Number) as [number, number, number, number] : [0, 0, 0, Number(mode ?? 1400)];
const COL: Record<string, string> = { cottage_hovel: "#c9a27a", row_house_small: "#d98c6c", shop_house: "#e0a030", hall_house: "#d4b04c", merchant_house: "#b04a3a", tradesman_workshop: "#8c6bb0", smithy: "#555", inn: "#2f7fb0", inn_wing: "#5aa0c8", inn_barn: "#7ab8d8", shed: "#9a9a8a" };
let bbox: [number, number, number, number];
if (zoom) bbox = [cx! - size! / 2, cy! - size! / 2, cx! + size! / 2, cy! + size! / 2];
else { let a = [1e9, 1e9, -1e9, -1e9]; for (const b of Object.values<any>(m.blocks)) for (const p of b.area.outer) a = [Math.min(a[0]!, p[0]), Math.min(a[1]!, p[1]), Math.max(a[2]!, p[0]), Math.max(a[3]!, p[1])]; const pad = 0.03 * Math.max(a[2]! - a[0]!, a[3]! - a[1]!); bbox = [a[0]! - pad, a[1]! - pad, a[2]! + pad, a[3]! + pad]; }
const res = zoom ? 0.5 : preset === "city" ? 1 : 0.5;
const r = runSpike(m, zoom ? { res, window: bbox } : { res });
const W = px!, S = W / Math.max(bbox[2] - bbox[0], bbox[3] - bbox[1]); const H = Math.round((bbox[3] - bbox[1]) * S), WW = Math.round((bbox[2] - bbox[0]) * S);
const X = (x: number): string => ((x - bbox[0]) * S).toFixed(1), Y = (y: number): string => ((bbox[3] - y) * S).toFixed(1);
const poly = (pts: readonly (readonly number[])[]): string => pts.map((p) => `${X(p[0]!)},${Y(p[1]!)}`).join(" ");
const o: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" width="${WW}" height="${H}" viewBox="0 0 ${WW} ${H}"><rect width="100%" height="100%" fill="#f1ede2"/>`];
for (const w of Object.values<any>(m.water)) for (const a of w.area) o.push(`<polygon points="${poly(a.outer)}" fill="#a9cfe8"/>`);
for (const e of Object.values<any>(m.streetEdges)) o.push(`<polyline points="${poly(e.path)}" fill="none" stroke="#cfc6ae" stroke-width="${Math.max(0.6, (e.widthM ?? 6) * S)}" stroke-linejoin="round"/>`);
for (const b of Object.values<any>(m.blocks)) if (r.grids.some((g) => g.block === b.id) || !zoom) o.push(`<polygon points="${poly(b.area.outer)}" fill="#e6dfcb" stroke="none"/>`);
for (const s of r.sites) o.push(`<polygon points="${poly(s.poly)}" fill="${s.use === "open" ? "#b4e68c" : s.use === "civic" ? "#8d99d8" : "#b88ae0"}" stroke="#667" stroke-width="0.4"/>`);
if (zoom) for (const g of r.grids) {
  for (const rm of g.rem) o.push(`<polygon points="${poly(rm.outer)}" fill="#cfe3b0" fill-opacity="0.6" stroke="none"/>`);
  for (const ps of g.polys) for (const pl of ps) o.push(`<polygon points="${poly(pl.outer)}" fill="none" stroke="#406040" stroke-width="0.9" stroke-dasharray="3 2"/>`);
}
const inView = (pts: readonly (readonly number[])[]): boolean => pts.some((p) => p[0]! >= bbox[0] && p[0]! <= bbox[2] && p[1]! >= bbox[1] && p[1]! <= bbox[3]);
for (const b of r.buildings) if (inView(b.rect)) o.push(`<polygon points="${poly(b.rect)}" fill="${COL[b.type] ?? "#999"}" fill-opacity="${b.kind === "wing" ? 0.6 : 1}" stroke="#432" stroke-width="${zoom ? 0.6 : 0.2}"/>`);
o.push("</svg>");
const spike = o.join("");
const cur = debugSvg(m, { view: { minX: bbox[0], minY: bbox[1], maxX: bbox[2], maxY: bbox[3] }, px: WW, buildings: true, title: `current ${preset} ${seed}` }).replace(/<\?xml[^>]*\?>/, "");
const hOf = (s: string): number => +(/height="([\d.]+)"/.exec(s)?.[1] ?? "0");
const wOf = (x: string): number => +(/width="([\d.]+)"/.exec(x)?.[1] ?? "0");
const CW = wOf(cur), HH = Math.max(H, hOf(cur));
const comb = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW + WW + 20}" height="${HH}">` + cur.replace("<svg ", `<svg x="0" `) + spike.replace("<svg ", `<svg x="${CW + 20}" `) + `</svg>`;
const base = `${HERE}out/${preset}-${seed}${zoom ? "-zoom" + (process.env.TAG ? "-" + process.env.TAG : "") : ""}`;
writeFileSync(`${base}.svg`, comb);
execFileSync("rsvg-convert", ["-o", `${base}.png`, `${base}.svg`]);
console.log(`${base}.png`);
