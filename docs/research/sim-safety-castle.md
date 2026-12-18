# Safety / castle protection as a settlement-sim desire (England and Bohemia, c. 1100-1850)

Read 2026-12-18. Local thirdparty papers (docs/research/thirdparty/) are procedural-generation papers; none bears on this question. Web search was shallow (snippet-level; two fetches failed or were thin), so evidence is mostly secondary and qualitative. Existing castle-to-market target (97-685 m, n=8) deliberately not used.

## Answer (short)
Tags: [S] sourced, [K] known general fact, [I] inference.
1. Protection was real but mostly a *lord-and-garrison demand* effect, not a free amenity. Castles drew markets chiefly because the garrison/household was a customer base and the lord wanted toll/rent income; refuge and peace were secondary. [S Herefordshire HTT; Warwick VCH snippet]
2. Strength: peaks 1066-c.1300 (England), 1250-1420 (Bohemia, castle/podhradí and lord towns); then transfers from the castle to the town's own walls; fades with royal justice (England, from 12th-13th c.) and with castle obsolescence (16th c.); Bohemia keeps it longer (Hussite wars, Thirty Years' War) but via walls, not castles. After 1650 near zero as an independent pull. [S/K/I mix]
3. Spatial: planted castle-boroughs put the market at or just outside the castle gate, linked by a straight street (Herefordshire, Windsor, Ludlow). Counter-cases exist (Weobley, Huntington: castle and church at opposite ends; Bohemian castle towns separated by a river). Many castle towns failed when the castle lost function. [S]
4. Rent premium: no direct evidence found. Burgage rents were fixed and low; Warwick shows tolls pushing traders away, i.e. the lord's extractions counted against proximity. No evidence of a safety premium. [S weak]
5. Suggested: a weak, decaying, class-weighted desire with era multiplier (table below). Do not make it a placement rule.

## 1. Mechanism
- Towns planted beside castles "to support the garrison", supplying food, drink and goods; the aim was a market and fair giving the lord income. [S: Herefordshire HTT, towns-and-castles]
- Warwick: borough prosperity rested on its administrative and military role; trade "above all" on castle needs. Tolls/terrage/stallage became burdensome enough that merchants stayed away until Thomas de Beauchamp remitted them in 1359; the market was toll-free for some parties in the 1200s. [S: VCH Warwick via search snippet; page itself would not load]
- Castles in English towns were mostly royal, tying monarchy to urban centres; castle-building overall was predominantly rural; Creighton argues military concerns were not the primary siting factor (lordship, estate, display were). [S: Creighton, Castles and Landscapes, Castles and Urbanism chapter summary]
- Czech podhradí: the castle's residents' growing demand drove craft production and then markets; a fortified castle town was an "appurtenance of the castle". Sizes c. 0.75-1 ha. A lost town below Házmburk may have been mainly a craft/service suburb. [S: cs.wikipedia Podhradí; AH 19 1994 (Házmburk) snippets]
- Refuge in the bailey, market-peace policing by constable/bailiff, castle-gate tolls: [K] standard in the literature, but I found no quantified source this run; treat as [K].
- Beneficiaries: [I] victuallers, smiths, textile and leather trades serving the household (provisioners and service trades); the lord (tolls); elite households wanting protection of stock. Poor labourers came for wages, not protection.

## 2. Era profile
- 1066-1150 (England): castles imposed on towns to control them (William's programme); pull is coercive plus garrison trade. [S History Today on Creighton]
- 1150-1300: peak of planted castle-boroughs; Edward I's Welsh towns (Conwy, Caernarfon etc.) walled and tied to castles, some without castles (Cricieth, Holt had castles; others market towns). [S: ADS atlas, Beresford snippet]
- After c.1300 England: castles obsolete or ceremonial; Herefordshire castle towns "lost their support and failed" when castles became obsolete (16th c. or earlier); most are now villages. [S] Royal justice (market courts, pie-powder) [K] reduces need for a local armed lord.
- Bohemia: castle system from 11th c.; royal/locatio towns 13th c. (Ottokar II, Wenceslas II) often with royal castle on the town edge, fitted to its grid [S]; walls granted as privilege and duty (Trebic 1335; re-permitted 1454 after Hussite damage) [S]; walls gave inhabitants "a sense of security", practical plus symbolic [S Polish architectus article]. Safety stays salient to 1650 [I], walls replace castle as the source.
- 1650-1850: England no garrison; Bohemia estate offices (10-30 staff, existing sim table) [K]. Pull now = administration, not protection.

## 3. Spatial evidence (independent of the 97-685 m target)
- Herefordshire castle-boroughs: main street laid straight from castle and church; Weobley and Huntington have castle and church at opposite ends; only Hereford fully walled; Richards Castle and Kilpeck shared defences with the castle. [S HTT]
- Windsor, Ludlow: towns outside the castle gates supplied customers to the market. [S, search summary of a secondary text; weak]
- Czech: castle towns "usually directly beside or below" the castle, sometimes separated by a river. [S weak, snippet]
- No measured distances found beyond the existing target. Counter-pattern: towns at river crossings/roads with a castle added later (royal castles in Saxon towns) [S History Today], so the castle sits by the market, not the reverse; causality is therefore often castle-follows-market. [I]

## 4. Rent / housing
- Burgage tenure: fixed yearly money rent, no labour services, freely alienable. [S Hemmeon/Tait via snippets] Nothing found on a rent gradient to the castle; no evidence of a defended-area premium. A premium inside walls via plot subdivision/crowding is plausible [I], low confidence; the land-value.md file may already hold wall-crowding evidence (not rechecked).
- Lord's toll burden could make castle-adjacent markets *less* attractive to traders (Warwick 1359). [S]

## 5. Suggested parameterisation
| Item | Value | Range | Conf |
|---|---|---|---|
| Source | castle with garrison (G persons) and, separately, circuit walls; each gives a protection field | - | [I] |
| Castle strength | G/(G+30), G = garrison + household (10-30 ordinary, 50-200 large) | - | [I] |
| Wall source | binary once built; protects interior fully, ~0.3 for 1 gate-distance outside | - | [I] |
| Decay distance | exp(-d/L), L = 250 m castle | 150-500 m | low [I]; matches "beside or below the gate" |
| Weight by class | elite/merchant stock-holders 1.0; craft/victual traders 0.6 (also demand-driven); labourers 0.2; clergy/lord 0 (own safety) | +-0.3 | low [I] |
| Era multiplier | 1100: 1.0; 1200: 1.0; 1300: 0.8; 1400: 0.6 (Bohemia 0.8); 1500: 0.4; 1650: 0.2; 1800+: 0.05 | +-0.2 | low-med [I] |
| Toll offset | subtract a traders' disutility near lord's toll point (0.1-0.3 of benefit) | - | [S weak] |
| Overall scale | keep below demand pull from garrison (a customer-density term) | - | [I] |

Recommendation: model the dominant effect as *garrison demand* (customers) and *lord's market grant*, with safety a minor additive term; test sensitivity with weight 0 vs the table. A rent premium should emerge from competition, not be coded.

## Open uncertainties
- No quantitative source for market-peace policing, refuge frequency or castle-adjacent rent. Needs Beresford (Town Plantation), Creighton ch. on urbanism, Coulson (Castles in Medieval Society), Razím on Czech fortification, VCH Warwick/Ludlow full text.
- Causal direction (castle first vs market first) varies by site.

## Sources
- Herefordshire Through Time, Towns and castles. https://htt.herefordshire.gov.uk/herefordshires-past/the-medieval-period/towns/towns-and-castles (read 2026-12-18)
- VCH, Borough of Warwick: economic and social history to 1545. https://prod.british-history.ac.uk/node/9431 (snippet only; fetch 504)
- Creighton, Castles and Landscapes, Castles and Urbanism. https://www.equinoxpub.com/home/view-chapter/?id=20395 (summary)
- History Today on Creighton. https://www.historytoday.com/archive/castles-lordship-and-settlement-norman-england-and-wales
- ADS, Mapping the Medieval Townscape (Edward I towns). https://archaeologydataservice.ac.uk/archives/view/atlas_ahrb_2005/overview.cfm?section=2
- Podhradí (cs.wikipedia) https://wikiwand.com/cs/articles/Podhrad%C3%AD ; AH 19 1994 Házmburk https://digilib2.phil.muni.cz/cs/_flysystem/fedora/pdf/AH_19_1994_27.pdf (snippets)
- Medieval fortifications of Czech towns. https://architectus.pwr.edu.pl/en/articles/medieval-fortifications-of-czech-towns ; Třebíč walls https://www.ancient-history-sites.com/sites/city-walls-of-trebic/
- Settlement of the Czech Lands mid-13th c. https://cha.fsv.cvut.cz/en/mapp.php?map=8A
- Hemmeon, Burgage Tenure. https://historyofeconomicthought.mcmaster.ca/hemmeon/BurgageTenureMedievalEngland.pdf (snippet)
