# Strategy review: society sim stage 1 after gate v5 (CP-S11, 2026-12-22)

Inputs: pack `society-s11-evidence.md`; designer reading `society-s11-strategy-designer.md` (written first);
blind reviews `society-s11-strategy-blind-a.md`, `-b.md`; red team `society-s11-red-team-code.md`.
Status: for Alexey. ready-to-apply: false.

## 1. Claims checked against the evidence

| Claim | Who | Verdict |
|---|---|---|
| Pin fixes G1 but not G6; location and density are separate faults | A, B, designer, red team | holds (`gate_pin.tsv`) |
| The entry ring is centred on the real market, so the centroid null leaks the answer | A, B | does not hold: every site's entries lie exactly on a ring around `box_center` (e.g. Ludlow all 656 m, York all 846 m). `sites/README.md` is stale (says "around the origin") |
| Seed markets lie beyond the entry ring | B | partly: B measured from the origin; the ring is centred on `box_center` |
| Manor and church are chosen by terrain desire, with no market term | red team, designer | holds (`actors.jl:34-47`) |
| `assets` is read only for planted-lord sites; abbey, minster and burh never | red team | holds (`society.jl:320`) |
| With money off, the density gradient is prescribed | red team | holds (`society.jl:357`) |
| The money budget gives at most ~1.7:1 | red team | plausible, not measured |
| G6a (24 m) and G6c (200 m ring) are finer than 5–12 ha parcels can resolve | A, B | plausible: a 10 ha parcel is ~300 m across; not measured |
| Entry bearings never feed location | A | holds for location; they feed spurs (S11d2) |
| nuclei_hh, old_core, nuclei_lv are inert | red team, S10j | holds |
| More calibration is no lever | A | holds (S3: 121 sets; S10g2) |

## 2. Agreement and difference

- All four views agree: the pin is no ceiling, G6 has its own causes, and the coupling runs one way (market ← routes, nuclei ← terrain).
- Raised by reviewers, not by the designer: G6 may be a resolution artefact (A, B); a learned location prior (A, B); a route-likelihood centre from bearings (A).
- Raised by the designer only: the switch-state line is wrong (S11g fixes it); G6b under pin is invalid as measured.

## 3. Ledger sweep

- **O-M2-86 reopened.** "Stop stage 1 as a gate project, start stage 2." Its reopen condition is "pin test fails": the pin variant passes 0/11.
- **O-M2-85 reopened.** "Fine urban unit." It rests on "5–12 ha cells cannot carry a medieval core". The resolution doubt about G6a and G6c touches that.
- **O-M2-75 stays parked.** Its condition ("seed fix fails but pin passes") is half met: the pin passes G1 only.
- New rows: learned location prior; route-likelihood centre; G6 rescaled to stage-1 resolution; full-oracle pin.

## 4. Coverage findings (red team)

- One-way: F-34/F-35 market (set once, then frozen); F-32 nuclei (terrain only); F-43 routes → plots (cuts only logged).
- Inert: F-32/F-50 assets at 7 of 11 sites; `nuclei_hh`, `old_core`, `nuclei_lv`.
- Mis-anchored: F-16/F-24 density fall-off (prescribed, or flattened by the budget); F-54 station (a 450 m rule).
- Absent: F-36 safety (off), walls, F-40 to F-42.

## 5. Options for Alexey

**First, one cheap test that decides between them (spike card, no new mechanism).**
Pin market, manor and church at the real or asset points, on all 11 sites, 3 seeds. Score G6 twice: per parcel as now, and on a 50 m grid.
- G6c passes on the grid at ≥ 8 sites → the gate is finer than the model → option 3.
- G6c fails on the grid too → the density mechanism is wrong → option 1 or 2.

1. **Fix the pinned world, then release the pin** (B's top, A's A/D, the red team's list). With the location pinned, make the couplings two-way: nuclei tie to the market, assets read at every site kind, density from bid-rent with stock memory. Gate it without G1. Then release the pin. Cost: one wave. Risk: a 12th wave on the same model.
2. **Reopen O-M2-86: stage 2 with the market as an input** (outside the family). Take the market and seat from the site, a user or a later prior, and start the planned-town act (F-33, already outlined). Judge buildings by eye. Stage 1 stays as a source of class and density patterns. Cost: the planned-town spike. It breaks your "no placement rule" constraint for the market only.
3. **Re-scale the gate to the model's resolution.** G6a and G6c on a 50 m grid, or moved to stage 2 where streets exist. Cheapest. Risk: moving goalposts; it only counts if the test says it is a resolution artefact.
4. **A learned location prior** (A's C, B's C; outside the family). Fit market position on 80+ towns outside the dev and pool sets. Most costly. It too breaks "no placement rule".

**Recommendation:** run the cheap test, then option 2, with option 1's nuclei and assets coupling folded into the planned-town act.
Reason: eleven waves have not made the location emerge. The pin shows that knowing the location doesn't fix the rest either. The planned-town act places streets, market and plots together, so G6a becomes measurable at street scale.

## 6. Decisions only Alexey makes

1. Run the cheap test first? (recommendation: yes)
2. Which option after it? (recommendation: 2)
3. Does a market given as input break "no placement rule", or is it a site input like a dated castle? (recommendation: a site input)
4. Q2.1, S11d2: A or B (recommendation: B)

## 7. Small fixes, no decision needed

- `spikes/M2/realdata/sites/README.md`: the entry ring is around `box_center` (amendment 53), not the origin.
- S11g fixes the switch-state line (dispatch, running).
