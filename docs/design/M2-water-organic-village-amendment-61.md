---
amendment: 61
doc: M2-water-organic-village.md
also-amends: M3a-planned-extension.md (as its amendment 10), M1-headless-core.md (§10 archive only)
date: 2026-12-22
status: folded (2026-12-22)
components: none (structure and wording only)
queue: DESIGN-QUEUE Q1
ready-to-apply: true
---

# M2 Amendment 61: split, archive and lint clean-up (no contract change)

## 0. Change set

| # | Change | Triage |
|---|--------|--------|
| C1 | Move the done and parked §10 cards of M2 and M3a, and the M1 §10, to `docs/design/archive/` | additive (no card is live in them) |
| C2 | Move the header amendment lists and "Doc fixes" lines to the archive | additive |
| C3 | Split the live M2 and M3a text into component files of ≤ 40 KB each. Section numbers stay | cross-cutting: changed data contract (where a § lives) |
| C4 | Fix the doc_lint flags in the live text with wording patches | additive (meaning is unchanged) |
| C5 | Archive the old progress entries and exempt progress files and `archive/` from doc_lint | additive |

Alexey decided this on 2026-12-22: split plus archive, do it now in one amendment, archive the
progress files and exempt them, and keep history in OPTIONS.md.

Strategy check (Phase 1b): this amendment touches no component, so no strategy review is needed.

## 1. Measured state (doc_lint, 2026-12-22)

| Doc | Size | Flags | Flags in §10 | Flags in header | Flags in live text |
|-----|------|-------|--------------|-----------------|--------------------|
| M2 | 491 KB | 1 158 | 1 122 | 23 | 13 |
| M3a | 215 KB | ~256 | ~245 | 2 | 9 |
| M1 | 60 KB | 4 | 0 | 0 | 3 (all false positives, see §5) |

M2 §10 has 326 KB of cards. Every card is done or parked. The live wave is in
`spikes/M2/society/SPIKE.md`. M3a §10 has 119 KB. The open items are 27b–27e, P7, P8 and
CP-M3a3. Everything before them is done or blocked with no commit.

## 2. Rules for the fold

- **Moves are verbatim.** A script cuts each part by its heading and writes it unchanged to its
  new file. Only §4 patches change wording. A diff check proves this: the concatenation of the new
  files, in file-map order, minus the patched lines, equals the old doc minus the patched lines.
- **Section numbers stay.** §6.4 is still §6.4, now in `M2-water-crossings.md`. Card `Read:`
  lines, Section 0 citations in M3a and code comments that cite "M2 §x" stay valid. So does every
  restated contract.
- Each file starts with one line: `Part of M2. File map: M2-water-organic-village.md.`
- The core doc keeps its path. Its new `## File map` lists each § and its file.
- `docs/design/archive/` is history. Agents never read it. doc_lint skips it.

## 3. File map

### M2 (`docs/design/`)

| File | Holds | Est. KB |
|------|-------|---------|
| `M2-water-organic-village.md` (core) | short header, File map, §1, §2, §3 (Package and wiring; Size model; Planner and FMG mapping; Invariants, tools, presets), §4, §4b, §5, §6 intro and §6.1, §9, §10 (live pointer, see below), §11, §12, §14, §15 | 27 |
| `M2-contracts.md` | Consumed contracts (Section 0), §6.7, §7, §8, §13 | 36 |
| `M2-water-crossings.md` | §3 Water and terrain, §6.2, §6.3, §6.4, §6.9 | 12 |
| `M2-town-layout.md` | §3 Town strategies, §6.5 intro, §6.5.1, §6.5.2 | 29 |
| `M2-lots-buildings.md` | §3 Shared settlement machinery (FR-30…FR-45), §3 Building derivation, §6.6, §6.8 | 25 |
| `M2-villages-townscape.md` | §3 Village strategy, §6.5.3–§6.5.9 | 25 |
| `archive/M2-section10.md` | §10 Steps 1–34e, the parked queue 31a5–33h, the wave headings | 326 |
| `archive/M2-header.md` | the header lines `Amendments:` and `Doc fixes` | 14 |

The core §10 keeps the commit rule paragraph, the burgage "Wave outline (not dispatched)"
paragraph and the "Wave: society simulation" paragraph, plus these lines:
"Done and parked cards: `archive/M2-section10.md` (history; do not read to implement). A
descope (amendment 29, option A3) revives the parked queue 31a5–33h by copying it back."

The core header becomes: Produced by, Date, Status, Intended consumer, Precursor, Depends on,
and `**Amendments:** 1–61, folded (files in this folder; list in archive/M2-header.md).`

### M3a (`docs/design/`)

| File | Holds | Est. KB |
|------|-------|---------|
| `M3a-planned-extension.md` (core) | short header, File map, §1–§5, §6.1, §9, §10 live cards 27b–27e, P7, P8, CP-M3a3, §11–§15 | 28 |
| `M3a-contracts.md` | Section 0 intro and C1 (M1 contracts), §7, §8 | 22 |
| `M3a-consumed-M2.md` | Section 0 C2–C10 (M2 contracts) | 30 |
| `M3a-planned-layer.md` | §6.2–§6.10 | 25 |
| `archive/M3a-section10.md` | §10 Steps up to 27a, P1–P6 | 111 |
| `archive/M3a-header.md` | the `Amendments:` header list | 3 |

### M1

`archive/M1-section10.md` gets M1 §10 (M1 is done). The M1 core keeps everything else. It drops
under 40 KB if §10 is ≥ 21 KB. The fold measures this. If it stays over, M1 gets `M1-contracts.md`
(§7, §8) by the same rule.

### Progress files

- `M2-progress.md` keeps the entries from `## STATUS 2026-12-19 early` (CP-A-sim1 v4) on. The
  rest goes to `archive/M2-progress-to-2026-12-19.md`.
- `M3a-progress.md` keeps the entries from `## Step P6` on. The rest goes to
  `archive/M3a-progress-to-2026-12-09.md`.
- Each file gets a first line that points to its archive.

### References to update

| File | Change |
|------|--------|
| `docs/design/README.md` | add the component files under M2 and M3a in one line each; point to the File maps |
| `CONTRIBUTING.md`, `packages/core/README.md` | the doc path stays valid; check the cited § and add the file if a § moved |
| `docs/research/generation-approach.md:502` | add the files for §6.5.1, §6.5.4, §6.5.5, §6.6, §13 |
| `AGENTS.md` `AGD:RULES` | add: "doc_lint runs on design docs and their component files only. Progress files and `docs/design/archive/` are exempt (Alexey, Q1, 2026-12-22)." |
| `tools/doc_lint.py` | no change: exemption by not passing those files |

## 4. Wording patches (live text, meaning unchanged)

M2 hard-wraps its lines, so doc_lint flags a wrapped sentence once per line. The patches cut
each sentence in place.

| Id | Where | Old | New |
|----|-------|-----|-----|
| W1 | M2 §3 FR-32 (line 383) | `In organic towns every block is fully partitioned into lots (§6.5.1 step 8); the garden, orchard and freed-land rules above remain as safety rules for the later passes [Amendment 20].` | `In organic towns every block is fully partitioned into lots (§6.5.1 step 8). The garden, orchard and freed-land rules above remain as safety rules for the later passes [Amendment 20].` |
| W2 | M2 §3 FR-33 (lines 386–387) | `tight around the **core**: the footprint polygon (§6.5.1 step 3) [Amendment 20], offset outward 15 m, simplified to 8–40 vertices, no interior angle under` | unchanged. It is restated verbatim in M3a C4. A long contract line is accepted (see §5) |
| W3 | M2 §3 FR-34 (line 401) | as W2 | unchanged, for the same reason |
| W4 | M2 FR-86 | `INV-L1/L2 no longer exempt \`test.*\` layers (M1 amendment 4 fixed test.hamlet).` | `INV-L1/L2 apply to \`test.*\` layers too (M1 amendment 4).` |
| W5 | M2 §6.5.2 | `PROVENANCE keeps a line that the idea source (TownGeneratorOS wards) is no longer used.` | `PROVENANCE keeps a line that says the code does not use the idea source (TownGeneratorOS wards).` |
| W6 | M2 §6.6 corner plots | `gets a side-street house as before.` | `also gets a side-street house.` |
| W7 | M2 §13 Built cover | the line `- Built cover [Amendments 12, 21, 23]: … by eye.` | split at each `;` and `.` into four sentences. Values unchanged |
| W8 | M2 §13 major bank | `Per-seed floors and sweep medians apply to every major bank: a bank (side of every river) holding ≥ MAJOR_BANK_SHARE = 20% of the measured lots' area (core lots for core compactness, formal lots for overall).` | `Per-seed floors and sweep medians apply to every major bank. A major bank is a side of a river that holds ≥ MAJOR_BANK_SHARE = 20% of the measured lots' area. Core compactness counts core lots; the overall measure counts formal lots.` |
| W9 | M2 §13 Street net | the line `**Street net** [Amendment 20] … "perfect").` | one bullet per rule (degree, angle median, main streets on the plaza, dead-end tracks). The last sentence ("Alexey accepts…") goes to `archive/M2-header.md`; it is history |
| W10 | M3a C4 INV-T1 (line 388) | `Empty = not covered by a non-demolished lot (…), or a wall or citadel-wall corridor (wall width + 2 m).` | unchanged. It restates M2 verbatim. See §5 |
| W11 | M3a §6.9 popMin | `great no longer needs a capital. [VERIFY]` | `great needs no capital. [VERIFY]` |
| W12 | M3a header | the long `Status:` and `Depends on:` lines | one fact per line. The `Amendments:` list goes to `archive/M3a-header.md` |

## 5. Owner's change at approval (2026-12-22)

Alexey: "No long sentences - the lint must be green. Period. Rephrase the contracts and keep the
rephrasing everywhere it's restated." So no flag is left as it is:
- W2, W3 and W10 are reworded. Each M3a Section 0 copy gets the same new wording.
- The false positives are reworded too: "used to" (M1 FR-17; M2 §7.2 and M3a C2), "as before"
  (M1 undo), and "probably" (the §15 web-policy question in M1, M2 and M3a).
- INV-T1, INV-T2, the town outline, FR-33 and FR-34 now use the same sentences in M2 and M3a.
- The six live M3a cards and the perf-track rules are cut to ≤ 20 words per sentence (the card limit).
- The M2 §10 wave list is shortened, and the old text moves to `archive/M2-header.md`.
## 6. Impact table (C3, the only cross-cutting change)

| Consumer | Decision | Why |
|----------|----------|-----|
| Card `Read:` lines that cite `M2 … §x` (SPIKE.md, M3a §10 live cards) | UPDATE: the fold adds the file name after the § | an agent must open the right file |
| M3a Section 0 headings (`M2 §6.4`, `§7.1–7.2`, …) | UNAFFECTED | these are provenance citations; § numbers are unchanged |
| M3a C1–C10 restated text | UNAFFECTED | verbatim; no M2 contract changed |
| step-implementer rule "read only the sections the card cites" | UNAFFECTED | still holds with files |
| `agd_check.py handback --doc <doc>` | UPDATE (check at fold): the progress-file lookup must still find `M2-progress.md` from the core doc path | the core path is unchanged, so it should still work; the fold runs it once on the last card to prove it |
| doc_lint gate in CI, if any | UNAFFECTED (none; the dispatch session runs it by hand) | |
| OPTIONS.md, FORCES.md, §4c | UNAFFECTED | no force or option changes; M2 and M3a have no §4c yet (a later design session adds them) |

Contradiction check: no two contracts can disagree, because no contract text changes except
W4–W9 and W11. Those keep the values and conditions.

## 7. Re-issue list

None. No card changes. One `runner` card at fold time runs doc_lint on every new file and the
verbatim diff check.

## 8. Downstream contracts

M3a Section 0 (`M3a-consumed-M2.md`): C2 (terrain and water features), C4 (FR-33 wall line,
FR-34 summary, town outline, INV-T1, INV-T2). The wording is new and the meaning is the same. The
M2 originals carry the same sentences. No other doc restates M2 or M1 yet.

## 9. Ledger

The history of rejected and failed options goes to `OPTIONS.md`. A parallel agent seeds it from the
amendment files. It doesn't come from this fold. The archive keeps the card history.

## 10. Open questions

None blocking. M1 is included because "done cards go to archive" covers it. Say so if M1 should
stay as it is.

## 11. Fold log (2026-12-22)

- A script moved the text by line range. The verbatim check against HEAD lost 0 lines in M1, M2,
  M3a and both progress files. Only the §4/§5 patches changed wording after that.
- doc_lint is green (0 flags) on all 12 live files. The largest is M2-contracts.md at about 37 KB.
- `agd_check.py` finds `<Mx>-progress.md` from the doc's name prefix, so the core paths still work.
- AGENTS.md `AGD:RULES` now holds the doc-lint rule and the exemptions.
