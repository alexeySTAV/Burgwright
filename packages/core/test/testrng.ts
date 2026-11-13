// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Tiny seeded generator for geometry tests that must not depend on the core PRNG under test.
export function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
