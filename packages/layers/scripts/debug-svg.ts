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
  residential: "#e8d9b5", commercial: "#f0c987", agricultural: "#d6e4b0", religious: "#dcc0cf", civic: "#c9c2e8",
  open: "#c8deaa", yard: "#efe8d8",
};
/** Gardens (lots tagged garden=1, use yard; M2 Amendment 7/12): a green distinct from `open`. */
const GARDEN_FILL = "#86c06f";
const isGarden = (l: { tags?: Record<string, string> }): boolean => l.tags?.["garden"] === "1";
const DISTRICT_STROKE: Record<string, string> = {
  core: "#6d3b00", market: "#d60000", castle: "#2e1a6e", suburb: "#00796b", waterfront: "#0050c8", shanty: "#9c00b0",
  green: "#007a00", farmstead: "#6b7d00", religious: "#b0005a", extension: "#e65100", villas: "#00838f", park: "#2e7d32",
};
const WATER_FILL: Record<string, string> = { sea: "#8fb8d8", river: "#a9cbe6", lake: "#a9cbe6", basin: "#94bcdc", pond: "#a9cbe6", canal: "#a9cbe6" };

/** Per-class street colours (M3a FR-32): every class and crossing differs; shared by the map and the legend. */
const STREET_COL: Record<string, string> = {
  path: "#a1887f", track: "#b59f6b", lane: "#f3e5ab", street: "#ffffff", road: "#fff3b0", avenue: "#ffcc4d",
  boulevard: "#f08a24", highway: "#e4572e", quay: "#7f98ad",
};
const STREET_DASH: Record<string, number[]> = { path: [3, 2], track: [5, 3] };
const LM_PALETTE: Record<string, string> = {
  church: "#d32f2f", market: "#e67e22", "market-hall": "#d4ac0d", castle: "#4b3f72", palace: "#8e44ad", square: "#16a085",
  park: "#27ae60", school: "#2980b9", theatre: "#d81b60", opera: "#ad1457", barracks: "#566573",
  almshouse: "#795548", "bishops-palace": "#ffb300", cathedral: "#7f0000", guildhall: "#1b5e20", hospital: "#00bcd4", townhall: "#0d2a6b",
};
const LM_EXTRA = ["#00897b", "#7d6608", "#6d4c41", "#546e7a", "#bf360c", "#1565c0", "#ff6f00", "#6a1b9a", "#33691e", "#00acc1", "#ff4081", "#37474f"];
const lmCol = (t: string): string => {
  const c = LM_PALETTE[t];
  if (c !== undefined) return c;
  let h = 7;
  for (const ch of t) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
  return LM_EXTRA[h % LM_EXTRA.length]!;
};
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
  /** Show only this part of the frame (default: the built extent plus 5%). */
  view?: { minX: number; minY: number; maxX: number; maxY: number };
}

/** The built extent (lots, blocks, streets, walls, gates, landmarks) plus 5% each side, clamped to the frame. */
function builtView(m: Settlement): Frame {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (v: Vec): void => { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); };
  for (const l of live(m.lots)) l.area.outer.forEach(add);
  for (const b of live(m.blocks)) b.area.outer.forEach(add);
  for (const e of live(m.streetEdges)) if (e.class !== "highway" && e.class !== "road" && e.class !== "track") e.path.forEach(add); // roads run off to the frame edge
  for (const w of live(m.walls)) w.path.forEach(add);
  for (const g of live(m.gates)) add(g.at);
  for (const lm of live(m.landmarks)) add(lm.at);
  const f = m.frame;
  if (!(x1 > x0 && y1 > y0)) return f;
  const px = 0.05 * (x1 - x0), py = 0.05 * (y1 - y0);
  return { minX: Math.max(f.minX, x0 - px), maxX: Math.min(f.maxX, x1 + px), minY: Math.max(f.minY, y0 - py), maxY: Math.min(f.maxY, y1 + py) };
}

/** Renders the model; y is flipped (the model's y axis points north). The legend sits in a panel below the map. */
export function debugSvg(m: Settlement, opt: SvgOptions = {}): string {
  const f = opt.view ?? builtView(m);
  const w = f.maxX - f.minX, h = f.maxY - f.minY;
  const px = opt.px ?? 1200;
  const k = w / px; // metres per px, for hairline widths
  const out: string[] = [];
  let buildingParts = 0;
  const map: string[] = [];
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
      map.push(`<rect x="${f1(t.origin[0] + (c - step / 2) * t.cellM)}" y="${f1(t.origin[1] + (r - step / 2) * t.cellM)}" width="${f1(step * t.cellM)}" height="${f1(step * t.cellM)}" fill="#8a6d3b" fill-opacity="${a.toFixed(3)}"/>`);
    }
  }
  for (const wb of live(m.water)) map.push(`<path d="${wb.area.map(poly).join("")}" fill="${WATER_FILL[wb.type] ?? "#a9cbe6"}" fill-rule="evenodd" stroke="#6f9cc2" stroke-width="${f1(1 * k)}"/>`);
  for (const b of live(m.blocks)) map.push(`<path d="${poly(b.area)}" fill="#ebe3cf" stroke="#cbbf9f" stroke-width="${f1(0.6 * k)}"/>`);
  for (const l of live(m.lots)) {
    const fill = isGarden(l) ? GARDEN_FILL : l.tags?.["informal"] === "1" ? "#d9c3e0" : LOT_FILL[l.use] ?? "#ddd";
    map.push(`<path d="${poly(l.area)}" fill="${fill}" fill-rule="evenodd" stroke="#c9bb95" stroke-width="${f1(0.4 * k)}"/>`);
  }
  if (opt.buildings !== false) {
    const parts: string[] = [];
    for (const { id } of live(m.lots)) for (const b of deriveBuildings(m as unknown as ReadonlyModel, id)) parts.push(poly(b.footprint));
    buildingParts = parts.length;
    map.push(`<path d="${parts.join("")}" fill="#7b6a58" stroke="none"/>`);
  }
  // District outlines sit above the lots: heavy dashed lines in saturated hues no lot fill uses.
  for (const d of live(m.districts)) {
    const c = DISTRICT_STROKE[d.use] ?? "#444";
    map.push(`<path d="${poly(d.area)}" fill="none" stroke="${c}" stroke-width="${f1(3 * k)}" stroke-dasharray="${f1(14 * k)} ${f1(6 * k)}" stroke-linejoin="round"/>`);
  }
  for (const lm of live(m.landmarks)) if (lm.footprint !== undefined) map.push(`<path d="${poly(lm.footprint)}" fill="${lmCol(lm.type)}" fill-opacity="0.45" stroke="${lmCol(lm.type)}" stroke-width="${f1(1 * k)}"/>`);
  // Streets: casing then fill; crossings styled by type; at least 1.5 px wide so footpaths show at city scale.
  const edges = live(m.streetEdges);
  const sw = (e: { widthM: number }): number => Math.max(e.widthM, 1.5 * k);
  for (const e of edges) map.push(`<path d="${line(e.path)}" fill="none" stroke="#6b5d47" stroke-width="${f1(sw(e) + 1.6 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const e of edges) {
    const c = e.crossing?.type;
    const col = c === "bridge" ? "#b08850" : c === "ford" ? "#6fa3d0" : c === "ferry" ? "#3d6f9e" : STREET_COL[e.class] ?? "#ffffff";
    const d = STREET_DASH[e.class];
    const dash = c === "ferry" ? ` stroke-dasharray="${f1(6 * k)} ${f1(4 * k)}"` : c === "ford" ? ` stroke-dasharray="${f1(3 * k)} ${f1(2 * k)}"`
      : d !== undefined && c === undefined ? ` stroke-dasharray="${f1(d[0]! * k)} ${f1(d[1]! * k)}"` : "";
    map.push(`<path d="${line(e.path)}" fill="none" stroke="${col}" stroke-width="${f1(sw(e))}" stroke-linecap="${dash === "" ? "round" : "butt"}" stroke-linejoin="round"${dash}/>`);
  }
  for (const wl of Object.values(m.walls)) {
    const p = wl.closed ? [...wl.path, wl.path[0]!] : wl.path;
    if (gone(wl)) { map.push(`<path d="${line(p)}" fill="none" stroke="#8c8c8c" stroke-width="${f1(2 * k)}" stroke-dasharray="${f1(8 * k)} ${f1(5 * k)}" stroke-linejoin="round"/>`); continue; }
    map.push(`<path d="${line(p)}" fill="none" stroke="${wl.tags?.["role"] === "citadel" ? "#3a2f55" : "#4a4038"}" stroke-width="${f1(Math.max(wl.type === "palisade" ? 2.5 : 4, 2 * k))}" stroke-linejoin="round"/>`);
  }
  const gs = Math.max(4, 3 * k);
  for (const g of live(m.gates)) map.push(`<rect x="${f1(g.at[0] - gs)}" y="${f1(g.at[1] - gs)}" width="${f1(2 * gs)}" height="${f1(2 * gs)}" fill="#2c241e"/>`);
  // Landmarks are dots only, no names.
  for (const lm of live(m.landmarks)) map.push(`<circle cx="${f1(lm.at[0])}" cy="${f1(lm.at[1])}" r="${f1(Math.max(3, 4 * k))}" fill="${lmCol(lm.type)}" stroke="#fff" stroke-width="${f1(1.2 * k)}"/>`);

  // Panel below the map: title, scale bar, legend (all in metres of the map, so sizes follow k).
  const LEG_FS = 14 * k;
  const legend = legendSvg(m, f.minX + 10 * k, w - 20 * k, k, buildingParts > 0, LEG_FS);
  const headH = 30 * k;
  const panelH = headH + legend.height + 14 * k;
  const totalH = h + panelH;
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${Math.round((px * totalH) / w)}" viewBox="${f1(f.minX)} ${f1(-f.maxY)} ${f1(w)} ${f1(totalH)}">`);
  out.push(`<rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(totalH)}" fill="#ffffff"/>`);
  out.push(`<clipPath id="mapclip"><rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(h)}"/></clipPath>`);
  out.push(`<g clip-path="url(#mapclip)"><rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(h)}" fill="#f4f0e4"/><g transform="scale(1,-1)">`);
  out.push(...map);
  out.push(`</g></g>`);
  out.push(`<rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(h)}" fill="none" stroke="#777" stroke-width="${f1(1.5 * k)}"/>`);
  const py0 = -f.maxY + h; // top of the panel
  const title = opt.title ?? `${m.name} — ${m.preset} / ${m.seed}`;
  out.push(`<text x="${f1(f.minX + 10 * k)}" y="${f1(py0 + 20 * k)}" font-family="sans-serif" font-size="${f1(16 * k)}" font-weight="bold" fill="#222">${esc(title)}</text>`);
  // Scale bar: the largest round length under a fifth of the frame.
  const bar = [50, 100, 200, 500, 1000, 2000, 5000].filter((x) => x <= w / 5).at(-1) ?? 50;
  const bx = f.maxX - 10 * k - bar;
  out.push(`<rect x="${f1(bx)}" y="${f1(py0 + 14 * k)}" width="${bar}" height="${f1(4 * k)}" fill="#222"/><text x="${f1(bx)}" y="${f1(py0 + 10 * k)}" font-family="sans-serif" font-size="${f1(11 * k)}">${bar} m</text>`);
  out.push(`<g transform="translate(0 ${f1(py0 + headH)})">${legend.svg}</g>`);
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
  for (const u of uniq(lots.filter((l) => l.tags?.["informal"] !== "1" && !isGarden(l)).map((l) => l.use))) lotItems.push({ label: u, swatch: swArea(LOT_FILL[u] ?? "#ddd", "#b9a77d", sk) });
  if (lots.some(isGarden)) lotItems.push({ label: "garden", swatch: swArea(GARDEN_FILL, "#b9a77d", sk) });
  if (lots.some((l) => l.tags?.["informal"] === "1" && !isGarden(l))) lotItems.push({ label: "informal", swatch: swArea("#d9c3e0", "#b9a77d", sk) });
  if (buildings) lotItems.push({ label: "buildings", swatch: swArea("#7b6a58", "#7b6a58", sk) });
  if (Object.keys(m.blocks).length > 0) lotItems.push({ label: "block", swatch: swArea("#ebe3cf", "#cbbf9f", sk) });
  const districtItems: LegendItem[] = uniq(live(m.districts).map((d) => d.use)).map((u) => ({
    label: u, swatch: swArea("#ffffff", DISTRICT_STROKE[u] ?? "#444", 3 * k, `${f1(sh / 3)} ${f1(sh / 6)}`),
  }));
  const streetItems: LegendItem[] = [];
  const edges = live(m.streetEdges);
  for (const cls of uniq(edges.map((e) => e.class))) {
    const col = STREET_COL[cls] ?? "#ffffff";
    streetItems.push({ label: cls, swatch: (x, y, w, h) => swLine("#6b5d47", 0.55 * fs)(x, y, w, h) + swLine(col, 0.35 * fs, STREET_DASH[cls] !== undefined ? `${f1(0.3 * fs)} ${f1(0.2 * fs)}` : undefined)(x, y, w, h) });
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
    siteItems.push({ label: t, swatch: swDot(lmCol(t), false) });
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
 * FR-82 legend: the symbol kinds this map uses, in columns in a panel outside the map. Font size is
 * maxFs (metres), shrunk only if the columns would be wider than the panel. Returns svg (origin at the
 * panel's top-left x0, y 0) and its height.
 */
function legendSvg(m: Settlement, x0: number, width: number, k: number, buildings: boolean, maxFs: number): { svg: string; height: number } {
  // Layout constants in font-size units: swatch width, gaps, padding, row height, average glyph width.
  const SW = 1.2, GAP = 0.8, PAD = 0.5, ROW = 1.4, CHAR = 0.56, ICON_GAP = 0.4;
  const widths = (groups: LegendGroup[]): number[] =>
    groups.map((g) => Math.max(g.title.length * CHAR * 1.1, ...g.items.map((it) => SW + ICON_GAP + it.label.length * CHAR)));
  const unitGroups = legendGroups(m, k, buildings, 1);
  if (unitGroups.length === 0) return { svg: "", height: 0 };
  const unitW = widths(unitGroups).reduce((a, b) => a + b, 0) + GAP * (unitGroups.length - 1) + 2 * PAD;
  const unitH = 2 * PAD + ROW * (1 + Math.max(...unitGroups.map((g) => g.items.length)));
  const fs = Math.min(maxFs, width / unitW);
  const groups = legendGroups(m, k, buildings, fs);
  const sw = SW * fs, sh = 0.9 * fs, pad = PAD * fs, gap = GAP * fs, rowH = ROW * fs;
  const colW = widths(groups).map((u) => u * fs);
  const totalW = colW.reduce((a, b) => a + b, 0) + gap * (groups.length - 1) + 2 * pad;
  const totalH = unitH * fs;
  const out: string[] = [];
  out.push(`<g font-family="sans-serif" font-size="${f1(fs)}" fill="#222">`);
  out.push(`<rect x="${f1(x0)}" y="0" width="${f1(totalW)}" height="${f1(totalH)}" rx="${f1(0.3 * fs)}" fill="#fbfaf6" stroke="#999" stroke-width="${f1(1.5 * k)}"/>`);
  let cx = x0 + pad;
  groups.forEach((g, i) => {
    const top0 = pad;
    out.push(`<text x="${f1(cx)}" y="${f1(top0 + rowH / 2 + 0.35 * fs)}" font-weight="bold">${esc(g.title)}</text>`);
    g.items.forEach((it, j) => {
      const top = top0 + rowH * (j + 1);
      out.push(it.swatch(cx, top + (rowH - sh) / 2, sw, sh));
      out.push(`<text x="${f1(cx + sw + ICON_GAP * fs)}" y="${f1(top + rowH / 2 + 0.35 * fs)}">${esc(it.label)}</text>`);
    });
    cx += colW[i]! + gap;
  });
  out.push(`</g>`);
  return { svg: out.join(""), height: totalH };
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
