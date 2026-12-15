# C1 run 3 (amendment 39): source catalogue, re-score and re-split (minima MET)

Question: do 26 towns give a held-out pool (>=4 towns, >=1 continental, >=9 windows) plus fragment sources (>=6, >=2 continental)?
Answer: yes. No fetches (all 26 on disk, 0 failures). Only catalogue.py changed: q3 no longer gates; split stratified by region.
Thresholds (worst of Ludlow/Salisbury/York): q1 .509, q2 .265 (gates); q3 .490 reported only.
Usable 15 of 26 (q1,q2 both pass): Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, Beverley, Richmond (English 8); Telc, CeskyKrumlov, Tabor, Prachatice, KutnaHora, Freistadt, SteinamRhein (continental 7).
Unusable: Alnwick (q1 .456, q2 .324, q3 .352; fails q1), Ledbury, Thame, Bridgnorth, Hexham, Lavenham, Rothenburg, Dinkelsbuehl, Noerdlingen, Monpazier, Murten.
Old top-class q3: York .231, Telc .190.
Split (seed 37; shuffle usable non-exemplar towns per region; pool = first 2 continental + first 2 English with >=2 fresh windows; every other usable town is a source):
 pool 4 towns (2 continental): Beverley, Richmond, Telc, Freistadt; 12 windows, 3 per town, slots P1/P2/P3 = 3 each, 3 spare; 0 overlap with retired windows.
 sources 11 towns (5 continental): Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, CeskyKrumlov, Tabor, Prachatice, KutnaHora, SteinamRhein.
Two runs: identical md5 (932d4ef7...). Pool windows not rendered. Scores per town in catalogue.json.
