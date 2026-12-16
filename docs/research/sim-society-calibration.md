# Calibration sources for a class-based town simulation (c. 1100-1930, English and Bohemian)

Date: 2026-12-16. Researcher: sonnet, web + project notes. Status: PARTIAL. Open-web search returned few full texts. Most of the
core literature (Dyer, Palliser, Rosser, Keene, Conzen, Slater, Czech atlases) is paywalled or print-only; local
`docs/research/thirdparty/` holds only procedural-generation papers (nothing on urban history), so it was not used.

Evidence tags: **[F]** seen in a page fetched or in a search summary this session (url below); **[P]** taken from an earlier project
note (`docs/research/land-value.md`, `burgage-cycle-density.md`, `organic-era-populations.md`), where the tag was set by that note's
author; **[R]** my recall of the literature, UNVERIFIED, use only as a prior; **[I]** inference or proposed proxy. Nothing tagged [R] or [I]
may become a contract constant without a check.

## Question
What are the classes, shares, needs and behaviours per era that a town simulation (budgets and desires drive construction) needs, with
values, ranges, place/period and source?

## Answer (short)
1. A town is not a set of equal households. Use **households** as the agents (4-5 persons in England, c. 6 per house in Bohemia, with a servant/apprentice share of
   10-15 % of persons), grouped in five wealth bands whose **taxed-household shares are well attested for 1660s England**: 55-75 % of taxed households had only 1-2 hearths, 6-16 % had 5+ (York 56/29/16, Norwich 76/16/6, Bristol 53/37/11, Exeter 70/19/11, Newcastle 76/18/6) [P, Robinson 2019]; 15-40 % of households were exempt from the tax altogether [P].
2. The strongest location rule is **street level, not zone level**: best-to-worst street rent ratio 7.5:1 (Hull 1347), ward medians 6.7:1 (London 1693), court/alley 0.4-0.85 of the street plot (London 1693) [P]. Rich live on the main street or just outside the noisiest core; noxious trades are pushed to water and edges.
3. Population is **immigration-fed**: towns lost people to death in every era to c. 1750 ("Urban Graveyard"), plague hit 10-20 % in a crisis year (England 1361-2 c. 20 %, 1369 10-15 %, 1471 10-15 %, 1479-80 up to 20 %, London 1665 c. 20 %) [F]; migrants replaced London's 1665 losses within 2 years [F].
4. Land is held mostly **by rent**: owner-occupancy of 25-80 % by ward (Leiden, Bruges), with Prague's Old Town houses owned by the upper and upper-middle class while craftsmen rented [F]. Rent and tenure fix who can build.
5. Hard gaps: class shares for 1100-1300; plot sizes at Bohemian foundation by class; ground-rent levels relative to income; rebuilding cycle length; 1800-1930 Central European household and density data. Proxies are listed per section.

## 0. Conventions for the tables
Households are the unit of choice. Persons per household/house: England 4.75 mean from the 16th c. to 1911, large households driven by live-in servants not kin (Laslett, as relayed) [F]. Servants were 11-14 % of the English population 1650-1821, lodgers a further 5-6 % [F]. Cities ran smaller: 1695 London Cheapside 3.4, Tower Hill/Aldgate 2.6 [F]. Bohemia: 331 houses for almost 2,000 people at Cesky Krumlov in 1585 = 6.0 persons per **house** (houses hold several households) [F]. Manchester township 6.96 persons per house 1801, 6.33 in 1831 [F]. Caution: a 4.75 multiplier on 1524-5 tax lists is not safe in towns [F].

## 1. Classes and shares per era

### 1.1 Anchor data (all eras)
| Item | Value | Range | Place / period | Tag, source |
|---|---|---|---|---|
| English population in towns of 10k+ | 5 % | - | c. 1300 | [F] Black Death in English towns (Urban History) |
| English population in towns > 2,000 | 10 % (+5 % small boroughs) | - | c. 1300 | [F] same |
| Population in cities of 10k+ | 3 % / 6 % / 13 % / 20 % | "just over 3", "almost 6", "over 13", "over 20" | 1500 / 1600 / 1700 / 1800 | [F] Withington (whiterose preprint) |
| Population in towns > 5,000 | 5 % / 8 % ; 15-21 % ; 27.5 % | - | 1540 / 1600 ; 1750 ; 1801 | [F] Cambridge Social History of England; Warwick lecture notes (weak) |
| London share of England | c. 5 % / >10 % / c. 10 % / 21.6 % | - | 1600 / 1700 / 1801 / 1901 | [F] Cambridge Group blog |
| Britain > half in towns | 1851 | - | - | [F] same |
| Bohemia+Slovakia in settlements < 2,000 | 90 % (1800) to c. 60 % (1900) | - | combined, not Bohemia alone | [F] historyrise.com (weak) |
| Cities >= 10,000 in England 1300 | c. 15 | - | London 80-100k, Norwich 17k (1311) -> 25k (1333), Winchester c. 10k | [F] Black Death in English towns |

### 1.2 Class shares by era
Per-town class shares for 1100-1500 were not found in an open source. The rows give (a) what is attested and (b) a proposed
proxy, all [I] unless noted. Shares are of **households** within a town of 2,000-15,000 (not national).

| Class | 1100-1300 | 1300-1500 (incl. Black Death) | 1500-1700 | 1700-1800 | 1800-1930 |
|---|---|---|---|---|---|
| Lord's household / castle garrison | 1-3 % of persons in a castle town; 0 in a free borough [I] | same, declining | gentry town houses seasonal (West End, Westminster) [P] | same | gone or estate-owner |
| Clergy and religious houses | national clergy c. 2-3 % [R]; cathedral or abbey towns 5-10 % [R] ; York 1349 priests 111 -> 299 (ordination register shows heavy clergy mortality, 30-48 %) [F] | same, then Reformation removes houses 1536-40 in England [R] | parish clergy only | Bohemia: Joseph II suppresses 738 houses empire-wide 1780s, plan for 450 more cancelled [F, weak/old] | small; church as landowner shrinks |
| Patricians / big merchants | 1-3 % [I] | 1-3 %; Newcastle merchants held 4-6 hearths each [P] | 1-4 % (Newcastle Pink Tower 6.8 hearths/house vs 2.1 mean) [P] | merchants + bankers; King 1688: "merchants by sea" 2,000 families of 8 persons (income 400) + 8,000 of 6 (200) [F] | bourgeoisie 3-8 % [I] |
| Guild masters / shopkeepers (food, cloth, leather, metal, building) | 20-35 % of households [I] | 25-40 % [I] | King 1688 nation: shopkeepers/tradesmen 40,000 families (2.9 % of all), artisans 60,000 (4.4 %), 4.5 and 4.0 persons per family [F] | same, plus factory-masters | 15-25 % [I] |
| Journeymen, apprentices, servants (mostly inside masters' households) | 10-20 % of persons [I] | 10-15 % servants + apprentices [F: servants 11-14 % of pop. 1650-1821] | same | domestic service the largest female occupation in 1851 (>1M in England and Wales) [F] | wage workers: separate households |
| Labourers, poor, unrecorded | 30-50 % [I] | 40-60 %; Newcastle exempt 41.5 % town, 79.2 % Sandgate [P] | King 1688: labourers + out-servants 364,000 families (26.8 % of all, 3.5 persons, income 15), cottagers + paupers 400,000 (29.4 %, 3.25-3.5, income 6.5) [F] | same | industrial workers, back-to-back courts |
| Industrial workers | none | none | none | early (textile) | 1850-1930 majority of new housing demand [I] |

Notes: King's 1688 table is national and rural-heavy, and Arkell (EHR 2006) finds its household sizes and lower rows unreliable [F]. Hearth-tax
distributions (see Answer 1) are the best urban evidence for the wealth pyramid [P]. For Bohemia the 1567 house tax counts show scale:
Prague Old Town 946 houses, New Town 1,105, Kutna Hora 594, Tabor 512, Plzen 416, Ceske Budejovice 361 (+69 suburb), Krumlov-sized towns 100-350 [F, psp.cz], so most Bohemian towns were 150-700 house towns.

### 1.3 Gaps (class shares)
- No urban poll-tax or subsidy share by wealth band for 1100-1500 was reached. Proxy: scale the 1660s hearth-tax pyramid backwards by 0.8 (more wage-dependent in the 14th c., fewer in the 15th after the Black Death raised wages) [I].
- No Bohemian share by class before 1650. Proxy: use the 1567 house counts and treat the exempt/podruh stratum as 30-50 % of households [I].

## 2. Location preferences and repulsions
The full gradient set is in `docs/research/land-value.md` (do not duplicate it here); the load-bearing numbers:

| Rule | Value | Evidence |
|---|---|---|
| Street-level best:worst rent | 7.5:1 within a 1 km walled town | [P] Hull 1347 (hedonic regression, R2 0.78) |
| Distance decay of rent from the main junction | rent ~ d^-0.43 (x0.74 per doubling) | [P] Hull; market-place distance NOT significant |
| Ward medians best:worst | 6.7:1 (means 4.0:1) | [P] London 1693 (21,013 assessments) |
| Court/alley vs street plot, same ward | 0.4-0.85, typical 0.6 | [P] London 1693 |
| Core ring vs edge wards | 2.7:1 means, 3.3:1 medians | [P] London 1693 |
| Frontage elasticity of rent | 0.365 (doubling frontage +29 %); corner +18-25 % | [P] Hull |
| Rich settle in the quiet ring beside the commercial core | belt several hundred metres wide | [P] Amsterdam 1832 (Lesger et al.) |
| Rich-poor step | typically 50-100 m between neighbouring quartiles | [P] Amsterdam |
| Noxious trades kept out of rich streets | Herengracht trade ban 1618; industry to the Jordaan | [P] |
| Slaughter and tanning at water and edges | Gloucester butchers by the quay 1454; Coventry slaughter ban within the walls, fines for dumping 1421; tanners on the Fleet in London | [P] (secondary) |
| Market-quay junction beats the market place itself | Hull; Newcastle Sandhill | [P] |
| Waterfront splits by trade: customs quays rich, wharf trades poor | London 1693 (Billingsgate, Tower means 34-37; Vintry, Queenhithe, Dowgate 17-21) | [P] |
| Clergy and officials cluster at the cathedral close or castle | asserted widely, not measured | [R] close and castle: A-field bonus with a hard boundary [I] |
| Planned extensions create an elite belt by rule | Amsterdam 1615/1618; West End estates 1609, 1630 | [P] |

Bohemian-specific: no measured gradient reached. [R] Czech locational towns put the burghers on or beside the square and the
main streets; the Prague study found house ownership concentrated in the upper and upper-middle classes and craftsmen renting living and workspace [F, Musilek 2024].
Proxy: apply the Hull/London gradient shape unchanged, with the square as one of two nodes [I].

Industrial era: stations create a commercial node and a poor strip along the tracks; industry and docks pull cheap housing beside them (Hoyt-like sectors) [P/I, no measured source]; coal smoke makes upwind matter from c. 1750 [P, weak].

## 3. Land ownership, tenure, plots
### 3.1 Who owned and developed
| Period | Owner / developer | Evidence |
|---|---|---|
| 1100-1300 | Lord or king as founder; burgesses hold plots, churches and abbeys large landlords (Westminster Abbey; priories in Norwich: cathedral priory assize rents c. 17 pounds, Great Hospital 8 + 13 pounds 1353/4) [F, footnotes] | Norwich Urban History article; share held by religious houses not obtained |
| 1300-1500 | Rentier burgesses buy up plots after the Black Death; London property one third unused in 1357 [F, secondary]; Bruges owner-occupancy 43 % -> 34 % -> 27 % (1382 -> 1583 -> 1667) [P] | |
| Bohemia 1300-1500 | Founding lord (king, noble) and German settlers; 14th-c. construction boom in Prague Old Town brought houses built purely for rental; owners upper and upper-middle class [F, Musilek] | |
| 1500-1700 | Elite buys and merges plots (Bruges Riddersstraat 35 -> 25 houses; Sint-Clarastraat 53 -> 33) [P]; aristocratic planned estates (Bedford, Covent Garden 1630) [P] | |
| 1700-1800 | Estate developers (London) and, in Bohemia, the Josephine dissolution frees church plots (Old Town walls ordered unified 1787) [F] | |
| 1800-1930 | Speculative builders, building societies, limited companies [R]; Prague wall demolition decided 30 Oct 1866, started 20 Jul 1874, treasury would not give land free [F]; Vienna Ringstrasse walls razed after 1857 [F] | |

Gaps: no figure for share of town rental stock held by churches (proxy 20-40 % in a cathedral or abbey town, 5-15 % in a lay borough [I from recall; low]).

### 3.2 Tenure and rent
- English burgage: money rent, usually a flat annual quit-rent (1s/yr at Wexford 1418) [F, Wikipedia Burgage]; free alienation and inheritance [R]. Typical rents 3s-11s for a messuage in Norwich 1298-1331 [F]; Hull rents in the 1347 rental [P].
- London property rents from a few shillings to c. 5 pounds a year 1273-1546; Cheapside rents flat 1400-1550 [P].
- Czech royal towns: houses held in hereditary free ownership under Magdeburg or Nuremberg-type law; ground rent (emphyteusis, "erbzins") owed to the lord [R, UNVERIFIED]. 1567 house tax: 1.25 kopy per house in royal towns, 15 groschen (one fifth) in noble-held towns like Prachatice, Jindrichuv Hradec, Cesky Krumlov [F].
- Amalgamation of burgage tenements was uncommon in England until the second half of the 19th century [F, Wikipedia Burgage]; the Conzen cycle puts amalgamation in the recessive phase [P].

### 3.3 Plot sizes at foundation (width x depth)
| Place | Plot | Source |
|---|---|---|
| Salisbury | 3 x 7 perches = 15 x 35 m | [P] |
| Ludlow | 2 perches wide (10 m) x 18 deep (90 m) | [P] |
| Hungerford | 11 yd (10 m) x 110 yd (100 m) | [P] |
| Alnwick | 28-30 ft (8.5-9 m) | [P] Conzen 1960 relayed |
| Thame | c. 20 m | [P] |
| Scottish burghs | 5.8-12.8 m | [P] |
| Winchester houses | 15-20 ft (4.6-6.1 m), commonest 16.5 ft | [P] Keene via thesis |
| London by 1200 | 40-50 ft (12-15 m); Poultry shops 2.3 m mean | [P] |
| Bohemia (Trebon, Premysl Otakar II parcelling 1260s) | **house** width 8.6-9.0 m, depth c. 21 m | [F] Czech archaeology study (search snippet) |
| Bohemian large house on a plot | 15-20+ m, exceptional | [F] same source |
| Ceske Budejovice square | c. 133 x 133 m | [R] |
Foundation-plot differentiation by class: no source. Proxy: the market-square frontage is cut narrow (2-8 m shop strips), residential
streets take the module (8-10 m), rich amalgamate to 12-20 m [P, inference]. Subdivision limit: Poultry 7.5 ft shops [P].

## 4. Building types per class and era
| Item | Value | Tag, source |
|---|---|---|
| Stone houses in English towns | from the late 11th c. in London, rare before the mid-12th c., concentrated on main commercial streets and the waterfront; timber still dominant in York until the 18th c. | [F] search summaries |
| Peasant houses to stone in stone belts | late 12th-13th c. | [F] |
| Norwich brick after 1507 fires | 718 houses (about 40 % of stock) burned | [F] Wikipedia |
| Great fire frequency | over 300 English urban fire disasters (10+ houses) 1500-1750; 5 of the 8 biggest peacetime fires 1656-86 | [F] Garrioch |
| Fire share lost | Troyes 1524 up to a quarter; Norwich 40 % | [F] |
| Fire regulations force brick or tile | Blandford Forum Act (1731) [F] | [F] |
| Bohemian burgher house | 2-3 storeys, deep narrow plan, stone ground floor, arcade (Laube) in 14th-15th c. in royal towns; Renaissance gables 16th c.; Baroque facade overlay 17th-18th c. | [R] not verified in this pass |
| Bohemian house plot | 331-349 houses in Krumlov at 2,000 persons (6.0 persons/house) | [F] |
| Rear courts and tenements | Prague: dozens of rental houses built in the 14th c.; London lanes and courts behind substantial streets; Amsterdam inner-court sloppen only behind some canal fronts | [F]/[P] |
| Early industrial back-to-back | 60-75 houses per acre, about 300 persons per acre, Leeds from 1790 | [F] Wikipedia Back-to-back |
| Late-century | c. 200 persons in 50-60 houses per acre around 1880 (post 1875 Artisans Act) | [F] same, relayed |
| Manchester township density | 42.8 / 86.3 / 113 persons per acre 1801 / 1831 / 1851 | [F] Salford repository |
| Liverpool courts | c. 700 persons per acre | [F, Muthesius via textbook; suspicious, use as upper bound] |
| Plot cover by burgage phase | institutive 10-30 %, repletive 30-60/70 %, climax 60/70-100 % | [P] Conzen via Koster |

Gaps: house storeys by class and era (English Great Rebuilding 1570-1640 [R]), timber-house lifespan (no source; proxy 80-150 years for a plot-level rebuild event [I]), Czech house plan types by plot width. Rebuilding cycles are not measurable from the sources reached.

## 5. Demographic dynamics
| Quantity | Value | Range | Place / period | Tag, source |
|---|---|---|---|---|
| Black Death mortality, England | 40-60 % widely accepted | 20 % (Russell) to 62.5 % (Benedictow) | 1348-9 | [F] Wikipedia Black Death in England |
| Clergy mortality | 30-40 % ; York up to 48 % in parts | - | 1349 | [F] same |
| Later plague returns | 1361-2 c. 20 %; 1369 10-15 %; 1471 10-15 %; 1479-80 up to 20 %; 5-12 year returns | - | England | [F] same |
| Great Plague London | c. 100,000 = 20 % | - | 1665 | [F] |
| Bristol outbreaks | 10-20 % (1565, 1575, 1603, 1645); 0.6 % in 1665 | - | - | [F] Wikipedia |
| Bohemia Black Death | traditionally "spared"; urban mortality perhaps c. 10 %, less in countryside; 1380 epidemic worse | weak | 1350, 1380 | [F] Mengel 2011 via secondary summaries |
| Thirty Years War, Czech lands | 10-40 % population loss | - | 1618-48 | [F] search summary |
| Cesky Krumlov | 1585 c. 2,000; c. 1600 c. 2,100; mid-17th c. almost the same, 349 houses (4 deserted, 4 burned) | war had no effect | S. Bohemia | [F] encyklopedie.ckrumlov.cz |
| Population-growth rate examples | Norwich 12,000 (1520) to c. 30,000 (1700), about 0.4 %/yr | - | - | [F] CamPop |
| English town populations 1377 vs 1801 | York 10,872 -> 16,846; Shrewsbury 3,123 -> 14,739; Stamford 1,827 -> 4,022 | see note | - | [P] organic-era-populations.md |
| English 1801 / 1930 site ratios | median about 0.5 | 0.20 (York) to 0.67 (Ludlow) | - | [P] |
| Bohemian c. 1800 | 0.7 x 1869 census (0.65-0.8): Krumlov c. 4,800, Prachatice c. 3,400, Tabor c. 4,700 | - | - | [P] inferred |
| Urban natural decrease | towns lost more than they gained (Urban Graveyard 1340s-1740s) | - | Europe | [F] CamPop |
| Immigration | > three quarters of London adults born outside before 1851; 1 in 6 English had spent time in London in the 17th c.; replacement within 2 years after 1665 | - | London | [F] CamPop |
| Urban death rates fall | after c. 1750; baptisms exceed burials in towns late 18th c.; plague gone after the 1670s | - | England | [F] |
| Prague | c. 150,000 (1800) -> over 500,000 (1900, with suburbs), city proper 223,741 (1910) | conflicting | - | [F] weak; check CSU |
| Bohemian railways | 700 km (1850) -> over 6,000 km (1900) | - | - | [F] weak |

Generational turnover: no source. Proxy: 25-30 year household generation with a 2/3 chance of one heir staying; 10-25 % per generation moving class via apprenticeship [I, no data].

## 6. Options for the simulation's driving model
1. **Wealth bands as agents' budgets, locked to the 1660s hearth distribution** (55-75 / 15-30 / 6-16 %): best evidence, clean. Back-extrapolate to earlier eras with the proxy in 1.3.
2. **Class-by-trade model** (guild masters by trade group): richer but no share data for the trades; gap is wide.
3. **Rent-only market** (street-level rent field from Hull/London, households choose to maximise rent surplus): needs only the gradient table in section 2; weakest on Bohemian tenure.
Recommendation: option 1 plus the section 2 field, with the trade groups as a label, not a driver.

## 7. Open uncertainties and proposed proxies
- Class shares 1100-1500 and in Bohemia: see 1.3. Needed: Dyer "Making a Living" ch. 7-8, Rigby (1995), Swanson (York craftsmen), Palliser (Tudor York ch. 5).
- Church share of rental stock: proxy in 3.1; needs Keene (Winchester) or the Oxford 1279 Hundred Rolls.
- Czech plot sizes at foundation by class: proxy from the Trebon 8.6-9.0 x 21 m house, one 8-10 m module per burgher. Needs Velimsky, or the Czech Historical Atlas of Towns.
- Ground-rent level relative to income: not found. Proxy: rent 5-15 % of a master's income [I].
- Timber-house life, rebuilding rate: no source; proxy above.
- 1800-1930 Central European household and density data: none; use the English back-to-back figures as an upper bound only.
- Many [F] rows come from search-engine summaries (mark weak ones were flagged); verify before quoting.
- The Musilek 2024 PDF could not be read (compressed); only the abstract-level findings above.

## Sources (title, URL, date read 2026-12-16)
- Gregory King, Scheme for 1688, York University histstat: https://www.york.ac.uk/depts/maths/histstat/king.htm
- Black Death in England (Wikipedia): https://en.wikipedia.org/wiki/Black_Death_in_England
- The Black Death in English towns, Urban History: https://cambridge.org/core/journals/urban-history/article/black-death-in-english-towns/C9977252FD2099952A8488B86389E106
- Landlords and tenants, early fourteenth-century Norwich, Urban History: https://www.cambridge.org/core/journals/urban-history/article/landlords-and-tenants-housing-and-the-rented-property-market-in-early-fourteenthcentury-norwich/2E2C309A0687568D1C659DC374512EE6
- Cambridge Group, Urban society blog: https://www.campop.geog.cam.ac.uk/blog/2024/10/31/urban-society/
- Withington, Urbanization (whiterose): https://eprints.whiterose.ac.uk/105617/1/Withington%2C%20Urbanization%2C%20Final.pdf
- Mean household size in England since the sixteenth century (Laslett): https://informahealthcare.com/doi/abs/10.1080/00324728.1969.10405278
- Servants and lodgers share (encyclopedia.com Households): https://encyclopedia.com/history/encyclopedias-almanacs-transcripts-and-maps/households
- Musilek, House Owners - Tenants - Lodgers, Prague (2024; PDF unreadable, summary via search): https://upjs.sk/app/uploads/sites/7/2024/10/CaH_2024_1_Musilek_compressed.pdf
- 1567 house tax counts, psp.cz: https://psp.cz/eknih/snemy/v11b/1605-07/t050500.htm
- Cesky Krumlov demography: https://encyklopedie.ckrumlov.cz/en/region_histor_demvyv/
- Towards a fire history of European cities (Urban History); Garrioch large fires: https://www.cambridge.org/core/journals/urban-history/article/towards-a-fire-history-of-european-cities-late-middle-ages-to-late-nineteenth-century/DCF986C2797AAFB0A9B6F07DE549E501 ; https://www.whpress.co.uk/CCH/952_Garrioch.html
- Back-to-back house (Wikipedia) and Salford repository paper on Manchester density: https://wikipedia.com/wiki/Back-to-backs ; https://salford-repository.worktribe.com/OutputFile/1496367
- Prague wall demolition (ArchiWeb): https://www.archiweb.cz/en/n/home/pred-150-lety-zacalo-bourani-prazskych-hradeb
- Mengel 2011, A Plague on Bohemia? (record only): https://hds.hebis.de/herder/Record/HEB391673963
- Burgage (Wikipedia): https://en.wikipedia.org/wiki/Burgage
- Josephine monastery suppressions: https://www.habsburger.net/en/chapter/question-utility-klostersturm-under-joseph-ii
- Czech plot dimensions (Trebon): search snippet from https://digilib.phil.muni.cz/ (PDFs 128215, 140124, 140121); the fetch of the Muni overview failed.
- Project notes used: docs/research/land-value.md, burgage-cycle-density.md, organic-era-populations.md
