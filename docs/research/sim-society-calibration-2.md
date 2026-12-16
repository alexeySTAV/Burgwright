# Calibration gaps, round 2 (wealth bands, Bohemian towns, 1800-1930 density)

Date: 2026-12-17. Researcher: sonnet. Follows `docs/research/sim-society-calibration.md` (call it CAL1); tags as in its section 0:
[F] seen in a page read this session (url below), [P] project note, [R] recall, UNVERIFIED, [I] inference/proxy.
`docs/research/thirdparty/` holds only procedural-generation papers; nothing there on urban history, so the web was used.
Held-out towns (Beverley, Freistadt, Richmond, Telc) were not researched.

## Question
Close the gaps in CAL1 section 1.3 and 7: wealth-band shares 1100-1500 (England) and any era for Bohemian towns; 1800-1930 Central
European household size and persons per ha; verify or downgrade the [F] rows of CAL1 sections 1-2 that stage 1 uses; proxies with a rule.

## Answer (short)
1. **Bohemia is now covered for two dates.** Budweis (Ceske Budejovice, c. 4,000 people), tax register 1416, 837 recorded heads + 188 estimated
   propertyless maids and varlets [F, Kolar 2021 after Borska-Urbankova 1964]: burghers 34 %, suburban residents 9 %, **inmates (podruzi, own households, no house) 39 %**,
   varlets/maids 18 % (estimated, zero wealth). Wealth classes (local units): 0: 18.3 %; 0-1: 47.4 %; 1-5: 19.5 %; 5-15: 10.8 %; 15+: 3.9 % (15-30 2.1, 30-50 0.9, 50+ 0.9) of persons; the top 3.9 % hold 45 % of wealth, the bottom 66 % hold 9.4 %. Top-1 % share 22.6 % (1416), 14.2 % (1523), 9.6 % (1654); top-10 % 61.6 / 50.6 / 44.7 % [F].
2. **1523 Budweis:** 703 wage labourers (only 17 paid wealth tax), 392 craftsmen/tradesmen, 105 burghers with no stated trade, 5 nobles [F]. Wage labour = 58 % of listed persons, many of them servants inside masters' houses, so the household-level non-owner share is nearer 40-50 %.
3. **Tenancy in Bohemian/German towns** [F, Musilek 2020, read in full this time; CAL1 said it was unreadable, that was the 2024 paper]: renters 20-50 % of taxpayers (lower in suburbs); Rostock 1522 57 % of households rented; Cologne St Columba 1487 661 of 822 houses (80 %) rented out; up to 8 rental units per house in Regensburg c. 1400; small craftsman's dwelling c. 40-50 m2 around 1500. Only upper and middle strata of burghers owned in Prague. Prague yearly rents 1392-1412 for whole houses/flats 2-17.5 kopy groschen (Old Town assumed above New Town) [F].
4. **England 1100-1500:** no open town-level poll-tax shares found. Best anchor: London 1332 subsidy, 1,627 taxpayers by goods: >60 GBP 1.0 %, 15-60 10.6 %, 7.5-15 8.7 %, 3.75-7.5 15.6 %, 1-3.75 30.9 %, 0.5-1 33.4 % [F, BHO, London Record Soc.]; the editor assumed about half of householders were exempt. Small-town hearth tax 1664 (Hungerford): 100 properties, 47 % one hearth, 27 % two, plus 57 exempt entries in 1663 [F, search summary]. 1379 Howden: 94 servants of 417 taxable adults (22.5 %), 30 labourers [F, search summary].
5. **1800-1930 persons per house** (census, municipality incl. some outliers), Bohemia [F, cs.wikipedia tables]: Prachatice 9.1 (1869), 9.0 (1900), 7.7 (1930); Trebon 11.7, 10.7, 6.6; Tabor (town only) 13.7, 14.5, 9.0; Kutna Hora about 13.5 (1869), 13.9 (1900), 12.3 (1921). So 9-14 persons per house at 1869-1900, falling after 1910 as new villa suburbs add houses. Persons per ha and persons per household not found; proxies below.
6. **Verification of CAL1 [F] rows:** see section 4; most were not independently re-checkable (paywalled); I downgrade where stated.

## 1. Wealth-band proxies (rules, all [I] unless marked)
| Era / place | Rule | Basis |
|---|---|---|
| England 1100-1500, town 5-15k | Household shares: top (merchant/patrician, goods >15 GBP) 5 %, upper-middle 9 %, middle 16 %, lower-middle 20 %, poor/exempt 50 % | London 1332 taxpayer pyramid x (1 - exempt 0.5) |
| England 1100-1500, town < 3k | halve the two top bands, add the difference to poor/exempt (58-60 %) | Hungerford 1664: 74 % of households with 1-2 hearths; small towns lack a merchant tier |
| England 1300-1500 after plague | keep shares, raise wage/servant weight to 20-25 % of adults | Howden 1379 servants 22.5 % |
| England 1100-1300 | use the 1300 rule; no data, widen all bands +/-30 % in the sweep | none |
| Bohemia, any date to 1650 (town 2-5k) | Households: propertied burghers 40-45 %, suburban owners 8-10 %, inmates/podruzi 40-45 % (non-owners 50-60 % in all); servants/varlets are members of owner households (add 15-18 % of persons, not households). Wealth bands of persons from the 1416 table above (18 / 47 / 20 / 11 / 4 %) | Budweis 1416; Musilek tenant share 20-50 % |
| Bohemia 1523-1650 | Reduce the top bands: use the 1523 top-1 % share 14 % rather than 23 %; top 10 % hold 50 % | Kolar |
| 1800-1930 | No wealth-band data. Rule: pyramid of the preceding era, owners fall to 25-35 % of households in towns of > 5k (tenement rental stock, Musilek/Cologne-type 57-80 % rented); a bourgeois band (3-8 % CAL1) gets the top tier | [I] weak |

## 2. Household size and density 1800-1930
- Persons per house (above) is a census unit (cp. number), not a household. Rule: houses hold **2-3 households**: households = persons / 4.5 (Bohemia, [R] 4-5 range recalled, not verified), so 9-14 persons/house => 2-3 households/house in a core burgher house with lodgers/inmates; small-town edge houses 6-8 persons.
- Persons per ha: not found. Derivation rule (assumes the plot inputs of CAL1 section 3.3): plot 9 m x 35-40 m = 315-360 m2, 70-75 % net of streets => 19-23 plots/ha; x 9-14 persons/house => **170-320 persons/ha** inside the walled core at its 1869-1900 peak; x 6 persons/house (Krumlov 1585) => 115-140 persons/ha. Flag [I]; use as an envelope, not a target. Walled-area anchor: Tachov c. 5.7 ha, "one of the smallest royal towns" [F, weak, search summary].
- English back-to-back figures (CAL1 section 4) stay an upper bound for industrial courts only; do not apply to Bohemian small towns.

## 3. Bohemian plot-size gap
Not closed (no Czech atlas text reached). Prague data adds only that small craftsman dwellings were 40-50 m2 [F, Musilek] and large rental houses carried several flats. Keep the CAL1 proxy.

## 4. Verification of CAL1 rows
| CAL1 row | Result |
|---|---|
| Section 1.2/1.3 "exempt/podruh 30-50 % of households, Bohemia" [I] | Supported: inmates 39 % of recorded 1416 heads (47 % of propertied+inmate households if varlets are excluded), non-owner 50-60 %. Upgrade to [F, Budweis 1416] for royal towns; one town only. |
| 1660s hearth pyramid (York 56/29/16 etc.) [P, Robinson 2019] | Not re-checked (not reached). Hungerford 1664 (74 % one or two hearths) agrees in shape [F weak]. Keep [P]. |
| Rent gradients (Hull 7.5:1, London 6.7:1, court 0.4-0.85, distance decay) [P] | Not re-checked; these are Hull/London hedonic results (paywalled). Keep [P]. Bohemian: only an ordinal claim (Old Town > New Town) [F Musilek]; no numeric gradient exists; keep the shape-transfer proxy [I]. |
| Prague owner/tenant: "owned by upper and upper-middle class" [F, Musilek 2024 abstract] | Confirmed in the 2020 paper (same author, same claim). |
| Servants 11-14 % of English population [F] | Consistent with Howden 22.5 % of taxable adults (adults only; different base). Keep. |
| "Bohemia+Slovakia in settlements < 2,000: 90 % to 60 %" [F, historyrise, weak] | Downgrade to [R, weak]; not used. |
| Black Death/plague rows | Not retested; not part of stage 1 bands. |
| Class table 1.2 Bohemia 1567 house counts [F, psp.cz] | Not retested. |

## 5. Open uncertainties
- English medieval town-level wealth bands remain proxies from London 1332 (capital-biased, taxpayers only; exemption share assumed by the editor, not measured). Needed: Fenwick (1998-2005) poll-tax volumes, Rigby/Dyer on Lincoln, Leicester, Coventry (not in open web).
- Budweis is one town and a "larger" one (c. 4,000); 1416 varlet count is estimated from 1523 (constant ratio); wealth values are tax-assessed (market value 5-6 x higher) so use shares, not levels. Kutna Hora, Tabor, Prague tax-register shares not reached; Prague tenant/lodger counts are in Musilek 2020 (1427-34 tax books) in a graph, not extracted.
- 1800-1930: no household-size data for towns (Czech census theses on Soběslav and Bernartice exist, not read); no persons-per-ha anywhere. Census "house" counts and municipality boundaries mix outlying villages; Prachatice/Trebon figures may be diluted, Tabor town-only series is cleanest.
- Hungerford and Howden numbers come from search summaries (the museum page failed its TLS check).
- Next fetch targets: Kolar appendix tables (1523 social table), Borska-Urbankova 1964, Kavka 1956, Musilek 2020 fig. with owner/tenant/lodger counts, Czech census theses.

## Sources (title, URL, date read 2026-12-17)
- Kolar, Inequality in Pre-Industrial Urban Bohemia: the City of Budweis, IES WP 18/2021 (tables 1, 2, 4 read from PDF): https://ies.fsv.cuni.cz/sites/default/files/uploads/files/wp_2021_18_kolar.pdf
- Musilek, Majitele - najemci - podnajemnici, Staleta Praha 2020/2 (pp. 2-9 read): https://www.staletapraha.cz/pdfs/pha/2020/02/01.pdf
- London subsidy roll 1332 (BHO, London Record Society vol. 29, intro): https://www.british-history.ac.uk/node/26116
- Howden poll tax 1379 (the servant problem): https://sites.google.com/site/howdenmiddleages/home/poll-tax-of-1379---introduction/the-servant-problem
- Hungerford hearth tax 1664 (search summary; page failed TLS): https://hungerfordvirtualmuseum.co.uk/index.php/10-themes/702-hearth-tax
- Czech Wikipedia demography tables: https://cs.wikipedia.org/wiki/Prachatice ; https://cs.wikipedia.org/wiki/T%C5%99ebo%C5%88 ; https://cs.wikipedia.org/wiki/T%C3%A1bor ; https://cs.wikipedia.org/wiki/Kutn%C3%A1_Hora
- Tachov walls (search summary): https://www.ancient-history-sites.com/?p=122735
