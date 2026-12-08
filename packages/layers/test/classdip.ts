// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28r (§6.3 "No class dip"): walk each approach route from the frame to the plaza and report every run of
// path/lane pieces (or a gap) that sits between two higher-class pieces.
import type { Settlement } from "@burgwright/core";
import type { Vec } from "@burgwright/core/geom";
import { distPointSegment } from "@burgwright/core/geom";
import { inputs } from "./landfirst-input.ts";

const LOW = new Set(["path", "lane"]);

export function classDips(m: Settlement): { dips: string[]; routes: number; crossingRoutes: number } {
  const edges = Object.values(m.streetEdges).filter((e) => e.demolishedBy === undefined && e.layer === "town");
  const { routes } = inputs(m);
  const dips: string[] = [];
  let crossingRoutes = 0;
  routes.forEach((rt, ri) => {
    const seq: { low: boolean; at: Vec; cls: string }[] = [];
    let crossing = false;
    for (let q = 1; q < rt.length; q++) {
      const u = rt[q - 1]!, v = rt[q]!, n = Math.max(1, Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 4));
      for (let t = 0; t < n; t++) {
        const p: Vec = [u[0] + ((v[0] - u[0]) * t) / n, u[1] + ((v[1] - u[1]) * t) / n];
        let best: (typeof edges)[number] | null = null, rank = -1;
        for (const e of edges) {
          let d = Infinity;
          for (let i = 1; i < e.path.length; i++) d = Math.min(d, distPointSegment(p, e.path[i - 1]! as Vec, e.path[i]! as Vec));
          if (d > 2) continue;
          const r = LOW.has(e.class) ? 0 : 1;
          if (r > rank) { rank = r; best = e; }
        }
        if (best?.crossing !== undefined) crossing = true;
        seq.push({ low: best === null || LOW.has(best.class), at: p, cls: best?.class ?? "gap" });
      }
    }
    if (crossing) crossingRoutes++;
    const hi = seq.map((s) => !s.low);
    const first = hi.indexOf(true), last = hi.lastIndexOf(true);
    if (first < 0) return;
    for (let i = first; i <= last; i++) if (seq[i]!.low) dips.push(`route ${ri} ${seq[i]!.cls} at ${seq[i]!.at.map((x) => x.toFixed(0)).join(",")}`);
  });
  return { dips, routes: routes.length, crossingRoutes };
}
