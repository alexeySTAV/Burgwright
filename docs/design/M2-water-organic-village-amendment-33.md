---
doc: M2-water-organic-village
amendment: 33
date: 2026-12-15
kind: decision (redirect inside the WFC spike after the W2a veto)
status: approved (Alexey 2026-12-15), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/wfc-fabric)]
---

# M2 Amendment 33: street shape as a gate, a field-aligned mesh, and a line-continuation rule

## Why
W2a (fcc7d99) is **vetoed by Alexey's look** (kill-test item 7, 2026-12-15). The streets are
closed worm loops that wander one mesh edge at a time round lumpy blobs. The lanes are trees of
dead ends. Nothing reads like Alnwick or Ludlow, whose fabric is long, nearly straight
through-streets, near-right Ts and small tight blocks.

The numbers mostly passed:
- items 1, 2, 5 and 6 pass;
- item 3 (blk_cv) fails on 5 of 5 towns, median 0.81 against a hard kill of < 0.80.

So the gates gave a **false positive**. Density and junction-angle spread reward every mesh bend,
and no gate measures street shape.

Two causes:
1. **The rules are edge-local.** No rule says a street carries on through a vertex. The card's
   "minimum straight run of 3 edges" was implemented as junction spacing, not straightness.
2. **The mesh has no edge lines.** W1b left about 80% of its triangles unpaired, plus lattice
   jitter, to pass W1's mesh-spread gate (≥ 22°). A cleaner mesh scored 16–19°. The result has
   many 3- and 5-valent vertices and no long continuous edge lines. Even a "go straight" rule
   would zig-zag ±20° per cell on it.

The W1 mesh-spread gate pushed the mesh towards the very irregularity that makes streets
zig-zag.

**Strategy check (Phase 1b).** Since CP-A-M2-1 was opened, this component has had amendments 29–32 and
fix cards W1a and W1b. That is past the threshold. Alexey made the strategy decision directly
on 2026-12-15, from three options:
- A: stop the WFC spike and raise a strategy question;
- **B: one new rule type plus a street-shape gate (chosen)**;
- C: run W2b anyway.

This amendment records that choice and applies it. **W2c is fix card 3 on the component.** If it
fails, the next step is a strategy review, not a fourth card.

## Decision (Alexey, 2026-12-15)
1. **Pre-registration exception, once.** Alexey's reasoning: the "no rule changes after results"
   rule guards against tuning a false negative into a pass, but W2a is a false positive. So:
   - one new rule type is allowed: line continuation, for streets and lanes;
   - one new gate is added: street shape, as kill-test item 7;
   - the look becomes item 8.

   No other rule or gate changes.
2. **Mesh: field-aligned quads.**
   - A cross (4-direction) field is set by the pinned lines (routes, market edges, shore) and
     smoothly interpolated between them.
   - Two families of streamlines are traced at spacing s from the size field. Their arrangement
     is the quad-dominant mesh, with long edge lines that curve with the field.
   - Irregularity comes from the field and from which lines WFC chooses, not from per-cell
     jitter.
   - **The W1 mesh-spread gate (≥ 22°) is dropped.** Junction-angle spread is judged on the
     solved graph only (item 2).
   - Risk: an F3c-like lattice look. Items 7 and 8 must catch it.
   - Idea sources: tensor-field street modelling (Chen, Esch, Wonka, Müller, Zhang 2008,
     "Interactive Procedural Street Modeling") and `docs/research/wfc-fabric.md` §2.1.
3. **Street-shape gate (item 7).** It has three measures, each with a two-sided band:
   - through-street length (median and p90; follow the straightest continuation within 30° at
     junctions);
   - street sinuosity over 100 m windows and the sharpest turn within 50 m, using the W1a
     definitions in `shape.py` but applied to every street;
   - the share of near-right Ts (T junctions at 70–110°).

   Bands are measured on the four OSM refs before any new code exists. A measure counts only if
   its band contains all four refs and **rejects W2a** on at least 4 of 5 town seeds.
4. **Lanes** obey the same continuation rule. A lane may not branch off another lane: every lane
   leaves a street or a route.
5. **Cards:** W2c0 pins the item-7 bands (measurement only, not a fix card); W2c is the mesh and
   rule fix.

## Patches (to `spikes/M2/wfc-fabric/SPIKE.md`; the M2 doc gets only the §4b row)

- **P1. Decisions, item 4.** Replace "W1 **stops the spike** if the mesh's own junction-angle
  spread is below 22°." with: "W1 stopped the spike if the mesh's own junction-angle spread was
  below 22°. **Dropped by amendment 33** for the W2c mesh: angle spread is judged on the solved
  graph only (kill-test item 2)."
- **P2. Decisions, new item 7:** "(A33, after the W2a veto) One pre-registration exception:
  - one new rule type, line continuation for streets and lanes, with no lane off a lane;
  - one new gate, street shape (kill-test item 7);
  - the mesh becomes field-aligned quads (W2c).

  No further rule or gate changes."
- **P3. Kill test, "One tuning round…" paragraph.** Append: "Exception: amendment 33 (see
  Decision 7)."
- **P4. Kill test, Pass list.** Insert a new item 7 and renumber the old item 7 to item 8:
  "7. Street shape (bands pinned by W2c0 in REPORT.md, never changed after): through-street
  length median and p90, street sinuosity over 100 m windows, sharpest 50 m turn, and near-right
  T share. Each must be within its band on ≥ 4 of 5 town seeds. A measure W2c0 could not validate
  (its band does not hold all four refs, or does not reject W2a) is reported and not gated."
- **P5. Kill test, Decision rules.** Replace the bullet "1, 3, 5 and 6 pass but 2 or 7 fails →
  not a pass. Alexey chooses between one round with a junction-relax post step (fix card W3) and
  stopping." with: "1, 3, 5, 6 and 7 pass but 2 or 8 fails → not a pass. Any further fix card
  (W3 junction-relax included) would be fix card 4 on this component, so it needs a strategy
  review first (amendment 33)."
- **P6. Cards.** Insert W2c0 and W2c (text below) after W2a. In W2b's Goal line, add: "On the
  W2c mesh and solver. Dispatched only if W2c passes items 1, 2, 3, 5, 6 and 7 with no hard
  kill, and Alexey's look at the W2c sheet is not a veto." In CP-A-M2-1, change the W3 bullet to
  "a strategy review (any further fix card is the 4th on this component)".
- **P7. Open notes.** Unchanged.
- **P8. M2 doc §4b row** (`docs/design/M2-water-organic-village.md`, "Organic core layout"):
  change "(W1, W2a, W2b; …" to "(W1, W1a, W1b, W2a, W2c0, W2c, W2b; amendment 33: field-aligned
  mesh, street-shape gate; …". **Index** (`docs/design/README.md`): append "; 33 (2026-12-15):
  W2a vetoed, street-shape gate, field-aligned mesh, line continuation — cards W2c0, W2c".

### New cards

**W2c0 — Street-shape gate: measure and pin the bands.**  model: sonnet
Goal: kill-test item 7 as numbers, pinned before any new mesh or solver code exists.
Read: this file (Decisions, Kill test); REPORT.md sections W1a and W2a; `shape.py`,
`w2a_gates.py` (to extend).
Do:
- `shape_gate.py`, reading the graph JSON that `metrics.py` reads and the OSM refs in
  `scratch/osm-ref/` (streets class as in `refstats.py`, routes included as streets), at r300
  round the centre:
  - through-streets: at every junction, continue along the edge whose heading is closest to
    straight ahead, if it is within 30°; each maximal chain is one through-street. Report the
    median and p90 length (on the refs also at 20° and 40°, as a sensitivity check);
  - street sinuosity over every 100 m window (p90 and max) and the sharpest turn within 50 m
    (p90), with the `shape.py` definitions;
  - near-right T share: degree-3 junctions where one edge meets the straight continuation of
    the other two at 70–110°, divided by all degree-3 junctions.
- Measure it on Alnwick, Ludlow, Salisbury and York; on W2a (`out/W2a/`, 6 cases); and on
  G-AP1/F3c graphs (`spikes/M2/plan-units/out/G-AP1/graph-*.json`) as the lattice control.
- Bands: for each measure, the smallest two-sided band that holds all four refs, widened by
  10% of the ref range on each side. A measure is **valid** only if its band rejects W2a on ≥ 4
  of 5 town seeds. Report whether each band also rejects G-AP1 (report only).
- Write the table and the pinned bands into REPORT.md section W2c0.
Done-check:
- table of refs, W2a and G-AP1 per measure;
- the pinned bands, and which measures are valid;
- at least 2 valid measures, including through-street length. If fewer, stop and report: the
  gate cannot tell W2a from a town.
Commit `shape_gate.py` and REPORT.md section W2c0.

**W2c — Field-aligned mesh and line continuation.**  model: sonnet
Goal: streets and lanes as long, gently curving lines on a mesh that has edge lines. This is fix
card 3 on the component. If it fails, the next step is a strategy review, not another card.
Read: this file (Decisions, Kill test); REPORT.md sections W1b, W2a and W2c0; `mesh.ts`,
`solve.ts` (the code you change).
Do:
- `mesh.ts`, new mode `--field` (keep the W1b mode):
  - a cross field: its directions are fixed along pinned lines (routes, market edges, shore)
    and interpolated smoothly elsewhere (e.g. by Laplacian smoothing of the 4-fold angle on
    a background grid);
  - trace two families of streamlines at spacing s from the W1b size field (14 m core to
    36 m edge), seeded from the pinned lines outwards, stopping at s/2 from a neighbour
    streamline;
  - the arrangement of the pinned lines and the streamlines is the mesh. Merge faces under
    s²/4 into a neighbour; triangles or pentagons at field singularities are legal cells.
    Export with the same JSON as W1b.
- Mesh gate (no spread line): build time, cells in band, inverted cells, pinned-line
  deviation, valence histogram, and edge-line length (chains of edges through 4-valent
  vertices going straight on). Report W1b next to it.
- `solve.ts`, one new rule type, line continuation:
  - at a degree-2 street or lane vertex the line continues on the edge closest to straight on
    (within 30°), never a sharper one;
  - a line may turn only at a junction;
  - a lane may not branch off a lane (every lane leaves a street or route);
  - weights favour continuing an existing line over starting a new one.
  All other W2a rules, weights and the bisection stay as they are.
- Solve town s0–s4 and river-town s0 on the field mesh; run kill-test items 1–3, 5–7 with
  `w2a_gates.py` and `shape_gate.py`.
- Contact sheet like W2a's (six cases plus Alnwick and Ludlow, same scale) in `out/W2c/`.
Done-check:
- mesh table, W1b vs W2c;
- kill-test items 1–3, 5–7 per case (item 4 waits for plots);
- any hard kill reported plainly;
- a plain verdict: does it read as Alnwick, as F3c or a grid, as an estate or as foam?
Commit the scripts, PNGs and REPORT.md section W2c. Hard kill, item 7 failing, or a verdict of
"grid" or "foam": stop. W2b is not dispatched until Alexey has seen the sheet.

## Impact
| Consumer | Resolution |
|---|---|
| Decision 4 (W1 spread kill) | UPDATE (P1): dropped for the W2c mesh. W1 history stands. |
| Kill test tuning paragraph | UPDATE (P3): one recorded exception. |
| Kill test item 7 (look) | UPDATE (P4): becomes item 8, wording unchanged. |
| Decision rules (W3 bullet) | UPDATE (P5): W3 would be fix card 4, so it needs a strategy review (CLAUDE.md stop rule). |
| W2a card | UNAFFECTED: history; its output is W2c0's negative control. |
| W2b card | UPDATE (P6): runs on W2c's mesh and solver, gated on W2c and Alexey's look. Its "items 1–6" stay. Item 7 is already measured in W2c and is reported again in W2b's table. |
| CP-A-M2-1 | UPDATE (P6): W3 bullet becomes a strategy review. Item 8 (look) is the CP itself. |
| Open notes (route shape) | UNAFFECTED. |
| M2 doc §4b row, index | UPDATE (P8). |
| M2 doc §6 / §10 build cards | UNAFFECTED: none exist for the fabric until CP-A-M2-1 accepts. |
| Downstream docs (M3a Section 0) | UNAFFECTED: no contract changes; spike only. |

## Contradiction check
- Item 2 (spread ≥ 27° on the graph) and the field mesh: the dropped mesh gate means spread now
  depends only on the solver. A smooth field can push spread below 27°. That is a real outcome
  to report, not a conflict. Item 2's hard kill (median < 20°) still applies.
- Item 7 (long straight through-streets) and item 8's "not F3c or a grid": these pull in
  opposite directions by design. The bands are two-sided, and G-AP1 is measured as a lattice
  control so they can be checked against it.
- "No new rule types" (tuning paragraph) and P2: reconciled by the recorded one-time exception.

## Invariant ledger
| Value | Invariant | Verification |
|---|---|---|
| Item-7 bands | hold all 4 refs (held-out ones included, as for items 1–3); reject W2a on ≥ 4/5 seeds | W2c0 table |
| 10% widening | margin for 4 samples; must not let W2a back in | W2c0 checks rejection after widening |
| 30° continuation | an ordinary street bend at a junction reads as "straight on" in the refs | W2c0 reports through-street lengths at 20/30/40° on the refs, as a sensitivity check |
| Streamline spacing s | from the W1b size field (14–36 m) | W2c mesh table, cell side |
| Separation s/2 | no sliver strips between streamlines; faces ≥ s²/4 after merging | W2c mesh gate (band share, inverted) |

## Re-issue list
- NEW **W2c0** (spike-runner, sonnet), then NEW **W2c** (spike-runner, sonnet), in that order.
- CHANGED **W2b** (gate only; dispatched after W2c and Alexey's look).

## Downstream contracts
None.

## Open questions
None. Alexey answered the four design questions on 2026-12-15: mesh = field-aligned quads;
gate = all three measures; lanes under the same rule; two cards.
