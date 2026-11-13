// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Synthetic 20 km capital for the §13 performance targets: a street grid of 174 × 174 nodes
// (≈ 60k edges), 7 lots per block (≈ 210k lots) and 1 000 landmarks, built by a grid strategy that
// is registered only in tests (never a preset of the library).
import { createRegistries, generate } from "@burgwright/core";
import type { Landmark, LayerStrategy, Lot, Registries, Settlement, StreetEdge, StreetNode, Block } from "@burgwright/core";
import { registerBuiltins } from "../../src/builtin.ts";
import { addPreset, addStrategy } from "../../src/registry.ts";

export const SCALE = { nodesPerSide: 174, frameHalf: 10_000, landmarks: 1_000 } as const;

const q = (x: number): number => {
  const r = Math.round(x * 10) / 10;
  return r === 0 ? 0 : r;
};

export const scaleGrid: LayerStrategy = {
  id: "test.scaleGrid",
  version: 1,
  kind: "test",
  params: {},
  generate(ctx) {
    const n = SCALE.nodesPerSide;
    const f = ctx.frame;
    const span = f.maxX - f.minX - 20;
    const step = span / (n - 1);
    const x0 = f.minX + 10;
    const y0 = f.minY + 10;
    const L = ctx.layer.id;
    const nodes: StreetNode[] = [];
    const at = (i: number, j: number): [number, number] => [q(x0 + i * step), q(y0 + j * step)];
    const nodeId: string[][] = [];
    for (let i = 0; i < n; i++) {
      nodeId.push([]);
      for (let j = 0; j < n; j++) {
        const id = ctx.ids.next("streetNodes");
        nodeId[i]!.push(id);
        nodes.push({ id, layer: L, origin: "generated", at: at(i, j), type: "junction" });
      }
    }
    const edges: StreetEdge[] = [];
    const hEdge: string[][] = []; // hEdge[i][j]: (i,j)→(i+1,j)
    for (let i = 0; i < n - 1; i++) {
      hEdge.push([]);
      for (let j = 0; j < n; j++) {
        const id = ctx.ids.next("streetEdges");
        hEdge[i]!.push(id);
        edges.push({ id, layer: L, origin: "generated", from: nodeId[i]![j]!, to: nodeId[i + 1]![j]!, class: "street", path: [at(i, j), at(i + 1, j)], widthM: 6 });
      }
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - 1; j++) {
        edges.push({ id: ctx.ids.next("streetEdges"), layer: L, origin: "generated", from: nodeId[i]![j]!, to: nodeId[i]![j + 1]!, class: "lane", path: [at(i, j), at(i, j + 1)], widthM: 4 });
      }
    }
    const blocks: Block[] = [];
    const lots: Lot[] = [];
    const landmarks: Landmark[] = [];
    const rng = ctx.rng("lots");
    const rect = (ax: number, ay: number, bx: number, by: number): { outer: [number, number][] } => ({
      outer: [[q(ax), q(ay)], [q(bx), q(ay)], [q(bx), q(by)], [q(ax), q(by)]],
    });
    let lotCount = 0;
    const every = Math.floor(((n - 1) * (n - 1) * 7) / SCALE.landmarks);
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - 1; j++) {
        const [bx, by] = at(i, j);
        const [tx, ty] = at(i + 1, j + 1);
        const block: Block = { id: ctx.ids.next("blocks"), layer: L, origin: "generated", area: rect(bx + 3.5, by + 3.5, tx - 3.5, ty - 3.5) };
        blocks.push(block);
        const rows: [number, number, number, string][] = [
          [4, by + 3.5, by + 43.5, hEdge[i]![j]!], // bottom row fronts the lower street
          [3, ty - 43.5, ty - 3.5, hEdge[i]![j + 1]!], // top row fronts the upper street
        ];
        for (const [count, ya, yb, frontage] of rows) {
          const w = (tx - bx - 7) / count;
          for (let k = 0; k < count; k++) {
            const lot: Lot = {
              id: ctx.ids.next("lots"), layer: L, origin: "generated",
              area: rect(bx + 3.5 + k * w, ya, bx + 3.5 + (k + 1) * w, yb),
              block: block.id, frontage, use: "residential", buildings: "derived", density: q(rng.float(0.3, 0.9)),
            };
            lots.push(lot);
            if (lotCount++ % every === 0 && landmarks.length < SCALE.landmarks) {
              landmarks.push({
                id: ctx.ids.next("landmarks"), layer: L, origin: "generated", type: "monument",
                at: [q(bx + 3.5 + (k + 0.5) * w), q((ya + yb) / 2)], lot: lot.id, name: `Monument ${landmarks.length}`,
              });
            }
          }
        }
      }
    }
    return { entities: { streetNodes: nodes, streetEdges: edges, blocks, lots, landmarks }, demolish: [] };
  },
};

export function scaleRegistries(): Registries {
  const reg = registerBuiltins(createRegistries());
  addStrategy(reg, scaleGrid);
  addPreset(reg, {
    id: "scale-grid",
    summary: "20 km synthetic capital (tests only)",
    frame: { minX: -SCALE.frameHalf, minY: -SCALE.frameHalf, maxX: SCALE.frameHalf, maxY: SCALE.frameHalf },
    layers: [
      { id: "base", kind: "base", strategy: "base.empty", params: {} },
      { id: "grid", kind: "test", strategy: "test.scaleGrid", params: {} },
    ],
  });
  return reg;
}

export function buildScaleModel(): { model: Settlement; violations: number; reg: Registries } {
  const reg = scaleRegistries();
  const r = generate({ preset: "scale-grid", seed: "capital" }, { registries: reg });
  if (!r.ok) throw new Error(JSON.stringify(r.refusals));
  return { model: r.model, violations: r.violations.length, reg };
}
