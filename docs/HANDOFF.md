# Handoff — 2026-11-20

Read this, then `docs/design/README.md` (index) and the tail of `docs/design/M2-progress.md`.

## Where things stand
- **M1**: `done`.
- **M2**: cards 11b-0 … 16b done. Amendments 2 (town Shape thresholds), 3 (ORGANIC_MAX_POPULATION
  80 000) and 4 (townscape: islands, culture profile, markets, wealth, civic) are approved and folded.
- **Running:** amendment 7: 18a done; 18b WIP ddd9ea4 (agent hit usage limit); 18b2 running; then 18c (also clear stale island wording in README) (islands cut; streets/bridges must serve houses; legend). Then CP-M2b re-review.
  If it hasn't reported, check `git log` and the progress file for its entry before re-dispatching.

## Next action
Dispatch §10 cards 17a → 17b → 17b2 → 17c3 → 17d → 17e → 17f → 17f2 → 17f3 → 17f4 (perf) → 17g, each verbatim to a fresh
`step-implementer` (Sonnet; 17g Haiku; 17c to Opus after two Sonnet failures). Then the CP-M2b
re-review with Alexey (regenerated gallery), then set M2 `done`.

## Rules learned this round
- The orchestrator doesn't debug: a failure that needs diagnosis becomes a fix card in §10.
- A 20-seed `npm test` takes > 2 h on this machine: run layers test files one by one (`xargs -P3`),
  logs in `.test-build/orch/`.
- City timing is judged on the quiet-machine figure (14b: 16.9 s), per Alexey.
- Skill lessons go in `docs/skill-revision-notes.md`.

## Pending for Alexey
- CP-M2b re-review after 17g.
- Roadmap OQ-7 (population across era layers) — decide in the M3 doc.
- FMG side later: CityParams v2 (road bearings, river flow, culture, capital, mint).
- No unattended resumes across usage windows unless he asks.

## Useful paths
- Node 22: `~/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin`
- Gallery: `spikes/M2/gallery/index.html` (`npm run gallery -w @burgwright/layers`)
