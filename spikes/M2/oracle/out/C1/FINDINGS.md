# C1 run 3 (amendment 39): source catalogue, re-score and re-split (minima MET)

Question: do 26 towns give a held-out pool (>=4 towns, >=1 continental, >=9 windows) plus fragment sources (>=6, >=2 continental)?
Answer: yes. No fetches (all 26 on disk, 0 failures). Only catalogue.py changed: q3 no longer gates; split stratified by region.
Thresholds (worst of Ludlow/Salisbury/York): q1 .509, q2 .265 (gates); q3 .490 reported only.
Usable 15 of 26 (q1,q2 both pass): Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, Beverley, Richmond (English 8); Telc, CeskyKrumlov, Tabor, Prachatice, KutnaHora, Freistadt, SteinamRhein (continental 7).
Unusable: Alnwick (q1 .456, q2 .324, q3 .352; fails q1), Ledbury, Thame, Bridgnorth, Hexham, Lavenham, Rothenburg, Dinkelsbuehl, Noerdlingen, Monpazier, Murten.
Old top-class q3: York .231, Telc .190.
Split (seed 37; shuffle usable non-exemplar towns, alternate continental/english, until >=4 towns, >=2 per region, >=9 windows):
 pool 7 towns (5 continental): Beverley, Richmond, Telc, CeskyKrumlov, Prachatice, KutnaHora, Freistadt; 21 windows, slots P1/P2/P3 = 3 each used, rest spare; 0 overlap with retired windows.
 sources 8 towns (2 continental): Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, Tabor, SteinamRhein.
Caveat: loop overshoots the minimum pool (7, not 4) because English towns with <2 fresh windows were skipped; sources still meet minima. Trim if the pool should be leaner.
Two runs: identical md5 (3d8a8f4b...). Pool windows not rendered. Scores per town in catalogue.json.
