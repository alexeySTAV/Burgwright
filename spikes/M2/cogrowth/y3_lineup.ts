// Spike Y3 (throwaway): grown panels for the held-out pool. Runs y_grow.ts (frozen V2 params) on each pool armature under two
// aliases (a, b = two seeds, since streams are keyed by town name), then writes lineup-window inputs for oracle/lineup.py (Y3).
// Usage: node y3_lineup.ts grow | win      -> scratch/y3/*.json (grow), scratch/y3-in/<alias>[-<year>].json (win)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const ROOT = new URL("../../../", import.meta.url).pathname, HERE = `${ROOT}spikes/M2/cogrowth/`;
const TOWNS = ["Beverley", "Richmond", "Telc", "Freistadt"], SEEDS = ["a", "b"], YEARS = [1250, 1600, 1850, 1930];
type P = [number, number];
const env = { ...process.env, Y_ARM: `${ROOT}scratch/y3-arm/`, Y_SCR: "y3", Y_OUT: `${ROOT}scratch/y3-out` };
if (process.argv[2] === "grow") {
  for (const t of TOWNS) for (const s of SEEDS) {
    const r = spawnSync("node", ["y_grow.ts", `y3-${t}-${s}`, `${t}-${s}`], { cwd: HERE, env, timeout: 280000, encoding: "utf8" });
    console.log(t, s, "status", r.status, (r.stdout.match(/TOTAL violations \d+/) ?? ["?"])[0]);
  }
} else {
  mkdirSync(`${ROOT}scratch/y3-in`, { recursive: true });
  const r1 = (v: number) => Math.round(v * 100) / 100;
  const conv = (A: any, st: any, c: P, market: boolean) => {
    const sh = (p: number[]): P => [r1(p[0]! - c[0]), r1(p[1]! - c[1])];
    const streets = st.edges.filter((e: any) => e.cls !== "market").map((e: any) => ({ osm: e.cls === "path" ? "footway" : e.cls === "lane" ? "service" : (e.osm ?? "residential"), cls: e.cls, pl: e.path.map(sh) }));
    const reserved: any[] = [];
    for (const r of A.reserved) { if (r.kind === "market") continue; if (r.poly) reserved.push({ kind: r.kind, poly: r.poly.outer.map(sh), holes: (r.poly.holes ?? []).map((h: number[][]) => h.map(sh)) }); else reserved.push({ kind: r.kind, line: r.line.map(sh), w: r.width }); }
    if (market && st.market) reserved.push({ kind: "market", poly: st.market.outer.map(sh), holes: [] });
    return { streets, reserved, landmarks: A.landmarks.map((l: any) => ({ kind: l.kind, p: l.footprint.map(sh) })), market: [0, 0], buildings: st.buildings.map((b: any) => b.ring.map(sh)) };
  };
  const area = (r: number[][]) => Math.abs(r.reduce((s, p, i) => s + p[0]! * r[(i + 1) % r.length]![1]! - r[(i + 1) % r.length]![0]! * p[1]!, 0)) / 2;
  const info: any = {};
  for (const t of TOWNS) for (const s of SEEDS) {
    const al = `${t}-${s}`, A = JSON.parse(readFileSync(`${ROOT}scratch/y3-arm/${al}.json`, "utf8"));
    const S = (y: number) => JSON.parse(readFileSync(`${ROOT}scratch/y3/${al}-${y}.json`, "utf8"));
    const st = S(1930); const m = A.market as P;
    // window centre: densest 600 m window within +-200 m of the market (grid 50 m), so the generated town fills the frame
    let best: P = m, bv = -1;
    for (let dx = -200; dx <= 200; dx += 50) for (let dy = -200; dy <= 200; dy += 50) {
      let v = 0; for (const b of st.buildings) { const p = b.ring[0]; if (Math.abs(p[0] - m[0] - dx) <= 300 && Math.abs(p[1] - m[1] - dy) <= 300) v += area(b.ring); }
      if (v > bv) { bv = v; best = [m[0] + dx, m[1] + dy]; }
    }
    info[al] = { centre: best, shift: [best[0] - m[0], best[1] - m[1]], coverWindow: +(bv / 360000).toFixed(3) };
    writeFileSync(`${ROOT}scratch/y3-in/${al}.json`, JSON.stringify(conv(A, st, best, true)));
    if (al === "Beverley-a" || al === "Telc-b") for (const y of YEARS) writeFileSync(`${ROOT}scratch/y3-in/${al}-${y}.json`, JSON.stringify(conv(A, S(y), best, true)));
  }
  writeFileSync(`${ROOT}scratch/y3-in/info.json`, JSON.stringify(info, null, 1)); console.log(JSON.stringify(info));
}
