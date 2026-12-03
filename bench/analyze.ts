// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M3a Perf track, Step P2: summarises bench.ts results for PERF-REPORT.md. Reads the JSON files
// bench.ts writes and V8 .cpuprofile files; never prints a profile whole.
// Usage:
//   node bench/analyze.ts tables DIR...              runtimes, generate table, hash equality, GC
//   node bench/analyze.ts phases DIR... [--min 2]    per preset × phase seconds (node/bun), phases ≥ min %
//   node bench/analyze.ts fit DIR...                 log-log exponent of phase time / counters vs entity count
//   node bench/analyze.ts profile FILE [--top 15] [--callers a,b] [--callees a,b]
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

interface Phase { layer: string; phase: string; ms: number; n: number; counters: Record<string, number>; data?: Record<string, number>; share: number }
interface Run {
  file: string; preset: string; seed: string; rt: "node" | "bun"; runtime: string; hash: string; violations: number;
  ms: Record<string, number>; memory: { peakHeapUsedMB: number; peakRssMB: number }; gc: { count: number; ms: number; supported: boolean };
  counters: Record<string, number>; entities: Record<string, { alive: number; demolished: number }>;
  layerEntities: Record<string, Record<string, number>>; phases: Phase[];
}

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string): string | undefined => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const positional = args.slice(1).filter((a, i, all) => !a.startsWith("--") && !(i > 0 && all[i - 1]!.startsWith("--")));

const ORDER = ["hamlet", "town", "city", "baroque-residenz", "ring-city", "grid-port", "planned-city", "haussmann-city"];
function loadRuns(dirs: string[]): Run[] {
  const runs: Run[] = [];
  for (const dir of dirs) {
    for (const f of readdirSync(dir).sort()) {
      const m = /^(.+)-(s\d+)-(node|bun)\.json$/.exec(f); // skips *-cpuprof.json (profiler overhead)
      if (m === null) continue;
      const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
      runs.push({ ...d, file: join(basename(dir), f), preset: m[1]!, seed: m[2]!, rt: m[3] as "node" | "bun" });
    }
  }
  const key = (r: Run): string => `${String(ORDER.indexOf(r.preset)).padStart(2, "0")}${r.seed}${r.rt}`;
  return runs.sort((a, b) => (key(a) < key(b) ? -1 : 1));
}
const s = (ms: number | undefined): string => (ms === undefined ? "–" : (ms / 1000).toFixed(ms < 10_000 ? 2 : 1));
const cases = (runs: Run[]): string[] => [...new Set(runs.map((r) => `${r.preset} ${r.seed}`))];
const pick = (runs: Run[], c: string, rt: string): Run | undefined => runs.find((r) => `${r.preset} ${r.seed}` === c && r.rt === rt);
/** Lots the planned layer added: final alive − (town lots − demolished ones). */
const plannedLots = (r: Run): number => r.entities.lots!.alive - ((r.layerEntities.town?.lots ?? 0) - r.entities.lots!.demolished);

function tables(runs: Run[]): void {
  console.log(`runtimes: ${[...new Set(runs.map((r) => r.runtime))].join(", ")}\n`);
  console.log("| preset seed | Node gen s | Bun gen s | Node/Bun | Node cpu s | heap/RSS MB (Node) | GC Node (n, s, % gen) | hash Node | hash Bun | equal | viol | lots alive | edges alive | files |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const c of cases(runs)) {
    const n = pick(runs, c, "node"), b = pick(runs, c, "bun");
    const gc = n?.gc.supported ? `${n.gc.count}, ${(n.gc.ms / 1000).toFixed(1)}, ${((100 * n.gc.ms) / n.ms.generate!).toFixed(1)}%` : "–";
    const r = n ?? b!;
    console.log(`| ${c} | ${s(n?.ms.generate)} | ${s(b?.ms.generate)} | ${n && b ? (n.ms.generate! / b.ms.generate!).toFixed(2) : "–"} | ${s(n ? n.ms.cpuUser! + n.ms.cpuSystem! : undefined)} | ${n ? `${n.memory.peakHeapUsedMB}/${n.memory.peakRssMB}` : "–"} | ${gc} | ${n?.hash ?? "–"} | ${b?.hash ?? "–"} | ${n && b ? (n.hash === b.hash ? "yes" : "**NO**") : "n/a"} | ${r.violations} | ${r.entities.lots!.alive} | ${r.entities.streetEdges!.alive} | ${[n, b].filter(Boolean).map((x) => x!.file).join(", ")} |`);
  }
  console.log("\nlayer split (Node s; Bun where no Node run): layers / commit / invariants / serialise");
  console.log("| preset seed | base | town | planned | commit | invariants | serialise |\n|---|---|---|---|---|---|---|");
  for (const c of cases(runs)) {
    const r = pick(runs, c, "node") ?? pick(runs, c, "bun")!;
    const lt = (l: string): number | undefined => r.phases.find((p) => p.layer === `layer:${l}` && p.phase === "(total)")?.ms;
    console.log(`| ${c}${r.rt === "bun" ? " (bun)" : ""} | ${s(lt("base"))} | ${s(lt("town") ?? lt("village"))} | ${s(lt("planned"))} | ${s(r.ms.commit)} | ${s(r.ms.invariants)} | ${s(r.ms.serialize)} |`);
  }
}

function phases(runs: Run[], minShare: number): void {
  const cs = cases(runs);
  const keys: string[] = [];
  for (const r of runs) for (const p of r.phases) {
    const k = `${p.layer} ${p.phase}`;
    if (p.phase !== "(total)" && p.share >= minShare && !keys.includes(k)) keys.push(k);
  }
  const order = (k: string): number => runs[0]!.phases.findIndex((p) => `${p.layer} ${p.phase}` === k);
  keys.sort((a, b) => {
    const la = a.split(" ")[0]!, lb = b.split(" ")[0]!;
    if (la !== lb) return la < lb ? -1 : 1;
    const ra = runs.find((r) => r.phases.some((p) => `${p.layer} ${p.phase}` === a))!, ia = ra.phases.findIndex((p) => `${p.layer} ${p.phase}` === a);
    const ib = ra.phases.findIndex((p) => `${p.layer} ${p.phase}` === b);
    return ia - ib || order(a) - order(b);
  });
  console.log(`| phase (s, Node/Bun) | ${cs.join(" | ")} |\n|---|${cs.map(() => "---").join("|")}|`);
  for (const k of keys) {
    const cells = cs.map((c) => {
      const v = (rt: string): string => s(pick(runs, c, rt)?.phases.find((p) => `${p.layer} ${p.phase}` === k)?.ms);
      return `${v("node")}/${v("bun")}`;
    });
    console.log(`| ${k} | ${cells.join(" | ")} |`);
  }
}

/** Least-squares slope of log y against log x. */
function exponent(pts: [number, number][]): { k: number; r2: number; n: number } {
  const p = pts.filter(([x, y]) => x > 0 && y > 0).map(([x, y]) => [Math.log(x), Math.log(y)] as const);
  const n = p.length;
  if (n < 3) return { k: NaN, r2: NaN, n };
  const mx = p.reduce((a, [x]) => a + x, 0) / n, my = p.reduce((a, [, y]) => a + y, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of p) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  return { k: sxy / sxx, r2: (sxy * sxy) / (sxx * syy), n };
}

function fit(runs: Run[]): void {
  const node = runs.filter((r) => r.rt === "node" || !runs.some((o) => o.rt === "node" && o.preset === r.preset && o.seed === r.seed));
  const ph = (r: Run, layer: string, phase: string): Phase | undefined => r.phases.find((p) => p.layer === `layer:${layer}` && p.phase === phase);
  const dat = (r: Run, layer: string, phase: string, k: string): number | undefined => ph(r, layer, phase)?.data?.[k];
  const townEdges = (r: Run): number => dat(r, "town", "growth", "edges") ?? 0;
  const townLots = (r: Run): number => r.layerEntities.town?.lots ?? 0;
  const cand = (r: Run): number => dat(r, "town", "lots", "candidates") ?? 0;
  const blocks = (r: Run): number => dat(r, "town", "blocks", "blocks") ?? 0;
  const allLots = (r: Run): number => r.entities.lots!.alive;
  type Spec = [string, (r: Run) => number, string, (r: Run) => number | undefined];
  const ms = (l: string, p: string) => (r: Run) => ph(r, l, p)?.ms;
  const ctr = (l: string, p: string, c: string) => (r: Run) => ph(r, l, p)?.counters[c];
  const specs: Spec[] = [
    ["town growth edges", townEdges, "town main streets ms", ms("town", "main streets")],
    ["town growth edges", townEdges, "town growth ms", ms("town", "growth")],
    ["town blocks", blocks, "town blocks ms", ms("town", "blocks")],
    ["lot candidates", cand, "town lots ms", ms("town", "lots")],
    ["lot candidates", cand, "town lots segIntersect", ctr("town", "lots", "segIntersect")],
    ["lot candidates", cand, "town lots bool.convexVertices", ctr("town", "lots", "bool.convexVertices")],
    ["lot candidates", cand, "town lots bool.calls", ctr("town", "lots", "bool.calls")],
    ["town lots", townLots, "town served ms", ms("town", "served")],
    ["town lots", townLots, "town markets ms", ms("town", "markets")],
    ["town lots", townLots, "town assembled ms", ms("town", "assembled")],
    ["town lots", townLots, "town assembled bool.calls", ctr("town", "assembled", "bool.calls")],
    ["town lots", townLots, "town assembled bool.vertices", ctr("town", "assembled", "bool.vertices")],
    ["town lots", townLots, "town districts ms", ms("town", "districts")],
    ["town lots", townLots, "planned setup/old area ms", ms("planned", "setup/old area")],
    ["town lots", townLots, "planned setup/old area bool.vertices", ctr("planned", "setup/old area", "bool.vertices")],
    ["town lots", townLots, "planned lot demolition ms", ms("planned", "lot demolition")],
    ["town lots", townLots, "planned planned area ms", ms("planned", "planned area")],
    ["planned lots", plannedLots, "planned blocks/lots ms", ms("planned", "blocks/lots")],
    ["planned lots", plannedLots, "planned blocks/lots segIntersect", ctr("planned", "blocks/lots", "segIntersect")],
    ["planned lots", plannedLots, "planned percees ms", ms("planned", "percees")],
    ["planned lots", plannedLots, "planned network/streamlines ms", ms("planned", "network/streamlines")],
    ["all lots", allLots, "INV-03 ms", (r) => ph2(r, "INV-03")],
    ["all lots", allLots, "INV-05 ms", (r) => ph2(r, "INV-05")],
    ["all lots", allLots, "invariants total ms", (r) => r.ms.invariants],
    ["all lots", allLots, "generate ms", (r) => r.ms.generate],
  ];
  function ph2(r: Run, inv: string): number | undefined { return r.phases.find((p) => p.layer === "invariants" && p.phase === inv)?.ms; }
  console.log("| y | x (entity count) | exponent k (y ∝ x^k) | r² | runs | x range | y range |\n|---|---|---|---|---|---|---|");
  for (const [xn, xf, yn, yf] of specs) {
    const pts = node.map((r) => [xf(r), yf(r) ?? 0] as [number, number]).filter(([x, y]) => x > 0 && y > 0);
    const e = exponent(pts);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const f = (v: number): string => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${(v / 1e3).toFixed(0)}k` : `${Math.round(v)}`);
    console.log(`| ${yn} | ${xn} | ${e.k.toFixed(2)} | ${e.r2.toFixed(2)} | ${e.n} | ${f(Math.min(...xs))}–${f(Math.max(...xs))} | ${f(Math.min(...ys))}–${f(Math.max(...ys))} |`);
  }
}

// --- .cpuprofile ----------------------------------------------------------------------------------
interface PNode { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] }
function profile(file: string, top: number, callers: string[], callees: string[]): void {
  const prof = JSON.parse(readFileSync(file, "utf8")) as { nodes: PNode[]; samples: number[]; timeDeltas: number[]; startTime: number; endTime: number };
  const byId = new Map<number, PNode>();
  const parent = new Map<number, number>();
  for (const n of prof.nodes) byId.set(n.id, n);
  for (const n of prof.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map<number, number>(); // node id -> µs
  for (let i = 0; i < prof.samples.length; i++) {
    const dt = prof.timeDeltas[i + 1] ?? 0; // a sample's duration is the delta to the next one
    self.set(prof.samples[i]!, (self.get(prof.samples[i]!) ?? 0) + dt);
  }
  const short = (u: string): string => {
    const m = /packages\/([^/]+)\/src\/(.+)$/.exec(u) ?? /node_modules\/(.+)$/.exec(u);
    return m ? (m.length === 3 ? `${m[1]}/${m[2]}` : m[1]!) : u === "" ? "(native)" : basename(u);
  };
  const key = (n: PNode): string => `${n.callFrame.functionName || "(anon)"} ${short(n.callFrame.url)}:${n.callFrame.lineNumber + 1}`;
  const total = new Map<string, number>();
  const selfK = new Map<string, number>();
  const sub = new Map<number, number>();
  // iterative post-order for subtree sums
  const root = prof.nodes[0]!;
  const order: number[] = [];
  const st = [root.id];
  while (st.length) { const id = st.pop()!; order.push(id); for (const c of byId.get(id)!.children ?? []) st.push(c); }
  for (let i = order.length - 1; i >= 0; i--) {
    const n = byId.get(order[i]!)!;
    let t = self.get(n.id) ?? 0;
    for (const c of n.children ?? []) t += sub.get(c)!;
    sub.set(n.id, t);
  }
  // total: count a node's subtree when its function is not already on the stack (recursion-safe)
  const onStack = new Map<string, number>();
  const visit = (id: number): void => {
    const n = byId.get(id)!;
    const k = key(n);
    selfK.set(k, (selfK.get(k) ?? 0) + (self.get(id) ?? 0));
    const c0 = onStack.get(k) ?? 0;
    if (c0 === 0) total.set(k, (total.get(k) ?? 0) + sub.get(id)!);
    onStack.set(k, c0 + 1);
    for (const c of n.children ?? []) visit(c);
    onStack.set(k, c0);
  };
  visit(root.id);
  const all = sub.get(root.id)!;
  const idle = [...selfK].filter(([k]) => /^\((idle|program|garbage collector)\)/.test(k));
  const pct = (v: number): string => `${((100 * v) / all).toFixed(1)}%`;
  const sec = (v: number): string => (v / 1e6).toFixed(2);
  console.log(`profile ${basename(file)}: ${prof.nodes.length} nodes, ${prof.samples.length} samples, ${sec(all)} s sampled; ${idle.map(([k, v]) => `${k.split(" ")[0]} ${sec(v)} s`).join(", ")}`);
  const table = (title: string, m: Map<string, number>): void => {
    console.log(`\n${title}\n| # | function (file:line) | s | % |\n|---|---|---|---|`);
    [...m].sort((a, b) => b[1] - a[1]).slice(0, top).forEach(([k, v], i) => console.log(`| ${i + 1} | \`${k}\` | ${sec(v)} | ${pct(v)} |`));
  };
  table(`top ${top} by self time`, selfK);
  const repoTotal = new Map([...total].filter(([k]) => / (layers|core|geom2|render)\//.test(k) || /^\w+ (layers|core)\//.test(k)));
  table(`top ${top} by total time (functions in packages/*/src only; generic frames like main/generate omitted below 95%)`, new Map([...repoTotal].filter(([, v]) => v < 0.95 * all)));
  // self time attributed to the nearest repo frame (library/native time billed to its repo caller)
  const isRepo = (n: PNode): boolean => /packages\/[^/]+\/src\//.test(n.callFrame.url);
  const attr = new Map<string, number>();
  for (const [id, t] of self) {
    let cur: number | undefined = id;
    while (cur !== undefined && !isRepo(byId.get(cur)!)) cur = parent.get(cur);
    const k = cur === undefined ? key(byId.get(id)!) : key(byId.get(cur)!);
    attr.set(k, (attr.get(k) ?? 0) + t);
  }
  table(`top ${top} by self time with library/native time billed to the nearest packages/*/src frame`, attr);
  // per file
  const perFile = new Map<string, number>();
  for (const [id, t] of self) {
    let cur: number | undefined = id;
    while (cur !== undefined && !isRepo(byId.get(cur)!)) cur = parent.get(cur);
    const f = cur === undefined ? short(byId.get(id)!.callFrame.url) : short(byId.get(cur)!.callFrame.url);
    perFile.set(f, (perFile.get(f) ?? 0) + t);
  }
  table(`top ${top} source files (self + library time billed to the file's frames)`, perFile);
  const rel = (names: string[], up: boolean): void => {
    for (const name of names) {
      const m = new Map<string, number>();
      const seen = new Set<string>();
      for (const n of prof.nodes) {
        if (n.callFrame.functionName !== name) continue;
        if (up) {
          // nearest ancestor that is a different function
          let p = parent.get(n.id);
          while (p !== undefined && byId.get(p)!.callFrame.functionName === name) p = parent.get(p);
          // skip nested occurrences (an ancestor of the same name further up is counted already)
          let q = p, nested = false;
          while (q !== undefined) { if (byId.get(q)!.callFrame.functionName === name) { nested = true; break; } q = parent.get(q); }
          if (nested || p === undefined) continue;
          const k = key(byId.get(p)!);
          m.set(k, (m.get(k) ?? 0) + sub.get(n.id)!);
        } else {
          for (const c of n.children ?? []) {
            const k = key(byId.get(c)!);
            m.set(k, (m.get(k) ?? 0) + sub.get(c)!);
          }
          m.set("(self)", (m.get("(self)") ?? 0) + (self.get(n.id) ?? 0));
        }
        seen.add(key(n));
      }
      table(`${up ? "callers" : "callees"} of ${name} (${[...seen].join("; ")}): subtree time`, m);
    }
  };
  rel(callers, true);
  rel(callees, false);
}

if (cmd === "tables") tables(loadRuns(positional));
else if (cmd === "phases") phases(loadRuns(positional), Number(opt("min") ?? 2));
else if (cmd === "fit") fit(loadRuns(positional));
else if (cmd === "profile") profile(positional[0]!, Number(opt("top") ?? 15), (opt("callers") ?? "").split(",").filter(Boolean), (opt("callees") ?? "").split(",").filter(Boolean));
else { console.error("usage: analyze.ts tables|phases|fit DIR... | profile FILE [--top N] [--callers f,g] [--callees f,g]"); process.exit(2); }
