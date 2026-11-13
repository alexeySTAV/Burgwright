// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { hashSeed, streamFor } from "@burgwright/core";

// Golden vectors (§7.2). Changing them is a breaking change: every settlement changes.
// Any edit here needs a DECISIONS.md entry.
const GOLDEN: [string, (string | number)[], number[]][] = [
  ["s1", [], [0.42103523714467883, 0.9764331940095872, 0.0793660026974976, 0.06470557558350265, 0.9931352261919528, 0.98452307167463, 0.290013846475631, 0.14402742264792323]],
  ["burgwright", ["base", 0], [0.9820470758713782, 0.523335580714047, 0.14642262272536755, 0.42357022571377456, 0.6707200412638485, 0.29585555591620505, 0.5143965440802276, 0.9715265287086368]],
  ["", ["buildings", "test.0.l1", 7], [0.833241336978972, 0.07751839677803218, 0.5256023935507983, 0.08063160930760205, 0.4160885624587536, 0.45636939886026084, 0.9655505523551255, 0.8527727455366403]],
];

test("golden vectors hold", () => {
  for (const [seed, path, want] of GOLDEN) {
    const r = streamFor(seed, ...path);
    assert.deepEqual(Array.from({ length: 8 }, () => r.next()), want, `${seed} ${JSON.stringify(path)}`);
  }
});

test("path elements are type-tagged: 1 ≠ '1', and separators matter", () => {
  assert.notDeepEqual(hashSeed("a", 1), hashSeed("a", "1"));
  assert.notDeepEqual(streamFor("a", 1).next(), streamFor("a", "1").next());
  assert.notDeepEqual(hashSeed("ab"), hashSeed("a", "b"));
  assert.notDeepEqual(hashSeed("a", "bc"), hashSeed("a", "b", "c"));
  assert.notDeepEqual(hashSeed("a", ""), hashSeed("a"));
  assert.deepEqual(hashSeed("a", -0), hashSeed("a", 0));
  assert.throws(() => hashSeed("a", NaN), TypeError);
  assert.throws(() => hashSeed("a", {} as unknown as string), TypeError);
});

test("streams are independent: draws on A never shift B", () => {
  const b1 = streamFor("seed", "layer", "b");
  const expected = Array.from({ length: 100 }, () => b1.next());
  const a = streamFor("seed", "layer", "a");
  const b2 = streamFor("seed", "layer", "b");
  for (let i = 0; i < 10_000; i++) a.next();
  assert.deepEqual(Array.from({ length: 100 }, () => b2.next()), expected);
  // interleaved drawing also leaves B unchanged
  const b3 = streamFor("seed", "layer", "b");
  const a2 = streamFor("seed", "layer", "a");
  const got: number[] = [];
  for (let i = 0; i < 100; i++) {
    a2.int(0, 9);
    got.push(b3.next());
  }
  assert.deepEqual(got, expected);
});

test("hash avalanche: one-character changes flip about half the bits", () => {
  const pop = (x: number): number => {
    let c = 0;
    for (; x; x &= x - 1) c++;
    return c;
  };
  let total = 0;
  const N = 500;
  for (let i = 0; i < N; i++) {
    const a = hashSeed(`seed-${i}`, "x");
    const b = hashSeed(`seed-${i + 1}`, "x");
    for (let k = 0; k < 4; k++) total += pop((a[k]! ^ b[k]!) >>> 0);
  }
  const mean = total / N;
  assert.ok(mean > 60 && mean < 68, `mean flipped bits ${mean} of 128`);
});

test("distributions: next, int bounds and uniformity, float, chance, normal", () => {
  const r = streamFor("dist");
  const counts = new Array<number>(10).fill(0);
  const N = 100_000;
  for (let i = 0; i < N; i++) {
    const x = r.next();
    assert.ok(x >= 0 && x < 1);
    const k = r.int(0, 9);
    assert.ok(Number.isInteger(k) && k >= 0 && k <= 9);
    counts[k]!++;
  }
  // chi-square with 9 dof: 99.9th percentile ≈ 27.9
  const chi = counts.reduce((s, c) => s + (c - N / 10) ** 2 / (N / 10), 0);
  assert.ok(chi < 27.9, `chi² ${chi}`);
  assert.equal(r.int(5, 5), 5);
  assert.ok(r.int(-3, -1) <= -1);
  const f = r.float(10, 20);
  assert.ok(f >= 10 && f < 20);
  assert.equal(r.chance(0), false);
  assert.equal(r.chance(1), true);
  let s = 0;
  let s2 = 0;
  for (let i = 0; i < 20_000; i++) {
    const g = r.normal(3, 2);
    s += g;
    s2 += g * g;
  }
  const mean = s / 20_000;
  const sd = Math.sqrt(s2 / 20_000 - mean * mean);
  assert.ok(Math.abs(mean - 3) < 0.06 && Math.abs(sd - 2) < 0.06, `${mean} ${sd}`);
  assert.throws(() => r.int(2, 1), TypeError);
  assert.throws(() => r.int(0.5, 2), TypeError);
});

test("pick and shuffle", () => {
  const r = streamFor("pick");
  assert.throws(() => r.pick([]), TypeError);
  const items = [1, 2, 3, 4, 5];
  const seen = new Set<number>();
  for (let i = 0; i < 200; i++) seen.add(r.pick(items));
  assert.equal(seen.size, 5);
  const sh = r.shuffle(items);
  assert.deepEqual([...sh].sort(), items);
  assert.deepEqual(items, [1, 2, 3, 4, 5], "input not mutated");
  assert.notDeepEqual(streamFor("x").shuffle(items), streamFor("y").shuffle(items));
  assert.deepEqual(streamFor("x").shuffle(items), streamFor("x").shuffle(items));
});
