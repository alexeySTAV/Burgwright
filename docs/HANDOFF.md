# Handoff — 2026-11-19

Read this, then `docs/design/README.md` (index) and the tail of `docs/design/M2-progress.md`.

## Where things stand
- **M1** (headless core): `done`, amendments 1–4 folded in. Node 22 + 26 green.
- **M2** (water, towns, villages): Steps 1–11 committed. Amendment 1 (Alexey's CP-M2a review:
  compact towns, ring walls, irregular villages, external roads/terrain) is folded into the doc.
  ~36 files of **uncommitted, unverified WIP** from the paused milestone agent sit in the tree
  (amendment-1 fixes plus early parts of steps 12–14). That agent (`af6b3a6d`) is retired —
  never resume it.
- **Process**: AGD revision installed (`CLAUDE.md`, `AGENTS.md`, `.claude/agents/step-implementer.md`,
  `CLAUDE_CODE_SUBAGENT_MODEL=sonnet`). One fresh `step-implementer` per step card; state lives in
  git + `docs/design/<Mx>-progress.md`.

## Next action
Dispatch M2 §10 cards in order, each to a fresh `step-implementer`, the card verbatim plus the
doc and progress paths: **11b-0** (baseline commit of the WIP) → 11b-1 towns → 11b-2 villages →
11b-3 inputs → 12 wards → 13 CityParams → 14a rebind → 14b city perf → 15 gallery + docs (haiku)
→ **CP-M2b** (Alexey reviews the gallery; then set M2 `done`).
All cards are Sonnet except 15 (Haiku); escalate a card to Opus only after two Sonnet failures.

After the first card: `python3 -I tools/usage_report.py ~/.claude/projects/-home-alexey-probe-Burgwright/<session>/subagents/agent-<id>.jsonl`
— confirm Sonnet and context per turn well under 150k.

## Pending for Alexey
- CP-M2b gallery review (after card 15).
- Later, FMG side: CityParams v2 (road bearings, river flow direction) — not needed for M2.
- No unattended resumes across usage windows unless he asks.

## Useful paths
- Node 22: `~/.cache/burgwright-node22/node-v22.23.5-linux-x64/bin`
- Gallery: `spikes/M2/gallery/index.html` (`npm run gallery -w @burgwright/layers`)
- Evidence bundle from the token analysis: `~/token-usage-evidence/`
