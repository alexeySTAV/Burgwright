# Design queue

The hand-off between **dispatch** sessions (Sonnet) and **design** sessions (Opus). A dispatch
session opens an entry when a stop rule fires. A design session works the open entries, closes
each with its outcome, and tells the owner to switch back. Newest at the bottom.

Kinds: `checkpoint`, `strategy-review`, `amendment` (a batch of findings), `questions`,
`wave-expansion`, `new-doc`, `card-fix` (a card that needs more context than its Read line).

```
## Q<n> — <kind> — <Mx> — open | closed <date>
- opened: <date> by <dispatch | design | owner>, after <card id or checkpoint>
- what: <one or two lines>
- evidence: <paths: progress entries, FINDINGS.md, review page, CI tables>
- questions: <1. … (agent's recommendation: …; blocks: …)>
- outcome: <amendment N folded | decision | strategy review N> ; re-issue: <card ids in order>
```

## Q1 — amendment — M1, M2, M3a — closed 2026-12-22
- opened: 2026-12-22 by dispatch, after the init-agd-repo-v3 upgrade (doc_lint run)
- what: `doc_lint.py` flags the approved design docs. Fix the writing rules without changing any contract.
  Amendment files are out of scope (Alexey: nobody reads them).
- evidence: `python3 -I tools/doc_lint.py --glossary docs/design/GLOSSARY.md --show 4000 <doc>`
  - `M1-headless-core.md`: 4 flags, 60 KB. The "used to", "as before" and "probably" hits look like false positives. Check, then reword or ignore.
  - `M2-water-organic-village.md`: ~1,160 flags (1,135 long sentences, 17 history, 5 hedge), 503 KB.
  - `M3a-planned-extension.md`: ~256 flags (245 long, 8 history, 2 hedge), 220 KB.
  - `M2-progress.md` (~940 flags, 424 KB) and `M3a-progress.md` (~286 flags, 125 KB): logs, not contracts.
  - Done already: `README.md` status line (469 words) is now five short lines.
- questions:
  1. Size: the limit is 40 KB. Split M2 and M3a, or raise `--max-kb` in `AGD:RULES` with a reason?
     (recommendation: split M2 by component, since it is 12× the limit; blocks: the size flags)
  2. Order: clean M2 and M3a through `design-doc-amender-v4` in one amendment, or in the next checkpoint's amendment?
     (recommendation: fold it into the next checkpoint's amendment; no card is running on §10 wording alone; blocks: nothing)
  3. Progress files: shorten them with a `runner` card, archive the old entries, or exempt them from the lint?
     (recommendation: archive entries older than the current wave to `docs/design/archive/` and exempt progress files; blocks: the progress flags)
  4. Do the history flags in M2 and M3a move to `OPTIONS.md` or the amendment files? Per CLAUDE.md, rejected options keep their reason in `OPTIONS.md`.
     (recommendation: yes; blocks: the history flags)
- outcome: M2 amendment 61 folded. Alexey's answers: 1 split plus archive; 2 now, one amendment; 3 archive and exempt;
  4 history to OPTIONS.md (seeded, 132 rows) and the archive. The lint must be green: contracts are reworded, and every
  restatement matches. re-issue: none. Card `Read:` lines resolve through each core doc's File map.

## Q2 — checkpoint — M2 — open (decided; amendment 62 pending)
- opened: 2026-12-22 by dispatch, after S11f (stop rule: next §10 item is CP-S11)
- what: CP-S11 owner review (amendment 60). Does a mechanism variant beat all-on on G1c/G6a/G6b/G6c; how close to the pin ceiling.
- evidence: `spikes/M2/society/out/S11/compare.tsv`, `gate_<variant>.tsv`; CI run 50874095644 (sha 30e447d); S11e/S11f entries in `docs/design/M2-progress.md`. The Ludlow/Salisbury 1850 renders (best non-pin variant beside pin) are not built yet: a `runner` card must make the one review page.
- questions:
  1. S11d2 fix card A (line-of-sight straightening, 3rd fix card) vs defer B to the planned-town wave (recommendation: B; blocks: stop-rule count)
  2. After CP-S11: planned-town spike cards (wave outline), or the (d) question (market as input to the fast generator)
- 2026-12-22 design session: reading in `docs/research/society-s11-strategy-designer.md`. Pin is no ceiling for G6;
  gate v5 fail → blind strategy review (running in the design session). The gate tables' switch-state line is wrong.
  Dispatch may run S11g and S11h (spikes/M2/society/SPIKE.md, before CP-S11), parallel-ok, then stop at CP-S11.
  Q2.1: design session recommends B too; Alexey has not decided.
- 2026-12-22 strategy review: `docs/research/society-s11-strategy-review.md` (blind a, b; red team code). Alexey's answers:
  1. Run the cheap test first: S11i (full pin; G6c on a 50 m grid) → CI → S11j.
  2. Then option 2: stage 2 with the market as an input (planned-town act), folding in option 1's nuclei/assets coupling.
  3. A market given as input is an allowed site input, like a dated castle.
  4. Q2.1: B, defer the spur fix to the planned-town wave.
- outcome: decision taken; amendment 62 waits for S11j (one amendment: the answers, the S11i result, the planned-town
  wave expansion, the sites/README.md ring fix, S11h re-frame). re-issue: S11i, S11j now; the rest in amendment 62.
