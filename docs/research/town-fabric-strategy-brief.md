# Strategy review brief — town fabric (streets + plots + buildings), M2

## Goal
Burgwright (GPL-3, TypeScript, headless, deterministic: same seed → byte-identical output; no
runtime deps beyond a polygon-clipping lib) generates settlements from hamlets to ~1930 industrial
port cities as a stack of era layers. Milestone M2 is the organic, water-first medieval town core
(villages to towns of a few thousand to tens of thousands; walled towns, river towns, port towns),
growing through eras 1250 / 1600 / 1850 / 1930. Output: streets, plots, buildings, market, church,
castle, walls, water crossings. Success is judged by eye by the owner, and by a blind lineup:
generated 600 m windows mixed with real towns' windows (same rendering); a viewer who cannot pick
ours out = pass. Lineup protocol: spikes/M2/skeletons/SPIKE.md, section "Lineup protocol".
Real-town data: OpenStreetMap catalogue (spikes/M2/oracle/out/C1/), usable in spikes; whether OSM
(ODbL) geometry may ship in the product is an open owner decision.

## Owner's verdict on the latest attempt (skeleton sheets, verbatim)
"I reviewed the gallery. I can't really put that into words, all that comes up is one magical
Russian word, 'хуйня' [= garbage]. Take a look yourself, really — everything just feels off. So off
I begin to think this is a dead end too."

## Owner's note for this review (verbatim)
"I'm tired of buildings/street split — they work in synergy, always had. Perhaps we need to consider
some growth models."
(Treat as owner input; you may disagree if the evidence supports it.)

## Approaches tried (neutral list, in order; outcome = fact)
1. Streets-first organic growth (routes, then streets grown from them, then lots in blocks).
   Galleries cp4–cp7 rejected by eye; quality declined cp6→cp7 under numeric tuning.
2. Land-first (land parcels first, streets between them) — spikes/M2/land-first/SPIKE.md;
   became the product; approach-review renders spikes/M2/approach-review/. Rejected by eye.
3. Frontage-first plots on routes, F1–F3c — spikes/M2/frontage-first/. Not adopted.
4. Plan units (curved multi-route armature, invented local roads, f3c plots) —
   spikes/M2/plan-units/. Failed its pre-registered kill test.
5. WFC fabric (edge constraint solving on a relaxed quad mesh) — spikes/M2/wfc-fabric/. Vetoed by
   the owner on street shape.
6. Oracle O1: OSM street fragments + generated buildings, blind lineup — spikes/M2/oracle/.
   Lineup failed on buildings.
7. B1: plot+building layer on REAL OSM streets — passed the blind lineup (oracle/out/B1). B2 dropped.
8. S1: our product streets under B1's plot+building layer — lineup failed (oracle/out/S1).
9. O2: collage of real-town fragments from a 20-town catalogue — oracle/out/O2a, O2b. Closed.
10. Burgage module (B1 productised on a StreetInput seam, era density phases) — era sheet
    oracle/out/G-era/era.png; owner: density well below real (York), paths/ring road unbuilt.
11. Plan-type skeletons: authored era-dated street templates fitted to sites —
    spikes/M2/skeletons/ (SPIKE.md, FINDINGS*.md, out/K0 measures real vs ours, out/L1
    post-fixing our graphs, out/K1 sheets). Owner verdict above.

## Read (only these)
- This brief; AGENTS.md (project rules only).
- The SPIKE.md / FINDINGS*.md / REPORT.md files under the spike folders named above.
- spikes/M2/oracle/out/C1/FINDINGS.md (catalogue) and spikes/M2/skeletons/out/K0/table.md.
- docs/research/*.md EXCEPT anything with "blind" or "strategy" in its name.
- Renders: at most 8 of your choice. Suggested: skeletons/out/K1/{y-fork,linear-market}.png,
  skeletons/out/L1/before-after.png, oracle/out/{B1,S1,O1}/lineup.png, oracle/out/G-era/era.png,
  approach-review/town-s0.png.
- Code only if you must check a specific claim (packages/layers/src/shared/burgage/ is the B1 module).

## Do NOT read
docs/design/** (design doc, amendments, progress), docs/roadmap.md, docs/research/*blind*,
docs/research/*strategy*, docs/skill-revision-notes.md, DECISIONS.md, any retrospective or
red-team file, the other reviewer's output.

## Output
Write docs/research/town-fabric-strategy-blind-<x>.md per your agent instructions (diagnosis,
2–4 options incl. stop/descope if honest, each with assumptions, why it might succeed where the
others failed, cheap first test, kill criterion, rough cost in cards; how to judge; recommendation;
uncertainties; files read). Address growth models explicitly (which kinds, what they would need,
known prior art) — for or against. Hand back ≤ 15 lines.
