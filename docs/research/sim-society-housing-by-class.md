# Housing by class: floor area, quality multiplier, budget share (England / Central Europe, c.1300-1850)

Question (from the orchestrator, M2 society spike): per social class or income band, what is known about (1) dwelling floor area, rooms or hearths per household and per person; (2) rent per m² or per room, quality premium, centre versus edge; (3) housing share of spending; (4) a recommended simulation shape (per-band area, per-band quality multiplier, per era). Tags: [S] sourced, [K] known/standard, [I] inferred, [proxy].

## Answer (short)
- The web yielded little hard data for this question, and the local `docs/research/thirdparty/` folder has none (it is procedural-generation papers only). Most of the numbers below are [I] built on a few [S] anchors. See "Gaps".
- The fix for the model: floor area per household must span about 15x (not 2x) from poorest to richest band, with a mild quality premium on top (1.0 to 1.5 per m²). Combined, rent then rises about 20-25x against income about 31x, so the housing share falls gently with income (Schwabe's law) from about 15 % to about 11 %.
- Housing share falls with income across classes [S, secondary: Hasse Leipzig 1875, Laspeyres Hamburg, via Schwabe's law summaries]. It is not flat and does not rise. Your current 4/10/16/25/60 % is rising, which is the wrong sign.
- Tension: rents are not proportional to area at the bottom. Cheap, overcrowded housing in the centre rents dearly per m² [K: Booth/Burnett literature, not verified here]. So the lowest band's quality multiplier in 1850 could be at or above the middle bands'. Keep it at 1.0 (flat) unless a rule needs the effect.

## Evidence found
1. Hearths (England, 1660s). Hungerford 1664: 100 properties, 218 hearths (2.2 per property); 47 % one hearth, 27 % two, 12 % three [S, search summary of Hungerford Virtual Museum page; not opened]. A Cambridgeshire-area table: 4,891 entries, 9,092 hearths (1.86 per entry), about 55 % one hearth, 40 % two to four, 5 % five or more [S, unverified area; British History Online "Analysis of Hearth Tax Assessments"]. Hearths track wealth more reliably at the top than at the bottom, and exempt poor are missing from the returns [S, Goose; Ely study]. Reading's list is skewed to the wealthy [S].
2. Peasant house floor area, medieval England: widely quoted 640-1,500 ft² (60-140 m²), mean about 880 ft² (82 m²) [S weak: secondary popular pages; the long houses are rural, not the town poor]. Dyer (2000) and Alcock (2014) are the proper sources; not opened.
3. Location and rent: Casson and Casson, Hull 14th c. (Urban History 46(3), 2019) and Casson on Gloucester (EcHR 69(2), 2016) find rents vary by location in the town, size, use and owner, and that ordinary rents behave like a market with classical economic factors [S, abstracts only]. No coefficients were retrievable (paywall / blocked). Burgage rents stayed fixed over time but still reflect economic factors [S, abstract].
4. Housing share: Rundell 1823: 13 % of income at £55, 10 % at £150-750, about 12 % higher [F, from your existing file]; Rowntree York 1901: 12.8 % of income for most of the working class [S via secondary]; "over 85 % of the working class paid about a fifth of income in rent" [S, snippet, undated; probably late Victorian large towns, not small towns]; middle-class rule of thumb about 10 % [S, Burnett via secondary]. Eden 1797: an Oxfordshire labourer family, income £46, rent £2.25, about 5 % (not verified; the source page's weekly/annual basis is muddled) and a Cumberland family at rent £1.35 [S weak]. Rural labourer rents were thus 3-5 % of income, below the town 10-15 %.
5. Persons per room: 1929-31 London survey shows overcrowding as 2+ persons per room in poor districts [S, Seltzer and Wadsworth, LSE WP 394, April 2026; wrong date and place for the sim except as a lower bound on the poor].
6. Not found: Central European (Bohemia, Swiss, German) floor areas or rent per m². German-language searches returned only leads: Basel Stadtgeschichte vol. 3, Bamberg "Mietshaus und Mietwohnung vor 1800", Soest Beiträge zur Archäologie 9, Eberstadt 1910 Handbuch des Wohnungswesens. None opened. Your own Krumlov 1585 anchor (6 persons per house, 19-23 plots per ha) is the only local figure.

## Recommended shape for the simulation
Bands as the sim has them (B1 poorest to B5 richest; incomes about 1 : 2.5 : 6 : 13 : 31 [I, interpolated from King 1688 31x]).

Floor area is total floor area per household in m² (all storeys, including shop/workshop, since the sim has no use split) [I]. Persons per household include servants and apprentices.

| Band | Typical households | Floor area m² (1850 / 1500-1700 / 1100-1300) | Persons per hh | m² per person (1850) | Quality multiplier per m² | Rent ratio (area x q) | Share of budget (target) |
|---|---|---|---|---|---|---|---|
| B1 | labourer, cottar, journeyman lodger | 20 / 20 / 16 | 4 | 5 | 1.0 | 1 | 14-15 % |
| B2 | skilled worker, small craftsman | 45 / 40 / 28 | 5 | 9 | 1.0 | 2.25 | 12-14 % |
| B3 | master craftsman, shopkeeper | 85 / 75 / 50 | 6 | 14 | 1.1 | 4.7 | 11-12 % |
| B4 | merchant, professional | 160 / 140 / 90 | 8 | 20 | 1.25 | 10 | 11-12 % |
| B5 | gentry, patrician, top merchant | 300 / 260 / 150 | 12 | 25 | 1.5 | 22.5 | 10-11 % |

- Area ratio B5/B1 is 15 in 1850 and about 9 in 1100-1300 (medieval housing differed less in area; its rank showed in stone versus timber and hall size) [I].
- Rent ratio 22.5 against income ratio 31 gives share ratio 0.73, matching the sourced 15 % to 10-11 % drift (Rundell 13 -> 10-12, Rowntree 12.8, middle class about 10) [I fit to S].
- Hearth cross-check: B1 at 1 hearth, B2 1-2, B3 2-4, B4 5-8, B5 10+; hearth count to area is about 10-25 m² per hearth for small houses [proxy]. Hungerford's ratio of single-hearth households (47-55 %) fits B1+B2 being about half of households [proxy].
- Upper bands are mostly owners: use imputed rent (area x q x the same rate). Keep that rule, do not exempt them.
- Per-era rate and quality: keep one rent rate per m² per era, scaled so B1's share is 14-15 %. The quality spread should widen over time: 1100-1300 q = 1.0 / 1.0 / 1.05 / 1.15 / 1.3; 1500-1700 q = 1.0 / 1.0 / 1.1 / 1.2 / 1.4; 1850 as in the table [I].
- Location: centre premium over edge, per m², 1.5-3x at the market square or main street, decaying to 1.0 at the edge over about 300-500 m in a small town [I; Casson Hull/Gloucester say the effect is real and significant, size unknown]. Apply it to the rent that a household pays, not to the area it needs. This is the term that makes budget decide where a band can live. Poorest-band households in the core still pay the premium, so they sub-divide (area down) rather than leave: that is the 1850 court effect [K, qualitative].

## Open uncertainties
- No retrieved coefficient for centre-versus-edge rent (Casson). The 1.5-3x is a guess. A card could read the Reading accepted versions (centaur.reading.ac.uk/78564 for Hull, /49601 Gloucester) with a PDF-capable fetch.
- B1 and B5 areas are inferred, not measured. Probate-inventory room counts by status (Briggs, JMH, Cardiff ORCA 120366; Eleanor John on London middling sort; Hull/York inventory theses) were found but not opened (403 / binary).
- Rural labourer rent (3-5 %) differs from the town band; the sim's B1 is a town household, so 14-15 % holds, but an in-town lodger paying rent per room may be 15-20 %.
- Central Europe: no figures; keep the English shape and flag it [I].
- Constants above may be recalibrated by the next card; they are stand-ins, not targets.

## Sources (title, URL, date read 2026-12-18)
- Property rents in medieval English towns: Hull in the fourteenth century (Casson and Casson). https://centaur.reading.ac.uk/78564 [abstract only]
- Location, location, location: analysing property rents in medieval Gloucester (EHS). https://ehs.org.uk/article/location-location-location-analysing-property-rents-in-medieval-gloucester [abstract only]
- Analysis of Hearth Tax Assessments (British History Online). https://prod.british-history.ac.uk/node/57834 and Hungerford Virtual Museum hearth tax page https://hungerfordvirtualmuseum.co.uk/index.php/10-themes/702-hearth-tax [via search summaries]
- Hearth tax and wealth, Herts repository 100239. https://uhra.herts.ac.uk/id/eprint/756/1/100239.pdf [binary, not read]
- Schwabe's law: Leipzig working paper. https://www.wifa.uni-leipzig.de/fileadmin/Fakult%C3%A4t_Wifa/SchwabesLaw_WP_2019_12_02.pdf ; Engel's law https://en.wikipedia.org/wiki/Engel_law [summaries]
- Model Budgets: Rundell (Louth 1838). https://www.louthlincs1838.org.uk/?p=150 [from the local file]
- The State of the Poor 1797 (Deddington extract). https://www.deddingtonhistory.uk/thepoorindeddington/thestateofthepoor-1797 [search summary]
- Seltzer and Wadsworth, Plenty more room inside? LSE WP 394. https://www.lse.ac.uk/asset-library/Economic-History/WP394.pdf [first 3 pages]
- Peasant homes in medieval England. https://en.wikipedia.org/wiki/Peasant_homes_in_medieval_England [snippet]
- Cambridge IRSH, working-class housing 1850-1914. https://cambridge.org/core/journals/international-review-of-social-history/article/political-economy-ideology-and-the-persistence-of-workingclass-housing-problems-in-britain-18501914/A13683316B768744167DF315AF578134 [snippet]
