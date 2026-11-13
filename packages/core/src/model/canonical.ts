// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Canonical JSON (§7.4): compact, object keys sorted by UTF-16 code unit at every level (so entity
// maps are ordered by id), shortest round-trip numbers, -0 written as 0, NaN/Infinity/undefined
// rejected (absent optional fields are omitted), one trailing "\n".

/** Canonical JSON text of a JSON-compatible value, without the trailing newline. Throws TypeError. */
export function canonicalJson(value: unknown): string {
  const out: string[] = [];
  write(value, out, "");
  return out.join("");
}

function write(v: unknown, out: string[], path: string): void {
  switch (typeof v) {
    case "string":
      out.push(JSON.stringify(v));
      return;
    case "number":
      if (!Number.isFinite(v)) throw new TypeError(`canonical JSON: non-finite number at ${path || "/"}`);
      out.push(v === 0 ? "0" : String(v));
      return;
    case "boolean":
      out.push(v ? "true" : "false");
      return;
    case "object": {
      if (v === null) {
        out.push("null");
        return;
      }
      if (Array.isArray(v)) {
        out.push("[");
        for (let i = 0; i < v.length; i++) {
          if (i > 0) out.push(",");
          const el: unknown = v[i];
          if (el === undefined) throw new TypeError(`canonical JSON: undefined array element at ${path}/${i}`);
          write(el, out, `${path}/${i}`);
        }
        out.push("]");
        return;
      }
      const o = v as Record<string, unknown>;
      const keys = Object.keys(o).sort();
      out.push("{");
      let first = true;
      for (const k of keys) {
        const x = o[k];
        if (x === undefined) continue; // absent optional field
        if (!first) out.push(",");
        first = false;
        out.push(JSON.stringify(k), ":");
        write(x, out, `${path}/${k}`);
      }
      out.push("}");
      return;
    }
    default:
      throw new TypeError(`canonical JSON: unsupported ${typeof v} at ${path || "/"}`);
  }
}
