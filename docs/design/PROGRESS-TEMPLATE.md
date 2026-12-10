# Progress entry format

Each milestone has `docs/design/<Mx>-progress.md`. Every step agent appends one entry (≤ 15
lines) when it finishes or stops. The next agent reads only the tail, so write what it cannot
see from the code and the commit.

```
## <step id> — <card title> — <done | blocked | WIP> — <commit sha or "uncommitted">
- done-check: <command> → <result>
- reports: <the card's Reports: numbers>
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

Before a `/clear`, or at the end of an autopilot tick, the orchestrator may add a status note:

```
## STATUS <date time> — next: <card id> | waiting: <checkpoint / question>
- done since last note: <card ids>
- open questions: <none | …>
```
