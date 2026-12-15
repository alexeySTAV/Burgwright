// Spike Y2a (throwaway): buildings per cadastre plot, in the plot's own frame (u along the frontage, v inward).
// Rules after §6.5.9 / B1: front range by rank (party walls on ranks 0-2, detached with gaps outside), optional rear wing, backland shed.
import type { Rng } from "@burgwright/core";
import { intersectionArea } from "../../../packages/layers/src/geom2/boolean.ts";
import { polygonArea } from "@burgwright/core/geom";
type P = [number, number];
export interface BPlot { id: string; rank: number; ring: P[]; area: number; frontage: { a: P; b: P; len: number }; depth: number | null }
export interface Bld { id: string; plotId: string; role: "front" | "rear" | "backland"; ring: P[] }
const r1 = (v: number) => Math.round(v * 10) / 10;
const ccw = (r: P[]): P[] => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i]!, q = r[(i + 1) % r.length]!; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? [...r].reverse() : r; };

/** Phase from the effective year (high-demand ranks reach phases earlier by 50 y per rank step). */
export function phaseOf(year: number, rank: number) {
  const y = year + 50 * (4 - rank);
  return y < 1550 ? "institutive" : y < 1780 ? "repletive" : y < 1880 ? "climax" : "recessive";
}

export function buildPlot(p: BPlot, year: number, rng: Rng): Bld[] {
  const f = p.frontage; if (f.len < 3) return [];
  const u: P = [(f.b[0] - f.a[0]) / f.len, (f.b[1] - f.a[1]) / f.len];
  let n: P = [-u[1], u[0]];
  const c = p.ring.reduce((s, q) => [s[0] + q[0] / p.ring.length, s[1] + q[1] / p.ring.length] as P, [0, 0] as P);
  if ((c[0] - f.a[0]) * n[0] + (c[1] - f.a[1]) * n[1] < 0) n = [-n[0], -n[1]];
  const at = (uu: number, vv: number): P => [r1(f.a[0] + u[0] * uu + n[0] * vv), r1(f.a[1] + u[1] * uu + n[1] * vv)];
  // plot extent in the frame
  let umin = 1e9, umax = -1e9, vmax = -1e9;
  for (const q of p.ring) { const du = (q[0] - f.a[0]) * u[0] + (q[1] - f.a[1]) * u[1], dv = (q[0] - f.a[0]) * n[0] + (q[1] - f.a[1]) * n[1]; umin = Math.min(umin, du); umax = Math.max(umax, du); vmax = Math.max(vmax, dv); }
  const ring = ccw(p.ring), area = polygonArea({ outer: ring });
  const inside = (r: P[]) => intersectionArea({ outer: ccw(r) }, { outer: ring }) >= 0.999 * polygonArea({ outer: r });
  const rect = (u0: number, u1: number, v0: number, v1: number) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const phase = phaseOf(year, p.rank), core = p.rank <= 2;
  const out: Bld[] = [];
  // front range
  const dFront = core ? rng.float(7, 10.5) : rng.float(5.5, 8.5);
  const gap = core ? 0.2 : rng.float(0.6, 2.2), set = p.rank === 0 ? 0.2 : core ? rng.float(0.2, 1.5) : rng.float(1, 3.5);
  let fr: P[] | null = null, fu0 = 0, fu1 = 0, fd = 0;
  search: for (const dk of [1, 0.85, 0.7, 0.55]) {
    const d = Math.max(4.5, dFront * dk);
    const ua = umin + gap, ub = umax - gap, w = ub - ua; if (w < 3) break;
    // whole span, then sub-spans, then shifted setbacks
    for (const [fa, fb] of [[0, 1], [0, 0.75], [0.25, 1], [0, 0.5], [0.5, 1], [0.25, 0.75]] as const) {
      for (const sv of [set, set + 1, set + 2.5]) {
        const r = rect(ua + fa * w, ua + fb * w, sv, sv + d);
        if (fb * w - fa * w >= 3 && inside(r)) { fr = r; fu0 = ua + fa * w; fu1 = ua + fb * w; fd = sv + d; break search; }
      }
    }
  }
  if (!fr) return [];
  out.push({ id: `${p.id}:f`, plotId: p.id, role: "front", ring: ccw(fr) });
  // rear wing (repletive/climax mainly; recessive keeps few)
  const wingP = phase === "institutive" ? 0 : phase === "repletive" ? 0.55 : phase === "climax" ? 0.8 : 0.3;
  const room = vmax - fd - 1.5;
  if (p.rank <= 3 && room > 4 && rng.chance(wingP)) {
    const ww = Math.min(rng.float(3, 5), fu1 - fu0 - 0.5), len = Math.min(room, rng.float(0.35, 0.7) * (vmax - fd) + 3, 12);
    const left = rng.chance(0.5);
    for (const L of [len, len * 0.7, len * 0.5]) {
      const r = left ? rect(fu0, fu0 + ww, fd, fd + L) : rect(fu1 - ww, fu1, fd, fd + L);
      if (L >= 3 && ww >= 2.5 && inside(r)) { out.push({ id: `${p.id}:r`, plotId: p.id, role: "rear", ring: ccw(r) }); break; }
    }
  }
  // backland shed on deep plots
  const bkP = phase === "climax" ? 0.6 : phase === "repletive" ? 0.35 : phase === "recessive" ? 0.12 : 0.05;
  const rearBld = out.find((b) => b.role === "rear");
  const bkStart = (rearBld ? fd + 12 : fd) + 3;
  if (vmax - bkStart > 4 && rng.chance(bkP)) {
    const bw = rng.float(3, 5.5), bl = rng.float(3, 5), cu = rng.float(umin + 1 + bw / 2, umax - 1 - bw / 2 + 1e-6);
    const v1 = vmax - 1.4, r = rect(cu - bw / 2, cu + bw / 2, v1 - bl, v1);
    if (umax - umin > bw + 2 && v1 - bl >= bkStart && inside(r)) out.push({ id: `${p.id}:b`, plotId: p.id, role: "backland", ring: ccw(r) });
  }
  void area;
  return out;
}
