// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Hand-written structural validator (FR-05, §9d). Treats input as untrusted: never evaluates it,
// never throws, bounds strings, numbers, nesting and vertex counts, rejects unknown fields.
// Referential integrity between entities and geometric validity are invariants (INV-01…), not here.
import { isQuantized } from "../geom/quantize.ts";
import { parseIdForKind, LAYER_ID_RE } from "./ids.ts";
import type { EntityKind, Issue } from "./types.ts";
import { ENTITY_KINDS, FORMAT, SCHEMA_VERSION } from "./types.ts";

/** Input bounds. All [OVERRIDE IF NEEDED] (§9d, §14.6). */
export const LIMITS = {
  nameLength: 120,
  tagLength: 256,
  tagCount: 64,
  seedLength: 256,
  shortString: 64,
  fragmentLength: 4096,
  jsonDepth: 32,
  jsonNodes: 100_000,
  ringVertices: 100_000,
  holes: 10_000,
  polygonsPerWater: 10_000,
  layers: 64,
  terrainCells: 16_000_000,
  maxIssues: 1000,
  frameSide: 24_000,
  /** Coordinates beyond this are rejected structurally; INV-02 checks the actual frame. */
  coordAbs: 1_000_000,
} as const;

const KIND_SET = new Set<string>(ENTITY_KINDS);

/** A ford must be passable by a cart (amendment 1 ledger). 2 m [VERIFY] in M2. */
export const FORD_MIN_WIDTH_M = 2;
const OPEN_STRING_RE = /^[a-zA-Z][a-zA-Z0-9_.-]*$/;

class Ctx {
  issues: Issue[] = [];
  layerIds = new Set<string>();
  layerGen = new Map<string, unknown>();
  full = false;
  add(code: string, path: string, message: string): void {
    if (this.full) return;
    if (this.issues.length >= LIMITS.maxIssues) {
      this.issues.push({ code: "too-many-issues", path: "", message: `stopped after ${LIMITS.maxIssues} issues` });
      this.full = true;
      return;
    }
    this.issues.push({ code, path, message });
  }
}

export const ptr = (base: string, key: string | number): string =>
  `${base}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const typeName = (x: unknown): string => (x === null ? "null" : Array.isArray(x) ? "array" : typeof x);

type Check = (x: unknown, path: string, c: Ctx) => void;

function str(min: number, max: number, re?: RegExp): Check {
  return (x, p, c) => {
    if (typeof x !== "string") return c.add("type", p, `expected string, got ${typeName(x)}`);
    if (x.length < min || x.length > max) return c.add("too-long", p, `string length ${x.length} outside ${min}..${max}`);
    if (re !== undefined && !re.test(x)) c.add("pattern", p, `"${x.slice(0, 40)}" does not match ${re.source}`);
  };
}
function num(opts: { min?: number; max?: number; int?: boolean; q?: boolean; gt?: number } = {}): Check {
  return (x, p, c) => {
    if (typeof x !== "number") return c.add("type", p, `expected number, got ${typeName(x)}`);
    if (!Number.isFinite(x)) return c.add("not-finite", p, "number must be finite");
    if (opts.int === true && !Number.isSafeInteger(x)) return c.add("not-integer", p, `${x} is not an integer`);
    if (opts.min !== undefined && x < opts.min) return c.add("range", p, `${x} < ${opts.min}`);
    if (opts.max !== undefined && x > opts.max) return c.add("range", p, `${x} > ${opts.max}`);
    if (opts.gt !== undefined && !(x > opts.gt)) return c.add("range", p, `${x} must be > ${opts.gt}`);
    if (opts.q === true && !isQuantized(x)) c.add("not-quantized", p, `${x} is not on the 0.1 m grid`);
  };
}
const coord = num({ min: -LIMITS.coordAbs, max: LIMITS.coordAbs, q: true });
const bool: Check = (x, p, c) => {
  if (typeof x !== "boolean") c.add("type", p, `expected boolean, got ${typeName(x)}`);
};
const literal = (v: unknown): Check => (x, p, c) => {
  if (x !== v) c.add("value", p, `expected ${JSON.stringify(v)}, got ${JSON.stringify(x)?.slice(0, 40)}`);
};
const oneOf = (vals: readonly string[]): Check => (x, p, c) => {
  if (typeof x !== "string" || !vals.includes(x)) c.add("enum", p, `expected one of ${vals.join(", ")}`);
};
function arr(item: Check, min = 0, max = Number.MAX_SAFE_INTEGER, code = "length"): Check {
  return (x, p, c) => {
    if (!Array.isArray(x)) return c.add("type", p, `expected array, got ${typeName(x)}`);
    if (x.length < min || x.length > max) return c.add(code, p, `array length ${x.length} outside ${min}..${max}`);
    for (let i = 0; i < x.length && !c.full; i++) item(x[i], `${p}/${i}`, c);
  };
}
const vec: Check = (x, p, c) => {
  if (!Array.isArray(x) || x.length !== 2) return c.add("type", p, "expected [x, y]");
  coord(x[0], `${p}/0`, c);
  coord(x[1], `${p}/1`, c);
};
const ring = arr(vec, 3, LIMITS.ringVertices, "ring-size");
const polyline = arr(vec, 2, LIMITS.ringVertices, "polyline-size");
const polygon: Check = obj({ outer: ring }, { holes: arr(ring, 0, LIMITS.holes) });
const rect: Check = obj({ minX: coord, minY: coord, maxX: coord, maxY: coord });
const layerRef: Check = (x, p, c) => {
  if (typeof x !== "string" || !c.layerIds.has(x)) c.add("unknown-layer", p, `unknown layer ${JSON.stringify(x)?.slice(0, 40)}`);
};
const anyId: Check = (x, p, c) => {
  if (typeof x !== "string" || x.length === 0 || x.length > 80 || !/^[a-z0-9][a-z0-9.-]*$/.test(x)) c.add("bad-id", p, "malformed id");
};
const idOf = (kind: EntityKind): Check => (x, p, c) => {
  if (typeof x !== "string" || parseIdForKind(x, kind) === null) c.add("bad-id", p, `malformed ${kind} id ${JSON.stringify(x)?.slice(0, 40)}`);
};
const kindName: Check = (x, p, c) => {
  if (typeof x !== "string" || !KIND_SET.has(x)) c.add("enum", p, "expected an entity kind");
};

/** Runs several checks on the same value. */
function all(...checks: Check[]): Check {
  return (x, p, c) => {
    for (const ch of checks) ch(x, p, c);
  };
}

function obj(req: Record<string, Check>, opt: Record<string, Check> = {}): Check {
  return (x, p, c) => {
    if (!isObj(x)) return c.add("type", p, `expected object, got ${typeName(x)}`);
    for (const k in req) {
      if (!Object.hasOwn(x, k) || x[k] === undefined) c.add("required", ptr(p, k), "missing required field");
      else req[k]!(x[k], ptr(p, k), c);
    }
    for (const k of Object.keys(x)) {
      if (Object.hasOwn(req, k)) continue;
      if (Object.hasOwn(opt, k)) {
        if (x[k] === undefined) continue;
        if (x[k] === null) c.add("type", ptr(p, k), "optional fields are omitted, not null");
        else opt[k]!(x[k], ptr(p, k), c);
      } else c.add("unknown-field", ptr(p, k), `unknown field "${k.slice(0, 40)}"`);
    }
  };
}

/** Bounded arbitrary JSON (layer params, edit params): finite numbers, depth and size limits. Iterative. */
export const json: Check = (x, p, c) => {
  const stack: [unknown, number, string][] = [[x, 0, p]];
  let nodes = 0;
  while (stack.length > 0) {
    const [v, d, at] = stack.pop()!;
    if (++nodes > LIMITS.jsonNodes) return c.add("too-large", p, `JSON value has more than ${LIMITS.jsonNodes} nodes`);
    if (d > LIMITS.jsonDepth) return c.add("too-deep", at, `nesting deeper than ${LIMITS.jsonDepth}`);
    if (v === null || typeof v === "boolean") continue;
    if (typeof v === "number") {
      if (!Number.isFinite(v)) c.add("not-finite", at, "number must be finite");
      continue;
    }
    if (typeof v === "string") {
      if (v.length > 65536) c.add("too-long", at, "string longer than 65536");
      continue;
    }
    if (Array.isArray(v)) {
      for (let i = v.length - 1; i >= 0; i--) stack.push([v[i], d + 1, `${at}/${i}`]);
      continue;
    }
    if (isObj(v) && Object.getPrototypeOf(v) === Object.prototype || (isObj(v) && Object.getPrototypeOf(v) === null)) {
      const keys = Object.keys(v as object);
      for (let i = keys.length - 1; i >= 0; i--) stack.push([(v as Record<string, unknown>)[keys[i]!], d + 1, ptr(at, keys[i]!)]);
      continue;
    }
    c.add("type", at, `not a JSON value (${typeName(v)})`);
  }
};

const tags: Check = (x, p, c) => {
  if (!isObj(x)) return c.add("type", p, "expected object of strings");
  const keys = Object.keys(x);
  if (keys.length > LIMITS.tagCount) return c.add("too-many", p, `more than ${LIMITS.tagCount} tags`);
  for (const k of keys) {
    if (k.length === 0 || k.length > LIMITS.tagLength) c.add("too-long", ptr(p, k), "tag key length outside 1..256");
    str(0, LIMITS.tagLength)(x[k], ptr(p, k), c);
  }
};

const nameStr = str(0, LIMITS.nameLength);
const openStr = str(1, LIMITS.shortString, OPEN_STRING_RE);
const base = { id: anyId, layer: layerRef, origin: oneOf(["generated", "edit"]) };
const baseOpt = { name: nameStr, protected: literal(true), demolishedBy: layerRef, tags };

const ENTITY: Record<EntityKind, Check> = {
  water: obj(
    { ...base, type: oneOf(["sea", "river", "lake", "canal", "basin", "pond"]), area: arr(polygon, 0, LIMITS.polygonsPerWater) },
    { ...baseOpt, centreline: polyline, widthM: num({ gt: 0, max: 50_000 }) },
  ),
  districts: obj({ ...base, area: polygon, use: openStr }, { ...baseOpt, wealth: num({ min: 0, max: 1 }) }),
  streetNodes: obj({ ...base, at: vec }, { ...baseOpt, type: oneOf(["junction", "end", "gate", "bridgeHead", "landing", "frameEdge"]) }),
  streetEdges: all(
    obj(
      {
        ...base, from: idOf("streetNodes"), to: idOf("streetNodes"),
        class: oneOf(["path", "lane", "street", "avenue", "boulevard", "highway", "quay"]), path: polyline, widthM: num({ gt: 0, max: 1000 }),
      },
      { ...baseOpt, crossing: obj({ type: oneOf(["bridge", "ford", "ferry"]), over: idOf("water") }) },
    ),
    (x, p, c) => {
      // Cross-field crossing rules (§8.4, amendment 1 C7/C8).
      if (!isObj(x) || !isObj(x["crossing"])) return;
      if (x["class"] === "quay") c.add("crossing", ptr(p, "crossing"), "a quay never carries a crossing");
      if (x["crossing"]["type"] === "ford" && typeof x["widthM"] === "number" && x["widthM"] < FORD_MIN_WIDTH_M) {
        c.add("crossing", ptr(p, "widthM"), `a ford needs widthM ≥ ${FORD_MIN_WIDTH_M}`);
      }
    },
  ),
  blocks: obj({ ...base, area: polygon }, { ...baseOpt, district: idOf("districts") }),
  lots: obj(
    {
      ...base, area: polygon, block: idOf("blocks"), frontage: idOf("streetEdges"), use: openStr,
      buildings: oneOf(["derived", "stored"]), density: num({ min: 0, max: 1 }),
    },
    { ...baseOpt, storeys: num({ min: 1, max: 200, int: true }) },
  ),
  buildings: obj(
    { ...base, lot: idOf("lots"), footprint: polygon },
    { ...baseOpt, storeys: num({ min: 1, max: 200, int: true }), use: openStr },
  ),
  landmarks: obj(
    { ...base, type: openStr, at: vec, lot: (x, p, c) => (x === null ? undefined : idOf("lots")(x, p, c)) },
    { ...baseOpt, footprint: polygon },
  ),
  walls: obj({ ...base, path: polyline, closed: bool, type: oneOf(["palisade", "wall", "bastioned"]) }, baseOpt),
  gates: obj({ ...base, wall: idOf("walls"), at: vec }, { ...baseOpt, street: idOf("streetEdges") }),
  railNodes: obj({ ...base, at: vec, type: oneOf(["end", "junction", "buffer", "frameEdge"]) }, baseOpt),
  railEdges: obj(
    { ...base, from: idOf("railNodes"), to: idOf("railNodes"), class: oneOf(["main", "branch", "siding", "yard", "tram"]), path: polyline },
    // v1: rail edges accept only bridges (M3 may widen, e.g. train ferries).
    { ...baseOpt, crossing: obj({ type: oneOf(["bridge"]), over: idOf("water") }) },
  ),
  stations: obj(
    { ...base, type: oneOf(["halt", "through", "terminus", "goods"]), at: vec, railNodes: arr(idOf("railNodes"), 0, 1000) },
    { ...baseOpt, footprint: polygon },
  ),
};

const era = obj({ from: num({ min: 1000, max: 1950, int: true }) }, { to: num({ min: 1000, max: 1950, int: true }) });
const layer = obj(
  {
    id: str(1, 32, LAYER_ID_RE), kind: openStr,
    strategy: obj({ id: str(1, LIMITS.shortString, OPEN_STRING_RE), version: num({ min: 0, int: true, max: 1e9 }) }),
    params: json, generation: num({ min: 0, int: true, max: 1e9 }), locked: bool,
  },
  { seed: str(0, LIMITS.seedLength), era, culture: nameStr },
);
const locator = obj({ kind: kindName, layer: layerRef, at: vec }, { name: nameStr, class: str(1, LIMITS.shortString) });
const editRecord = obj({
  seq: num({ min: 1, int: true }), op: str(3, LIMITS.shortString, /^[a-z]+(\.[a-zA-Z]+)+$/), opVersion: num({ min: 1, int: true, max: 1e6 }),
  params: json, layer: layerRef,
  targets: arr(obj({ param: str(1, LIMITS.shortString), id: anyId, locator }), 0, 1000),
  created: arr(anyId, 0, 100_000),
});
const terrain: Check = (x, p, c) => {
  if (x === null) return;
  obj({
    cellM: num({ gt: 0, max: 10_000, q: true }), origin: vec, cols: num({ min: 1, int: true, max: 1e6 }),
    rows: num({ min: 1, int: true, max: 1e6 }), heights: arr(num({ min: -12_000, max: 12_000, q: true }), 0, LIMITS.terrainCells),
  })(x, p, c);
  if (isObj(x) && typeof x["cols"] === "number" && typeof x["rows"] === "number" && Array.isArray(x["heights"])) {
    if (x["heights"].length !== x["cols"] * x["rows"]) c.add("terrain-size", ptr(p, "heights"), "heights.length must equal cols × rows");
  }
};

/** Structural validation of an untrusted settlement (§8). Empty result = valid. Never throws. */
export function validate(model: unknown): Issue[] {
  const c = new Ctx();
  try {
    validateInto(model, c);
  } catch (e) {
    // A validator bug must not escape as an exception on untrusted input.
    c.add("internal", "", `validator error: ${String(e).slice(0, 200)}`);
  }
  return c.issues;
}

function validateInto(m: unknown, c: Ctx): void {
  if (!isObj(m)) return c.add("type", "", `expected a settlement object, got ${typeName(m)}`);
  if (m["format"] !== FORMAT) return c.add("format", "/format", `expected format "${FORMAT}"`);
  if (m["schemaVersion"] !== SCHEMA_VERSION) {
    return c.add("schema-version", "/schemaVersion", `expected schemaVersion ${SCHEMA_VERSION}, got ${JSON.stringify(m["schemaVersion"])?.slice(0, 20)}`);
  }
  // Layers first: entity checks refer to the layer set.
  if (Array.isArray(m["layers"])) {
    m["layers"].forEach((l, i) => {
      if (isObj(l) && typeof l["id"] === "string") {
        if (c.layerIds.has(l["id"])) c.add("duplicate", `/layers/${i}/id`, `duplicate layer id "${l["id"]}"`);
        c.layerIds.add(l["id"]);
        c.layerGen.set(l["id"], l["generation"]);
      }
    });
  }
  const top = obj(
    {
      format: literal(FORMAT), schemaVersion: literal(SCHEMA_VERSION), name: str(1, LIMITS.nameLength),
      seed: str(0, LIMITS.seedLength), preset: str(1, LIMITS.shortString, /^[a-z][a-z0-9-]*$/), frame: rect,
      meta: obj({ core: str(1, LIMITS.shortString) }, { source: obj({ kind: literal("cityParams-v1"), fragment: str(1, LIMITS.fragmentLength) }) }),
      revision: num({ min: 0, int: true }), layers: arr(layer, 1, LIMITS.layers), terrain,
      ...Object.fromEntries(ENTITY_KINDS.map((k) => [k, entityMap(k)])),
      edits: arr(editRecord), nextEditSeq: num({ min: 1, int: true }),
    },
    { culture: nameStr },
  );
  top(m, "", c);
  if (c.full) return;
  // Cross-field structure.
  const f = m["frame"];
  if (isObj(f) && [f["minX"], f["minY"], f["maxX"], f["maxY"]].every((v) => typeof v === "number")) {
    const w = (f["maxX"] as number) - (f["minX"] as number);
    const h = (f["maxY"] as number) - (f["minY"] as number);
    if (!(w > 0 && h > 0 && w <= LIMITS.frameSide && h <= LIMITS.frameSide)) {
      c.add("frame", "/frame", `frame sides must be > 0 and ≤ ${LIMITS.frameSide} m, got ${w} × ${h}`);
    }
  }
  if (Array.isArray(m["layers"])) {
    m["layers"].forEach((l, i) => {
      if (isObj(l) && isObj(l["era"]) && typeof l["era"]["to"] === "number" && typeof l["era"]["from"] === "number" && l["era"]["to"] < l["era"]["from"]) {
        c.add("range", `/layers/${i}/era`, "era.to must be ≥ era.from");
      }
    });
  }
  if (Array.isArray(m["edits"]) && typeof m["nextEditSeq"] === "number") {
    let prev = 0;
    m["edits"].forEach((e, i) => {
      if (!isObj(e) || typeof e["seq"] !== "number") return;
      if (e["seq"] <= prev) c.add("order", `/edits/${i}/seq`, "edits must be sorted by strictly increasing seq");
      if (e["seq"] >= (m["nextEditSeq"] as number)) c.add("order", `/edits/${i}/seq`, "seq must be < nextEditSeq");
      prev = e["seq"];
    });
  }
}

function entityMap(kind: EntityKind): Check {
  const check = ENTITY[kind];
  return (x, p, c) => {
    if (!isObj(x)) return c.add("type", p, `expected object map of ${kind}`);
    for (const key of Object.keys(x)) {
      if (c.full) return;
      const at = ptr(p, key);
      const e = x[key];
      const parsed = parseIdForKind(key, kind);
      if (parsed === null) {
        c.add("bad-id", at, `malformed ${kind} id "${key.slice(0, 80)}"`);
        continue;
      }
      check(e, at, c);
      if (!isObj(e)) continue;
      if (e["id"] !== key) c.add("id-mismatch", ptr(at, "id"), "entity id must equal its map key");
      const origin = e["origin"];
      if (parsed.scope.kind === "generated") {
        if (origin !== "generated") c.add("origin", ptr(at, "origin"), "generated ids need origin \"generated\"");
        if (parsed.scope.layer !== e["layer"]) c.add("id-layer", ptr(at, "layer"), `id names layer "${parsed.scope.layer}" but entity is in "${String(e["layer"])}"`);
        else if (c.layerGen.get(parsed.scope.layer) !== parsed.scope.generation) {
          c.add("id-generation", at, `id is from generation ${parsed.scope.generation} of layer "${parsed.scope.layer}", which is at ${String(c.layerGen.get(parsed.scope.layer))}`);
        }
      } else if (origin !== "edit") c.add("origin", ptr(at, "origin"), "edit-created ids need origin \"edit\"");
    }
  };
}

/** Checks an arbitrary value as bounded JSON (finite numbers, depth, size). Never throws. */
export function checkJson(value: unknown): Issue[] {
  const c = new Ctx();
  json(value, "", c);
  return c.issues;
}

/** Structural check of one entity of `kind` (strategy output, op output). Never throws. */
export function validateEntity(kind: EntityKind, entity: unknown, layerIds: Iterable<string>): Issue[] {
  const c = new Ctx();
  for (const l of layerIds) c.layerIds.add(l);
  try {
    ENTITY[kind](entity, `/${kind}`, c);
  } catch (e) {
    c.add("internal", "", `validator error: ${String(e).slice(0, 200)}`);
  }
  return c.issues;
}
