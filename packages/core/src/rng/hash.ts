// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: idea — ref:hashmix
//
// 128-bit seed hash (§7.2). Input: the UTF-8 bytes of the seed and of each path element, each
// element preceded by a \u0000 separator and a type tag ('s' string, 'n' number), so
// hashSeed("a", 1) ≠ hashSeed("a", "1"). Four 32-bit lanes take the bytes in turn (byte i feeds
// lane i mod 4) through xor–rotate–multiply steps; the byte length is folded in, then four
// cross-lane rounds of a multiply-xorshift avalanche make every output bit depend on every input
// byte. Constants: xxHash32 primes as lane multipliers, Wellons' "lowbias32" avalanche, SHA-256 IVs. Not cryptographic; used only to seed streams.
//
// Changing anything here changes every generated settlement: a breaking change that needs a
// DECISIONS.md entry and new golden vectors (test/rng.test.ts).

const IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a] as const;
const MUL = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f] as const;

const encoder = new TextEncoder();
const TAG_STRING = 0x73;
const TAG_NUMBER = 0x6e;

const rotl = (x: number, r: number): number => (x << r) | (x >>> (32 - r));

function avalanche(x: number): number {
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x;
}

/** Canonical text of a path number: shortest round-trip form, -0 as "0". */
function numberText(n: number): string {
  if (!Number.isFinite(n)) throw new TypeError(`hashSeed: path numbers must be finite, got ${n}`);
  return Object.is(n, -0) ? "0" : String(n);
}

/** Encodes (seed, path) into the hash input bytes. */
export function seedBytes(seed: string, path: readonly (string | number)[]): Uint8Array {
  if (typeof seed !== "string") throw new TypeError(`hashSeed: seed must be a string, got ${typeof seed}`);
  const parts: Uint8Array[] = [Uint8Array.of(TAG_STRING), encoder.encode(seed)];
  for (const el of path) {
    if (typeof el === "string") parts.push(Uint8Array.of(0, TAG_STRING), encoder.encode(el));
    else if (typeof el === "number") parts.push(Uint8Array.of(0, TAG_NUMBER), encoder.encode(numberText(el)));
    else throw new TypeError(`hashSeed: path elements must be strings or numbers, got ${typeof el}`);
  }
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** 128-bit hash of (seed, path) as four unsigned 32-bit integers. */
export function hashSeed(seed: string, ...path: (string | number)[]): [number, number, number, number] {
  const bytes = seedBytes(seed, path);
  const h: number[] = [IV[0], IV[1], IV[2], IV[3]];
  for (let i = 0; i < bytes.length; i++) {
    const k = i & 3;
    h[k] = Math.imul(rotl(h[k]! ^ bytes[i]!, 5), MUL[k]!);
  }
  for (let k = 0; k < 4; k++) h[k] = h[k]! ^ Math.imul(bytes.length + k, 0x2545f491);
  for (let round = 0; round < 4; round++) {
    for (let k = 0; k < 4; k++) {
      h[k] = avalanche((h[k]! + rotl(h[(k + 1) & 3]!, 7 + 4 * k)) ^ h[(k + 3) & 3]!);
    }
  }
  return [h[0]! >>> 0, h[1]! >>> 0, h[2]! >>> 0, h[3]! >>> 0];
}
