# M3a progress

Doc: `docs/design/M3a-planned-extension.md` (approved 2026-11-24). Entry format: `docs/design/PROGRESS-TEMPLATE.md`.

Older entries: `archive/M3a-progress-to-2026-12-09.md` (history).

## Step P6 — indexed polygonsOverlap against large polygons (H4) — done (partial gain) — 920a3cc
- done-check: tsc rc 0 (both projects); detlint rc 0; geom.test.ts new property test (indexed == brute force on 12 star polygons of 300-520 vertices, with/without hole; overlap, point, segment; positives/negatives asserted) passes. Hashes identical under Node 22.23.5: haussmann-city s0 167a663bffc3e998, ring-city s0 e74547d90485857b, city s0 ab5099abd5194aca, 0 violations. Rows in bench-p6/.
- Node before (bench-742c293) -> after: haussmann s0 INV-05 4348 -> 382 ms (-91%), generate 131252 -> 121219 (-7.6%), blocks/lots 20520 -> 19250, town lots 19143 -> 18408 (-4%); ring-city s0 INV-05 1819 -> 184, generate 67603 -> 63519 (-6%), town lots 7402 -> 7322, served 2018 -> 1894; city s0 no change (24609 vs 23874 same-day baseline: noise; E is small there).
- INV-03 NOT moved (2915 -> 2846 ms): isSimplePolygon over all polygons of a haussmann s1 dump costs only ~90 ms on plain objects, so INV-03's 2.9 s is not ringsTouch/isSimpleRing; ringsTouch left unindexed. Town lots/served are below the 10% gate (their polygonsOverlap callers mostly test small-vs-small).
- design: per-polygon-object WeakMap (rebuilt if outer/holes ref or length changes) bucket grid (CSR cells, ~2 edges/cell); Proxy views return one cached proxy per target, so identity is stable. Exported test hook `setEdgeIndexThreshold`. DECISIONS: none. Stubs: none.
- open questions: 1. Accept P6 with INV-05 as its win and drop the INV-03/town-lots expectation? Rec: yes. 2. INV-03 2.9 s needs a profile (Proxy reads? polylines?) before any card.

## Step 27a — Measure: burst share, settlement holes, E rims — done (table pending: orchestrator runs it) — 9dc1e70
- done-check: typecheck rc 0; detlint rc 0. Script validated on ring-city s17, open-town-1900 s3/s16, planned-city s13, grid-port s6.
- Code: planned/outline.ts (settlementOutline, measureSettlementHoles, burstShare, eOpenKeep), invariants/settlement-holes.ts (INVP8, not registered), M2 helpers got optional params (ignoreBy on outline fns, exported holeField + HoleScope); M2 behaviour unchanged. Script: packages/layers/scripts/planned-holes.ts (not root scripts/).
- Proxies (E is not stored in the model): E = planned blocks + planned street corridors closed 12 m, water (60 m) and frame (100 m) cells excluded. Burst share is read as-of before the planned layer (lots/walls the planned layer demolished still count; yard, landmark, plaza lots out of both sides). unbuilt_drops comes from the log key unbuiltBlocksDropped (0 in all 5 runs, so probably not logged on these paths).
- Partial rows (burst | E_keep | largest hole r m at | T1 r): ring-city s17 0.679 | 0.915 | 35.8 (294,50) | 20.0; open-town-1900 s3 0.822 | (pre-fix, invalid) | 56.0 (-454,-226) | 8.0; s16 0.810 | invalid | 28.8 (-7,-256) | 16.5; planned-city s13 0.751 | 0.848 | 31.2 (-67,540) | 16.5; grid-port s6 0.773 | 0.982 | 34.4 (-1473,-3245) | 14.4. Holes > 25 m in all five (INV-P8 would fire).
- Thresholds: nothing here reaches 0.85 burst; ring-city s17 is lowest (0.68), so 0.85 does not separate yet if Alexey's cases should burst. E_OPEN_KEEP 0.9 flags planned-city s13 (0.848) only. Needs the full table before judging; no tuning done.
- Run for the full table (one command per preset, each ~1 min per seed; split to fit time limits):
  cd packages/layers && for p in ring-city planned-city grid-port open-town-1900 haussmann-city; do node scripts/planned-holes.ts --preset  --seeds s0,s1,s2,s3,s4,s5 --out /tmp/planned-holes.tsv; done; then ring-city s17, planned-city s13, grid-port s6, open-town-1900 s3,s16 (rerun open-town s3/s16, their E_keep above predates a fix). Preset ids: check src/presets.ts for the fifth M3a preset.

### 27a full table (orchestrator, 2026-12-09, local Node 22, 9dc1e70)
```
preset	seed	burst	burst>=0.85	E_keep	E_keep>=0.9	E_ha	hole_r_m	hole_at	settle_ha	unbuilt_drops	T1_r_m	viol	gen_s
baroque-residenz	s0	0.750	no	0.901	ok	19	26.8	1050,-535	103	0	8.0	0	30
baroque-residenz	s1	refused
baroque-residenz	s2	0.754	no	0.000	rim	13	11.3	669,546	103	0	8.0	1	57
baroque-residenz	s3	0.761	no	0.922	ok	21	20.0	102,742	105	0	8.0	0	37
baroque-residenz	s4	0.731	no	0.917	ok	19	17.0	-637,650	107	0	8.0	0	50
baroque-residenz	s5	0.734	no	0.934	ok	17	20.0	219,-626	104	0	8.9	0	66
grid-port	s0	0.736	no	0.964	ok	119	25.6	-63,-1443	254	0	0.0	0	69
grid-port	s1	0.760	no	0.944	ok	129	33.9	-1760,-3110	258	0	20.0	0	115
grid-port	s2	0.754	no	0.872	rim	120	44.2	-1710,-700	161	0	21.5	0	84
grid-port	s3	0.756	no	0.930	ok	117	33.0	38,-995	251	0	24.0	0	96
grid-port	s4	0.750	no	0.972	ok	125	20.0	558,-1141	256	0	0.0	0	97
grid-port	s5	0.750	no	0.802	rim	111	40.0	-170,-162	249	0	20.0	0	67
grid-port	s6	0.773	no	0.982	ok	119	34.4	-1473,-3245	254	0	14.4	0	102
haussmann-city	s0	0.765	no	0.950	ok	230	40.8	1740,-514	428	0	14.4	0	156
haussmann-city	s1	0.744	no	0.955	ok	267	40.0	-1248,-685	458	0	24.0	0	135
haussmann-city	s2	0.757	no	0.936	ok	272	39.6	1159,235	434	2	44.7	1	164
haussmann-city	s3	0.769	no	0.954	ok	247	32.2	-1476,158	419	0	16.0	0	152
haussmann-city	s4	0.754	no	0.884	rim	245	45.6	-752,1388	414	1	48.2	1	158
haussmann-city	s5	0.764	no	0.939	ok	267	40.8	-824,-1318	453	0	20.0	0	176
open-town-1900	s0	0.806	no	0.447	rim	24	34.2	-337,-121	53	0	5.7	0	21
open-town-1900	s1	0.794	no	0.860	rim	26	31.2	274,175	58	0	11.3	0	18
open-town-1900	s16	0.810	no	0.607	rim	20	28.8	-7,-256	34	0	16.5	0	22
open-town-1900	s2	0.816	no	0.708	rim	27	26.8	-306,-161	52	0	8.0	0	19
open-town-1900	s3	0.822	no	0.649	rim	25	56.0	-454,-226	58	0	8.0	0	23
open-town-1900	s3	0.822	no	0.649	rim	25	56.0	-454,-226	58	0	8.0	0	25
open-town-1900	s4	0.791	no	0.734	rim	23	33.9	-139,259	51	0	8.9	0	15
open-town-1900	s5	0.826	no	0.711	rim	26	30.5	307,73	54	0	5.7	0	18
planned-city	s0	0.760	no	0.842	rim	98	28.3	1122,-426	246	0	16.0	0	61
planned-city	s1	0.728	no	0.849	rim	100	28.0	12,758	235	0	16.0	0	82
planned-city	s13	0.751	no	0.848	rim	97	31.2	-67,540	239	0	16.5	0	51
planned-city	s2	0.767	no	0.865	rim	101	28.3	774,-35	239	0	14.4	0	84
planned-city	s3	0.754	no	0.853	rim	100	32.2	-637,546	234	0	14.4	0	85
planned-city	s4	0.731	no	0.829	rim	100	31.2	-244,994	231	0	14.4	0	87
planned-city	s5	0.749	no	0.859	rim	97	36.9	-306,-891	241	0	16.5	0	113
ring-city	s0	0.744	no	0.836	rim	97	46.8	486,671	173	0	30.5	1	56
ring-city	s1	0.713	no	0.839	rim	116	40.2	-41,622	254	0	25.3	1	87
ring-city	s17	0.679	no	0.915	ok	115	35.8	294,50	240	0	20.0	0	55
ring-city	s2	0.726	no	0.939	ok	111	33.0	102,-603	241	0	14.4	0	81
ring-city	s3	0.755	no	0.947	ok	100	28.3	-982,233	239	0	20.0	0	105
ring-city	s4	0.732	no	0.915	ok	117	25.6	-134,943	244	0	24.0	0	82
ring-city	s5	0.719	no	0.952	ok	112	37.9	-521,-546	240	0	20.0	1	84
```
- Burst share 0.68–0.83 on every preset × seed: none reaches RING_BURST_SHARE 0.85, so no ring anywhere. Lots-only numerator vs intra-mural land (streets ≈ 20%) may cap it below 0.85; definition question for Alexey before 27b. E_OPEN_KEEP 0.9 flags planned-city (all), open-town-1900 (0.61–0.73), grid-port s5, haussmann s4.
