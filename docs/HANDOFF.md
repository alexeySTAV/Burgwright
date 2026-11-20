# Handoff — 2026-11-21

Read this, then `docs/design/README.md` (index) and the tail of `docs/design/M2-progress.md`.

## Where things stand
- **M1**: `done`. **M2**: `approved`, implementing. Not done until Alexey says basic generation is satisfactory.
- M2 amendments 1–8 folded. Latest: 7 (islands cut; streets/bridges serve houses; map legend),
  8 (demand-driven bridges per `docs/research/medieval-bridges.md` — all constants [VERIFY], the research
  had no web access; streets need a fronting lot with buildings).
- All cards through 18c are done. Gallery (18c) has legends. City median 22.6 s; target 25 s (Alexey).

## Next action
Dispatch §10 cards **19a → 19b → 19c**, each verbatim to a fresh `step-implementer` (Sonnet; 19c Haiku).
Then the CP-M2b re-review with Alexey (gallery `spikes/M2/gallery/index.html`). After his OK: M2 `done`
in docs/design/README.md and the roadmap, then the M3 doc (OQ-7, and roadmap item 5 on post-1800 bridges).

## Rules learned this round
- Alexey decides when an agent goes to Opus (no automatic Opus re-dispatch).
- Long test runs: one batch only (`xargs -P3`, 1 h timeout each), never two batches at once; 20-seed
  runs of city/ward-city files take ~1 h each on this i3-4370. Alexey dislikes multi-hour runs: run only
  the files a card touches.
- The orchestrator commits named paths only (`git commit -- <paths>`), never `-a`.
- TaskStop each agent once its hand-back is verified.
- Every change under `packages/*/src` runs `npm run detlint` (AGENTS.md).
- The orchestrator doesn't debug; failures become fix cards with findings in §10.

## Pending for Alexey
- CP-M2b re-review after 19c.
- Roadmap OQ-7 (population across era layers) in the M3 doc.
- FMG side later: CityParams v2 (road bearings, river flow, culture, capital, mint).

## Useful paths
- Node 22: `~/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin`
- Orchestrator test logs: `.test-build/orch/`
