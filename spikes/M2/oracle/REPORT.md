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

## C1 (2026-12-16, run 3, amendment 39)
26 towns scored on the 600 m historic core, 0 fetch failures. Usable iff q1 >= .509 and q2 >= .265 (worst of Ludlow/Salisbury/York); q3 reported only (Ludlow .490). 15 usable.
Scores q1/q2/q3: Alnwick .456/.324/.352 (unusable) | Ludlow .509/.265/.490 | Salisbury .531/.527/.526 | York .584/.464/.509 | Shrewsbury .695/.475/.579 | Stamford .651/.338/.448 | Totnes .532/.351/.421 | Beverley .525/.407/.417 | Richmond .572/.297/.237 | Telc .577/.327/.411 | CeskyKrumlov .648/.344/.584 | Tabor .765/.365/.570 | Prachatice .569/.326/.284 | KutnaHora .684/.418/.557 | Freistadt .588/.375/.382 | SteinamRhein .659/.346/.327. Unusable: Ledbury, Thame, Bridgnorth, Hexham, Lavenham, Rothenburg, Dinkelsbuehl, Noerdlingen, Monpazier, Murten. Old top-class q3: York .231, Telc .190.
Run-3 rule: seed 37, per-region shuffle of usable non-exemplar towns; pool = first 2 continental + first 2 English with >=2 fresh windows; all other usable towns are sources (fragment library, regional variant).
Roles: pool Beverley, Richmond, Telc, Freistadt (12 windows, 3 per slot P1-P3 plus 3 spare, 0 overlap with earlier sheets). Sources (11, 5 continental): Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, CeskyKrumlov, Tabor, Prachatice, KutnaHora, SteinamRhein.
Done-check: two runs identical md5 (catalogue.json 932d4ef7). Detail: out/C1/FINDINGS.md.

## O2a fragment library
580 fragments of 125 m from the 11 source towns (tiles within 520 m of the market, >= 100 m of street), planar graphs with shared vertices, roles from measures.
Per role: ribbon 42, back-lane 38, riverside 169, edge 63, planted grid 209 (measured on merged streets, >= 3 per family), none 190. Per town 35-57 (max share 9.8%). No role empty overall;
Prachatice and Totnes have 0 ribbons, KutnaHora 0 back-lane. Planted grid per town: CeskyKrumlov 13, KutnaHora 21, Ludlow 18, Prachatice 19, Salisbury 34, Shrewsbury 23, Stamford 19, SteinamRhein 12, Tabor 8, Totnes 21, York 21. Two runs identical md5. Detail: out/O2a/FINDINGS.md, sheet out/O2a/library.png.

## O2b placement (2026-12-16)
10 StreetInputs in scratch/oracle-in/O2-<town>-<mixed|regional>.json (town s0/s1/s2, walled-town s0, river-town s0). Planar (0 crossings, 0 vertex-on-edge), md5 identical over two runs, 0.03-0.21 s per town.
Trimmed share 1.3-11.3% (kill 20%; worst river-town regional 11.3%, water). Seam ends 54-96 per town: 24-35% snapped (14-35 to a vertex, 0-4 to an edge), the rest stubs; 49-97 components per town.
Sources: mixed 10-11 of 11 towns, regional 5-6; max share 0.11-0.29. Back-lane slots (2-9 per town): 2 of 55 filled from a fallback tier (walled-town regional).
Overview: spikes/M2/oracle/out/O2b/<town>.png. Details: out/O2b/FINDINGS.md.
