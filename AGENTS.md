# AGENTS.md — Burgwright

Instructions for every agent working in this repository (Claude Code subagents, other coding agents,
humans acting as one). `CLAUDE.md` adds orchestrator-only rules on top of this file.

## What this project is

Burgwright is a GPL-3 settlement generator and editor: hamlets to industrial port cities, water-first,
built as a **stack of era layers** (medieval core → planned extension → rail → industry/docks, up to
~1930). It ships three products from one repo: a headless **core library**, a standalone **web app**,
and a **claude.ai artifact build** driven by a command protocol.

The roadmap is `docs/roadmap.md`. Read its "Central design idea" and the steps your milestone covers
before doing anything else.

## How work is organised

- The roadmap is split into **milestones**. Each milestone has **one design doc**, whose §10 is a
  list of **step cards**, and **one progress file** (`docs/design/<Mx>-progress.md`). The index of
  milestones, status and the contracts each doc owns is `docs/design/README.md`.
- The main Claude session is the **orchestrator**. It **writes each design doc itself, interviewing
  Alexey directly** (spec-to-design-doc-v4, milestone mode), then implements the approved doc one card at a time,
  each card by a fresh **step agent** (`.claude/agents/step-implementer.md`). Continuity lives in
  git and the progress file, not in a long-lived agent. The orchestrator relays the agent's questions to Alexey and
  resolves conflicts between design docs. Step agents do not talk to each other directly;
  anything that crosses a milestone boundary goes through the orchestrator.
- A milestone moves through: `planned` → `drafting` (orchestrator + Alexey) → `approved` (Alexey
  signs off) → `implementing` (step agents, one card at a time) → `done` → (`amending` via design-doc-amender-v2, as
  often as needed).
- **No implementation before the design doc is `approved`.** Spikes to answer a design question are
  allowed, live under `spikes/<milestone>/`, and are deleted or promoted explicitly.

## If you are a step agent

1. Read this file, **your step card**, the doc sections the card cites (only those, by `§`), and the
   tail of the milestone's progress file. Nothing else up front. Design docs are self-sufficient:
   the doc's "Consumed contracts" section restates every upstream signature and rule you depend
   on, so do not read other milestones' docs or any amendment files (amendments are folded into
   their doc). Read code only when you edit it or call into it, and only the files involved. If
   the cited sections or consumed contracts turn out incomplete or wrong, report it rather than
   reading more to fill the gap. Don't survey existing code or tests for conventions: assume
   standard ones, and `CONTRIBUTING.md` lists the few non-obvious ones (testing, headers,
   determinism, plugins).
2. Implement your design doc; change only the code it governs. If the doc is wrong or silent, take
   the Fallback Policy route it defines and log it in `DECISIONS.md`; if that is not enough, or an
   upstream contract must change, **stop and report** to the orchestrator with the reason; do not
   work around it locally.
3. Design docs are changed only by the orchestrator, with the `design-doc-amender-v2` skill. Don't
   draft amendments yourself: report what must change and why (the symptom, the doc section, your
   proposed fix) in your hand-back. Amendments live next to the doc as
   `<milestone>-<slug>-amendment-N.md`, are folded into the doc, and the doc header lists them.
4. You cannot ask Alexey directly. Questions go back to the orchestrator in your final report, as a
   numbered list, each with your recommended answer and what is blocked until it is answered.
   Non-blocking unknowns become explicit stubs (see `STUBS.md` convention below), never silent guesses.
5. Keep the loop cheap. Every tool call re-sends your whole context, so cost per call is
   **context size × number of calls**. The step scope keeps the context small; you keep the
   number of calls small:
   - batch related edits and checks into one call; prefer one script over many small commands;
   - while developing, run the single relevant test file and short sweeps
     (`BURGWRIGHT_SWEEP_SEEDS=3`); run the card's done-check (and `npm run check` / full sweeps
     when the card says so) once, at the end;
   - send long command output to a file and read back only a summary (`tail`, `grep`), never the
     whole file; never re-read a truncated tool-output file in full;
   - long runs: one blocking command with a `timeout`, never background-and-poll
     (`sleep` loops, `until grep` loops, repeated `TaskStop`/`Monitor`); polling cost 78 turns and
     about 14% of M2. If a run cannot finish inside your tool's foreground time limit, do not start
     it detached and wait on it: make it shorter (cached inputs, fewer seeds, a deadline), or stop
     and hand the exact command back to the orchestrator, which runs it for you;
   - a visual self-check of generated output is fine: at most one small rendered image per thing
     you are checking, per iteration;
   - if you change shared code (code that presets or modules outside your card also use), run the
     20-seed sweeps of every preset that uses it once before handing back, and report them. A
     regression you leave behind is found much later, by a full-suite run that takes hours;
   - if you change anything under `packages/*/src`, run `npm run detlint` (seconds) before
     committing, whatever your card's done-check says. Transcendental functions come from
     `packages/core/src/math/det.ts` (or exact arithmetic / `Math.sqrt`), never inline `Math.*`.
6. Finish by committing, appending your entry to the progress file, and handing back a report of
   at most 20 lines: what changed (files), what was verified and how, open questions, decisions
   taken (also logged in `DECISIONS.md`), and anything that ripples into other milestones. The
   entry format is in `docs/design/PROGRESS-TEMPLATE.md`.

## Engineering rules (all milestones)

These are roadmap decisions. Changing one is a design-doc amendment, not a local choice.

- **License:** `GPL-3.0-or-later` for the whole repo. **Algorithms only, no copied code:**
  upstream sources (TownGeneratorOS, MapGenerator, mapwright, papers, Watabou's posts) may be read
  to understand an algorithm, but code is written fresh in this repo — no pasting, no line-by-line
  translation. Every module implementing an upstream algorithm names its idea source (repo + file +
  pinned commit, or paper/post) in a header comment and in `PROVENANCE.md` (created in M1).
  `voluminor/maphub` is excluded entirely.
- **Stack (low-bloat tier):** TypeScript wherever code runs in a browser or must be importable;
  Go for repo tooling (provenance check, packager, CSP server, size checks). Node ≥ 22 (the claude.ai
  sandbox runs Node 22 — do not use newer-only APIs). Tests on `node:test`. Bundling with esbuild.
- **Dependencies:** none by default. Each runtime dependency needs a `DECISIONS.md` entry with the
  alternative considered. The only one pre-approved by the roadmap is a polygon-clipping library.
- **Core is headless:** `core` and `render` have no DOM dependency and run in plain Node.
- **Determinism:** one seeded PRNG with derived sub-streams keyed by layer and stable entity ids,
  never by draw order. `Math.random`, `Date.now()` and iteration over unordered sources in generation
  code are bugs. Same seed + same inputs → byte-identical JSON.
- **Units:** metres. Coordinates are in a settlement-local metric frame. Settlements go up to
  ~20 km across (a capital); the model, renderer and editor must stay usable at that size.
- **Operations, not mutation:** every edit of a settlement goes through the operation registry
  (validate → preview diff → atomic apply → undo; refusals carry reasons; side effects are reported
  by change). Generators may build models directly; editors and Claude may not.
- **Tests:** property tests over several seeds that also assert *which kind of entity* was exercised
  (a test that passes because nothing relevant was generated is a failing test).

## Repository conventions

- Layout (target; M1 creates what it needs): `packages/core`, `packages/render`, `packages/app`,
  `packages/artifact`, `tools/` (Go), `docs/`, `spikes/`.
- `docs/roadmap.md` — the brainstorm/roadmap. Edited only by the orchestrator.
- `docs/design/` — design docs and amendments, one subfolder-free namespace prefixed by milestone.
- `docs/external/` — contracts owned by other projects (e.g. FMG's CityParams v1). Read-only here;
  changes happen upstream and are re-copied with the source noted.
- `DECISIONS.md` — append-only log of choices a design doc left open:
  `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``
- `STUBS.md` — one row per named unknown: stub, where, the unknown, who resolves it, how it fails
  (loudly, naming itself — never silently).
- Commits: small, imperative subject, prefixed with the milestone (`M1: add seeded PRNG`). Step agents
  never push. Only the orchestrator pushes, to `origin` (set up by Alexey), to run CI sweeps
  (`.github/workflows/sweep.yml`); never rewrite published history.
