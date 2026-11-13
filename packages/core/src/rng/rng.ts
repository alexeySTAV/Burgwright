// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:sfc
//
// Seeded streams (§7.2, FR-11, FR-12). One generator: sfc32 ("small fast counting", 32-bit variant,
// from the PractRand family), seeded with the 128-bit hashSeed(seed, ...path) and with its first
// 12 outputs discarded. A stream depends only on (seed, path); there is no global state.
import { log } from "../math/det.ts";
import { hashSeed } from "./hash.ts";

export interface Rng {
  /** Uniform in [0, 1), 32-bit resolution. */
  next(): number;
  /** Uniform integer in [minIncl, maxIncl]; both must be safe integers, span ≤ 2^32. Unbiased. */
  int(minIncl: number, maxIncl: number): number;
  /** Uniform in [min, max). */
  float(min: number, max: number): number;
  chance(p: number): boolean;
  /** Throws TypeError on an empty array. */
  pick<T>(items: readonly T[]): T;
  /** Returns a new array (Fisher–Yates). */
  shuffle<T>(items: readonly T[]): T[];
  /** Normal deviate (Marsaglia polar method). */
  normal(mean: number, sd: number): number;
}

/** Outputs discarded after seeding. [OVERRIDE IF NEEDED] (a breaking change: goldens move) */
export const SFC_DISCARD = 12;
const TWO32 = 4294967296;

class Sfc32 implements Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(s: readonly [number, number, number, number]) {
    this.a = s[0] | 0;
    this.b = s[1] | 0;
    this.c = s[2] | 0;
    this.d = s[3] | 0;
    for (let i = 0; i < SFC_DISCARD; i++) this.u32();
  }

  /** Next raw output as an unsigned 32-bit integer. */
  u32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  next(): number {
    return this.u32() / TWO32;
  }

  int(minIncl: number, maxIncl: number): number {
    if (!Number.isSafeInteger(minIncl) || !Number.isSafeInteger(maxIncl) || minIncl > maxIncl) {
      throw new TypeError(`Rng.int: need safe integers min ≤ max, got ${minIncl}, ${maxIncl}`);
    }
    const span = maxIncl - minIncl + 1;
    if (span > TWO32) throw new TypeError(`Rng.int: span ${span} exceeds 2^32`);
    if (span === TWO32) return minIncl + this.u32();
    const limit = TWO32 - (TWO32 % span); // reject the biased tail
    let u = this.u32();
    while (u >= limit) u = this.u32();
    return minIncl + (u % span);
  }

  float(min: number, max: number): number {
    if (!Number.isFinite(min) || !Number.isFinite(max)) throw new TypeError(`Rng.float: bounds must be finite`);
    return min + this.next() * (max - min);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new TypeError("Rng.pick: empty array");
    return items[this.int(0, items.length - 1)]!;
  }

  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const t = out[i]!;
      out[i] = out[j]!;
      out[j] = t;
    }
    return out;
  }

  normal(mean: number, sd: number): number {
    let u: number;
    let v: number;
    let s: number;
    do {
      u = this.next() * 2 - 1;
      v = this.next() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    return mean + sd * u * Math.sqrt((-2 * log(s)) / s);
  }
}

/** A fresh stream for (seed, ...path). Same arguments → same sequence, in any process. */
export function streamFor(seed: string, ...path: (string | number)[]): Rng {
  return new Sfc32(hashSeed(seed, ...path));
}

export { hashSeed };
