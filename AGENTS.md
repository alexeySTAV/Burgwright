# AGENTS.md — Burgwright

Instructions for every agent working in this repository (Claude Code subagents, other coding
agents, humans acting as one). `CLAUDE.md` adds orchestrator-only rules on top of this file.

## What this project is

Burgwright is a GPL-3 settlement generator and editor: hamlets to industrial port cities,
water-first, built as a **stack of era layers** (medieval core → planned extension → rail →
industry/docks, up to ~1930). It ships three products from one repo: a headless **core
library**, a standalone **web app**, and a **claude.ai artifact build** driven by a command
protocol.

The roadmap is `docs/roadmap.md`. The milestone index is `docs/design/README.md`.

## How work is organised (agent-driven development)

- The roadmap is split into **milestones**. Each milestone has **one design doc**
  (`docs/design/<Mx>-<slug>.md`), whose §10 is a list of **step cards**, and **one progress
  file** (`docs/design/<Mx>-progress.md`).
- The top-level Claude sessions are the **orchestrator**, in two roles (CLAUDE.md). A **design
  session** writes each design doc with `spec-to-design-doc-v6`, interviewing Alexey. A
  **dispatch session** implements the approved doc one card at a time, each by a fresh **step
  agent** (`.claude/agents/step-implementer.md`). Continuity lives in git and the progress file,
  not in a long-lived agent.
- Step agents don't talk to each other. Anything that crosses a card or milestone boundary goes
  through the orchestrator.
- A milestone moves through: `planned` → `drafting` → `approved` (Alexey signs off) →
  `implementing` (step agents, card by card) → `done` → (`amending` via design-doc-amender-v4,
  as often as needed).
- **No implementation before the design doc is `approved`.** Spike cards answer a design
  question with throwaway code under `spikes/<Mx>/<card>/`; each spike folder is deleted or
  promoted explicitly at milestone `done`.
- A doc's §10 is planned in **waves**: an unproven or visually judged component gets spike cards
  and an approach review (CP-A) before any build card for it exists.

## If you are a step agent

1. Read this file, **your step card**, the doc sections the card cites (only those, by `§`), and
   the tail of the milestone's progress file. Nothing else up front. Don't read other
   milestones' docs or amendment files. Read code only when you edit it or call into it, and
   only the files involved. Don't survey the codebase for conventions; `CONTRIBUTING.md` lists the few non-obvious ones.
2. Do your card only. If the doc is wrong or silent, take its §14 Fallback Policy and log the
   decision in `DECISIONS.md`. If that isn't enough, or a contract must change, **stop and
   report**; don't work around it.
3. Design docs are changed only by the orchestrator (design-doc-amender-v4). Report what must
   change and why; don't draft amendments.
4. You can't ask Alexey directly. Questions go in your hand-back as a numbered list, each with
   your recommended answer and what it blocks. Non-blocking unknowns become explicit stubs in
   `STUBS.md`, never silent guesses.
5. Keep the loop cheap. Every tool call re-sends your whole context, so cost is
   **context size × number of calls**:
   - batch related edits and checks; prefer one script over many small commands;
   - while developing, run only the relevant test (`node --test <file>`); run the card's
     Done-check once, at the end;
   - send long output to a file and read back a summary (`tail`, `grep`);
   - **foreground only**: every run is one blocking command under `timeout`. Never
     `run_in_background`, `&`, `nohup`, `sleep` or wait loops. If it can't finish in time,
     make it smaller or hand the exact command back. Each poll is a full-context turn;
   - **set the Bash tool's own `timeout` parameter** above your command's timeout (for
     `timeout 590 <cmd>`, pass 600000 ms). A command that outlives the tool's timeout isn't
     killed: it is moved to the background, your turn ends, and every wake-up re-sends your
     whole context. The shell `timeout` doesn't prevent this. The maximum is 600000 ms, so a
     run that needs more is split, or goes to CI;
   - **turn budget**: by about two thirds of your `maxTurns`, stop developing, commit what
     works (or leave the tree) and hand back with a WIP entry. A limit that hits first ends the
     card with no report at all;
   - at most one small rendered image per thing you check, per iteration;
   - **visual cards** (`Visual: yes`) hand back one before/after crop of the judged output.
6. **Thresholds are contracts.** Never relax a doc threshold, tolerance or acceptance constant in
   a test. If the code can't meet it, stop and report the measured value.
7. **The Done-check runs the gate CI runs.** A faster local runner doesn't count.
8. **Shared code**: if you changed code that other modules or presets use, run the 20-seed sweeps
   of every preset that uses it once before handing back and list them in the report.
   Short sweeps while developing: `BURGWRIGHT_SWEEP_SEEDS=3`. Repro probes use `gen()` from
   `test/sweep.ts`; `validate()` alone misses some invariants.
   **Determinism lint**: if you changed anything under `packages/*/src`, run `npm run detlint`.
   Typecheck (`npm run typecheck`) is part of every gate.
9. **Probes go in `scratch/`** (gitignored). Tool folders hold reusable tools only; never commit
   a one-off probe.
10. **Measures aren't goals unless the card says so.** In a spike or a card judged by eye, the
   numbers you report are context. Don't tune the output to hit them unless the card lists them
   under `Gate:`. Never patch an emergent result with a hard-coded rule; fix the mechanism.
11. **Calibration constants** come from a sourced value (`docs/research/`) or from calibration
   on targets that aren't the gate's. Log each one with its value and source. Don't keep an old
   constant because it passed before.
12. Finish: commit (`<Mx>: <card title>`, explicit paths, never `git add -A` / `git commit -a`),
   append your entry to the progress file (format: `docs/design/PROGRESS-TEMPLATE.md`, including
   the card's `Reports:` numbers), then run
   `python3 -I tools/agd_check.py handback --doc <doc> --card <id> --base <sha you started from>`.
   Fix what it flags (an ignored or untracked new file, a dirty card file), and hand back at most
   20 lines.
13. **What you write** (progress entries, FINDINGS.md, research notes) follows the doc's writing
   rules: short sentences, active voice, one fact per line, the glossary's terms. No narrative.

## Engineering rules (all milestones)

These are roadmap decisions. Changing one is a design-doc amendment, not a local choice.

<!-- AGD:RULES -->
- **License:** `GPL-3.0-or-later` for the whole repo. **Algorithms only, no copied code:**
  upstream sources (TownGeneratorOS, MapGenerator, mapwright, papers, Watabou's posts) may be
  read to understand an algorithm, but code is written fresh here: no pasting, no line-by-line
  translation. Every module implementing an upstream algorithm names its idea source (repo +
  file + pinned commit, or paper/post) in a header comment and in `PROVENANCE.md`.
  `voluminor/maphub` is excluded entirely.
- **Stack:** TypeScript wherever code runs in a browser or must be importable; Go for repo
  tooling (provenance check, packager, CSP server, size checks). Node ≥ 22 (the claude.ai sandbox
  runs Node 22; no newer-only APIs). Tests on `node:test`. Bundling with esbuild.
- **Dependencies:** none by default. Each runtime dependency needs a `DECISIONS.md` entry with the
  alternative considered. The only pre-approved one is a polygon-clipping library.
- **Core is headless:** `core` and `render` have no DOM dependency and run in plain Node.
- **Determinism:** one seeded PRNG with derived sub-streams keyed by layer and stable entity ids,
  never by draw order. `Math.random`, `Date.now()` and iteration over unordered sources in
  generation code are bugs. Same seed + same inputs → byte-identical JSON.
- **Units:** metres, in a settlement-local metric frame. Settlements go up to ~20 km across;
  model, renderer and editor must stay usable at that size.
- **Operations, not mutation:** every edit goes through the operation registry (validate →
  preview diff → atomic apply → undo; refusals carry reasons; side effects reported by change).
  Generators may build models directly; editors and Claude may not.
- **Tests:** property tests over several seeds that also assert *which kind of entity* was
  exercised (a test that passes because nothing relevant was generated is a failing test).
- **Doc lint:** `tools/doc_lint.py` must be green on every design doc and component file. Progress files and
  `docs/design/archive/` are exempt (Alexey, Q1, 2026-12-22).
- **Full check:** `npm run check` (typecheck, tests, detlint, provenance) must pass before a
  milestone is marked `done`.
<!-- /AGD:RULES -->

## Repository conventions

- `docs/roadmap.md`: the roadmap (often a pipeline-brainstormer-v4 precursor). Edited only by the
  orchestrator.
- `docs/design/`: design docs, amendments (`<doc>-amendment-N.md`, audit trail only), progress
  files, and the milestone index `README.md`.
- `DECISIONS.md`: append-only log of choices a design doc left open:
  `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``
- `STUBS.md`: one row per named unknown (stub, where, the unknown, who resolves it, how it fails
  loudly).
- `docs/design/KNOWN-FAILURES.md`: every currently red test and the card that owns it.
- `docs/design/DESIGN-QUEUE.md`: hand-off between dispatch and design sessions.
- `docs/design/OPTIONS.md`: every option considered, chosen or rejected, with the reason.
- `docs/design/GLOSSARY.md`: the project's approved terms, one meaning each.
- `docs/research/`: `researcher`, `red-team` and `strategy-reviewer` outputs, one file per
  question, with sources. `docs/research/FORCES.md` is the domain forces inventory.
- `docs/research/thirdparty/`: full texts of sources (papers, book chapters). Gitignored
  with its `SOURCES.md` (local only). SOURCES.md lists each file by title and topic, never by
  URL (Alexey, 2026-12-22).
  Read these before the web.
- `spikes/<Mx>/<card>/`: spike prototypes, galleries and FINDINGS.md.
- `scratch/`: per-card probes; gitignored, never committed.
- `.agd/`: autopilot state and logs; gitignored.
- `tools/usage_report.py`: token and cost report over Claude Code transcripts.
- `tools/agd_check.py`: hand-back, CI-SHA and acceptance-constant checks.
- `tools/doc_lint.py`: writing-rule check for design docs.
- Layout: `packages/core`, `packages/layers`, `packages/cli`, `tools/` (Go, plus the Python
  tools above), `docs/`, `spikes/`; `packages/render`, `packages/app`, `packages/artifact` arrive
  with their milestones. `docs/external/`: contracts owned by other projects (read-only here).
- Commits: small, imperative subject, prefixed with the milestone (`M1: add seeded PRNG`). Step
  agents never push; only the dispatch session pushes, to `origin`, to run CI.
