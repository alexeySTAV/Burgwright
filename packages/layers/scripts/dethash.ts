// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// M2 Step 28e5c3 (dev only): find where two machines' models for the same commit/preset/seed differ.
//   node packages/layers/scripts/dethash.ts dump --presets river-town,walled-town,city --seeds s1 --out <dir>
//   node packages/layers/scripts/dethash.ts compare <dirA> <dirB>
// dump prints the environment, the whole-model hash (as culture.test: sha256 of JSON.stringify, 16 hex)
// and one hash per layer and per top-level key, and writes <dir>/<preset>.<seed>.json (the model, compact).
// compare prints, per file, the first differing layer and the first differing JSON path (17 significant digits).
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, platform, arch } from "node:os";
import { join } from "node:path";
import { generate } from "@burgwright/core";
import { fullRegistries } from "../test/helpers.ts";

type J = unknown;
const h = (s: string): string => createHash("sha256").update(s).digest("hex").slice(0, 16);
const isObj = (v: J): v is Record<string, J> => typeof v === "object" && v !== null && !Array.isArray(v);

// Entity collections: top-level record-of-objects whose values carry a string `layer`.
function collections(m: Record<string, J>): string[] {
  return Object.keys(m).filter((k) => {
    const v = m[k];
    if (!isObj(v)) return false;
    const vals = Object.values(v);
    return vals.length > 0 && vals.every((e) => isObj(e) && typeof e["layer"] === "string");
  });
}

// Per layer id: its definition plus every entity (by collection) that belongs to it.
function byLayer(m: Record<string, J>): { ids: string[]; parts: Map<string, Record<string, J>>; rest: Record<string, J> } {
  const cols = collections(m);
  const layers = (m["layers"] as Record<string, J>[]) ?? [];
  const parts = new Map<string, Record<string, J>>();
  const ids: string[] = [];
  for (const l of layers) { const id = String(l["id"]); ids.push(id); parts.set(id, { layer: l }); }
  const rest: Record<string, J> = {};
  for (const k of Object.keys(m)) if (k !== "layers" && !cols.includes(k)) rest[k] = m[k];
  for (const k of cols) {
    for (const [id, e] of Object.entries(m[k] as Record<string, Record<string, J>>)) {
      const lid = String(e["layer"]);
      let p = parts.get(lid);
      if (!p) { p = {}; parts.set(lid, p); ids.push(lid); }
      ((p[k] ??= {}) as Record<string, J>)[id] = e;
    }
  }
  return { ids, parts, rest };
}

function dump(args: string[]): void {
  const opt = (n: string, d?: string): string => { const i = args.indexOf(n); const v = i >= 0 ? args[i + 1] : d; if (v === undefined) throw new Error(`missing ${n}`); return v; };
  const presets = opt("--presets").split(","), seeds = opt("--seeds").split(","), out = opt("--out");
  mkdirSync(out, { recursive: true });
  console.log(`node ${process.versions.node} v8 ${process.versions.v8} ${platform()}/${arch()} cpu ${cpus()[0]?.model ?? "?"}`);
  for (const preset of presets) for (const seed of seeds) {
    const r = generate({ preset, seed }, { registries: fullRegistries() });
    if (!r.ok) { console.log(`${preset}\t${seed}\trefused`); continue; }
    const json = JSON.stringify(r.model);
    writeFileSync(join(out, `${preset}.${seed}.json`), json);
    const m = JSON.parse(json) as Record<string, J>;
    console.log(`${preset}\t${seed}\t${h(json)}`);
    const { ids, parts, rest } = byLayer(m);
    for (const id of ids) {
      const p = parts.get(id)!;
      console.log(`  layer ${id}\t${h(JSON.stringify(p))}\t` + Object.keys(p).map((k) => `${k}:${h(JSON.stringify(p[k]))}`).join(" "));
    }
    console.log(`  other\t${Object.keys(rest).map((k) => `${k}:${h(JSON.stringify(rest[k]))}`).join(" ")}`);
  }
}

const num = (n: number): string => (Number.isFinite(n) ? n.toPrecision(17) : String(n));
const show = (v: J): string => (typeof v === "number" ? num(v) : JSON.stringify(v)?.slice(0, 120) ?? "undefined");

// First difference in depth-first order of A's keys; key-order differences count (they change the hash).
function firstDiff(a: J, b: J, path: string): { path: string; a: string; b: string } | null {
  if (typeof a === "number" && typeof b === "number") return Object.is(a, b) ? null : { path, a: num(a), b: num(b) };
  if (Array.isArray(a) && Array.isArray(b)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) { const d = firstDiff(a[i], b[i], `${path}[${i}]`); if (d) return d; }
    return a.length === b.length ? null : { path: `${path}.length`, a: String(a.length), b: String(b.length) };
  }
  if (isObj(a) && isObj(b)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    for (const k of ka) {
      if (!(k in b)) return { path: `${path}.${k}`, a: show(a[k]), b: "(missing)" };
      const d = firstDiff(a[k], b[k], `${path}.${k}`); if (d) return d;
    }
    for (const k of kb) if (!(k in a)) return { path: `${path}.${k}`, a: "(missing)", b: show(b[k]) };
    if (ka.join("\u0000") !== kb.join("\u0000")) return { path: `${path} (key order)`, a: ka.slice(0, 8).join(","), b: kb.slice(0, 8).join(",") };
    return null;
  }
  return JSON.stringify(a) === JSON.stringify(b) ? null : { path, a: show(a), b: show(b) };
}

function compare(dirA: string, dirB: string): void {
  const files = readdirSync(dirA).filter((f) => f.endsWith(".json")).sort();
  let bad = 0;
  for (const f of files) {
    let tb: string;
    try { tb = readFileSync(join(dirB, f), "utf8"); } catch { console.log(`${f}: missing in ${dirB}`); bad++; continue; }
    const ta = readFileSync(join(dirA, f), "utf8");
    if (ta === tb) { console.log(`${f}: identical (${h(ta)})`); continue; }
    bad++;
    const A = byLayer(JSON.parse(ta) as Record<string, J>), B = byLayer(JSON.parse(tb) as Record<string, J>);
    let found = false;
    for (const id of A.ids) {
      const pb = B.parts.get(id);
      const d = firstDiff(A.parts.get(id), pb ?? "(layer missing)", "");
      if (d) { console.log(`${f}: first differing layer ${id}, path ${d.path}\n    A ${d.a}\n    B ${d.b}`); found = true; break; }
    }
    if (!found) {
      const extra = B.ids.find((id) => !A.parts.has(id));
      const d = extra ? { path: `layer ${extra}`, a: "(missing)", b: "present" } : firstDiff(A.rest, B.rest, "");
      console.log(d ? `${f}: no layer differs; non-layer data path ${d.path}\n    A ${d.a}\n    B ${d.b}` : `${f}: differs only in whitespace/serialisation`);
    }
  }
  console.log(bad === 0 ? "identical" : `${bad} of ${files.length} differ`);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "dump") dump(rest);
else if (cmd === "compare" && rest.length === 2) compare(rest[0]!, rest[1]!);
else { console.error("usage: dethash.ts dump --presets a,b --seeds s1 --out <dir> | compare <dirA> <dirB>"); process.exit(2); }
