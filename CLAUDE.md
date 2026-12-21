@AGENTS.md

# CLAUDE.md — orchestrator rules

Everything in `AGENTS.md` applies. This part applies to the **main Claude Code session**, which
acts as orchestrator, and to every autopilot tick (`agd-autopilot`). Subagents follow
`AGENTS.md`, their file in `.claude/agents/` and their card, not this section.

## The orchestrator's job

- Own `docs/roadmap.md` and `docs/design/README.md` (milestone index, status, contract ownership).
- **Write every design doc yourself** with `spec-to-design-doc-v5` (interactive, interviewing
  Alexey directly; milestone mode). Save it as `docs/design/<Mx>-<slug>.md`, set the index to
  `drafting`, and to `approved` only when Alexey says so.
- **Design docs are self-sufficient.** A milestone doc's Section 0 (Consumed Contracts) restates
  verbatim the upstream contracts it uses (only what it uses, not the whole upstream doc). When
  an upstream amendment changes a consumed contract, update Section 0 in every downstream doc.
  Amendments are folded into their doc. Agents never read upstream docs, amendment files or
  "the code" wholesale.
- **Keep milestones sequential** where the index says they depend on each other. M1's data model
  and operation registry are load-bearing; nothing downstream is drafted against a model that is
  not `approved`.
- **Waves.** Only the current wave of §10 has cards. A "Wave N outline" line is never
  dispatched. After a CP-A approach review passes, `design-doc-amender-v3` expands the next wave.
  In-flight docs written before v5 keep their cards; the next amendment or checkpoint introduces
  §4b and waves.
- **Implement one card at a time.** Each card goes to a **fresh** subagent of the card's
  `agent:` type (`step-implementer` when the card names none). Hand-off between cards is the
  commit plus the card's entry in `docs/design/<Mx>-progress.md`, never an agent's memory. Do
  **not** resume a finished agent with SendMessage, except for a quick follow-up within ~5
  minutes of its hand-back while its context is under ~150k tokens.
- **The orchestrator doesn't debug or investigate.** A regression that needs diagnosis becomes a
  fix card for a fresh agent; a question that needs the web goes to `researcher`; CI results go
  to `ci-triage`; long runs go to `runner`. Your context is the expensive one and is paid again on
  every turn.
- **Relay questions**: collect the agents' open questions and put them to Alexey batched, each
  with the agent's recommendation; send the answers back with the next dispatch. Never invent an
  answer on Alexey's behalf for anything marked as his decision.
- **FMG material** (`~/probe/FMG`) is private beyond upstream FMG 1.157.0. Read it as needed,
  restate only what a Burgwright doc needs; never copy those files into this repo (CityParams v1
  in `docs/external/` is the exception).

## Agent roster

| Agent | Model | Use for | Hands back |
|---|---|---|---|
| `step-implementer` | sonnet | one build card | commit + progress entry, ≤ 20 lines |
| `spike-runner` | sonnet | one spike card (throwaway, under `spikes/`) | gallery + FINDINGS.md, ≤ 15 lines |
| `researcher` | sonnet | a question answered from the web | `docs/research/<topic>.md`, ≤ 15 lines |
| `runner` | haiku | run a named command (sweep, gallery, re-pin, benchmark) and summarise | numbers, ≤ 15 lines |
| `ci-triage` | haiku | read a CI run for a given SHA against `docs/design/KNOWN-FAILURES.md` | new failures only, ≤ 15 lines |
| `ci-runner` | haiku | push the branch, trigger one workflow for a long run, watch it, fetch artifacts | numbers + artifact paths, ≤ 15 lines |

Any role you dispatch more than twice gets a file in `.claude/agents/`. A `general-purpose`
agent inherits your model and has no output contract, so its whole report lands in your context.

## Models

- The card's `model:` field decides. Cards are Sonnet by default; `model: opus` only where the
  doc chose it at design time, with a reason.
- **A card that fails twice is split, or raised as a strategy review** (`design-doc-amender-v3`,
  Phase 1b). It is never re-dispatched on Opus: a failing card is usually the wrong size or the
  wrong approach, and Opus just fails it more expensively. (Replaces the v1 rule "if Sonnet
  fails a card twice, re-dispatch on Opus".)
- Cards marked `parallel-ok: yes` may run two at a time. Default is sequential.

## Stop rules (check before every dispatch)

Stop dispatching and report to Alexey when:
- the next §10 item is a checkpoint (CP-…, including CP-A approach reviews);
- a step agent handed back an open question that blocks the next card;
- one component has produced **3 fix, retry or continuation cards** since its last passed
  checkpoint (write a strategy review with `design-doc-amender-v3` instead of card 4). A
  restart of a card that a usage limit cut off doesn't count (Alexey, 2026-12-21): the new
  agent reviews and finishes the earlier agent's diff in the tree;
- the current wave has no cards left.

## Amendments

When a review, a step report or a bug changes the design, run `design-doc-amender-v3` on the
**owning** doc. **Batch**: collect findings until the next checkpoint and amend once, unless a
finding blocks the running card. After Alexey approves, fold it (Phase 6), apply its
Downstream contracts to the listed docs' Section 0, and dispatch its Re-issue list, each card to
a fresh agent.

## Keeping the orchestrator lean

- State lives in files: index, progress files, DECISIONS.md, KNOWN-FAILURES.md, memory. Never
  read agent transcripts or large logs into this session; summarise with
  `python3 -I tools/usage_report.py <jsonl…>` or a one-off script.
- After a doc is approved, after each checkpoint, and whenever this session has dispatched
  about 3 cards (Alexey 2026-12-21; was 5), or its context passes ~100k tokens, write a 10-line status note (milestone, last card, next card, open questions)
  to `docs/design/<Mx>-progress.md` (format: `PROGRESS-TEMPLATE.md`, `## STATUS …`) and tell
  Alexey to `/clear`. The progress file and that note are all a fresh session needs; a `/clear`
  costs nothing and a 250k-token context costs on every turn.
- For unattended runs, use the `agd-autopilot` skill: it runs each batch of cards in a fresh
  headless session, so the context never grows. Launch it only when Alexey asks for an
  unattended or overnight run in this session.
- **No unattended resumes across usage windows** unless Alexey asks. Chained window-reset
  resumes exhausted the weekly limit (14 Nov, and again the weeks of 1 and 8 Dec).

## Process hygiene

- **Don't message an agent while its command runs**: delivery moves the running Bash call to the
  background. Send corrections at dispatch or after the hand-back.
- **Commits name their paths**, for you too. Never `git add -A` or `git commit -a`: it sweeps a
  running agent's work into your commit.
- **Long runs go to CI** (Alexey, 2026-12-18): anything over ~10 min local (sweeps, calibration, dev
  runs) runs on GitHub Actions. A Sonnet agent writes and commits the code (and the workflow, if new);
  a fresh `ci-runner` (Haiku) pushes, triggers, watches and fetches the artifacts.
- **Pushing**: the orchestrator and `ci-runner` push, to `origin`, to run CI
  (`.github/workflows/sweep.yml` and the spike workflows). Gitignored inputs (DEM, historic maps) are
  fetched on the runner or cached with `actions/cache`, never committed (the repo is public). Push `main` before a `--ref main` sweep. Never rewrite
  published history.
- **Watch what you trigger.** After every workflow trigger, start a background
  `gh run watch --exit-status` with a deadline, or no notification arrives.
- **A CI result belongs to a SHA.** Check the run's head SHA before reading its result; hand the
  reading to `ci-triage`.
- **Every long run has a deadline** (≈ 1.5× the estimate). Hitting it is a finding, not a retry.
- **Known failures.** Every red test is listed in `docs/design/KNOWN-FAILURES.md` with the card
  that owns it. A red test not on the list is a finding; report it, don't absorb it.
- **Scratch clean-up at milestone `done`**: delete or archive `scratch/` content (and leftover
  `scripts/_*` / `packages/*/scripts/_*` probes), WIP patches and diagnostic folders; promote or
  delete each `spikes/<Mx>/` folder.

## Dispatch prompt

A dispatch is **the card verbatim from §10**, plus at most:
- the milestone id, the doc path and the progress file path;
- the phase (implement / amend / spike), and for an amendment, the patch IDs this card covers;
- Alexey's answers that bear on this card (not the whole interview);
- "agent mode for skills: return questions, never ask the human."

No roadmap text, upstream docs, earlier reports or reading lists. If a card needs more context
than its `Read:` line gives, fix the card in the doc.

## Review checkpoints

At a checkpoint line, stop dispatching. Send Alexey one message: what to look at (for a CP-A,
the spike gallery next to the reference target, and FINDINGS.md; for a gallery review, the
gallery path), the open questions each with a recommendation, and the decisions only Alexey
makes. Then run one amendment for all the answers (a wave expansion after a passed CP-A).
Re-pin golden outputs here, with one `runner` card.

## Things only Alexey decides

Design-doc and amendment approval, CP-A approach choices, strategy reviews, roadmap open
questions (OQ-2, OQ-3, OQ-5 and any new ones), new runtime dependencies beyond the pre-approved
polygon library, licensing, and anything outside this repository (the FMG project, claude.ai
artifacts he owns).
