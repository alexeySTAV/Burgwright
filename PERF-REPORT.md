# PERF-REPORT — M3a Perf track, generation time (before half)

Step P2 (M3a §10 Perf track). Where generation time goes and which hypotheses of the planning brief
hold, with evidence. No generation code was changed. Every number below comes from the bench JSON
files or the two `.cpuprofile` files listed here, summarised by `bench/analyze.ts` (commands in
§8). The "after" half of this report is written by the fix cards (§7).

## 1. Machine, runtimes, inputs

- Machine: Intel Core i3-4370 @ 3.80 GHz, 2 cores / 4 threads, Linux 7.3 (Arch). One bench process at
  a time; the slow set ran on a quiet machine (an idle browser at about 10 % CPU).
- Runtimes: Node v22.23.5, Bun 1.4.4 (from the JSON `runtime` field). §13's performance target is
  stated for Node 26; these runs are Node 22, the sandbox runtime.
- Inputs (generation code is identical in both; only bench hooks and labels differ):
  - fast set, `~/.cache/burgwright-runs/bench-e7f68aa/`: hamlet s0, town s0 s1, city s0 s1,
    baroque-residenz s0 (Node + Bun), ring-city s0 (Bun), city s0 `--cpu-prof`
    (`cpuprof-city-s0/CPU.20261204.025721.366814.0.001.cpuprofile`, 24.0 s sampled);
  - slow set, `~/.cache/burgwright-runs/bench-3f2a18d/`: ring-city s0 s1, grid-port s0,
    planned-city s0, haussmann-city s0 s1 (Node + Bun), haussmann-city s0 `--cpu-prof`
    (`cpuprof-haussmann-city-s0/CPU.20261204.031444.379089.0.001.cpuprofile`, 162.2 s sampled).
  - The `*-node-cpuprof.json` runs (profiler on) are excluded from the tables; their hashes equal the
    plain runs (haussmann s0 167a663bffc3e998 in 161.4 s, city s0 ab5099abd5194aca in 23.5 s).
- Times are one run each (not a median of 3). "gen" is `ms.generate`, the whole `generate()` call.

## 2. Before table: generate time, memory, GC, hash equality

Every preset/seed gives the **same canonical hash under Node and Bun** (12 of 12 pairs; ring-city s0
compares the slow-set Node run with the fast-set Bun run). Bun is 1.16–1.52× faster than Node on
the same work. No run is under the brief's 10 s for a city-sized preset; §13's "ring-city ≤ 60 s"
fails for s0 under Node 22 (70.5 s) and passes for s1 (57.6 s) and for both under Bun.

Runtimes found: bun 1.4.4, node v22.23.5

| preset seed | Node gen s | Bun gen s | Node/Bun | Node cpu s | heap/RSS MB (Node) | GC Node (n, s, % gen) | hash Node | hash Bun | equal | viol | lots alive | edges alive | files |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| hamlet s0 | 0.31 | 0.24 | 1.31 | 0.76 | 36/152 | 19, 0.0, 5.2% | b970042837204fef | b970042837204fef | yes | 0 | 7 | 4 | bench-e7f68aa/hamlet-s0-node.json, bench-e7f68aa/hamlet-s0-bun.json |
| town s0 | 2.77 | 2.19 | 1.27 | 5.98 | 53/232 | 135, 0.3, 12.0% | 644db18f592ac6f5 | 644db18f592ac6f5 | yes | 0 | 683 | 324 | bench-e7f68aa/town-s0-node.json, bench-e7f68aa/town-s0-bun.json |
| town s1 | 2.62 | 2.13 | 1.23 | 5.68 | 100/231 | 126, 0.3, 12.8% | c45db1132b826de3 | c45db1132b826de3 | yes | 0 | 675 | 326 | bench-e7f68aa/town-s1-node.json, bench-e7f68aa/town-s1-bun.json |
| city s0 | 23.2 | 15.7 | 1.48 | 32.5 | 249/746 | 921, 1.8, 7.7% | ab5099abd5194aca | ab5099abd5194aca | yes | 0 | 7137 | 2341 | bench-e7f68aa/city-s0-node.json, bench-e7f68aa/city-s0-bun.json |
| city s1 | 23.9 | 16.8 | 1.42 | 33.7 | 297/844 | 983, 1.9, 7.9% | c2f760358804cb28 | c2f760358804cb28 | yes | 0 | 7118 | 2915 | bench-e7f68aa/city-s1-node.json, bench-e7f68aa/city-s1-bun.json |
| baroque-residenz s0 | 26.8 | 21.6 | 1.24 | 36.7 | 532/681 | 1266, 2.2, 8.1% | 7600d1e68cd8dff7 | 7600d1e68cd8dff7 | yes | 0 | 4043 | 1837 | bench-e7f68aa/baroque-residenz-s0-node.json, bench-e7f68aa/baroque-residenz-s0-bun.json |
| ring-city s0 | 70.5 | 46.3 | 1.52 | 104.9 | 239/452 | 3093, 10.2, 14.5% | e74547d90485857b | e74547d90485857b | yes | 0 | 6806 | 2260 | bench-3f2a18d/ring-city-s0-node.json, bench-e7f68aa/ring-city-s0-bun.json |
| ring-city s1 | 57.6 | 45.5 | 1.27 | 74.0 | 353/676 | 2845, 4.2, 7.4% | 41c2c5b58647050f | 41c2c5b58647050f | yes | 0 | 6663 | 2366 | bench-3f2a18d/ring-city-s1-node.json, bench-3f2a18d/ring-city-s1-bun.json |
| grid-port s0 | 53.8 | 40.9 | 1.32 | 67.7 | 424/599 | 2707, 3.3, 6.2% | b3ee5ee23b8ed531 | b3ee5ee23b8ed531 | yes | 0 | 4053 | 1937 | bench-3f2a18d/grid-port-s0-node.json, bench-3f2a18d/grid-port-s0-bun.json |
| planned-city s0 | 60.4 | 52.0 | 1.16 | 76.9 | 584/879 | 3373, 4.9, 8.1% | e8f35e4ab2fb77e5 | e8f35e4ab2fb77e5 | yes | 0 | 7360 | 2977 | bench-3f2a18d/planned-city-s0-node.json, bench-3f2a18d/planned-city-s0-bun.json |
| haussmann-city s0 | 157.0 | 108.6 | 1.45 | 181.5 | 546/763 | 7711, 9.0, 5.8% | 167a663bffc3e998 | 167a663bffc3e998 | yes | 0 | 9735 | 3508 | bench-3f2a18d/haussmann-city-s0-node.json, bench-3f2a18d/haussmann-city-s0-bun.json |
| haussmann-city s1 | 129.0 | 95.6 | 1.35 | 153.1 | 411/663 | 6229, 8.6, 6.7% | e21a779958ad302d | e21a779958ad302d | yes | 0 | 10383 | 3321 | bench-3f2a18d/haussmann-city-s1-node.json, bench-3f2a18d/haussmann-city-s1-bun.json |


Layer split (seconds, Node; Bun where a preset has no Node run):

| preset seed | base | town | planned | commit | invariants | serialise |
|---|---|---|---|---|---|---|
| hamlet s0 | 0.02 | 0.27 | – | 0.01 | 0.01 | 0.01 |
| town s0 | 0.02 | 2.61 | – | 0.05 | 0.09 | 0.02 |
| town s1 | 0.02 | 2.45 | – | 0.04 | 0.10 | 0.02 |
| city s0 | 0.22 | 20.8 | – | 0.27 | 1.90 | 0.11 |
| city s1 | 0.22 | 21.9 | – | 0.29 | 1.44 | 0.14 |
| baroque-residenz s0 | 0.02 | 11.7 | 12.7 | 0.17 | 2.13 | 0.07 |
| ring-city s0 | 0.18 | 18.3 | 44.9 | 0.28 | 6.88 | 0.13 |
| ring-city s1 | 0.17 | 17.6 | 34.7 | 0.27 | 4.84 | 0.10 |
| grid-port s0 | 0.08 | 18.5 | 32.5 | 0.28 | 2.41 | 0.12 |
| planned-city s0 | 0.02 | 19.5 | 36.6 | 0.27 | 4.00 | 0.13 |
| haussmann-city s0 | 0.21 | 44.8 | 100.1 | 0.43 | 11.5 | 0.17 |
| haussmann-city s1 | 0.21 | 22.2 | 97.3 | 0.47 | 8.75 | 0.18 |

## 3. Before table: per preset × phase (seconds, Node/Bun)

Phases with at least 2 % of a run's total in any run (`analyze.ts phases --min 2`). A phase that
ran more than once (planned re-attempts, M2 retries) is summed. Two retries matter (§5, E2):
every planned preset except baroque-residenz runs the planned `attempt()` **twice**
(`planned.attempts = 2`, `emit ×2`), and haussmann-city s0 builds the **town twice** (`main
streets ×2`; town layer 44.8 s against 22.2 s on s1).

Summed over the 12 Node runs (607.9 s generate), the biggest phases are: planned setup/old area
96.5 s, town lots 79.2 s, planned blocks/lots 76.8 s, planned percées 47.2 s (haussmann only),
town assembled 45.5 s, planned area 43.6 s, lot demolition 36.1 s, INV-03 11.9 s, INV-05 8.2 s.

| phase (s, Node/Bun) | hamlet s0 | town s0 | town s1 | city s0 | city s1 | baroque-residenz s0 | ring-city s0 | ring-city s1 | grid-port s0 | planned-city s0 | haussmann-city s0 | haussmann-city s1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| core commit base | 0.01/0.00 | 0.01/0.00 | 0.01/0.00 | 0.01/0.01 | 0.01/0.00 | 0.01/0.00 | 0.01/0.01 | 0.01/0.01 | 0.01/0.00 | 0.01/0.00 | 0.01/0.01 | 0.02/0.01 |
| invariants INV-03 | 0.00/0.00 | 0.02/0.01 | 0.02/0.01 | 0.25/0.15 | 0.32/0.20 | 1.09/0.42 | 1.52/0.63 | 1.38/0.59 | 0.09/0.08 | 1.56/0.87 | 2.86/1.14 | 2.79/1.06 |
| invariants INV-05 | 0.00/0.00 | 0.01/0.01 | 0.01/0.01 | 0.51/0.27 | 0.23/0.14 | 0.04/0.03 | 1.81/0.48 | 0.20/0.09 | 0.56/0.19 | 0.07/0.07 | 4.42/1.22 | 0.32/0.15 |
| invariants INV-L1 | 0.00/0.00 | 0.03/0.03 | 0.03/0.03 | 0.64/0.35 | 0.45/0.33 | 0.36/0.22 | 1.49/0.57 | 1.38/0.58 | 0.45/0.20 | 0.92/0.47 | 1.25/0.61 | 2.18/0.94 |
| layer:base terrain | 0.02/0.01 | 0.02/0.01 | 0.02/0.01 | 0.10/0.07 | 0.08/0.08 | 0.02/0.01 | 0.05/0.03 | 0.06/0.03 | 0.07/0.05 | 0.02/0.02 | 0.06/0.05 | 0.06/0.04 |
| layer:planned setup/old area | –/– | –/– | –/– | –/– | –/– | 7.94/6.77 | 17.2/11.3 | 13.6/11.2 | 0.71/0.57 | 15.1/12.4 | 17.0/13.6 | 25.1/20.0 |
| layer:planned ring | –/– | –/– | –/– | –/– | –/– | 2.43/1.62 | 3.50/2.41 | 2.20/1.92 | 1.03/0.69 | 2.15/1.93 | 3.85/3.18 | 3.32/2.80 |
| layer:planned planned area | –/– | –/– | –/– | –/– | –/– | 1.09/0.87 | 7.16/6.98 | 5.10/5.39 | 4.39/4.91 | 6.32/7.81 | 9.10/12.2 | 10.5/14.1 |
| layer:planned percees | –/– | –/– | –/– | –/– | –/– | 0.00/0.00 | 0.00/0.00 | 0.00/0.00 | 0.00/0.00 | 0.00/0.00 | 26.9/9.14 | 20.3/8.44 |
| layer:planned network/streamlines | –/– | –/– | –/– | –/– | –/– | 0.41/0.15 | 1.45/0.70 | 1.17/0.72 | 6.28/1.95 | 0.93/0.59 | 5.36/1.99 | 2.98/1.40 |
| layer:planned lot demolition | –/– | –/– | –/– | –/– | –/– | 0.04/0.03 | 4.24/2.90 | 2.39/2.22 | 6.02/5.67 | 2.59/2.36 | 11.1/9.79 | 9.69/9.37 |
| layer:planned blocks/lots | –/– | –/– | –/– | –/– | –/– | 0.52/0.43 | 8.46/5.47 | 7.81/6.55 | 11.9/9.57 | 8.30/6.58 | 20.4/16.1 | 19.4/14.5 |
| layer:town main streets | –/– | 0.20/0.18 | 0.21/0.17 | 0.27/0.27 | 0.33/0.30 | 0.21/0.18 | 0.45/0.39 | 0.42/0.42 | 0.19/0.18 | 0.20/0.19 | 1.12/0.96 | 0.39/0.38 |
| layer:town blocks | –/– | 0.29/0.25 | 0.34/0.28 | 1.56/1.01 | 1.63/1.09 | 1.17/0.79 | 1.24/0.95 | 1.28/0.84 | 1.51/1.10 | 2.45/1.55 | 3.59/2.32 | 1.63/1.05 |
| layer:town lots | –/– | 1.36/1.07 | 1.18/1.01 | 7.71/5.36 | 8.41/5.89 | 4.78/4.80 | 7.61/4.80 | 6.60/5.08 | 8.10/6.53 | 7.62/6.85 | 17.6/13.6 | 8.23/6.43 |
| layer:town walls | –/– | –/– | –/– | 1.06/0.74 | 1.06/0.76 | 0.49/0.44 | 0.90/0.61 | 0.95/0.69 | 0.88/0.65 | 0.92/0.79 | 1.31/0.99 | 1.12/0.83 |
| layer:town shanty | –/– | –/– | –/– | 0.96/0.62 | 0.84/0.58 | –/– | –/– | –/– | –/– | –/– | –/– | –/– |
| layer:town served | –/– | 0.21/0.18 | 0.21/0.18 | 2.12/1.45 | 2.10/1.54 | 1.05/0.90 | 1.92/1.20 | 1.91/1.42 | 2.07/1.54 | 1.71/1.61 | 2.93/2.11 | 2.63/1.93 |
| layer:town markets | –/– | 0.01/0.01 | 0.01/0.01 | 0.50/0.34 | 1.66/1.21 | 1.35/1.22 | 0.25/0.15 | 0.96/0.73 | 0.74/0.56 | 1.98/1.77 | 3.80/2.85 | 0.85/0.70 |
| layer:town assembled | –/– | 0.42/0.29 | 0.39/0.27 | 5.24/3.56 | 4.36/3.08 | 1.80/1.53 | 4.77/2.92 | 4.25/3.05 | 4.03/3.04 | 3.42/2.90 | 11.1/8.56 | 5.77/3.97 |
| layer:town districts | –/– | 0.06/0.04 | 0.06/0.04 | 0.88/0.53 | 0.87/0.52 | 0.57/0.37 | 0.55/0.34 | 0.72/0.57 | 0.45/0.29 | 0.80/0.62 | 1.17/0.73 | 0.85/0.54 |
| layer:village lots | 0.25/0.19 | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– |
| layer:village assembled | 0.02/0.02 | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– | –/– |
| serialise serialize | 0.01/0.00 | 0.02/0.01 | 0.02/0.01 | 0.11/0.07 | 0.14/0.06 | 0.07/0.03 | 0.13/0.05 | 0.10/0.05 | 0.12/0.05 | 0.13/0.06 | 0.17/0.08 | 0.18/0.08 |

## 4. Scaling: phase time against its dominant entity count

Least-squares exponent k of `y ∝ x^k` over the Node runs (Bun where a preset has no Node run),
small (hamlet, town) to large (haussmann). x is the phase's own DEBUG count (growth edges, blocks,
lot candidates), the town layer's lots, the lots the planned layer added (`plannedLots` = final
alive − (town lots − demolished)), or all live lots. `analyze.ts fit`.

Reading: the town phases are **linear** (k 0.9–1.1, r² ≥ 0.9) except markets (k 2.0) — the town
layer is not quadratic in time, it is a large constant per lot. The counters of town lots grow
faster than time (segIntersect and convex-clip vertices k ≈ 1.5), but each test is cheap (H1).
The planned phases scale badly against town size: planned area k 2.7, lot demolition k 6.4 (r² 0.8;
the count is a poor proxy, the cost follows E's boundary length × lots on it), blocks/lots k 1.3.
Percées only run on haussmann-city (the other "runs" are 0.00 s), so its k is meaningless.
Invariants are linear in lots overall; INV-03 and INV-05 are not (see H4).

| y | x (entity count) | exponent k (y ∝ x^k) | r² | runs | x range | y range |
|---|---|---|---|---|---|---|
| town main streets ms | town growth edges | 0.30 | 0.20 | 11 | 376–3567 | 191–1117 |
| town growth ms | town growth edges | 1.09 | 0.90 | 11 | 376–3567 | 44–983 |
| town blocks ms | town blocks | 0.87 | 0.91 | 11 | 96–918 | 290–3587 |
| town lots ms | lot candidates | 0.94 | 0.94 | 11 | 1057–11k | 1181–18k |
| town lots segIntersect | lot candidates | 1.50 | 0.94 | 11 | 1057–11k | 211k–17.0M |
| town lots bool.convexVertices | lot candidates | 1.47 | 0.95 | 11 | 1057–11k | 220k–16.3M |
| town lots bool.calls | lot candidates | 1.06 | 0.97 | 11 | 1057–11k | 4697–85k |
| town served ms | town lots | 1.00 | 0.99 | 11 | 675–8589 | 209–2928 |
| town markets ms | town lots | 2.02 | 0.86 | 11 | 675–8589 | 8–3799 |
| town assembled ms | town lots | 1.10 | 0.94 | 11 | 675–8589 | 389–11k |
| town assembled bool.calls | town lots | 1.21 | 0.65 | 11 | 675–8589 | 962–217k |
| town assembled bool.vertices | town lots | 1.35 | 0.72 | 11 | 675–8589 | 36k–9.4M |
| town districts ms | town lots | 1.12 | 0.97 | 11 | 675–8589 | 55–1169 |
| planned setup/old area ms | town lots | 1.67 | 0.13 | 7 | 3877–8589 | 708–25k |
| planned setup/old area bool.vertices | town lots | 1.80 | 0.15 | 7 | 3877–8589 | 76k–3.2M |
| planned lot demolition ms | town lots | 6.38 | 0.80 | 7 | 3877–8589 | 45–11k |
| planned planned area ms | town lots | 2.70 | 0.90 | 7 | 3877–8589 | 1091–10k |
| planned blocks/lots ms | planned lots | 1.29 | 0.88 | 7 | 174–2583 | 521–20k |
| planned blocks/lots segIntersect | planned lots | 1.29 | 0.79 | 7 | 174–2583 | 49k–2.0M |
| planned percees ms | planned lots | 10.40 | 0.96 | 6 | 635–2583 | 0–27k |
| planned network/streamlines ms | planned lots | 0.87 | 0.64 | 7 | 174–2583 | 406–6284 |
| INV-03 ms | all lots | 1.14 | 0.84 | 12 | 7–10k | 1–2860 |
| INV-05 ms | all lots | 1.02 | 0.70 | 12 | 7–10k | 1–4418 |
| invariants total ms | all lots | 1.04 | 0.89 | 12 | 7–10k | 6–11k |
| generate ms | all lots | 0.83 | 0.86 | 12 | 7–10k | 310–157k |

## 5. Where the time goes: CPU profiles

`analyze.ts profile` sums sample time per function (`name file:line`). "Total" counts a function's
subtree once even under recursion. "Billed" moves library/native self time (polygon-clipping,
splaytree, GC is kept apart) to the nearest frame in `packages/*/src`, which shows which of our call
sites pays for the clipper. V8 inlines builtins (`Array.prototype.*`) into their caller, so they
appear as caller self time.

Summary, haussmann-city s0 (162.2 s sampled):
- **Polygon booleans: 44.6 %** of all time is billed to `geom2/boolean.ts` (72.3 s); 21.8 M input
  vertices over 416 629 clipper calls. The clipper's own frames (`compare` ×2, splaytree, `run`,
  `process`, `RingIn`, `round`, …) are 8 of the top 20 self-time functions.
- **Geometry predicates without an index: ~16 %**: `core/geom/predicates.ts` 21.6 s and
  `geom2/util.ts` 13.4 s billed, mostly `closestOnSegment` under percées' `distPolylineRing`
  (15.3 s) and `polygonsOverlap → ringsEnterInterior` (7.7 s).
- **GC 6.0 %** (9.7 s), **read-only view Proxy `get` 3.8 %** (6.2 s self, `core/generate/view.ts:15`).
- By caller: `cutPercees` 26.1 s, `fillBlocks` 16.8 s, `oldBuiltArea` 16.3 s (of which per-lot
  dilation `dilateEach` 10.5 s), town `subdivide` 17.8 s, `assemble` 10.7 s, `growExtension` 8.1 s,
  lot demolition `strategy.ts:720` 6.0 s.

Summary, city s0 (24.0 s sampled; M2 town only): booleans 42.8 % billed (`difference` from
`differenceEach` 2.8 s and `coverBlock` 4.5 s are the largest), predicates 18.9 %, GC 7.5 %;
`subdivide` 7.9 s (33 %), `assemble` 4.9 s (20 %).

### 5.1 haussmann-city s0
profile CPU.20261204.031444.379089.0.001.cpuprofile: 19864 nodes, 148351 samples, 162.15 s sampled; (program) 0.02 s, (garbage 9.68 s, (idle) 0.00 s

top 15 by self time
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `compare polygon-clipping.esm.js:483` | 12.92 | 8.0% |
| 2 | `compare polygon-clipping.esm.js:335` | 9.88 | 6.1% |
| 3 | `(garbage collector) (native):0` | 9.68 | 6.0% |
| 4 | `closestOnSegment layers/geom2/util.ts:39` | 7.61 | 4.7% |
| 5 | `get core/generate/view.ts:15` | 6.23 | 3.8% |
| 6 | `u splaytree/dist/splaytree.js:9` | 4.67 | 2.9% |
| 7 | `pointInRing core/geom/predicates.ts:52` | 4.39 | 2.7% |
| 8 | `segInterior core/geom/predicates.ts:214` | 3.86 | 2.4% |
| 9 | `dist core/geom/basic.ts:100` | 3.67 | 2.3% |
| 10 | `run polygon-clipping.esm.js:1556` | 3.57 | 2.2% |
| 11 | `process polygon-clipping.esm.js:1390` | 3.29 | 2.0% |
| 12 | `RingIn polygon-clipping.esm.js:1027` | 2.75 | 1.7% |
| 13 | `round polygon-clipping.esm.js:193` | 2.74 | 1.7% |
| 14 | `afterState polygon-clipping.esm.js:920` | 2.57 | 1.6% |
| 15 | `orient core/geom/predicates.ts:13` | 2.52 | 1.6% |

top 15 by total time (functions in packages/*/src only; generic frames like main/generate omitted below 95%)
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `generate core/generate/generate.ts:66` | 151.80 | 93.6% |
| 2 | `runLayer core/generate/run.ts:38` | 140.67 | 86.8% |
| 3 | `generateExtension layers/planned/strategy.ts:162` | 96.14 | 59.3% |
| 4 | `attempt layers/planned/strategy.ts:245` | 96.02 | 59.2% |
| 5 | `robust layers/geom2/boolean.ts:309` | 65.94 | 40.7% |
| 6 | `tryOp layers/geom2/boolean.ts:262` | 65.92 | 40.7% |
| 7 | `runStrategy layers/robust.ts:88` | 44.13 | 27.2% |
| 8 | `attempts layers/robust.ts:69` | 43.96 | 27.1% |
| 9 | `withAttempts layers/robust.ts:57` | 43.96 | 27.1% |
| 10 | `generate layers/strategies/organic-streets.ts:70` | 43.93 | 27.1% |
| 11 | `(anon) layers/strategies/organic-streets.ts:71` | 43.93 | 27.1% |
| 12 | `(anon) layers/strategies/organic-streets.ts:78` | 43.82 | 27.0% |
| 13 | `buildTown layers/strategies/organic-streets.ts:149` | 43.82 | 27.0% |
| 14 | `finishTown layers/shared/town.ts:83` | 42.18 | 26.0% |
| 15 | `union layers/geom2/boolean.ts:380` | 27.32 | 16.9% |

top 15 by self time with library/native time billed to the nearest packages/*/src frame
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `(anon) layers/geom2/boolean.ts:383` | 24.32 | 15.0% |
| 2 | `(anon) layers/geom2/boolean.ts:514` | 21.25 | 13.1% |
| 3 | `(anon) layers/geom2/boolean.ts:505` | 12.50 | 7.7% |
| 4 | `(garbage collector) (native):0` | 9.68 | 6.0% |
| 5 | `closestOnSegment layers/geom2/util.ts:39` | 7.61 | 4.7% |
| 6 | `get core/generate/view.ts:15` | 6.23 | 3.8% |
| 7 | `pointInRing core/geom/predicates.ts:52` | 4.39 | 2.7% |
| 8 | `segInterior core/geom/predicates.ts:214` | 3.86 | 2.4% |
| 9 | `dist core/geom/basic.ts:100` | 3.67 | 2.3% |
| 10 | `(anon) layers/geom2/boolean.ts:390` | 2.57 | 1.6% |
| 11 | `orient core/geom/predicates.ts:13` | 2.52 | 1.6% |
| 12 | `fillPolygons layers/planned/area.ts:246` | 2.44 | 1.5% |
| 13 | `sub layers/geom2/util.ts:11` | 2.29 | 1.4% |
| 14 | `(anon) layers/geom2/boolean.ts:205` | 2.15 | 1.3% |
| 15 | `samples layers/planned/percees.ts:105` | 2.10 | 1.3% |

top 15 source files (self + library time billed to the file's frames)
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `layers/geom2/boolean.ts` | 72.30 | 44.6% |
| 2 | `core/geom/predicates.ts` | 21.64 | 13.3% |
| 3 | `layers/geom2/util.ts` | 13.37 | 8.2% |
| 4 | `(native)` | 9.74 | 6.0% |
| 5 | `core/generate/view.ts` | 6.68 | 4.1% |
| 6 | `core/geom/basic.ts` | 5.29 | 3.3% |
| 7 | `layers/planned/percees.ts` | 5.18 | 3.2% |
| 8 | `layers/planned/area.ts` | 5.00 | 3.1% |
| 9 | `layers/shared/lots.ts` | 3.29 | 2.0% |
| 10 | `layers/water/terrain.ts` | 2.06 | 1.3% |
| 11 | `layers/geom2/polyindex.ts` | 2.02 | 1.2% |
| 12 | `layers/planned/strategy.ts` | 1.50 | 0.9% |
| 13 | `layers/geom2/segindex.ts` | 1.44 | 0.9% |
| 14 | `layers/shared/town.ts` | 1.29 | 0.8% |
| 15 | `layers/planned/lots.ts` | 1.27 | 0.8% |

### 5.2 city s0
profile CPU.20261204.025721.366814.0.001.cpuprofile: 8794 nodes, 22102 samples, 24.02 s sampled; (program) 0.02 s, (garbage 1.80 s, (idle) 0.02 s

top 15 by self time
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `(garbage collector) (native):0` | 1.80 | 7.5% |
| 2 | `compare polygon-clipping.esm.js:483` | 1.70 | 7.1% |
| 3 | `segInterior core/geom/predicates.ts:214` | 1.32 | 5.5% |
| 4 | `compare polygon-clipping.esm.js:335` | 1.25 | 5.2% |
| 5 | `u splaytree/dist/splaytree.js:9` | 0.57 | 2.4% |
| 6 | `distPointSegment core/geom/predicates.ts:298` | 0.48 | 2.0% |
| 7 | `run polygon-clipping.esm.js:1556` | 0.47 | 2.0% |
| 8 | `pointOnRingBoundary core/geom/predicates.ts:66` | 0.44 | 1.8% |
| 9 | `process polygon-clipping.esm.js:1390` | 0.42 | 1.7% |
| 10 | `pointStrictlyInPolygon core/geom/predicates.ts:80` | 0.40 | 1.7% |
| 11 | `comparePoint polygon-clipping.esm.js:670` | 0.40 | 1.7% |
| 12 | `afterState polygon-clipping.esm.js:920` | 0.38 | 1.6% |
| 13 | `round polygon-clipping.esm.js:214` | 0.37 | 1.5% |
| 14 | `getIntersection polygon-clipping.esm.js:711` | 0.37 | 1.5% |
| 15 | `intersectConvex layers/geom2/boolean.ts:530` | 0.36 | 1.5% |

top 15 by total time (functions in packages/*/src only; generic frames like main/generate omitted below 95%)
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `generate core/generate/generate.ts:66` | 21.70 | 90.3% |
| 2 | `runLayer core/generate/run.ts:38` | 19.92 | 82.9% |
| 3 | `runStrategy layers/robust.ts:88` | 19.67 | 81.9% |
| 4 | `attempts layers/robust.ts:69` | 19.48 | 81.1% |
| 5 | `withAttempts layers/robust.ts:57` | 19.48 | 81.1% |
| 6 | `generate layers/strategies/organic-streets.ts:70` | 19.46 | 81.0% |
| 7 | `(anon) layers/strategies/organic-streets.ts:71` | 19.46 | 81.0% |
| 8 | `(anon) layers/strategies/organic-streets.ts:78` | 19.38 | 80.7% |
| 9 | `buildTown layers/strategies/organic-streets.ts:149` | 19.38 | 80.7% |
| 10 | `finishTown layers/shared/town.ts:83` | 18.89 | 78.6% |
| 11 | `tryOp layers/geom2/boolean.ts:262` | 8.56 | 35.6% |
| 12 | `robust layers/geom2/boolean.ts:309` | 8.50 | 35.4% |
| 13 | `subdivide layers/shared/lots.ts:117` | 7.86 | 32.7% |
| 14 | `(anon) layers/shared/lots.ts:119` | 7.85 | 32.7% |
| 15 | `(anon) layers/shared/lots.ts:128` | 6.86 | 28.6% |

top 15 by self time with library/native time billed to the nearest packages/*/src frame
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `(anon) layers/geom2/boolean.ts:505` | 4.10 | 17.1% |
| 2 | `(anon) layers/geom2/boolean.ts:383` | 1.83 | 7.6% |
| 3 | `(garbage collector) (native):0` | 1.80 | 7.5% |
| 4 | `segInterior core/geom/predicates.ts:214` | 1.32 | 5.5% |
| 5 | `(anon) layers/geom2/boolean.ts:514` | 1.24 | 5.2% |
| 6 | `(anon) layers/geom2/boolean.ts:422` | 0.49 | 2.0% |
| 7 | `distPointSegment core/geom/predicates.ts:298` | 0.48 | 2.0% |
| 8 | `(anon) layers/geom2/boolean.ts:390` | 0.46 | 1.9% |
| 9 | `pointOnRingBoundary core/geom/predicates.ts:66` | 0.44 | 1.8% |
| 10 | `pointStrictlyInPolygon core/geom/predicates.ts:80` | 0.40 | 1.7% |
| 11 | `intersectConvex layers/geom2/boolean.ts:530` | 0.36 | 1.5% |
| 12 | `distSegmentSegment core/geom/predicates.ts:310` | 0.35 | 1.4% |
| 13 | `cleanRing layers/geom2/boolean.ts:57` | 0.31 | 1.3% |
| 14 | `containedIndexed layers/geom2/boolean.ts:626` | 0.28 | 1.2% |
| 15 | `pointInPolygon core/geom/predicates.ts:73` | 0.27 | 1.1% |

top 15 source files (self + library time billed to the file's frames)
| # | function (file:line) | s | % |
|---|---|---|---|
| 1 | `layers/geom2/boolean.ts` | 10.27 | 42.8% |
| 2 | `core/geom/predicates.ts` | 4.55 | 18.9% |
| 3 | `(native)` | 1.87 | 7.8% |
| 4 | `layers/shared/lots.ts` | 1.65 | 6.9% |
| 5 | `layers/shared/town.ts` | 0.91 | 3.8% |
| 6 | `core/geom/basic.ts` | 0.66 | 2.8% |
| 7 | `layers/geom2/polyindex.ts` | 0.59 | 2.4% |
| 8 | `layers/geom2/util.ts` | 0.58 | 2.4% |
| 9 | `layers/shared/replot.ts` | 0.34 | 1.4% |
| 10 | `core/geom/grid.ts` | 0.24 | 1.0% |
| 11 | `layers/shared/graph.ts` | 0.19 | 0.8% |
| 12 | `core/generate/run.ts` | 0.18 | 0.8% |
| 13 | `0098dfc6` | 0.17 | 0.7% |
| 14 | `layers/shared/served.ts` | 0.11 | 0.4% |
| 15 | `core/model/canonical.ts` | 0.10 | 0.4% |

## 6. Hypothesis verdicts

Times are haussmann-city s0 Node profile unless stated; counters are from the bench JSON.

| H | verdict | evidence |
|---|---|---|
| H1 all-pairs segment intersection | **ruled out** (as a time sink) | 21.5 M `segIntersect` tests on haussmann s0 (17.0 M in town lots), 4.6 M on city s0; count grows as candidates^1.50 in town lots (§4). But `segIntersect`'s whole subtree is ≈ 3.5 s (2.2 %) on haussmann, 2.9 s of it from percées' `segSegDist` (fixed by P5 under H4), and 0.13 s (0.5 %) on city s0. Each test is a bbox-cheap call already behind `SegmentIndex` (2.06 M queries, 0.51 M candidates). |
| H2 generation through the operation pipeline | **ruled out** | Generators build models directly: `clone.plain` = 1 per run; `commit` 0.01–0.47 s (≤ 0.3 % of generate) in every run; `structuredClone` 0.22 s self on haussmann. |
| H3 invariant checks run too often | **ruled out** | `invariantCalls` = 22 = the registered suite, once per generate, in every run. Invariants cost 3.8–9.8 % of generate (haussmann s0 11.5 s) because single checks are slow (INV-05 4.4 s, INV-03 2.9 s): that is H4, not frequency. |
| H4 proximity queries without a spatial index | **confirmed** | (a) percées `evaluate` counts lots near a candidate line with `distPolylineRing` over every lot returned by `lotIndex.near(bbox(C))` — the bbox of a long diagonal holds most of the old town: 15.3 s (9.4 %) in `distPolylineRing → segSegDist → closestOnSegment`, of `cutPercees` 26.1 s. (b) `polygonsOverlap(lot, river)` scans the 7 104-vertex river ring per lot edge (`ringsEnterInterior` 7.7 s total, 4.7 %): INV-05 4.4 s on haussmann s0 (river) against 0.32 s on s1, 1.81 s on ring-city s0. (c) INV-03 `isSimplePolygon` 2.7 s: `isSimpleRing` is already indexed above 64 vertices, the rest is `ringsTouch` (outer × hole brute force) — partial, measure first. |
| H5 A*/Dijkstra without a binary heap | **ruled out** | `geom2/astar.ts` has a binary `Heap`; 106 819 A* pops in main streets, phase 1.1 s (0.7 %). |
| H6 allocation churn | **partial** | Node GC 5.8–14.5 % of generate (9.0 s haussmann s0, 7 711 collections, 7 679 scavenges; 10.2 s = 14.5 % ring-city s0); Bun (no GC entries) is 1.16–1.52× faster. Peak heap ≤ 584 MB, RSS ≤ 879 MB. Most allocation is inside polygon-clipping (sweep events, splay nodes) and is removed with the calls (H7). A separate cost of the same kind: every nested read of lower-layer data goes through the read-only `Proxy` (`view.ts get` 6.2 s self, 3.8 %, called from `closestOnSegment`, `samples`, `dist`, `pointInRing`), a WeakMap lookup per coordinate pair. |
| H7 polygon booleans on whole-city polygons | **confirmed** | 44.6 % of time billed to `boolean.ts`. Mean input vertices per clipper call by phase (haussmann s0): planned area 1 910, ring 1 116, lot demolition 626, markets 548, townscape 138, setup/old area 126 (but 15 777 calls), percées 76, assembled 43 (217 234 calls), blocks/lots 40, town lots 15. Whole-city operands: `intersectionArea(lot, E)` in lot demolition (`strategy.ts:720`, 6.0 s + 3.3 s from `attempt`), `fitsIn` piece checks in `assemble.ts:90` (4.9 s), planned `lots.ts outside` (3.0 s), `infill blockFor` (2.6 s), `lotsInCorridor` (1.6 s) — `intersectionArea` 24.6 s in all; O's per-lot dilation `dilateEach` (one clipper union of each lot with one capsule per edge, 10.5 s) then `treeUnion` (3.9 s); `growExtension` 8.1 s; `provisionalRing` 3.3 s. |
| H8 quadratic data-structure use | **ruled out** (no evidence) | No `includes`/`indexOf`/`find`/`filter`/spread frame in the top 300 self-time functions; builtins are inlined into callers, and no caller outside geometry has more than 1.5 % self time. The linear scans seen in code (`eBoxes.filter` per lot, `pieces.findIndex`) are over a handful of items; their cost is the boolean inside (H7). |

Not in H1–H8 (E = extra):
- **E1 retries repeat whole layers.** The planned `attempt()` runs twice in 6 of 7 planned runs
  (all but baroque-residenz): only O and the provisional ring are cached across attempts
  (`strategy.ts:261,304`), so ring, planned area, percées, network, lot demolition, blocks/lots,
  townscape and served streets run twice. The second attempt exists because the first misses the
  lot target (§6.5 re-grow). haussmann s0 also builds the town twice (`withAttempts`, first attempt
  failed; reason not in the bench output): ≈ 22 s. Removing a retry changes behaviour (amendment),
  so no fix card here; see open question 1.
- **E2 town lots / assembled are linear but heavy**: `subdivide` 7.9 s of city s0 (33 %), 85 375
  small clipper calls on haussmann (15 vertices each) plus 41 016 convex clips. No single removable
  loop was found in this profile; P4's bbox early exit covers `fitsIn`, `coverBlock`'s
  `differenceEach` already skips non-overlapping operands.

### Coverage

The confirmed hypotheses explain most of the time: on haussmann s0 the H7 whole-polygon call sites
(≈ 50 s incl. O dilation, E growth, intersectionArea) + H4 (≈ 26 s) + Proxy reads (6 s) + E1 retries
(planned attempt 2 + town retry, overlapping the above) cover well over half of 157 s; the rest is
diffuse per-lot geometry in town lots / assembled / planned blocks/lots (E2).

## 7. Proposed fix cards (ranked by expected saving)

Each card follows the Perf track rules: measure before, one fix per commit, canonical hash of every
benchmark preset/seed unchanged (`scripts/hash.ts`; else stop and report — behaviour change),
prefer removing work. "Saving" is an estimate from the profile, Node, before the other cards.

**Step P3 — O without per-lot clipper unions (H7).** model: sonnet · depends: P2
Goal: `oldBuiltArea` dilates lots without one polygon-clipping union per lot.
Files: packages/layers/src/planned/area.ts (dilateEach), its test.
Do: for a convex lot ring (most town lots), the union of the lot and its edge capsules equals the
convex hull of the capsule vertices: build it with `convexHull` (no clipper call); non-convex lots
and lots with holes keep `union`. Keep `treeUnion` and the erosion as they are. If the hull's
vertex set differs from the clipper's output and the hash changes, try ordering/rounding the hull
like the clipper output; if it still changes, stop and report (needs an amendment).
Done-check: hash unchanged on all 12 benchmark runs; bench row `layer:planned setup/old area`
before/after for ring-city s0, planned-city s0, haussmann-city s0 s1, baroque-residenz s0.
Saving: `dilateEach` 10.5 of 16.3 s on haussmann s0; setup/old area sums 96.5 s over the 7 planned
runs → expect 40–60 s over the set (≈ 10 s on haussmann s0, 8–15 s on ring/planned-city).

**Step P4 — local `intersectionArea` (H7).** model: sonnet · depends: P2
Goal: `intersectionArea(small, big)` stops feeding whole-city polygons to the clipper.
Files: packages/layers/src/geom2/boolean.ts, its test; call sites unchanged.
Do: (1) exact early exit: bboxes disjoint → 0 without a clipper call; (2) when the other operand has
more than ~200 vertices, clip it first to the small operand's bbox grown by 1 m with a rectangle
clip (Sutherland–Hodgman per ring; same set inside the box), then call the clipper on that window.
Count calls skipped / windowed with the probe.
Done-check: unit test equal areas (±1e-6 m²) against the old path on random lot/E pairs; hash
unchanged on all 12 runs; bench rows lot demolition, town assembled, planned blocks/lots
before/after on haussmann-city s0, ring-city s0, city s0.
Saving: `intersectionArea` 24.6 s on haussmann s0 (lot demolition 9.3 s, assemble fitsIn 4.9 s,
planned outside 3.0 s, infill 2.6 s) → expect 10–15 s there, 3–6 s on ring/grid/planned-city.

**Step P5 — percées: lot count without scanning every lot (H4).** model: sonnet · depends: P2
Goal: `evaluate` counts lots within `HALF − 1` of a candidate line without exact distances to far lots.
Files: packages/layers/src/planned/percees.ts, its test.
Do: add `withinPolylineRing(pl, ring, d)` (true as soon as one segment pair is closer than d; a lot
whose bbox is ≥ d from every segment of C — exact segment-to-box distance — is skipped without
touching its ring); use it in `evaluate`; keep `distPolylineRing` for other callers. Same boolean
per lot, so the same count.
Done-check: hash unchanged on haussmann-city s0 s1 (the only percée preset) and on a 3-seed
haussmann probe; bench row `layer:planned percees` before/after on haussmann-city s0 s1.
Saving: 15.3 of 26.9 s percées on haussmann s0 (20.3 s on s1) → expect 10–14 s per haussmann seed.

**Step P6 — indexed `polygonsOverlap` against large polygons (H4).** model: sonnet · depends: P2
Goal: an overlap test of a small polygon against a large one (river, coast, E) visits only the
large polygon's edges near the small one.
Files: packages/core/src/geom/predicates.ts (core, M1-owned: see open question 3), its test.
Do: for an operand with more than ~256 vertices, build once per polygon object (WeakMap) a bucket
grid of its edges; `segInterior` and `pointStrictlyInPolygon` against it use only the edges in the
query segment's / ray's buckets, same exact predicates. Then measure INV-03's `ringsTouch` and index
it the same way if it is still > 1 s.
Done-check: property test: indexed and brute-force results equal on random polygons incl. the
river of haussmann-city s0; hash and violation counts unchanged on all 12 runs; bench rows INV-05,
INV-03 and `polygonsOverlap`'s callers (town lots, served) before/after on haussmann-city s0,
ring-city s0.
Saving: INV-05 4.4 s + INV-03 2.9 s on haussmann s0, 3.3 s on ring-city s0; layer callers part of
7.7 s → expect 6–9 s on haussmann s0, ~20 s over the set.

**Step P7 — plain lower-layer geometry in hot loops (H6).** model: sonnet · depends: P5
Goal: hot geometry loops do not read coordinates through the read-only Proxy.
Files: packages/layers/src/planned/strategy.ts (where lower lots/edges are indexed for an attempt),
percees.ts / lots.ts call sites; core view.ts only if open question 3 allows.
Do: when an attempt builds its lot/edge indexes from `below`, store plain copies of the rings
(the same clone the strategy already makes for O, once per attempt) instead of view objects.
Done-check: hash unchanged on all 12 runs; `view.ts get` self time in a haussmann s0 profile
before/after; bench row planned total before/after.
Saving: up to 6.2 s on haussmann s0 (re-measure after P5, which removes most of those reads).

Expected result if all land: haussmann-city s0 ≈ 157 → 110–120 s, ring-city s0 70 → 50–55 s
(Node 22). The brief's "every preset < 10 s under Node" is not reachable by removing these hot
spots alone; the per-lot geometry of E2 and the E1 re-attempts are the next levers.

## 8. Reproduce

```
A=~/.cache/burgwright-runs/bench-e7f68aa B=~/.cache/burgwright-runs/bench-3f2a18d
node bench/analyze.ts tables $A $B          # §2
node bench/analyze.ts phases $A $B --min 2  # §3
node bench/analyze.ts fit $A $B             # §4
node bench/analyze.ts profile $B/cpuprof-haussmann-city-s0/*.cpuprofile --top 15 \
     [--callers intersectionArea,union,distPolylineRing] [--callees attempt]   # §5
```

## 9. Open questions

1. E1: the planned layer runs `attempt()` twice in 6 of 7 planned benchmark runs and haussmann s0
   rebuilds the town once. Recommendation: a measurement card first (bench marks per attempt, and
   the `withAttempts` failure reason in the bench output); then Alexey decides whether predicting
   the loss before attempt 1 (a behaviour change, amendment) is wanted. Blocks nothing in P3–P7.
2. Hash identity for P3/P4: both replace a clipper result with an equal-in-exact-arithmetic one
   (hull, windowed clip). If the canonical hash moves, is a re-baseline acceptable or must the
   card be dropped? Recommendation: drop/report per the Perf track rule; blocks P3/P4 only if hit.
3. P6/P7 edit `packages/core` (M1-owned) without changing a contract (same predicate results).
   Recommendation: allow it under the Perf track. Blocks P6 (and the core part of P7).
