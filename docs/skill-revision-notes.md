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
