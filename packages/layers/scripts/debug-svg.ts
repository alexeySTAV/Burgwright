// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Throwaway debug renderer (M2 FR-82, dev only, not public API): a settlement model as a flat-colour
// SVG so the seed gallery can be reviewed. M4 builds the real renderer from scratch (§11).
// Usage: node packages/layers/scripts/debug-svg.ts <model.burg.json> [out.svg]
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { deriveBuildings } from "@burgwright/core";
import type { Polygon, ReadonlyModel, Settlement, Vec } from "@burgwright/core";

/** [Amendment 22] High-contrast lot palette: distinct hues, pairwise CIEDE2000 dE >= 15, and >= 15 from BLOCK_FILL (asserted by `assertPalette`). */
const LOT_FILL: Record<string, string> = {
  residential: "#f5d76e", commercial: "#f08c32", civic: "#6f7fd8", religious: "#b88ae0", open: "#b4e68c",
  yard: "#e4e4e4", orchard: "#1f7a5a", agricultural: "#a67c52", industrial: "#5f6b7a",
};
/** Gardens (lots tagged garden=1, use yard; M2 Amendment 7/12): a clear mid green, distinct from `open`. */
const GARDEN_FILL = "#3f9e4a";
const INFORMAL_FILL = "#e8798c";
/** Bare block land no lot covers: loud magenta, hatched (drawn through the `blockhatch` pattern). */
const BLOCK_FILL = "#ff00ff";
const BLOCK_PAINT = "url(#blockhatch)";
const lab = (hex: string): [number, number, number] => {
  const c = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const [r, g, b] = c as [number, number, number];
  const xyz = [(0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047, 0.2126729 * r + 0.7151522 * g + 0.072175 * b, (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883];
  const f = xyz.map((t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)) as [number, number, number];
  return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
};
/** CIEDE2000 colour difference between two #rrggbb colours. */
export const deltaE2000 = (h1: string, h2: string): number => {
  const [L1, a1, b1] = lab(h1), [L2, a2, b2] = lab(h2);
  const rad = Math.PI / 180, deg = 180 / Math.PI;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2;
  const Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
  const hp = (b: number, a: number): number => (b === 0 && a === 0 ? 0 : (Math.atan2(b, a) * deg + 360) % 360);
  const hp1 = hp(b1, ap1), hp2 = hp(b2, ap2);
  const dL = L2 - L1, dC = Cp2 - Cp1;
  let dh = 0;
  if (Cp1 * Cp2 !== 0) { dh = hp2 - hp1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh / 2) * rad);
  const Lb = (L1 + L2) / 2, Cpb = (Cp1 + Cp2) / 2;
  let hb = hp1 + hp2;
  if (Cp1 * Cp2 !== 0) hb = Math.abs(hp1 - hp2) <= 180 ? (hp1 + hp2) / 2 : hp1 + hp2 < 360 ? (hp1 + hp2 + 360) / 2 : (hp1 + hp2 - 360) / 2;
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dTh = 30 * Math.exp(-(((hb - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpb ** 7 / (Cpb ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2), Sc = 1 + 0.045 * Cpb, Sh = 1 + 0.015 * Cpb * T;
  const Rt = -Math.sin(2 * dTh * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
};
/** Asserts the Amendment 22 contrast rule on the lot palette; throws naming the first failing pair. */
export const assertPalette = (min = 15): void => {
  const named: [string, string][] = [...Object.entries(LOT_FILL), ["garden", GARDEN_FILL], ["informal", INFORMAL_FILL], ["block", BLOCK_FILL], ...Object.entries(HOUSEHOLD_FILL).map(([h, c]): [string, string] => [`household ${h}`, c]), ["building", BUILDING_FILL]];
  for (let i = 0; i < named.length; i++) for (let j = i + 1; j < named.length; j++) {
    const de = deltaE2000(named[i]![1], named[j]![1]);
    if (de < min) throw new Error(`gallery palette: ${named[i]![0]} (${named[i]![1]}) vs ${named[j]![0]} (${named[j]![1]}) dE2000 ${de.toFixed(1)} < ${min}`);
  }
};
/** [Amendment 23] Building hue per household type (also asserted: dE >= 15 vs each other, the lot fills and the block paint). */
const HOUSEHOLD_FILL: Record<string, string> = {
  cottage: "#ebb9a0", "row-house": "#a0b9eb", "shop-house": "#3cebd2", "hall-house": "#a03c6e", workshop: "#a0a055",
  smithy: "#873ceb", merchant: "#3c3ca0", inn: "#d2553c", warehouse: "#3cb9d2",
};
/** Buildings of lots with no household (landmarks, civic): the old neutral brown. */
const BUILDING_FILL = "#3a3a3a";
/** Building `use` values drawn as the household hue darker (wings, outbuildings, barns). */
const DARK_USES = new Set(["wing", "outbuilding", "inn-wing", "barn", "warehouse"]);
const darker = (hex: string): string => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, "0")).join("");
const buildingFill = (household: string | undefined, use: string | undefined): string => {
  const base = household !== undefined ? HOUSEHOLD_FILL[household] ?? BUILDING_FILL : BUILDING_FILL;
  return use !== undefined && DARK_USES.has(use) && !(use === "warehouse" && household === "warehouse") ? darker(base) : base;
};
/** Sequential wealth ramp (0 pale to 1 dark purple) for the land-value pane. */
const RAMP: [number, [number, number, number]][] = [[0, [255, 247, 188]], [0.35, [253, 174, 97]], [0.7, [215, 48, 39]], [1, [74, 20, 134]]];
const rampCol = (w: number): string => {
  const t = Math.min(1, Math.max(0, w));
  let i = 0;
  while (i < RAMP.length - 2 && t > RAMP[i + 1]![0]) i++;
  const [t0, c0] = RAMP[i]!, [t1, c1] = RAMP[i + 1]!;
  const u = (t - t0) / (t1 - t0);
  return "#" + c0.map((v, j) => Math.round(v + (c1[j]! - v) * u).toString(16).padStart(2, "0")).join("");
};
const lotWealth = (l: { tags?: Record<string, string> }): number | undefined => {
  const w = Number(l.tags?.["wealth"] ?? NaN);
  return Number.isFinite(w) ? w : undefined;
};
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
  /** "landvalue": lots filled by `wealth` (ramp), attractor sources marked by type, no buildings. */
  mode?: "map" | "landvalue";
}

const centroidOf = (r: readonly Vec[]): Vec => {
  let x = 0, y = 0;
  for (const v of r) { x += v[0]; y += v[1]; }
  return [x / r.length, y / r.length];
};
/** Attractor sources (entities tagged `attractor=<type>`, the same set `landValueFromModel` reads) with a map position. */
function attractorPoints(m: Settlement): { type: string; at: Vec }[] {
  const out: { type: string; at: Vec }[] = [];
  for (const lm of live(m.landmarks)) if (lm.tags?.["attractor"] !== undefined) out.push({ type: lm.tags["attractor"], at: lm.at });
  for (const n of live(m.streetNodes)) if (n.tags?.["attractor"] !== undefined) out.push({ type: n.tags["attractor"], at: n.at });
  for (const g of live(m.gates)) if (g.tags?.["attractor"] !== undefined) out.push({ type: g.tags["attractor"], at: g.at });
  for (const e of live(m.streetEdges)) if (e.tags?.["attractor"] !== undefined) out.push({ type: e.tags["attractor"], at: e.path[Math.floor(e.path.length / 2)]! });
  for (const l of live(m.lots)) if (l.tags?.["attractor"] !== undefined) out.push({ type: l.tags["attractor"], at: centroidOf(l.area.outer) });
  return out;
}

/** Zoom windows for the gallery: a `size` m square around the core, or the longest quay edge's midpoint. Null when the model has no such place. */
export function zoomView(m: Settlement, where: "core" | "water", size = 150): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let c: Vec | null = null;
  if (where === "core") {
    const d = live(m.districts).find((x) => x.use === "core") ?? live(m.districts).find((x) => x.use === "market");
    if (d !== undefined) c = centroidOf(d.area.outer);
    else { const mk = live(m.landmarks).find((l) => l.type === "market"); if (mk !== undefined) c = mk.at; }
  } else {
    let best = 0;
    for (const e of live(m.streetEdges)) if (e.class === "quay") {
      let len = 0;
      for (let i = 1; i < e.path.length; i++) len += Math.hypot(e.path[i]![0] - e.path[i - 1]![0], e.path[i]![1] - e.path[i - 1]![1]);
      if (len > best) { best = len; c = e.path[Math.floor(e.path.length / 2)]!; }
    }
  }
  if (c === null) return null;
  return { minX: c[0] - size / 2, maxX: c[0] + size / 2, minY: c[1] - size / 2, maxY: c[1] + size / 2 };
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
  const lv = opt.mode === "landvalue";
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
  for (const b of live(m.blocks)) map.push(`<path d="${poly(b.area)}" fill="${BLOCK_PAINT}" stroke="#a000a0" stroke-width="${f1(0.6 * k)}"/>`);
  for (const l of live(m.lots)) {
    const w = lv ? lotWealth(l) : undefined;
    const fill = lv ? (w !== undefined ? rampCol(w) : "#cfcfcf") : isGarden(l) ? GARDEN_FILL : l.tags?.["informal"] === "1" ? INFORMAL_FILL : LOT_FILL[l.use] ?? "#ddd";
    map.push(`<path d="${poly(l.area)}" fill="${fill}" fill-rule="evenodd" stroke="#3a3328" stroke-opacity="0.5" stroke-width="${f1(0.4 * k)}"/>`);
  }
  if (opt.buildings !== false && !lv) {
    // One path per fill colour (household hue; wings, outbuildings and barns the same hue darker).
    const byFill = new Map<string, string[]>();
    for (const l of live(m.lots)) for (const b of deriveBuildings(m as unknown as ReadonlyModel, l.id)) {
      const fill = buildingFill(l.tags?.["household"], b.use);
      if (!byFill.has(fill)) byFill.set(fill, []);
      byFill.get(fill)!.push(poly(b.footprint));
      buildingParts++;
    }
    for (const fill of [...byFill.keys()].sort()) map.push(`<path d="${byFill.get(fill)!.join("")}" fill="${fill}" stroke="#2a2218" stroke-opacity="0.6" stroke-width="${f1(0.25 * k)}"/>`);
    // Noxious trades: the lot gets a heavy black-and-red outline.
    for (const l of live(m.lots)) if (l.tags?.["trade"] !== undefined) map.push(`<path d="${poly(l.area)}" fill="none" stroke="#000" stroke-width="${f1(2.2 * k)}"/><path d="${poly(l.area)}" fill="none" stroke="#ff2020" stroke-width="${f1(1.1 * k)}"/>`);
  }
  // District outlines sit above the lots: heavy dashed lines in saturated hues no lot fill uses.
  for (const d of live(m.districts)) {
    const c = DISTRICT_STROKE[d.use] ?? "#444";
    map.push(`<path d="${poly(d.area)}" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="${f1(6 * k)}" stroke-linejoin="round"/>`);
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
  if (lv) {
    for (const a of attractorPoints(m)) {
      const r = Math.max(5, 5 * k), col = lmCol(a.type);
      map.push(`<path d="M${f1(a.at[0])} ${f1(a.at[1] - r)}L${f1(a.at[0] + r)} ${f1(a.at[1])}L${f1(a.at[0])} ${f1(a.at[1] + r)}L${f1(a.at[0] - r)} ${f1(a.at[1])}Z" fill="${col}" stroke="#fff" stroke-width="${f1(1.5 * k)}"/><path d="M${f1(a.at[0] - r)} ${f1(a.at[1] - r)}L${f1(a.at[0] + r)} ${f1(a.at[1] + r)}M${f1(a.at[0] - r)} ${f1(a.at[1] + r)}L${f1(a.at[0] + r)} ${f1(a.at[1] - r)}" stroke="#000" stroke-width="${f1(1 * k)}"/>`);
    }
  }
  // Landmarks are dots only, no names; noxious-trade landmarks get a red ring.
  if (!lv) for (const lm of live(m.landmarks)) if (lm.tags?.["trade"] !== undefined) map.push(`<circle cx="${f1(lm.at[0])}" cy="${f1(lm.at[1])}" r="${f1(Math.max(6, 7 * k))}" fill="none" stroke="#ff2020" stroke-width="${f1(Math.max(1.5, 2 * k))}"/>`);
  if (!lv) for (const lm of live(m.landmarks)) map.push(`<circle cx="${f1(lm.at[0])}" cy="${f1(lm.at[1])}" r="${f1(Math.max(3, 4 * k))}" fill="${lmCol(lm.type)}" stroke="#fff" stroke-width="${f1(1.2 * k)}"/>`);

  // Panel below the map: title, scale bar, legend (all in metres of the map, so sizes follow k).
  const LEG_FS = 14 * k;
  const legend = legendSvg(m, f.minX + 10 * k, w - 20 * k, k, buildingParts > 0, LEG_FS, lv);
  const headH = 30 * k;
  const panelH = headH + legend.height + 14 * k;
  const totalH = h + panelH;
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${Math.round((px * totalH) / w)}" viewBox="${f1(f.minX)} ${f1(-f.maxY)} ${f1(w)} ${f1(totalH)}">`);
  out.push(`<rect x="${f1(f.minX)}" y="${f1(-f.maxY)}" width="${f1(w)}" height="${f1(totalH)}" fill="#ffffff"/>`);
  out.push(`<defs><pattern id="blockhatch" patternUnits="userSpaceOnUse" width="${f1(6 * k)}" height="${f1(6 * k)}" patternTransform="rotate(45)"><rect width="${f1(6 * k)}" height="${f1(6 * k)}" fill="${BLOCK_FILL}"/><rect width="${f1(2 * k)}" height="${f1(6 * k)}" fill="#7a007a"/></pattern></defs>`);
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
function legendGroups(m: Settlement, k: number, buildings: boolean, fs: number, lv = false): LegendGroup[] {
  const sh = 0.9 * fs, sk = 2 * k;
  const lots = live(m.lots);
  const lotItems: LegendItem[] = [];
  for (const u of uniq(lots.filter((l) => l.tags?.["informal"] !== "1" && !isGarden(l)).map((l) => l.use))) lotItems.push({ label: u, swatch: swArea(LOT_FILL[u] ?? "#ddd", "#b9a77d", sk) });
  if (lots.some(isGarden)) lotItems.push({ label: "garden", swatch: swArea(GARDEN_FILL, "#b9a77d", sk) });
  if (lots.some((l) => l.tags?.["informal"] === "1" && !isGarden(l))) lotItems.push({ label: "informal", swatch: swArea(INFORMAL_FILL, "#b9a77d", sk) });
  const buildingItems: LegendItem[] = [];
  if (buildings) {
    const hhs = uniq(lots.map((l) => l.tags?.["household"]));
    for (const h of hhs) buildingItems.push({ label: h, swatch: swArea(HOUSEHOLD_FILL[h] ?? BUILDING_FILL, "#2a2218", sk) });
    if (hhs.length > 0) buildingItems.push({ label: "wing/outbldg (darker)", swatch: swArea(darker(HOUSEHOLD_FILL[hhs[0]!] ?? BUILDING_FILL), "#2a2218", sk) });
    buildingItems.push({ label: "other building", swatch: swArea(BUILDING_FILL, "#2a2218", sk) });
    if (lots.some((l) => l.tags?.["trade"] !== undefined) || live(m.landmarks).some((l) => l.tags?.["trade"] !== undefined)) buildingItems.push({ label: "noxious trade", swatch: swArea("none", "#ff2020", 2 * k) });
  }
  if (Object.keys(m.blocks).length > 0) lotItems.push({ label: "block (no lot)", swatch: swArea(BLOCK_PAINT, "#a000a0", sk) });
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
  if (lv) {
    const wItems: LegendItem[] = [0, 0.25, 0.5, 0.75, 1].map((w) => ({ label: `wealth ${w}`, swatch: swArea(rampCol(w), "#b9a77d", sk) }));
    if (lots.some((l) => lotWealth(l) === undefined)) wItems.push({ label: "no wealth", swatch: swArea("#cfcfcf", "#b9a77d", sk) });
    const aItems: LegendItem[] = uniq(attractorPoints(m).map((a) => a.type)).map((t) => ({ label: t, swatch: swDot(lmCol(t), true) }));
    return [{ title: "Land value (lot wealth)", items: wItems }, { title: "Attractors", items: aItems }, { title: "Streets", items: streetItems }, { title: "Water, terrain", items: waterItems }].filter((g) => g.items.length > 0);
  }
  return [
    { title: "Lots", items: lotItems },
    { title: "Buildings (household)", items: buildingItems },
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
function legendSvg(m: Settlement, x0: number, width: number, k: number, buildings: boolean, maxFs: number, lv = false): { svg: string; height: number } {
  // Layout constants in font-size units: swatch width, gaps, padding, row height, average glyph width.
  const SW = 1.2, GAP = 0.8, PAD = 0.5, ROW = 1.4, CHAR = 0.56, ICON_GAP = 0.4;
  const widths = (groups: LegendGroup[]): number[] =>
    groups.map((g) => Math.max(g.title.length * CHAR * 1.1, ...g.items.map((it) => SW + ICON_GAP + it.label.length * CHAR)));
  const unitGroups = legendGroups(m, k, buildings, 1, lv);
  if (unitGroups.length === 0) return { svg: "", height: 0 };
  const unitW = widths(unitGroups).reduce((a, b) => a + b, 0) + GAP * (unitGroups.length - 1) + 2 * PAD;
  const unitH = 2 * PAD + ROW * (1 + Math.max(...unitGroups.map((g) => g.items.length)));
  const fs = Math.min(maxFs, width / unitW);
  const groups = legendGroups(m, k, buildings, fs, lv);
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
