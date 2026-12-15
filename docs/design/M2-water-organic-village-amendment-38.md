---
doc: M2-water-organic-village
amendment: 38
date: 2026-12-16
kind: correction (spike card C1 usability measure and town list)
status: approved (Alexey 2026-12-16), folded
ready-to-apply: true
components: [organic core layout (spike spikes/M2/oracle, catalogue C1)]
trigger: C1 stopped (7f2d021, 11d97db; spikes/M2/oracle/out/C1/FINDINGS.md): 6 of 20 towns usable; pool 2 towns / 6 windows, sources 4 towns / 0 continental, so the minima were not met.
decision: Alexey 2026-12-16: q3 over all non-path streets; q1 stays strict; fetch about 6 more continental towns with detailed tracing; re-run C1.
---

# M2 amendment 38: C1 usability rule and continental towns

## Strategy check (Phase 1b)

Component: organic core layout, catalogue C1. Since its last checkpoint (CP-A-M2-3, failed, which led to amendment 37): one earlier amendment (37), no fix or retry cards. Under the threshold, so this is a patch and needs no strategy review. The approach (O2 on a held-out catalogue) is not in question. Only a measure in the spike's data-preparation card changes.

## Change set

| # | Change | Class |
|---|---|---|
| C1 | q3 is measured over all non-path streets, not the top-class way. In 4 towns the top-class way is a bypass, not the market street. | cross-cutting: changed data contract (measure definition) |
| C2 | 6 more continental towns are added to the fetch list (Czech, Austrian, Swiss, traced in detail like Český Krumlov). q1 is unchanged. | cross-cutting: changed constant (catalogue size 20 → 26) |

## Patches (all in `spikes/M2/oracle/SPIKE.md`, card C1)

P1, Goal line 252:
- old: `Goal: a catalogue of 20 towns scored for OSM building quality, split into a held-out lineup pool`
- new: `Goal: a catalogue of 26 towns scored for OSM building quality, split into a held-out lineup pool`

P2, Read line:
- old: `Read: this file (lineup protocol, B0, this section); scratch/osm-ref/QUERIES.txt; the entry points of`
- new: `Read: this file (lineup protocol, B0, this section); scratch/osm-ref/QUERIES.txt; out/C1/FINDINGS.md (first run, amendment 38); catalogue.py; the entry points of`

P3, first Do bullet:
- old: `- Fetch into scratch/osm-ref/ (Overpass, the QUERIES.txt pattern, append each query): Ledbury, Thame,` … `Dinkelsbühl, Nördlingen, Telč, Český Krumlov, Monpazier. Historic core plus a 300 m margin.`
- new: `- The first run (amendment 38) fetched 14 towns, now on disk in scratch/osm-ref/: Ledbury, Thame, Bridgnorth, Hexham, Totnes, Lavenham, Beverley, Richmond (N. Yorks), Rothenburg ob der Tauber, Dinkelsbühl, Nördlingen, Telč, Český Krumlov, Monpazier. Re-fetch only a missing file. Fetch 6 more the same way (Overpass, the QUERIES.txt pattern, append each query, ASCII file names, historic core plus a 300 m margin): Tábor, Prachatice, Kutná Hora (CZ), Freistadt (AT), Stein am Rhein, Murten (CH).`

P4, scoring bullet:
- old: `q3 share of top-class street length with a building within 5 m.`
- new: `q3 share of non-path street length with a building within 5 m, where non-path means every highway way except footway, path, cycleway, bridleway, steps, track and corridor (pedestrian, living_street and service count).`
- `Score all 20` → `Score all 26`

P5, after the stop bullet, add:
`- A replacement town that fails a fetch twice on every mirror is dropped and reported. Don't substitute one yourself.`

The minima, the "worse than the worst of Ludlow, Salisbury and York" rule, the window rules, Files, Done-check and the commit message are all unchanged. The commit message stays `M2: spike oracle C1` (a second commit with the same subject is fine).

## Impact table

| Consumer | Resolution |
|---|---|
| C1 q3 definition | UPDATE (P4) |
| C1 usability rule (relative to the worst of Ludlow, Salisbury and York) | UNAFFECTED: the rule is relative, so the q3 thresholds are recomputed under the new definition. This is the invariant, and no number is fixed. |
| C1 q1 definition and threshold | UNAFFECTED (Alexey: keep strict) |
| C1 town list and count | UPDATE (P1, P3, P4) |
| C1 minima (pool ≥ 4 / ≥ 1 continental / ≥ 9 windows; sources ≥ 6 / ≥ 2 continental) | UNAFFECTED |
| C1 split seed / "never shown" check | UNAFFECTED: the new towns have never been on a sheet, and the check still runs |
| out/C1/catalogue.json schema (town, country, scores, usable, role, windows) | UNAFFECTED: overwritten by the re-run, same fields |
| O2a / O2b / O2c (read catalogue.json, roles, the `regional` variant needs continental sources) | UNAFFECTED in text. They benefit from more continental sources and are not yet dispatched. |
| Main doc §4b rows 555–556 (cite the C1 catalogue) | UNAFFECTED: they cite the file, not the count or the measure |
| Amendment 37 header text "20-town catalogue" | UNAFFECTED: history |
| Products 34a–34c | UNAFFECTED: they don't read the catalogue |

## Contradiction check

q3 and the usability rule: the new q3 is applied to the three reference towns and to every candidate alike, so the relative threshold stays consistent. Fetch list and minima: the new towns are all continental, which targets the shortfall (0 continental sources). Nothing guarantees the minima, so the existing stop bullet still applies. No contradiction.

## Invariant ledger

| Value | Invariant | Verification |
|---|---|---|
| q3 threshold | ≤ the worst of Ludlow, Salisbury and York under the same definition | computed in the run |
| path exclusion set | excludes ways that no plot fronts in a historic core | the spike reports q3 for York and Telč under both definitions, as a check |
| town count 26 | enough usable continental towns for the ≥ 2 + ≥ 1 continental minima | the stop rule if not met |

## Re-issue list

- **CHANGED C1**: re-dispatch the patched card to a fresh `spike-runner` (parallel-ok with 34b/34c as before). O2a stays blocked until C1 meets its minima.

## Downstream contracts

None. No other doc's Section 0 restates the C1 measure.

## Open questions

1. [ASSUMPTION] The six replacement towns are my pick of compact, walled or market-centred continental cores. OSM tracing quality is not checked in advance, so q1 decides which are usable. Alexey can swap names before the fold.
