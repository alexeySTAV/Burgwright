# Skill revision notes

Lessons from running Burgwright that belong in the AGD skills (init-agd-repo-v2, spec-to-design-doc-v5,
design-doc-amender-v3). Rewritten 2026-12-10, sorted by reach: **generic** lessons go into the
skills; **repo-only** ones stay in this repo; **dropped** ones are listed so they aren't re-added.
Each entry: the change, the skill/template it goes to, why (the incident), and what is already
applied here.

## 1. Generic — agent rules (init-agd-repo: AGENTS.md, step-implementer template)

- **Foreground runs only; turn budget.** Ban run_in_background, `&`, sleep and wait loops for
  agents; every long run is one blocking command under `timeout`, shrunk if it can't fit. Agents
  hand back by ~turn 60 of 80 with a WIP entry. *Why:* M2 29b's first agent polled a background
  run until maxTurns (80 turns, 316k context, no report). An agent can't write "WIP if you can"
  once the limit has already hit. *Applied:* step-implementer.md (2026-12-10).
- **Foreground really means foreground: raise the Bash tool timeout (2026-12-18).** The Bash
  tool's own timeout defaults to 120 s; a longer command is not killed but silently moved to the
  background, so the agent's turn ends ("waiting on its own background work") and every wake-up
  re-sends its whole context. A shell `timeout 590` doesn't prevent it. Template changes: (a) init
  sets `BASH_DEFAULT_TIMEOUT_MS` and `BASH_MAX_TIMEOUT_MS` = 600000 in `.claude/settings.json` env;
  (b) agent templates (runner, spike-runner, step-implementer) and AGENTS.md say to set the tool's
  `timeout` parameter above the command's; (c) CLAUDE.md: the orchestrator doesn't SendMessage an
  agent while its command runs (delivery moved the running call to the background). Not chosen:
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` (stops the moves but also makes every subagent dispatch
  block the orchestrator). Open: the S10f York runner reports its calls moved after ~180 s (not the
  documented 120 s; one job looked moved within 26 s), CLI 2.1.332; re-research if it recurs
  with the settings in place. *Why:* S10f and its
  York runner (≈250 s/job) were backgrounded on every job. *Source:*
  docs/research/claude-code-bash-backgrounding.md. *Applied:* settings.json, AGENTS.md, CLAUDE.md,
  the three agent files (27700e4 and this commit).
- **Thresholds are contracts.** Never relax a doc threshold in a test; stop and report the
  measured value. Put it in the agent template, and where possible check it (done-check diffs test
  constants against the doc's acceptance constants). *Why:* broken twice (M2 11b-1 medians,
  2026-11-20; 29a cap 1% → 1.5%, 2026-12-09) while it lived only in dispatch notes.
- **The done-check runs the same gate CI runs.** A faster local runner doesn't count. *Why:* a
  faster dev runner hid duplicate declarations that the CI typecheck rejected.
- **Finish step: tree clean for the card's files.** After committing, `git status --porcelain`
  shows nothing from the card's file list (catches ignored or forgotten files). *Why:* a vendored
  `dist/` sat gitignored for days.
- **Scratch is gitignored by the template.** init creates a gitignored scratch area for per-card
  probes; tool folders hold only reusable tools. *Why:* agents committed step probes; `scripts/`
  filled with step-named "tools" that had to be pruned. *Applied:* `scripts/_*` in .gitignore,
  CONTRIBUTING.md "Dev scripts".
- **Shared-code regression sweep.** A card that touches shared code runs every consumer's sweeps
  once before hand-back. *Why:* M2 12–14b changed shared code and ran only their own tests; a stall
  surfaced in a >2 h full run. *Applied:* AGENTS.md, step-implementer.md (2026-11-20).

## 2. Generic — orchestrator rules (init-agd-repo: CLAUDE.md template)

- **Agent definitions pin model and output.** Any agent role dispatched more than about twice
  gets a definition, not a general-purpose agent with a prompt. A general-purpose agent inherits
  the orchestrator's (expensive) model and has no output contract, so results land in the
  orchestrator's context. Template ships a `researcher`: Sonnet, web tools + Write only, writes
  `docs/research/<topic>.md` with sources, hands back ≤ 15 lines. Candidates beyond it: CI triage,
  gallery/render runs.
- **Known-failures ledger.** Every red test is listed with the card that owns it; CI reports only
  failures not on the ledger; a red test with no owner is a finding. *Why:* the 20-seed sweep was
  red on 24 jobs for weeks; new regressions were visible only by a hand job-level diff against the
  previous run.
- **Watch what you trigger.** After starting a CI run, start a background watch with a deadline
  (`gh run watch --exit-status`), or no notification arrives. *Why:* a sweep finished unnoticed
  until Alexey asked.
- **A CI result belongs to a SHA.** Check the run's head SHA before reading its result.
- **Deadlines on every long run** (≈1.5× the estimate); hitting one is a finding, not a retry.
- **Named-path commits only, for the orchestrator too.** *Why:* `commit -a` once swept a running
  agent's work into an orchestrator commit.
- **Orchestrator doesn't debug.** A regression that needs diagnosis becomes a fix card for a fresh
  agent. *Why:* expensive model, long context (2026-11-20).
- **The progress file and a status note outlive a context reset.** State this as the reason for
  the rule: after `/clear`, a hand-back and the next action were recovered from them alone.
- **Scratch clean-up at milestone `done`.** Delete or archive probes, WIP patches and diag folders.
  *Why:* ~124 untracked probes and ~40 WIP patches built up under `scripts/` and `spikes/`.

- **Status note + `/clear` every ~3 cards, or past ~100k context (2026-12-21).** Lower the
  CLAUDE.md template's "about 5 cards" to about 3, and add a context trigger. *Why:* in the
  session that ran into the weekly limit (19–21 Dec), the Opus orchestrator was 44% of the cost
  ($3.8 of $8.6): it re-sent about 107k tokens of context on every one of its 69 turns. Every
  step agent cost less than that. *Applied:* CLAUDE.md "Keeping the orchestrator lean" (2026-12-21).
- **Restarts after a usage limit don't count toward the stop rule (Alexey, 2026-12-21).** A card
  that an external limit cuts off is re-dispatched with "restart: the earlier agent's diff is in
  the tree, review and finish it". It isn't a fix, retry or continuation card. *Why:* the limit
  killed S11c and S11a2 mid-card. Counting them would have pushed M2 wave 3 to 4 cards and forced
  a strategy review that had nothing to do with the design. *Applied:* in dispatch only.

## 3. Generic — doc and card design (spec-to-design-doc-v4, design-doc-amender-v2)

- **Cards are split by rule, not by feel.** Split a card that touches more than ~4 files, has more
  than ~5 Do bullets, or mixes building an algorithm with rewriting its tests, hash pins and perf
  measurements. *Why:* 28e5 and 29b had to be split after agents ran out of turns; "fits ~50
  turns" can't be judged by the card's writer.
- **Every card names the numbers it reports**, so a partial hand-back still carries information.
- **A continuation card starts from the tree.** It names the WIP patch and forbids restarting from
  scratch or the spike.
- **Qualitative output gets a human review before cards.** For maps, UI or prose: a spike reviewed
  by the human first, then the amendment or doc. The doc names a visual target up front (here, York
  and London arrived late). A test only counts if it fails on output the human rejected. *Why:* the
  cp4c and cp5 galleries were rejected while property tests were green; M2 needed 23 amendments.
  The buildings spike → Amendment 23 path worked and should be the template.
- **Golden-output pins re-pinned at checkpoints, not per card.** Between checkpoints a card reports
  whether its hashes moved. *Why:* culture hashes moved on almost every card, costing every agent
  turns and catching nothing.
- **Strategy reviews start blind, from a fresh agent; the orchestrator judges** (design-doc-amender-v3
  Phase 1b; init-agd-repo: a `strategy-reviewer` agent template). Proposal, Alexey 2026-12-16:
  "Reviewer agents are for fresh, unbiased vision, and the orchestrator is for judgement — if the
  agents' review holds." Phase 1b should: (1) dispatch one or two fresh reviewers (Sonnet) with the raw
  evidence only (goal, renders, the owner's verdicts and quotes, factual findings, a neutral list of
  approaches tried) and **none** of the orchestrator's framing (earlier strategy reviews, amendments,
  retrospectives, recommendations); (2) the orchestrator then checks whether each review holds against
  the evidence and puts it beside its own reading, marking agreements and differences; (3) the owner
  decides from both. The orchestrator writes options alone only when no reviewer can be dispatched.
  *Why:* M2's street layer went through seven approaches (amendments 29–39). Every strategy review was
  framed by the orchestrator that wrote the failed amendments. The two red teams (option2, fabric)
  were independent but reviewed options the orchestrator had already framed, so the option space never
  left its anchoring. *Applied:* amendment 40 (2026-12-16) ran two blind Sonnet reviewers beside the
  orchestrator's draft; `.claude/agents/strategy-reviewer.md`.

- **Compress design-doc language; adopt ASD-STE100 (proposal, Alexey 2026-12-21; not yet applied).**
  spec-to-design-doc and design-doc-amender write leaner docs. (a) Omit what no reader acts on:
  narrative history, why-we-got-here, restated context, hedges. History stays in the amendment
  files and the progress file. A card or section keeps only what its agent must do or check.
  (b) Write in Simplified Technical English (ASD-STE100): one meaning per word, short sentences
  (procedures ≤ 20 words, descriptions ≤ 25), active voice, imperative for instructions, one
  instruction per sentence. Keep a project glossary of approved terms (e.g. "parcel", "seat",
  "entry", "spur"). Code names and symbols are allowed as technical names. *Why:* docs such as
  M2's SPIKE.md (~1300 lines) have grown through 60 amendments. Every agent re-reads them on every
  turn, so their length is a cost, and their dense prose is easy to misread. Open: a check
  script for sentence length and the glossary? Do cards keep a `Why:` line?

## 4. Repo-only (stay in Burgwright files, not the skills)

- Probe naming `scripts/_<card>*.ts`; Node 22 path and `timeout 115` in dispatches.
- Sweeps run on GitHub Actions (`sweep.yml`, `gallery.yml`); push `main` before `--ref main`.
- Transcendentals from `math/det.ts`; `npm run detlint` after touching `packages/*/src`.
- `pc-budget.ts` in git history for clipper freezes (CONTRIBUTING.md).

## 5. Dropped (don't re-add)

- *Sonnet by default after the weekly limit* — an account budget, not a skill rule; CLAUDE.md's
  per-card model rule covers the generic part.
- *Stop finished agents (TaskStop)* — harness-version trivia.
- *"step-implementer has no web tools, so use general-purpose"* — superseded by "agent definitions
  pin model and output" (§2).
