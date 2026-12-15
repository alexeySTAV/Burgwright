# Spike M2/oracle: is the street graph the blocker? Then fragment synthesis

Amendment 34 (Alexey, 2026-12-15). Status: card O1. Then CP-A-M2-1 (blind lineup). O2 is an outline.

## Why

Six fabric approaches failed the look test (see `docs/research/fabric-red-team.md` Phase 1 for the
common cause). None was ever checked against an oracle: our plot and building layer run on a
**real** street graph. O1 does that. If ours on real streets reads as real, only the street fabric
is wrong (→ O2). If it is picked out, the plot/building layer is the blocker and fabric spikes pause.

## Rules for this spike
- Throwaway code under `spikes/M2/oracle/`; no product code changes, no new dependencies.
- OSM data stays in `scratch/osm-ref/` (Alnwick, Ludlow, Salisbury, York `.osm`); never commit OSM
  geometry. Rendered PNGs may be committed and carry "© OpenStreetMap contributors" in a corner.
- Numeric metrics are report-only (amendment 34 D3). Hard validity stays: planar graph, no broken
  geometry, deterministic output.

## Blind lineup protocol (CP-A-M2-1 and every later fabric card)
- 8 panels: 3 real crops and 5 generated, shuffled with a fixed seed, labelled A–H only.
- One renderer for all: same styles, line weights, colours, scale bar; buildings drawn; no titles,
  legends or artefacts that differ by source.
- Each panel is a 600 × 600 m crop taken inside a larger area, so no disc edge or rim street shows.
- The key goes to `out/<card>/key.json`, never into the sheet or FINDINGS.md. The orchestrator
  shows Alexey the sheet only and records his answers before opening the key.
- Pass: Alexey names at most 2 of the 5 generated panels as generated, or names a real one as
  generated at least once.

## O1 — oracle: our plots and buildings on real streets

agent: spike-runner · model: sonnet · parallel-ok: no
Goal: an 8-panel blind lineup that separates "the plot/building layer is wrong" from "the street
fabric is wrong".
Read: this file; `docs/research/fabric-red-team.md` §"Option 0" only; `spikes/M2/buildings/SPIKE.md`
and its REPORT.md summary; the entry points of whatever plot/building code you call (only those files).
Do:
- Convert the street and path ways of Alnwick, Ludlow and Salisbury (`scratch/osm-ref/*.osm`, roads,
  lanes, footways inside the crop plus a 150 m margin) into the street-graph input of our plot and
  building layer. Prefer the product organic core's plot and building pass (series strip plots,
  households, buildings; amendment 23) if it accepts an external street graph through a spike-side
  adapter without product edits; else the `spikes/M2/buildings` code. Record which, and what the
  adapter had to invent (market, routes, water, land value).
- Render 8 panels with one renderer (lineup rules above): real crops R1–R3 = OSM streets and OSM
  buildings of Alnwick, Ludlow, Salisbury centres; generated G1–G3 = ours on those same OSM streets;
  G4 = ours on W2c town-s0 streets (`spikes/M2/wfc-fabric/out/W2c`); G5 = ours on F3c town-s0
  streets (`spikes/M2/frontage-first/out/F3c` or its graph JSON).
- Shuffle with a fixed seed, write `out/O1/lineup.png` (one sheet, ≤ 2400 px wide) and
  `out/O1/key.json`. Also an unblinded `out/O1/pairs.png` (R_i next to G_i) for after the judgement.
- Report-only numbers per panel: built cover, plot count, median plot width and depth, share of
  street length with no fronting plot.
Files: ≤ 4 (`oracle.ts`, `osm_to_graph.py`, `lineup.py`, `FINDINGS.md`).
Done-check: lineup.png and key.json exist; two runs give byte-identical key.json and PNG md5; all
8 panels drawn with the same style; FINDINGS.md states the plot-code choice and adapter inventions.
Reports: the report-only table; the stack used; anything the adapter invented; time per panel.
Hand back ≤ 15 lines. Do NOT describe which panel is which in the hand-back or FINDINGS.md.
Commit: scripts, `out/O1/*.png`, `key.json`, FINDINGS.md, REPORT.md section O1 (`M2: spike oracle O1`).

**CP-A-M2-1 (O1 lineup) — Alexey.** Alexey names the panels he believes are generated. Then:
- G1–G3 (ours on real streets) named as generated on ≥ 2 of 3 → the plot/building layer is the
  blocker; fabric spikes pause; a strategy review of the plot layer follows.
- otherwise → O2 is written in full and dispatched.
G4/G5 are controls: if they pass as real, the lineup itself is not discriminating; report that.

## Wave outline (not dispatched)
- **O2 — fragment synthesis (Aliaga-style).** 8–12 fragments of 100–150 m (street graph plus plot
  footprints) cut from Alnwick and Ludlow, labelled by role (market-side ribbon, back-lane block,
  riverside, edge, planted grid); placed along town-s0..s4 and river-town-s0 routes and market,
  rigid fit plus smooth warp, raw seams; O1's plot layer where fragments carry no plots. Salisbury
  and York held out. Lineup as above. Kill: > 2 of 5 generated panels named, or > 20% of fragment
  area needs manual trimming, or Alexey names a "collage" look → the agreed exit (amendment 34 D4).
