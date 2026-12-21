# Options ledger

Every approach or option that was considered for a component, chosen or not, with its reason.
A design session reads this at every strategy review and amendment. Implementing agents don't.

Why this file exists: options get found, then ranked out, then forgotten. When the chosen
approach fails, the reason an option was rejected may no longer hold. Nobody can re-examine a
reason that wasn't written down.

Status: `chosen`, `rejected`, `tried-failed`, `reopened`, `parked` (good, out of scope for now).

| Id | Scope (roadmap / Mx §) | Option | Status | Reason | Rests on (assumption) | Reopen if | Source | Date |
|----|------------------------|--------|--------|--------|-----------------------|-----------|--------|------|

Rules:
- **Rests on** names the belief that makes the reason true ("emergent layouts can't be steered",
  "a planned grid is rare"). A reason with no stated assumption can't be re-checked.
- **Reopen if** names the evidence that would make the reason false.
- A failure, review or research note that touches a row's "rests on" sets it to `reopened` until
  a design session decides again. Never delete a row; change its status and add the date.
