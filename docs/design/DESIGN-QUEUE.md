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
