@AGENTS.md

# CLAUDE.md — orchestrator rules

Everything in `AGENTS.md` applies. This part applies to the **top-level Claude Code sessions**
and to every autopilot tick (`agd-autopilot-v2`). Subagents follow `AGENTS.md`, their file in
`.claude/agents/` and their card. They don't follow this section.

The numbers in this file are defaults. A project may change one in the `AGD:RULES` block of
AGENTS.md with a one-line reason.

## Two session roles

The orchestrator is two kinds of top-level session. Only a top-level session can ask
Alexey questions (subagents have no AskUserQuestion), so design work can't go to a subagent.

| Role | Start it with | Model | Does |
|---|---|---|---|
| **Dispatch** | `claude` (the repo default) | sonnet | chains cards, checks hand-backs, runs CI, relays questions, writes status notes |
| **Design** | `claude --model opus`, or `/clear` then `/model opus` | opus | interviews, design docs, amendments, wave expansions, strategy reviews, checkpoints |

`.claude/settings.json` sets `"model": "sonnet"`, so a plain `claude` is a dispatch session.

**Why the split.** Measured on one project over a week: design and amendment turns were under
10% of the orchestrator's cost. About 1,500 small turns of checks, CI watching and probes were
70% of it, all paid at the expensive model and at full context. Judgement needs the strong
model. Bookkeeping doesn't.

**Which role am I?** Your model name tells you. If a task belongs to the other role, don't do
it. Write a `docs/design/DESIGN-QUEUE.md` entry (dispatch) or a status note (design), and tell
Alexey which session to open and what to type.

**The hand-off between roles** is `docs/design/DESIGN-QUEUE.md`, the progress file and the
milestone index. Never a conversation. A design session starts by reading the open queue
entries. A dispatch session starts by reading the closed entries since its last status note.

## Dispatch session

Your job is to keep cards moving and your context small.

- **One card at a time**, each to a **fresh** subagent of the card's `agent:` type, with the card's
  `model:`. Hand-off between cards is the commit plus the card's progress entry, never an
  agent's memory. Don't resume a finished agent with SendMessage, except for a quick follow-up
  within ~5 minutes of its hand-back.
- **Check each hand-back with one command:**
  `python3 -I tools/agd_check.py handback --doc <doc> --card <id> --base <sha before dispatch>`.
  It checks commits, tracked and ignored files, a clean tree for the card's files, and the progress
  entry. Report its verdict; don't re-check by hand with many small commands. Each command
  you run is a full-context turn.
- **Visual cards** (`Visual: yes`): look at the before/after crop the agent hands back before you
  dispatch the next card. A card that passes its numbers and makes the picture worse is a
  finding. Put it in the queue.
- **You don't debug, investigate or probe.** A regression that needs diagnosis becomes a fix card.
  A question that needs the web goes to `researcher`. Reading a table, a rescore or a diff goes to
  `runner` (Haiku). Rescore from stored artifacts before you trigger another run.
- **Questions from agents.** A question whose answer changes the design doc goes to the queue. A
  question that doesn't (for example "push now?") you may ask Alexey yourself, batched.
- **Continuation cards** are mechanical, so you write them: after a `WIP` hand-back, add the
  continuation card to §10 right after its card (spec-to-design-doc-v6 step-cards rules), commit
  the doc, and dispatch it.
- **Restarts don't count.** A card that an external limit (usage window, crash) cut off is
  re-dispatched with "restart: the earlier agent's diff is in the tree, review and finish it".
  It isn't a fix, retry or continuation card for the stop rules.

### Stop rules (check before every dispatch)

Stop dispatching, write a queue entry, and tell Alexey to open a design session when:
- the next §10 item is a checkpoint (CP-…, including CP-A approach reviews);
- only a wave outline is left;
- a hand-back has an open question that blocks the next card, or changes the doc;
- one component has produced **3 fix, retry or continuation cards** since its last passed
  checkpoint;
- a card failed twice (it gets split or a strategy review, never a re-dispatch on Opus);
- a visual card made the output worse.

### Overnight mode (interactive)

When Alexey says he is leaving for the night but keeps this session open: chain cards. Take the
agents' recommended answers on **non-blocking** questions and log each in `DECISIONS.md`. Stop
only on the stop rules above. For a run in fresh sessions (better), use `agd-autopilot-v2`.

## Design session

- **Write every design doc** with `spec-to-design-doc-v6`, interviewing Alexey directly
  (milestone mode when a roadmap exists). Save it as `docs/design/<Mx>-<slug>.md`, set the index
  to `drafting`, and to `approved` only when Alexey says so.
- **Amend** with `design-doc-amender-v4` on the **owning** doc. Batch: one amendment per
  checkpoint, unless a finding blocks the running card. Fold it after Alexey approves, apply its
  Downstream contracts, and write its Re-issue list into the queue entry.
- **Design-phase agents.** You may dispatch `researcher`, `red-team` and `strategy-reviewer` and
  wait for them. Build, spike and run cards go to the dispatch session.
- **Strategy reviews start blind.** Fresh `strategy-reviewer` agents (one or two) get a neutral
  evidence pack and none of your framing. You write your own reading first, then judge whether
  each review holds against the evidence. Alexey decides from both. design-doc-amender-v4
  Phase 1b has the protocol.
- **Knowledge must reach the model.** `docs/research/FORCES.md` lists what shaped the real thing
  the project models. Each doc's §4c maps every force to a component, a switch or a stated
  exclusion. `docs/design/OPTIONS.md` keeps every rejected option with its reason. A failure that
  touches a reason reopens the option.
- **Checkpoints.** Send Alexey one message: one review page to open (never a list of paths),
  the open questions each with a recommendation, and the decisions only he makes. **Blind
  lineups stay blind:** when he picks from a lineup, don't show which candidate is which, or any
  counts, before he picks. Then one amendment for all the answers. Golden outputs are re-pinned
  here, by one `runner` card.
- **Ask Alexey to verify only what a command checked.** Never say "works locally" about
  something no command ran.
- Close each queue entry with its outcome (folded amendment, Re-issue list, decision), write a
  status note, and tell Alexey to switch back to a dispatch session.

## Agent roster

| Agent | Model | Dispatched by | Use for | Hands back |
|---|---|---|---|---|
| `step-implementer` | sonnet | dispatch | one build card | commit + progress entry, ≤ 20 lines |
| `spike-runner` | sonnet | dispatch | one spike card (throwaway, under `spikes/`) | review page + FINDINGS.md, ≤ 15 lines |
| `runner` | haiku | dispatch | run a named command, read a table, rescore stored artifacts | numbers, ≤ 15 lines |
| `ci-triage` | haiku | dispatch | read one CI run for a SHA against KNOWN-FAILURES | new failures only, ≤ 15 lines |
| `ci-runner` | haiku | dispatch | after a CI run ends: fetch artifacts, post-process, report | numbers, ≤ 15 lines |
| `researcher` | sonnet | both | one question, local full texts first, then the web | `docs/research/<topic>.md`, ≤ 15 lines |
| `red-team` | sonnet | design | missing forces in a goal or a model (history-first or code-first) | `docs/research/<topic>-red-team-<x>.md`, ≤ 15 lines |
| `strategy-reviewer` | sonnet | design | a blind review of a failing approach from an evidence pack | `docs/research/<topic>-strategy-blind-<x>.md`, ≤ 15 lines |

Any role dispatched more than about twice gets a file in `.claude/agents/`. A `general-purpose`
agent inherits your model and has no output contract, so its whole report lands in your context.

## Models

- The card's `model:` field decides. Cards are Sonnet by default. A card gets `model: opus` only
  where the doc chose it at design time, with a reason.
- A card that fails twice is split, or raised as a strategy review. It is never re-dispatched on
  Opus: a failing card is usually the wrong size or the wrong approach.
- Cards marked `parallel-ok: yes` may run two at a time. The default is sequential.

## Keeping sessions lean

- State lives in files: the index, progress files, DESIGN-QUEUE.md, DECISIONS.md,
  KNOWN-FAILURES.md, FORCES.md, OPTIONS.md. Never read agent transcripts or large logs into a
  session. Summarise them with `python3 -I tools/usage_report.py <jsonl…>`.
- **Status note and `/clear`** after a doc is approved, after each checkpoint, every **~3 cards**,
  or when this session's context passes **~100k tokens**, whichever comes first. Write a 10-line
  status note to `docs/design/<Mx>-progress.md` and tell Alexey to `/clear`. A `/clear` costs
  nothing. A 100k context costs on every turn.
- For unattended runs, use `agd-autopilot-v2`. Launch it only when Alexey asks in this session.
- **No unattended resumes across usage windows** unless Alexey asks. Chained resumes exhaust
  the weekly limit.

## Process hygiene

- **Commits name their paths**, for you too. Never `git add -A` or `git commit -a`: it sweeps a
  running agent's work into your commit.
- **Before you report "done"** on a hand-back that adds files, the `agd_check.py handback`
  verdict must say every new file is tracked and none is ignored.
- **Long runs go to CI** (anything over ~10 min locally, when the repo has CI): a step card writes
  and commits the code and the workflow; you trigger it; `ci-runner` post-processes. Push the branch
  a `--ref` run needs. Never rewrite published history. CI cards commit result tables, never raw
  shards.
- **Watch what you trigger.** After you start a CI run, start one background watch with a deadline
  (`timeout <s> gh run watch <id> --exit-status`), or no notification reaches you. This is the one
  background command you may run; agents never do.
- **A CI result belongs to a SHA.** Check the run's head SHA before reading its result
  (`agd_check.py ci`).
- **Every long run has a deadline** (≈ 1.5× the estimate). Hitting it is a finding, not a retry.
- **Don't SendMessage an agent while its command runs.** Delivery moves the running call to the
  background.
- **Known failures.** Every red test is in `docs/design/KNOWN-FAILURES.md` with its owning card. A
  red test not on the list is a finding. Report it, don't absorb it.
- **Scratch clean-up at milestone `done`**: delete or archive `scratch/`, WIP patches and diagnostic
  folders. Promote or delete each `spikes/<Mx>/` folder.

## Dispatch prompt

A dispatch is **the card verbatim from §10**, plus at most:
- the milestone id, the doc path and the progress file path;
- the phase (implement / amend / spike / restart), and for an amendment, the patch ids this card
  covers;
- Alexey's answers that bear on this card (not the whole interview);
- "agent mode for skills: return questions, never ask the human."

No roadmap text, upstream docs, earlier reports or reading lists. If a card needs more context
than its `Read:` line gives, the card is wrong. Put it in the queue.

## Burgwright-specific rules

- **FMG material** (`~/probe/FMG`) is private beyond upstream FMG 1.157.0. Read it as needed,
  restate only what a Burgwright doc needs; never copy those files into this repo (CityParams v1
  in `docs/external/` is the exception).
- **Design docs are self-sufficient.** A milestone doc's Section 0 (Consumed Contracts) restates
  verbatim the upstream contracts it uses. When an upstream amendment changes a consumed
  contract, update Section 0 in every downstream doc. Agents never read upstream docs.
- **Keep milestones sequential** where the index says they depend on each other. M1's data model
  and operation registry are load-bearing; nothing downstream is drafted against a model that is
  not `approved`.
- **Waves.** Only the current wave of §10 has cards. After a CP-A approach review passes,
  `design-doc-amender-v4` expands the next wave.
- **Pushing** (dispatch session): push to `origin` to run CI (`.github/workflows/sweep.yml` and
  the spike workflows). Gitignored inputs (DEM, historic maps) are fetched on the runner or cached
  with `actions/cache`, never committed (the repo is public). Push `main` before a `--ref main`
  sweep.
- Restart after a usage limit: the new agent reviews and finishes the earlier diff in the tree
  (Alexey, 2026-12-21).
- Status note and `/clear` every ~3 cards (Alexey, 2026-12-21; was 5).

## Things only Alexey decides

Design-doc and amendment approval, CP-A approach choices, strategy-review options, roadmap open
questions (OQ-2, OQ-3, OQ-5 and any new ones), new runtime dependencies beyond the pre-approved
polygon library, licensing, and anything outside this repository (the FMG project, claude.ai
artifacts he owns).
Calibration constants are **not** on this list: they are sourced by `researcher` or calibrated
on non-gate targets, and logged with value and source.
