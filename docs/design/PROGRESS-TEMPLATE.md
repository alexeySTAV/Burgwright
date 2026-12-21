# Progress entry format

Each milestone has `docs/design/<Mx>-progress.md`. Every step agent appends one entry (≤ 15
lines) when it finishes or stops. The next agent reads only the tail, so write what it cannot
see from the code and the commit. Short lines, one fact each, no narrative.

A card that an external limit cut off is re-dispatched as a **restart**. Its entry says
`restart-done`, and the stop rules don't count it as a fix, retry or continuation.

```
## <step id> — <card title> — <done | blocked | WIP | restart-done> — <commit sha or "uncommitted">
- done-check: <command> → <result>
- reports: <the card's Reports: numbers>
- check: <agd_check.py handback verdict>
- visual: <before/after crop path, Visual: yes cards only>
- deviations / DECISIONS.md entries: <none | …>
- stubs added: <none | …>
- notes for the next card: <only what the code and commit don't show>
- open questions: <none | 1. … (recommendation: …; blocks: …)>
- WIP only: edited files <…>; remaining <…>
```

The orchestrator may add one line per checkpoint:

```
## CP-<id> — <name> — passed <date> | amendment <N> raised | approach <X> chosen
```

Before a `/clear`, at a role switch, or at the end of an autopilot tick, the orchestrator adds a status note:

```
## STATUS <date time> — <dispatch | design> — next: <card id> | waiting: <queue entry Q<n>>
- done since last note: <card ids>
- open questions: <none | …>
- next session: <dispatch | design>, first action: <one line>
```
