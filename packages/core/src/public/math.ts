// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Public, semver-stable subpath `@burgwright/core/math` (amendment 3 C1): the deterministic
// transcendental functions of math/det.ts. Plugins import trig from here; detlint forbids Math.sin & co.
export { sin, cos, tan, asin, acos, atan, atan2, exp, log, pow, hypot } from "../math/det.ts";
