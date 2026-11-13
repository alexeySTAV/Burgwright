# Decisions

Append-only. Every choice a design doc left open, with what else was considered and why this won.
Format: `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``

`[2026-11-13] [orchestrator] DECISION: Repo docs live under docs/ (roadmap.md, design/, external/);
agent rules in AGENTS.md, orchestrator rules in CLAUDE.md which imports AGENTS.md. ALTERNATIVE: keep
the brainstorm in agent-docs/ and one combined CLAUDE.md. REASON: AGENTS.md is read by non-Claude
agents and contributors too; a public repo needs docs/ that humans browse.`
