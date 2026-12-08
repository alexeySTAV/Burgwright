// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original (spike). Usage: node spikes/M2/buildings/run.ts <preset> <seed> [res]
// Writes out/<preset>-<seed>.json (plots, buildings, sites) and out/<preset>-<seed>.metrics.json; prints the metrics.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { runSpike } from "./spike.ts";

const HERE = new URL(".", import.meta.url).pathname;
const [preset, seed, rs] = process.argv.slice(2);
const m = JSON.parse(readFileSync(`${HERE}in/${preset}-${seed}.burg.json`, "utf8"));
const res = rs ? +rs : preset === "city" ? 1 : 0.5;
const t0 = Date.now();
const r = runSpike(m, { res });
type V = readonly number[];
function mbr(rr: readonly V[]): [number, number] {
  let best: [number, number] = [Infinity, Infinity], ba = Infinity;
  for (let i = 0; i < rr.length; i++) {
    const a = rr[i]!, b = rr[(i + 1) % rr.length]!; const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!; const L = Math.hypot(dx, dy); if (L < 1e-9) continue;
    const ux = dx / L, uy = dy / L; let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const p of rr) { const s = p[0]! * ux + p[1]! * uy, t = -p[0]! * uy + p[1]! * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const w = s1 - s0, h = t1 - t0; if (w * h < ba) { ba = w * h; best = [Math.min(w, h), Math.max(w, h)]; }
  }
  return best;
}
const q = (a: number[], p: number): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(p * (s.length - 1))]! : NaN; };
const bs = r.buildings.map((b) => { const [w, h] = mbr(b.rect); return { ...b, short: w, long: h, asp: h / w, area: w * h }; });
const countType: Record<string, number> = {};
for (const b of bs) if (b.kind === "S" || b.kind === "S2") countType[b.type] = (countType[b.type] ?? 0) + 1;
const kinds: Record<string, number> = {}; for (const b of bs) kinds[b.type] = (kinds[b.type] ?? 0) + 1;
const exShed = (b: any): boolean => b.area < 20; // stalls and sheds under 20 m2
const namedLong = (b: any): boolean => b.type === "inn_wing" || b.type === "almshouse_row";
const short3 = bs.filter((b) => b.short < 3), short3x = short3.filter((b) => !exShed(b));
const asp5 = bs.filter((b) => b.asp > 5), asp5x = asp5.filter((b) => !namedLong(b));
const cover: Record<string, { plots: number; plotM2: number; builtM2: number; nb: number }> = {};
for (const p of r.plots) { const c = (cover[p.rank] ??= { plots: 0, plotM2: 0, builtM2: 0, nb: 0 }); c.plots++; c.plotM2 += p.area; c.builtM2 += p.built; }
for (const b of bs) { const p = r.plots.find((x) => x.id === b.plot); if (p) cover[p.rank]!.nb++; }
const coverOut = Object.fromEntries(Object.entries(cover).map(([k, c]) => [k, { plots: c.plots, buildings: c.nb, coverPct: +(100 * c.builtM2 / Math.max(1, c.plotM2)).toFixed(1), plotM2: Math.round(c.plotM2) }]));
const narrow33 = r.plots.filter((p) => p.F < 3.3).length, narrow6 = r.plots.filter((p) => p.F < 6 - 0.01).length, wide10 = r.plots.filter((p) => p.F > 10.01 && !p.footpath && !["merchant_house", "inn"].includes(p.type)).length;
const totalPlotM2 = r.plots.reduce((a, p) => a + p.area, 0), commercialPlots = r.plots.filter((p) => p.tags.commercial === "1").length;
const deep60 = r.plots.filter((p) => p.D > 60).length, asp16 = r.plots.filter((p) => p.D / p.F > 16).length;
const fs: Record<string, { plotM: number; builtM: number; passM: number; unbuiltM: number }> = {};
for (const p of r.plots) { const k = String(p.rank); const f = (fs[k] ??= { plotM: 0, builtM: 0, passM: 0, unbuiltM: 0 }); f.plotM += p.F + (p.F2 ?? 0); f.builtM += p.builtFront; f.passM += p.pass ?? 0; if (p.type === "unbuilt") f.unbuiltM += p.F; }
const frontShare = Object.fromEntries(Object.entries(fs).map(([k, f]) => [k, { plotFrontM: Math.round(f.plotM), builtPct: +(100 * f.builtM / Math.max(1, f.plotM)).toFixed(1), passagePct: +(100 * f.passM / Math.max(1, f.plotM)).toFixed(1), unbuiltPlotPct: +(100 * f.unbuiltM / Math.max(1, f.plotM)).toFixed(1) }]));
const core = r.plots.filter((p) => p.rank <= 2), coreCover = +(100 * core.reduce((a, p) => a + p.built, 0) / Math.max(1, core.reduce((a, p) => a + p.area, 0))).toFixed(1);
const f12 = [1, 2].map((k) => fs[k]).filter(Boolean) as { plotM: number; builtM: number }[]; const share12 = +(100 * f12.reduce((a, f) => a + f.builtM, 0) / Math.max(1, f12.reduce((a, f) => a + f.plotM, 0))).toFixed(1);
const elig = r.plots.filter((p) => p.wingEligible), wingShare = +(100 * elig.filter((p) => p.wing).length / Math.max(1, elig.length)).toFixed(1);
const eligR = Object.fromEntries([1, 2, 3, 4].map((k) => { const e = elig.filter((p) => p.rank === k); return [k, `${e.filter((p) => p.wing).length}/${e.length}`]; }));
const metrics = {
  wingShareEligiblePct: wingShare, wingEligible: elig.length, wingFails: r.stats.wingFails, wingEligibleByRank: eligR, remainderGardenPctOfPlotArea: +(100 * r.stats.remainderM2 / Math.max(1, totalPlotM2)).toFixed(1), remainderM2: Math.round(r.stats.remainderM2), overlapM2: +r.stats.overlapM2.toFixed(1), maxFanDeg: +r.stats.maxFanDeg.toFixed(1), cornerPlots2Frontages: r.plots.filter((p) => p.F2 > 0).length,
  depthP10_50_90: [q(r.plots.map((p) => p.D), 0.1), q(r.plots.map((p) => p.D), 0.5), q(r.plots.map((p) => p.D), 0.9)].map((x) => +x.toFixed(1)),
  frontShare, builtFrontagePctRank12: share12, coverRank12Pct: coreCover, pends: r.plots.filter((p) => p.pend).length, retypedShallow: r.plots.filter((p) => p.retyped).length,
  case: `${preset} ${seed}`, res, seconds: +((Date.now() - t0) / 1000).toFixed(1), R1: Math.round(r.R1),
  buildings: bs.length, mainBuildings: bs.filter((b) => b.kind === "S" || b.kind === "S2").length, plots: r.plots.length,
  short3: short3.length, short3_notShed: short3x.length, asp5: asp5.length, asp5_notNamed: asp5x.length, aspMax: +Math.max(...bs.map((b) => b.asp)).toFixed(2), shortMin: +Math.min(...bs.map((b) => b.short)).toFixed(2),
  shortP10_50_90: [q(bs.map((b) => b.short), 0.1), q(bs.map((b) => b.short), 0.5), q(bs.map((b) => b.short), 0.9)].map((x) => +x.toFixed(1)),
  orphanM2: +r.stats.orphanM2.toFixed(1), orphanBlocks: r.stats.orphanBlocks.length, noFrontBlocks: r.stats.noFrontBlocks,
  plotsOwnedM2: Math.round(totalPlotM2), plotsCommercialTag: commercialPlots, yardParcels: 0, commercialParcels: 0,
  coverByRank: coverOut, typeMix: countType, footprintMix: kinds,
  plotsNarrower3_3: narrow33, plotsNarrower6: narrow6, plotsWiderThan10_notAmalg: wide10, relaxedSeries: r.stats.relaxedSeries, plotsDeeper60: deep60, plotAspectOver16: asp16,
  unbuilt: r.stats.unbuiltReasons, noStreetBlocks: r.stats.noStreetBlocks, mergedShallowPlots: r.stats.mergedShallow, footpathPlots: r.plots.filter((p) => p.footpath).length,
  shallowByDistrict: Object.fromEntries(["core", "suburb", "shanty", "market", "religious"].map((d) => [d, [r.plots.filter((p) => p.type === "unbuilt" && p.reason === "shallow" && p.dist === d).length, r.plots.filter((p) => p.dist === d).length]])),
  shallowAreaM2: Math.round(r.plots.filter((p) => p.type === "unbuilt").reduce((a, p) => a + p.area, 0)), builtPlotsPct: +(100 * r.plots.filter((p) => p.type !== "unbuilt").length / r.plots.length).toFixed(1), frontM: Math.round(r.stats.frontM), droppedFrontM: Math.round(r.stats.droppedFrontM), unfrontedEdgeM: Math.round(r.stats.unfrontedM),
  leftAsGenerated: { greenBlocks: r.stats.skippedGreen, greenM2: Math.round(r.stats.skippedGreenM2), holeM2: Math.round(r.stats.holeM2), sites: r.stats.siteCount, siteM2: Math.round(r.stats.siteM2) },
  sample: { shortLt3: short3x.slice(0, 5).map((b) => `${b.type} ${b.short.toFixed(1)}x${b.long.toFixed(1)}`), aspGt5: asp5x.slice(0, 5).map((b) => `${b.type} ${b.short.toFixed(1)}x${b.long.toFixed(1)}`) },
};
const body = JSON.stringify({ plots: r.plots, buildings: r.buildings, sites: r.sites }, (k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v));
writeFileSync(`${HERE}out/${preset}-${seed}.json`, body);
writeFileSync(`${HERE}out/${preset}-${seed}.metrics.json`, JSON.stringify(metrics, null, 1));
console.log(JSON.stringify(metrics, null, 1));
console.log("sha256", createHash("sha256").update(body).digest("hex"));
