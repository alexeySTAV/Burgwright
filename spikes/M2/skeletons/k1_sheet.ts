// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike M2/skeletons K1a). Street-only sheet: rows = sites, columns = skeleton (normalised) + 4 eras.
// Usage: node k1_sheet.ts [type]  (run fit.ts first) -> out/K1/<type>.png
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { ERAS, load, type V } from "./skeleton.ts";
const HERE = new URL("./", import.meta.url).pathname, TYPE = process.argv[2] ?? "linear-market", D = `${HERE}out/K1/${TYPE}/`;
const REP = JSON.parse(readFileSync(`${D}report.json`, "utf8")), SITES = Object.keys(REP).filter((k) => !REP[k].notApplicable), PW = 300, WIN = Number(process.env.WIN ?? 600), SC = PW / WIN, GAP = 8, LAB = 18;
const W = { market: 7, main: 6, street: 4.5, lane: 3, path: 1.6 }, COL: Record<string, string> = { market: "#b8650f", main: "#222", street: "#444", lane: "#666", path: "#888" };
const raw = JSON.parse(readFileSync(`${HERE}types/${TYPE}.json`, "utf8"));
const NEW = "#c0392b";
let svg = "";
const panel = (x0: number, y0: number, title: string, body: string, w = PW, h = PW) =>
  `<g transform="translate(${x0},${y0})"><rect width="${w}" height="${h}" fill="#f4f1ea" stroke="#999"/><clipPath id="c${x0}_${y0}"><rect width="${w}" height="${h}"/></clipPath><g clip-path="url(#c${x0}_${y0})">${body}</g><text x="4" y="-4" font-size="11" font-family="sans-serif">${title}</text></g>`;
const poly = (r: V[], f: string, tx: (p: V) => string) => `<polygon points="${r.map(tx).join(" ")}" fill="${f}" stroke="none"/>`;
const line = (path: V[], tx: (p: V) => string, cls: string, sc: number, col: string, dash = false) =>
  `<polyline points="${path.map(tx).join(" ")}" fill="none" stroke="${col}" stroke-width="${Math.max(0.8, (W as any)[cls] * sc)}" ${dash ? 'stroke-dasharray="3,2"' : ""} stroke-linecap="round" stroke-linejoin="round"/>`;
// skeleton column: all edges, coloured by since stage
const stageCol = (s: number) => (s <= 1250 ? "#222" : s <= 1600 ? "#2a6f97" : s <= 1850 ? "#2a9d8f" : "#c0392b");
const sk = load(raw, new Set());
const tn = (p: V) => `${(p[0] * 0.3 + PW / 2).toFixed(1)},${(PW / 2 - p[1] * 0.3).toFixed(1)}`;
let body = sk.edges.map((e) => line(e.path, tn, e.cls, 0.3, stageCol(e.since), e.until !== undefined)).join("");
for (const [n, a] of Object.entries(sk.anchors)) body += `<circle cx="${tn(a.at).split(",")[0]}" cy="${tn(a.at).split(",")[1]}" r="3" fill="none" stroke="#c0392b"/><text x="${+tn(a.at).split(",")[0]! + 4}" y="${+tn(a.at).split(",")[1]! - 4}" font-size="8" font-family="sans-serif">${n}</text>`;
const H = LAB + SITES.length * (PW + LAB + GAP) + 6;
const out: string[] = [];
const sitePanel = (name: string, y: number, ph: number) => {
  const cur = JSON.parse(readFileSync(`${D}${name}-cur.json`, "utf8")), site = JSON.parse(readFileSync(`${D}${name}-site.json`, "utf8"));
  const x0 = GAP + (PW + GAP) * (1 + ERAS.indexOf(y));
  void x0; void cur; void site; void ph;
};
void sitePanel;
let xs = "";
xs += panel(GAP, LAB, `skeleton (normalised, ${raw.id}); colour = stage 1250/1600/1850/1930`, body);
const years = ERAS;
SITES.forEach((name, r) => {
  const y0 = LAB + r * (PW + LAB + GAP);
  if (r === 0) xs += ""; else xs += panel(GAP, y0, r === 1 ? "" : "", r === 1 ? body : body); // placeholder replaced below
  const site = JSON.parse(readFileSync(`${D}${name}-site.json`, "utf8")); void site;
});
// simple layout: col 0 = site label + skeleton (row 0 only), cols 1..4 eras
svg = ""; let sx = "";
SITES.forEach((name, r) => {
  const y0 = LAB + r * (PW + LAB + GAP);
  const site = JSON.parse(readFileSync(`${D}${name}-site.json`, "utf8"));
  const tx = (p: V) => `${(p[0] * SC + PW / 2).toFixed(1)},${(PW / 2 - p[1] * SC).toFixed(1)}`;
  sx += panel(GAP, y0, r === 0 ? "skeleton, normalised (all optional groups on)" : name, r === 0 ? body : `<text x="8" y="20" font-size="13" font-family="sans-serif">${name}</text>`);
  ERAS.forEach((y, c) => {
    const inp = JSON.parse(readFileSync(`${D}inputs/${name}-${y}.json`, "utf8")), prev = c ? new Set(JSON.parse(readFileSync(`${D}inputs/${name}-${ERAS[c - 1]}.json`, "utf8")).edges.map((e: any) => e.id)) : new Set<string>();
    let b = "";
    for (const w of site.water) b += poly(w, "#b9cdd6", tx);
    for (const rs of inp.reserved) if (rs.poly && rs.kind !== "water") b += poly(rs.poly.outer, rs.kind === "market" ? "#ece1c4" : "#d8cdbd", tx);
    for (const l of inp.landmarks) b += poly(l.footprint, "#c9b79c", tx);
    const order = { path: 0, lane: 1, street: 2, main: 3, market: 4 } as any;
    for (const e of [...inp.edges].sort((a: any, b2: any) => order[a.cls] - order[b2.cls])) b += line(e.path, tx, e.cls, SC * 1.6, c && !prev.has(e.id) ? NEW : COL[e.cls]!);
    sx += panel(GAP + (PW + GAP) * (1 + c), y0, `${name} ${y}: ${inp.edges.length} edges`, b);
  });
});
const WW = GAP + 5 * (PW + GAP);
const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${WW}" height="${H}" viewBox="0 0 ${WW} ${H}"><rect width="${WW}" height="${H}" fill="#fff"/>${sx}<text x="${GAP}" y="${H - 4}" font-size="9" font-family="sans-serif" fill="#444">${WIN} m windows centred on the market; red = edge new since the previous column; orange = market edges</text></svg>`;
writeFileSync(`${HERE}out/K1/${TYPE}${WIN === 600 ? "" : "-w" + WIN}.svg`, s);
execFileSync("rsvg-convert", ["-o", `${HERE}out/K1/${TYPE}${WIN === 600 ? "" : "-w" + WIN}.png`, `${HERE}out/K1/${TYPE}${WIN === 600 ? "" : "-w" + WIN}.svg`]);
console.log("ok", WW, H);
