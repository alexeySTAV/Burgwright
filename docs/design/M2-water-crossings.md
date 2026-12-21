# Burgwright M2 — Water and crossings

Part of the M2 design doc. File map: `M2-water-organic-village.md`. Section numbers are the doc's own.

### Water and terrain (Step 5)
- FR-10 [REQUIRED] — Strategy `base.water` (kind `base`) takes `WaterSpec` (§7.2) and produces
  `Terrain`, water bodies (`sea`, `river`, `lake`, `basin`) and no other entities.
- FR-11 [REQUIRED] — Rivers: any number, each entering at a frame edge. A river exits at another
  edge, at the coast, into a lake, or by joining another river (a confluence). Width tapers: a tributary is narrower than the river it joins.
- FR-12 [REQUIRED] — Coast: one sea body on the side given by `dir`, with shape `straight`, `bay` or
  `headland`. Lakes are basins of given radius. A harbour basin is cut into land next to its parent
  water.
- FR-13 [REQUIRED] — Terrain is a height map whose cell size is clamped to between 4 and 60 m, with
  noise relief (`flat`/`rolling`/`hilly`). Carved valleys make every river centreline
  non-increasing in height downstream. Sea cells are below 0 and land is above it.
- FR-14 [REQUIRED] — If a requested feature cannot be placed after 8 deterministic attempts
  (attempt index in the stream path), the strategy refuses (amendment 3 C5) and names the feature.

### 6.2 Water synthesis (`base.water`)
Order of operations, each with its own stream:
1. **Frame grid.** `cellM = clamp(side / 200, 4, 60)`. The grid covers the frame.
2. **Coastline**, if a coast is requested. A polyline crosses the frame perpendicular to `dir`, at
   `coverage` of the frame from the sea-side edge. It is built by recursive midpoint displacement:
   amplitude 8% of its length, decaying by 0.55 per level, at least 6 levels. `bay` bends it landward
   at the centre and `headland` seaward. The sea polygon is the part of the frame beyond it.
3. **Lakes.** A noisy circle of `radiusM`, using a radial value-noise perturbation of ±15%.
4. **River centrelines**, in dependency order (a river that joins another is placed after it):
   - Entry is at the frame edge in direction `enter`, ± jitter. The target is the exit edge, coast,
     lake, or a join point on the parent's centreline within the central 60% of the frame.
   - The centreline is a straight line plus perpendicular offsets from 1-D value noise (meander
     amplitude about 2.5 × width, wavelength about 12 × width), then 3 Chaikin passes.
   - It is rejected and re-drawn (next attempt) if it self-intersects, crosses another river except
     at its own join, or leaves the frame.
5. **River polygons.** Each centreline is buffered by `width/2`, with width tapering linearly from
   0.6× at entry to 1× at the mouth, or 0.8× at the join.
   At a confluence the tributary polygon overlaps the parent; both bodies carry tag `joins=<other id>`.
6. **Harbour basin.** A rectangle of default `sizeM` 120×60 [VERIFY] (scaled by √(population/5000)
   when known through the planner), placed on the land side of the parent water, nearest the frame
   centre. Its long side lies along the bank, and it extends inland by its short side. It is a
   `basin` body tagged `joins=<parent>`.
7. **Terrain.**
   - Relief is fBm value noise (3 octaves, amplitude 3/15/50 m for flat/rolling/hilly).
   - Plus a coastal ramp (−4 m at the coastline falling to −10 m at the sea-side edge, rising inland
     to the noise).
   - Then valleys: within 4 river widths of a centreline, heights blend down to a river profile that
     is strictly decreasing from entry to mouth (total fall about 0.5–3 m per km).
   - Lakes and basins are flattened to their water level.
   - Water cells end up below the surrounding land.
8. **Emit.** Water bodies with `centreline` (rivers) and `widthM`, then `Terrain` with heights
   quantized to 0.1 m.

### 6.3 Approach routing
If the caller gives `roads` (§7.1), they fix the entries: each entry is where a ray from the frame
centre in direction `dir` meets the frame edge, jittered by ≤ 2% of the side. If that point is sea,
it moves along the edge to the nearest land within 15% of the side; otherwise the request is refused,
naming the road. The road's `class` maps to edge classes (highway → `highway` outside / `street`
inside; road → `street`; track → `lane`/`path`) and its `name` names its approach edges. Given roads
replace the generated ones entirely; `approaches` is then ignored. Without `roads`, generated entries
use random directions with a minimum separation of 50° and are re-drawn when they form a symmetric
fan (FR-84). [Amendment 1]

- The number of approaches is the `approaches` param (default 2 + (hub ? 2 : 0) + 1 per river not
  already crossed; at most 6).
- Entry points lie on frame edges that are not sea, spread at least 60° apart as seen from the frame
  centre. A road may follow a river valley.
- A* runs on the terrain grid with 8-neighbour moves. Cost = length × (1 + 40·slope²) [VERIFY]. Water
  cells are impassable except through crossing corridors chosen by §6.4.
- Ties are broken by cell index. The resulting path is simplified (RDP, 2 m), smoothed (2 Chaikin
  passes) and re-checked against water.
- Approach edges are class `highway` outside the built area and `street` inside it.
- **No class dip** [Amendment 22]: walking an approach route from its frame entry to the plaza, the
  class sequence is `highway` then `street` (or the given road's classes, §6.3); no `path` or `lane`
  piece sits between two higher-class pieces of the same route. A crossing edge on a route takes the
  route's class at that point. A lower-class piece found there is promoted, not rerouted.

### 6.4 Crossings (Step 9)
- **Where.** When the straight line from an entry to the centre crosses a water body, search the bank
  within ±`CROSSING_SEARCH_M` (default 3 × width, at least 150 m) of the crossing point. Pick the site
  with the minimum water width, measured perpendicular to the centreline. Ties go to the site nearer
  the centre.
All constants live in one `BRIDGE_PARAMS` object in `tuning.ts`, every value [VERIFY] (source:
`docs/research/medieval-bridges.md`, written without web access). [Amendment 8]
- **Water classes** by width `w` at the site: minor < 8 m (cost 0), small 8–30 m (1), medium
  30–100 m (4), large 100–300 m (10), great > 300 m or a tidal estuary (30). Invariant: cost is
  non-decreasing in `w`, and the class is taken at the site.
- **Minor bridges.** Wherever a street crosses a minor watercourse inside the built area, a bridge
  with span `w + 2` m is placed, with no population gate, no budget and no spacing rule. A moat
  gets one bridge per gate. Invariant: no street crosses water without a crossing edge.
- **Demands.** A major (non-minor) crossing exists only for a demand, and the demand is stored as
  tag `demand=through|straddle|district` on the crossing edge.
  - `through`: an approach road crosses the river within 800 m of the settlement edge.
    Approach crossings within 400 m of each other merge into one demand, with the roads bent to
    the shared site.
  - `straddle`: both banks are built, the smaller bank holds ≥ 600 people, and no bridge lies
    within 250 m of that bank's main-street axis.
  - `district`: a built district across the water holds ≥ 1 200 people and is reached by no other
    demand.
  There is no "fill up to a cap" step, and `bridgeCap` is removed.
- **First bridge.** The first demand becomes a bridge if P ≥ `popMin(class)`: small 300, medium
  2 000 (800 on a trunk road), large 8 000 (4 000 on a trunk road), great 30 000 (capital only).
  Material is timber if `w` < 20 m or P < 3 000, otherwise stone (tag `material`). Below
  `popMin` the fallback applies.
- **Further bridges** come from a budget of P / 3 000 points. Each costs its class cost × monopoly
  (1 for small and medium, 2 for large, 3 for great). Demands are served by descending
  population-served / cost, while all of these hold:
  (a) the demand is not yet served; a `through` demand must lie > 1 000 m along the river from
  every existing bridge;
  (b) spacing along the centreline to every other bridge is ≥ max(200, 4w) m, or ≥ 120 m on small
  rivers;
  (c) the budget is enough;
  (d) a second bridge on a large river needs P ≥ 15 000.
- **Navigation.** If a quay or port is generated on a river, no bridge lies downstream of the port
  head. The lowest bridge above it is tagged `drawSpan=1`.
- **Fallbacks.** Every unbuilt demand becomes exactly one of:
  - a ford, if `w` ≤ 30 m, the river isn't tidal and the route is at most regional;
  - a pontoon (`crossing.type` `bridge` with tag `pontoon=1`), if `w` > 100 m, the route is a trunk
    road and P ≥ 15 000;
  - a ferry otherwise.
  The reason is logged at DEBUG: `popMin`, `budget`, `spacing` or `navigation`.
- **Site within a demand.** Sites within 300 m of the demand's ideal point are scored:
  `−w/w_min − 0.5·d_main/100 + 0.5·on_route + 0.3·near_castle_or_market`, where `d_main` is the
  distance to the main-street axis. A crossing never moves more than 300 m off its route's natural
  line just to save span. Each bridge has a street at both ends, and a gate at the bridgehead if the
  town is walled.
- **Internal bridges** (`straddle`/`district`, no approach road) also need a kept lot within
  `BRIDGE_LOT_REACH` (120 m, i.e. the bridgehead stub plus one lot depth) of each end, after lot
  selection. If not, the bridge is removed, its demand falls back, and the street pruning runs again.
- The town strategy uses these rules. [Amendment 19]
  Villages use them too: a village of ≥ 300 people may now bridge a small river.
- **Geometry.** A ford or ferry edge runs straight across the water. Ford `widthM` equals the road
  width (≥ 2), and both ends are `landing` nodes on the bank. Bridge ends may be `bridgeHead`.

### 6.9 Clipper step budget [Amendment 12]
- The vendored polygon-clipping counts work in every loop that can fail to terminate on bad
  input: the sweep-line event loop and the ring-assembly walks (`RingOut` linking, enclosing-ring
  search). Each `union`/`intersection`/`difference`/`xor` call gets a budget computed from its
  input size `n` (total input vertices); exceeding it throws `PcBudgetError` (a named `Error`
  subclass carrying `n` and the loop that tripped).
- Each neighbour walk in the sweep-line step (stepping `prev()`/`next()` from a segment) is
  also capped at the sweep-line tree's current size; one more step throws `PcBudgetError`
  (loop `neighbour`). This cap is exact, not tuned: a walk longer than the tree has revisited
  a node, and since `prev()`/`next()` depend only on the node, it cycles forever. It catches
  every recorded hang well within the 2 s bound; the per-call budget stays as the guard for the
  other loops. [Amendment 13] The fixed build has the same cap (commit b0f5db9, a plain `Error`);
  the vendored copy keeps one cap, throwing `PcBudgetError` (loop `neighbour`). [Amendment 14]
- **Invariant:** the budget never trips on a call that would finish: it is ≥ 10× the largest
  count observed for that loop, normalised by its size term, over seeds s0–s2 of every M2 and
  M3a preset, measured on the vendored build in use [Amendment 14]; and a call whose budget is
  lowered for the test trips within 2 s on the dev machine.
  The formula and constants live in the vendored file's header with the measured maxima
  [VERIFY].
- No `process.env` read, no timers, no I/O: the guard is pure and deterministic (browser-safe),
  so the same input always trips or always passes.
- Hang fixtures: `packages/layers/test/fixtures/pc-hang/*.json`, each `{source, op, args}` with the
  exact arguments of a call that hung the unpatched library. `geom2.test.ts` asserts that each
  fixture returns within 2 s through the raw vendored call, with an area within 1e-9 relative of a
  reference area recorded in the fixture (computed once with an independent clipper, recorded with
  its source), and that geom2's public op on the same input returns. The budget path is exercised
  separately: a test-only budget scale (exported like the dev count hook, default 1, never read
  from the environment) set low makes a fixture throw `PcBudgetError`, and geom2's public op still
  returns through its retry ladder. [Amendment 14]
