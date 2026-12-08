// Probe 29a: core block count, median thickness, share of core pieces under 50 m.
import { landFirst } from "../src/shared/landfirst/calibrate.ts";
import { stripDepth } from "../src/shared/landfirst/split.ts";
import { genCached, inputs } from "../test/landfirst-input.ts";
const cases: [string, string][] = (process.argv[2] ?? "town:s0,town:s1,town:s2,city:s0").split(",").map((x) => x.split(":") as [string, string]);
for (const [preset, seed] of cases) {
  const m = genCached(preset, seed), inp = inputs(m);
  const r = landFirst({ site: inp.site, plaza: inp.plaza, market: inp.market, citadel: inp.citadel, approaches: inp.routes, population: inp.population, shanty: inp.shanty, seed: m.seed, layer: "town" });
  { const cl = r.plots.filter((p: any) => !p.ribbon && p.g < 0.6); const A = (q: any) => q.polygon.outer.reduce((t: number, v: number[], i: number, o: number[][]) => t + (v[0]! * o[(i+1)%o.length]![1]! - o[(i+1)%o.length]![0]! * v[1]!), 0) / 2; const ub = cl.filter((p: any) => p.unbuildable === true).reduce((t: number, p: any) => t + Math.abs(A(p)), 0); console.log('  ub', ub.toFixed(0), 'of', cl.reduce((t: number, p: any) => t + Math.abs(A(p)), 0).toFixed(0)); }
  const core = r.split.blocks.filter((b) => b.g < 0.6);
  const ts = core.map((b) => stripDepth(b.polygon.outer)).sort((a, b) => a - b);
  const med = ts[Math.floor(ts.length / 2)] ?? 0, thin = ts.filter((t) => t < 50).length / Math.max(1, ts.length);
  console.log(`${preset} ${seed}: blocks ${r.split.blocks.length} core ${core.length} medThick ${med.toFixed(1)} thin<50 ${(100*thin).toFixed(0)}% count ${(r.inside+r.ribbon).toFixed(0)}/${r.target}`);
}
