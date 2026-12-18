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
- The main Claude session is the **orchestrator**. It writes each design doc with
  `spec-to-design-doc-v5`, interviewing Alexey, then implements the approved doc one card at
  a time, each by a fresh agent of the card's type (`.claude/agents/`). Continuity lives in git
  and the progress file, not in a long-lived agent.
- Step agents don't talk to each other. Anything that crosses a card or milestone boundary goes
  through the orchestrator.
- A milestone moves through: `planned` → `drafting` → `approved` (Alexey signs off) →
  `implementing` (step agents, card by card) → `done` → (`amending` via design-doc-amender-v3,
  as often as needed).
- **No implementation before the design doc is `approved`.** Spike cards answer a design
  question with throwaway code under `spikes/<Mx>/<card>/`; each spike folder is deleted or
  promoted explicitly at milestone `done`.
- A doc's §10 is planned in **waves**: an unproven or visually judged component gets spike cards
  and an approach review (CP-A) before any build card for it exists.

## If you are a step agent

1. Read this file, **your step card**, the doc sections the card cites (only those, by `§`), and
   the tail of the milestone's progress file. Nothing else up front. Design docs are
   self-sufficient: Section 0 (Consumed Contracts) restates every upstream signature and rule you
   depend on, so don't read other milestones' docs or amendment files. Read code only when you
   edit it or call into it, and only the files involved. Don't survey the codebase for
   conventions: `CONTRIBUTING.md` lists the few non-obvious ones (testing, headers, determinism,
   plugins).
2. Do your card only. If the doc is wrong or silent, take its Fallback Policy (§14 in v5 docs)
   and log the decision in `DECISIONS.md`. If that isn't enough, or a contract must change,
   **stop and report**; don't work around it.
3. Design docs are changed only by the orchestrator (design-doc-amender-v3). Report what must
   change and why (symptom, doc section, proposed fix); don't draft amendments.
4. You can't ask Alexey directly. Questions go in your hand-back as a numbered list, each with
   your recommended answer and what it blocks. Non-blocking unknowns become explicit stubs in
   `STUBS.md`, never silent guesses.
5. Keep the loop cheap. Every tool call re-sends your whole context, so cost is
   **context size × number of calls**:
   - batch related edits and checks; prefer one script over many small commands;
   - while developing, run only the relevant test file (`node --test <file>`) and short sweeps
     (`BURGWRIGHT_SWEEP_SEEDS=3`); run the card's Done-check once, at the end;
   - send long output to a file and read back a summary (`tail`, `grep`), never the whole file;
   - **foreground only**: every run is one blocking command under `timeout`, with the Bash
     tool's own `timeout` parameter set above it (max 600000 ms; the repo default is 600 s via
     `.claude/settings.json`, the CLI's own default of 120 s backgrounds a longer run). Never
     `run_in_background`, `&`, `nohup`, `sleep` or wait loops (polling cost 78 turns and ~14% of
     M2). If it can't finish in time, make it smaller (cached inputs, fewer seeds, a deadline)
     or hand the exact command back;
   - **turn budget**: by about two thirds of your `maxTurns`, stop developing, commit what
     works (or leave the tree) and hand back with a WIP entry. A limit that hits first ends the
     card with no report at all;
   - at most one small rendered image per thing you check, per iteration.
6. **Thresholds are contracts.** Never relax a doc threshold, tolerance or acceptance constant in
   a test. If the code can't meet it, stop and report the measured value.
7. **The Done-check runs the gate CI runs.** A faster local runner doesn't count. Typecheck
   (`npm run typecheck`) is part of every gate.
8. **Shared code**: if you changed code that other modules or presets use, run the 20-seed sweeps
   of every preset that uses it once before handing back and list them in the report. A
   regression left behind is found much later, by a full-suite run that takes hours.
9. **Determinism lint**: if you changed anything under `packages/*/src`, run `npm run detlint`
   (seconds) before committing. Transcendental functions come from
   `packages/core/src/math/det.ts` (or exact arithmetic / `Math.sqrt`), never inline `Math.*`.
10. **Probes go in `scratch/`** (gitignored). `scripts/` holds reusable tools only; never commit
   a one-off probe. Repro probes use `gen()` from `test/sweep.ts`; `validate()` alone misses
   some invariants.
11. Finish: commit (`<Mx>: <card title>`, explicit paths, never `git add -A` / `git commit -a`),
   check `git status --porcelain` shows none of the card's files (catches ignored or forgotten
   files), append your entry to the progress file (format: `docs/design/PROGRESS-TEMPLATE.md`,
   including the card's `Reports:` numbers), and hand back at most 20 lines: what changed,
   what was verified and how, open questions, decisions (also in `DECISIONS.md`), and anything
   that ripples into other milestones.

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
- **Full check:** `npm run check` (typecheck, tests, detlint, provenance) must pass before a
  milestone is marked `done`.
<!-- /AGD:RULES -->

## Repository conventions

- Layout: `packages/core`, `packages/layers`, `packages/cli`, `tools/` (Go), `docs/`, `spikes/`;
  `packages/render`, `packages/app` and `packages/artifact` arrive with their milestones.
- `docs/roadmap.md`: the roadmap. Edited only by the orchestrator.
- `docs/design/`: design docs, amendments (`<doc>-amendment-N.md`, audit trail only), progress
  files, and the milestone index `README.md`.
- `docs/external/`: contracts owned by other projects (e.g. FMG's CityParams v1). Read-only here;
  changes happen upstream and are re-copied with the source noted.
- `DECISIONS.md`: append-only log of choices a design doc left open:
  `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``
- `STUBS.md`: one row per named unknown (stub, where, the unknown, who resolves it, how it fails
  loudly, naming itself).
- `docs/design/KNOWN-FAILURES.md`: every currently red test and the card that owns it.
- `docs/research/`: `researcher` outputs, one file per question, with sources.
- `spikes/<Mx>/<card>/`: spike prototypes, galleries and FINDINGS.md.
- `scratch/`: per-card probes; gitignored, never committed.
- `.agd/`: autopilot state and logs; gitignored.
- `tools/usage_report.py`: token and cost report over Claude Code transcripts.
- Commits: small, imperative subject, prefixed with the milestone (`M1: add seeded PRNG`). Step
  agents never push; only the orchestrator pushes, to `origin`, to run CI sweeps.
