# Handoff — 2026-11-24

Read this, then `docs/design/README.md` (index) and the tail of `docs/design/M2-progress.md`.

## Where things stand
- **M1**: `done`. **M2**: `done` (Alexey, 2026-11-24, after CP-M2b on 19c's gallery). Known residue he accepted: a few house-less streets remain (e.g. town s2, a ~70 m wide street in the north leading to open land); no M1/M2 contract or invariant requires served streets, so later era layers are unaffected (M3's planned extension may even attach to such stubs).
- M2 amendments 1–10 folded (9: served = touching + stub removal; 10: infill lots on connector streets). Latest: 7 (islands cut; streets/bridges serve houses; map legend),
  8 (demand-driven bridges per `docs/research/medieval-bridges.md` — all constants [VERIFY], the research
  had no web access; streets need a fronting lot with buildings).
- All M2 cards through 19c are done (19b4 fixed market-node pruning). Gallery regenerated in 19c. City median 22.6 s; target 25 s (Alexey).

## Next action
Draft the M3 doc (spec-to-design-doc-v4, interactive with Alexey): OQ-7 (population across era
layers) and roadmap item 5 on post-1800 bridges. Update the roadmap's M2 status if it tracks one.

## Rules learned this round
- Alexey decides when an agent goes to Opus (no automatic Opus re-dispatch).
- Long test runs: one batch only (`xargs -P3`, 1 h timeout each), never two batches at once; 20-seed
  runs of city/ward-city files take ~1 h each on this i3-4370. Alexey dislikes multi-hour runs: run only
  the files a card touches.
- The orchestrator commits named paths only (`git commit -- <paths>`), never `-a`.
- TaskStop each agent once its hand-back is verified.
- Tell step agents to budget their ~80 turns (commit before long batches); one 19a agent ran out.
- Every change under `packages/*/src` runs `npm run detlint` (AGENTS.md).
- The orchestrator doesn't debug; failures become fix cards with findings in §10.

## Pending for Alexey
- CP-M2b re-review after 19c.
- Roadmap OQ-7 (population across era layers) in the M3 doc.
- FMG side later: CityParams v2 (road bearings, river flow, culture, capital, mint).

## Useful paths
- Node 22: `~/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin`
- Orchestrator test logs: `.test-build/orch/`
