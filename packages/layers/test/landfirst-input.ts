// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28b test input: the land-first footprint and mains run on a generated model's site, market plaza,
// citadel and approach routes (the modules are not yet wired into organic.streets).
import { streamFor } from "@burgwright/core";
import type { LayerContext, Settlement } from "@burgwright/core";
import { areaCentroid } from "@burgwright/core/geom";
import type { Polygon, Vec } from "@burgwright/core/geom";
import { requireCulture } from "../src/culture/index.ts";
import { QUAY_OFFSET_M } from "../src/shared/quays.ts";
import { makeSite } from "../src/shared/site.ts";
import { coreArea, footprint } from "../src/shared/landfirst/footprint.ts";
import { mains } from "../src/shared/landfirst/mains.ts";
import { sizePlan } from "../src/size/model.ts";
import { gen } from "./sweep.ts";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Approach routes: chains of role=approach edges from each frame node to the market's nearest node. */
export function approaches(m: Settlement, market: Vec): Vec[][] {
  const edges = Object.keys(m.streetEdges).sort().map((k) => m.streetEdges[k]!).filter((e) => e.layer === "town" && e.tags?.["role"] === "approach" && e.demolishedBy === undefined);
  const at = (id: string): Vec => m.streetNodes[id]!.at as Vec;
  const adj = new Map<string, { to: string; e: (typeof edges)[number] }[]>();
  for (const e of edges) {
    for (const [a, b] of [[e.from, e.to], [e.to, e.from]] as const) { let l = adj.get(a); if (l === undefined) adj.set(a, (l = [])); l.push({ to: b, e }); }
  }
  const nodes = [...adj.keys()].sort();
  // Sources: every approach node near the market (approaches end on the plaza ring, not on one node).
  const dm = (n: string): number => Math.hypot(at(n)[0] - market[0], at(n)[1] - market[1]);
  const near = Math.min(...nodes.map(dm)) + 60;
  const srcs = nodes.filter((n) => dm(n) <= near);
  const dist = new Map<string, number>(srcs.map((n) => [n, 0])), prev = new Map<string, { n: string; e: (typeof edges)[number] }>();
  const open = new Set(srcs);
  while (open.size > 0) {
    const u = [...open].sort((a, b) => dist.get(a)! - dist.get(b)! || (a < b ? -1 : 1))[0]!;
    open.delete(u);
    for (const { to, e } of adj.get(u) ?? []) {
      let L = 0;
      for (let i = 1; i < e.path.length; i++) L += Math.hypot(e.path[i]![0] - e.path[i - 1]![0], e.path[i]![1] - e.path[i - 1]![1]);
      const nd = dist.get(u)! + L;
      if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, { n: u, e }); open.add(to); }
    }
  }
  const f = m.frame;
  const onFrame = (p: Vec): boolean => Math.abs(p[0] - f.minX) < 1 || Math.abs(p[0] - f.maxX) < 1 || Math.abs(p[1] - f.minY) < 1 || Math.abs(p[1] - f.maxY) < 1;
  const out: Vec[][] = [];
  for (const n of nodes) {
    if (!onFrame(at(n)) || !dist.has(n)) continue;
    const pl: Vec[] = [at(n)];
    for (let cur = n; prev.has(cur); ) {
      const p = prev.get(cur)!;
      const path = (p.e.from === cur ? p.e.path : [...p.e.path].reverse()) as Vec[];
      pl.push(...path.slice(1));
      cur = p.n;
    }
    out.push(pl);
  }
  return out;
}

/** The land-first inputs read from a generated model: site, plaza, market, citadel, approach routes, population. */
export function inputs(m: Settlement, noRoutes = false) {
  const L = m.layers.find((l) => l.id === "town")!;
  const P = (L.params as { population: number }).population;
  const shanty = (L.params as { shanty?: boolean }).shanty === true;
  const site = makeSite({ frame: m.frame, below: m } as unknown as LayerContext);
  const lms = Object.keys(m.landmarks).sort().map((k) => m.landmarks[k]!);
  const mk = lms.find((l) => l.type === "market")!;
  const plaza: Polygon = mk.lot !== undefined && mk.lot !== null && m.lots[mk.lot] !== undefined ? (m.lots[mk.lot]!.area as Polygon) : { outer: [[mk.at[0] - 20, mk.at[1] - 20], [mk.at[0] + 20, mk.at[1] - 20], [mk.at[0] + 20, mk.at[1] + 20], [mk.at[0] - 20, mk.at[1] + 20]] };
  const market = areaCentroid(plaza);
  const castle = lms.find((l) => l.type === "castle" && l.footprint !== undefined);
  const citadel = castle !== undefined ? (castle.footprint as Polygon) : null;
  const routes = noRoutes ? [] : approaches(m, market);
  // Step 29c1: the culture and port inputs that switch the 7b land-value field on (rank and wealth, §6.5.8).
  const lp = L.params as { culture?: string; port?: boolean; mint?: boolean };
  const quays = Object.keys(m.streetEdges).sort().map((k) => m.streetEdges[k]!).filter((e) => e.class === "quay" && e.layer === "town").map((e) => e.path as Vec[]);
  const lf = { culture: requireCulture(lp.culture), port: lp.port === true, mint: lp.mint === true, year: L.era?.to ?? 1800, ...(lp.port === true ? { quays, quayW: 2 * QUAY_OFFSET_M } : {}) };
  return { site, plaza, market, citadel, routes, population: P, shanty, lf };
}

/** `noRoutes`: run without approach routes (field and bridge mains only), to exercise bridge mains on a split footprint. */
export function run(m: Settlement, noRoutes = false) {
  const { site, plaza, market, citadel, routes, population: P, shanty } = inputs(m, noRoutes);
  const A = coreArea(sizePlan(P, "town", { shanty }));
  const fp = footprint(site, plaza, citadel, A, streamFor(m.seed, "town", "footprint"), { approaches: routes });
  const ms = mains({ site, fp, plaza, market, approaches: routes, population: P, rng: streamFor(m.seed, "town", "mains") });
  return { fp, ms, A, plaza, citadel, routes, site, population: P };
}

/** Source hash of the generator (packages/core/src, packages/layers/src; land-first included since Step 28e). */
function sourceHash(): string {
  const h = createHash("sha256");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const walk = (dir: string): void => {
    for (const f of readdirSync(dir, { withFileTypes: true }).map((d) => d.name + (d.isDirectory() ? "/" : "")).sort()) {
      const p = join(dir, f);
      if (f.endsWith("/")) walk(p);
      else if (f.endsWith(".ts") || f.endsWith(".js") || f.endsWith(".json")) h.update(p.slice(root.length)).update(readFileSync(p));
    }
  };
  walk(join(root, "core/src/"));
  walk(join(root, "layers/src/"));
  return h.digest("hex").slice(0, 16);
}
let hashMemo: string | null = null;

/** gen() with a disk cache keyed by preset, seed and the generator's source hash (os.tmpdir()), so the land-first
 *  test files share their generated inputs. A cache miss runs gen() (violations and validation asserted). */
export function genCached(preset: string, seed: string): Settlement {
  hashMemo ??= sourceHash();
  const dir = join(tmpdir(), "burgwright-landfirst-cache");
  const f = join(dir, `${preset}-${seed}-${hashMemo}.json`);
  if (existsSync(f)) return JSON.parse(readFileSync(f, "utf8")) as Settlement;
  const m = gen(preset, seed);
  mkdirSync(dir, { recursive: true });
  writeFileSync(f, JSON.stringify(m));
  return m;
}
