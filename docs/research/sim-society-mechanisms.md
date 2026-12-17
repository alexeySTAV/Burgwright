# Mechanism values and calibration targets for outline (c) (S-R4)

Date: 2026-12-17. Researcher: sonnet. Card S-R4, amendment 54. Follows `sim-society-calibration.md` (CAL1) and `-2` (CAL2), `sim-site-histories.md` (S-R1).
Local papers (`docs/research/thirdparty/`) are procedural-generation texts; none has urban history, so none was used. The web was used.

Tags: [F] read in a page fetched this session; [S] web-search snippet only (not opened); [K] recall, unverified (+-30 %); [I] inference or proxy, with its rule.
Open-web access was poor: the key literature (Dyer, Britnell, Campbell, Russell, Keene, Fenwick) is paywalled or returned unreadable PDFs. Most values below are therefore [S], [K] or [I]. Nothing was measured on a dev or pool site.

## Question
Tagged values for the outline (c) mechanisms (nuclei households, hinterland, housing money) and ranges for the calibration targets (SPIKE.md ## Calibration protocol), with dropped targets named.

## Answer (short)
1. **Sourced:** rent share of budget 1823-1901 (England), Goodrich castle household 122-196 (1296-97), Salisbury/Wells clergy numbers, market-radius c. 10 km (Dyer, Bracton 6 2/3 miles), 1086/1300 population densities, Bohemian tenancy 20-80 %, Domesday churches at Stamford (4), York (8 + minster), Shrewsbury (4).
2. **Proxy with a rule:** nuclei households per type and era; rural turnover share (mechanism input only); medieval and early-modern rent share; building cost per m2; landlord share in England.
3. **Dropped targets (no source):** persons/ha by town size; rural share of market turnover; market height above the river; castle-to-market distance; persons/ha 1850 for English towns. Persons/ha by era keeps a wide range only.
4. The two location targets need a measurement card on named non-dev towns (candidates in section 5); the web gave no figures.

## 1. Nuclei households (per nucleus, by era)
Unit: a "household" is the sim's agent; institutional communities are one agent of the given size in persons.

| Nucleus | Value | Era | Tag, source |
|---|---|---|---|
| Large castle, lord's household when in residence | 122-196 persons (Countess of Goodrich, 1296-97); "up to 200" | c.1300 | [F] English Heritage Goodrich |
| Large castle, staff alone | at least 50 (cooks, grooms, carpenters, masons, falconers) | 12th-14th c. | [S] worldhistory.org |
| Permanent staff under a constable (lord absent) | no number; proxy 10-25 persons (constable household 5, 5-20 men) | any | [I]: rule = 1 constable household + 1 man-at-arms household per 5 persons of required watch; scale with castle rank |
| Garrison, royal Bohemian castle | c. 60 combatants (c. 40 shooters) | pre-Hussite, c.1400 | [S] Janis/CaH 2024 (assumed, not counted) |
| Garrison, noble Bohemian castle | "very small permanent garrison until the 16th c." (Rožmberk) | to 1500s | [S] Ceský Krumlov encyclopedia; proxy 5-15 [I] |
| English garrison 12th-13th c. | no figure found | - | [I] use 10-30 men-at-arms; royal and border castles upper end |
| Castle after 1650 (England: slighted; Bohemia: seat of estate administration) | England 0 garrison, 1-3 caretaker households; Bohemia estate-office staff 10-30 | 1650+ | [K] |
| Cathedral close: residentiary canons | 7-8 (Salisbury, from late 14th c.); 53 canons in all at Wells 1264 | 1264-1400 | [S] VCH/Wells |
| Cathedral close: vicars choral | 52 (Salisbury, 1297); 20 (1552); 7 + 7 lay (1568) | 1297-1568 | [S] VCH Salisbury; Hampson/SANH |
| Close persons total | proxy 150-350 for a cathedral of Salisbury's rank (canons x 6-8 persons incl. servants; vicars x 1-2; choristers, chantry priests, close servants) | 1300-1500 | [I]: rule = sum of the two rows above |
| Close, after Reformation | 7-8 residentiaries retained; vicars 14 (Salisbury 1568) | 1550+ | [S] |
| Abbey or priory (Benedictine) | proxy 20-60 monks plus 1-2 servants per monk, plus lay brothers; 50-200 persons | 1100-1536 | [K] and [I]; no source reached. Bohemia: Sedlec abbey (Kutna Hora) same scale; suppressed 1780s (Joseph II) [F CAL1] |
| Abbey landlord share | 20-40 % of rental stock in a cathedral or abbey town, 5-15 % in a lay borough | medieval | [I] CAL1 §3.1, low confidence |
| Parish clergy | 1 priest per church, 0-2 chaplains/clerks; household 2-4 persons | all | [I]; English clergy about 1 % of population (all orders) [S, weak]; cathedral or abbey towns 5-10 % [K from CAL1] |

Bohemian note: no town-level clergy or retinue number found for any Bohemian town; use the English rows scaled by [I].

## 2. Hinterland
| Item | Value | Era | Tag, source |
|---|---|---|---|
| Market-area radius, small town | half of places traded with lie within about 10 km | 1300-1600 | [S] Dyer 1996, "Trade, urban hinterlands and market integration 1300-1600" (page not opened, 403) |
| Legal market spacing | 6 2/3 miles (about 10.7 km); Bracton, little evidence it was applied | 13th c. | [S] |
| Radius proxy by town size | 5-8 km hamlet/small market; 10 km market town; 15-25 km regional town (> 5,000); leave London-scale out | all | [I] rule: radius = 10 km x (pop/2,000)^0.25, clipped 5-25 km |
| England population, density | 1086: 1.25-2 M (1.5 M common) = 11-15 per km2; 1300: 4-6 M (peak 4.25-6 M) = 31-46 per km2 (area 130,000 km2) | 1086, 1300 | [S] Warwick pdf, J Brit Studies; densities computed [I] |
| Bohemia population, density | 1.5 M c.1300 on 52,065 km2 = c. 29 per km2; "3 M on Czech territory c.1400" (38 per km2; conflicts with the decline claim) | 1300-1400 | [S] wiki and Cambridge Black Death history; computed [I] |
| England later | c. 2.5 M trough c.1450 (about 19 per km2), 4-4.2 M 1600, 5.2 M 1700, 8.7 M 1801 (about 67 per km2) | 1450-1801 | [K] |
| Rural households per km2 | persons x 0.85 (urban share 10-15 % c.1300 [F CAL1]) / 4.75 | all | [I]; England 1300 about 5.5-8, 1450 about 3.5, 1801 about 9-11 (rural share c.70 %) |
| Rural share of market turnover | not found | - | **dropped as a target**. Mechanism value: see proxy below |
| Surplus share sold by peasants | grain: a quarter to a third kept as seed; before c.1325 peasants were the larger source of market produce than lords | 1300 | [S] Britnell, partial |

Proxy for the mechanism (no source for the turnover itself) [I]: a rural household's town-bound spend and sales as a fraction of its budget: 10 % (1100), 20 % (1300), 25 % (1500), 35 % (1700), 50 % (1850). Rule: monotone with commercialisation; ties to the Britnell reading that commercial exchange grew from 1000 to 1300. It is a stand-in, so S10h may calibrate it only against the sim-population anchors, not against a turnover target.

## 3. Housing
**Rent as share of budget (1850 target needs five bands; England sources only).**

| Household | Year | Share | Basis | Tag |
|---|---|---|---|---|
| Income £55 pa (lowest model budget) | 1823 | 13 % of income; 14.3 % of expenditure | Rundell | [F] louthlincs1838.org.uk |
| Income under £150 | 1823 | over 10 % | income | [F] same |
| Income £150-750 | 1823 | about 10 % | income | [F] |
| Higher incomes | 1823 | about 12 % | income | [F] |
| Middle class, £200 pa, £20 house | 1864 | about 10 % | income | [F] (Mrs Warren; Burnett 1986) |
| Agricultural labourer, North Riding | 1841 | 8.3 % | expenditure | [F] |
| Louth, T W Wallis, incl. rates and repairs | 1846-50 / 1851-55 | 15.3 % / 8.0 % | expenditure | [F] |
| Working-class York | 1901 | 12.8 %; 15.6 % just above poverty line | income | [F] Rowntree |
| Working class Britain 1850-1914 | undated | "over 85 % paid about one fifth"; "almost half paid a quarter to a half" | income | [S] Cambridge IRSH, garbled; low confidence |

Target for 1850, five bands (poor to rich) [I from the rows above]: 8-15 %, 10-15 %, 10-13 %, 9-12 %, 10-12 %; London and large industrial towns at the upper end (rents rise with the need to live near work [F]). The middle three bands are not separated by any source; treat the band split as one range 8-15 %.

Earlier eras: no urban share found. Anchors: craftsman's house rent about 20 s a year, cottage about 5 s (price list, undated) [S, weak]; London rents "a few shillings to c. £5" 1273-1546, Cheapside flat 1400-1550 [P CAL1]; Prague whole house or flat 2-17.5 kopy groschen yearly 1392-1412 [F CAL2]. Proxy [I]: share of budget 15-25 % for the poorest tenants (rent 20 s on an income of £3-5), 10-15 % for middle bands, 5-10 % for the rich; flag as proxy.

**Building cost.** Building a small house or a parish church roof: £5-10 (Dyer, carpenters) [S]. Small craftsman dwelling floor area 40-50 m2 (Prague c.1500) [F CAL2]. So medieval cost about £0.10-0.25 per m2 of floor. Annual craftsman income of £3-6 (day wage 3-6 d x 250 days) [K], so building cost is 2-6 % of annual income per m2, or 1-3 years of income per small house [I]. For 1850 no figure found. Proxy rule: hold the cost per m2 at the same multiple of annual income of the middle band (2-6 %); a house of 40-50 m2 then costs 1-3 years of income. Flag [proxy].

**Landlord share of urban stock.**

| Place | Value | Tag |
|---|---|---|
| Bohemian/German towns, renters among taxpayers | 20-50 % (lower in suburbs) | [F] CAL2, Musilek 2020 |
| Rostock 1522 | 57 % of households rented | [F] CAL2 |
| Cologne St Columba 1487 | 661 of 822 houses (80 %) rented out | [F] CAL2 |
| Bruges owner-occupancy 1382 / 1583 / 1667 | 43 % / 34 % / 27 % | [P] CAL1 |
| Budweis 1416 | inmates 39 % of heads; non-owners 50-60 % | [F] CAL2 |
| England | no town figure; proxy = Bruges shape: renters 50 % at 1300, 60-70 % at 1550-1700, 65-75 % 1850 in towns above 5,000 | [I] |

**Churches per town at 1100** (dev sites that were towns then; York, Stamford, Shrewsbury, Totnes, Stein am Rhein per S-R1).

| Site | Churches | Tag |
|---|---|---|
| Stamford | 4 in Domesday; only St John's survives as an early-13th-c. building | [S] RCHME Stamford |
| York | 8 churches plus the minster in 1086; about 45 by 1300 | [S] wikipedia / VCH |
| Shrewsbury | St Chad, St Alkmund, St Mary, St Peter (4), all pre-1066 | [S] domesday-site snippet |
| Totnes | not found; proxy 2 (parish church plus the priory church of St Mary, founded c.1088) | [K] / [I] |
| Stein am Rhein | priory (St Georgen) plus one parish church; proxy 2 | [K] / [I] |
| Others (Ludlow, Salisbury, Krumlov, Kutna Hora, Prachatice, Tabor) | no town at 1100 (S-R1), so none | [F] S-R1 |

Rule for `[old_core]` [I]: at an old town, 2-8 churches at 1100, median 4; York is the upper bound; add about 1 church per 600-1,000 inhabitants by 1300 (York 45 for c.15,000 = 1 per 330; Stamford 11 parishes in 1548 for under 4,000, [F] S-R1) so use 1 per 350-1,000.

## 4. Calibration targets (ranges)
| Target | Range | Tag, source | Status |
|---|---|---|---|
| Gross persons/ha, medieval walled town, any size | 150 average, 75-250 plausible; 75 for garden cities, crowded up to 300 | [S] Bosker et al. 2013 model assumption (150/ha; not a measurement), via arXiv 2401.14435; game-demography guides | keep as one wide band for 1100-1500; **dropped** as a by-size target |
| Early-modern town | 75 per ha periphery to nearly 200 in the centre | [S] Leiden 1574 census | keep for 1500-1700 |
| Bohemia 1585 | 115-140 per ha (6 persons per house, 19-23 plots/ha) | [I] CAL2 §2, from Krumlov 1585 [F] | keep as envelope |
| Bohemia core 1869-1900 | 170-320 per ha (9-14 persons per house) | [I] CAL2 §2 | keep as envelope |
| England 1850 courts/towns | none found | - | **dropped** |
| Persons/ha by town size | none found | - | **dropped** |
| Housing share of budget, five bands, 1850 | 8-15 % per band (section 3) | [F] Rundell, Rowntree, Wallis; band split [I] | keep as one range; bands not separable |
| Nuclei households per type and era | section 1 | [F]/[S]/[I] | keep for castle (50-200 large, 10-30 ordinary), close (150-350), abbey (50-200) |
| Rural share of market turnover | - | - | **dropped** (no source) |
| Sim population vs anchors | S-R1 | [F]/[S]/[K] | keep |
| Market height above the river, river towns outside dev and pool | no figures found in the web | - | **dropped** until a measurement card runs (section 5) |
| Castle-to-market distance, planted towns outside dev and pool | none found; qualitative only: market placed beside or outside the castle gate, joined by a straight street; castles in open country needed a local market [S herefordshire HTT, historyrise (weak)] | - | **dropped** until a measurement card runs |

## 5. The two location targets: non-dev candidates
No web source gave a number for either. A target needs a measurement from elevation data (DEM) and a town plan on towns outside the 11 dev sites and the 4 pool sites (Beverley, Freistadt, Richmond, Telc). Candidate lists, picked by recall [K] and not looked up; none is a dev or pool site:
- River towns (market height above the river, at least 6): Bath, Worcester, Warwick, Durham, Bridgnorth, Hereford, Gloucester, Chester (and Bohemian: Pisek, Domazlice).
- Planted castle towns (castle-to-market distance, at least 6): Warwick, Alnwick, Knaresborough, Bridgnorth, Launceston, Pontefract, Arundel, Conwy (Bohemia: Pisek, Zatec, Policka).
Suggested follow-up: a `runner` card measuring these from public DEM and OSM, giving min, median and max; the leakage rule holds because none is a dev or pool site. Until then the card S10h target set loses these two rows.

## 6. Open uncertainties
- Every English medieval figure in sections 1-3 is [S], [K] or [I]: Russell (clergy), Keene, Fenwick, Dyer and Britnell texts were not readable. The Dyer hinterland chapter (repository.london.ac.uk, 403) and Britnell (sas-space) would give the radius and trade shares properly.
- The 150 persons/ha figure is a modelling assumption of an economic-history dataset, not a measurement.
- 1300 England density depends on the population estimate (4.25 to 6 M): 33 to 46 per km2.
- The Czech "3 M c.1400" and "1.5 M c.1300" conflict with a decline claim; use only 1300 = 29 per km2 for Bohemia.
- Rent and building-cost rows for 1100-1700 rest on one undated price list and one carpenter anecdote.
- 1850 band splits for rent share are not in any source found.

## Sources (title, URL, date read 2026-12-17)
- English Heritage, Goodrich Castle: life in the medieval household. https://www.english-heritage.org.uk/visit/places/goodrich-castle/history-and-stories/life-medieval-household/ [F]
- Louth 1838, Model Budgets: Rundell (rent shares, Rowntree, Wallis). https://www.louthlincs1838.org.uk/?p=150 [F]
- The Household Staff in an English Medieval Castle, worldhistory.org. https://worldhistory.org/article/1234 [S]
- Dyer, Trade, urban hinterlands and market integration 1300-1600. https://repository.london.ac.uk/articles/chapter/Trade_urban_hinterlands_and_market_integration_1300-1600_a_summing_up/34833177/1 [S, 403]
- Britnell, Commercialisation (search summaries); Warwick, English medieval population. https://warwick.ac.uk/fac/soc/economics/seminars/seminars/conferences/venice3/programme/english_medieval_population.pdf [S]
- Salisbury: The liberty of the close, VCH. https://prod.british-history.ac.uk/node/34868 ; Wells vicars; SANH 158. https://sanhs.org/wp-content/uploads/SANH-158-Scrase-Vicars.pdf [S]
- RCHME Stamford, Ecclesiastical Buildings. https://www.british-history.ac.uk/rchme/stamford/xlv-xlix ; Medieval churches of York (wiki). https://EN.wikipedia.com/wiki/Medieval_churches_of_York ; Domesday Shropshire. https://domesdaybook.co.uk/shropshire1.html [S]
- Housing price list and carpenters (medieval.ucdavis.edu/120D/Money.html; medievalists.net 2025/11 how-carpenters-built-medieval-england). [S]
- Medieval population density: arXiv 2401.14435 (Bosker et al. 150/ha) https://arxiv.org/pdf/2401.14435 ; Leiden, Ranking the towns https://www.universiteitleiden.nl/en/research/research-projects/archaeology/ranking-the-towns [S]
- Cambridge IRSH, working-class housing 1850-1914. https://cambridge.org/core/journals/international-review-of-social-history/article/political-economy-ideology-and-the-persistence-of-workingclass-housing-problems-in-britain-18501914/A13683316B768744167DF315AF578134 [S]
- Janis, Castles (CaH 2024 2) https://www.upjs.sk/app/uploads/sites/7/2025/02/CaH_2024_2_Janis.pdf ; Ceský Krumlov encyclopedia https://encyklopedie.ckrumlov.cz/en/region_histor_puhrro/ [S]
- Herefordshire Through Time, Towns and castles. https://htt.herefordshire.gov.uk/herefordshires-past/the-medieval-period/towns/towns-and-castles [S]
- Project notes: sim-society-calibration.md, sim-society-calibration-2.md, sim-site-histories.md.
