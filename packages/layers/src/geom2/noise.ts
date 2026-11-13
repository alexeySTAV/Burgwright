// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:value-noise
//
// Lattice value noise (1-D and 2-D) with smoothstep interpolation and fBm octaves. Lattice values come
// from an integer hash of (salt, ix, iy), so they depend only on the salt (drawn from a seeded stream
// by the caller) and the lattice coordinates — never on evaluation order.

function hash3(salt: number, x: number, y: number): number {
  let h = Math.imul(salt ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ Math.imul(x | 0, 0xc2b2ae35), 0x27d4eb2f);
  h = Math.imul(h ^ Math.imul(y | 0, 0x165667b1), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296; // [0, 1)
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** 2-D value noise in [−1, 1] at lattice spacing 1. */
export function valueNoise2(salt: number, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const a = hash3(salt, x0, y0);
  const b = hash3(salt, x0 + 1, y0);
  const c = hash3(salt, x0, y0 + 1);
  const d = hash3(salt, x0 + 1, y0 + 1);
  const v = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  return v * 2 - 1;
}

/** 1-D value noise in [−1, 1] at lattice spacing 1. */
export function valueNoise1(salt: number, x: number): number {
  const x0 = Math.floor(x);
  const t = smooth(x - x0);
  const a = hash3(salt, x0, 7);
  const b = hash3(salt, x0 + 1, 7);
  return (a + (b - a) * t) * 2 - 1;
}

/** Fractional Brownian motion: `octaves` octaves of value noise, gain 0.5, lacunarity 2; ≈ [−1, 1]. */
export function fbm2(salt: number, x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise2(salt + o * 1013, x * f, y * f);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

/** 32-bit salt from a stream, for the noise functions. */
export const saltFrom = (rng: { int(a: number, b: number): number }): number => rng.int(0, 0x7fffffff);
