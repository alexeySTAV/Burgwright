// prints candidate zoom centres: market positions, and a water-edge point closest to a market with blocks near it
import { readFileSync } from "node:fs";
const H = new URL(".", import.meta.url).pathname;
for (const c of ["town-s1", "city-s0"]) {
  const m = JSON.parse(readFileSync(`${H}in/${c}.burg.json`, "utf8"));
  const mk = Object.values<any>(m.landmarks).filter((l) => l.type === "market").map((l) => l.at);
  const bl = Object.values<any>(m.blocks).map((b) => { const o = b.area.outer; return [o.reduce((a: number, p: number[]) => a + p[0], 0) / o.length, o.reduce((a: number, p: number[]) => a + p[1], 0) / o.length]; });
  let best: any; let bd = 1e9;
  for (const w of Object.values<any>(m.water)) for (const a of w.area) for (const p of a.outer) { const near = bl.filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 70).length; const dm = Math.min(...mk.map((q: number[]) => Math.hypot(q[0] - p[0], q[1] - p[1]))); if (near >= 2 && dm < bd) { bd = dm; best = [Math.round(p[0]), Math.round(p[1]), near, Math.round(dm)]; } }
  console.log(c, "markets", JSON.stringify(mk.map((q: number[]) => q.map(Math.round))), "water", JSON.stringify(best));
}
