// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The §13 Wealth and Households numbers of one generated settlement (Step 29c2), shared by wealth.test.ts and the probe scripts.
import { areaCentroid, polygonArea } from "@burgwright/core/geom";
import type { Settlement } from "@burgwright/core";
import { landValueFromModel } from "../src/index.ts";
import { frontageOf } from "./sweep.ts";

const mean = (a: readonly number[]): number => (a.length === 0 ? NaN : a.reduce((s, x) => s + x, 0) / a.length);
const median = (a: readonly number[]): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]!; };
const pct = (a: readonly number[], q: number): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]!; };
const NOXIOUS = ["tannery", "dyehouse", "slaughterhouse"];

export interface WealthStats {
  n: number; households: Record<string, number>;
  gap: number; inner: number; outer: number; nInner: number; nOuter: number;
  decileTop: number; decileBot: number; frontRatio: number; coreRatio: number; suburbShareBot: number;
  rank12Gap: number; rankBlocks: number;
  noxN: number; noxNear: number; noxNearMean: number; median: number; noxGap: number;
  era: number; vTopMedian: number; v90: number;
  merchantPct: number; innPct: number; courtyard: number; merchantMin: number; innMin: number;
  untagged: number; commercial: number; shopMissing: number; shopExtra: number;
}

export function wealthStats(m: Settlement): WealthStats {
  const market = Object.values(m.landmarks).find((l) => l.type === "market" && l.tags?.["attractor"] === "market-main")?.at ?? Object.values(m.landmarks).find((l) => l.type === "market")!.at;
  const fld = landValueFromModel(m, "town");
  const lay = m.layers.find((l) => l.id === "town");
  const era = lay?.era?.to ?? 1800;
  const res = Object.values(m.lots).filter((l) => l.layer === "town" && l.use === "residential" && l.tags?.["informal"] === undefined);
  const hhs: Record<string, number> = {};
  let untagged = 0, shopMissing = 0, shopExtra = 0;
  const SHOP = ["shop-house", "merchant", "inn", "smithy", "hall-house"];
  const rows = res.map((l) => {
    const h = l.tags?.["household"];
    if (h === undefined) untagged++; else hhs[h] = (hhs[h] ?? 0) + 1;
    if (h !== undefined && SHOP.includes(h) !== (l.tags?.["shop"] === "1")) { if (SHOP.includes(h)) shopMissing++; else shopExtra++; }
    const c = areaCentroid(l.area);
    const e = m.streetEdges[l.frontage];
    let V = NaN;
    if (e !== undefined) {
      let best = e.path[0]!, bd = Infinity;
      for (const q of e.path) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < bd) { bd = d; best = q; } }
      V = fld.frontage([best[0], best[1]], e as never).V;
    }
    return { w: Number(l.tags?.["wealth"] ?? 0), d: Math.hypot(c[0] - market[0], c[1] - market[1]), front: frontageOf(m, l), area: polygonArea(l.area), rank: Number(l.tags?.["rank"] ?? 0), h: h ?? "", suburb: m.districts[m.blocks[l.block]?.district ?? ""]?.use === "suburb", block: l.block, c, V };
  });
  const coreD = rows.map((r) => r.d).sort((a, b) => a - b);
  const R = coreD[Math.floor(0.85 * (coreD.length - 1))]!;
  const inner = rows.filter((r) => r.d <= 0.3 * R).map((r) => r.w), outer = rows.filter((r) => r.d >= 0.7 * R).map((r) => r.w);
  const sorted = [...rows].sort((a, b) => a.w - b.w);
  const k = Math.max(1, Math.floor(sorted.length / 10));
  const bot = mean(sorted.slice(0, k).map((r) => r.front)), top = mean(sorted.slice(-k).map((r) => r.front));
  const dec = (rs: typeof rows): number => { const so = [...rs].sort((a, b) => a.w - b.w), kk = Math.max(1, Math.floor(so.length / 10)); return mean(so.slice(-kk).map((r) => r.front)) / mean(so.slice(0, kk).map((r) => r.front)); };
  const coreRows = rows.filter((r) => !r.suburb);
  // rank 1–2 against rank 3, block by block, where a block has both.
  const byBlock = new Map<string, typeof rows>();
  for (const r of rows) (byBlock.get(r.block) ?? byBlock.set(r.block, []).get(r.block)!).push(r);
  const diffs: number[] = [];
  for (const rs of byBlock.values()) {
    const a = rs.filter((r) => r.rank === 1 || r.rank === 2), b = rs.filter((r) => r.rank === 3);
    if (a.length > 0 && b.length > 0) diffs.push(mean(a.map((r) => r.w)) - mean(b.map((r) => r.w)));
  }
  const nox = Object.values(m.landmarks).filter((l) => NOXIOUS.includes(l.type)).map((l) => l.at);
  const near = rows.filter((r) => nox.some((p) => Math.hypot(p[0] - r.c[0], p[1] - r.c[1]) <= 150)).map((r) => r.w);
  const med = median(rows.map((r) => r.w));
  const topW = sorted.slice(-k).map((r) => r.V).filter((v) => !Number.isNaN(v));
  const allV = rows.map((r) => r.V).filter((v) => !Number.isNaN(v));
  const merchants = rows.filter((r) => r.h === "merchant"), inns = rows.filter((r) => r.h === "inn");
  return {
    n: rows.length, households: hhs, gap: mean(inner) - mean(outer), inner: mean(inner), outer: mean(outer), nInner: inner.length, nOuter: outer.length,
    decileTop: top, decileBot: bot, frontRatio: top / bot, coreRatio: dec(coreRows), suburbShareBot: sorted.slice(0, k).filter((r) => r.suburb).length / k, rank12Gap: mean(diffs), rankBlocks: diffs.length,
    noxN: nox.length, noxNear: near.length, noxNearMean: mean(near), median: med, noxGap: med - mean(near),
    era, vTopMedian: median(topW), v90: pct(allV, 0.9),
    merchantPct: (100 * merchants.length) / rows.length, innPct: (100 * inns.length) / rows.length,
    courtyard: merchants.filter((r) => r.area >= 600).length,
    merchantMin: merchants.length === 0 ? NaN : Math.min(...merchants.map((r) => r.front)), innMin: inns.length === 0 ? NaN : Math.min(...inns.map((r) => r.front)),
    untagged, commercial: Object.values(m.lots).filter((l) => l.layer === "town" && l.use === "commercial").length, shopMissing, shopExtra,
  };
}
