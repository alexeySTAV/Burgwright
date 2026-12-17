# Gross built-up area per inhabitant, c. 1900-1930 (m2/person)

## Question
Gross built-up m2 per person (streets, yards, gardens inside the continuous built-up area; no edge farmland or parks) c. 1900-1930 for (a) English historic market/county towns 3k-90k and (b) Bohemian/Central European small historic towns 2k-30k. Placeholders to check: England 150, Bohemia/continental 110 (recalled, +-40 %).

## Answer
No source found that gives built-up area plus population for a named small town c. 1900 in either region. Only large-city anchors are [F]; the small-town values below are [I], bounded by them. Keep the placeholders' order of magnitude, but England should come down a little for larger towns.

| Class | Value | Range | Tag |
|---|---|---|---|
| England, 3-10k (Ludlow, Totnes, Richmond, Stamford) | 140 | 100-220 | [I] |
| England, 10-30k (Shrewsbury, Salisbury, Beverley) | 120 | 85-180 | [I] |
| England, 30-90k (York) | 100 | 70-140 | [I] |
| Bohemia/Central Europe, 2-8k (Telc, Prachatice, Stein am Rhein, Freistadt) | 120 | 85-170 | [I] |
| Bohemia/Central Europe, 8-30k (Krumlov, Kutna Hora, Tabor) | 100 | 70-140 | [I] |

Supporting facts:
- [F] Angel et al. 2010, Annex IV, urbanized-area density (persons/ha; m2/person = 10000/d): London 1900 211 (47 m2), 1930 116 (86 m2); Paris 1900 125 (80), 1930 100 (100); Warsaw 1900 497 (20), 1930 395 (25); Moscow 1900 246 (41), 1930 290 (34). These are metropolises with tenement cores, so they are a floor for small towns, not an estimate. The sample is 30 global cities; it includes no small town.
- [F] Same paper: the global sample peaked in density about 1890 +-16; London/Paris fell about 1 %/yr after, which supports a 1900 value above the 1930 one (England 1930 about 15-25 % more m2 than 1900).
- [F] Cesky Krumlov: 9,412 inhabitants in 1900 (Wikipedia mirror table); UNESCO property (historic centre) 51.9 ha. 9,412 / 51.9 ha is 181 persons/ha (55 m2) for the centre alone, which also holds the castle complex. Built-up extent of the whole town in 1900 was not found. If it were 80-120 ha, that gives 85-125 m2/person, consistent with the Bohemia rows. [I]
- [I] English derivation: by-law terraces 40-60 dwellings/ha net x about 4.5 persons gives about 200 persons/ha net; market towns have large back gardens, closes, orchards, churchyards and institutions, so gross is about 45-90 persons/ha (110-220 m2). Smaller towns sit at the open end.
- [I] Central European derivation: walled cores 170-320 persons/ha (sim-society-calibration-2.md section 2, itself [I]); 19th-century fringe is villa/garden and lower, so gross about 60-120 persons/ha. Continental towns are tighter than English ones at the same size (courtyard blocks, 3-4 storeys); hence the placeholder ordering England > continent stays.
- [R] Modern English built-up-area densities are about 30-45 persons/ha (250-330 m2); Angel 2010: developed countries not land-rich 70 +-8 persons/ha in 2000 (140 m2). 1900 values must be denser than these; the table respects that.

## Verdict on placeholders
England 150: acceptable for 3-10k towns (within range), too high for towns above 30k (use 100). Continental 110: acceptable (use 100-120). Both +-40 % stands; no evidence narrows it.

## Open uncertainties
- Not read (paywalled/unreachable): Satchell and MacKenzie "Built-up Areas of Potentially Urban Settlements in England and Wales, 1891-1912" (UK Data Service) and Satchell et al. 2017 urban footprints. This is the best source: it gives 1901 built-up polygons for named towns. Joining it to 1901 census populations would turn the England rows into [F] for Ludlow, Shrewsbury and the rest. Worth a runner/researcher card with data access.
- Czech/Austrian: no built-up-area measurement found. Candidate: Stable Cadastre (1820s-1840s) and 1:25,000 military survey maps, measured by GIS. Czech 1900 populations come from the Austrian census.
- "Gross" definitions vary: Angel's urbanized area includes open land inside the footprint (so it is gross in the requested sense), but fringe cutoffs differ from the sim's.
- The Ludlow gazetteer parish figure (241 ac, pop. 5,935) is not a built-up area and has no date; not used.

## Sources
- Angel, Parent, Civco, Blei, The Persistent Decline in Urban Densities, Lincoln Institute 2010, Annex IV: https://www.lincolninst.edu/app/uploads/2024/04/1834_1085_angel_final_1.pdf (read 2026-12-17)
- Cesky Krumlov, Wikipedia (population table): https://en.wikipedia.org/wiki/%C4%8Cesk%C3%BD_Krumlov (read via search summary 2026-12-17)
- UNESCO, Historic Centre of Cesky Krumlov (51.9 ha): https://whc.unesco.org/en/list/617 (search summary, 2026-12-17)
- Litvine et al. 2024, Built-up areas of nineteenth-century Britain, Historical Methods 57(1): https://ideas.repec.org/a/taf/vhimxx/v57y2024i1p1-19.html (abstract only; covers 1750-1850)
- GISRUK 2025 paper on historical urban areas (pointer to Satchell et al.): https://eprints.whiterose.ac.uk/id/eprint/227096/1/GISRUK2025_GS_UoSversion.pdf (PDF unreadable, pointer only)
- Local: docs/research/sim-society-calibration-2.md section 2.
