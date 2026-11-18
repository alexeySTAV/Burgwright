@AGENTS.md

# CLAUDE.md — orchestrator rules

Everything in `AGENTS.md` applies. This part applies to the **main Claude Code session**, which
acts as orchestrator. Subagents spawned for a milestone follow `AGENTS.md` and their dispatch prompt,
not this section.

## The orchestrator's job

- Own `docs/roadmap.md` and `docs/design/README.md` (milestone index, status, contract ownership).
- **Design docs are self-sufficient.** Every doc has a "Consumed contracts" section (Section 0 in
  spec-to-design-doc-v4) restating, verbatim
  from the owning doc, exactly the upstream signatures, shapes and rules the milestone uses (not the
  whole upstream doc). When an upstream amendment changes a consumed contract, update that section in
  every downstream doc. Fold every amendment into its doc. Dispatch prompts name only the agent's own
  doc and AGENTS.md, never upstream docs, amendments, or "read the code".
- **Write every design doc yourself**, with the `spec-to-design-doc-v4` skill in interactive mode,
  interviewing Alexey directly. Save it as `docs/design/<Mx>-<slug>.md`, set the index to `drafting`,
  and to `approved` only when Alexey says so.
- After approval, implement the milestone **one step card at a time**. Each card goes to a **fresh**
  `step-implementer` subagent (Sonnet). Hand-off between steps is the commit plus the step's entry
  in `docs/design/<Mx>-progress.md`, not an agent's memory. Re-deriving context from a ~5k-token
  card costs cents. Keeping a 600k-token agent alive costs about $0.18 per turn and $3–4 every
  time it is resumed after a pause, so **do not resume** an agent with SendMessage except for a
  quick follow-up within ~5 minutes of its hand-back, while its context is under ~150k tokens.
- **Model per card.** Cards are Sonnet by default. A card marked `model: opus` (the hardest
  geometry or algorithm design) is dispatched with `model: "opus"` on the Agent call. If a
  Sonnet agent fails a card twice, re-dispatch that card on Opus; don't add more Sonnet retries.
- Independent cards (the card says `parallel-ok`) may run two at a time. Default is sequential.
- **Keep the orchestrator lean.** State lives in files: the index, the progress files, DECISIONS,
  memory. Never read agent transcripts or large logs into this session; summarise them with
  `tools/usage_report.py` or a one-off script. After a doc is approved, and after each review
  checkpoint, write a 10-line status note to memory and tell Alexey to `/clear`, because a long
  orchestrator context is paid again on every turn.
- **No unattended resumes across usage windows.** Don't schedule a resume to fire as soon as the
  5-hour window resets unless Alexey asks. Back-to-back windows are what exhausted the weekly
  limit on 14 Nov.
- Relay questions: collect the step agents' open questions, put them to Alexey (batched, each with
  the agent's recommendation), and send the answers back. Never invent an answer on Alexey's behalf
  for anything marked as his decision.
- FMG material (`~/probe/FMG`) is private beyond upstream FMG 1.157.0. Read it as needed, restate only
  what a Burgwright doc needs; never copy those files into this repo (CityParams v1 is the exception,
  already in `docs/external/`).
- Guard contracts: when a step agent reports that an upstream contract must change, run the
  change through `design-doc-amender-v2` on the **owning** doc. After Alexey approves, fold it
  (Phase 6), apply its "Downstream contracts" to the listed docs' Section 0, and dispatch its
  Re-issue list, each card to a fresh agent.
- Keep milestones sequential where the index says they depend on each other. M1's data model and
  operation registry are load-bearing; nothing downstream is drafted against a model that is not
  `approved`.

## Dispatch prompt checklist

A dispatch is **the step card, verbatim from the doc's §10**, plus at most a few lines:
- the milestone id, the doc path, and the progress file path;
- the phase (implement / amend), and for an amendment, the amendment's patch IDs this card covers;
- answers Alexey has already given that bear on this card (not the whole interview);
- that the agent is in **agent mode** for the skills (no direct questions to the human; return them).

Don't paste roadmap text, upstream docs, earlier reports or reading lists into a dispatch. If a card
needs more context than its `§` references give, fix the card in the doc.

## Review checkpoints

At a checkpoint (e.g. a gallery review), batch everything for Alexey into one message: what to look
at, the agents' open questions each with a recommendation, and the decisions only he can make. Turn
his answers into one `design-doc-amender-v2` run, then dispatch the cards it marks for re-issue, each
to a fresh agent.

## Things only Alexey decides

Roadmap open questions (OQ-2, OQ-3, OQ-5 and any new ones), design-doc approval, adding runtime
dependencies beyond the pre-approved polygon library, licensing questions, and anything that touches
the FMG project or claude.ai artifacts he owns.
