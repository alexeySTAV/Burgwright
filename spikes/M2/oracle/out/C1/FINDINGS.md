# C1 re-run (amendment 38): source catalogue (STOPPED: minima not met)

Question: do 26 towns give a held-out pool (>=4 towns, >=1 continental, >=9 windows) plus fragment sources (>=6, >=2 continental)?
Answer: no. Usable (no score worse than worst of Ludlow/Salisbury/York) = 7 of 26. Card says stop and report.

Fetch: 6 new towns via Overpass (bbox +-700 m about the centre, QUERIES.txt pattern, appended), 0 failures. 20 earlier files re-used.
q3 now = share of non-path street length (all highway except footway, path, cycleway, bridleway, steps, track) with a building within 5 m.
Thresholds: q1 .509 (Ludlow), q2 .265 (Ludlow), q3 .490 (Ludlow; York .509, Salisbury .526).
town q1/q2/q3 [q3 old top-class]; "-" ok, else failing measures
Alnwick .456/.324/.352 [.052] fails q1,q3 | Ludlow .509/.265/.490 [.420] ok | Salisbury .531/.527/.526 [.375] ok | York .584/.464/.509 [.231] ok | Shrewsbury .695/.475/.579 [.438] ok
Stamford .651/.338/.448 q3 | Ledbury .224/.219/.207 q1,q2,q3 | Thame .599/.130/.096 q2,q3 | Bridgnorth .482/.141/.187 all | Hexham .371/.360/.353 q1,q3
Totnes .532/.351/.421 q3 | Lavenham .453/.203/.400 all | Beverley .525/.407/.417 q3 | Richmond .572/.297/.237 q3
Rothenburg .324/.464/.782 q1 | Dinkelsbuehl .186/.405/.638 q1 | Noerdlingen .369/.562/.703 q1 | Telc .577/.327/.411 [.190] q3 | CeskyKrumlov .648/.344/.584 [.661] ok
Monpazier .258/.239/.473 all | Tabor .765/.365/.570 ok | Prachatice .569/.326/.284 q3 | KutnaHora .684/.418/.557 ok | Freistadt .588/.375/.382 q3 | SteinamRhein .659/.346/.327 q3 | Murten .407/.163/.097 all
York old q3 .231, Telc old q3 .190 (as asked). Alnwick: .456/.324/.352.

Usable 7: Ludlow, Salisbury, York, Shrewsbury, CeskyKrumlov, Tabor, KutnaHora. Ludlow is an exemplar (barred from pool).
Split, seed 37: pool = CeskyKrumlov, Tabor, KutnaHora (3 towns, 3 continental, 9 windows, 3 per sheet slot, 0 overlap with retired windows);
sources = Ludlow, Salisbury, York, Shrewsbury (4 towns, 0 continental). Misses: pool 3 < 4 towns; sources 4 < 6 and 0 < 2 continental.
Binding constraint: q3 threshold .490 is set by Ludlow itself, so q3 now rejects Stamford .448, Totnes .421, Beverley .417, Telc .411, Freistadt .382 (all near-misses on q3 only);
q1 rejects the three German half-timbered towns (traced as rectangles). Only Tabor, KutnaHora, CeskyKrumlov pass among 12 continental.
Note: a pool of those 3 plus relaxing q3 to .40 would add Stamford, Totnes, Beverley, Telc, (Freistadt .382 no) = 4 more usable (2 continental-ish: Telc only) , not applied.
Not shown: whether q3 .49 reflects real building quality or just Ludlow's dense frontage; no renders (pool windows not rendered).
Recommendation: orchestrator/Alexey decides. Options: (a) reference = mean/min over Salisbury/York only, or a tolerance (e.g. 10% below worst) on q3: would add Stamford, Totnes, Beverley, Telc (and Freistadt at 20%), giving pool >=4 and sources >=6 with 1-2 continental; (b) per-region q1 for German towns (Rothenburg, Noerdlingen, Dinkelsbuehl pass q2/q3); (c) accept fewer continental sources. Not applied.
Files: catalogue.py, out/C1/catalogue.json (meets_minima false), this file.
