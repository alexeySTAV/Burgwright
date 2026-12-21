# Forces inventory

What shaped the real thing this project models or must cope with: the actors, mechanisms,
feedbacks and couplings, each with a source. It is filled before design (pipeline-brainstormer-v4,
or a `red-team` card in inventory mode plus `researcher` cards with `lens: forces`) and extended
when a red team finds a missing force. Each design doc's §4c maps every row that its scope
touches to a component, a switch or a stated exclusion.

If the project models nothing real (a pure tool or integration), one line says so:
"Not applicable — <reason>".

| Id | Force | Real mechanism (who acts, on what, when) | Depends on | Confidence | Source |
|----|-------|------------------------------------------|------------|------------|--------|
| | **Terrain and water** | | | | |
| F-1 | Defensible, crossing-controlling sites | Lords and founders pick river loops, bluffs and spurs beside a road or crossing. Towns sit in loops (Shrewsbury, Krumlov, Stein, Totnes, Ludlow). | - | high | society-red-team-a (F2), medieval-bridges, sim-site-histories; Conzen on Alnwick |
| F-2 | Water-bound trades | Tanners, dyers, brewers and mills sit on water at the edge or downstream. Butchers sit at the quay (Gloucester 1454). | F-1 | medium | land-value, society-red-team-a (F10) |
| F-3 | Flood and low ground | Floods and floodplain limit building on low ground and reset settlement. | F-1 | low | land-value (inference, no direct source), society-red-team-a (F13) |
| F-4 | Terrain-cost desire paths | Routes follow terrain cost between gates and market. Used edges get cheaper, so through streets reinforce. | F-1 | medium | organic-town-methods (Bulbul 2023, Galin 2010/2011) |
| F-5 | Waterfront splits by trade | Customs quays are rich. Wharf and storage trades are poor and noisy (London 1693 Billingsgate vs Queenhithe). | F-1, F-19 | medium | land-value (London 1693 computed) |
| F-6 | Fire resets the fabric | Town fires force rebuilding and brick (Tabor 1532/1559, Norwich 1507, Shrewsbury 1394). Rebuilt plots keep their lines. | - | medium | society-red-team-a (F13), sim-site-histories |
| | **Crossings** | | | | |
| F-7 | Crossing demand sets bridge count | Distinct crossing demands (routes, arms, separate districts) and cost set the count. Population only sets the budget. One bridge was the norm on medium rivers. | F-1 | high | medieval-bridges (London, York, Bristol, Basel, Paris, Florence, Norwich) |
| F-8 | Great rivers stay unbridged | Rivers over about 300 m or tidal got ferries, pontoons or one costly bridge (Cologne, Bordeaux, Avignon). | F-7 | high | medieval-bridges |
| F-9 | Bridge at the old crossing | Builders replace a ford or ferry on an existing route and realign roads to it. The bridge foot meets the main street, with gate, chapel and hospital. | F-7 | high | medieval-bridges; society-v4-red-team (H4) |
| F-10 | Bridge funding and monopoly | Pontage tolls, indulgences, endowed estates and wardens pay for a bridge. A stone bridge took years to decades. Timber was short-lived. | F-7 | high | medieval-bridges (London Bridge, Charles Bridge) |
| F-11 | Second bridge follows a suburb or route | A second bridge serves a built district across the water or a separate road (Elvet, Oltrarno). Spacing is 150-250 m on small rivers, over 1 km for separate routes. | F-7, F-9 | medium | medieval-bridges (spacing marked VERIFY) |
| F-12 | Lords divert roads to pull trade | A lord builds a bridge or diverts a road to feed his market (Salisbury, Harnham bridge 1244). A crossing is a dated act with a builder. | F-10, F-33 | medium | society-v4-red-team (H4), society-red-team-a |
| F-13 | Bridgehead node | A bridgehead and its extramural suburb carry commercial value of about 0.5 of the main market, falling over 80 m. | F-9, F-16 | medium | land-value, medieval-bridges |
| | **Economy and land** | | | | |
| F-14 | Hinterland and export base | Countryside surplus and an export engine set town size. Market-day range is about 10 km. Rival markets cap growth (Stamford vs Peterborough). | - | medium | society-red-team-a (F4), sim-society-mechanisms (Dyer), sim-site-histories |
| F-15 | Fixed resource attractors | Mines, salt depots, tolls and a court pull people independent of the market (Kutna Hora silver, Prachatice salt, Stein toll). | F-14 | medium | society-v4-red-team (H8), sim-site-histories |
| F-16 | Street-level land value | Rent falls by street rank and plot depth: 7.5:1 best to worst street (Hull 1347), court plot 0.4-0.85 of street plot (London 1693), 2.7-3.3:1 core to edge. | F-17 | high | land-value, sim-society-calibration (Hull, London, Leiden) |
| F-17 | Commercial peak at the market-quay or bridge junction | Commercial value peaks where market meets quay or bridge, not at the market place itself. Attractors combine with saturation. | F-16, F-13 | medium | land-value (Hull, Newcastle Sandhill), society-red-team-a |
| F-18 | Quiet ring beside the noisy core | Elites live just outside the market, harbour and exchange noise (Amsterdam canal ring). Residential amenity differs from commercial value. | F-17, F-19 | high | land-value (Lesger et al. 2013) |
| F-19 | Noxious trades repel wealth | Slaughter, tanning, kilns and breweries cut amenity inside about 100-250 m. Rules ban them from rich streets (Herengracht 1618, Coventry 1421). | F-2 | medium | land-value; sim-society-calibration |
| F-20 | Institutional land supply | Church, lord, commons and meadow land is not for sale. It forms precincts and fringe belts that freeze edges and deflect growth. | F-33 | high | society-red-team-a (F6), sim-cadastre, generation-approach (Conzen, Whitehand) |
| F-21 | Estate policy of one owner | A single landowner decides shape and direction for centuries (Stamford under Burghley, Bedford and Westminster estates). | F-20 | medium | society-red-team-a (F6), land-value |
| F-22 | Landowners open land with streets | A plot without frontage is worthless. Owners, corporations and commissions cut streets and lanes to open land. Streets are a development tool. | F-20, F-43 | medium | society-v4-red-team (H6) |
| F-23 | Tenure and ground rent | Renters hold 20-80% of households. Landlords build rental stock. Burgage ground rents are flat and customary, so plot prices do not equilibrate. | F-26 | medium | sim-society-calibration-2 (Musilek), sim-cadastre, society-red-team-a (F12) |
| F-24 | Housing area spread and budget share | Floor area spans about 15x from poorest to richest. Housing share of budget falls as income rises (Schwabe's law). | F-26 | low | sim-society-housing-by-class (mostly inference) |
| F-25 | View amenity arrives late | Elites site villas for prospect from about 1720 (England), 1850-1890 (Bohemia). Upper-middle follows 1800-1850. Weight is zero for the poor. | F-26, F-29 | medium | sim-view-amenity |
| | **Society and class** | | | | |
| F-26 | Wealth pyramid | Households split into wealth bands. 55-75% of taxed 1660s English households had 1-2 hearths. Budweis 1416 top 3.9% held 45% of wealth. | - | medium | sim-society-calibration, sim-society-calibration-2 (Robinson 2019, Kolar 2021) |
| F-27 | Household composition | Households of 4-5 persons in England include 10-15% servants and apprentices. Bohemian houses hold 9-14 persons c. 1869-1930. | F-26 | medium | sim-society-calibration, sim-society-calibration-2 |
| F-28 | Open population flow | Migration feeds towns. Towns are demographic sinks to about 1750. Plague and war cut 10-50%, then migrants refill in years. | F-14 | high | society-red-team-a (F8), sim-society-calibration, organic-era-populations |
| F-29 | Class-dependent residence | Elites and officials settle near the market, close or castle. The poor sit at the working waterfront, edges and courts behind streets. | F-16, F-18, F-19 | medium | land-value, sim-society-calibration (section 2), sim-society-location-targets |
| F-30 | Employment pulls labour | Workers move to jobs in trades, mills and later factories, independent of lord and market. | F-2, F-14 | medium | society-red-team-a (F10), sim-society-calibration |
| F-31 | Built area per person 1900-1930 | Gross built area is about 100-140 m2 per person in English small towns and 100-120 in Central Europe. All values are inferred. | F-28 | low | sim-society-m2pp-1930 (Angel 2010 anchors only) |
| | **Institutions** | | | | |
| F-32 | Nuclei come first | A castle, abbey, minster or burh predates or founds the town at 8 of 11 sites. The town attaches to it. Counter-cases exist (Sedlec, Old Sarum). | - | high | society-red-team-a (F1), sim-site-histories, sim-fixed-assets |
| F-33 | Lord plants a town | A lord or founder lays out streets and burgage plots in one act on his land, for rent and toll, using a frontage module. | F-32, F-34 | high | society-v4-red-team (H1, H2), sim-cadastre, generation-approach |
| F-34 | Market charter and monopoly | Market rights are a royal franchise tied to a place, with tolls to the lord. Neighbour-protection clause c. 1200. The 6 2/3 mile rule was weakly enforced. | F-33 | medium | sim-market-charter, society-red-team-a (Bracton, Reed) |
| F-35 | Market moves are rare | Moves follow refounding, a bridge or route conflict, flood, or a churchyard ban. Rate is about 0.4% per market per generation, inferred and era-weighted. | F-34 | low | sim-market-charter (Letters; inference) |
| F-36 | Castle protection demand | A garrison is a customer base and toll source. The pull peaks 1066-1300 (England) and 1250-1420 (Bohemia). It moves to town walls, and falls after 1650. | F-32 | medium | sim-safety-castle (Creighton, Herefordshire HTT) |
| F-37 | Walls and gates fix the edge | Murage walls and gates fix the edge until demolition. A fringe belt forms outside. Suburbs grow on approach roads. Wall lane 4-10 m. | F-20, F-48 | high | society-v4-red-team (H5), reserves-and-frontage (R6), generation-approach |
| F-38 | Parish and church geography | Parish churches follow landowners and settlement clusters. One per 200-450 inhabitants in dense old towns. Churchyards sit on block edges. | F-20 | medium | reserves-and-frontage (R11, R12), society-red-team-a (F14) |
| F-39 | Precincts and religious houses | Cathedral closes (5-30 ha) and friaries (2-6 ha) hold large plots, often at the wall edge. They form fringe belts. | F-20, F-32 | medium | reserves-and-frontage (section 4) |
| F-40 | Market place form | A market is a street widening, a route-junction wedge or a planned rectangle. Its edge is the plot-row building line. Area is about 0.9 m2 per inhabitant. | F-34, F-43 | high | generation-approach (Conzen, Kostof), reserves-and-frontage (R7, R8) |
| F-41 | Market encroachment | Stalls become shops and houses. Island rows fill the open market (15-30% of area) and leave lanes named by goods. | F-40, F-45 | medium | generation-approach, reserves-and-frontage (R9) |
| F-42 | Secondary markets | Small markets (600-3,000 m2) sit at gates, quays and street widenings, 40-420 m from the main market. Many are remnants of one colonised market. | F-40 | medium | reserves-and-frontage (R15), generation-approach |
| | **Growth over time** | | | | |
| F-43 | Routes, then plots, then blocks | A street comes first. A series of strip plots follows, with a shared back line. A block is the residue between series. | F-33 | high | generation-approach (Conzen, Slater and Wilson, Lilley), organic-town-methods |
| F-44 | Plan-unit mosaic | A town grows by plan units laid out at different dates: ribbons, parallel streets, planned extensions, polyfocal nuclei. Frames drift between units. | F-43 | high | generation-approach (Conzen, Whitehand), fabric-red-team, organic-town-methods |
| F-45 | Burgage cycle | Plots pass institutive, augmentative, repletive and climax stages, then recession. Built cover is 10-30%, 30-70%, 60-100%. Market plots fill first. | F-43, F-16 | medium | burgage-cycle-density (Koster 2001 on Conzen), generation-approach |
| F-46 | Amalgamation and subdivision | Neighbouring plots in a series merge (merchants, inns) or split (halving, quartering). This gives fractional widths. Towns densify before they extend. | F-45 | high | generation-approach, society-red-team-a (F7), burgage-cycle-density |
| F-47 | Street continuation and division | Long streets come from extending a street or cutting a block end to end. Cross lanes run every 60-150 m. Blocks are long because streets are two plot depths apart. | F-43, F-44 | medium | through-streets-and-blocks (Courtat 2011, Yang 2013), organic-town-methods |
| F-48 | Earlier layers constrain later ones | Later plan units bend around, cut through or build over earlier accidents (burn, bailey, field boundary, wall line). Time is a process. | F-44, F-49 | medium | fabric-red-team, organic-town-methods (Weber 2009) |
| F-49 | Path dependence | Plots, streets, stone buildings, bridges and walls persist. The market and main street rarely shift, so the 1930 centre is the 1300 centre. | F-45 | medium | society-red-team-a (F15), generation-approach |
| F-50 | Pre-medieval cores | Roman fortress, burh and minster layers fix early frames and routes before 1100. | F-1, F-32 | medium | society-v4-red-team (H3), sim-site-histories |
| F-51 | Block and frontage dimensions | Rank-1 strips are at least 45 m thick. Market plots are 25-45 m deep. Back lane sits 30-55 m behind the facade, or is absent in grid towns. | F-43, F-40 | medium | reserves-and-frontage (R1-R6) |
| F-52 | Neighbours and external network | Each approach road leads to another market or town. The hierarchy of roads and rival or abandoned predecessors decide the entries (Ustí to Tabor). | F-14 | medium | society-v4-red-team (H7), society-red-team-a |
| | **Transport and industry** | | | | |
| F-53 | Turnpikes and canals | Turnpikes and canals of the 1700s reroute trade and set early industry sites. | F-14, F-2 | low | society-red-team-a (F9, general knowledge only) |
| F-54 | Railway siting by landowner bargaining | Companies place stations on cheap edge land, often on the far side from the old centre. Owners resist (Stamford tunnel, Kutna Hora). Years run 1839-1893. | F-20, F-21 | medium | society-red-team-a (Stamford check), sim-site-histories |
| F-55 | Station node and rail strip | A station makes a new commercial node. A poor strip, goods yards and industry line the track. | F-54, F-17 | low | land-value (Hoyt, inference), sim-society-calibration |
| F-56 | Industry and docks pull housing | Factories and docks pull cheap worker housing beside them (East End, Jordaan). Industrial workers form most new demand 1850-1930. | F-30, F-2 | low | land-value (inference), sim-society-calibration (section 1.2) |
| F-57 | Coal smoke and wind | From about 1600-1750 smoke makes upwind sites desirable. The elite shifts west or upwind (West End). | F-18 | low | land-value (West End, weak) |
| | **Later eras** | | | | |
| F-58 | Planned extensions create an elite belt | Estates and councils set rules (trade bans, back streets, plot use) that create an elite belt by design (Amsterdam 1615, West End 1609, 1630). | F-18, F-21 | medium | land-value; sim-society-calibration |
| F-59 | Land release events | Dissolution 1536-40, Josephine suppressions 1780s, enclosure 1750-1850 and wall demolition (Prague 1866-74) open land at once. | F-20 | medium | society-red-team-a (F6), sim-society-calibration |
| F-60 | Recession and clearance | Rear backland clears first, then frontage, after about 1900. Plots amalgamate (Alnwick yards cleared 1921-1956). | F-46 | low | burgage-cycle-density (one town, qualitative) |
| F-61 | Suburban villa colonies | Upper-middle classes move to view and garden suburbs on slopes (Radebeul, Prague Hanspaulka) with trams and rail, from about 1840-1890. | F-25, F-54 | low | sim-view-amenity, land-value |

## Gaps

No note covers these themes, or each covers them by inference only.

- Railways: only station years and a Stamford check. No sourced station siting rule, track corridor width, yard size or line-to-town distance.
- Industry: no note on factory siting, mill and works size, or worker housing form (back-to-back courts, terraces, by-laws) after 1800.
- Docks and ports: no note on quay, basin or warehouse layout, canal and harbour growth, or customs rules. Quays appear only as a land-value factor.
- Post-1800 planned extension: no note on grid or estate layout rules, street width by-laws, block size, or villa and terrace plots. Only the elite-belt idea (land-value) exists.
- 1800-1930 density, class shares and household size for England and Central Europe: inferred only.
- Tram, omnibus and commuting suburbs: no sourced mechanism.
- Public works 1800-1930 (gasworks, cemeteries, hospitals, workhouses, parks): not covered.
- Medieval class shares for 1100-1500 and Bohemian plot sizes at foundation: proxies only.
- Open-access and blocked papers in WANTED.md (Weber 2009, Parish and Muller 2001, Bulbul 2023) are read at abstract or snippet depth only.
