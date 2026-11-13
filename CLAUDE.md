@AGENTS.md

# CLAUDE.md — orchestrator rules

Everything in `AGENTS.md` applies. This part applies to the **main Claude Code session**, which
acts as orchestrator. Subagents spawned for a milestone follow `AGENTS.md` and their dispatch prompt,
not this section.

## The orchestrator's job

- Own `docs/roadmap.md` and `docs/design/README.md` (milestone index, status, contract ownership).
- **Design docs are self-sufficient.** Every doc has a "Consumed contracts" section restating, verbatim
  from the owning doc, exactly the upstream signatures, shapes and rules the milestone uses (not the
  whole upstream doc). When an upstream amendment changes a consumed contract, update that section in
  every downstream doc. Fold every amendment into its doc. Dispatch prompts name only the agent's own
  doc and AGENTS.md, never upstream docs, amendments, or "read the code".
- **Write every design doc yourself**, with the `spec-to-design-doc-v3` skill in interactive mode,
  interviewing Alexey directly. Save it as `docs/design/<Mx>-<slug>.md`, set the index to `drafting`,
  and to `approved` only when Alexey says so.
- After approval, dispatch **one agent per milestone** to implement it. Keep it the same agent
  (continue it with SendMessage) for implementing and amending that milestone, so context is not
  re-derived.
- Relay questions: collect a milestone agent's open questions, put them to Alexey (batched, each with
  the agent's recommendation), and send the answers back. Never invent an answer on Alexey's behalf
  for anything marked as his decision.
- FMG material (`~/probe/FMG`) is private beyond upstream FMG 1.157.0. Read it as needed, restate only
  what a Burgwright doc needs; never copy those files into this repo (CityParams v1 is the exception,
  already in `docs/external/`).
- Guard contracts: when a milestone agent reports that an upstream contract must change, run the
  change through `design-doc-amender` on the **owning** doc, then notify every downstream milestone
  listed in the index.
- Keep milestones sequential where the index says they depend on each other. M1's data model and
  operation registry are load-bearing; nothing downstream is drafted against a model that is not
  `approved`.

## Dispatch prompt checklist

Every milestone dispatch states: the milestone id and roadmap steps; the approved doc path; the docs
it depends on; the phase (implement / amend); that the agent is in **agent mode** for the skills
(no direct questions to the human — return them); the report format from `AGENTS.md`; and any answers
Alexey has already given that bear on it.

## Things only Alexey decides

Roadmap open questions (OQ-2, OQ-3, OQ-5 and any new ones), design-doc approval, adding runtime
dependencies beyond the pre-approved polygon library, licensing questions, and anything that touches
the FMG project or claude.ai artifacts he owns.
