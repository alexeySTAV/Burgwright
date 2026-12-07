// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:value-noise
//
// The compact town envelope (M2 §6.5.1 step 4, amendment 1): a noisy, slightly stretched blob around
// the market, r(θ) = R_core · (1 + 0.18 · fbm(θ)) on an ellipse of aspect 1.0–1.4 along the main
// approach axis (same area as the circle of radius R_core). Growth stays inside it; pruning keeps lots
// by the normalized distance ρ = d / r(θ).
import type { Rng } from "@burgwright/core";
import type { Vec } from "@burgwright/core/geom";
import { atan2, cos, pow, sin } from "@burgwright/core/math";
import { saltFrom, valueNoise2 } from "../geom2/noise.ts";

export interface Envelope {
  centre: Vec;
  rCore: number;
  /** Boundary radius in direction θ (radians). */
  radius(theta: number): number;
  /** Normalized distance d / r(θ) of p from the centre. */
  rho(p: Vec): number;
  /** Distance of p beyond the boundary (negative inside), metres. */
  beyond(p: Vec): number;
}

export function makeEnvelope(centre: Vec, rCore: number, axis: number, stretch: number, rng: Rng, amp = 0.18): Envelope {
  const salt = saltFrom(rng);
  const s = Math.max(1, stretch);
  const radius = (theta: number): number => {
    let n = 0, a = 1, norm = 0;
    for (let o = 0; o < 3; o++) {
      const k = 1.3 * pow(2, o);
      n += a * valueNoise2(salt + o * 7919, 3 + k * cos(theta), 3 + k * sin(theta));
      norm += a;
      a *= 0.5;
    }
    const phi = theta - axis;
    // Ellipse with semi-axes √s (along the axis) and 1/√s: same area as the unit circle.
    const c = cos(phi), sn = sin(phi);
    const e = 1 / Math.sqrt((c * c) / s + sn * sn * s);
    return rCore * e * (1 + amp * (n / norm));
  };
  const theta = (p: Vec): number => atan2(p[1] - centre[1], p[0] - centre[0]);
  const d = (p: Vec): number => Math.sqrt((p[0] - centre[0]) ** 2 + (p[1] - centre[1]) ** 2);
  return {
    centre, rCore, radius,
    rho: (p) => d(p) / radius(theta(p)),
    beyond: (p) => d(p) - radius(theta(p)),
  };
}
