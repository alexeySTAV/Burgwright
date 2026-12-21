# M3a §10 — done cards

History only. Agents never read this file to implement.

**Step 1 — Add CityRequest validation and stubs.**  model: sonnet · parallel-ok: no · depends: —
Goal: `planCity` validates every §7.1 field and refuses out-of-range input; the §4 stubs exist.
Read: §7.1, §4, C2
Files: packages/layers/src/planner/city.ts, packages/layers/src/planned/tuning.ts, packages/layers/src/index.ts, packages/layers/test/city-plan.test.ts, STUBS.md
Do:
- Types and validation per §7.1; refusals name the JSON path; P > 300 000 names `capital-density`.
- `planned/tuning.ts` with every §8.2 and §6 constant, each with its invariant comment and [VERIFY].
- STUBS.md rows for §4 "Capital density" and "Rail, industry, canals".
- `planCity` returns `{ok:false}` with reason `not-implemented: growth model (Step 2)` for valid input.
Done-check: `node --test packages/layers/test/city-plan.test.ts` passes, with one refusal test per
  §7.1 refusal kind (asserted by message).
Out of scope: the growth split (Step 2).

**Step 2 — Split population across era layers.**  model: sonnet · parallel-ok: no · depends: Step 1
Goal: `planCity` returns a `GenerateInput` with the §7.2 split, eras (§6.1), style, percées and notes.
Read: §7.1, §7.2, §6.1, C2
Files: packages/layers/src/planner/city.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/city-plan.test.ts
Do:
- Implement §7.2 as a pure function and `planCity` per §7.1, reusing `planSettlement`'s internals for
  the `town` params (call it with the core population; do not change it).
- Register strategy `planned.extension` (§7.5 ParamSpec) whose `generate` refuses
  `not implemented (Step 4)`, and the `planned-city` preset.
- Tests: §7.2 invariants over a grid of P × y × flags; baroque roll frequency over 200 seeds; force
  and none; every recorded-only flag appears in notes.
Done-check: `node --test packages/layers/test/city-plan.test.ts` passes and asserts at least one case
  each of: no planned layer, ring, baroque, folded industry share.
Out of scope: any geometry.

**Step 3 — Compute the planned size model and extension area.**  model: sonnet · parallel-ok: no · depends: Step 2
Goal: given a lower model and params, the strategy computes lot targets (§8.2) and the area `E` (§6.2 steps 1–3).
Read: §6.2, §8.2, C4
Files: packages/layers/src/planned/size.ts, packages/layers/src/planned/area.ts, packages/layers/test/planned-area.test.ts
Do:
- Size model per §8.2. Area growth per §6.2, using a temporary straight ring line (offset of `O` by
  20 m) until Step 4 lands; take the ring line as a function argument.
- Tests over the `ring-city` and `open-town-1900` lower layers (generate the M2 part only): `E`
  avoids water, slope > 10%, landmark lots; its area is within ±15% of `A_t`.
Done-check: `node --test packages/layers/test/planned-area.test.ts` passes over 5 seeds, asserting
  both banks are used in at least one river seed.
Out of scope: streets and demolition.

**Step 4 — Lay the ring boulevard and avenues.**  model: sonnet · parallel-ok: no · depends: Step 3
Goal: `ring-city` and `open-town-1900` generate with a ring, gate junctions and avenues, valid under all invariants.
Read: §6.3, §6.2 step 4, §7.4, C1
Files: packages/layers/src/planned/ring.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts, packages/layers/src/presets.ts, packages/layers/test/planned-ring.test.ts
Do:
- Implement §6.3 and §6.2 step 4 for ring and avenue corridors; the strategy emits only these edges
  plus demolitions (no lots yet).
- Register INV-P1…P4 (§7.4) and the `ring-city` and `open-town-1900` presets.
- Feed the real ring line to the area function.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-ring.test.ts` passes
  with zero violations, asserting per seed that a ring exists, every demolished gate has a junction,
  and at least one avenue exists.
Out of scope: grid streets (Steps 5–6).

**Step 5 — Trace tensor-field streamlines.**  model: opus · parallel-ok: yes · depends: Step 2
Goal: a pure geometry module turns basis fields, obstacles and a region into separated major/minor streamlines.
Read: §6.4, §5
Files: packages/layers/src/planned/field.ts, packages/layers/src/planned/streamlines.ts, packages/layers/test/streamlines.test.ts, PROVENANCE.md
Do:
- Basis fields (grid, radial), weighted sum, eigenvectors, RK4, seeding, `dsep`/`dtest` via
  `SpatialGrid`, lookahead joining, all per §6.4. No model types: inputs are polygons and segments.
- PROVENANCE row and header comments (MapGenerator ideas, Chen et al. 2008).
- Tests: a pure grid field gives parallel lines with spacing within ±20% of `dsep`; a radial field
  gives rings and spokes; streamlines never cross obstacles; deterministic output.
Done-check: `node --test packages/layers/test/streamlines.test.ts` passes, and the test asserts both
  families are non-empty for each field kind.
Out of scope: building a street graph from them (Step 6).

**Step 6 — Build the planned street network.**  model: opus · parallel-ok: no · depends: Steps 4, 5
Goal: the planned layer emits a connected street graph over `E` following the §6.4 field.
Read: §6.4, §6.3 (Connection), §7.4
Files: packages/layers/src/planned/network.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-network.test.ts
Do:
- Assemble the field from water banks, coast, ring, avenues, market (§6.4) and run Step 5's tracer.
- Graph clean-up per §6.4 "Graph"; connect to ring and avenues; INV-07 holds.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-network.test.ts`
  passes with zero violations over `ring-city` and `open-town-1900`, asserting ≥ 20 planned street
  edges per seed and a radial-style seed whose edge bearings differ from the grid seed's.
Out of scope: lots and bridges.

**Step 7 — Fill perimeter blocks with lots.**  model: sonnet · parallel-ok: no · depends: Step 6
Goal: planned blocks hold perimeter lots and courtyards, the lot count meets §8.2 ±10%, suburbs in the way are demolished.
Read: §6.5, §6.2 step 4, §8.2, C4
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-lots.test.ts
Do:
- Blocks, lots, corner lots, courtyard `yard` lots and the lane rule per §6.5; tags per §8.1
  (wealth and storeys provisional: 0.5 and 5 until Step 11).
- Lot demolition and unserved lower-street demolition per §6.2 step 4; pruning and re-grow per §6.5.
- A kept lower street edge that a planned edge crosses is re-emitted split at a new junction there
  (same mechanism as §6.3 "Gate junctions"), so blocks are faces of a planar graph. (Step 6 left
  such crossings without junctions.)
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-lots.test.ts` passes
  with zero violations, asserting the ±10% band and ≥ 1 demolished suburb lot over the seeds.
Out of scope: buildings (Step 8), wealth (Step 11).

**Step 7b — Make Step 7's done-check pass.**  model: opus · parallel-ok: no · depends: Step 7
Status: superseded — the Step 7 agent fixed these failures itself in 7f32936 before 7b made any change; not run.
Goal: Step 7's done-check passes; Step 7's code (commits 36bfa6b, 2762f4a) is kept and fixed, not rewritten.
State at dispatch: on ring-city s0 and open-town-1900 s0, 77 INV-06 violations of the form "lot X does
  not front its street edge Y", clustered on a handful of planned edges; no seed demolishes a suburb lot.
Read: §6.5, §6.2 step 4, §8.2, C1 (INV-06 row)
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/network.ts, packages/layers/test/planned-lots.test.ts
Do:
- Find why lots carry a `frontage` edge they don't front (e.g. an edge split, re-emitted or dropped
  after lots were assigned to it) and fix the cause; don't loosen INV-06.
- Make §6.2 step 4 lot demolition fire. If no preset's geometry ever puts a suburb lot inside E, stop
  and report with numbers rather than weakening the assertion.
- Develop on one seed of one preset; commit as soon as it is green.
Done-check: as Step 7.
Out of scope: as Step 7.

**Step 8 — Derive perimeter and villa buildings.**  model: sonnet · parallel-ok: yes · depends: Step 2
Goal: lots tagged `form=perimeter|villa` get §6.6 buildings; untagged lots are byte-identical to before.
Read: §6.6, C6
Files: packages/core/src/derive/*.ts, packages/core/test/derive-planned.test.ts
Do:
- Add both cases before the C6 dispatch; storeys from `lot.storeys`.
- Tests on synthetic lots (narrow, wide, corner, villa) for the C6 properties.
- Confirm one M2 preset per strategy keeps its output hash (5 seeds).
Done-check: `node --test packages/core/test/derive-planned.test.ts` passes, and the hash test over
  `town`, `ward-town`, `village` reports no change.
Out of scope: wealth-dependent choice of form (Step 11).

**Step 9 — Apply post-1800 crossing rules.**  model: sonnet · parallel-ok: no · depends: Step 7
Goal: the planned layer bridges per §6.7, including grid demands and upgrades of old fords and ferries.
Read: §6.7, C3
Files: packages/layers/src/planned/crossings.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-bridges.test.ts
Do:
- Reuse C3's site and class machinery from `shared/crossings.ts` through its exports; if a needed
  helper is not exported, export it without changing behaviour (shared code: run the 20-seed
  `river-town` and `city` sweeps).
- Budget, monopoly, popMin, spacing, material, grid demands, upgrades per §6.7.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-bridges.test.ts`
  passes with zero violations, asserting ≥ 1 `demand=grid` bridge over the seeds, ≥ 1 upgrade on a
  fixture whose medieval layer has a ferry, and that spacing and budget hold.
Out of scope: percées.

**Step 10 — Cut percées through the old core.**  model: opus · parallel-ok: no · depends: Step 7
Goal: `haussmann-city` gets its percées per §6.8 with margins re-lotted, and no landmark touched.
Read: §6.8, §7.4, C4
Files: packages/layers/src/planned/percees.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/percees.test.ts
Do:
- Candidates, scoring, corridor demolition, street re-emission and margins per §6.8.
- Register `haussmann-city` (§7.3).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts` passes with
  zero violations, asserting each seed has ≥ 1 `role=percee` edge and ≥ 1 margin lot, and INV-P1.
Out of scope: landmarks in the extension.

**Step 10b — Make haussmann-city s2 finish; guard the approach.ts change.**  model: opus · parallel-ok: no · depends: Step 10
Goal: Step 10's done-check passes; the shared `approach.ts` clamp (commit 9d4aff3/aaf9cf8) leaves M2 output unchanged.
State at dispatch: haussmann-city s0 (~5 min) and s1 (~10 min) pass; s2 (town P 70 000) gives no output in 60 min.
  It is unknown whether the town layer, the planned layer or `percees.ts` is the cause.
Read: §6.8, §13, C8
Files: packages/layers/src/planned/*.ts, packages/layers/src/shared/approach.ts, packages/layers/test/percees.test.ts
Do:
- Time each layer and each planned phase on haussmann-city s2 with a throwaway script (delete it before
  committing); find the loop that doesn't terminate or scales badly, and fix its cause without changing
  output on s0/s1 unless the fix needs it (say so).
- If the cause is in the M2 town layer, stop and report with timings: that is shared code outside M3a.
- For the `approach.ts` change: for 5 seeds of each M2 preset, hash `generate` output at 876d207 and at
  HEAD; they must be identical. Report the presets and the result.
Done-check: Step 10's done-check passes, plus the hash comparison above shows no difference.
Out of scope: general performance work (§13 targets); only what s2 needs to finish.

**Step 10c — Compute attempt-invariant work once per planned layer.**  model: sonnet · parallel-ok: no · depends: Step 10b
Goal: the §6.5 re-grow loop stops recomputing what is the same on every attempt; output is byte-identical.
State at dispatch: each re-grow attempt (up to 4) recomputes the old built area (~55 s on haussmann-city s2)
  and the provisional ring (~160 s), whose inputs and random streams do not change between attempts.
Read: §6.2, §6.5, §13
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/area.ts, packages/layers/src/planned/ring.ts
Do:
- Hoist every attempt-invariant computation (at least old built area and ring) out of the attempt loop.
  Don't change any constant, geometry or random-stream key.
- Hash `generate()` output (sha256) before and after for ring-city, open-town-1900 and haussmann-city,
  seeds s0–s2 (worktree at the parent commit); all must be identical. Report per-seed wall time before/after.
Done-check: the hash comparison shows no difference, and
  `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-lots.test.ts` passes.
Out of scope: changing results, the re-grow rule, any other speed-up.

**Step 11 — Place planned landmarks, wealth and districts.**  model: sonnet · parallel-ok: no · depends: Steps 8, 9
Goal: planned lots carry §6.9 wealth, storeys and form; landmarks and districts appear per §6.9.
Read: §6.9, §7.5, C7
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/profile.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-townscape.test.ts
Do:
- Wealth, storeys, villas; `plannedProfile` registry with `western-european`.
- Landmark rules in table order; districts.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-townscape.test.ts`
  passes, asserting on `ring-city`: ≥ 1 square, park, church, theatre; mean ring-lot wealth exceeds
  outer-lot wealth by ≥ 0.2; ≥ 1 villa when year ≥ 1860.
Out of scope: baroque.

**Step 12 — Generate baroque new towns.**  model: sonnet · parallel-ok: no · depends: Step 11
Goal: `baroque-residenz` yields a walled town with an adjacent regular Neustadt and a palace fan.
Read: §6.10, §6.2
Files: packages/layers/src/planned/baroque.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/presets.ts, packages/layers/test/baroque.test.ts
Do:
- §6.10; register `baroque-residenz`.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/baroque.test.ts` passes with
  zero violations, asserting walls kept, a `palace` landmark, 3 or 5 fan avenues, no ring edge.
Out of scope: bastions.

**Step 12b — Fix the planned-area regression on open-town-1900.**  model: sonnet · parallel-ok: no · depends: Step 12
Goal: `planned-area.test.ts` passes again; the cause of the regression is found, not masked.
State at dispatch: `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-area.test.ts` fails
  "E over open-town-1900 lower layers" with `steep sample at -490,-165.8`. It passed at Step 3 (f0a0860);
  Step 12 reports it fails with or without its `area.ts` change.
Read: §6.2
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-area.test.ts
Do:
- `git bisect run` between f0a0860 and HEAD with the 1-seed test as the probe (one blocking command).
- Fix the cause in the code that regressed. Change the test only if it no longer matches §6.2 (say why).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=5 node --test packages/layers/test/planned-area.test.ts` passes, and
  `BURGWRIGHT_SWEEP_SEEDS=1 node --test packages/layers/test/planned-lots.test.ts packages/layers/test/baroque.test.ts` passes.
Out of scope: anything else.

**Step 13 — Register presets, gallery and measure.**  model: sonnet · parallel-ok: no · depends: Step 12
Goal: every §7.3 preset sweeps clean, the gallery exists, and §13's performance is measured.
Read: §7.3, §13, FR-32
Files: packages/layers/src/presets.ts, packages/layers/scripts/*.ts, packages/layers/test/m3a-sweep*.ts, spikes/M3a/gallery/index.html
Do:
- Register `grid-port`; preset ≡ `planCity` test (§7.3).
- Debug SVG and legend per FR-32; gallery set `m3a`.
- Measure `planCity({P: 300000, year: 1900, capital})` and `ring-city` (median of 3) and peak RSS;
  write the numbers into the progress entry.
- One sweep test file per preset (`m3a-sweep-<preset>.test.ts`, sharing a helper) so `node --test`
  runs them concurrently; slow presets take 75–500 s per seed on this 4-core machine.
- M2 stability: sha256 of `generate()` for the 12 M2 presets × seeds s0–s4 at a67e0fe (last M2 commit,
  in a scratch worktree) and at HEAD must be identical; report any that differ, with the commit that
  changed it (`git bisect`), and don't fix it (it goes to CP-M3a).
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test --test-concurrency=3 packages/layers/test/m3a-sweep-*.test.ts`
  (one run, timeout 5 h, output to a file) reports zero violations for every §7.3 preset; the gallery
  index lists 6 presets × 6 seeds; the M2 hash comparison is reported.
Out of scope: fixing visual issues (they become cards after CP-M3a).

**Step 13a — Remove planned lot overlaps (INV-L1).**  model: sonnet · parallel-ok: no · depends: Step 13
Goal: no planned lot overlaps another planned lot on any §7.3 preset.
State at dispatch (20-seed sweep at 5e5eea0): INV-L1 "lot planned.0.X overlaps lot planned.0.Y" on
  haussmann-city s0 s1 s3–s16 s18 (~120 pairs) and grid-port s1–s5 s9 s13 s15 s16 (~9 pairs); no lower-layer
  lot is involved. The other presets are clean of INV-L1.
Read: §6.5, §6.7, §6.8, C1 (INV-L1 row)
Files: packages/layers/src/planned/lots.ts, packages/layers/src/planned/percees.ts, packages/layers/src/planned/crossings.ts, packages/layers/src/planned/strategy.ts
Do:
- On haussmann-city s0 and grid-port s1, find which producers emit the overlapping pairs (perimeter,
  percée margin/copied, bridge-corridor, re-grow, landmark) and fix the cause; don't loosen INV-L1.
- Commit when both seeds are clean; then check one more failing seed of each.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/m3a-sweep-grid-port.test.ts` and
  `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/m3a-sweep-haussmann-city.test.ts` (one run each,
  concurrently, output to files) report no INV-L1; report any other violations without fixing them.
Out of scope: the other invariants (Step 13b).

**Step 13b — Fix the remaining sweep violations.**  model: sonnet · parallel-ok: no · depends: Step 13a
Goal: every §7.3 preset sweeps with zero violations over 20 seeds; the 300k capital run is clean.
State at dispatch (20-seed sweep at 5e5eea0, besides INV-L1):
  INV-07 disconnected street component: ring-city s2 s17, baroque-residenz s11, haussmann-city s1;
  INV-P2 ring covers too little of a demolished wall: ring-city s12, grid-port s14, haussmann-city s13;
  INV-P4 lot overlaps a boulevard corridor: planned-city s8, haussmann-city s8 s17;
  INV-L2 lot outside its block and INV-06 frontage: haussmann-city s11 s12 s13;
  `planCity({P: 300000, year: 1900, capital})` s0: 11 violations (`scripts/measure.ts`).
  `percees.test.ts` haussmann-city s0: margin lot storeys 7, but §6.8 says 5–6 (Step 11's storeys pass
  overwrites percée margins; keep §6.8).
  grid-port s7 s8 s10 s11 s17 s19: `strategy-failed` "organic.streets: town layout: could not be placed after
  8 attempts (last reason: no market site …)" — the M2 town layer finds no market site under this preset's
  coast/frame. If a §7.3-compatible change to the preset's base parameters fixes it, make it; if the cause
  is in M2 code, stop and report (shared code outside M3a).
  Re-checked after Step 13a (3a0d0a6): no INV-L1 left on grid-port s0–s19 or haussmann-city s0–s12; the
  haussmann-city violations on s1 s8 s11 s12 remain.
Read: §6.3, §6.4, §6.5, §6.8, §7.3, §7.4, C1 (the rows of the invariants above)
Files: packages/layers/src/planned/*.ts, packages/layers/src/presets.ts
Do: fix one invariant family at a time on its smallest failing seed; commit after each.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 node --test --test-concurrency=3 packages/layers/test/m3a-sweep-*.test.ts`
  (one run, timeout 5 h, output to a file) reports zero violations, the 300k run reports zero violations, and
  `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/percees.test.ts` passes.
Out of scope: performance; visual issues.

**Step 13c — A demolished wall the ring does not follow (INV-P2, grid-port s14).**  model: sonnet · parallel-ok: no · depends: Step 13b
Goal: grid-port s14 has zero violations; no wall is demolished for a ring that ends up not following it.
State at dispatch (20-seed sweep at aaf7d7c): grid-port s14 "INV-P2: ring covers only 0% of demolished wall
  town.0.wl1" (the only violation; 4339 lots, 255 s per run). The wall-kept rule in `strategy.ts` (the
  "ring cannot follow a town wall; it stays" branch) measures coverage on the offset runs before the ring
  edges are built; when `runs` is empty it treats coverage as unknown and demolishes. The final ring edges
  that INV-P2 measures evidently differ for wl1. baroque-residenz s0–s19 and grid-port s0–s19 (apart from
  the M2 "no market site" refusals on s7 s8 s10 s11 s17 s19, which are out of scope) are otherwise clean.
  A full model dump of s14 is at the path given in the dispatch ({violations, model}); a run takes 255 s,
  longer than an agent's foreground limit, so diagnose from the dump and from code; the orchestrator
  re-runs s14 and the sweeps after your commit.
Read: §6.3, §6.4, C1 (INV-P2 row)
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts (read only — don't
  loosen INV-P2)
Do: decide wall-kept against the same ring geometry INV-P2 later measures (or re-check after the ring edges
  are final and restore an uncovered wall with its gates); a wall with no ring run near it stays. Commit;
  `npm run detlint`; run grid-port s0 and baroque-residenz s0 (each under 150 s) to show nothing else moved.
Done-check: orchestrator-run `node scripts/probe.ts grid-port s14` (from packages/layers) reports 0 violations.
Out of scope: the M2 market-site refusals; performance.

**CP-M3a — Gallery review.** After Step 13. The orchestrator puts `spikes/M3a/gallery/index.html`,
the performance numbers and the agents' open questions to Alexey. Nothing after this line starts
until he answers; his feedback becomes an amendment and fix cards.

Cards 14–19 come from Amendment 1 (CP-M3a). Seed times at dispatch (sweep at dfaf3dc): open-town-1900
22–70 s, baroque-residenz 45–145 s, planned-city 81–229 s, ring-city 98–261 s, grid-port 3–5 min,
haussmann-city 4.5–14 min; 300k capital 193 s, 2.7 GB, 16 005 lots. A step agent's foreground command
is cut at about 150 s: run only seeds that fit, and leave longer runs (sweeps, haussmann-city, 300k,
M2 hash checks) to the orchestrator, who runs them after your commit and reports back.

**Step 14 — Make generation fast enough to sweep.**  model: opus · parallel-ok: yes (with Step 15) · depends: CP-M3a
Goal: §13 performance targets, including the ≤ 2 h full sweep; output unchanged where possible.
Read: §13, §5, §6.2, §6.4, §6.5, §9b
Files: packages/layers/src/planned/*.ts, packages/layers/src/shared/*.ts (shared code: M2 hashes must not change), packages/layers/scripts/measure.ts
Do:
- Profile (`node --cpu-prof`) open-town-1900 s0 and ring-city s4 (each < 150 s); find the hot
  paths (lot cutting, polygon clipping, planarizing, spatial queries, re-grow attempts) and fix the
  biggest first. Pure speed-ups must keep each preset's output hash identical: record the sha256 of
  `generate()` for open-town-1900 s0–s2 and baroque-residenz s0 before you start and compare after
  each commit.
- Output-changing speed-ups are allowed only for the re-grow loop (haussmann-city needs 4 attempts:
  a better first estimate of `A_t` from the measured net share). List them separately in the
  hand-back.
- Explain the 300k lot count (16 005 lots for P 300 000; haussmann-city at P 250 000 has ~15 600):
  report core vs planned lots, base-lot equivalents and gross density from one run at P 60 000
  (`planCity`, year 1900, capital) — fix it if it breaks §8.2, otherwise report.
- Commit after each speed-up; `npm run detlint`.
Done-check: your hand-back gives before/after times for open-town-1900 s0 and ring-city s4 and the
  hash comparison; the orchestrator then measures ring-city (median of 3), the 300k run and the full
  sweep against §13, and runs the M2 hash check (12 presets × s0–s4 against a67e0fe).
Out of scope: changing any §6 rule; Step 15's rendering.

**Step 14b — Finish Step 14.**  model: opus · parallel-ok: no · depends: Step 14
Goal: as Step 14 (§13 targets, the ≤ 2 h sweep), for what Step 14 did not reach before its turn limit.
State at dispatch: Step 14 committed three output-identical speed-ups (29521bc PolyIndex for large
  polygons and a plain slope grid; 9bcfd80 clipper calls skipped when the answer is known; 5a31b9e
  bbox-filtered simplicity test). Orchestrator check at 5a31b9e (two runs in parallel, so times are
  noisy): 67 hashes identical to a3c14c9 (12 M2 presets × s0–s4, open-town-1900 s0–s2,
  baroque-residenz s0, ring-city s0 s1 s4). Times before → after: open-town-1900 s0–s2 36/56/29 →
  14/19/10 s; baroque-residenz s0 110 → 60 s; ring-city s4/s0/s1 145/179/225 → 76/115/165 s
  (target median 60 s); M2 `city` and `ward-city` unchanged (33–108 s). Not done: the re-grow
  estimate, the 300k lot-count report, the progress entry. Dev scripts left by Step 14:
  `scripts/hash.ts <preset> <seed>…` (hash, violations, time; `BW_DEADLINE_S` stops a run so
  `--cpu-prof` still writes) and the uncommitted `scripts/cachetown.ts` (town layer cached on disk,
  so a slow preset's planned layer can be profiled alone) — commit it if you use it.
Read: §13, §5, §6.2, §6.4, §6.5, §9b
Files: as Step 14
Do: Step 14's bullets that remain, ring-city first (profile ring-city s4 and s0 through cachetown);
  write the Step 14 + 14b progress entry before your last long batch.
Done-check: as Step 14.
Out of scope: as Step 14.

**Step 15 — Make the debug map readable.**  model: sonnet · parallel-ok: yes (with Step 14) · depends: CP-M3a
Goal: the debug SVG and gallery meet FR-32 (Amendment 1).
Read: FR-32, §8.1
Files: packages/layers/scripts/debug-svg.ts, packages/layers/scripts/gallery.ts
Do:
- Crop to the built extent + 5%; legend in a panel outside the map; distinct colour/stroke per street
  class and per landmark type; landmarks as dots, no names on the map; district outlines distinct
  from lot fills. The M2 gallery uses the same script: keep it working.
- Check one rendering by eye: `rsvg-convert -w 1200` of open-town-1900 s0 and baroque-residenz s0
  (`node scripts/gallery.ts --set m3a --presets open-town-1900,baroque-residenz --seeds 1 --no-index`).
Done-check: both PNGs show the whole town, the legend beside or below it, and no text labels on the
  map; report the PNG paths.
Out of scope: generation code; re-rendering the full gallery (orchestrator).

**Step 16 — Set the preset populations to the planner's split.**  model: sonnet · parallel-ok: yes (with Step 20) · depends: Step 14b
Goal: every §7.3 preset equals `planCity` with its stated values, populations and eras included.
Read: §7.3, §7.2
Files: packages/layers/src/presets.ts, packages/layers/test/m3a-preset-equiv.test.ts, packages/layers/test/m3a-sweep*.ts
Do: set the town/planned populations and planned era per §7.3; make the equivalence test assert
  populations and eras equal, and add `baroque-residenz` to it (`planned: "force"`).
- Sweep sharding (orchestrator request, Step 14b times: haussmann-city ~300–360 s per seed, so its one
  file alone takes ~2 h): split each `m3a-sweep-<preset>.test.ts` into `…-a` (even seeds) and `…-b`
  (odd seeds) sharing the helper, so `--test-concurrency=3` runs a slow preset's halves in parallel.
Done-check: `node --test packages/layers/test/m3a-preset-equiv.test.ts` passes for all 5 fixed presets;
  `BURGWRIGHT_SWEEP_SEEDS=2 node --test packages/layers/test/m3a-sweep-open-town-1900-*.test.ts` runs s0 and s1, one per file.
Out of scope: re-tuning anything the new populations expose (report it).

**Step 17 — Every planned street serves houses (INV-P5).**  model: sonnet · parallel-ok: no · depends: Step 16
Goal: no planned street or lane leads nowhere; pruning ends near the target.
Read: §6.5, §6.2 step 4, §7.4 (INV-P5), C1 (INV-06, INV-07 rows)
Files: packages/layers/src/planned/invariants.ts, packages/layers/src/planned/lots.ts, packages/layers/src/planned/strategy.ts, packages/layers/test/planned-lots.test.ts
Do:
- Register INV-P5. On open-town-1900 s0–s5 (Alexey: streets and lanes lead nowhere or serve one house;
  s5 "mostly correct") find whether the edges are planned or kept lower edges, and whether the lots
  beside them lack buildings (a derivation gap) or are absent; fix the cause.
- grid-port s17 (generates since M2 Step 20, 61108b1): 5 × INV-06 "lot planned.0.lk2…lk6 does not
  front its street edge planned.0.seet" (111 s per run; the orchestrator re-runs it after your commit).
- Served-street removal per §6.5 after lots and landmarks; pruning stops at ≤ target + 2%.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/m3a-sweep-open-town-1900-*.test.ts`
  passes with zero violations including INV-P5; the orchestrator runs the other presets.
Out of scope: shape of `E` (Step 19).

**Step 17b — INV-P5 on the other presets.**  model: sonnet · parallel-ok: no · depends: Step 18b
Goal: INV-P5 holds on every §7.3 preset, not only open-town-1900.
State at dispatch (4-seed sweep started at 87d32de, Step 18 landed mid-run): 68 INV-P5 violations, e.g.
  planned-city s0 "planned street planned.0.sedx … sedy, see1, see2 is fronted by no lot with a
  building and no landmark lot", s1 lanes sef8 sef9 sefe seff + street sefa, s2 seez sef0 sef1 sef3
  sef5 sef7, s3 (2); haussmann-city s1 se2 se3 se4 se5, s2 se6g, s3 se7 se18i; grid-port s0 (1), s2 (4),
  s3 (4); ring-city s3 (1). baroque-residenz s0–s3 and ring-city s0–s2 clean.
  Orchestrator's reading of the dumps at 5a66c7b: every violating edge in planned-city s0/s1, grid-port
  s0, haussmann-city s2 and haussmann-city s5 (se3 se4 se5) is a gate link tagged `{role: "ring",
  link: "gate"}` (strategy.ts emits that tag when the gate is > GATE_JUNCTION_MAX_M − 1 from the ring,
  else `role=gate-link`). The served-street pass exempts `role=ring`; INV-P5 exempts only
  `role=gate-link`, so the two disagree. One genuine case: haussmann-city s5 `planned.0.seup`
  (`{role: "planned", family: "minor"}`). Dumps of planned-city s0/s1, grid-port s0 and
  haussmann-city s5 are given in the dispatch; a planned-city run is ~90–130 s, haussmann ~5 min.
Read: §6.5 (Served streets), §7.4 (INV-P5), §6.3, §6.8
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/invariants.ts, packages/layers/src/planned/tuning.ts
Do: make INV-P5 and the served-street pass use one shared exemption rule: gate links count as
  gate-links whichever tag they carry (`role=gate-link`, or `role=ring` with `link=gate`); other
  `role=ring` edges are boulevards and outside INV-P5's classes. Then find why haussmann-city s5
  `planned.0.seup` survived the pass (from the dump) and fix that cause.
Done-check: `node scripts/probe.ts planned-city s0` and `open-town-1900 s0` (from packages/layers) give
  0 violations; the orchestrator reruns the other failing seeds.
Out of scope: shape of `E` (Step 19).

**Step 18 — Villa quarter, parks of ≥ 2 ha, a church per Neustadt.**  model: sonnet · parallel-ok: no · depends: Step 17
Goal: §6.9 and §6.10 as amended.
Read: §6.9, §6.10, §8.2
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/baroque.ts, packages/layers/test/planned-townscape.test.ts, packages/layers/test/baroque.test.ts
Do: the villa quarter (one contiguous group, 5–10% of planned residential lots, no villas elsewhere);
  parks merge adjacent blocks to ≥ 2 ha or are skipped; ≥ 1 church per planned layer.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=3 node --test packages/layers/test/planned-townscape.test.ts
  packages/layers/test/baroque.test.ts` passes, asserting on open-town-1900 one connected villa
  district holding 5–10% of planned lots, every park ≥ 2 ha, and a church on baroque-residenz.
Out of scope: §6.9 wealth formula.

**Step 18b — A palace for a small baroque Neustadt.**  model: sonnet · parallel-ok: no · depends: Step 18
Goal: every baroque capital gets its `palace` and fan (§6.10), at the planner's split.
State at dispatch: since Step 16 (baroque-residenz planned P 8 000 → 5 600, the planner's split),
  `planFan` in `baroque.ts` finds no site ("no site for the palace fan", WARN) and `baroque.test.ts`
  fails at "one palace" on s0 (also without Step 18's changes).
Read: §6.10, §6.2
Files: packages/layers/src/planned/baroque.ts, packages/layers/src/planned/tuning.ts, packages/layers/test/baroque.test.ts
Do: find why the fan has no site at this size (the far end of `E` too shallow for a 1.5–3 ha palace
  plus forecourt and 3 or 5 rays?) and scale the fan to `E` (shorter rays, 3 rays, palace at the low
  end of its range) rather than skipping it; a capital's Neustadt always gets its palace. Don't change
  §7.2's split.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=2 node --test packages/layers/test/baroque.test.ts` passes (run the
  seeds that fit; ~50 s each) with zero violations, a palace, 3 or 5 fan avenues and a church.
Out of scope: bastions; the villa quarter (baroque has none).

**Step 19 — Shape of the extension area.**  model: opus · parallel-ok: no · depends: Step 17b
Goal: `E` grows in wedges along the avenues and has no enclosed buildable hole (§6.2 step 3).
Read: §6.2, §6.3, §6.4, §6.8
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts
Do:
- From model dumps the orchestrator gives you (haussmann-city s2 and s5, ring-city s0; each run is too
  long for you), explain: haussmann-city s2 reads as "a star surrounded by a ring of boulevard";
  haussmann-city s5 has a large hole near its north; ring-city's `E` is a thin uniform belt. Fix the
  causes per §6.2 step 3 (avenue pull, hole fill).
- Check on open-town-1900 s0 and baroque-residenz s0 (fast) that nothing else broke.
Done-check: the orchestrator regenerates those three seeds: the sector-depth ratio ≥ 2 on ring-city
  s0 and haussmann-city s2, no enclosed dry hole ≥ 2 ha on haussmann-city s5, zero violations.
Out of scope: performance beyond keeping Step 14's gains.

**Step 19a — Finish the shape of `E` from the Step 19 work in progress.**  model: opus · parallel-ok: no · depends: Step 19
Goal: Step 19's uncommitted diff, cleaned, tuned and committed (§6.2 step 3).
Read: §6.2, §6.5
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts, packages/layers/src/geom2/boolean.ts
Do:
- The working tree holds Step 19's diff (copy: `spikes/M3a/step19-wip.patch`, untracked, never commit
  it). Already in it: `clearPinches` before polygonising E; `enclosedHoles` hole fill (also land between
  the ring and `O` that touches the ring line); `shrinkSafe` for `O`; avenue distance only from avenue
  cells outside the ring and `O`; block pruning ordered by `ext.costAt`; additive
  `differenceKeepingHoles` in boolean.ts (touching holes pulled in by 0.2 m instead of dropping the
  piece), used for E's cuts, the `O` hole cut and `region`.
- Remove the debug code (`BW_T`/`BW_AW` env reads, `performance.now`, `console.log`,
  `globalThis.__areaDbg`, the REGION print). Do not cut the big M2 blocks out of `E` (that gave 79
  INV-L2 violations; Step 19b handles them).
- Tune `AREA_AVENUE_WEIGHT` on ring-city s0 (cached town): measured ratio 1.53 at 0.5 with all
  sources; with sources outside only, weight 1 already leaves three sectors at 0–97 m. Aim for sector
  ratio 2–4 with every non-water sector ≥ 100 m deep [VERIFY].
- Check haussmann-city s5 with the cached-town driver for enclosed dry holes ≥ 2 ha.
- detlint; open-town-1900 s0 and baroque-residenz s0 at zero violations.
Done-check: `npm run detlint` clean; the orchestrator regenerates ring-city s0, haussmann-city s2 and
  s5: zero violations, ring-city ratio ≥ 2, no `booleanStats.dropped` piece in the planned layer.
Out of scope: the land inside big kept M2 blocks (Step 19b); changing `fromPc`'s default.

**Step 19b — Infill of empty town blocks.**  model: opus · parallel-ok: no · depends: Step 19a
Goal: large empty interiors of kept town blocks become part of `E` (§6.2 step 4 Infill); a planned
layer far below target warns (§6.5).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/tuning.ts
Do:
- Implement Infill per §6.2 step 4: eligible blocks, demolition (reason `planned-infill`), re-emitted
  lot copies tagged `from`, interior pieces ≥ 2 ha joined to `E` before growth is measured against
  `A_t`; the copies must satisfy INV-L1 and INV-L2 against the planned blocks of §6.5.
- The < 50% WARN of §6.5.
- Work on haussmann-city s5 with the cached-town driver (`scratchpad/dbg/drive.ts`, `hcheck19a.ts`):
  after Step 19a, land is still empty inside the town south of the river (the middle of the southern
  core) and in a band north of the core, inside the ring. Find which kept blocks hold it and infill
  them. Check open-town-1900 s0 and baroque-residenz s0 at zero violations.
Done-check: `npm run detlint` clean; the orchestrator regenerates haussmann-city s2 and s5: zero
  violations, planned residential lots within ±10% of target, no WARN of §6.5, the s5 voids built.
Out of scope: the polygon boolean's default piece handling (CP-M3a2 question).

**Step 19c — Infill also of blocks that hold a landmark.**  model: sonnet · parallel-ok: no · depends: Step 19b
Goal: §6.2 step 4 Infill no longer excludes blocks that hold a landmark lot.
Read: §6.2, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts
Do:
- Drop the landmark exclusion of Step 19b. The landmark lot is not demolished or re-emitted; it keeps
  its lower block reference; planned blocks and copies keep clear of it (it plus 5 m is a hole in `E`).
- Use the cached-town driver (scratchpad `dbg/drive.ts`, `dbg/hcheck19a.ts`) on haussmann-city s5
  (kept-for-landmark interiors at 619ef03: town.0.b1 3.0 ha, b1x 1.8, b3 2.6, b4 6.4, b5 4.8) and s2.
  Run open-town-1900 s0 and baroque-residenz s0 (they gain infill: b1 12.9 ha / b1 8.8 ha).
Done-check: `npm run detlint` clean; zero violations on all four runs; the orchestrator regenerates
  haussmann-city s5: the interiors above are built, planned lots within ±10% of target.
Out of scope: the polygon boolean's default piece handling.

**Step 19d — Infill copies keep INV-L2; infill cost.**  model: opus · parallel-ok: no · depends: Step 19c
Goal: zero INV-L2 with Infill on haussmann-city s2 and s5, and no large slowdown from Infill (§6.2 step 4).
Read: §6.2, §6.5, §7.4, §13
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/planned/area.ts
Do:
- At 0b067ef the orchestrator's full runs give: haussmann-city s2 32 INV-L2 (30 "lot planned.0.l… lies
  outside its block planned.0.b9 / b9a", 2 block overlaps), 414 s (168 s at 6c676ba); s5 2 INV-L2
  ("block planned.0.b4 overlaps block planned.0.b4i / b4j"), 231 s; ring-city s0 0, 83 s. Dumps are given
  to you. Find the cause from the dumps (blocks b9/ba on s2 and b4/b4i/b4j on s5: which come from
  fillBlocks, which hold infill copies) and fix it.
- Find what made s2 2.5× slower (the `exclude` cut in fillBlocks is a suspect) and bring it back near
  the 6c676ba time.
Done-check: `npm run detlint` clean; open-town-1900 s0 and baroque-residenz s0 zero violations; the
  orchestrator regenerates haussmann-city s2, s5 and ring-city s0: zero violations, s2 ≤ 200 s.
Out of scope: the polygon boolean's default piece handling.

**Step 19e — Last infill block overlap.**  model: opus · parallel-ok: no · depends: Step 19d
Goal: zero INV-L2 on haussmann-city s5 (§6.2 step 4, §7.4).
Read: §6.2, §7.4
Files: packages/layers/src/planned/strategy.ts, packages/layers/src/planned/area.ts
Do:
- At 141679d the orchestrator's full run of haussmann-city s5 gives one INV-L2: "block planned.0.b4v
  overlaps block planned.0.b59" (dump given). haussmann-city s2 and ring-city s0 are clean. Find which
  of the two is a copy block and why the 0.15 m subtraction of Step 19d missed it; fix it.
- Seeds are strings: the gallery seeds are "s0", "s2", "s5", not "0", "2", "5". A cached-town run
  must use the same seed string, or it checks a different town.
Done-check: `npm run detlint` clean; a cached-town run of haussmann-city "s5" has zero violations;
  open-town-1900 s0 and baroque-residenz s0 zero violations.
Out of scope: geom2 `intersectConvex` holes (CP-M3a2 question).

**Step 19f — A per-seed time limit and timings in the sweeps.**  model: sonnet · parallel-ok: yes (with Step 19g) · depends: Step 19e
Goal: a sweep seed that runs too long fails as "timeout after N s" instead of hanging the run, and every
  seed's time is reported against a budget (§13).
Read: §7.4, §13
Files: packages/layers/test/m3a-sweep.ts, packages/layers/test/sweep.ts (only if a shared helper belongs there)
Do:
- At b210e2c a CP-M3a2 sweep shard (ring-city odd seeds) ran 1 h 47 min at 100% CPU before it was
  killed: ring-city s5 never finishes (Step 19g fixes that). `generate` is synchronous, so node:test's
  own `timeout` cannot interrupt it. Run each seed in a `worker_threads` Worker and `terminate()` it at
  the limit; the test then fails with `${preset} ${seed}: timeout after N s`. (A cooperative `signal`
  deadline alone is not enough: a hang inside a loop that never checks it is exactly the case.)
- Per-preset budget in seconds (typical solo time per seed at b210e2c, rounded up): open-town-1900 60,
  baroque-residenz 120, grid-port 180, planned-city 180, ring-city 180, haussmann-city 300 [VERIFY].
  Limit = 3 × budget; `BURGWRIGHT_SWEEP_TIMEOUT_S` overrides the limit for every preset (for tests of
  the harness itself).
- Keep the per-seed line, and add the budget: `${preset} ${seed}: N lots, V violations, T s (budget B s)`,
  with ` OVER BUDGET` appended when T > B. Over budget is not a failure.
- Generation output must be unchanged (same hashes); only the harness changes.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=2 node --test test/m3a-sweep-open-town-1900-a.test.ts` passes with the
  budget lines; `BURGWRIGHT_SWEEP_SEEDS=1 BURGWRIGHT_SWEEP_TIMEOUT_S=3 node --test
  test/m3a-sweep-baroque-residenz-a.test.ts` fails in ≈ 3 s with "timeout after 3 s" and the process exits;
  `npm run detlint` clean. The orchestrator checks ring-city s5 against the real limit.
Out of scope: anything under packages/*/src.

**Step 19g — ring-city s5 never finishes.**  model: opus · parallel-ok: yes (with Step 19f) · depends: Step 19e
Goal: ring-city s5 generates within its sweep budget (180 s, Step 19f) with zero violations (§7.4, §13).
Read: §6.2, §6.5, §7.4, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/geom2/ (only the function that loops)
Do:
- At b210e2c, `timeout 600 node scripts/hash.ts ring-city s5` (in packages/layers) is killed at 600 s;
  the other odd ring-city seeds finish in 97–172 s with 0 violations (s1 105 s, s3 97 s, s7 159 s).
  The infill work (Steps 19b–19e) is the likely origin; it was never swept.
- Find where it loops without your tool's time limit: `BW_DEADLINE_S=120 BW_LOG=2 node scripts/hash.ts
  ring-city s5` (cooperative stop; the log shows the last stage reached), and `node --cpu-prof` with the
  same deadline for the hot function. If the loop never checks the deadline, use `timeout 140` and the
  log instead. Fix the cause (a loop with no progress bound, a geometry case that never converges), not
  the symptom; if a loop needs a bound, also log a WARN naming the entity when it is hit.
- Check that ring-city s1 and s3 keep their hashes (above: s1 e64817467bb30f1c, s3 9d9df743f18e8f58) or,
  if they change, that they still have 0 violations; say which in your report.
Done-check: `npm run detlint` clean; `timeout 140 node scripts/hash.ts ring-city s5` prints 0v in under
  140 s (if it needs longer, report the time and hand the run to the orchestrator); `node scripts/hash.ts
  open-town-1900 s0 s1` 0v. Hand the 20-seed sweeps to the orchestrator (they exceed your limit).
Out of scope: the planned-city and baroque violations (Step 19h); general speed (Step 19i).

**Step 19h — planned-city, baroque-residenz and haussmann-city violations after Infill.**  model: opus · parallel-ok: no · depends: Step 19g
Goal: zero violations on all 20 seeds of planned-city, baroque-residenz and haussmann-city (§7.4).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- At b210e2c the 20-seed sweep gives planned-city 10/20 failing: s0 324, s2 129, s7 54, s11 160,
  s13 67, s14 1, s16 109, s17 35, s18 128, s19 66 violations (mostly INV-L2 block overlaps, some lots
  outside their block, one INV-P4); baroque-residenz s6 and s7 one each (INV-C1 "street edge
  planned.0.seg crosses wall town.0.wl1 away from its gates", INV-P4 "lot town.0.l2ka overlaps the
  corridor of avenue planned.0.see"); haussmann-city 18/20: s1 ≈ 49 INV-L1 lot overlaps and 8 INV-L2
  block overlaps, s11 one INV-P4 and one INV-P5 (each haussmann seed > 190 s: dumps only). The
  orchestrator gives you dumps of planned-city s0, s2, s14, baroque-residenz s6, s7 and haussmann-city
  s1, s11 (`{violations, model}`, from `scripts/dump.ts`). Group the violations by
  cause first; expect two or three causes, not one per seed.
- Work on the fastest failing seeds (planned-city s17, s19, s7 ≈ 75–85 s; baroque s6, s7 ≈ 60 s).
Done-check: `npm run detlint` clean; `node scripts/hash.ts planned-city s17 s19` and
  `node scripts/hash.ts baroque-residenz s6 s7` 0v; open-town-1900 s0 s1 0v. The orchestrator runs the
  full sweeps of every planned preset before accepting the card.
Out of scope: speed (Step 19i); the polygon boolean's default piece handling.

**Step 19h2 — Finish Step 19h.**  model: opus · parallel-ok: no · depends: Step 19h
Goal: as Step 19h: zero violations on the failing seeds of planned-city, baroque-residenz and
  haussmann-city (§7.4).
Read: §6.2, §6.5, §7.4
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- Step 19h (4ce2cdd; its progress entry lists causes A–D and their fixes) left: planned-city s7 1 INV-L2
  (copy lot l2mu sticks out of copy block b2; cause D's fix is unverified: `node scripts/cachetown.ts
  planned-city s7`, town cached in /tmp/bw-town-cache); haussmann-city s11 1 INV-P5 on `planned.0.se8e`
  ("Mill Street", replaces `town.0.se202`), not investigated (19h's guess: the served-street pass
  deletes lots whose frontage it removed after testing which streets are served); haussmann-city s1
  (≈ 49 INV-L1, 8 INV-L2 at b210e2c; probably cause A, unchecked). Dumps at b210e2c in
  `~/.cache/burgwright-runs/dumps/`; untracked `scripts/x19h-cache.ts` is cachetown plus
  `BW_DUMP=<file>` writing `{violations, model}`.
- Haussmann seeds take > 400 s in full; use the cached-town drivers (planned layer only) for them.
Done-check: `npm run detlint` clean; cached-town runs 0v on planned-city s7, s0, s2, s14, haussmann-city
  s1, s11; `node scripts/hash.ts open-town-1900 s0 s1` 0v. The orchestrator runs the full sweeps of every
  planned preset before accepting.
Out of scope: speed (Step 19i); the polygon boolean's default piece handling and `toPc`'s despike
  threshold (CP-M3a2 questions).

**Step 19i — Undo the Step 19h slowdown; back to pre-Infill speed.**  model: opus · parallel-ok: no · depends: Step 19h2
Goal: every preset's seeds back within their sweep budgets (Step 19f), first by removing the 3.6×
  slowdown that Steps 19h/19h2 added (§13).
Read: §6.2, §6.5, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts
Do:
- Solo, `node scripts/hash.ts ring-city s2`: d224e53 (after Step 19g) 38.3 s (cpu 48.3 s), 0v; 866d3b9
  (after Step 19h2) 137.4 s (cpu 159.7 s), 0v. The sweep at 866d3b9 (4 processes on 4 cores) gives
  ring-city 324–408 s, planned-city 360–413 s, grid-port 457–507 s per seed, and every haussmann-city
  seed hits the 900 s limit. No seed that finished had a violation.
- Find which change does it: Step 19h (4ce2cdd: disjoint E pieces at the end of area.ts, per-piece
  clipping, fan ray shortening, percée lot re-check) or Step 19h2 (acdca89: `holesBySpike`, the served
  pass deriving buildings for lower lots). Compare with `git stash`/`git show` on ring-city s2 and
  `node --cpu-prof` (`BW_DEADLINE_S=130`). Make the slow part cheap (spatial index, bbox prefilter,
  doing it once instead of per attempt) without changing what is generated where you can; if a hash
  must change, say why.
- Then, if there is room, the pre-Infill gap: planned-city seeds took 56–71 s before Infill
  (Step 14) and 73–175 s at b210e2c.
Done-check: `npm run detlint` clean; solo `node scripts/hash.ts ring-city s2` ≤ 45 s with 0v;
  `node scripts/hash.ts planned-city s17` and `open-town-1900 s0 s1` 0v, times reported. The
  orchestrator runs the full sweeps before accepting the card.
Out of scope: changing what is generated, beyond what a speed fix forces.

**Step 19j — haussmann-city s18 exceeds the sweep limit.**  model: opus · parallel-ok: no · depends: Step 19i
Goal: haussmann-city s18 generates within its sweep budget (300 s) with zero violations; s10 and s11
  back under budget if the same cause slows them (§7.4, §13).
Read: §6.2, §6.5, §6.8, §13
Files: packages/layers/src/planned/area.ts, packages/layers/src/planned/strategy.ts, packages/layers/src/planned/lots.ts, packages/layers/src/geom2/ (only a function that loops)
Do:
- Sweep at 8216fe9 (one preset at a time, 2 processes): every other preset 20/20 within budget;
  haussmann-city 19/20 with 0v, s18 "timeout after 900 s", s10 405 s, s11 301 s, the other seeds
  110–241 s.
- A full s18 run exceeds your tool limit. Build the cached town once (`scripts/x19h-cache.ts` /
  `cachetown.ts`, town for "s18"), then run the planned layer with `BW_DEADLINE_S=120 BW_LOG=2` (last
  stage reached) and `node --cpu-prof`; if it never checks the deadline, `timeout 140` and the log.
  Step 19g's case (polygon-clipping looping without throwing on near-coincident edges) is one
  candidate; another is an attempt loop that never converges. Fix the cause; if a loop needs a bound,
  log a WARN naming the entity when it is hit.
Done-check: `npm run detlint` clean; cached-town haussmann-city s18 0v with its planned-layer time
  reported; `node scripts/hash.ts ring-city s2` and `open-town-1900 s0 s1` keep their hashes
  (5026e94f81ae5b69, ca9bb53146442fa3, fe33c4e13b9e7d0a) or report why not. The orchestrator runs the
  full sweeps before accepting.
Out of scope: the polygon boolean's default piece handling and `toPc`'s despike threshold.

**Step 20 — Finer market search when the first finds none.** M2 amendment 11, card in
`M2-water-organic-village.md` §10; dispatched by the orchestrator alongside Step 16.

**CP-M3a2 — Second gallery review.** After Steps 14–20: the orchestrator runs the full sweep and the
M2 hash check, re-renders the gallery, and puts it and the §13 numbers to Alexey.

**Step 21 — Baroque Neustadt on one side, always with its palace.**  model: opus · parallel-ok: yes (with M2 Step 21) · depends: — [Amendment 3]
Goal: every baroque-residenz seed has its Neustadt on one side of the town with a palace and fan; INV-P7 registered.
Read: §6.10, §6.2, §6.9 (palace row), §7.4, §9b
Files: packages/layers/src/planned/{baroque,area,strategy,tuning}.ts, packages/layers/src/invariants/ (INV-P7), packages/layers/test/baroque.test.ts
Do:
- baroque-residenz s3 (gallery): no palace, no fan, `E` spread around the wall, 75% of planned lot area `yard`. Find why (fan site search, growth seeding from the gate road, Step 19a hole fill or Infill adding land on other sides) and fix per §6.10.
- Register INV-P7; tag fan avenues `role=fan`.
- baroque.test.ts: s0–s5 at least (the seeds that fit; s3 included), asserting palace, fan, sector.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` passes with 0 violations; report the 20-seed command for the orchestrator.
Out of scope: block dimensions and fill (Step 24); other presets.

**Step 21a — baroque-residenz s8, s15: planned block overlaps the town.**  model: opus · parallel-ok: yes (with M2 Step 21a) · depends: Step 21
Goal: zero violations on all 20 baroque-residenz seeds.
Read: §6.10, §6.2, §7.4
Files: packages/layers/src/planned/{baroque,area,strategy}.ts, packages/layers/test/baroque.test.ts
Do:
- The orchestrator's 20-seed run at ceef58f fails two seeds with INV-L2: s8 "block planned.0.b1b overlaps block town.0.b1", s15 "block planned.0.b15 overlaps block town.0.b1" (m3a-sweep and baroque.test.ts agree on s8). s0–s5 pass. First check whether s8 also fails at `1fc03f0^` (before Step 21); then find why the one-sided growth (or the retry over sides) lets a planned block cover town land, and fix it.
- Seeds are strings ("s8").
Done-check: detlint rc 0; `hash.ts baroque-residenz s8 s15` 0 violations; `BURGWRIGHT_SWEEP_SEEDS=6 node --test packages/layers/test/baroque.test.ts` passes; report the 20-seed command for the orchestrator.
Out of scope: block dimensions and fill (Step 24); other presets.

**Step 21b — planned-area and planned-lots tests fail.**  model: sonnet · parallel-ok: no · depends: Steps 21a, M2 Step 21a
Goal: `planned-area.test.ts` and `planned-lots.test.ts` pass at 20 seeds, with each failing assertion either fixed in the code or brought in line with this doc (no loosening without a § that allows it).
Read: §6.2, §6.4, §7.4, §9b
Files: packages/layers/test/{planned-area,planned-lots}.test.ts; packages/layers/src/planned/ only if the code is wrong
Do:
- The orchestrator's 20-seed run at bb2884f (same result on Node 22 and Bun) fails:
  planned-area: "E over ring-city lower layers" and "E over open-town-1900 lower layers": `E outside O`;
  planned-lots: "ring-city s10: 11 of 307 planned streets serve no lot (INV-P5 …)", "open-town-1900 s0: 413 perimeter lots vs target 481 (±10%)", "≥ 1 demolished suburb lot over the seeds" (0.34 ms: likely nothing generated to check).
  The m3a sweeps of all six presets pass 20/20 at the same commit.
- First find, per failing assertion, the commit where it started failing (`git bisect` in a temporary worktree outside the repo, every run under `timeout`, 3 seeds where that reproduces it). Then decide by the doc: if a folded amendment (e.g. Infill of town blocks, §6.2) made the old assertion wrong, update the test to the doc's current rule and cite the §; if the code breaks the doc, fix the code.
- Seeds are strings ("s10").
Done-check: detlint rc 0 if src changed; `BURGWRIGHT_SWEEP_SEEDS=20 node --test packages/layers/test/planned-area.test.ts packages/layers/test/planned-lots.test.ts` passes (planned-lots took ~20 min; use `timeout 2400`); if src changed, `hash.ts` of every M3a preset at s0 listed before/after.
Out of scope: other test files; Step 24 block sizes.

**Step 21c — open-town-1900 s1: villa quarter split in two.**  model: sonnet · parallel-ok: no · depends: Step 21b
Goal: `planned-townscape.test.ts` passes at 20 seeds; the villa quarter stays one contiguous group (§6.9).
Read: §6.9 (Villa quarter), §6.2, §6.4
Files: packages/layers/src/planned/ (the villa-quarter selection, likely strategy.ts or a townscape module); the test only if it contradicts §6.9
Do:
- The orchestrator's 20-seed run at 90fb394 (Bun; Node gives the same output) fails "open-town-1900: one villa quarter, parks >= 2 ha, a church" with "s1: one connected villa district". Step 21b (b1a344d) made open-town-1900 re-grow on the final lot count, which changes its output; first confirm s1 passes at `b1a344d^` (temporary worktree outside the repo, under `timeout`).
- Find why the chosen group is not one contiguous set of whole blocks (a later re-grow or townscape pass splitting it, landmarks or parks cutting through it, or adjacency computed before the final blocks) and fix it per §6.9.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-townscape.test.ts` passes; `hash.ts` of every M3a preset at s0 before/after (only open-town-1900 and other villa presets may change, each explained).
Out of scope: the open-town-1900 lot-count band (parked for CP-M3a3).

**Step 21d — open-town-1900 lot count off the band's lower edge.**  model: sonnet · parallel-ok: no · depends: Step 21c, M2 Step 22a
Goal: §6.4's lot rule (±10% of the size-model target, §8.2) holds for open-town-1900 at 20 seeds with margin: no seed below −7%; the other planned presets stay in band.
Read: §6.4 (Pruning), §8.2, §9b
Files: packages/layers/src/planned/{tuning,strategy}.ts (re-grow), packages/layers/test/planned-lots.test.ts (only if it contradicts §6.4), DECISIONS.md
Do:
- The orchestrator's 20-seed run at 46ebb75 (after M2 Step 22) fails planned-lots with "open-town-1900 s14: 427 perimeter lots vs target 481 (±10%)". At 90fb394 the 20-seed error was −10.0% … +0.2%, 14 of 20 below −5%: the re-grow aims at target·(1 + REGROW_AIM) but ends at the band's lower edge.
- Tabulate final count / target for open-town-1900 s0–s19 first (one script, cached towns allowed). Find why the re-grow stops short (REGROW_AIM too low, re-grow cap, E cannot grow further, or parks/landmarks/served-street removal taking lots after the last re-grow) and fix that cause; tune constants only if the cause is the aim.
- Same table for the other planned presets at s0–s4 to check none is pushed above +10%.
Done-check: detlint rc 0; the table before/after in the progress entry; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3600 node --test packages/layers/test/planned-lots.test.ts` passes; `hash.ts` of every M3a preset at s0 before/after (each change explained). Other 20-seed sweeps: orchestrator.
Out of scope: M2's town lot band (M2 Step 22a); holesBySpike (Step 23).

**Step 21e — ring-city s13: planned street crosses the town wall away from its gates.**  model: opus · parallel-ok: no · depends: Step 21d, M2 Step 22b
Goal: ring-city s13 has zero violations (§7.4, C5 INV-C1) and the other ring-city seeds stay clean.
Read: §6.2, §6.3, §6.4, C4, C5 (INV-C1 row)
Files: packages/layers/src/planned/ (whichever of network.ts, ring.ts, streamlines.ts, area.ts produces the edge), DECISIONS.md
Do:
- The orchestrator's 20-seed run at 238860b (Bun) fails five files (m3a-sweep-ring-city-b, planned-lots, planned-network, planned-ring, planned-townscape) on one violation: "INV-C1: street edge planned.0.set7 crosses wall town.0.wl1 away from its gates". It appeared after M2 Step 22a (0d6ac69, town lots in base-plot equivalents), which changes the town and therefore E; Step 21d found the same hash with and without its own change.
- Find which pass creates or keeps `planned.0.set7` across the wall (a streamline, avenue or ring segment not clipped to E, or a link that should end at a gate) and fix that cause per §6.3/§6.4; don't loosen INV-C1 and don't special-case the seed.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s13 s0 s2` all 0v (s0/s2 hash before/after, changes explained); `BURGWRIGHT_SWEEP_SEEDS=3 timeout 2400 node --test packages/layers/test/planned-ring.test.ts` passes. 20-seed sweeps: orchestrator.
Out of scope: haussmann-city (Steps 21f, 21g); villa quarter (Step 21h).

**Step 21f — haussmann-city s11: two planned lots overlap.**  model: opus · parallel-ok: no · depends: Step 21e
Goal: haussmann-city s11 has zero violations (C5 INV-L1); the other haussmann seeds stay clean.
Read: §6.5, §6.8, C5 (INV-L1 row)
Files: packages/layers/src/planned/ (lots.ts, percees.ts or strategy.ts, whichever makes the pair), DECISIONS.md
Do:
- The 20-seed run at 238860b fails m3a-sweep-haussmann-city-b and percees.test.ts on "INV-L1: lot planned.0.l4ev overlaps lot planned.0.l6h8" (s11, ≈ 130 s per run). Not seen in earlier full sweeps; candidates are M2 Steps 22/22a/22b (despike, town lot band, fixed polygon-clipping) and M3a Step 21d (re-grow/prune).
- Find which pass makes each of the two lots (perimeter fill, percée margin re-lot, infill copy, re-grow) and why the second is not cut against the first; fix that cause. Bisect only if the cause is not readable from the two lots' tags and geometry.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s11 s16 s0` — s11 0v, s0 hash before/after (change explained); s16 is Step 21g's and may still fail. 20-seed sweeps: orchestrator.
Out of scope: s16 INV-P4 (Step 21g) unless it has the same cause, in which case fix both and say so.

**Step 21g — haussmann-city s16: town lot inside an avenue corridor.**  model: opus · parallel-ok: no · depends: Step 21f
Goal: haussmann-city s16 has zero violations (§7.4 INV-P4).
Read: §6.3, §6.8, §7.4 (INV-P4 row)
Files: packages/layers/src/planned/ (percees.ts, corridor.ts or strategy.ts), DECISIONS.md
Do:
- The 20-seed run at 238860b fails m3a-sweep-haussmann-city-a on "INV-P4: lot town.0.l4xx overlaps the corridor of avenue planned.0.se6d" (s16, ≈ 200 s per run). A town lot that survives inside an avenue corridor means the corridor demolition/trim (§6.8) missed it; check first whether Step 21f already fixed it.
- Find why `town.0.l4xx` is neither demolished nor trimmed (corridor polygon vs final edge path, despiked or re-lotted town lot, lot added after the corridor pass) and fix that cause.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s16 s11 s0` all 0v (s0 hash before/after, changes explained). 20-seed sweeps: orchestrator.
Out of scope: ring-city, villa quarter.

**Step 21h — open-town-1900 s1: villa quarter split again.**  model: sonnet · parallel-ok: no · depends: Step 21g
Goal: `planned-townscape.test.ts` "open-town-1900: one villa quarter, parks >= 2 ha, a church" passes at 20 seeds (§6.9).
Read: §6.9 (Villa quarter), §6.4 (Pruning)
Files: packages/layers/src/planned/townscape.ts, packages/layers/src/planned/strategy.ts, DECISIONS.md
Do:
- Step 21c (8e8ca7f) fixed "s1: one connected villa district"; the 20-seed run at 238860b fails it again on s1. Step 21d (a55e2ad) changed re-grow/prune and served-street removal after townscape, so the villa group chosen by `linked()` may lose lots (or a linking block) afterwards. Confirm at `a55e2ad^` vs `a55e2ad` with `hash.ts`/a one-off script first.
- Fix the order or the selection so the group that ends up in the model is one contiguous villa quarter per §6.9 (villa lots chained by gaps ≤ one street width, as the test measures); keep Step 21d's lot band.
Done-check: detlint rc 0; `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-townscape.test.ts` — the open-town-1900 test passes (the ring-city test there depends on Step 21e); `hash.ts` of every villa preset at s0 before/after (each change explained).
Out of scope: lot band tuning beyond keeping Step 21d's result.

**Step 21i — planned-ring test: a town wall may stay standing.**  model: sonnet · parallel-ok: no · depends: Step 21e
Goal: `planned-ring.test.ts` follows §6.3: a town wall that the ring covers < 80% (INV-P2's measure) stays standing with its gates; the test passes at 20 seeds.
Read: §6.3 (Walled town, Amendment 1 sentence), §7.4 (INV-P2 row)
Files: packages/layers/test/planned-ring.test.ts (and an exported cover helper from packages/layers/src/planned/ only if INV-P2's measure is not reachable from the test)
Do:
- The orchestrator's 20-seed run at f93efde fails "ring-city: ring, gate junctions, avenues" only on "s13: town wall demolished": since Step 21e, s13's town wall stays standing because the ring covers < 80% of it (the INV-C1 violation used to fail the seed first). The test asserts every town wall is demolished, which contradicts §6.3.
- Assert instead: each `role=town` wall is either demolished by `planned`, or standing with ring cover < 80% by INV-P2's measure and its gates standing; over the seeds at least one wall is demolished (exercised-kind rule). Count standing walls in the test's log line. Don't change generator code.
Done-check: `BURGWRIGHT_SWEEP_SEEDS=20 timeout 3000 node --test packages/layers/test/planned-ring.test.ts` passes, log shows s13's wall standing with its cover value.
Out of scope: whether s13's ring should cover more of the wall (CP-M3a3).

**Step 21j — haussmann-city: planned margin lots outside their (smaller) town block.**  model: opus · parallel-ok: yes (with M2 Step 23i) · depends: M2 Steps 23g, 23h · fix card 2026-12-01 (M2 Amendment 15)
Goal: haussmann-city has zero INV-L2 / INV-07 violations over 20 seeds.
Read: §0 C4 (FR-32, INV-L3 as M2 Amendment 15 restates them), §6.8, §7.4
Files: packages/layers/src/planned/ (percees.ts, strategy.ts or the margin re-lot code), DECISIONS.md
Do:
- The 20-seed run at da85f1a fails m3a-sweep-haussmann-city on INV-L2 "lot planned.0.X lies outside its block town.0.Y": s4 (l4f6 / b8r), s8 (l4bs / bm0, plus INV-07 "street graph component of 2 node(s) starting at planned.0.sn5i is disconnected"), s13 (l4do / blp), s16 (l4e4 / b1i), s17 (l4ga / b2n); the percées test fails on s4. Since M2 Amendment 15 a town block is the land within reach of its lots, no longer the whole street face, so a percée margin re-lot that assigns a planned lot to a town block can now reach past that block.
- Fix in the planned layer: a margin lot is clipped to its block, or assigned to (or creates) a block that holds it; do not change M2's block rule. Find the cause of the s8 INV-07 too (may be the same pass).
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s4 s8 s13 s16 s17 s0` 0 INV-L2/INV-07 violations (s16's INV-L3 is M2 Step 23i's) (s0 hash before/after, changes explained). 20-seed sweeps: orchestrator.
Out of scope: town-layer INV-L1/L2/L3 (M2 Steps 23g, 23h).

**Step 21k — ring-city s10: planned edge crosses a town edge without a junction.**  model: opus · parallel-ok: yes (with M2 Step 23k) · depends: M2 Step 23j · fix card 2026-12-01
Goal: ring-city has no planned edge crossing a lower edge without a junction, over 20 seeds.
Read: §6.3 (Connection), §6.8, §7.4
Files: packages/layers/src/planned/ (network.ts, crossings.ts, ring.ts or wherever the cause is), DECISIONS.md
Do:
- The full sweep at a404f3f fails planned-lots.test "ring-city s10: planned edge planned.0.seda crosses lower edge town.0.se12a without a junction at -930.7,223.7". (Earlier sweeps stopped at ring-city s0, so this may predate M2 Step 23j; town-layer edges moved in Steps 23g–23j.) Find which pass leaves the crossing and fix it in the planned layer: split both edges at a junction, or keep the planned edge clear. Do not change the town layer.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s10 s0` 0 violations, and the junction check planned-lots.test uses passes on s10 (narrow the test to the seed if possible); 3-seed `m3a-sweep-ring-city-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town-layer INV-L3 (M2 Step 23k); planned-area "E outside O".

**Step 21l — open-town-1900: radial and grid bearings too alike.**  model: opus · parallel-ok: no · depends: M2 Step 23p · fix card 2026-12-02
Goal: open-town-1900's radial planned network differs from its grid network by bearing histogram (L1 ≥ 0.3), as planned-network.test asserts.
Read: §6.4 (styles: grid, radial), §6.3, §7.3
Files: packages/layers/src/planned/ (field.ts, streets.ts, network.ts or wherever the cause is), packages/layers/test/planned-network.test.ts (only to name the seed in the message), DECISIONS.md
Do:
- The full sweep at 70f913e fails planned-network.test "open-town-1900: … radial vs grid bearing histograms differ (L1 0.274)" (needs ≥ 0.3; the test compares style overrides on SEEDS[0]). It passed at 04da1eb; town-layer streets moved in M2 Steps 23j–23o. Find why the radial style's streets align with the grid (field anchored to town edges, radials cut or pruned, grid-like infill dominating) and fix it in the planned layer. Do not lower the threshold or change the town layer.
Done-check: detlint rc 0; planned-network.test at BURGWRIGHT_SWEEP_SEEDS=3 passes with the L1 value in the progress entry; `node scripts/hash.ts open-town-1900 s0 s1 s2` 0 violations; 3-seed `m3a-sweep-open-town-1900-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2 Step 23p); block fill (Step 24).

**Step 21m — Split percees.test into seed shards.**  model: sonnet · parallel-ok: no · depends: Step 21l · fix card 2026-12-02
Goal: percees.test at 20 seeds finishes inside its timeout, as two shards that run in parallel.
Read: §7.4, §7.3 (haussmann-city)
Files: packages/layers/test/percees.test.ts, packages/layers/test/percees-{a,b}.test.ts (new, if a split by file is used), packages/layers/test/m3a-sweep.ts (only to share the seed-shard helper), DECISIONS.md
Do:
- M2 Step 23q measured haussmann-city at 90–150 s per seed (bun); percees.test runs all 20 seeds inside one test() and hits the 50-min (3,000,000 ms) test timeout. Split it like `m3a-sweep-haussmann-city-{a,b}.test.ts`: shard a even seeds, shard b odd seeds, same assertions and same "exercised" counts (each shard asserts at least one percée and margin lots on its seeds). Remove the old single-file test if replaced.
- No generation code changes.
Done-check: detlint rc 0; both shards pass at BURGWRIGHT_SWEEP_SEEDS=3 (one blocking command each, or both in parallel, with timeout). 20-seed run: orchestrator.
Out of scope: speed of generation; haussmann-city results.

**Step 21n — haussmann-city s10, s16: no percée.**  model: opus · parallel-ok: no · depends: M2 Step 23t · fix card 2026-12-02
Goal: every haussmann-city seed cuts at least one percée through the old core, over 20 seeds.
Read: §6.8, §7.3 (haussmann-city), §7.4
Files: packages/layers/src/planned/ (percees.ts and wherever the cause is), packages/layers/src/planned/tuning.ts, DECISIONS.md
Do:
- The full sweep at 75b10a4 fails percees-a on haussmann-city s10 and s16: "no role=percee edge". At 70f913e s10 had 1 percée and 52 margin lots; the town layer changed since (M2 Steps 23p, 23r, and 23s/23t when they land). M2 Step 23q's agent also saw `hash.ts haussmann-city s10` return "refused" at 8ed3235+; check that first and report the refusal reason. Find why no percée route is accepted on these seeds (no candidate, every candidate rejected by a landmark or length rule, …) and fix it in the planned layer so percées are robust to town-layout changes. Do not change the town layer or relax INV-P1.
Done-check: detlint rc 0; `node scripts/hash.ts haussmann-city s10 s16 s4` 0 violations and not refused; percees-a and percees-b at BURGWRIGHT_SWEEP_SEEDS=3 pass, plus a narrowed run of s10 and s16 (one blocking command, timeout); per-seed percée counts in the progress entry. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2); ring-city crossings (Step 21o).

**Step 21o — ring-city s1: planned edge crosses a town edge without a junction.**  model: opus · parallel-ok: no · depends: Step 21n · fix card 2026-12-02
Goal: ring-city has no planned edge crossing a lower edge without a junction, over 20 seeds; planned-lots.test passes in full.
Read: §6.3 (Connection), §6.8, §7.4
Files: packages/layers/src/planned/ (network.ts, crossings.ts, ring.ts or wherever the cause is), DECISIONS.md
Do:
- The full sweep at 75b10a4 fails planned-lots.test "ring-city s1: planned edge planned.0.seo4 crosses lower edge town.0.se15d without a junction at -541.3,721.5". Step 21k fixed the same symptom on s10 (9966ddb: planarize repeats ≤ 4 passes); this one appeared after town edges moved in M2 Steps 23p/23r. Find which pass leaves it and fix it so it is robust, not seed-by-seed (if planarize simply needs more passes, find why it doesn't converge). Do not change the town layer.
- The second planned-lots failure ("≥ 1 demolished suburb lot over the seeds") counts only seeds of tests that completed; confirm it passes once ring-city runs through, and report if it does not.
Done-check: detlint rc 0; `node scripts/hash.ts ring-city s1 s10 s0` 0 violations; planned-lots.test at BURGWRIGHT_SWEEP_SEEDS=3 passes and a narrowed run of ring-city s1 passes its junction check; 3-seed `m3a-sweep-ring-city-a` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2); planned-area "E outside O".

**Step 21p — haussmann-city s7: planned lot in an avenue corridor (INV-P4).**  model: opus · parallel-ok: no · depends: M2 Step 23w · fix card 2026-12-02
Goal: haussmann-city has 0 violations over 20 seeds; no planned lot overlaps a planned street corridor.
Read: §6.5, §6.8, §7.4 (INV-P4)
Files: packages/layers/src/planned/ (lots.ts, percees.ts or wherever the cause is), packages/layers/src/planned/tuning.ts, DECISIONS.md
Do:
- The full sweep at ae9b871 fails m3a-sweep-haussmann-city-b and percees-b on haussmann-city s7: "INV-P4: lot planned.0.l4kb overlaps the corridor of avenue planned.0.se7c". New since 75b10a4; planned-layer changes since: Step 21n (percée wide-search fallback) and Step 21o (lanes treat kept lower streets as barriers, cut back by LANE_WALL_CLEAR_M); the town layer also changed (M2 Steps 23s–23v). Find which pass places or keeps the lot in the corridor (margin re-lotting after a percée, lane cut-back, corridor not subtracted) and fix it there. Do not relax INV-P4.
- Re-measure first at HEAD after M2 Step 23w lands.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts haussmann-city s7 s10 s16` 0 violations; percees-b at BURGWRIGHT_SWEEP_SEEDS=3 plus a narrowed run of s7 pass; 3-seed `m3a-sweep-haussmann-city-b` passes. 20-seed sweeps: orchestrator.
Out of scope: town layer (M2 Step 23w).

**Step 22 — Prefilter sideStreet by bounding box.**  model: sonnet · parallel-ok: yes · depends: — [Amendment 3]
Goal: core `sideStreet()` skips far edges by bbox; identical output, faster derivation for every caller.
Read: §6.6 (last bullet)
Files: packages/core/src/derive/buildings.ts (or the file defining sideStreet), packages/core/test/ (one test)
Do: bbox prefilter (an index built once per model, or a cheap per-call box test); a test that the results equal the unfiltered scan on a generated model.
Done-check: `npm run detlint` rc 0; core tests pass; `hash.ts ring-city s2` and `open-town-1900 s0 s1` hashes unchanged (5026e94f81ae5b69, ca9bb53146442fa3, fe33c4e13b9e7d0a) or, if M2 Step 22+ already landed, unchanged from the HEAD you started at; report times before/after.
Out of scope: Step 19i's strategy.ts stub (keep it).

**Step 23 — Remove holesBySpike.**  model: sonnet · parallel-ok: no · depends: M2 Step 22 [Amendment 3]
Goal: the Step 19h2 hole-ordering workaround is gone now that `toPc` despikes every hole alike (C9).
Read: Section 0 C9
Files: packages/layers/src/planned/strategy.ts, DECISIONS.md
Do: remove `holesBySpike` and its call sites; DECISIONS entry superseding Step 19h2's.
Done-check: detlint rc 0; planned-city s7 (cached town, `scripts/x19h-cache.ts`) 0 violations; `BURGWRIGHT_SWEEP_SEEDS=3` sweeps of planned-city and haussmann-city 0 violations.
Out of scope: anything else in strategy.ts.

**Step 24 — European perimeter blocks, filled.**  model: opus · parallel-ok: no · depends: M2 Steps 23–23b, Steps 21, 23 [Amendment 3] · split 2026-12-03 into 24a–24d (one agent ran out of turns on the whole; its uncommitted WIP is spikes/M3a/step24-wip1.patch)
Goal: planned blocks are large near-square perimeter blocks whose lots reach the centre and whose courts are built per era; INV-L3 and INV-P6 hold; the size model matches.
Read: §6.4 (Separation, block shape invariant), §6.5, §6.6, §6.10 (dimensions), §7.4, §8.2, §6.2 step 2, §13
Files: packages/layers/src/planned/{streets,lots,size,tuning,strategy}.ts, packages/core/src/derive/ (perimeter case), packages/layers/src/invariants/ (INV-P6), packages/layers/test/*.ts, DECISIONS.md
Do:
- INV-L3 checks only M2-strategy blocks since M2 Step 23e2 (DECISIONS.md); extend its scope to the planned layer's blocks here.
- Measure first with `scripts/cover.ts` (M2 Step 23) and a block-shape probe: haussmann-city s2 planned had 13 lot-less blocks (38.5 ha), yard 32 ha, built cover 12%.
- New separations; lots to the medial line; centre yard; merge/drop lot-less blocks; perimeter derivation per §6.6; INV-P6.
- §8.2 households per lot; re-measure `PLANNED_NET_SHARE` so `E`'s area hits `A_t`; lot count ±10%.
- Sweep tests: block shape, built cover, density band.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations, the new assertions pass; `node scripts/gallery.ts --set m3a --presets ring-city,baroque-residenz --seeds 1 --no-index` + one `rsvg-convert -w 1200` look. Full 20-seed sweeps: orchestrator.
Out of scope: diagonals and patchwork (Step 25); old-town lots (M2).

**Step 24a — Planned-block metrics probe; INV-L3 on planned blocks and INV-P6 as checks.**  model: sonnet · parallel-ok: no · depends: Step 23 [Amendment 3] · split from Step 24, 2026-12-03
Goal: one probe reports, per preset and seed, the numbers Steps 24b–24d must move; INV-L3's planned-block scope and INV-P6 exist as checks the probe runs, not yet enforced by generation.
Read: §6.4 (Block shape invariant), §6.5, §7.4 (INV-P6), §8.2, §13
Files: packages/layers/test/planned-metrics.ts (new; helper used by the probe and later by the sweep tests), packages/layers/scripts/ (one probe script calling it), packages/layers/src/planned/invariants.ts, packages/layers/src/shared/invariants.ts
Do:
- INV-L3 checks only M2-strategy blocks since M2 Step 23e2 (DECISIONS.md); give it a planned-block scope and add INV-P6, both callable by the probe; do not register them in the generation invariant suite yet (Step 24b does, once they hold).
- Probe output per preset × seed: planned blocks (count, ha), lot-less blocks, yard ha, built cover (overall and median per block), §6.4 block-shape numbers (median short side, median aspect, share thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m), INV-L3 and INV-P6 failures, planned lot count vs §8.2 target, `E` area vs `A_t`, violations, seconds.
- A stopped attempt at Step 24 left spikes/M3a/step24-wip1.patch (includes a test/planned-metrics.ts and invariants.ts changes) and spikes/M3a/step24-diag/planned-metrics.ts.wip; reuse what fits. Its generation changes are not this card's.
Done-check: detlint rc 0; `npm run typecheck` rc 0; generation unchanged (`node scripts/hash.ts ring-city s0` and `haussmann-city s2` hashes identical to HEAD before the card); probe table for the six §7.3 presets at s0 in the progress entry (these are Step 24b's baseline).
Out of scope: any generation change.

**Step 24b — Separations, lots to the medial line, centre yards, lot-less blocks.**  model: opus · parallel-ok: no · depends: Step 24a [Amendment 3] · split from Step 24, 2026-12-03
Goal: planned blocks meet the §6.4 block shape invariant and the §6.5 lot rule; INV-L3 (planned blocks) and INV-P6 hold and are enforced by generation.
Read: §6.4 (Separation, Block shape invariant), §6.5, §6.10 (dimensions), §7.4 (INV-L1, L3, P4, P5, P6), §6.2 step 2
Files: packages/layers/src/planned/{network,streets,lots,tuning,strategy,invariants}.ts, packages/layers/test/*.ts (only where an existing assertion encodes the old block size), DECISIONS.md
Do:
- New separations per §6.4; lots from the frontage to the block's medial line, clamped per §6.5; corner lots; only the unreachable centre band becomes a `yard`; a second lot ring on an inserted lane when the yard is over 4 000 m²; a block that cannot hold one lot is merged across its shortest street or dropped with it.
- Register planned INV-L3 and INV-P6 in the generation invariant suite.
- Measure with Step 24a's probe before and after. The stopped attempt (spikes/M3a/step24-wip1.patch, mostly planned/lots.ts) reached ring-city s0 L3 9 → 20, P6 0 → 19 between two variants and left INV-L1 lot overlaps; read it for ideas, do not assume it is right.
- Lot-count and density assertions may move off their bands here; report the numbers (Step 24d recalibrates), but do not leave violations.
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe on the six §7.3 presets × s0–s2: 0 violations, block-shape numbers within §6.4, 0 INV-L3/INV-P6; 3-seed sweeps of all six presets 0 violations (report any lot-count/density assertion failures with numbers). Full 20-seed sweeps: orchestrator.
Out of scope: building derivation (24c); households and `PLANNED_NET_SHARE` (24d); diagonals and patchwork (Step 25); old-town lots (M2).

**Step 24b2 — Step 24b sweep failures; residual pieces in the shape metric.**  model: opus · parallel-ok: no · depends: Step 24b [Amendment 4] · fix card 2026-12-03
Goal: the six §7.3 presets have 0 violations over s0–s2 under Bun and Node, and the §6.4 block shape invariant (amended population) holds at s0–s2.
Read: §6.4 (Block shape invariant), §6.5, §7.4 (INV-06, INV-L3, INV-P6)
Files: packages/layers/src/planned/{lots,strategy}.ts, packages/layers/test/planned-metrics.ts, packages/layers/scripts/planned-probe.ts, DECISIONS.md
Do:
- The orchestrator's 3-seed sweep at 62bbfcf fails: grid-port s1 "INV-06: lot planned.0.l2rv does not front its street edge planned.0.seex"; haussmann-city s1 "INV-06: lot planned.0.l5s4 does not front its street edge planned.0.seyr" (Step 24b's node probe of s1 had 0 violations, at a6aedb8); ring-city s1 "INV-P6: planned block planned.0.b63 has no lot with a building" (likely Step 24b's 20% yard cap in 370e00a). Find each cause (frontage after untangle/clipping or after edge splits; the yard-cap pass) and fix it there.
- Give the metrics helper the amended §6.4 population: exclude residual pieces (< half the boundary length on planned streamline streets) and report their count and area.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts` grid-port s1, haussmann-city s1, ring-city s1 0 violations; probe on the six presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, block shape within §6.4 (report residual count/area); Bun `BURGWRIGHT_SWEEP_SEEDS=3` on m3a-sweep-{grid-port,haussmann-city,ring-city}-b and planned-{bridges,lots,network,ring,townscape} pass (one blocking call per pair, timeout 1500 s; planned-area "E outside O" is known). Other 3-seed and 20-seed sweeps: orchestrator.
Out of scope: built cover and lot-count calibration (24d); building derivation (24c); old-town lots (M2).

**Step 24c — Perimeter derivation per §6.6.**  model: sonnet · parallel-ok: no · depends: Step 24b2 [Amendment 3] · split from Step 24, 2026-12-03
Goal: lots tagged `form=perimeter` get §6.6 buildings whose built cover lands in the §6.5 bands; other lots are byte-identical.
Read: §6.6 (`perimeter`), §6.5 (Fill invariants: built cover), §8.2 (storeys)
Files: packages/core/src/derive/ (perimeter case), packages/core/test/*.ts
Do:
- Implement the `perimeter` case per §6.6 (front range on the full lot width, its depth and storeys, courts per era). The stopped attempt changed core derive/buildings.ts and rules.ts (spikes/M3a/step24-wip1.patch); reuse what fits.
- Report built-cover medians per preset from Step 24a's probe.
Done-check: detlint rc 0; `npm run typecheck` rc 0; core tests pass; M2 presets unchanged: `node scripts/hash.ts` on town, city, ward-city s0 match docs/design/M2-hash-baseline.txt; probe on the six §7.3 presets s0 with built-cover medians in the progress entry.
Out of scope: lot geometry (24b); calibration (24d).

**Step 24d — Households per lot, `PLANNED_NET_SHARE`, sweep assertions.**  model: opus · parallel-ok: no · depends: Step 24c [Amendment 3] · split from Step 24, 2026-12-03
Goal: the §8.2 size model matches the new blocks (lot count ±10%, `E`'s area hits `A_t`) and the sweep tests assert block shape, built cover and density band.
Read: §8.2, §6.5 (Fill invariants), §6.4 (Block shape invariant), §13, §6.2 step 2
Files: packages/layers/src/planned/{size,tuning,lots}.ts, packages/layers/test/{m3a-sweep,m3a-sweep-worker,planned-lots,planned-area}.ts and Step 24a's helper, DECISIONS.md
Do:
- §8.2 households per lot; re-measure `PLANNED_NET_SHARE` so `E`'s area hits `A_t`; planned lot count within ±10% of target.
- Sweep tests: block shape (§6.4), built cover medians (§6.5), density band; each counts the blocks it checked and fails on 0.
Done-check: detlint rc 0; `npm run typecheck` rc 0; 3-seed sweeps of all six §7.3 presets 0 violations, the new assertions pass; `node scripts/gallery.ts --set m3a --presets ring-city,baroque-residenz --seeds 1 --no-index` + one `rsvg-convert -w 1200` look. Full 20-seed sweeps: orchestrator.
Out of scope: diagonals and patchwork (Step 25); old-town lots (M2).

**Step 25 — Patchwork parcels and diagonals.**  model: opus · parallel-ok: no · depends: Step 24d [Amendment 3]
Goal: non-capital post-1850 extensions are a patchwork of differently oriented small grids joined by seams; non-baroque styles get diagonals and star squares.
Read: §6.4 (Patchwork, Diagonals and star squares), §7.1, §7.3, §7.5, §8.1
Files: packages/layers/src/planned/{field,streets,strategy,tuning}.ts, packages/layers/src/planner/ (city.ts or wherever planCity lives), packages/layers/src/presets.ts, packages/layers/test/*.ts
Do: `patchwork` param + planner rule + preset values (equivalence test); parcels; per-parcel fields and tracing; seams; diagonals; orientation and block-shape assertions in the sweep tests.
Done-check: detlint rc 0; 3-seed sweeps of all six §7.3 presets 0 violations with the orientation assertion on ring-city, grid-port, open-town-1900; one rendered look at ring-city s0. Full 20-seed sweeps and the gallery: orchestrator (CP-M3a3).
Out of scope: block fill (Step 24).

**Step 25a — Step 25 sweep failures: ring-city s2 lot overlap; open-town-1900 radial vs grid bearings.**  model: opus · parallel-ok: no · depends: Step 25 · fix card 2026-12-03
Goal: ring-city s2 has 0 violations and open-town-1900's radial and grid parts have distinct bearing histograms again.
Read: §6.4 (Patchwork, Diagonals and star squares), §6.5, §7.4 (INV-L1)
Files: packages/layers/src/planned/{lots,network,parcels,strategy}.ts, packages/layers/test/planned-network.test.ts (only if the test misreads patchwork edges), DECISIONS.md
Do:
- The orchestrator's 3-seed sweep at 606d2f5 fails, besides assertions awaiting Alexey (cover bands, thin share, orientation rule, "E outside O"): ring-city s2 "INV-L1: lot planned.0.l2hg overlaps lot planned.0.l2hn" (0.65 m², block b7u; the lot folds back on itself after the last untangle pass in lots.ts; Step 25 tried one lots.ts fix that did not help) — it also fails planned-{lots,network,ring,townscape} through that seed; planned-network "open-town-1900: radial vs grid bearing histograms differ (L1 0.000)" — new since Step 25 (patchwork parcels, seams). Find each cause and fix it there.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts ring-city s2` 0 violations; Bun `BURGWRIGHT_SWEEP_SEEDS=3` planned-network and planned-lots pass except assertions awaiting Alexey (name each remaining failure). Long runs that your environment moves to the background: hand the exact command back instead of waiting. Other sweeps: orchestrator.
Out of scope: the cover bands, thin-share, orientation and "E outside O" rules (Alexey's decisions at CP-M3a3).

**Step 25b — Corridor separation; diagonals for grid and mixed styles only.**  model: opus · parallel-ok: no · depends: Step 25a [Amendment 5] · 2026-12-03
Goal: streamlines no longer run parallel to the ring, avenues, fan or kept lower streets within `CORRIDOR_SEP_M`, so the thin-block share falls to ≤ 10% per preset (pooled); radial styles get no diagonals.
Read: §6.4 (Streamlines, Block shape invariant, Patchwork, Diagonals and star squares), §6.5, §6.8
Files: packages/layers/src/planned/{streamlines,network,parcels,strategy,tuning}.ts, packages/layers/test/{planned-network,m3a-sweep}.ts (diagonal expectations only), DECISIONS.md
Do:
- Corridor separation in streamline tracing per §6.4 (`CORRIDOR_SEP_M` = the two half-widths + 40 m, at < 30° to the corridor; not within the first `CORRIDOR_SEP_M` from the seed; crossing streamlines unaffected), per parcel under patchwork too. Thin share before this card (probe, pooled s0–s2): ring-city 8–27%, grid-port 11–15%, planned-city up to 15%.
- Diagonals only for styles grid and mixed; tests expect 0 diagonals on radial presets.
- Check lots/target stays within ±10% and E/A_t as before; report any move in `PLANNED_NET_SHARE`'s fit (don't retune it unless lots/target leaves the band).
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe (`node scripts/planned-probe.ts`) on the six §7.3 presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%; thin share per preset pooled ≤ 10% where the pool has ≥ 10 blocks (report every preset's number, residual count/area, diagonals per preset). Long runs your environment moves to the background: hand the exact command back. 3- and 20-seed sweeps: orchestrator.
Out of scope: cover bands, villa lots, test-metric changes (Step 25c).

**Step 25b2 — Corridor exemption only for corridor-seeded streamlines.**  model: opus · parallel-ok: no · depends: Step 25b [Amendment 7] · fix card 2026-12-03
Goal: ring-city and planned-city thin share ≤ 10% pooled over s0–s2, with no other preset regressing.
Read: §6.4 (Streamlines, Block shape invariant), §6.5
Files: packages/layers/src/planned/{streamlines,network}.ts, DECISIONS.md
Do:
- Step 25b (a588f08) leaves ring-city 12.5% (5/40) and planned-city 19.4% (6/31) thin: `E` is about one block deep outside the ring, and short streamlines seeded inside the corridor strip run parallel to the ring under the travel exemption; joined to the ring they cut ~33 m blocks (planned-city s1 b1w, 33 × 44 m). Per §6.4 (Amendment 7), only streamlines seeded on a ring, avenue or fan node keep the first-`CORRIDOR_SEP_M` exemption.
Done-check: detlint rc 0; typecheck rc 0; probe on the six §7.3 presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%, thin share pooled per preset ≤ 10% where the pool has ≥ 10 blocks (report all six, plus residual count/area). Sweeps: orchestrator (on CI).
Out of scope: cover bands, villa lots, test metrics (Step 25c); diagonals frequency.

**Step 25b3 — Step 25b2 leftovers: grid-port s1 INV-P6; kept paths as corridors.**  model: opus · parallel-ok: no · depends: Step 25b2 · fix card 2026-12-03
Goal: all six §7.3 presets have 0 violations over s0–s2 and thin share pooled ≤ 10% where judged.
Read: §6.4 (Streamlines, Block shape invariant), §6.5, §7.4 (INV-P6)
Files: packages/layers/src/planned/{network,strategy,streamlines}.ts, DECISIONS.md
Do:
- Step 25b2 (bb22de5) added `trimCorridorEnd` in network.ts (a connector that would run within 56 m of another streamline at < 30° is cut back to its last crossing and not laid). Since then grid-port s1 fails "INV-P6: planned block planned.0.b2p has no lot with a building". Find the cause and fix it there. Keep the trim from leaving a block with no built lot, or limit the trim to corridor ends if cut ends cause it.
- Kept lower edges of class `path` are corridors too (§6.4 "kept lower street edge"; strategy.ts leaves them out of `keptStreets`). Planned-city is 4/36 (11.1%) thin; two of its s1 thin blocks ran along kept paths (10 × 63 m, 38 × 80 m).
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts grid-port s1` 0 violations; probe on the six presets × s0–s2: 0 violations, INV-L3 0, INV-P6 0, lots/target within ±10%, thin share pooled ≤ 10% where judged (report all six). Sweeps: orchestrator (on CI).
Out of scope: Step 25c's calibration items.

**Step 25c — Calibration: baroque band, villa lots in pairs, shape pool, E/O tolerance, orientation metric.**  model: sonnet · parallel-ok: no · depends: Step 25b3 [Amendment 5] · 2026-12-03
Goal: the CP-M3a3 calibration rules of §6.2, §6.4, §6.5 and §6.9 hold in code and sweep tests.
Read: §6.2 step 3, §6.4 (Patchwork, Block shape invariant), §6.5 (Fill invariants), §6.9 (Villa quarter), §7.4 (INV-P6)
Files: packages/layers/src/planned/{tuning,lots,townscape}.ts (villa merge: wherever the villa quarter is tagged), packages/layers/test/{planned-metrics,m3a-sweep,planned-area,planned-lots,planned-network}.ts, DECISIONS.md
Do:
- `PLANNED_COVER_BAND` gets a baroque band 40–60%; the sweep picks it by style.
- Villa lots merge in pairs per §6.9 (frontage order, ties by id; odd last lot single; share counted before merging). Before: villa cover 0.27–0.30 (ring-city, haussmann-city).
- Block shape: a preset pool of < 10 measured blocks is reported, not judged.
- planned-area "E outside O": tolerance 0.05 m × the length of `O`'s boundary within 0.2 m of `E`'s boundary (§6.2); before: 1.0–1.7 m² failing a fixed 1 m².
- Orientation: folded mod 90°, circular 10° bins, ≥ 2 peaks ≥ 15° apart each ≥ 10% (§6.4); replace `PATCHWORK_ORIENTATION`. Add a unit check that a single synthetic grid fails and two grids 30° apart pass.
- planned-lots.test: "open-town-1900: perimeter 600, yard 0 lots exercised" (CI 3-seed sweep at d8382a5). §6.5 makes a yard only where lots can't reach the centre; open-town-1900's shallow blocks legitimately have none. Assert yard lots exercised over the whole file (all presets pooled), not per preset.
- planned-network.test: "radial s0: 19 planned street edges (< 20)" (CI at 0ed063c; open-town-1900 radial, `E` a few blocks deep after Steps 25b–25b3). The 20-edge floor is an exercised check, not a § rule: require ≥ 10 edges per seed and ≥ 20 pooled over the seeds.
Done-check: detlint rc 0; `npm run typecheck` rc 0; probe on the six presets × s0–s2: 0 violations, cover medians within the §6.5 band per preset, villa blocks reported; Bun `BURGWRIGHT_SWEEP_SEEDS=3` planned-area and the m3a-sweep shards of baroque-residenz and ring-city pass (one blocking call per pair, timeout 1500 s; hand back any call moved to the background). Other sweeps: orchestrator.
Out of scope: network generation (Step 25b).

**Step 25d — 20-seed sweep failures at 3eccfe4: INV-L3, INV-07; villa share counted before merging.**  model: opus · parallel-ok: no · depends: Step 25c · fix card 2026-12-04
Goal: every §7.3 preset has 0 violations over s0–s19, and planned-townscape counts the villa share per §6.9.
Read: §6.4 (Graph), §6.5, §6.9 (Villa quarter), §7.4 (INV-07, INV-L3, INV-P6)
Files: packages/layers/src/planned/{lots,network,strategy,townscape}.ts, packages/layers/test/planned-townscape.test.ts, DECISIONS.md
Do:
- The orchestrator's 20-seed CI sweep at 3eccfe4 fails on: baroque-residenz s5 "INV-L3: block planned.0.bi … 275.8 of 7134 m² uncovered", s11 "planned.0.b9 304.5 of 6914 m²", s12 "planned.0.b2 314.2 of 4675 m²", s10 "INV-07: street graph component of 2 node(s) starting at planned.0.sn7 is disconnected"; grid-port s7 "INV-L3: planned.0.b2x 549.4 of 1720 m²"; haussmann-city s7 "INV-L3: planned.0.b3g 615.6 of 26684 m²" (also fails percees-b). Steps 25b–25c changed streamlines/network (corridor separation, trims), strategy (unbuilt-block drop, paths as corridors) and townscape (villa pairs, refused when the union leaves the block). Find each cause and fix it there; don't loosen INV-L3.
- planned-townscape.test "s0: villas 8/194 = 0.041" (< 5%): §6.9 counts the 5–10% share before the pair merge. Count it that way (e.g. a tag on merged villa lots recording how many lots they replaced) rather than lowering the bound.
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts` on each failing preset/seed above 0 violations; probe on the six presets × s0–s2 unchanged in kind (0 violations; report thin share and cover). 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (8 seeds fail it with one folded peak; for Alexey at CP-M3a3).

**Step 25e — 20-seed sweep failures at d24c10e: INV-L3 (baroque s19, haussmann s11); open-town-1900 thin share.**  model: opus · parallel-ok: no · depends: Step 25d · fix card 2026-12-04
Goal: every §7.3 preset has 0 violations over s0–s19, and open-town-1900's pooled block shape holds §6.4.
Read: §6.4 (Graph, block shape), §6.5, §6.9, §7.4 (INV-L3)
Files: packages/layers/src/planned/{lots,network,streamlines,strategy,townscape}.ts, DECISIONS.md
Do:
- The orchestrator's 20-seed CI sweep at d24c10e fails on: baroque-residenz s19 "INV-L3: block planned.0.bg is not covered by its lots (29.7 of 1439 m² uncovered)" (also fails baroque.test); haussmann-city s11 "INV-L3: block planned.0.b7b … (893.9 of 24069 m² uncovered)" (also fails percees-b). Both seeds passed at 3eccfe4, so Step 25d (gap fill clipped into the block in lots.ts, villa merge refused unless it derives, unlinkable detached pieces removed) is the first suspect; check that before anything else. Find each cause and fix it there; don't loosen INV-L3, and keep 25d's fixed seeds (baroque-residenz s5 s10 s11 s12, grid-port s7, haussmann-city s7) at 0 violations.
- m3a-sweep open-town-1900 shard b (s10–s19): "open-town-1900: 23.5% of 17 blocks thinner than 40 m" (§6.4 ≤ 10%; shard a pooled 9 blocks, 0%). Find which blocks are thin (seed, block id, where: ring wedges, corridor strips, waterfront) and fix the cause in the network; don't change the bound or the pool rule.
Done-check: detlint rc 0; typecheck rc 0; `node scripts/hash.ts` 0 violations on baroque-residenz s19, haussmann-city s11 and each 25d seed above; open-town-1900 s10–s19 probe: thin share pooled ≤ 10%; probe on the six presets × s0–s2 unchanged in kind (0 violations; report thin share and cover). 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (still fails on the same 8 seeds: grid-port s6, open-town-1900 s3 s8 s16 s19, planned-city s13, ring-city s15 s17; for Alexey at CP-M3a3).

**Step 25f — Thin wedges beside diagonals (open-town-1900 s10–s19 thin share).**  model: opus · parallel-ok: no · depends: Step 25e · fix card 2026-12-04
Goal: diagonals no longer cut grid blocks into wedges thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m, so open-town-1900's pooled thin share holds §6.4 (≤ 10%) over s10–s19 as well as s0–s9.
Read: §6.4 (Block shape invariant, Graph, Diagonals and star squares), §6.5
Files: packages/layers/src/planned/{network,tuning}.ts, packages/layers/test/planned-network.test.ts (diagonal expectations only), DECISIONS.md
Do:
- Step 25e measured open-town-1900 s10–s19 at 2/11 thin (18.2%): both on s13, `planned.0.b22` (27 × 69 m, diagonal + planned streets) and `planned.0.b24` (21 × 56 m, approach + diagonal + planned streets), wedges a diagonal cuts off grid blocks. CI at d24c10e had 4/17. `scripts/_25e6.ts` (uncommitted, prints `thinBlocks` from planned-metrics per seed) shows them.
- Add a diagonal-candidate rule (orchestrator's choice, a §6.4 detail; log it in DECISIONS.md): a candidate is skipped (next candidate by length) when the blocks it would cut leave a piece thinner than 2 × `PLANNED_LOT_D_MIN` + 8 m whose boundary is mostly streamline streets; if skipping leaves an `E` under its `DIAG_HA` count, that is fine. If skipping alone can't be evaluated before blocks exist, instead remove the shortest grid street edge between the wedge and its widest neighbour block (only edges with role none/streamline, never ring, avenue, approach, diagonal, link) so the wedge merges, and log which. Don't change the thin bound, the pool rule or the residual definition.
- Diagonals stay on grid/mixed presets that had them: report per preset the diagonal count over s0–s2 before and after; a preset dropping to 0 diagonals on every seed is a finding to report, not to accept silently.
Done-check: detlint rc 0; typecheck rc 0; open-town-1900 s10–s19 probe: thin share pooled ≤ 10% (list thin blocks); probe on the six presets × s0–s2: 0 violations, L3 0, P6 0, thin share and diagonal count per preset. 20-seed sweeps: orchestrator (on CI).
Out of scope: the patchwork orientation invariant (CP-M3a3); the lot gap fill (25e).

**Step 27a — Measure: burst share, settlement holes, E rims.**  model: sonnet · parallel-ok: no · depends: M2 Step 26g · Amendment 8
Goal: a table per M3a preset × s0–s5: burst share, `E` opening keep share, largest empty disk in the settlement outline (where), unbuilt-block drops.
Read: §6.2, §6.3, §7.4 (INV-P8), Section 0 C4 (Town outline, INV-T1)
Files: packages/layers/src/planned/outline.ts (new: settlement outline, reuses the M2 outline/hole code), packages/layers/src/invariants/ (INV-P8 check, not registered), scripts/planned-holes.ts
Do: implement the measures; table includes ring-city s17, planned-city s13, grid-port s6, open-town-1900 s3/s16; confirm RING_BURST_SHARE 0.85 and E_OPEN_KEEP 0.9 separate the cases Alexey named; report, don't tune silently.
Done-check: typecheck rc 0; detlint rc 0; table in the progress entry.
Out of scope: generation changes.

**Step P1 — Benchmark harness and fast-preset baseline (perf gate G1, no generation changes).**  model: opus · parallel-ok: no · depends: Step 25d · 2026-12-04
Goal: one command times a fixed benchmark set per phase, with counters, memory and output hashes, under Node and Bun; the fast presets are measured and the slow runs are handed to the orchestrator as exact commands.
Read: §6.1–§6.10 (phase names only, to label spans), §9 (logging), §13 (Performance)
Files: bench/ (new: bench.ts, README.md), package.json (`bench` script), packages/layers/src/** only for span/counter hooks that never reach the model (like `setLayersClock` in robust.ts: duration and counters in logs/stats only), DECISIONS.md
Do:
- Benchmark set (record it in bench/README.md): hamlet s0 (small), town s0 s1 (medium), city s0 s1, ring-city s0 s1, grid-port s0, baroque-residenz s0, haussmann-city s0 s1 (slowest), planned-city s0. `bench/bench.ts --preset P --seed S [--json out]` runs one generate and prints: per phase (each layer, and inside the layers: water, town streets, blocks/lots, served pruning, bridges, planned area, network/streamlines, planarize, percées, lots, townscape, invariant checks, serialisation) ms and share of total; counters per phase (entities: segments, nodes, polygons, lots; inner iterations of suspected hot loops: segment-intersection tests, polygon boolean calls and their vertex counts, A*/Dijkstra pops, model clones/diffs, invariant-suite calls); peak heap (`process.memoryUsage`) and GC time (`PerformanceObserver` on `gc`); the canonical output hash (same as `scripts/hash.ts`). Hooks must not change any output hash: check `scripts/hash.ts` on town s0, city s0, ring-city s0 before and after.
- Run the fast entries (each under 150 s) under Node 22 (~/.cache/burgwright-node22/…/node) and Bun 1.4.4 (~/.cache/burgwright-bun/bun-v1.4.4/bun), and a `--cpu-prof` run of city s0 under Node; write JSON results to ~/.cache/burgwright-runs/bench-<HEAD>/.
- Hand back, as one shell script `bench/run-slow.sh`, the slow runs you can't fit (haussmann-city, ring-city, grid-port, planned-city under Node and Bun; `node --cpu-prof --cpu-prof-dir=… ` for haussmann-city s0), writing into the same directory. The orchestrator runs it on a quiet machine.
Done-check: detlint rc 0; typecheck rc 0; hash.ts unchanged on town s0, city s0, ring-city s0; bench JSON for hamlet, town, city, baroque-residenz under both runtimes; run-slow.sh present. No PERF-REPORT yet (Step P2).
Out of scope: any optimisation.

**Step P2 — Profile analysis and hypothesis verdicts (PERF-REPORT, before half).**  model: opus · parallel-ok: no · depends: Step P1 and the orchestrator's run-slow.sh results · 2026-12-04
Goal: `PERF-REPORT.md` states, with evidence, where the time goes and which hypotheses hold.
Read: §13 (Performance), the Perf track paragraph above
Files: PERF-REPORT.md (new), bench/ (analysis script only)
Do:
- From ~/.cache/burgwright-runs/bench-<sha>/ (JSON + .cpuprofile): machine (i3-4370, 2C/4T) and runtime versions; the before table (per preset × phase, Node and Bun); top 15 functions by self time and by total time of haussmann-city s0 and city s0 (summarise the .cpuprofile with a script, never read it whole); Node vs Bun hash equality per preset/seed.
- Verdict per hypothesis, confirmed / ruled out / partial, each with its profile and counter evidence: H1 all-pairs segment intersection (time vs segment count across small/medium/large); H2 generation through the operation pipeline (clone/diff calls ≈ operation count); H3 invariant checks run too often (suite calls ≫ layer count); H4 proximity queries without a spatial index (inner iterations ≈ n²); H5 A*/Dijkstra without a binary heap; H6 allocation churn (GC share, small-object allocation); H7 polygon booleans on whole-city polygons (call sites, vertex counts); H8 quadratic data-structure use (`includes`/`indexOf`/`find` membership, spread copies in loops). For each phase, fit time against its dominant entity count (show the exponent).
- Rank the confirmed ones by expected saving and write one proposed fix card per confirmed hypothesis (Goal, Files, Do, Done-check including hash identity and a before/after bench row) in the report, for the orchestrator to put into this §10. If H1–H8 don't explain most of the time, list the real top functions and stop.
Done-check: PERF-REPORT.md with every section above; numbers traceable to the JSON files.
Out of scope: code changes outside bench/.

**Step P3 — O without per-lot clipper unions (H7).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Dropped 2026-12-04 (dd532f2):** hash-identical but no gain: only ~25% of old-area lots are convex (ring-city s0 1511/5951), so `dilateEach` stays ~9.8 s. The alternative (one union of all capsules per piece) may change the hash → amendment, for Alexey.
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

**Step P4 — local `intersectionArea` (H7).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Attempt 1 (87fae14), reverted:** hash-identical; city s0 −1.6%, ring-city s0 −1.2% (lot demolition 2.68 → 0.97 s) under Bun, below the orchestrator's 3% gate, which was judged on the wrong presets. Re-issue after P5 with the gate on haussmann-city s0 (Bun), where the 24.6 s was profiled; keep it if hash-identical and ≥ 3% there.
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

**Step P5 — percées: lot count without scanning every lot (H4).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
**Attempt 1 (b8b232a), reverted:** hash-identical; percées 9.14 → 7.38 s under Bun, generate within noise. Measured on the wrong runtime: percées is 26.9 s under Node, 9.1 s under Bun. Re-issued as Step P45.
Goal: `evaluate` counts lots within `HALF − 1` of a candidate line without exact distances to far lots.
Files: packages/layers/src/planned/percees.ts, its test.
Do: add `withinPolylineRing(pl, ring, d)` (true as soon as one segment pair is closer than d; a lot
whose bbox is ≥ d from every segment of C — exact segment-to-box distance — is skipped without
touching its ring); use it in `evaluate`; keep `distPolylineRing` for other callers. Same boolean
per lot, so the same count.
Done-check: hash unchanged on haussmann-city s0 s1 (the only percée preset) and on a 3-seed
haussmann probe; bench row `layer:planned percees` before/after on haussmann-city s0 s1.
Saving: 15.3 of 26.9 s percées on haussmann s0 (20.3 s on s1) → expect 10–14 s per haussmann seed.

**Step P45 — Re-apply P4 and P5, measured under Node.**  model: sonnet · parallel-ok: no · depends: Step P5 · orchestrator re-issue 2026-12-04
Goal: the hash-identical P5 (percées lot count) and P4 (local `intersectionArea`) changes land, each as its own commit, with Node before/after rows.
Read: Steps P4 and P5 above (Do and attempt notes), the Perf track paragraph
Files: packages/layers/src/planned/percees.ts, packages/layers/src/geom2/boolean.ts, their tests
Do:
- Runtime: §13 targets are Node, and Node and Bun profiles differ a lot (haussmann-city s0 percées 26.9 s Node vs 9.1 s Bun). Measure before/after under Node 22 only; "before" rows are bench-3f2a18d/*-node.json and bench-e7f68aa/*-node.json.
- Gate per change (replaces the earlier 3%-of-generate gate, which run-to-run noise of ~4% swamps): hash identical on every run you make, and the phase rows it targets drop ≥ 10% under Node. Keep both if both pass.
- P5 first: the attempt-1 prototype is spikes/M3a/perf/percees-p5.ts (the whole percees.ts with the change; diff it against the source, re-check it). Then P4 per its Do (bbox early exit + rectangle window when the other operand > 200 vertices).
- Measure P5 on haussmann-city s0 (Node ~160 s: run it in the foreground with `timeout 300`); P4 on city s0 and ring-city s0 (Node) and haussmann-city s0 once both are in.
Done-check: detlint rc 0; typecheck rc 0; P4's area-equality unit test; hash identical on city s0, ring-city s0, haussmann-city s0 under Node; a before/after table per phase row (percées; lot demolition, town assembled, planned blocks/lots) and generate total. haussmann-city s1, grid-port, planned-city: hand back the commands. 20-seed sweeps: orchestrator (CI).
Out of scope: P6, P7.

**Step P6 — indexed `polygonsOverlap` against large polygons (H4).**  model: sonnet · parallel-ok: no · depends: Step P2 · from PERF-REPORT §7, 2026-12-04
Goal: an overlap test of a small polygon against a large one (river, coast, E) visits only the
large polygon's edges near the small one.
Files: packages/core/src/geom/predicates.ts (core, M1-owned; implementation only, the predicate's contract and results stay the same: allowed under the Perf track, orchestrator 2026-12-04), its test.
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
