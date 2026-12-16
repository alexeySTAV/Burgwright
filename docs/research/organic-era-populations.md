# Organic-era populations (c. 1800) for the growth sites

Question: population at the end of the organic era (c. 1800, confirmed by Alexey) for every site in spikes/M2/restart/sites/ plus Beverley, Richmond (N. Yorks), Telč, Freistadt; c. 1500 if found.

## Answer
England has real 1801 census counts (town or parish, not the wider union). The Czech and Austrian towns have no census before 1869, so their c. 1800 values are inferred. Swiss Stein am Rhein has an HLS figure for 1798. Quality: C = census, E = estimate, I = inferred. Households = pop / 5. Ratio = c. 1800 / 1930 site value.

| Town | Year | Pop c.1800 | Range | Q | Households | 1930 site | Ratio | Source / note |
|---|---|---|---|---|---|---|---|---|
| York | 1801 | 16,846 | 16,145-16,846 | C | 3,369 | 84,000 | 0.20 | VCH York (municipal borough = ancient liberty); Wikipedia list gives 16,145 |
| Shrewsbury | 1801 | 14,739 | - | C | 2,948 | 32,000 | 0.46 | Vision of Britain / Wikipedia list. The VoB union total is also 14,739, so check the area. |
| Salisbury | 1801 | ~7,400 | 7,100-7,700 | I | 1,480 | 26,000 | 0.28 | The city figure was NOT retrieved (VoB sub-district 7,126; "7,668" recalled, unverified). |
| Stamford | 1801 | 4,022 | - | C | 804 | 9,000 | 0.45 | Stamford Town Council history; the 1801 census undercounts in places |
| Ludlow | 1801 | 3,897 | - | C | 779 | 5,800 | 0.67 | Wikipedia (Ludlow) |
| Totnes | 1801 | 2,503 | - | C | 501 | 4,500 | 0.56 | Genuki / VoB parish, 1,042 M + 1,461 F. Sub-district 4,888. |
| Beverley | 1801 | 5,401 | 5,401-5,655 | C | 1,080 | none | - | VCH East Riding (5,655 is a baptism-based estimate) |
| Richmond N. Yorks | 1801 | 2,861 | - | C | 572 | none | - | Wikipedia parish table (1811 3,056) |
| Kutná Hora | c.1790-1808 | ~7,000 | 6,217-7,000 | E | 1,400 | 15,500 | 0.45 | cs.wikipedia: 1790 and 1808 7,000, 1811 6,217, 1830 8,460 (secondary, no primary cited) |
| Tábor | 1869 / c.1800 | ~4,700 | 4,300-5,400 | I | 940 | 19,000 | 0.25 | 1869 census 6,717 (town only; 10,339 with annexed villages) x 0.65-0.8. 1930 value may include annexed villages. |
| Český Krumlov | 1869 / c.1800 | ~4,800 | 4,400-5,400 | I | 960 | 8,000 | 0.60 | 1869 census 6,712-7,071 x 0.65-0.8 |
| Prachatice | 1869 / c.1800 | ~3,400 | 3,100-3,900 | I | 680 | 6,000 | 0.57 | 1869 census 4,911 x 0.65-0.8 |
| Telč | 1869 / c.1800 | ~3,300 | 3,000-3,800 | I | 660 | none (1930 census 4,270-4,420) | - | 1869 census 4,733 x 0.65-0.8 |
| Freistadt | early 19th c. | ~2,500 | 2,200-2,800 | E | 500 | none | - | de.wikipedia "around 2,500"; 1869 3,253 |
| Stein am Rhein | 1798 | 1,148 | 1,100-1,200 | E | 230 | 2,100 | 0.55 | Historisches Lexikon der Schweiz (1798: 1,148; 1850: 1,469; 1900: 1,777) |

## c. 1500 (sparse)
No source gave a c. 1500 headcount for the English towns. The only comparable figures are the 1377 poll-tax counts from the Wikipedia historical list (the citation is not checked): York 10,872, Shrewsbury 3,123, Salisbury 4,839, Stamford 1,827, Ludlow 1,758, Beverley 3,994. Rank-only entries for 1523: York 15, Salisbury 7, Shrewsbury 27, Totnes 16. Other early figures: Freistadt c. 1541 ~1,610 (implied by ~230 plague deaths at 1/7 of the population, I). Stein am Rhein c. 1500 ~1,200 (HLS, garbled text). Tábor ~3,000 in the 15th century (cs.wikipedia, E). Český Krumlov late 16th c. ~2,000 in 331 houses (E, weak). Kutná Hora c. 1500 not found. A 1500 population is not needed for the c. 1800 target. Fallback: 1500 = 1377 value, or 0.5-0.7 x the 1800 value.

## Fallbacks and cautions
- Czech/Austrian c. 1800 fallback: 0.7 x the 1869 census (range 0.65-0.8). Check it against Schaller's *Topographie des Königreichs Böhmen* (1785-90, digitised, house counts x ~6) if a tighter value is needed.
- Salisbury: if a primary value is wanted, read the VCH Wilts vol. 6 "New Sarum" population table (British History Online). I did not retrieve it (the page timed out).
- Wikipedia's York article gives 24,080 for 1801 (an unverified wider unit). Don't use it.
- English 1801 counts are known to be incomplete (Stamford source says so). A +5-10 % allowance is defensible.
- Ratios: the 1930 site values are the unverified recalled figures from the site JSONs (+-25 %). The 1930 values for York, Shrewsbury, Salisbury and Tábor (annexed villages) are the weakest. Median ratio is about 0.5, so the c. 1800 town is about half the 1930 one, except York (0.20) and Tábor (0.25).

## Sources (all read 2026-12-16)
- spikes/M2/restart/sites/README.md and *.json (population fields)
- https://en.wikipedia.org/wiki/List_of_towns_and_cities_in_England_by_historical_population
- https://en.wikipedia.org/wiki/Ludlow ; https://en.wikipedia.org/wiki/Richmond,_North_Yorkshire
- https://prod.british-history.ac.uk/node/29461 (VCH York, Modern York: Population; via search result)
- https://prod.british-history.ac.uk/node/29534 (VCH Beverley 1700-1835: Population)
- https://www.stamfordtowncouncil.gov.uk/History_of_Stamford_18456.aspx
- https://www.genuki.org.uk/big/eng/DEV/Totnes ; https://test.visionofbritain.org.uk/unit/10145946/cube/GENDER
- https://test.visionofbritain.org.uk/unit/10544210/cube/TOT_POP (Salisbury sub-district)
- https://hls-dhs-dss.ch/de/articles/001288 (Stein am Rhein)
- https://cs.wikipedia.org/wiki/Tábor, /Český_Krumlov, /Prachatice, /Telč, /Kutná_Hora
- https://de.wikipedia.org/wiki/Freistadt
