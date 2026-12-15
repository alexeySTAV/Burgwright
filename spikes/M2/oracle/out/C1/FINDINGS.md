# C1: source catalogue (STOPPED: minima not met)

Question: are there 20 towns of usable OSM building quality, enough for a held-out pool (>=4 towns, >=1 continental, >=9 windows) and fragment sources (>=6, >=2 continental)?
Answer: no. Strict rule (no score worse than the worst of Ludlow, Salisbury, York) leaves 6 usable of 20. Card says stop and report.

Fetch: Overpass, pattern of QUERIES.txt (bbox +-700 m about the town centre = historic core + ~300 m margin; `[out:xml][timeout:120][bbox:s,w,n,e];(way;relation;);(._;>;);out;`),
14 new towns, 0 final failures (Thame, Bridgnorth, Noerdlingen, Telc needed mirror retries). Bboxes (s,w,n,e; the bbox for the 14 fetched, in order):
Ledbury [bbox:52.027967,-2.435122,52.040633,-2.414678];Hexham [bbox:54.965167,-2.111955,54.977833,-2.090045];Totnes [bbox:50.425467,-3.695872,50.438133,-3.676128];Lavenham [bbox:52.102167,0.786461,52.114833,0.806939];Beverley [bbox:53.835967,-0.439258,53.848633,-0.417942];Richmond [bbox:54.396967,-1.747303,54.409633,-1.725697];Rothenburg [bbox:49.370967,10.169542,49.383633,10.188858];Thame [bbox:51.740367,-0.988556,51.753033,-0.968244];Bridgnorth [bbox:52.527267,-2.430137,52.539933,-2.409463];Dinkelsbuehl [bbox:49.064167,10.309902,49.076833,10.329098];CeskyKrumlov [bbox:48.806367,14.307951,48.819033,14.327049];Monpazier [bbox:44.673367,0.888956,44.686033,0.906644];Noerdlingen [bbox:48.844567,10.479444,48.857233,10.498556];Telc [bbox:49.178067,15.44368,49.190733,15.46292];
Town names are ASCII in files (Dinkelsbuehl, Noerdlingen, Telc, CeskyKrumlov). QUERIES.txt is in gitignored scratch/osm-ref/.

Scores (core = 600 x 600 m square on the market point; q1 non-rectangular outline share, q2 built share of urban blocks (raster faces 150-40000 m2),
q3 share of top-class street length with a building within 5 m; top class = OSM classes primary, secondary, tertiary, pedestrian, residential accumulated until >= 400 m in the core).
Thresholds (worst of Ludlow/Salisbury/York): q1 0.509, q2 0.265, q3 0.231.
town q1/q2/q3: Alnwick .456/.324/.052 (fails q1,q3) | Ludlow .509/.265/.420 ok | Salisbury .531/.527/.375 ok | York .584/.464/.231 ok | Shrewsbury .695/.475/.438 ok
Stamford .651/.338/.140 (q3) | Ledbury .224/.219/.103 | Thame .599/.130/.055 | Bridgnorth .482/.141/.143 | Hexham .371/.360/.195 | Totnes .532/.351/.115 (q3)
Lavenham .453/.203/.367 | Beverley .525/.407/.362 ok | Richmond .572/.297/.049 (q3) | Rothenburg .324/.464/.342 (q1) | Dinkelsbuehl .186/.405/.682 (q1)
Noerdlingen .369/.562/.541 (q1) | Telc .577/.327/.190 (q3) | CeskyKrumlov .648/.344/.661 ok | Monpazier .258/.239/.034
Usable (6): Ludlow, Salisbury, York, Shrewsbury, Beverley, CeskyKrumlov. Of these the exemplars (Ludlow) are barred from the pool.
Split with seed 37 (pool = Beverley, CeskyKrumlov, 6 windows; sources = Ludlow, Salisbury, York, Shrewsbury, 0 continental) misses: pool 2 towns / 6 windows, sources 4 towns / 0 continental.

What decides it: q1 and q3 only. Only 2 continental towns pass q1 (Telc, CeskyKrumlov; the German/French half-timbered towns have q1 0.19-0.37, buildings traced as rectangles).
q3 ("top class") is noisy in OSM: in many towns the primary/secondary way is a bypass, not the market street (Alnwick, Richmond, Thame, Telc). Sensitivity (diagnostic, not the verdict):
q3 over all non-path streets instead gives Alnwick .35, Richmond .24, Totnes .42, Stamford .45, Telc .41, Hexham .35 (all >= .231 apart from none); dropping q3, usable = 10
(Ludlow, Salisbury, York, Shrewsbury, Stamford, Totnes, Beverley, Richmond, Telc, CeskyKrumlov) but only 2 continental (Telc, CeskyKrumlov), so the 1 pool + 2 source continental minima still fail.
Alnwick's own scores (reported as asked): .456 / .324 / .052.

Windows: pool windows were picked with pick() from osm_to_graph.py, overlap 0 with every B0 window and O1 crop in the same town, <= 0.30 within a town, none rendered.
Not shown: whether q1 is a fair continental measure (no look at the data); rectangle tolerance (8 deg collinear, 12 deg right angle) is mine.

Recommendation: the orchestrator decides. Options: (a) take Alexey's call to relax q1 for continental towns (only per-region thresholds: Rothenburg, Noerdlingen, Dinkelsbuehl pass q2/q3), giving 5 continental;
(b) redefine q3 as all non-path streets (needs his ok, it changes the contract); (c) fetch more towns. Any of (a)+(b) gives >= 6 sources and a pool; I did not apply them.
Files: catalogue.py, out/C1/catalogue.json (scores, no geometry; meets_minima false), this file.
