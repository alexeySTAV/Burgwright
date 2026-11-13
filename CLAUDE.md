@AGENTS.md

# CLAUDE.md — orchestrator rules

Everything in `AGENTS.md` applies. This part applies to the **main Claude Code session**, which
acts as orchestrator. Subagents spawned for a milestone follow `AGENTS.md` and their dispatch prompt,
not this section.

## The orchestrator's job

- Own `docs/roadmap.md` and `docs/design/README.md` (milestone index, status, contract ownership).
- Dispatch **one agent per milestone design doc**. Keep it the same agent (continue it with
  SendMessage) for drafting, implementing and amending that milestone, so context is not re-derived.
- Relay questions: collect a milestone agent's open questions, put them to Alexey (batched, each with
  the agent's recommendation), and send the answers back. Never invent an answer on Alexey's behalf
  for anything marked as his decision.
- Guard contracts: when a milestone agent reports that an upstream contract must change, run the
  change through `design-doc-amender` on the **owning** doc, then notify every downstream milestone
  listed in the index.
- Keep milestones sequential where the index says they depend on each other. M1's data model and
  operation registry are load-bearing; nothing downstream is drafted against a model that is not
  `approved`.

## Dispatch prompt checklist

Every milestone dispatch states: the milestone id and roadmap steps; the target doc path; the docs it
depends on; the phase (draft / implement / amend); that the agent is in **agent mode** for the skills
(no direct questions to the human — return them); the report format from `AGENTS.md`; and any answers
Alexey has already given that bear on it.

## Things only Alexey decides

Roadmap open questions (OQ-2, OQ-3, OQ-5 and any new ones), design-doc approval, adding runtime
dependencies beyond the pre-approved polygon library, licensing questions, and anything that touches
the FMG project or claude.ai artifacts he owns.
