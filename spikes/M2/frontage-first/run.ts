// Spike M2/frontage-first F1 harness. Throwaway. Usage: node spikes/M2/frontage-first/run.ts <preset> <seed> [outdir]
// Replaces strategy "organic.streets" by a spike strategy that copies the PREFIX of buildTownLandFirst
// (steps 1-2: entries, market, plaza, approach routes + crossings) and then calls the product `mains()` only.
// No split, reserves, plots, calibration, ribbons. A footprint is built ONCE (nominal A_core) because mains() needs its
// raster (wet/slope/mask); that is the only dependency on the footprint, and nothing from it is emitted.
import { createRegistries, generate, streamFor } from "@burgwright/core";
import type { LayerContext, LayerOutput, StreetEdge, StreetNode, Rng } from "@burgwright/core";
import { registerLayers } from "@burgwright/layers";
import { registerBuiltins } from "../../../packages/core/src/builtin.ts";
import { writeFileSync } from "node:fs";
import { debugSvg } from "../../../packages/layers/scripts/debug-svg.ts";
import { makeSite } from "../../../packages/layers/src/shared/site.ts";
import { chooseEntries, defaultApproaches, routeApproaches, classifyByRadius } from "../../../packages/layers/src/shared/approach.ts";
import { StreetGraph } from "../../../packages/layers/src/shared/graph.ts";
import { Obstacles } from "../../../packages/layers/src/shared/obstacles.ts";
import { chooseMarket, plazaPolygon } from "../../../packages/layers/src/strategies/organic-streets.ts";
import { routePolylines } from "../../../packages/layers/src/shared/landfirst/wire.ts";
import { coreArea, footprint } from "../../../packages/layers/src/shared/landfirst/footprint.ts";
import { mains } from "../../../packages/layers/src/shared/landfirst/mains.ts";
import { sizePlan } from "../../../packages/layers/src/size/model.ts";
import { makeEnvelope } from "../../../packages/layers/src/shared/envelope.ts";
import { angleOf, sub } from "../../../packages/layers/src/geom2/util.ts";
import { LF_WIDTH, MAINS_CITY_POPULATION } from "../../../packages/layers/src/tuning.ts";
import { areaCentroid } from "@burgwright/core/geom";
import type { Vec } from "@burgwright/core/geom";

const [preset = "town", seed = "s0", outDir = new URL("out/F1/", import.meta.url).pathname] = process.argv.slice(2);
const T: Record<string, number> = {};
const lap = (k: string, t0: number): void => { T[k] = Math.round(performance.now() - t0); };
let stats: Record<string, number> = {};

function spikeGenerate(ctx: LayerContext): LayerOutput {
  const p = ctx.layer.params as { population: number; port?: boolean };
  const P = p.population;
  const rng = (...path: (string | number)[]): Rng => ctx.rng("town", 0, ...path);
  let t0 = performance.now();
  const site = makeSite(ctx);
  lap("site", t0); t0 = performance.now();
  const size = sizePlan(P, "town", {});
  const rivers = site.water.bodies.filter((w) => w.type === "river").length;
  const entries: Vec[] = chooseEntries(site, defaultApproaches(rivers), rng("entries"));
  const plazaArea = Math.min(12000, Math.max(1500, 0.9 * P));
  const plazaR = Math.sqrt(plazaArea / Math.PI) * 1.3;
  const market = chooseMarket(site, entries, p.port === true, plazaR + 20, rng("market"), size.builtDiameterM / 2);
  if (market === null) throw new Error("no market");
  const plaza = plazaPolygon(market, plazaArea, rng("plaza"));
  const g = new StreetGraph();
  const mk = g.node(market, "junction");
  const reserved = new Obstacles();
  entries.forEach((e, k) => { routeApproaches(g, site, [e], { count: 1, population: P, target: mk, reserved, builtRadius: size.builtDiameterM / 2, rng: rng("approach", k), route: k }); });
  const rCore0 = Math.sqrt(coreArea(size) / Math.PI);
  classifyByRadius(g, market, rCore0);
  const routes = routePolylines(g, mk);
  lap("routes+crossings", t0); t0 = performance.now();
  const layerKey = ctx.layer.seed ?? ctx.layer.id;
  const fp = footprint(site, plaza, null, coreArea(size), streamFor(ctx.below.seed, layerKey, "footprint"), { approaches: routes.map((r) => r.pl) });
  lap("raster", t0); t0 = performance.now();
  const ms = mains({ site, fp, plaza, market, approaches: routes.map((r) => r.pl), population: P, citadel: null, rng: streamFor(ctx.below.seed, layerKey, "mains") });
  lap("mains", t0);
  void makeEnvelope; void angleOf; void sub; void areaCentroid; void LF_WIDTH; void MAINS_CITY_POPULATION;
  // Emit: graph (routes + crossings) then mains as extra edges. Not a valid network, only for looking at.
  const em = g.emit(ctx.ids, ctx.layer.id);
  const nodes: StreetNode[] = [...em.nodes], edges: StreetEdge[] = [...em.edges];
  const nodeAt = new Map<string, string>();
  const nodeFor = (v: Vec): string => {
    const k = `${Math.round(v[0] * 10)},${Math.round(v[1] * 10)}`;
    let id = nodeAt.get(k);
    if (id === undefined) { id = ctx.ids.next("streetNodes"); nodeAt.set(k, id); nodes.push({ id, layer: ctx.layer.id, origin: "generated", at: v }); }
    return id;
  };
  const roadW = LF_WIDTH.main[P >= MAINS_CITY_POPULATION ? 1 : 0];
  for (const m of ms.mains) {
    if (m.path.length < 2) continue;
    edges.push({ id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated", from: nodeFor(m.path[0]!), to: nodeFor(m.path.at(-1)!), class: m.kind === "approach" ? "avenue" : "lane", path: m.path, widthM: roadW, tags: { role: "main" } } as StreetEdge);
  }
  // plaza as a plaza-role ring edge
  const pr = plaza.outer;
  edges.push({ id: ctx.ids.next("streetEdges"), layer: ctx.layer.id, origin: "generated", from: nodeFor(pr[0]!), to: nodeFor(pr[0]!), class: "street", path: [...pr, pr[0]!], widthM: 6, tags: { role: "plaza" } } as StreetEdge);
  stats = { P, entries: entries.length, routes: routes.length, mains: ms.mains.length, crossings: g.live().filter((e) => e.crossing !== undefined).length, plazaM2: Math.round(plazaArea), mainsLenM: Math.round(ms.mains.reduce((t, m) => t + m.path.reduce((s, v, i) => i === 0 ? 0 : s + Math.hypot(v[0] - m.path[i - 1]![0], v[1] - m.path[i - 1]![1]), 0), 0)) };
  (globalThis as { __market?: Vec }).__market = market;
  return { entities: { streetNodes: nodes, streetEdges: edges }, demolish: [] };
}

const reg = registerBuiltins(createRegistries());
registerLayers(reg);
reg.invariants.clear?.();
const orig = reg.strategies.get("organic.streets")!;
reg.strategies.set("organic.streets", { ...orig, generate: (ctx: LayerContext) => spikeGenerate(ctx) } as never);
const t0 = performance.now();
const r = generate({ preset, seed }, { registries: reg });
const total = Math.round(performance.now() - t0);
if (!r.ok) { console.log(`${preset} ${seed} REFUSED`, JSON.stringify(r).slice(0, 400)); process.exit(1); }
const mk = (globalThis as { __market?: Vec }).__market!;
const H = 700;
const t1 = performance.now();
const svg = debugSvg(r.model as never, { px: 1600, title: `${preset} ${seed} F1: routes, crossings, mains`, view: { minX: mk[0] - H, maxX: mk[0] + H, minY: mk[1] - H, maxY: mk[1] + H } });
const svgMs = Math.round(performance.now() - t1);
const f = `${outDir}${preset}-${seed}`;
writeFileSync(`${f}.svg`, svg);
console.log(JSON.stringify({ preset, seed, totalMs: total, T, svgMs, ...stats }));
