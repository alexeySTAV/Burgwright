// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// STUB — design doc M1 §4 Uncertainty Map, row "Cross-engine float determinism".
// Every transcendental function used by core goes through this module (bwtool detlint enforces it).
// Today it forwards to Math.*, which is bit-identical across Node versions on V8 but NOT guaranteed
// identical across engines (SpiderMonkey, JavaScriptCore). M1 guarantees determinism in Node only.
// To make generation engine-independent, replace these bodies with pure-TS implementations
// (correctly rounded or at least fixed-algorithm) — a single-file change. Resolves: M5 agent, with a
// cross-browser determinism test, before M5 regenerates unedited cities from a link.
// Arithmetic, Math.sqrt, Math.floor/ceil/round/trunc/abs/min/max/sign are IEEE-exact; use them directly.

export const sin = (x: number): number => Math.sin(x);
export const cos = (x: number): number => Math.cos(x);
export const tan = (x: number): number => Math.tan(x);
export const asin = (x: number): number => Math.asin(x);
export const acos = (x: number): number => Math.acos(x);
export const atan = (x: number): number => Math.atan(x);
export const atan2 = (y: number, x: number): number => Math.atan2(y, x);
export const exp = (x: number): number => Math.exp(x);
export const log = (x: number): number => Math.log(x);
export const pow = (x: number, y: number): number => Math.pow(x, y);
export const hypot = (...xs: number[]): number => Math.hypot(...xs);
