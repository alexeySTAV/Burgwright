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

/** Colours of the planned classes and landmark types (M3a FR-32); shared by the map and the legend. */
const STREET_COL: Record<string, string> = { quay: "#d8c9a6", highway: "#fff6dc", boulevard: "#f4d98a", avenue: "#fbeab5" };
const LM_COL: Record<string, string> = { market: "#c0392b", castle: "#4b3f72", square: "#d98c2b", park: "#2e8b3e" };
const LM_FILL: Record<string, string> = { castle: "#5b4a7a", park: "#a9d28f", square: "#e6d3a8" };
const gone = (o: { demolishedBy?: string }): boolean => o.demolishedBy !== undefined;
const live = <T extends { demolishedBy?: string }>(o: Record<string, T>): T[] => Object.values(o).filter((e) => !gone(e));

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
  for (const d of live(m.districts)) out.push(`<path d="${poly(d.area)}" fill="${DISTRICT_STROKE[d.use] ?? "#888"}" fill-opacity="0.06" stroke="${DISTRICT_STROKE[d.use] ?? "#888"}" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(5 * k)}"/>`);
  for (const wb of live(m.water)) out.push(`<path d="${wb.area.map(poly).join("")}" fill="${WATER_FILL[wb.type] ?? "#a9cbe6"}" fill-rule="evenodd" stroke="#6f9cc2" stroke-width="${f1(1 * k)}"/>`);
  for (const b of live(m.blocks)) out.push(`<path d="${poly(b.area)}" fill="#ebe3cf" stroke="#cbbf9f" stroke-width="${f1(0.6 * k)}"/>`);
  for (const l of live(m.lots)) {
    const fill = l.tags?.["informal"] === "1" ? "#d9c3e0" : LOT_FILL[l.use] ?? "#ddd";
    out.push(`<path d="${poly(l.area)}" fill="${fill}" fill-rule="evenodd" stroke="#b9a77d" stroke-width="${f1(0.5 * k)}"/>`);
  }
  let buildingParts = 0;
  if (opt.buildings !== false) {
    const parts: string[] = [];
    for (const { id } of live(m.lots)) for (const b of deriveBuildings(m as unknown as ReadonlyModel, id)) parts.push(poly(b.footprint));
    buildingParts = parts.length;
    out.push(`<path d="${parts.join("")}" fill="#7b6a58" stroke="none"/>`);
  }
  for (const lm of live(m.landmarks)) if (lm.footprint !== undefined) out.push(`<path d="${poly(lm.footprint)}" fill="${LM_FILL[lm.type] ?? "#9c3b30"}" stroke="#3b2b20" stroke-width="${f1(1 * k)}"/>`);
  // Streets: casing then fill; crossings styled by type.
  const edges = live(m.streetEdges);
  for (const e of edges) out.push(`<path d="${line(e.path)}" fill="none" stroke="#9b8b70" stroke-width="${f1(e.widthM + 2 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const e of edges) {
    const c = e.crossing?.type;
    const col = c === "bridge" ? "#b08850" : c === "ford" ? "#6fa3d0" : c === "ferry" ? "#3d6f9e" : STREET_COL[e.class] ?? "#ffffff";
    const dash = c === "ferry" ? ` stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"` : c === "ford" ? ` stroke-dasharray="${f1(3 * k)} ${f1(2 * k)}"` : "";
    out.push(`<path d="${line(e.path)}" fill="none" stroke="${col}" stroke-width="${f1(e.widthM)}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`);
  }
  for (const w of Object.values(m.walls)) {
    const p = w.closed ? [...w.path, w.path[0]!] : w.path;
    if (gone(w)) { out.push(`<path d="${line(p)}" fill="none" stroke="#8c8c8c" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(5 * k)}" stroke-linejoin="round"/>`); continue; }
    out.push(`<path d="${line(p)}" fill="none" stroke="${w.tags?.["role"] === "citadel" ? "#3a2f55" : "#4a4038"}" stroke-width="${w.type === "palisade" ? 2.5 : 4}" stroke-linejoin="round"/>`);
  }
  for (const g of live(m.gates)) out.push(`<rect x="${f1(g.at[0] - 4)}" y="${f1(g.at[1] - 4)}" width="8" height="8" fill="#2c241e"/>`);
  for (const lm of live(m.landmarks)) out.push(`<circle cx="${f1(lm.at[0])}" cy="${f1(lm.at[1])}" r="${f1(Math.max(3, 4 * k))}" fill="${LM_COL[lm.type] ?? "#7b241c"}" stroke="#fff" stroke-width="${f1(1 * k)}"/>`);
  out.push(`</g>`);
  // Labels (unflipped).
  for (const lm of live(m.landmarks)) if (lm.name !== undefined) out.push(`<text x="${f1(lm.at[0] + 6 * k)}" y="${f1(-lm.at[1] - 6 * k)}" font-family="sans-serif" font-size="${f1(11 * k)}" fill="#3b2b20">${esc(lm.name)}</text>`);
  const title = opt.title ?? `${m.name} — ${m.preset} / ${m.seed}`;
  out.push(`<text x="${f1(f.minX + 10 * k)}" y="${f1(-f.maxY + 20 * k)}" font-family="sans-serif" font-size="${f1(16 * k)}" fill="#222">${esc(title)}</text>`);
  // Scale bar: the largest round length under a fifth of the frame.
  const bar = [50, 100, 200, 500, 1000, 2000, 5000].filter((x) => x <= w / 5).at(-1) ?? 50;
  out.push(`<rect x="${f1(f.minX + 10 * k)}" y="${f1(-f.minY - 20 * k)}" width="${bar}" height="${f1(4 * k)}" fill="#222"/><text x="${f1(f.minX + 10 * k)}" y="${f1(-f.minY - 26 * k)}" font-family="sans-serif" font-size="${f1(11 * k)}">${bar} m</text>`);
  // Legend last, so it sits on top of everything else.
  out.push(legendSvg(m, f, k, buildingParts > 0));
  out.push(`</svg>`);
  return out.join("\n");
}

/** Writes atomically: <path>.tmp-<pid>, then rename. */
export function writeAtomic(path: string, text: string): void {
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, text);
  renameSync(tmp, path);
}

// ---- FR-82 legend ----------------------------------------------------------------------------

type Frame = { minX: number; minY: number; maxX: number; maxY: number };
interface LegendItem { label: string; swatch: (x: number, y: number, sw: number, sh: number) => string }
interface LegendGroup { title: string; items: LegendItem[] }

const uniq = (xs: Iterable<string | undefined>): string[] => [...new Set(xs)].filter((x): x is string => x !== undefined).sort();
const swLine = (col: string, width: number, dash?: string): LegendItem["swatch"] => (x, y, sw, sh) =>
  `<line x1="${f1(x)}" y1="${f1(y + sh / 2)}" x2="${f1(x + sw)}" y2="${f1(y + sh / 2)}" stroke="${col}" stroke-width="${f1(width)}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
const swArea = (fill: string, stroke: string, strokeW: number, dash?: string): LegendItem["swatch"] => (x, y, sw, sh) =>
  `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(sw)}" height="${f1(sh)}" fill="${fill}" stroke="${stroke}" stroke-width="${f1(strokeW)}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
const swDot = (col: string, square: boolean): LegendItem["swatch"] => (x, y, sw, sh) =>
  square
    ? `<rect x="${f1(x + sw / 2 - sh / 4)}" y="${f1(y + sh / 4)}" width="${f1(sh / 2)}" height="${f1(sh / 2)}" fill="${col}"/>`
    : `<circle cx="${f1(x + sw / 2)}" cy="${f1(y + sh / 2)}" r="${f1(sh / 3)}" fill="${col}" stroke="#fff" stroke-width="${f1(sh / 12)}"/>`;

/** The legend's groups at font size fs (metres); every size is linear in fs. Only kinds present are listed. */
function legendGroups(m: Settlement, k: number, buildings: boolean, fs: number): LegendGroup[] {
  const sh = 0.9 * fs, sk = 2 * k;
  const lots = live(m.lots);
  const lotItems: LegendItem[] = [];
  for (const u of uniq(lots.filter((l) => l.tags?.["informal"] !== "1").map((l) => l.use))) lotItems.push({ label: u, swatch: swArea(LOT_FILL[u] ?? "#ddd", "#b9a77d", sk) });
  if (lots.some((l) => l.tags?.["informal"] === "1")) lotItems.push({ label: "informal", swatch: swArea("#d9c3e0", "#b9a77d", sk) });
  if (buildings) lotItems.push({ label: "buildings", swatch: swArea("#7b6a58", "#7b6a58", sk) });
  if (Object.keys(m.blocks).length > 0) lotItems.push({ label: "block", swatch: swArea("#ebe3cf", "#cbbf9f", sk) });
  const districtItems: LegendItem[] = uniq(live(m.districts).map((d) => d.use)).map((u) => ({
    label: u, swatch: swArea("#ffffff", DISTRICT_STROKE[u] ?? "#888", sk, `${f1(sh / 4)} ${f1(sh / 6)}`),
  }));
  const streetItems: LegendItem[] = [];
  const edges = live(m.streetEdges);
  for (const cls of uniq(edges.map((e) => e.class))) {
    const col = STREET_COL[cls] ?? "#ffffff";
    streetItems.push({ label: cls, swatch: (x, y, w, h) => swLine("#9b8b70", 0.55 * fs)(x, y, w, h) + swLine(col, 0.35 * fs)(x, y, w, h) });
  }
  const crossings = uniq(edges.map((e) => e.crossing?.type));
  if (crossings.includes("bridge")) streetItems.push({ label: "bridge", swatch: swLine("#b08850", 0.35 * fs) });
  if (crossings.includes("ford")) streetItems.push({ label: "ford", swatch: swLine("#6fa3d0", 0.35 * fs, `${f1(0.25 * fs)} ${f1(0.15 * fs)}`) });
  if (crossings.includes("ferry")) streetItems.push({ label: "ferry", swatch: swLine("#3d6f9e", 0.35 * fs, `${f1(0.4 * fs)} ${f1(0.25 * fs)}`) });
  const waterItems: LegendItem[] = [];
  if (m.terrain !== null) waterItems.push({ label: "high ground", swatch: swArea("#8a6d3b", "#8a6d3b", sk) });
  for (const t of uniq(live(m.water).map((w) => w.type))) waterItems.push({ label: t, swatch: swArea(WATER_FILL[t] ?? "#a9cbe6", "#6f9cc2", sk) });
  const siteItems: LegendItem[] = [];
  const walls = live(m.walls);
  for (const t of uniq(walls.map((w) => w.type))) siteItems.push({ label: t, swatch: swLine("#4a4038", t === "palisade" ? 0.25 * fs : 0.4 * fs) });
  if (walls.some((w) => w.tags?.["role"] === "citadel")) siteItems.push({ label: "citadel wall", swatch: swLine("#3a2f55", 0.4 * fs) });
  if (Object.values(m.walls).some(gone)) siteItems.push({ label: "demolished wall", swatch: swLine("#8c8c8c", 0.25 * fs, `${f1(0.4 * fs)} ${f1(0.25 * fs)}`) });
  if (live(m.gates).length > 0) siteItems.push({ label: "gate", swatch: swDot("#2c241e", true) });
  for (const t of uniq(live(m.landmarks).map((lm) => lm.type))) {
    siteItems.push({ label: t, swatch: swDot(LM_COL[t] ?? "#7b241c", false) });
  }
  return [
    { title: "Lots", items: lotItems },
    { title: "Districts", items: districtItems },
    { title: "Streets", items: streetItems },
    { title: "Water, terrain", items: waterItems },
    { title: "Walls, sites", items: siteItems },
  ].filter((g) => g.items.length > 0);
}

/**
 * FR-82 legend: the symbol kinds this map uses, in columns inside a box at the bottom-right corner,
 * drawn last so it sits on top. Font size is 26 px on a 1400 px map, shrunk when the box would not
 * fit inside the frame (width ≤ 90%, height ≤ 55%). Sizes are in metres, like the rest of the map.
 */
function legendSvg(m: Settlement, f: Frame, k: number, buildings: boolean): string {
  // Layout constants in font-size units: swatch width, gaps, padding, row height, average glyph width.
  const SW = 1.2, GAP = 0.8, PAD = 0.5, ROW = 1.4, CHAR = 0.56, ICON_GAP = 0.4;
  // Column widths and heights in font-size units (the groups' sizes are all multiples of fs).
  const widths = (groups: LegendGroup[]): number[] =>
    groups.map((g) => Math.max(g.title.length * CHAR * 1.1, ...g.items.map((it) => SW + ICON_GAP + it.label.length * CHAR)));
  const unitGroups = legendGroups(m, k, buildings, 1);
  if (unitGroups.length === 0) return "";
  const unitW = widths(unitGroups).reduce((a, b) => a + b, 0) + GAP * (unitGroups.length - 1) + 2 * PAD;
  const unitH = 2 * PAD + ROW * (1 + Math.max(...unitGroups.map((g) => g.items.length)));
  const fs = Math.min(26 * k, (0.9 * (f.maxX - f.minX)) / unitW, (0.55 * (f.maxY - f.minY)) / unitH);
  const groups = legendGroups(m, k, buildings, fs);
  const sw = SW * fs, sh = 0.9 * fs, pad = PAD * fs, gap = GAP * fs, rowH = ROW * fs;
  const colW = widths(groups).map((u) => u * fs);
  const totalW = colW.reduce((a, b) => a + b, 0) + gap * (groups.length - 1) + 2 * pad;
  const totalH = unitH * fs;
  const x0 = f.maxX - 10 * k - totalW;
  const y0 = -f.minY - 10 * k - totalH; // screen y is flipped: the frame bottom is -minY
  const out: string[] = [];
  out.push(`<g font-family="sans-serif" font-size="${f1(fs)}" fill="#222">`);
  out.push(`<rect x="${f1(x0)}" y="${f1(y0)}" width="${f1(totalW)}" height="${f1(totalH)}" rx="${f1(0.3 * fs)}" fill="#ffffff" fill-opacity="0.92" stroke="#777" stroke-width="${f1(2 * k)}"/>`);
  let cx = x0 + pad;
  groups.forEach((g, i) => {
    const top0 = y0 + pad;
    out.push(`<text x="${f1(cx)}" y="${f1(top0 + rowH / 2 + 0.35 * fs)}" font-weight="bold">${esc(g.title)}</text>`);
    g.items.forEach((it, j) => {
      const top = top0 + rowH * (j + 1);
      out.push(it.swatch(cx, top + (rowH - sh) / 2, sw, sh));
      out.push(`<text x="${f1(cx + sw + ICON_GAP * fs)}" y="${f1(top + rowH / 2 + 0.35 * fs)}">${esc(it.label)}</text>`);
    });
    cx += colW[i]! + gap;
  });
  out.push(`</g>`);
  return out.join("");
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
