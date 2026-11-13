# Decisions

Append-only. Every choice a design doc left open, with what else was considered and why this won.
Format: `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``

`[2026-11-13] [orchestrator] DECISION: Repo docs live under docs/ (roadmap.md, design/, external/);
agent rules in AGENTS.md, orchestrator rules in CLAUDE.md which imports AGENTS.md. ALTERNATIVE: keep
the brainstorm in agent-docs/ and one combined CLAUDE.md. REASON: AGENTS.md is read by non-Claude
agents and contributors too; a public repo needs docs/ that humans browse.`

`[2026-11-13] [orchestrator] DECISION: License the repo GPL-3.0-or-later and reimplement upstream
algorithms without copying code. ALTERNATIVE: GPL-3.0-only, matching whatever TownGeneratorOS /
MapGenerator declare, to allow porting their code. REASON: Alexey decided to copy algorithms only, so
no upstream license constrains the choice; "or-later" is the FSF-recommended default and keeps the
project compatible with future GPL versions. PROVENANCE.md records idea sources instead of code origins.`

`[2026-11-13] [orchestrator] DECISION: The orchestrator writes each design doc interactively with
Alexey; milestone agents implement and amend. ALTERNATIVE: milestone agents draft their own docs in
agent mode with questions relayed. REASON: chosen by Alexey — fewer hand-offs, better interviews.`

`[2026-11-13] [orchestrator] DECISION: Maximum settlement size ~20 km across (roadmap Step 2 said
~5 km, OQ-4 said ~20 km). REASON: confirmed by Alexey — a capital can be that large.`

`[2026-11-14] [M1] DECISION: Quantize stored coordinates to a 0.1 m grid. ALTERNATIVE: 0.01 m (first
draft) or 0.2 m. REASON: quantization exists for determinism and exact round-trips, not accuracy;
0.1 m is far below map-visible precision while keeping thin shapes valid. 0.2 m saves no bytes over
0.1 m in decimal JSON (both need one decimal digit) and coarsens geometry. Real size savings belong
to a later encoding (integer units + delta + gzip), M4/M5. Agreed with Alexey.`
