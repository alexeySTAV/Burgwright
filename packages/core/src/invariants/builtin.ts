// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The M1 invariant suite INV-01…INV-08 (§7.5). Each runs on the whole model or scoped to a change
// set (FR-22): in scoped mode the subjects are the changed entities, every entity of the invariant's
// kinds inside the scope bbox, and every entity referring to a changed one. Messages carry ids only,
// never coordinates, so a violation keeps its identity while geometry moves (new vs pre-existing).
import { distinctVertexCount, expandRect, isCCW, polygonArea, rectContainsPoint, rectsIntersect } from "../geom/basic.ts";
import { distPolylineRing, isSimplePolygon, polygonsOverlap, polylineIntersectsPolygonInterior, pointStrictlyInPolygon } from "../geom/predicates.ts";
import type { Polygon, Polyline, Rect, Vec } from "../geom/types.ts";
import { entityBBox, entityPoints } from "../generate/geomfields.ts";
import { referencesOf } from "../generate/refs.ts";
import { kindOfId } from "../model/kinds.ts";
import type { AnyEntity, EntityKind, Id, ReadonlyModel, StreetEdge, WaterBody } from "../model/types.ts";
import { ENTITY_KINDS } from "../model/types.ts";
import type { ModelIndex } from "./spatial.ts";
import { indexFor } from "./spatial.ts";
import type { Invariant, Scope, Violation } from "./types.ts";

/**
 * INV-06 (amendment 1 C3): how far a lot boundary may lie from the carriageway edge of its frontage
 * street, i.e. from the edge's path offset by widthM / 2. 1.0 m [VERIFY] in M2 against real lot
 * layouts: larger than quantization error plus a pavement gap, smaller than the narrowest lot depth.
 */
export const FRONTAGE_TOLERANCE_M = 1.0;

type Subject = { kind: EntityKind; id: Id; e: AnyEntity };
type Ent = { kind: EntityKind; id: Id };

function entity(model: ReadonlyModel, kind: EntityKind, id: Id): AnyEntity | undefined {
  const map = model[kind] as Readonly<Record<Id, AnyEntity>>;
  return Object.hasOwn(map, id) ? (map[id] as AnyEntity) : undefined;
}
const isLive = (e: AnyEntity | undefined): e is AnyEntity => e !== undefined && e.demolishedBy === undefined;

/** The entities an invariant inspects for a scope, sorted by kind order then id. */
export function subjects(model: ReadonlyModel, scope: Scope, kinds: readonly EntityKind[], idx?: ModelIndex): Subject[] {
  const out: Subject[] = [];
  if (scope === "all") {
    for (const k of kinds) {
      const map = model[k] as Readonly<Record<Id, AnyEntity>>;
      for (const id of Object.keys(map).sort()) {
        const e = map[id] as AnyEntity;
        if (isLive(e)) out.push({ kind: k, id, e });
      }
    }
    return out;
  }
  const index = idx ?? indexFor(model);
  const want = new Set(kinds);
  const seen = new Set<string>();
  const addOne = (k: EntityKind, id: Id): void => {
    if (!want.has(k) || seen.has(`${k}:${id}`)) return;
    const e = entity(model, k, id);
    if (!isLive(e)) return;
    seen.add(`${k}:${id}`);
    out.push({ kind: k, id, e });
  };
  for (const id of scope.ids) {
    const k = kindOfId(id);
    if (k === null) continue;
    addOne(k, id);
    for (const r of index.referrers(k, id)) addOne(r.kind, r.id);
  }
  if (scope.bbox !== null) {
    const box = expandRect(scope.bbox, 1);
    for (const k of kinds) for (const id of index.query(k, box)) addOne(k, id);
  }
  const order = new Map(ENTITY_KINDS.map((k, i) => [k, i]));
  return out.sort((a, b) => order.get(a.kind)! - order.get(b.kind)! || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function polygonsOf(kind: EntityKind, e: AnyEntity): Polygon[] {
  const o = e as unknown as Record<string, unknown>;
  const out: Polygon[] = [];
  if (kind === "water") out.push(...((o["area"] as Polygon[]) ?? []));
  else if (o["area"] !== undefined) out.push(o["area"] as Polygon);
  if (o["footprint"] !== undefined) out.push(o["footprint"] as Polygon);
  return out;
}
function polylinesOf(e: AnyEntity): Polyline[] {
  const o = e as unknown as Record<string, unknown>;
  const out: Polyline[] = [];
  for (const k of ["path", "centreline"]) if (Array.isArray(o[k])) out.push(o[k] as Polyline);
  return out;
}

const dedupe = (vs: Violation[]): Violation[] => {
  const seen = new Set<string>();
  return vs.filter((v) => {
    const k = `${v.message}|${v.entities.map((e) => `${e.kind}:${e.id}`).join(",")}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const sortEnts = (es: Ent[]): Ent[] => [...es].sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const GEOM_KINDS = ENTITY_KINDS;

export const INV01: Invariant = {
  id: "INV-01",
  summary: "Every reference resolves to an existing entity of the right kind, in the same or a lower layer.",
  kinds: [...ENTITY_KINDS],
  check(model, scope) {
    const layerIdx = new Map(model.layers.map((l, i) => [l.id, i]));
    const out: Violation[] = [];
    for (const s of subjects(model, scope, this.kinds)) {
      for (const r of referencesOf(s.kind, s.e)) {
        const t = entity(model, r.kind, r.id);
        if (t === undefined) {
          out.push({ invariant: "INV-01", message: `${s.kind} ${s.id}: ${r.field} → ${r.kind} ${r.id} does not exist`, entities: [{ kind: s.kind, id: s.id }] });
        } else if ((layerIdx.get(t.layer) ?? -1) > (layerIdx.get(s.e.layer) ?? -1)) {
          out.push({ invariant: "INV-01", message: `${s.kind} ${s.id}: ${r.field} → ${r.kind} ${r.id} is in higher layer ${t.layer}`, entities: sortEnts([{ kind: s.kind, id: s.id }, { kind: r.kind, id: r.id }]) });
        }
      }
    }
    return out;
  },
};

export const INV02: Invariant = {
  id: "INV-02",
  summary: "All geometry lies inside the frame.",
  kinds: [...GEOM_KINDS],
  check(model, scope) {
    const f = model.frame;
    const out: Violation[] = [];
    for (const s of subjects(model, scope, this.kinds)) {
      if (!entityPoints(s.e).every((p) => rectContainsPoint(f, p as Vec))) {
        out.push({ invariant: "INV-02", message: `${s.kind} ${s.id} has geometry outside the frame`, entities: [{ kind: s.kind, id: s.id }] });
      }
    }
    return out;
  },
};

export const INV03: Invariant = {
  id: "INV-03",
  summary: "Polygons are simple with ≥ 3 distinct vertices, area > 1 m², outer CCW and holes CW; polylines have ≥ 2 distinct points.",
  kinds: [...GEOM_KINDS],
  check(model, scope) {
    const out: Violation[] = [];
    for (const s of subjects(model, scope, this.kinds)) {
      const bad = (what: string): void => {
        out.push({ invariant: "INV-03", message: `${s.kind} ${s.id}: ${what}`, entities: [{ kind: s.kind, id: s.id }] });
      };
      for (const p of polygonsOf(s.kind, s.e)) {
        if (distinctVertexCount(p.outer) < 3) bad("polygon has fewer than 3 distinct vertices");
        else if (!isSimplePolygon(p)) bad("polygon is not simple");
        else if (!isCCW(p.outer) || (p.holes ?? []).some((h) => isCCW(h))) bad("polygon orientation (outer CCW, holes CW)");
        else if (!(polygonArea(p) > 1)) bad("polygon area ≤ 1 m²");
      }
      for (const pl of polylinesOf(s.e)) if (distinctVertexCount(pl) < 2) bad("polyline has fewer than 2 distinct points");
    }
    return dedupe(out);
  },
};

export const INV04: Invariant = {
  id: "INV-04",
  summary: "No protected entity is demolished.",
  kinds: [...ENTITY_KINDS],
  check(model, scope) {
    const out: Violation[] = [];
    // Demolished entities are skipped by subjects(); this invariant is about exactly those.
    const ids: { kind: EntityKind; id: Id }[] = [];
    if (scope === "all") {
      for (const k of ENTITY_KINDS) for (const id of Object.keys(model[k]).sort()) ids.push({ kind: k, id });
    } else {
      for (const id of scope.ids) {
        const k = kindOfId(id);
        if (k !== null) ids.push({ kind: k, id });
      }
    }
    for (const { kind, id } of ids) {
      const e = entity(model, kind, id);
      if (e !== undefined && e.protected === true && e.demolishedBy !== undefined) {
        out.push({ invariant: "INV-04", message: `protected ${kind} ${id} is demolished by layer ${e.demolishedBy}`, entities: [{ kind, id }] });
      }
    }
    return out;
  },
};

const WET_KINDS: EntityKind[] = ["water", "lots", "buildings", "landmarks", "streetEdges", "railEdges"];
const EDGE_KINDS = new Set<EntityKind>(["streetEdges", "railEdges"]);

/** Crossing types each water type allows (§8.4, amendment 1 C7): fords only over rivers. */
export function crossingAllowed(type: string, water: WaterBody["type"]): boolean {
  return type === "ford" ? water === "river" : type === "bridge" || type === "ferry";
}

type EdgeLike = { id: Id; path: Vec[]; crossing?: { type: string; over: Id } };

export const INV05: Invariant = {
  id: "INV-05",
  summary:
    "No lot, building, landmark point, street or rail edge enters a water body's interior (boundary contact allowed); an edge with a crossing may enter exactly crossing.over, with a type that water allows.",
  kinds: WET_KINDS,
  check(model, scope) {
    const idx = indexFor(model);
    const out: Violation[] = [];
    const subs = subjects(model, scope, this.kinds, idx);
    const waterNear = (r: Rect | null): WaterBody[] => {
      if (r === null) return [];
      return idx
        .query("water", r)
        .map((id) => entity(model, "water", id) as WaterBody | undefined)
        .filter((w): w is WaterBody => isLive(w));
    };
    const testPair = (kind: EntityKind, e: AnyEntity, w: WaterBody): void => {
      const ents = sortEnts([{ kind, id: e.id }, { kind: "water", id: w.id }]);
      const any = (pred: (p: Polygon) => boolean): boolean => w.area.some((p) => pred(p as Polygon));
      const label = kind === "streetEdges" ? "street edge" : kind === "railEdges" ? "rail edge" : kind.slice(0, -1);
      switch (kind) {
        case "lots":
          if (any((p) => polygonsOverlap((e as { area: Polygon }).area, p))) out.push({ invariant: "INV-05", message: `lot ${e.id} overlaps water ${w.id}`, entities: ents });
          return;
        case "buildings":
          if (any((p) => polygonsOverlap((e as { footprint: Polygon }).footprint, p))) out.push({ invariant: "INV-05", message: `building ${e.id} overlaps water ${w.id}`, entities: ents });
          return;
        case "landmarks":
          if (any((p) => pointStrictlyInPolygon((e as { at: Vec }).at, p))) out.push({ invariant: "INV-05", message: `landmark ${e.id} stands in water ${w.id}`, entities: ents });
          return;
        case "streetEdges":
        case "railEdges": {
          const ed = e as unknown as EdgeLike;
          if (!any((p) => polylineIntersectsPolygonInterior(ed.path, p))) return;
          if (ed.crossing === undefined) out.push({ invariant: "INV-05", message: `${label} ${e.id} enters water ${w.id} without a crossing`, entities: ents });
          else if (ed.crossing.over !== w.id) out.push({ invariant: "INV-05", message: `${label} ${e.id} enters water ${w.id}, not its crossing.over ${ed.crossing.over}`, entities: ents });
          return;
        }
        default:
          return;
      }
    };
    for (const s of subs) {
      if (s.kind === "water") {
        const w = s.e as WaterBody;
        const bb = entityBBox(w);
        if (bb !== null) {
          for (const k of ["lots", "buildings", "landmarks", "streetEdges", "railEdges"] as const) {
            for (const id of idx.query(k, bb)) {
              const e = entity(model, k, id);
              if (isLive(e)) testPair(k, e, w);
            }
          }
        }
        continue;
      }
      for (const w of waterNear(entityBBox(s.e))) testPair(s.kind, s.e, w);
      if (EDGE_KINDS.has(s.kind)) {
        const ed = s.e as unknown as EdgeLike;
        if (ed.crossing !== undefined) {
          const label = s.kind === "railEdges" ? "rail" : "street";
          const w = entity(model, "water", ed.crossing.over) as WaterBody | undefined;
          const ents = (wid: Id): Ent[] => sortEnts([{ kind: s.kind, id: ed.id }, { kind: "water", id: wid }]);
          if (isLive(w)) {
            if (!crossingAllowed(ed.crossing.type, w.type)) {
              out.push({ invariant: "INV-05", message: `${label} edge ${ed.id}: a ${ed.crossing.type} cannot cross ${w.type} ${w.id}`, entities: ents(w.id) });
            }
            // Amendment 2 C1: a crossing edge must enter the interior of crossing.over.
            if (!w.area.some((p) => polylineIntersectsPolygonInterior(ed.path, p as Polygon))) {
              out.push({ invariant: "INV-05", message: `${label} edge ${ed.id} does not cross its crossing.over ${w.id}`, entities: ents(w.id) });
            }
          }
          // Amendment 2 C1: both end nodes lie outside every water interior.
          const ends = [ed.path[0], ed.path[ed.path.length - 1]].filter((p): p is Vec => p !== undefined);
          for (const end of ends) {
            for (const ww of waterNear({ minX: end[0], minY: end[1], maxX: end[0], maxY: end[1] })) {
              if (ww.area.some((p) => pointStrictlyInPolygon(end, p as Polygon))) {
                out.push({ invariant: "INV-05", message: `${label} edge ${ed.id} has an end node inside water ${ww.id}`, entities: ents(ww.id) });
              }
            }
          }
        }
      }
    }
    return dedupe(out);
  },
};

export const INV06: Invariant = {
  id: "INV-06",
  summary: "Every lot's boundary comes within FRONTAGE_TOLERANCE_M (1.0 m) of the carriageway edge of its frontage street (path offset by widthM / 2).",
  kinds: ["lots", "streetEdges"],
  check(model, scope) {
    const out: Violation[] = [];
    for (const s of subjects(model, scope, ["lots"])) {
      const lot = s.e as { area: Polygon; frontage: Id };
      const edge = entity(model, "streetEdges", lot.frontage) as StreetEdge | undefined;
      if (edge === undefined) continue; // INV-01 reports it
      const d = distPolylineRing(edge.path, lot.area.outer);
      if (!(d <= edge.widthM / 2 + FRONTAGE_TOLERANCE_M + 1e-9)) {
        out.push({ invariant: "INV-06", message: `lot ${s.id} does not front its street edge ${edge.id}`, entities: sortEnts([{ kind: "lots", id: s.id }, { kind: "streetEdges", id: edge.id }]) });
      }
    }
    return out;
  },
};

export const INV07: Invariant = {
  id: "INV-07",
  summary: "The live street graph is connected (edges of every crossing type, ferries included, connect), except components that touch the frame edge.",
  kinds: ["streetNodes", "streetEdges"],
  check(model, scope) {
    if (scope !== "all" && !scope.ids.some((id) => {
      const k = kindOfId(id);
      return k === "streetNodes" || k === "streetEdges";
    })) return [];
    // Union–find over live nodes and edges.
    const nodeIds = Object.keys(model.streetNodes).filter((id) => isLive(model.streetNodes[id] as AnyEntity)).sort();
    const parent = new Map<string, string>(nodeIds.map((id) => [id, id]));
    const find = (x: string): string => {
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r)!;
      let c = x;
      while (parent.get(c) !== r) {
        const n = parent.get(c)!;
        parent.set(c, r);
        c = n;
      }
      return r;
    };
    const edgeIds = Object.keys(model.streetEdges).sort();
    for (const id of edgeIds) {
      const e = model.streetEdges[id]!;
      if (e.demolishedBy !== undefined || !parent.has(e.from) || !parent.has(e.to)) continue;
      const a = find(e.from);
      const b = find(e.to);
      if (a !== b) parent.set(a < b ? b : a, a < b ? a : b);
    }
    const comps = new Map<string, string[]>();
    for (const id of nodeIds) {
      const r = find(id);
      const c = comps.get(r);
      if (c === undefined) comps.set(r, [id]);
      else c.push(id);
    }
    if (comps.size <= 1) return [];
    const f = model.frame;
    const onFrame = (p: Vec): boolean => p[0] <= f.minX || p[0] >= f.maxX || p[1] <= f.minY || p[1] >= f.maxY;
    const list = [...comps.values()].sort((a, b) => b.length - a.length || (a[0]! < b[0]! ? -1 : 1));
    const out: Violation[] = [];
    for (const comp of list.slice(1)) {
      if (comp.some((id) => onFrame(model.streetNodes[id]!.at as Vec))) continue;
      out.push({ invariant: "INV-07", message: `street graph component of ${comp.length} node(s) starting at ${comp[0]} is disconnected and does not reach the frame edge`, entities: comp.map((id) => ({ kind: "streetNodes" as const, id })) });
    }
    return out;
  },
};

const LANDING_CROSSINGS = new Set(["ford", "ferry"]);

export const INV08: Invariant = {
  id: "INV-08",
  summary:
    "Street and rail edge paths start at their from node and end at their to node, exactly; ford and ferry edges end at landing nodes, and every landing ends a ford or ferry.",
  kinds: ["streetNodes", "streetEdges", "railNodes", "railEdges"],
  check(model, scope) {
    const out: Violation[] = [];
    const idx = scope === "all" ? undefined : indexFor(model);
    for (const s of subjects(model, scope, ["streetEdges", "railEdges"], idx)) {
      const e = s.e as unknown as { from: Id; to: Id; path: Vec[]; crossing?: { type: string } };
      const nodeKind: EntityKind = s.kind === "streetEdges" ? "streetNodes" : "railNodes";
      const from = entity(model, nodeKind, e.from) as { at: Vec; type?: string } | undefined;
      const to = entity(model, nodeKind, e.to) as { at: Vec; type?: string } | undefined;
      if (from === undefined || to === undefined) continue; // INV-01
      const first = e.path[0];
      const last = e.path[e.path.length - 1];
      const same = (p: Vec | undefined, q: Vec): boolean => p !== undefined && p[0] === q[0] && p[1] === q[1];
      if (!same(first, from.at) || !same(last, to.at)) {
        out.push({ invariant: "INV-08", message: `${s.kind} ${s.id} path does not run from its from node to its to node`, entities: sortEnts([{ kind: s.kind, id: s.id }, { kind: nodeKind, id: e.from }, { kind: nodeKind, id: e.to }]) });
      }
      // Amendment 2 C2: ford and ferry edges end at landings.
      if (s.kind === "streetEdges" && e.crossing !== undefined && LANDING_CROSSINGS.has(e.crossing.type)) {
        for (const [nid, n] of [[e.from, from], [e.to, to]] as const) {
          if (n.type !== "landing") {
            out.push({ invariant: "INV-08", message: `${e.crossing.type} edge ${s.id} ends at street node ${nid}, which is not a landing`, entities: sortEnts([{ kind: "streetEdges", id: s.id }, { kind: "streetNodes", id: nid }]) });
          }
        }
      }
    }
    // Amendment 2 C2: every landing ends at least one live ford or ferry edge.
    const index = idx ?? indexFor(model);
    for (const s of subjects(model, scope, ["streetNodes"], index)) {
      if ((s.e as { type?: string }).type !== "landing") continue;
      const served = index.referrers("streetNodes", s.id).some((r) => {
        if (r.kind !== "streetEdges") return false;
        const ed = entity(model, "streetEdges", r.id) as (AnyEntity & { from: Id; to: Id; crossing?: { type: string } }) | undefined;
        return isLive(ed) && (ed.from === s.id || ed.to === s.id) && ed.crossing !== undefined && LANDING_CROSSINGS.has(ed.crossing.type);
      });
      if (!served) out.push({ invariant: "INV-08", message: `landing ${s.id} is not the end of any ford or ferry edge`, entities: [{ kind: "streetNodes", id: s.id }] });
    }
    return out;
  },
};

export const BUILTIN_INVARIANTS: readonly Invariant[] = [INV01, INV02, INV03, INV04, INV05, INV06, INV07, INV08];
