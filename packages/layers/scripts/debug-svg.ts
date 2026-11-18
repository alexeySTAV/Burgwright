// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Throwaway debug renderer (M2 FR-82, dev only, not public API): a settlement model as a flat-colour
// SVG so the seed gallery can be reviewed. M4 builds the real renderer from scratch (§11).
// Usage: node packages/layers/scripts/debug-svg.ts <model.burg.json> [out.svg]
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { deriveBuildings } from "@burgwright/core";
import type { Polygon, ReadonlyModel, Settlement, Vec } from "@burgwright/core";

const LOT_FILL: Record<string, string> = {
  residential: "#e8d9b5", commercial: "#f0c987", agricultural: "#d6e4b0", religious: "#e7b7b0", civic: "#c9c2e8",
  open: "#c8deaa", yard: "#efe8d8",
};
const DISTRICT_STROKE: Record<string, string> = {
  core: "#7a4e2d", market: "#c0392b", castle: "#4b3f72", suburb: "#a08a5c", waterfront: "#2471a3", shanty: "#8e44ad",
  green: "#3a8f3a", farmstead: "#7d8f3a", religious: "#a93226",
};
const WATER_FILL: Record<string, string> = { sea: "#8fb8d8", river: "#a9cbe6", lake: "#a9cbe6", basin: "#94bcdc", pond: "#a9cbe6", canal: "#a9cbe6" };

const f1 = (x: number): string => (Math.round(x * 10) / 10).toString();
const ring = (r: readonly Vec[]): string => r.map((v, i) => `${i === 0 ? "M" : "L"}${f1(v[0])} ${f1(v[1])}`).join("") + "Z";
const poly = (p: Polygon): string => [p.outer, ...(p.holes ?? [])].map(ring).join("");
const line = (pl: readonly Vec[]): string => pl.map((v, i) => `${i === 0 ? "M" : "L"}${f1(v[0])} ${f1(v[1])}`).join("");
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export interface SvgOptions {
  buildings?: boolean;
  title?: string;
  /** Output width in px (height follows the frame). */
  px?: number;
  /** Show only this part of the frame (default: the whole frame). */
  view?: { minX: number; minY: number; maxX: number; maxY: number };
}

/** Renders the model; y is flipped (the model's y axis points north). */
export function debugSvg(m: Settlement, opt: SvgOptions = {}): string {
  const f = opt.view ?? m.frame;
  const w = f.maxX - f.minX, h = f.maxY - f.minY;
  const px = opt.px ?? 1200;
  const k = w / px; // metres per px, for hairline widths
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${Math.round((px * h) / w)}" viewBox="${f1(f.minX)} ${f1(-f.maxY)} ${f1(w)} ${f1(h)}">`);
  out.push(`<rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(h)}" fill="#f4f0e4"/>`);
  out.push(`<g transform="scale(1,-1)">`);
  // Terrain: height bands.
  const t = m.terrain;
  if (t !== null) {
    let lo = Infinity, hi = -Infinity;
    for (const x of t.heights) { if (x > 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }
    const step = Math.max(1, Math.ceil(t.cols / 120));
    for (let r = 0; r < t.rows; r += step) for (let c = 0; c < t.cols; c += step) {
      const z = t.heights[r * t.cols + c]!;
      if (z <= 0 || hi <= lo) continue;
      const a = ((z - lo) / (hi - lo)) * 0.22;
      out.push(`<rect x="${f1(t.origin[0] + (c - step / 2) * t.cellM)}" y="${f1(t.origin[1] + (r - step / 2) * t.cellM)}" width="${f1(step * t.cellM)}" height="${f1(step * t.cellM)}" fill="#8a6d3b" fill-opacity="${a.toFixed(3)}"/>`);
    }
  }
  for (const d of Object.values(m.districts)) out.push(`<path d="${poly(d.area)}" fill="${DISTRICT_STROKE[d.use] ?? "#888"}" fill-opacity="0.06" stroke="${DISTRICT_STROKE[d.use] ?? "#888"}" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(5 * k)}"/>`);
  for (const wb of Object.values(m.water)) out.push(`<path d="${wb.area.map(poly).join("")}" fill="${WATER_FILL[wb.type] ?? "#a9cbe6"}" fill-rule="evenodd" stroke="#6f9cc2" stroke-width="${f1(1 * k)}"/>`);
  for (const b of Object.values(m.blocks)) out.push(`<path d="${poly(b.area)}" fill="#ebe3cf" stroke="#cbbf9f" stroke-width="${f1(0.6 * k)}"/>`);
  for (const l of Object.values(m.lots)) {
    const fill = l.tags?.["informal"] === "1" ? "#d9c3e0" : LOT_FILL[l.use] ?? "#ddd";
    out.push(`<path d="${poly(l.area)}" fill="${fill}" fill-rule="evenodd" stroke="#b9a77d" stroke-width="${f1(0.5 * k)}"/>`);
  }
  if (opt.buildings !== false) {
    const parts: string[] = [];
    for (const id of Object.keys(m.lots)) for (const b of deriveBuildings(m as unknown as ReadonlyModel, id)) parts.push(poly(b.footprint));
    out.push(`<path d="${parts.join("")}" fill="#7b6a58" stroke="none"/>`);
  }
  for (const lm of Object.values(m.landmarks)) if (lm.footprint !== undefined) out.push(`<path d="${poly(lm.footprint)}" fill="${lm.type === "castle" ? "#5b4a7a" : "#9c3b30"}" stroke="#3b2b20" stroke-width="${f1(1 * k)}"/>`);
  // Streets: casing then fill; crossings styled by type.
  const edges = Object.values(m.streetEdges);
  for (const e of edges) out.push(`<path d="${line(e.path)}" fill="none" stroke="#9b8b70" stroke-width="${f1(e.widthM + 2 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const e of edges) {
    const c = e.crossing?.type;
    const col = c === "bridge" ? "#b08850" : c === "ford" ? "#6fa3d0" : c === "ferry" ? "#3d6f9e" : e.class === "quay" ? "#d8c9a6" : e.class === "highway" ? "#fff6dc" : "#ffffff";
    const dash = c === "ferry" ? ` stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"` : c === "ford" ? ` stroke-dasharray="${f1(3 * k)} ${f1(2 * k)}"` : "";
    out.push(`<path d="${line(e.path)}" fill="none" stroke="${col}" stroke-width="${f1(e.widthM)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`);
  }
  for (const w of Object.values(m.walls)) {
    const p = w.closed ? [...w.path, w.path[0]!] : w.path;
    out.push(`<path d="${line(p)}" fill="none" stroke="${w.tags?.["role"] === "citadel" ? "#3a2f55" : "#4a4038"}" stroke-width="${w.type === "palisade" ? 2.5 : 4}" stroke-linejoin="round"/>`);
  }
  for (const g of Object.values(m.gates)) out.push(`<rect x="${f1(g.at[0] - 4)}" y="${f1(g.at[1] - 4)}" width="8" height="8" fill="#2c241e"/>`);
  for (const lm of Object.values(m.landmarks)) out.push(`<circle cx="${f1(lm.at[0])}" cy="${f1(lm.at[1])}" r="${f1(Math.max(3, 4 * k))}" fill="${lm.type === "market" ? "#c0392b" : lm.type === "castle" ? "#4b3f72" : "#7b241c"}" stroke="#fff" stroke-width="${f1(1 * k)}"/>`);
  out.push(`</g>`);
  // Labels (unflipped).
  for (const lm of Object.values(m.landmarks)) if (lm.name !== undefined) out.push(`<text x="${f1(lm.at[0] + 6 * k)}" y="${f1(-lm.at[1] - 6 * k)}" font-family="sans-serif" font-size="${f1(11 * k)}" fill="#3b2b20">${esc(lm.name)}</text>`);
  const title = opt.title ?? `${m.name} — ${m.preset} / ${m.seed}`;
  out.push(`<text x="${f1(f.minX + 10 * k)}" y="${f1(-f.maxY + 20 * k)}" font-family="sans-serif" font-size="${f1(16 * k)}" fill="#222">${esc(title)}</text>`);
  // Scale bar: the largest round length under a fifth of the frame.
  const bar = [50, 100, 200, 500, 1000, 2000, 5000].filter((x) => x <= w / 5).at(-1) ?? 50;
  out.push(`<rect x="${f1(f.minX + 10 * k)}" y="${f1(-f.minY - 20 * k)}" width="${bar}" height="${f1(4 * k)}" fill="#222"/><text x="${f1(f.minX + 10 * k)}" y="${f1(-f.minY - 26 * k)}" font-family="sans-serif" font-size="${f1(11 * k)}">${bar} m</text>`);
  out.push(`</svg>`);
  return out.join("\n");
}

/** Writes atomically: <path>.tmp-<pid>, then rename. */
export function writeAtomic(path: string, text: string): void {
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, text);
  renameSync(tmp, path);
}

if (import.meta.main === true || process.argv[1]?.endsWith("debug-svg.ts")) {
  const [inPath, outPath] = process.argv.slice(2);
  if (inPath === undefined) {
    process.stderr.write("usage: debug-svg.ts <model.burg.json> [out.svg]\n");
    process.exit(2);
  }
  const svg = debugSvg(JSON.parse(readFileSync(inPath, "utf8")) as Settlement);
  if (outPath !== undefined) writeAtomic(outPath, svg);
  else process.stdout.write(svg + "\n");
}
