# View amenity by class and era (S-R3)

Tags: [F] fact with a source, [P] proxy from a nearby case, [R] reported range, [I] inference, [proxy] modern hedonic stand-in.
Evidence quality: mostly search-engine summaries; full texts not read (Historic England 403, Benson PDF unreadable). Verify before quoting.
No local `docs/research/thirdparty/` text covers this (grep: only 3 incidental hits in Stalberg talks).

## Question
When did views attract wealthy households (England, Bohemia, German lands), how large was the premium and for which wealth bands, and what is "a view" as a measure computable from terrain and water at 90 m or coarser.

## Answer
- Onset, England: elite villa siting for a prospect from the 1720s [F] (Marble Hill, Richmond Hill / Thames; prospect admired from the late 17th c.). Marine villas c. 1760-1840 [F, Historic England title]. Picturesque villa taste from c. 1800-10 (Nash) [F]. Broad upper-middle-class suburban uptake with railways, c. 1840+ [P].
- Onset, German-speaking lands: Radebeul (Elbe, south slopes): first Landhaeuser with landscaped plots in the first half of the 19th c., on former vineyards, motive mixed climate + slope [F]. Stuttgart: 19th-c. upper bourgeoisie owned vineyard houses as showpieces on slopes [F, weak]. Villenkolonien (Grunewald, Pasing, Solln, Neubabelsberg) mostly 1870s-1900s [F title-level]; view as an explicit motive not confirmed [I].
- Onset, Bohemia: villa colonies for Prague entrepreneurs and the intelligentsia from 1850, outside the city [F, Charles Univ. study]; explicit view-and-skyline marketing only for Hanspaulka/Baba in the 1920s-30s [F]. Treat c. 1850 as the earliest, c. 1890 as the general onset [I].
- Single recommended onset for the sim: elite c. 1720 (England only), upper-middle c. 1800-1850, broad middle class not before 1880-1900, all countries; Bohemia and Germany lag England by about 80-120 years [I].
- Premium (modern, no historic price data found): water view 4-12 % over non-view in an older review, with a lower percentage for high-priced property than low-priced [R, search summary, unverified]; Bellingham ocean view 8 % (poorest quality) to ~60 % (best), falling with distance from water, mountain view not significant [F, Benson et al. 1998]; Hong Kong partial 11 %, full 22 % [proxy]; scenic-land visibility index mean 3.4 % [proxy]. Use a view term worth 5-15 % of the rent/price scale for ordinary views, up to 25-60 % for full water frontage views [proxy].
- Bands: upper band (c. 6-16 % of households per calibration §6) and upper-middle only. Poor and lower-middle bands: weight 0. The percentage premium is not larger for the rich; the rich simply can afford it, and pay for it earlier [I]. Pre-1700: weight 0 except castle/church hilltop siting, which is defence and prestige, not amenity [I].
- Measure (computable at >= 90 m): for a cell, V = sum over visible cells within R = 5 km of a weight (water 1.0, open farmland/forest 0.3, built 0), normalised by the cell count, times an elevation-above-surroundings term. Use a viewshed from the cell raised by 10 m (eye + storey); water visible fraction in the 120 degree sector facing the water gets the highest weight; distance decay as in Benson (view value falls with distance from water) [proxy]. Elevation term: (z - mean z within 1 km) clipped to 0-50 m, divided by 50 [I]. R = 5 km and the weights are guesses, tune in the sim.
- Era gating: weight(era, band) = 0 before 1700; elite only 1700-1800; upper plus upper-middle 1800-1880; extended after [I].

## Options
1. Viewshed fraction (above): faithful, costs a viewshed per candidate cell; at 90 m it is cheap if precomputed once per terrain.
2. Cheap proxy: slope-facing-water plus relative elevation, no viewshed: fast, misses blocked views.
Recommend 1 precomputed; fall back to 2 if per-cell cost bites.

## Uncertainties
- No historic price premium found; every magnitude is a modern proxy. Needed: Historic England marine-villa study full text, Yallop (Oxford thesis, Italianate villas 1800-1860), Survey of London for Hampstead/Highgate rents.
- Quantile effect (premium by price band) not verified; one search summary only.
- Bohemian and German onset rests on thin sources; no view-specific statements for Prague inner suburbs (Smichov, Bubenec).
- Health (altitude, clean air) confounds view in Hampstead/Highgate/Radebeul: share not separable.

## Sources (read 2026-12-17, via search summaries)
- Richmond Hill view, English Heritage: https://www.english-heritage.org.uk/visit/places/marble-hill/history-and-stories/the-view-from-richmond-hill/
- Historic England, The Marine Villa c.1760-1840: https://historicengland.org.uk/research/results/reports/8852/ADeliciousRetreat_TheMarineVillaanditsSettinginEnglandC1760toC1840AContextualStudy (not fetched)
- Benson et al. 1998, JREFE 16(1): https://econpapers.repec.org/RePEc:kap:jrefec:v:16:y:1998:i:1:p:55-73
- Hong Kong view premium: https://ira.lib.polyu.edu.hk/bitstream/10397/118597/1/buildings-16-01737.pdf
- Radebeul Villengebiete: https://neu.radebeul.de/radebeulmedia/Dokumente/Schriftenreihe+_Planen+und+Bauen/Gestaltungsanleitung+Villengebiete+Nieder_+und+Oberl%C3%B6%C3%9Fnitz-p-8120.pdf
- Prague villa districts (Charles Univ.): https://dspace.cuni.cz/handle/20.500.11956/32129
- Baba / Hanspaulka: https://english.radio.cz/node/8873597
- Hampstead/Highgate agent histories (weak): https://sothebysrealty.co.uk/the-journal/best-neighbourhoods-in-north-london/
