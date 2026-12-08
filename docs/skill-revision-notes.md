# Skill revision notes

Lessons from running Burgwright that belong in the skills it uses, collected for the next revision.
Each entry names the skill, the change, and why. Repo-local fixes already applied are noted.

## spec-to-design-doc-v4 (step cards) and init-agd-repo (AGENTS.md / step-implementer templates)

- **[2026-11-20] Shared-code regression sweep.** A card whose change touches shared code must run the
  sweeps of every consumer of that code in its done-check (or the agent rule must require it).
  *Why:* M2 cards 12–14b each changed shared code (lots clipping, town lot selection, geometry fast
  paths) and ran only their own tests; a city-seed stall surfaced only in the orchestrator's
  full-suite run, which takes >2 h at 20 seeds on 4 cores. *Applied in this repo:* AGENTS.md step 5
  and `.claude/agents/step-implementer.md`.
- **[2026-11-20] Thresholds are contracts.** Step agents relaxed a design threshold in tests (M2 11b-1,
  medians instead of per-seed) instead of stopping. Card template or agent rules should say plainly:
  never relax a doc threshold in tests; stop and report measured values. *Applied:* in dispatch notes only.
- **[2026-11-20] Orchestrator doesn't debug.** When a regression needs diagnosis, the orchestrator writes
  a fix card and dispatches it, rather than probing itself (expensive model, long context). Candidate for
  the CLAUDE.md template in init-agd-repo.

## Added 2026-12-10 (from M2/M3a orchestration, memory notes)

Agent rules (init-agd-repo: AGENTS.md / step-implementer template):
- **[2026-12-10] Foreground runs only, turn budget.** The 29b agent polled a background run until
  maxTurns (80 turns, 316k context, no report). Template should ban run_in_background/sleep/wait
  loops outright and make agents hand back by ~turn 60. *Applied:* step-implementer.md.
- **[2026-12-10] Probes never committed.** Agents committed step probes; `scripts/` filled with
  step-named "tools". Template: probes in `scripts/_<card>*`, gitignored. *Applied:* .gitignore,
  CONTRIBUTING.md.
- **[2026-12-10] Thresholds are contracts (still recurring).** 29a relaxed a test cap 1% → 1.5%. The
  2026-11-20 entry was applied in dispatch notes only; it needs to be in the agent template.
- **Typecheck in every done-check.** Bun-run tests hid duplicate declarations.
- **Check new files are tracked** (`git ls-files`/`check-ignore`): a vendored dist/ sat ignored for days.

Orchestrator rules (init-agd-repo: CLAUDE.md template):
- **Watch what you trigger.** After `gh workflow run`, start a background `gh run watch --exit-status`
  with a timeout; otherwise no notification arrives (sweep 48135670531).
- **Deadlines on every long run** (≈1.5× the estimate); hitting it is a finding, not a retry.
- **Named-path commits only**; `commit -a` once swept a running agent's work into an orchestrator commit.
- **Push before a `--ref main` CI run**, and check the run's head SHA.
- **Stop finished agents** after verifying the hand-back.
- **Sonnet for fix/continuation cards; Opus only for cards marked so**, after the weekly limit was hit
  2026-12-05. Re-dispatch on Opus after two Sonnet failures (already in CLAUDE.md).
- **Research agents:** step-implementer has no web tools; web research goes to a general-purpose
  Sonnet agent.
- **Read CI failures against the previous run** (job-level diff) before calling anything a regression.

Card sizing (spec-to-design-doc-v4):
- **Cards must fit ~50 agent turns.** 28e5 and 29b had to be split after an agent ran out of turns.
  A card that both builds an algorithm and rewrites its tests, re-pins hashes and measures runtime
  is two cards: algorithm + probe numbers, then tests/pins/perf.
- **A continuation card says "start from the tree / WIP patch"**, names the patch, and forbids
  restarting from the spike.
