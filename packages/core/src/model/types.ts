// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// The settlement data model, schema v1 (§8). These types are the source of truth; validate.ts
// checks untrusted input against them field by field.
import type { Polygon, Polyline, Rect, Vec } from "../geom/types.ts";

export type { Polygon, Polyline, Rect, Ring, Vec } from "../geom/types.ts";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type ReadonlyJson = null | boolean | number | string | readonly ReadonlyJson[] | { readonly [key: string]: ReadonlyJson };

/** Recursively read-only; tuples such as Vec keep their shape; Json maps to ReadonlyJson. */
export type DeepReadonly<T> = [T] extends [Json]
  ? [Json] extends [T]
    ? ReadonlyJson
    : DeepReadonlyObject<T>
  : DeepReadonlyObject<T>;
type DeepReadonlyObject<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export type Id = string;
/** ^[a-z][a-z0-9-]{0,31}$, unique within a settlement. */
export type LayerId = string;

export const SCHEMA_VERSION = 1;
export const FORMAT = "burgwright.settlement";

export interface Terrain {
  cellM: number;
  origin: Vec;
  cols: number;
  rows: number;
  /** Row-major, metres, quantized to 0.1. */
  heights: number[];
}

export interface Layer {
  id: LayerId;
  kind: string;
  strategy: { id: string; version: number };
  params: Json;
  seed?: string;
  generation: number;
  era?: { from: number; to?: number };
  culture?: string;
  locked: boolean;
}

export interface EntityBase {
  id: Id;
  layer: LayerId;
  origin: "generated" | "edit";
  name?: string;
  protected?: true;
  demolishedBy?: LayerId;
  tags?: Record<string, string>;
}

export type WaterType = "sea" | "river" | "lake" | "canal" | "basin" | "pond";
export interface WaterBody extends EntityBase {
  type: WaterType;
  area: Polygon[];
  centreline?: Polyline;
  widthM?: number;
}
export interface District extends EntityBase {
  area: Polygon;
  use: string;
  wealth?: number;
}
/** `landing`: the bank end of a ford or ferry. */
export type StreetNodeType = "junction" | "end" | "gate" | "bridgeHead" | "landing" | "frameEdge";
export interface StreetNode extends EntityBase {
  at: Vec;
  type?: StreetNodeType;
}
/** `quay`: a waterside street along a bank; lots may front it; it never carries a crossing. */
export type StreetClass = "path" | "lane" | "street" | "avenue" | "boulevard" | "highway" | "quay";

export type CrossingType = "bridge" | "ford" | "ferry";
/**
 * How an edge crosses a water body (§8.4, amendment 1 C7). A ford crosses only a river and needs
 * widthM ≥ 2; a ferry (its path is the route) and a bridge may cross any water type. An edge without a
 * crossing never enters water. Rail edges accept only "bridge" in v1.
 */
export interface Crossing {
  type: CrossingType;
  over: Id;
}
export interface StreetEdge extends EntityBase {
  from: Id;
  to: Id;
  class: StreetClass;
  path: Polyline;
  widthM: number;
  crossing?: Crossing;
}
export interface Block extends EntityBase {
  area: Polygon;
  district?: Id;
}
export interface Lot extends EntityBase {
  area: Polygon;
  block: Id;
  frontage: Id;
  use: string;
  buildings: "derived" | "stored";
  density: number;
  storeys?: number;
}
export interface Building extends EntityBase {
  lot: Id;
  footprint: Polygon;
  storeys?: number;
  use?: string;
}
export interface Landmark extends EntityBase {
  type: string;
  at: Vec;
  footprint?: Polygon;
  lot: Id | null;
}
export type WallType = "palisade" | "wall" | "bastioned";
export interface Wall extends EntityBase {
  path: Polyline;
  closed: boolean;
  type: WallType;
}
export interface Gate extends EntityBase {
  wall: Id;
  at: Vec;
  street?: Id;
}
export type RailNodeType = "end" | "junction" | "buffer" | "frameEdge";
export interface RailNode extends EntityBase {
  at: Vec;
  type: RailNodeType;
}
export type RailClass = "main" | "branch" | "siding" | "yard" | "tram";
export interface RailEdge extends EntityBase {
  from: Id;
  to: Id;
  class: RailClass;
  path: Polyline;
  crossing?: Crossing;
}
export type StationType = "halt" | "through" | "terminus" | "goods";
export interface Station extends EntityBase {
  type: StationType;
  at: Vec;
  footprint?: Polygon;
  railNodes: Id[];
}

export interface Locator {
  kind: EntityKind;
  layer: LayerId;
  at: Vec;
  name?: string;
  class?: string;
}

export interface EditRecord {
  seq: number;
  op: string;
  opVersion: number;
  params: Json;
  /** Highest layer among targets and created entities. */
  layer: LayerId;
  targets: { param: string; id: Id; locator: Locator }[];
  created: Id[];
}

export interface Settlement {
  format: "burgwright.settlement";
  schemaVersion: 1;
  name: string;
  seed: string;
  preset: string;
  frame: Rect;
  culture?: string;
  meta: {
    core: string;
    source?: { kind: "cityParams-v1"; fragment: string };
  };
  revision: number;
  layers: Layer[];
  terrain: Terrain | null;
  water: Record<Id, WaterBody>;
  districts: Record<Id, District>;
  streetNodes: Record<Id, StreetNode>;
  streetEdges: Record<Id, StreetEdge>;
  blocks: Record<Id, Block>;
  lots: Record<Id, Lot>;
  buildings: Record<Id, Building>;
  landmarks: Record<Id, Landmark>;
  walls: Record<Id, Wall>;
  gates: Record<Id, Gate>;
  railNodes: Record<Id, RailNode>;
  railEdges: Record<Id, RailEdge>;
  stations: Record<Id, Station>;
  edits: EditRecord[];
  nextEditSeq: number;
}

export type EntityKind =
  | "water" | "districts" | "streetNodes" | "streetEdges" | "blocks" | "lots"
  | "buildings" | "landmarks" | "walls" | "gates" | "railNodes" | "railEdges" | "stations";

export interface EntityKindMap {
  water: WaterBody;
  districts: District;
  streetNodes: StreetNode;
  streetEdges: StreetEdge;
  blocks: Block;
  lots: Lot;
  buildings: Building;
  landmarks: Landmark;
  walls: Wall;
  gates: Gate;
  railNodes: RailNode;
  railEdges: RailEdge;
  stations: Station;
}
export type EntityOf<K extends EntityKind> = EntityKindMap[K];
export type AnyEntity = EntityKindMap[EntityKind];

/** Entity kinds in schema order (§8.2). */
export const ENTITY_KINDS: readonly EntityKind[] = [
  "water", "districts", "streetNodes", "streetEdges", "blocks", "lots",
  "buildings", "landmarks", "walls", "gates", "railNodes", "railEdges", "stations",
];

/** Id prefixes (§8.3). */
export const ID_PREFIX: Readonly<Record<EntityKind, string>> = {
  water: "wa", districts: "d", streetNodes: "sn", streetEdges: "se", blocks: "b", lots: "l",
  buildings: "h", landmarks: "m", walls: "wl", gates: "g", railNodes: "rn", railEdges: "re", stations: "st",
};

export type ReadonlyModel = DeepReadonly<Settlement>;

/** A structural problem in an untrusted model. `path` is a JSON pointer. */
export interface Issue {
  code: string;
  path: string;
  message: string;
}
