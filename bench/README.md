# bench — generation benchmark (M3a Perf track, Step P1)

`bench/bench.ts` runs one `generate` and prints where the time goes, per layer and per phase,
with counters of inner work, peak memory, GC time and the canonical output hash.

```
node bench/bench.ts --preset town --seed s0 [--json out.json]     # or: npm run bench -- --preset …
bun  bench/bench.ts --preset town --seed s0 [--json out.json]
node --cpu-prof --cpu-prof-dir=DIR bench/bench.ts --preset city --seed s0
```

Seeds are strings (`s0`, not `0`). The hash is `sha256(serialize(model))`, first 16 hex digits,
the same as `packages/layers/scripts/hash.ts`; a speed-up must leave it unchanged.

## Benchmark set

| size   | preset / seeds                    | runs here (P1)              |
|--------|-----------------------------------|-----------------------------|
| small  | hamlet s0                         | Node, Bun                   |
| medium | town s0 s1                        | Node, Bun                   |
| medium | city s0 s1                        | Node, Bun; `--cpu-prof` s0  |
| large  | baroque-residenz s0               | Node, Bun                   |
| large  | ring-city s0 s1                   | `run-slow.sh`               |
| large  | grid-port s0                      | `run-slow.sh`               |
| large  | planned-city s0                   | `run-slow.sh`               |
| large  | haussmann-city s0 s1 (slowest)    | `run-slow.sh`; `--cpu-prof` s0 |

Results go to `~/.cache/burgwright-runs/bench-<HEAD>/<preset>-<seed>-<node|bun>.json` (and
`.txt` for the printed table). `bench/run-slow.sh [DIR]` runs the slow entries into the same
directory; run it on a quiet machine, one process at a time.

## How the spans are cut

- **Layers.** The harness wraps every registered strategy's `generate`: `layer:<id> (total)` is
  the strategy's wall time.
- **Phases inside a layer.** The layers package reports phase *boundaries* to an installed probe
  (`setLayersProbe`, `packages/layers/src/probe.ts`): every `phase()` DEBUG call of the M2
  strategies (water: lakes/rivers/terrain; town: main streets, growth, bridges+quays, spines,
  blocks, lots, served, markets, civic, assembled, districts; wards; village), and in the planned
  strategy one `probeMark` per section of `attempt()` (setup/old area, lower facts, baroque sites,
  ring, planned area, gates, approaches, ring edges, percees, baroque fan, network/streamlines, lot
  demolition, unserving edges, planarize, crossings, final connectivity, blocks/lots, townscape,
  served streets, emit). A phase's time is the interval since the previous boundary, so work in a
  conditional phase that did not run is billed to the next phase. `(rest of layer)` is the time
  after the last boundary. A phase that runs more than once (planned attempts, M2 retries) is
  summed and shown as `×n`.
- **Core.** `commit <layer>` is the core's validation/quantize/commit after a strategy (strategy
  end → the core's `layer generated` DEBUG line). `invariants <id>` wraps each registered
  invariant's `check`. `generate rest` is what remains of `generate` (preset expansion, planner,
  views). `serialise` is `serialize` plus sha256.
- **Counters** (per phase, and totals in the JSON): `segIntersect` (segment-intersection tests),
  `segIndex.queries` / `segIndex.candidates` (bucket-grid queries and segments returned),
  `bool.calls` / `bool.vertices` (polygon-clipping operations and their input vertex count, before
  snap retries), `bool.convex` / `bool.convexVertices` (own convex clipper), `astar.pops`,
  `dijkstra.pops`, `clone.plain` (JSON deep copies of read-only views), `planned.attempts`. The
  `[…]` numbers next to a phase are the entity counts of its own DEBUG line (edges, blocks, lots).
  Core-side structured clones are not counted (core is outside the hooks).
- **Memory.** Peak `heapUsed` and `rss` sampled at every phase boundary (a lower bound of the true
  peak). **GC**: `PerformanceObserver` on `gc` entries (count, ms, by kind); Bun reports what it
  supports, else `n/a`.

The hooks never reach the model: with no probe installed every hook is one null test, and the
library still never reads the clock (the harness times the intervals).
