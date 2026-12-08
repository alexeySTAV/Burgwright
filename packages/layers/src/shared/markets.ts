// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Secondary markets (M2 §6.5.4, FR-35): floor(P / MARKET_EXTRA_POPULATION) typed markets. The first is a
// `fish` market at the waterfront when the town has water; the rest sit just inside a gate (walled) or where
// an approach road enters the envelope, cycling the profile's other goods. Each merges the lots of one
// frontage run into one open lot.
import { areaCentroid, dist, polygonArea, polygonsOverlap, polylineIntersectsPolygonInterior } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import type { Rng } from "@burgwright/core";
import { convexHull } from "../geom2/util.ts";
import { intersectionArea } from "../geom2/boolean.ts";
import { MARKET_AREA, MARKET_SPACING, MARKET_WATER_REACH } from "../tuning.ts";
import type { CultureProfile } from "../culture/index.ts";
import type { StreetGraph } from "./graph.ts";
import type { LotOut } from "./lots.ts";
import type { Site } from "./site.ts";

export interface MarketPlacement { goods: string; name: string; poly: Polygon; from: LotOut[]; edge: number; block: number }

export interface MarketInput {
  count: number;
  g: StreetGraph;
  site: Site;
  culture: CultureProfile;
  market: Vec;
  /** Lots a market may take (strip lots with no use yet). */
  free: readonly LotOut[];
  /** Every lot and polygon a merged lot must not overlap besides the ones it replaces. */
  others: readonly Polygon[];
  /** Gate positions (walled) or approach entry points (unwalled), in the order to try. */
  sites: readonly Vec[];
  rng: Rng;
  /** The blocks (indexed as LotOut.block): the merged lot must lie inside its block. */
  blocks: readonly Polygon[];
}

export function placeMarkets(inp: MarketInput): MarketPlacement[] {
  const { g, site } = inp;
  const out: MarketPlacement[] = [];
  const taken = new Set<LotOut>();
  const centres: Vec[] = [inp.market];
  const cent = new Map(inp.free.map((l) => [l, areaCentroid(l.poly)] as const));
  const paths = g.live().map((e) => e.path);
  const waterCut = site.waterCut();

  const build = (seed: LotOut): { poly: Polygon; from: LotOut[] } | null => {
    const sc = cent.get(seed)!;
    const mates = inp.free.filter((l) => !taken.has(l) && l !== seed && l.block === seed.block && l.edge === seed.edge && dist(cent.get(l)!, sc) <= 120)
      .sort((a, b) => dist(cent.get(a)!, sc) - dist(cent.get(b)!, sc));
    const from = [seed];
    let hull = convexHull(seed.poly.outer);
    for (let k = 0; ; k++) {
      const a = polygonArea({ outer: hull });
      if (a >= MARKET_AREA[0]) {
        if (a > MARKET_AREA[1]) return null;
        break;
      }
      const m = mates[k];
      if (m === undefined) return null;
      from.push(m);
      hull = convexHull(from.flatMap((l) => l.poly.outer));
    }
    const poly: Polygon = { outer: hull };
    const fromSet = new Set(from);
    if (intersectionArea(inp.blocks[seed.block]!, poly) < polygonArea(poly) - 0.05) return null;
    if (inp.others.some((o) => polygonsOverlap(o, poly) && intersectionArea(o, poly) > 0.2)) return null;
    if (inp.free.some((l) => !fromSet.has(l) && polygonsOverlap(l.poly, poly) && intersectionArea(l.poly, poly) > 0.2)) return null;
    if (waterCut.some((w) => polygonsOverlap(w, poly) && intersectionArea(w, poly) > 0.05)) return null;
    if (paths.some((p) => polylineIntersectsPolygonInterior(p, poly))) return null;
    return { poly, from };
  };
  const farEnough = (c: Vec): boolean => centres.every((q) => dist(q, c) >= MARKET_SPACING);
  const tryLots = (cands: LotOut[], goods: { goods: string; name: string }): boolean => {
    for (const l of cands) {
      if (taken.has(l) || !farEnough(cent.get(l)!)) continue;
      const b = build(l);
      if (b === null || !farEnough(areaCentroid(b.poly))) continue;
      b.from.forEach((x) => taken.add(x));
      centres.push(areaCentroid(b.poly));
      out.push({ goods: goods.goods, name: goods.name, poly: b.poly, from: b.from, edge: l.edge, block: l.block });
      return true;
    }
    return false;
  };

  const goodsList = inp.culture.marketGoods;
  const fish = goodsList.find((x) => x.goods === "fish");
  const rest = goodsList.filter((x) => x.goods !== "fish");
  let cycle = 0;
  let remaining = inp.count;
  if (remaining > 0 && fish !== undefined) {
    const wet = inp.free.filter((l) => site.waterDist(cent.get(l)!, MARKET_WATER_REACH) <= MARKET_WATER_REACH);
    wet.sort((a, b) => Number(g.edges[b.edge]!.role === "quay") - Number(g.edges[a.edge]!.role === "quay") || dist(cent.get(a)!, inp.market) - dist(cent.get(b)!, inp.market));
    if (tryLots(wet, fish)) remaining--;
  }
  const usedSites = new Set<number>();
  while (remaining > 0 && rest.length > 0) {
    let placed = false;
    for (let si = 0; si < inp.sites.length && !placed; si++) {
      if (usedSites.has(si)) continue;
      const pt = inp.sites[si]!;
      const cands = inp.free.filter((l) => dist(cent.get(l)!, pt) <= 120).sort((a, b) => dist(cent.get(a)!, pt) - dist(cent.get(b)!, pt));
      const goods = rest[cycle % rest.length]!;
          if (tryLots(cands, goods)) { usedSites.add(si); cycle++; remaining--; placed = true; }
    }
    if (!placed) break;
  }
  // Fewer gate / entry sites than markets (one approach, a castle on the axis): fill the rest with the free lots
  // nearest the main market that keep MARKET_SPACING from every market placed.
  while (remaining > 0 && rest.length > 0) {
    const cands = inp.free.filter((l) => !taken.has(l)).sort((a, b) => dist(cent.get(a)!, inp.market) - dist(cent.get(b)!, inp.market));
    if (!tryLots(cands, rest[cycle % rest.length]!)) break;
    cycle++;
    remaining--;
  }
  return out;
}
