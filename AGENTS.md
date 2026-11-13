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

- The roadmap is split into **milestones**. Each milestone has **one design doc** and **one owning
  agent**. The index of milestones, owners, status and the contracts each doc owns is
  `docs/design/README.md`.
- The main Claude session is the **orchestrator**. It dispatches milestone agents, relays questions
  to the human (Alexey), and resolves conflicts between design docs. Milestone agents do not talk to
  each other directly; anything that crosses a milestone boundary goes through the orchestrator.
- A milestone moves through: `planned` → `drafting` (spec-to-design-doc-v3) → `approved` (Alexey
  signs off) → `implementing` → `done` → (`amending` via design-doc-amender, as often as needed).
- **No implementation before the design doc is `approved`.** Spikes to answer a design question are
  allowed, live under `spikes/<milestone>/`, and are deleted or promoted explicitly.

## If you are a milestone agent

1. Read, in order: this file, `docs/roadmap.md`, `docs/design/README.md`, then every design doc your
   milestone depends on (listed in the index). Upstream docs are **contracts**, not suggestions.
2. Write or change only your own design doc (`docs/design/<milestone>-<slug>.md`) and the code it
   governs. If you need an upstream contract to change, **stop and report** the needed change to the
   orchestrator with the reason; do not work around it locally.
3. Design docs are written with the `spec-to-design-doc-v3` skill and changed with the
   `design-doc-amender` skill. Amendments live next to the doc as
   `<milestone>-<slug>-amendment-N.md` and the doc header lists them.
4. You cannot ask Alexey directly. Questions go back to the orchestrator in your final report, as a
   numbered list, each with your recommended answer and what is blocked until it is answered.
   Non-blocking unknowns become explicit stubs (see `STUBS.md` convention below), never silent guesses.
5. Finish with a report: what changed (files), what was verified and how, open questions, decisions
   taken (also logged in `DECISIONS.md`), and anything that ripples into other milestones.

## Engineering rules (all milestones)

These are roadmap decisions. Changing one is a design-doc amendment, not a local choice.

- **License:** GPL-3.0 for the whole repo. Code copied from upstream keeps its origin recorded:
  every source file that contains ported or copied code carries a provenance header naming the
  upstream repo, file and pinned commit; files written from ideas name the idea source instead.
  The canonical table is `PROVENANCE.md` (created in M1). Watabou's closed MFCG: **ideas only,
  never code**. `voluminor/maphub` is excluded entirely.
- **Stack (low-bloat tier):** TypeScript wherever code runs in a browser or must be importable;
  Go for repo tooling (provenance check, packager, CSP server, size checks). Node ≥ 22 (the claude.ai
  sandbox runs Node 22 — do not use newer-only APIs). Tests on `node:test`. Bundling with esbuild.
- **Dependencies:** none by default. Each runtime dependency needs a `DECISIONS.md` entry with the
  alternative considered. The only one pre-approved by the roadmap is a polygon-clipping library.
- **Core is headless:** `core` and `render` have no DOM dependency and run in plain Node.
- **Determinism:** one seeded PRNG with derived sub-streams keyed by layer and stable entity ids,
  never by draw order. `Math.random`, `Date.now()` and iteration over unordered sources in generation
  code are bugs. Same seed + same inputs → byte-identical JSON.
- **Units:** metres. Coordinates are in a settlement-local metric frame.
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
- Commits: small, imperative subject, prefixed with the milestone (`M1: add seeded PRNG`). Never push;
  never rewrite published history. The human sets up remotes.
