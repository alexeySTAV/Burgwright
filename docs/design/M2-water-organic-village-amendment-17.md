---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-02"
caller-mode: "human"
change-count: 2
cross-cutting-count: 2
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
ready-to-apply: true
status: folded
---

# M2 amendment 17: the citadel spine survives served pruning

Source: Step 23p's open question (M2-progress) and Step 23k's open question; sweep #8 (1ef0e32)
fails spines.test on city s12 and s13 citadels. Alexey chose option A and confirmed 23k's reading
on 2026-12-02, and pre-approved the fold and dispatch.

## 1. Change Set

[B1] symptom: "spines.test: city s12 citadel, city s13 citadel unreachable over main streets"
     (earlier: walled-town s12, city s2/s9/s12/s13, depending on the layout)
     → wrong decision: §6.5.1 step 9 removes house-less spine edges; the connectivity guard keeps
       only edges whose removal disconnects nodes, and the castle stays connected over lanes, so
       FR-44 / §6.5.7 (citadel joined to the market by main streets) is lost.
     → [C1] CROSS-CUTTING / changed invariant: the connectivity guard also keeps citadel-spine
       edges whose removal cuts the citadel's main-street link to the main market.

[C2] CROSS-CUTTING / changed data contract (served-edge membership): the castle counts as the
     special site standing on the citadel spine's edges at its anchor node (ratifies Step 23k).

## 2. Patches

#### [C1] Citadel-spine guard

**§6.5.1 step 9**
Replace:
> An edge is kept anyway only if removing it would disconnect nodes that were connected to the
>    market before pruning (INV-07); that is logged at DEBUG. [Amendment 9] Such an unserved link may
>    instead be removed together with a dead-end stub

With:
> An edge is kept anyway only if removing it would disconnect nodes that were connected to the
>    market before pruning (INV-07), or if it lies on the citadel's spine (§6.5.7) and removing it
>    would leave the citadel's anchor with no path of `street`-class-or-wider edges to the main
>    market [Amendment 17]; either is logged at DEBUG. [Amendment 9] Such an unserved link (never a
>    guarded citadel-spine edge [Amendment 17]) may instead be removed together with a dead-end stub

Rationale: FR-44 requires the citadel spine; pruning must not undo it. A guarded edge then gets
infill lots like any other guarded edge (Amendment 10), so it becomes a street with houses.

**§6.5.1 step 9**
Replace:
> Main streets
>    and spines get no exemption beyond this; approach routes are kept.

With:
> Main streets
>    and spines get no exemption beyond this (the citadel-spine guard is part of the guard, so its
>    edges still get infill); approach routes are kept.

#### [C2] Castle on its spine (confirms Step 23k)

**§6.5.1 step 9**, after "(open, yard and market lots don't count unless a landmark
   stands on them)." insert:
> The castle stands on the citadel spine's edges at the spine's anchor node (§6.5.7). [Amendment 17]

Rationale: the dead-end last edge to the castle has no lots by construction (the citadel footprint
lies there); 23k already implements this reading.

## 3. Impact Table

#### [C1] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 9 connectivity guard | UPDATE | patch [C1] |
| §6.5.1 step 9 stub removal (Amendment 9) | UPDATE | excludes guarded citadel-spine edges (patch [C1]); otherwise the stub pass could drop the castle link |
| §6.5.1 step 9 "no exemption" sentence | UPDATE | patch [C1] |
| §6.5.1 step 9 infill (Amendment 10) | UNAFFECTED | applies to every guard-kept edge already ("kept by the connectivity guard") |
| §6.5.2 step 4 / organic-wards served pruning | UNAFFECTED (text) | wards use the same step-9 rule via shared/served.ts; the card covers both strategies |
| §6.5.7 spines (path, upgrade) | UNAFFECTED | spines still run before pruning; the guard preserves what they built |
| FR-44 | UNAFFECTED | now achievable by construction |
| §13 Spines | UNAFFECTED | the test's assertion is unchanged |
| §13 Served streets (< 1% exceptions) | UNAFFECTED | a guarded edge where no infill fits is a logged exception, counted as before; a few per town at most [VERIFY in the card] |
| Bridge spines | UNAFFECTED | not part of Alexey's choice; bridge spines pass today. Not guarded |
| §10 Step 23x | NEW | Re-issue list |

#### [C2] impact

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.1 step 9 served definition | UPDATE | patch [C2] |
| §13 Served streets "carries a landmark" | UNAFFECTED | the castle is a landmark; consistent |
| Step 23k (done, ce5b082) | UNAFFECTED | code already matches; no delta |

## 4. Contradiction Check

Paired: §6.5.1 step 9 stub removal ↔ citadel-spine guard
  Side A: an unserved guard-kept link may be removed with its dead-end stub.
  Side B: a guarded citadel-spine edge must stay.
  Verdict: CONFLICT (the castle link is often exactly such a stub).
  Resolution: stub removal never takes a guarded citadel-spine edge (patch [C1]).

Paired: §6.5.1 step 9 "spines get no exemption" ↔ §6.5.7 / FR-44: resolved by stating the guard
is part of the connectivity guard, not an exemption (guarded edges still get infill).

## 5. Invariant Ledger

No tunable values touched.

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 23x — Citadel-spine guard in served pruning | NEW | — | [C1] |

**Step 23x — Citadel-spine guard in served pruning.**  model: opus · parallel-ok: no · depends: Step 23w [Amendment 17] · fix card 2026-12-02
Goal: in both town strategies, served pruning never cuts the citadel's main-street link to the main market; spines.test passes at 20 seeds.
Read: FR-44, §6.5.1 step 9, §6.5.2 step 4, §6.5.7, §13 (Spines, Served streets and bridges)
Files: packages/layers/src/shared/{served,town,spines}.ts, packages/layers/src/strategies/organic-wards.ts (only if its pruning path differs), packages/layers/test/culture.test.ts (pins only), DECISIONS.md
Do:
- The full sweep at 1ef0e32 fails only spines.test: "2 unreachable: city s12 citadel, city s13 citadel". Cause (Step 23p): served pruning removes house-less citadel-spine edges beyond the castle's anchor edge; the castle stays connected over lanes, so the connectivity guard does not fire.
- Implement the §6.5.1 step 9 citadel-spine guard (an edge on the citadel spine whose removal would leave the anchor without a `street`-class-or-wider path to the main market is kept and logged at DEBUG), and exclude guarded edges from the stub-removal pass. Guarded edges then get infill per step 9 like other guard-kept edges. Keep Step 23k's castle-as-special-site reading (now in the doc).
- Report how many guarded citadel edges remain logged exceptions (no infill fit) over city and walled-town s0–s19.
Done-check: detlint rc 0; `npm run typecheck` rc 0; `node scripts/hash.ts city s12` and `city s13` 0 violations with the citadel reaching the market over main streets; the 6 town presets and city × s0–s19 0 violations and every citadel reaching the main market over `street`-class-or-wider edges (spines.test's check in one blocking diag script, ≤ 2 processes, each call under 10 min); spines.test at BURGWRIGHT_SWEEP_SEEDS=3 passes; town, city, wards, village 3-seed pass; pins re-pinned where changed, each named. spines.test at 20 seeds and other 20-seed sweeps: orchestrator.
Out of scope: bridge spines; planned layer (M3a); planned-area "E outside O".

## 7. Downstream Contracts

None. M3a's Section 0 restates the INV-L3 cover rule, not the step-9 guard or served definition.
M3a presets run the town layer, so the orchestrator's full sweep covers them.

## 8. Open Questions

None.
