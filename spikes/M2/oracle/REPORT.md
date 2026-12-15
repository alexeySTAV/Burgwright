# Spike M2/oracle report
## O1
Stack: Node (oracle.ts: noding, repo planarFaces/capsules/difference, spikes/M2/buildings runSpike) + Python 3 stdlib
(osm_to_graph.py, lineup.py) + rsvg-convert. Sheet: out/O1/lineup.png (2330 x 1192), unblinded out/O1/pairs.png.
Mapping of letters: out/O1/key.json only. Report-only numbers per letter are in key.json too; adapter inventions and limits: FINDINGS.md.

## B0
Stack: Python 3 (numpy, scipy, PIL; no shapely) + Node. Window list and checks: out/B0/windows.json; targets: out/B0/targets.json; o1-v2 record: out/B0/o1-v2.png (+ o1-v2-key.json, o1-v2-pairs.png).
Done-check: windows rules met (6 real 3+3, 5 gen, 3 held-out gen, max overlap 0.30); two runs give identical md5 for windows.json (c5f878dd...), targets.json (2e86d59b...), o1-v2.png (318bdf6b...);
generated houses on reserved land or landmarks in o1-v2: 0 of 6015 (oracle.ts dropped 22 before the check). Fetched: Shrewsbury and Stamford (queries in windows.json, data in scratch/osm-ref/).
Run times: osm_to_graph 8 s, oracle.ts 10 s, lineup 2 s, measure 5 s. Details: out/B0/FINDINGS.md.

## B1
Stack: Node (b1.ts, own occupancy raster, no repo layer code) + Python (b1_measure.py merges B0-style per-panel measures into out/B1/key.json; lineup.py renders). Sheet seed 7: out/B1/lineup.png, key.json, pairs.png.
Rules and fitted constants (K_FRONT 1.2, RUN 80 m, AMALG 0.2, HUGE 0.022, rear range x2.2, backland 0.85/0.7/0.4/0.12, depth 12/9.5 m): out/B1/FINDINGS.md.
Done-check: two runs identical md5 (lineup.png ace01a7a, key.json 5495b1b2, pairs.png 52244b14); generated houses on reserved/landmark 0 of 2193; time per panel 0.1-0.2 s generation.

## B2
Stack: Python (b2.py: numpy, scipy, own raster; lineup.py unchanged). Catalogue 2593 runs from 6 towns (leave-one-town-out); sheet seed 22; out/B2/lineup.png, key.json, pairs.png, catalogue.json.
Done-check: two runs identical md5 (lineup.png 91dc21f2, key.json 492026a4, catalogue.json 390ec2d8); houses on reserved/landmark 0 of 1186; own-town runs placed 0 (assert per run).
Reports: catalogue per town/group in catalogue.json; empty-for-lack-of-match 0.28-0.38 of intended frontage length per gen window; 0.6-0.9 s per panel. Details: out/B2/FINDINGS.md.

## S1 (2026-12-16)
B1 on product streets (town, walled-town, river-town s0), W2c and F3c town-s0. See out/S1/FINDINGS.md. Files: s1_adapter.ts, b1.ts (argv ids), lineup.py (S1 branch), b1_measure.py (CAND env). Class mapping highway/street/lane -> secondary/residential/service. Missing inputs: footways, landmarks and reserved land for W2c/F3c (copied from product town s0). 0.1 s per panel; 0 validity violations; md5 stable over two runs.

## C1 (2026-12-16, re-run after amendment 38)
26 towns scored (6 new fetched: Tabor, Prachatice, KutnaHora, Freistadt, SteinamRhein, Murten; 0 fetch failures), q3 over non-path streets. Thresholds (worst of Ludlow/Salisbury/York) q1 .509, q2 .265, q3 .490 (Ludlow). Usable 7: Ludlow, Salisbury, York, Shrewsbury, CeskyKrumlov, Tabor, KutnaHora. Minima NOT met: pool 3 towns (all continental) / 9 windows, sources 4 towns / 0 continental. Stopped as the card says. See out/C1/FINDINGS.md. Files: catalogue.py, out/C1/catalogue.json (md5 6e2fb453, two runs identical).
