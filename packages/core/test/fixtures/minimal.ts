// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// A hand-built valid settlement with one entity of every kind, for model and invariant tests.
import type { Settlement } from "@burgwright/core";

export function minimalModel(): Settlement {
  return {
    format: "burgwright.settlement",
    schemaVersion: 1,
    name: "Fixture",
    seed: "fixture",
    preset: "fixture",
    frame: { minX: -200, minY: -200, maxX: 200, maxY: 200 },
    meta: { core: "0.1.0" },
    revision: 0,
    layers: [
      { id: "base", kind: "base", strategy: { id: "base.empty", version: 1 }, params: {}, generation: 0, locked: false },
      { id: "town", kind: "village", strategy: { id: "test.hamlet", version: 1 }, params: { lots: 4 }, generation: 2, locked: false, era: { from: 1200, to: 1400 }, culture: "generic" },
    ],
    terrain: { cellM: 100, origin: [-200, -200], cols: 2, rows: 2, heights: [1.5, 2, 0, -0.5] },
    water: {
      "base.0.wa1": {
        id: "base.0.wa1", layer: "base", origin: "generated", type: "river",
        area: [{ outer: [[150, -200], [170, -200], [170, 200], [150, 200]] }],
        centreline: [[160, -200], [160, 200]], widthM: 20, name: "Brook",
      },
    },
    districts: {
      "town.2.d1": { id: "town.2.d1", layer: "town", origin: "generated", area: { outer: [[-100, -100], [100, -100], [100, 100], [-100, 100]] }, use: "core", wealth: 0.5 },
    },
    streetNodes: {
      "town.2.sn1": { id: "town.2.sn1", layer: "town", origin: "generated", at: [-100, 0], type: "end" },
      "town.2.sn2": { id: "town.2.sn2", layer: "town", origin: "generated", at: [100, 0], type: "end" },
    },
    streetEdges: {
      "town.2.se1": {
        id: "town.2.se1", layer: "town", origin: "generated", from: "town.2.sn1", to: "town.2.sn2",
        class: "street", path: [[-100, 0], [100, 0]], widthM: 6, name: "High Street",
      },
    },
    blocks: {
      "town.2.b1": { id: "town.2.b1", layer: "town", origin: "generated", area: { outer: [[-50, 3], [50, 3], [50, 40], [-50, 40]] }, district: "town.2.d1" },
    },
    lots: {
      "town.2.l1": {
        id: "town.2.l1", layer: "town", origin: "generated", area: { outer: [[-50, 3], [-30, 3], [-30, 30], [-50, 30]] },
        block: "town.2.b1", frontage: "town.2.se1", use: "residential", buildings: "derived", density: 0.6, storeys: 2,
      },
      "town.2.l2": {
        id: "town.2.l2", layer: "town", origin: "generated", area: { outer: [[-30, 3], [-10, 3], [-10, 30], [-30, 30]] },
        block: "town.2.b1", frontage: "town.2.se1", use: "religious", buildings: "stored", density: 0.4,
      },
    },
    buildings: {
      "e1.h1": { id: "e1.h1", layer: "town", origin: "edit", lot: "town.2.l2", footprint: { outer: [[-28, 5], [-12, 5], [-12, 15], [-28, 15]] }, storeys: 1, use: "religious" },
    },
    landmarks: {
      "town.2.m1": { id: "town.2.m1", layer: "town", origin: "generated", type: "chapel", at: [-20, 10], lot: "town.2.l2", protected: true, name: "St Anne", tags: { dedication: "Anne" } },
    },
    walls: {
      "town.2.wl1": { id: "town.2.wl1", layer: "town", origin: "generated", path: [[-60, 50], [60, 50]], closed: false, type: "palisade" },
    },
    gates: {
      "town.2.g1": { id: "town.2.g1", layer: "town", origin: "generated", wall: "town.2.wl1", at: [0, 50] },
    },
    railNodes: {
      "town.2.rn1": { id: "town.2.rn1", layer: "town", origin: "generated", at: [-200, -150], type: "frameEdge" },
      "town.2.rn2": { id: "town.2.rn2", layer: "town", origin: "generated", at: [0, -150], type: "buffer" },
    },
    railEdges: {
      "town.2.re1": { id: "town.2.re1", layer: "town", origin: "generated", from: "town.2.rn1", to: "town.2.rn2", class: "branch", path: [[-200, -150], [0, -150]] },
    },
    stations: {
      "town.2.st1": { id: "town.2.st1", layer: "town", origin: "generated", type: "terminus", at: [0, -140], railNodes: ["town.2.rn2"] },
    },
    edits: [
      {
        seq: 1, op: "landmark.rename", opVersion: 1, params: { id: "town.2.m1", name: "St Anne" }, layer: "town",
        targets: [{ param: "id", id: "town.2.m1", locator: { kind: "landmarks", layer: "town", at: [-20, 10], name: "St Mary" } }],
        created: [],
      },
    ],
    nextEditSeq: 2,
  };
}
