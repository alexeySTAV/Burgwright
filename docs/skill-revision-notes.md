# Skill revision notes

Lessons from running Burgwright that belong in the AGD skills (init-agd-repo-v2, spec-to-design-doc-v5,
design-doc-amender-v3). Rewritten 2026-12-10, sorted by reach: **generic** lessons go into the
skills; **repo-only** ones stay in this repo; **dropped** ones are listed so they aren't re-added.
Each entry: the change, the skill/template it goes to, why (the incident), and what is already
applied here.

## 1. Generic — agent rules (init-agd-repo: AGENTS.md, step-implementer template)

- **Foreground runs only; turn budget.** Ban run_in_background, `&`, sleep and wait loops for
  agents; every long run is one blocking command under `timeout`, shrunk if it can't fit. Agents
  hand back by ~turn 45 of 80 (step-implementer.md) with a WIP entry. *Why:* M2 29b's first agent polled a background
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

- **Ship a `red-team` agent next to `strategy-reviewer` (2026-12-17).** A blind audit of one model
  or design that keeps failing. It looks for missing forces: variables, mechanisms, feedbacks and
  couplings that shaped the real thing but are absent or one-way in the model. It doesn't look for
  strategy options. It gets raw evidence and a lens (history-first or code-first) and writes
  `docs/research/<topic>-red-team-<x>.md`. Use it before or instead of strategy-reviewer when gaps
  persist after retunes. Target: init-agd-repo agent set. *Why:* the society sim failed gate v4
  after calibration. Its brief is to find forces the model lacks, not to rank options. It
  complements blind strategy reviewers, which work from the same evidence. *Applied:*
  `.claude/agents/red-team.md` (701183e), used in the 2026-12-20 strategy review.
- **Ship `ci-runner` and `ci-triage` agents on Haiku.** ci-runner pushes, triggers one workflow,
  watches it, fetches artifacts and hands back numbers. ci-triage reads one run for a SHA against
  KNOWN-FAILURES. Target: init-agd-repo agent set. *Applied:* `.claude/agents/ci-runner.md`
  (23d8c7c), `ci-triage.md`. Lesson: a Haiku ci-runner handed back mid-watch, so the orchestrator
  triggers and background-watches, and the ci-runner does only the post-processing.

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
  until Alexey asked. *Applied:* CLAUDE.md "Process hygiene" (2026-12-21; was memory only).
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

- **Long runs go to CI (Alexey, 2026-12-18).** Anything over ~10 min local (sweeps, calibration,
  dev runs) runs on GitHub Actions. A Sonnet agent writes and commits the code (and the workflow,
  if new); the orchestrator triggers; a Haiku ci-runner fetches and post-processes. With a public
  repo, gitignored inputs are fetched on the runner or cached (`actions/cache`), never committed.
  CI cards commit only result tables, never raw shards. Push the branch a `--ref` run needs; never
  rewrite published history. Target: init-agd-repo CLAUDE.md template + a workflow skeleton.
  *Why:* local sweeps blocked the owner's machine for hours, and auto-backgrounded agent runs
  polled at full context. One CI card committed 38 MB of shards (b74d1bd, pushed, kept).
  *Applied:* CLAUDE.md "Process hygiene", `.github/workflows/{sweep,society}.yml`, ci-runner.md.
- **Simple run checks go to Haiku; existing artifacts before a re-run (2026-12-18).** A diagnostic
  that is reading a table, a rescore or a diff goes to a Haiku runner, not to Sonnet or the
  orchestrator. Rescore from stored CI artifacts before triggering another run. *Why:* S10m2b
  found a stale-row bug in ~5 min on Haiku; rescoring the stored artifacts took 48 s, against
  minutes for a CI rerun. *Applied:* memory only.
- **The orchestrator verifies that new files are tracked (2026-11-29).** On each hand-back that
  adds files, run `git ls-files` / `git check-ignore -v` on them before reporting "done" or
  "works". Complements the agent-side finish check (§1). *Why:* the vendored polygon-clipping `dist/` (M2
  Step 21) was ignored by the repo-wide `dist/` rule for days, so a clean clone had no clipper,
  and the owner had been told vendoring "locally is completely fine" without a check. *Applied:* memory only.
- **Ask the owner to verify only what was checked.** Don't tell the owner "works locally" about
  something no command checked. Same incident as above.
- **Unattended runs (target: agd-autopilot).** (a) Don't chain resumes across usage-window resets
  unless the owner asks. *Why:* chained resumes exhausted the weekly limit three times (14 Nov,
  weeks of 1 and 8 Dec). *Applied:* CLAUDE.md. (b) Headless ticks failed four runs: acceptEdits
  denied compound shell commands (fix: `--permission-mode auto`), and a tick dispatched a
  background Agent and then exited, killing it. The skill must dispatch in the foreground inside a
  tick and pick a permission mode that allows the repo's commands. Don't relaunch autopilot after
  such failures unless the owner asks. *Applied:* memory only (feedback-autopilot-headless).
  (c) **Overnight mode, interactive (2026-12-09):** when the owner leaves for the night, chain
  cards, take the agents' recommended answers on non-blocking questions and log each one in
  DECISIONS.md. Stop only on true blocks: checkpoints, owner-only decisions, stop rules.
- **Already in init-agd-repo-v2, listed so they aren't re-proposed:** dispatch = the card verbatim
  plus ids, phase and answers; a fresh agent per card, no SendMessage resume; stop rules (failed
  twice → split or strategy review, never Opus; 3 fix cards → strategy review); a model per card
  with Sonnet as default, and `parallel-ok`; batched question relay and the owner-only decision
  list; the checkpoint protocol (one message, one amendment per checkpoint, re-pin there).

## 3. Generic — doc and card design (spec-to-design-doc-v5, design-doc-amender-v3)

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

- **Look at renders between cards (2026-12-10).** A card that changes judged visual output (streets,
  plots, buildings, maps) hands back a before/after crop. The orchestrator views it before
  chaining the next card, and views the gallery before presenting a checkpoint. Target:
  spec-to-design-doc card template + CLAUDE.md. *Why:* at cp7, about 35 fix cards passed their
  numeric checks while the maps got worse than at cp6. *Applied:* memory only.
- **One review page per visual checkpoint (2026-12-16).** Renders for the owner go on one page:
  side by side, the reference next to each candidate, a shared control. Never a list of
  per-town paths. Every spike card for a visual checkpoint ends by regenerating that page. Target:
  spike card template. *Why:* at CP-look (2026-12-16) the owner had to "jump several depth levels up and
  down" to open 12 time-lapses one by one.
  *Applied:* memory; spike cards (e.g. `out/board.html`).
- **Blind lineups stay blind (2026-12-16).** When the owner picks from a lineup, don't show
  per-kind counts or which candidate is which before he picks; lineup agents' counts go to the
  orchestrator only. Target: amender / checkpoint wording. *Why:* the owner (CP-X): counts prime his picks and weaken the blind
  protocol. Checkpoint messages give the sheet path and total panel count at most. *Applied:* memory only.
- **No numeric push in judged spikes (2026-12-16).** In a spike judged by eye, measures go to the
  agent as context to report, never as goals, unless the card makes them gates. Target:
  spike-runner template and the dispatch rule. *Why:* K1b hatched plots to hit K0's density and was
  rejected by eye. *Applied:* memory only.
- **Abstract stages get automatic gates, not the owner's eye (2026-12-16).** An intermediate stage
  whose output the owner can't judge (an abstract simulation map) gets an automatic gate with a
  held-out report. The CP-A shows him only judgeable output. Never patch an emergent outcome
  with a hard-coded rule; fix the mechanism. Target: spec-to-design-doc CP-A guidance. *Applied:*
  memory; SPIKE.md gates.
- **Calibration constants are not owner questions (2026-12-16).** Free model constants go to
  research agents (sourced value) or to calibration on non-gate targets, logged with value and
  source in DECISIONS.md or the parameter ledger. A new mechanism is a new model: recalibrate
  its stand-ins, and the gate only validates. Don't keep an old constant because it passed
  before. Target: amender / orchestrator rules. *Applied:* memory; params.toml tags.
- **Research cards read local full texts first (2026-12-16).** A researcher card names local
  sources (`docs/research/thirdparty/`) on its Read line. The agent reads them before the web and
  cites page numbers. Target: researcher template + card Read line. *Why:* the G0 prior-art research
  rested on search abstracts and memory while Weber 2009 and other papers sat in thirdparty/. The
  cause was the orchestrator's card, which had no Read line. Before dispatching a researcher, list
  the matching files in the prompt. *Applied:* memory only.

## 4. Repo-only (stay in Burgwright files, not the skills)

- Probe naming `scripts/_<card>*.ts`; Node 22 path and `timeout 115` in dispatches.
- Sweeps run on GitHub Actions (`sweep.yml`, `gallery.yml`); push `main` before `--ref main`.
- Transcendentals from `math/det.ts`; `npm run detlint` after touching `packages/*/src`.
- `pc-budget.ts` in git history for clipper freezes (CONTRIBUTING.md).
- Ping the owner with `notify-send -w` when something needs him (not for routine progress).
- Owner direction, not process: streets and buildings are one fabric (no split); the society sim
  reset (2026-12-16, branch `society-sim`, no Watabou references); optimise the generator itself,
  CI sharding is no answer to performance.

## 5. Dropped (don't re-add)

- *Sonnet by default after the weekly limit* — an account budget, not a skill rule; CLAUDE.md's
  per-card model rule covers the generic part.
- *Stop finished agents (TaskStop)* — harness-version trivia.
- *"step-implementer has no web tools, so use general-purpose"* — superseded by "agent definitions
  pin model and output" (§2).
