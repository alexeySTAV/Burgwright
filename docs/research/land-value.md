# Land value and household wealth in pre-industrial towns: what attracts and repels wealth

Status: research note for a "land-value field" (wealth per plot, before plots are cut). Nothing here
is merged into a design doc. Written 2026-12-09.

**Method and caveats.** Web search was shallow and many PDFs/JSTOR articles were not reachable. What I
actually read (fetched, text extracted) is marked **[read]**: Lesger/van Leeuwen/Vissers (2013,
Amsterdam 1832, Dutch), van Steensel et al. (2025, Leiden), Deneweth (Bruges), Robinson (2019,
Newcastle hearth tax), Langton 1975 abstract, a few BHO/Wikipedia pages. Anything marked **[recall]** comes
from the secondary literature as I remember it and needs checking before it becomes a hard number.
**[inference]** is my own extrapolation. No source I reached gives a clean metres-based distance gradient;
all radii below are therefore inference calibrated on qualitative evidence. Treat weights as starting
values for tuning against the gallery, not as measurements.

## Summary (recommended field)

Two fields, not one. Commercial value C (accessibility, monotone with centrality) and residential
amenity A (quiet, near institutions, away from nuisance). Wealth is a function of both; the rich
live where C is high but A is also high, which is a *ring just outside the noisiest core*. [evidence,
Lesger 2013 on Amsterdam; Vance-like]

| attractor / nuisance | field | weight | falloff (half-value, m) | mark |
|---|---|---|---|---|
| main market | C | +1.0 | 120 isotropic; extra along spines to ~300 | [inference on radius, evidence on direction] |
| main street / spine frontage | C | +0.8 on frontage, 0.4 at side lane, 0.2 back court | across ~1 plot depth (40-60 m) | [evidence: frontage-level segregation] |
| secondary / specialist market | C | +0.4 to +0.5 of main | 80 | [inference; Amsterdam Kalverstraat/Rokin shows peaks exist] |
| bridgehead, gate, approach road | C | +0.4 to +0.5 | 80 at node; along approach road to 300-500 | [evidence: Bruges entrance roads; radius inference] |
| quay / customhouse | C | +0.7 commercial; A -0.4 if working waterfront | 60-100 | [evidence: Amsterdam IJ-side, Newcastle Sandgate] |
| exchange / bourse | C +0.9 peak; A -0.5 inside 150 m | 150 | [evidence on sign (Lesger), radius inference] |
| town hall, guildhall, cathedral close, castle/court | A | +0.4 to +0.5 | 200-300 | [partly evidence; close/castle inference] |
| planned quiet frontage (canal, square, planned extension) | A | +0.6 | by frontage | [evidence: Amsterdam 1615/1618 rules] |
| noxious trades (tan, dye, slaughter, kiln, brewery) | A | -0.8 | 0 at ~250 m, full inside 100 | [evidence on sign, inference on radius] |
| wall edge / periphery | both | -0.3 per ~500 m inward-to-outward; not absolute | gradual | [evidence: Leiden, Bruges, Newcastle] |
| floodplain / low ground | A | -0.4 | by terrain | [inference; no direct source found] |
| upwind of smoke (coal era from ~1600) | A | +0.2 | city-scale, direction | [evidence: Westminster; weak] |

**Combining rule:** commercial value saturates: C = 1 - prod(1 - c_i) (probabilistic OR: the strongest
attractor dominates, a second one adds with diminishing returns). Amenity is additive and clamped:
A = clamp(sum a_i, -1, 1). Wealth W = f(C, A) with a hump in C when A is low (commerce pays rent, not
status) and monotone in A. [inference; supported by Lesger's "several externalities, not one" argument]

## 1. Determinants of land value and household wealth

### 1.1 The single clearest result: location is street-level, not zone-level
- Leiden 1561-1606: "Location at street level, more than size or quality, determined the value of
  properties"; hearth count did not match housing value because "location was a more decisive
  determinant". Low-value rented houses existed in every ward ("residential segregation was
  gradual"), but single-hearth rentals clustered in peripheral, densely populated wards. [read:
  van Steensel, van Oosten, Hooymans 2025, *Urban History* 53, 377-398, doi:10.1017/S0963926825000203,
  section "Housing inequality: a spatial perspective" and Conclusions]
- Holland generally: the rich lived on main canals and main streets, middle groups on lesser canals and
  side/back streets, the poorest in inner courts reached by an alley (Delft, Alkmaar studies; Lesger
  and van Leeuwen 2012, *J. Interdisciplinary History* 42, 333-369). [read via the 2013 TSEG summary,
  p. 73]. London: "streets of substantial houses often had lanes and alleyways of squalor immediately
  behind them" (Jones, quoted there). So the field must resolve **plot-depth steps** (street frontage vs
  lane vs court), not just smooth gradients.
- Bruges 1382-1667: central and main-entrance-road houses were stone/masonry early and expensive; the
  periphery was timber and loam with straw roofs, cheap. Third neighbourhood (Sint-Clarastraat),
  peripheral, was in the second-lowest value quintile, weavers and labourers; elite block
  (Riddersstraat) in the centre had mayors, councillors, merchants, lawyers, clergy. Eekhoutstraat, on a
  main entrance road close to the centre, had guild officials and master craftsmen, upper-middle value.
  [read: Deneweth, "Real Property, Speculation and Housing Inequality. Bruges 1550-1670", in
  *Inequality and the City in the Low Countries*, https://cris.vub.be/ws/files/53419191/15_SEUH_50_Heidi_Deneweth.pdf]

### 1.2 Market and main streets
- Amsterdam 1832 rents (all ~23,000 houses mapped): highest facade-level rents in the medieval core
  were along Nieuwendijk, Damrak and Warmoesstraat (harbour side), at the Dam itself, along Kalverstraat
  and Rokin, and Doelenstraat. But the *concentration* of high rents was greater in the canal ring.
  [read: Lesger, van Leeuwen, Vissers 2013, *TSEG* 10(1), 72-100, https://tseg.nl/article/download/7456/8086/11198, pp. 83-84]
- Coventry deed study (as summarised in search): property in busy commercial streets (Broadgate, the
  Market Place) was worth more regardless of size; Market Place plots were often very small. [secondary
  snippet, not verified at source]
- London Cheapside: rents "showed little change from around 1400 until the mid-16th c."; landlords
  kept large complexes to attract rich tenants rather than subdividing; land values peaked ~1600-1610
  and stayed flat after a "critical density" was reached (Keene & Harding gazetteer, BHO
  https://www.british-history.ac.uk/no-series/london-gazetteer-pre-fire/pp256-260; Walbrook study
  summary, sas-space.sas.ac.uk/9185). [read via search summaries only; figures not checked]
  Individual rents there: a few shillings to ~£5 p.a. for tenements 1273-1546, £5 for 99-yr leases
  1668 (St Mary le Bow gazetteer entry 13). The entry gives no per-frontage values.

### 1.3 Quiet ring beats the noisy centre (exchange, market, harbour)
- Amsterdam: "the area around the Dam was not the exclusive residential domain of the elite"; the
  centre suffered crowding and nuisance "on market squares, at the harbour, around the Beurs and
  wherever trade took place and goods were stored and hauled". Elites were found "in a quiet zone just
  outside the town centre: the canal ring". [read: Lesger et al. 2013, pp. 85-86 of the PDF section]
- The planned canal ring: 1615 council ruling that Herengracht plots be built with "beautiful dwellings
  for rentiers and other wealthy people"; 1618 ban on "harmful and dangerous trades" on that canal and
  later the other ring canals; Herengracht and Keizersgracht deliberately not connected to the open IJ
  (so no heavy traffic), with back streets (Kerkstraat, Reguliersdwarsstraat) to carry traffic and
  trades. [read: same, section on Vierde Vergroting]
- The Herengracht Gouden Bocht is the prime stretch; the Herengracht house index (Eichholtz 1997,
  *Real Estate Economics* 25(2), 175-192) shows real prices doubling 1628-33 then crashing after 1637
  and, over 1628-1973, only about 2x real. [read via abstracts; Gouden Bocht premium not quantified]
- Antwerp Bourse (1531) stood in a small side street off the Meir, the main commercial street
  [Wikipedia "Antwerp Exchange"]; the English House (from 1558) and Oostershuis (~1560) were
  institutional merchant blocks. No ward-level property data reached. [inference: exchange ~ commercial
  peak with merchants living a few streets away]
- Vance's argument (as restated by Lesger): from the 16th c. the centre became an economic place and
  those who could afford it left for spacious plots at the periphery, "never actually found in early
  modern towns" in that pure form but the emphasis on pleasant living environment is useful. [read]

### 1.4 Institutions, castle, cathedral, guildhall
- Sjoberg's reasoning (restated in the Dutch text): elites live near the public buildings where they
  exercise power, and status falls with distance from the centre; the periphery holds the poor and
  outcasts; the centre was safer in attack. [read: TSEG 2013, p. 73]
- Newcastle 1665: the merchant clique lived in the "heart of the town" in the south-west wards
  (Closegate, White Friar, especially Pink Tower), "where its economic purposes were best served and
  where the institutions through which it dominated the city were located" (Langton's phrase quoted).
  Pink Tower averaged 6.8 hearths per taxed house against a town mean of 2.1 and Sandgate 1.2. [read:
  Robinson 2019, Durham PhD, ch. 4, tables 4.2-4.3, https://etheses.durham.ac.uk/id/eprint/13021/1/l_robinson_thesis.pdf]
- Cathedral close, castle: clergy and officials clustered there [recall; no source reached]. The close
  was a legal enclave with its own rents. Treat as an A-field bonus with a hard boundary, not a smooth
  falloff. [inference]
- London West End / Westminster: upwind of City smoke, close to the royal court, plus Stuart land
  grants to aristocratic developers (Salisbury 1609, Bedford/Covent Garden 1630, Jermyn/St James's
  after 1666) [read: Wikipedia "West End of London"]. Note that these are *planned* aristocratic
  estates (a layer-2 idea for us) and that Holborn, St Giles and Covent Garden-edge held poorer
  communities until 19th-c. clearance.

### 1.5 Waterfront, quay, bridge
- Amsterdam: IJ shore facade rents high *between the two industrial island zones*; elsewhere the
  harbour edge was working land. Eastern/western islands and the Jordaan were low-rent bands, but
  frontage on the Nieuwe Vaart and Haarlemmerstraat/Haarlemmerdijk ran above neighbouring rents.
  [read: TSEG 2013, p. 84-85]
- Newcastle: poorest ward Sandgate (1.2 hearths; exemption rate 79.2% vs 41.5% town; 46.3% of its payers had one hearth vs 21% overall)
  was the keelmen's suburb under the east side of the town; the 1666 hearth-tax riot happened there. The
  merchant quarter lay west, along the Close and Sandhill [Sandhill location: recall; Quayside wealth
  not confirmed]. A busy riverside is *commercial* value but not necessarily *rich residence*.
- Bridges and bridgeheads: no value data found. Bridgehead markets and inns are well attested
  (see docs/research/medieval-bridges.md). Treat as C-attractor. [inference]

### 1.6 Noxious trades and periphery
- London: tanners clustered by the Fleet, next to the Fleet prison and wealthier residents, which
  contradicts a simple "edge of town" rule; Gloucester gave butchers land near the quay (1454) for
  waste; Coventry barred slaughter inside walls and made butchers use a common scalding house, and
  fined dumping into the Sherbourne (1421). [search results, BHO Gloucester "regulation of trade";
  Coventry source; not read in full]
- Leiden 1561: cloth entrepreneurs clustered along the Steenschuur opposite the tenter grounds; by 1606
  the tenters had moved outside the wall and the vacated area filled with rented houses (63% of new
  houses). [read]
- Amsterdam: industry "banned from the canal ring because of stench, noise and fire danger" and
  settled in the Jordaan and island areas. [read: TSEG 2013]
- Wall edge: Sjoberg predicts poor at the wall; Leiden and Bruges confirm a gradient but with mixing
  everywhere. Newcastle's cheapest wards are the outer/eastern ones. Extramural suburbs were often
  poor but also housed the gentry in London's western suburbs [recall].
- Floodplain, prevailing wind: little. Britannica gives London's prevailing wind as WSW; Victorian fog
  literature says the East End and low ground suffered worst [search summaries]. Not a pre-1600
  driver in the evidence I found; coal smoke makes it matter from the 17th c. [inference]

## 2. Spatial models

- **Sjoberg (1960)**: elite at centre, poor and outcasts at the edge, ethnic/occupational quarters.
  Critique: derived from a small, heterogeneous case set; "pre-industrial" is a residual category (Jones,
  Smith) [search snippets: Taylor & Francis chapter abstracts]. In Holland, "uni-dimensional models
  like Sjoberg's are unsatisfactory" [read: Lesger et al. 2013 abstract].
- **Vance (1971, "Land assignment in the precapitalist, capitalist and postcapitalist city")** [recall]:
  merchants' and guild logic produce mixed-use bands by trade; from the 16th c. commerce takes the
  centre and elites move out. Lesger notes the Burgess-like pure form has never been found in early
  modern towns.
- **Langton 1975** (*Trans. IBG* 65, 1-27, "Residential patterns in pre-industrial cities: some case
  studies from seventeenth-century Britain"): hearth tax of three British cities plus Newcastle freemen
  list. Conclusion: "neither of their models replicates what happened in these cities"; Newcastle had a
  merchant oligarchy zone mixing residence and business, guild trades zoned by occupation, some areas
  occupationally mixed but probably not "class zoning". [read: abstract via blog restating it;
  full text not accessed]. The Robinson thesis reuses Langton's Newcastle data (above).
- **Lesger's synthesis (Amsterdam, Delft, Alkmaar)**: macro-segregation (districts), meso-segregation
  (facade/street level), micro-segregation (floor within a house: cellars, back rooms and upper floors
  cheaper than ground floor). Explanatory externalities: central location, pleasant environment,
  accessibility; driven by the property market and elite political control of extension planning. [read]
- **Burgess (1925), Hoyt (1939)**: concentric rings and wedge-shaped sectors along transport
  corridors, from Chicago; Wikipedia notes poor fit outside US industrial cities and an assumption of
  featureless terrain. For us: use Burgess-like rings *only* for the rail/industry layer (suburbs for
  commuters, a transition zone around the CBD) and Hoyt-like sectors along rail/river lines and
  upwind. [read for the definition; the application to our layers is inference]
- **Verdict.** Medieval/early-modern towns: Sjoberg is right about the *sign* of centrality and
  institutions and wrong about monotonic decay and about the market square itself; the evidence
  favours "accessibility + amenity - nuisance, resolved at street level". Late layers: Hoyt/Burgess
  describe industrial-era bands better; the 1930 layer should add commuting-rail sectors and smoke
  sectors on top, not replace the earlier field. [inference]

## 3. Quantitative data

Hard numbers found (none of them is a metres gradient):

- Newcastle 1665 average hearths per taxed house by ward: Pink Tower 6.8; Newgate and Corner Tower 4.3;
  Gunner Tower 3.7; Closegate 3.3; Westgate 2.7 ... Pandon Tower 2.1; Carliol Tower 2.0; Ever Tower 1.2;
  Sandgate 1.2; town mean 2.1. Rich:poor ward ratio about 5.7:1 on mean hearths; exemption rates 15.7%
  (White Friar, highest among merchant wards) vs about 41% for the town. [read: Robinson 2019, Table
  4.2/4.3, pp. 110-114]
- Hearth distributions (share of taxed households with 1-2 / 3-5 / 5+ hearths): Newcastle 76/18/6,
  Norwich 76/16/6, Bristol 53/37/11, York 56/29/16, Exeter 70/19/11. The "five-hearth boundary
  separated wealthy residents from the merely comfortable" in most English towns; most Newcastle
  merchants had 4-6. [read: ibid., table 4.2 and text, after Slack 2000]
- Leiden: owner-occupancy by ward 1561 -> 1606: Wanthuis 81% -> 71%, Overmare Rijnzijde 70% -> 57%,
  Burgstreng 68% -> 52%, Rapenburg 51% -> 33%, Marendorp Landzijde 54% -> 28%. Expensive owner-occupied
  stock fell steepest in value on Rapenburg and Overmare. [read: Table 4]
- Bruges: coefficient of variation of house values 1.55 (1382), 1.01 (1583), 0.95 (1667); share of
  residents owning their house 43% -> 34% -> 27%; Riddersstraat block merged 35 houses into 25 by 1667
  (elite joined plots, widening frontage); Sint-Clarastraat block went 53 -> 33 houses. [read: Deneweth]
- Amsterdam 1832: richest 7% / poorest third (bedeelden) context for the 1832 data; ~23,000 houses
  with rental values; maps of block-average rents in quartiles. [read]
- Plot frontage: Alnwick burgage widths were mostly about 28 ft (c. 8.5 m) or simple fractions/multiples
  (Conzen 1960, as reported by Alnwick Civic Society 2020 and an NCC appraisal giving ~30 ft). No
  street-by-street frontage figures reached. Bruges shows rich households *widening* frontage by
  joining plots. [read for Alnwick, Bruges]. Conzen's Ludlow/Alnwick and Slater's burgage-width-by-street-rank
  material: **not reached**. Remembered rule [recall, VERIFY]: market-place frontage narrow and
  expensive (many small plots), lesser streets wider and shallower in value.
- London 1692-94 Four Shillings Aid (assessed rental value, 20% rate) exists at street/precinct level
  (BHO, Keene/Earle/Spence/Barnes 1992) but I did not extract values. [pointer only]
- Florence 1427 catasto: Brown Online Catasto holds household wealth with gonfalone location (9,780
  households, 14.6% with no assessed wealth); popular summary says about a quarter of wealth belonged to
  ~1,000 families (~10%) [secondary, garbled; do not rely]. Quarter-level segregation figures not
  extracted. [pointer]

**Gradients (inference, since the evidence is ordinal).** Moving from a main-street frontage to the
nearest side lane drops rent "considerably to very considerably" (Amsterdam); a block-level rent
quartile map separates rings. A usable shape: main frontage 1.0 -> side lane ~0.4-0.5 -> court ~0.15-0.25
(multiplicative, per plot depth). Across a medieval town, centre-to-wall gradient about 2-3x in rent
(Newcastle hearths 6.8 -> 1.2 is the extreme, 5.7x, between neighbouring wards). Typical town
mean-to-top ratio on hearths 2-3x. [inference from the above]

**"Rich quarter" size.** The Amsterdam canal ring houses the elite over a belt several hundred metres
wide and ~3 km long; the Gouden Bocht alone is ~0.5 km. Newcastle's merchant quarter spanned three
wards of a walled town about 1 km across. Per-exchange or per-cathedral quarter sizes: not found.
[evidence for order of magnitude; numbers are rough, VERIFY]

## 4. Several markets

- Evidence of secondary peaks exists but is thin. Amsterdam 1832 had a peak at the Dam *and* along
  Kalverstraat/Rokin and at the Doelenstraat, i.e. a linear commercial spine through the market, not
  a second square. [read]
- Leiden: Vleeshuis (meat hall) ward owner-occupancy 57% -> 44%, Wolhuis (wool) 63% -> 36%, Wanthuis
  (cloth hall) 81% -> 71%: specialist-market wards held *different* tenure profiles, with the cloth-hall
  ward the most owner-occupied (richest) and the wool/meat wards with the biggest loss of owner-occupiers.
  [read: Table 4; interpretation inference]
- Bruges: all administrative districts ran "from the central market square to the city walls" and each
  covered elite, access-road and poor areas, so wealth is arranged radially (sectors) as well as in rings.
  [read: Deneweth]
- Rule suggested: secondary markets get C weight ~0.4-0.5 of the main one, and their *specialisation*
  decides the household mix (meat/fish/wool markets bring a noxious-trade radius, so net wealth is
  lower than the commercial value suggests). [inference]

## 5. Combination

- Not a single strongest attractor: Newcastle's rich ward is simultaneously near the institutions,
  inside the walls, away from the keelmen's suburb. Amsterdam's elite choose a place defined by
  *proximity to the centre minus its nuisances*. Lesger names three externalities; each acts on rent.
  [read]
- Interactions that matter: market x waterfront in ports = commercial peak, poor residence on the
  working edge (IJ-side Amsterdam, Sandgate); exchange x quiet ring = rich belt 200-700 m out;
  institutions x road = elite street leading to the institution; noxious trade x wind/water =
  downstream/downwind poor. [evidence for the first two; inference for the rest]
- Saturation: Cheapside values plateaued once the district was full ("critical density"), and elite
  streets merged plots rather than adding intensity (Bruges Riddersstraat). So both an upper cap on C
  and a lower bound on lot subdivision at the top. [evidence]
- Recommended rule: C by probabilistic-OR over positive commercial attractors; A additive and clamped;
  W = smoothstep(a*A + b*hump(C)) with plot-depth steps from the frontage factor. [inference]

## Factor table

| factor | effect | strength (rel.) | radius / falloff | era | sources |
|---|---|---|---|---|---|
| main market | + commercial, - residential comfort | C 1.0, A -0.3 | 120 m half-value | 1200-1930 | Lesger 2013; inference |
| main street frontage | + | 0.8 -> 0.4 side lane -> 0.2 court | 1 plot depth | all | Lesger 2012/13; Leiden 2025 |
| secondary market | + commercial | 0.4-0.5 of main | 80 m | all | Amsterdam 1832; inference |
| gate / approach road | + | 0.4-0.5 | 80 m node, 300-500 m along road | 1200-1700 | Bruges (Deneweth) |
| bridgehead | + commercial | 0.5 | 80 m | all | inference; medieval-bridges.md |
| quay / customhouse | + commercial, - residential | C 0.7, A -0.4 | 60-100 m | all | Amsterdam, Newcastle |
| exchange | + commercial; - at 150 m; + ring 250-700 m | C 0.9 | 150 m | 1531+ | Lesger 2013 |
| town hall / close / castle / court | + residential | A +0.4-0.5 | 200-300 m | all | Sjoberg; Newcastle; West End |
| planned quiet street / canal | + residential | A +0.6 | frontage | 1600+ | Amsterdam 1615/1618 |
| noxious trades | - | A -0.8 | 100-250 m | all | Amsterdam; Leiden; Gloucester |
| wall edge / periphery | - | -0.3 per 500 m (gradual) | city scale | all | Leiden; Bruges; Newcastle |
| floodplain | - | -0.4 | terrain | all | inference |
| upwind of smoke | + | +0.2 | city-scale, directional | 1600+ | West End (Wikipedia) |
| rail / industry sectors (Hoyt) | - near line, + commuting suburb | per sector | km | 1830-1930 | Hoyt; inference |

## What changed by 1800-1930 (mostly inference, no sources reached)
- Planned extensions (Amsterdam canal ring, London West End estates) *create* an elite belt by rule
  (ban on trades, back streets, restricted plot use): model as an A-bonus polygon, not a gradient.
- Rail: stations create a new commercial node and a poor strip along the tracks; commuters leave the
  centre (Burgess/Hoyt). Industry and docks pull poor housing next to them (East End/Jordaan pattern).
- Coal smoke rotates the elite upwind (West End) and makes wind a first-order term from ~1750.

## Open questions
1. A quantitative street-level gradient exists in Amsterdam 1832 (23,000 geocoded rents), Leiden
   1561/1606, and London 1692-94, but I only reached summaries. Would an agent with PDF access
   pull the Lesger map figures and Leiden Figures 3-4 to calibrate main-vs-side street ratios?
2. Conzen (Alnwick, 1960) and Slater's work on plot width by street rank and burgage value: not reached.
   Needed for the frontage rule (plot widths per street rank).
3. London 1332 subsidy by ward (BHO, Cheap vs Cornhill vs Vintry) and the 1692 assessment: the pages
   timed out. These would give a rich:poor ward ratio for a market-and-waterfront city.
4. Florence 1427 quarter-level wealth, Paris taille rolls, Cologne and Lübeck property values:
   nothing quantitative retrieved. Lübeck's Oberstadtbuch and Brehmer/Rehme exist.
5. Bridgehead and gate value effect: no evidence retrieved; the weights are guesses.
6. Cathedral close and castle effects: asserted widely, not checked here.
7. Does Alexey want residential wealth modelled with a hump in commercial value (my recommendation) or
   a monotone centrality score (Sjoberg-like, simpler, wrong for Amsterdam/Leiden)?

## Source list (consolidated)
- Lesger, C., van Leeuwen, M.H.D., Vissers, B. (2013). Residentiele segregatie in vroegmoderne steden:
  Amsterdam in de eerste helft van de negentiende eeuw. *TSEG* 10(1), 72-100. https://tseg.nl/article/download/7456/8086/11198
- Lesger, C., van Leeuwen, M.H.D. (2012). Residential segregation from the sixteenth to the nineteenth
  century: evidence from the Netherlands. *JIH* 42(3), 333-369. https://dare.uva.nl/id/9a4e16ce-2fb4-4504-adab-066fc0f1e626
- van Steensel, A., van Oosten, R., Hooymans, M. (2025). Housing inequality and social segregation in
  Leiden, 1561-1606. *Urban History* 53, 377-398. doi:10.1017/S0963926825000203
- Deneweth, H. Real Property, Speculation and Housing Inequality. Bruges 1550-1670. https://cris.vub.be/ws/files/53419191/15_SEUH_50_Heidi_Deneweth.pdf
- Robinson, L. (2019). The Merchant Community of Newcastle upon Tyne, 1660-1750 (Durham PhD).
  https://etheses.durham.ac.uk/id/eprint/13021/1/l_robinson_thesis.pdf
- Langton, J. (1975). Residential patterns in pre-industrial cities. *Trans. IBG* 65, 1-27 (JSTOR 621607;
  abstract only, via https://abeiradourbanismo.blogspot.com/2024/11/langton-1975-padroes-residenciais.html)
- Sjoberg, G. (1960). *The Preindustrial City*. Vance, J.E. (1971). Land assignment in the precapitalist,
  capitalist and postcapitalist city. *Economic Geography* 47. [recall]
- Eichholtz, P. (1997). A long run house price index: the Herengracht Index, 1628-1973. *Real Estate
  Economics* 25(2), 175-192. https://ideas.repec.org/a/bla/reesec/v25y1997i2p175-192.html
- Keene, D., Harding, V. Historical Gazetteer of London before the Great Fire: Cheapside. BHO
  https://www.british-history.ac.uk/no-series/london-gazetteer-pre-fire/pp256-260
- Keene, Earle, Spence, Barnes (1992). Four Shillings in the Pound Aid 1693/4. https://www.british-history.ac.uk/no-series/london-4s-pound/1693-4
- Wikipedia: "West End of London", "Concentric zone model", "Antwerp Exchange", "Royal Exchange, London",
  "Herengracht index" (background only).
- Alnwick Civic Society (2020), "Rods, poles and perches"; Northumberland CC, Alnwick Conservation
  Area Appraisal. Conzen, M.R.G. (1960). *Alnwick, Northumberland: A Study in Town-Plan Analysis*.
- Brown University, Online Catasto of 1427. https://cds.library.brown.edu/projects/catasto/

## Second pass: numbers (2026-12-10)

Method: full texts fetched and grepped (Lesger 2013 PDF, Deneweth PDF, Robinson thesis, Leiden 2025 open-access
HTML incl. figure long-descriptions, Hull rent paper, Scottish burgage paper, Hungerford/Whitchurch pages), and the
BHO "Four Shillings in the Pound Aid 1693/4" City pages (830 pages, ~21,000 assessed properties with rental
value) downloaded and aggregated by me with a script (marked [computed]). [read] = seen in text; [recall] = memory;
[web] = search-engine summary only, not opened. Not reached: Conzen 1960, Slater 1981 (not online), London 1332
subsidy (BHO page 404), Walbrook study (empty file), Lesger/van Leeuwen 2012 JIH.

### A. Street-level value gradient (item 1): obtained, partial for "ratio main street : side street : court"

**A1. Hull, 1347 fee-farm rental, 204 rents, hedonic regression** [read: "Property
rents in medieval English towns: Hull in the fourteenth century", Urban History 46(3), centaur.reading.ac.uk/78564,
Tables 2-5 and section 7-8]. Dependent: log rent. R2 0.78 (street dummies + frontage explain most). Rent
multipliers = exp(coefficient) vs control Marketgate South (regression 1):

| street (Hull 1347) | coeff | rent multiplier |
|---|---|---|
| Munkegate East (meets Hullstrete near the quay) | +1.10 | 3.0x |
| Hullstrete South (cross-roads end) | +1.07 | 2.9x |
| Aldegate East | +0.70 | 2.0x |
| Hullstrete North Central | +0.57 | 1.8x |
| Marketgate North (market place side) | +0.43 (n.s.) | 1.5x |
| Aldegate Central/West, Beverleygate, Kyrkelane | -0.17 to +0.10 | 0.85-1.1x |
| Lylestrete + Chaimpaynstrete | -0.40 | 0.67x |
| Munkegate West | -0.47 | 0.63x |
| Halestrete (west edge) | -0.92 | 0.40x |

Best-to-worst street ratio: exp(1.10+0.92) = 7.5:1 within a walled town about 1 km across. Plot effects: elasticity
of rent to frontage 0.365 (regr. 1; 2^0.365 = 1.29, i.e. doubling frontage +29%; the paper's text says "about 36%"),
depth not significant; corner plot +18% (regr. 1), +25% (regr. 2); River Humber frontage -0.43 to -0.49 (x0.6),
River Hull frontage not significant (but smaller plots, higher rent per plot). **Distance decay (regr. 2):** log
rent falls by 0.426 per unit log distance from the Hullstrete/Munkegate cross-roads (p<0.001), i.e. rent ~ d^-0.43;
doubling the distance gives 2^-0.426 = 0.74x. Distance from the market place (west door of Holy Trinity) was NOT
significant (-0.07). The paper states the economic centre was the cross-roads between market and quay, and decay
was asymmetric: steeper westwards than northwards. Distance unit not stated in the text I read (assume metres).
Street-hierarchy test used by the author: a street is "main" if side-street plots back or corner onto it; side
streets Kyrkelane/Halestrete had smaller frontages than main streets (no numbers).

**A2. Amsterdam 1832, 23,000 geocoded rents** [read: Lesger et al. 2013, pp. 83-87, 97-98]. No rent ratio is
published. What is given:
- Table 2, mean as-the-crow-flies distance (m) from a house in rent quartile X to the nearest house in quartile Y.
  Same quartile: 6.5 / 7.2 / 8.5 / 7.8 m, which the authors equate to one facade width (neighbours are alike).
  Q1 to nearest Q4: 94.9 m; Q2 to Q4: 62.0 m; Q3 to Q4: 25.1 m; Q4 to Q1: 54.3 m; Q4 to Q2: 37.2 m. Rent of a
  house vs its nearest neighbour's: correlation 0.83 (n about 22,900). So the rich-poor step is typically 50-100 m.
- Meso-segregation text (p. 84): on the canal ring, main canals high, "cross streets considerably to very
  considerably lower"; Kerkstraat (between Keizers- and Prinsengracht) and Reguliersdwarsstraat acted as back
  streets with sharply lower rents; inner-court houses (sloppen/stegen) behind canal fronts only on the
  Prinsengracht east side of the western ring. No Gulden figures. Fig. 4 uses 50 x 50 m cells for the
  coefficient of variation of rents: lowest mixing on the islands, canal ring and south edge; highest in the
  Jordaan, along the Amstel in the centre, round Rembrandtplein.
- Retail (pp. 95-97, Fig. 5): high rents along IJ, through-streets on both sides of the Amstel and radial
  streets are explained by shop potential; shopkeepers were a well-off middle group living next to richer canal
  residents and poorer side-street/back-street Jordaan residents. A side street "just round the corner" had
  little passing trade and little commercial potential.

**A3. Leiden** [read: van Steensel et al. 2025, Figs 2-4 long descriptions, scale bars 200 m].
- 1561 (tenth-penny rental values, pennies/yr), legend breaks: Q1 0-1170, 1170-1680, 1680-2880, 2880-50,640.
  Top-category cut is 2.5x the lowest-class cut and the maximum is 43x the Q1 break. Highest values on "the
  central N-S corridor and main thoroughfares", mid-low "in secondary streets and transitional areas", lowest in
  the NW and SE periphery.
- 1606 (hearth tax assessed value, pennies): breaks 312 / 768 / 1356 / 12,000 (top-class floor 4.3x the lowest
  class ceiling). Dark (top) values follow main thoroughfares and central canal banks, fading to white toward
  N, W and S edges. Hearths per house 1606: mean 2.6; 58.9% have 2 or fewer; 1% have 10+; houses with 4-18
  hearths lie along the primary NW-SE and SW-NE thoroughfares; 0-2 hearths on side streets and the edges.
  Rental income distribution: Gini 0.45 (1561). Quote: "location was a more decisive determinant" than hearths.

**A4. London 1693/4 Four Shillings Aid, per-ward and per-street rental values** [computed from BHO; each record is
one assessed property, rental value in pounds; zeros dropped; 21,013 records over 25 wards]. Within a ward I
classed pages whose last name component contains Alley/Court/Yard/Rents/Passage/Buildings/Row etc. as court/alley;
other named streets and the unnamed precinct page as "street".

| ward (type) | mean | median |
|---|---|---|
| Cheap (market) | 45.5 | 40 |
| Cornhill (market/Exchange) | 45.1 | 40 |
| Langbourne | 42.0 | 32 |
| Walbrook | 34.2 | 30 |
| Bridge (bridgehead) | 33.3 | 28 |
| Billingsgate (waterfront) | 36.6 | 26 |
| Tower (waterfront, mixed: Beare Quay 123 mean) | 33.9 | 20 |
| Broad Street / Bassishaw | 30.7 / 27.6 | 20 / 20 |
| Farringdon Within (Paul's) | 23.4 | 16 |
| Vintry / Queenhithe / Dowgate (waterfront trades) | 18.9 / 17.0 / 20.9 | 13 / 11 / 13.5 |
| Castle Baynard | 23.3 | 12 |
| Farringdon Without (Holborn side, 4,094 recs) | 19.0 | 12 |
| Aldgate / Bishopsgate (gates, outer divisions) | 17.4 / 16.1 | 11 / 8 |
| Cripplegate | 12.8 | 8 |
| Portsoken (eastern outer edge) | 11.3 | 6 |

City-wide mean 21.7, median 14. **Ratios:** best (Cheap/Cornhill) : worst (Portsoken) = 6.7:1 on medians, 4.0:1 on
means; p90 of Cornhill 86 vs Portsoken 24. Core ring (Cheap+Cornhill+Langbourne+Walbrook+Bridge) mean about 40
vs edge wards (Portsoken, Cripplegate, Aldgate, Bishopsgate, Aldersgate) about 15: 2.7:1 on means, 3.3:1 on
medians. The three working-waterfront wards Vintry/Queenhithe/Dowgate were poor (median 11-13.5) despite
frontage; Billingsgate and Tower, with the customs quays, were rich (mean 34-37), so "waterfront" splits by what
trade runs there.
**Within-ward, court/alley vs street** (mean rental, ratio court/street; medians in brackets): Tower 24.2/39.5 =
0.61 (0.47); Portsoken 6.7/13.1 = 0.51 (0.62); Farringdon Without 15.5/23.2 = 0.67 (0.62); Farringdon Within
20.1/24.3 = 0.83 (0.75); Cripplegate 6.8/17.2 = 0.39 (0.42); Bishopsgate 13.2/21.2 = 0.62 (0.37); Aldgate 13.4/20.6
= 0.65 (0.57); Aldersgate 13.9/16.3 = 0.85 (0.83). Range 0.4-0.85, typical about 0.6. "Lane" pages (Lane in name)
were 0.4-0.9 of street (Cripplegate 0.37, Bishopsgate 0.44, Aldgate 0.70, Billingsgate 0.68, Tower 0.67).
Caveat: classification is by page title; "street" pages include side streets; assessments are per property (not
per plot), and the poorest sub-tenants of courts are not individually listed, so the true court:main-street
gradient per unit floor/land is steeper than 0.6.
Top street-level means (>=8 properties): Tower Ward Beare Key precinct 123 (n=48); Gloucester Court (Petty
Wales) 79; Cornhill first precinct 69; Cheap Ward All Hallows Honey Lane 68; Billingsgate St Botolph 66. Bottom:
Grub Street/Fore Street courts in Cripplegate Without 1.9-3. The street-level spread is therefore about 40-60:1
from best quay/market precinct to worst edge court.

**A5. Bruges (Deneweth 1550-1670)** [read]: only quintile-level statements. Riddersstraat central block: elite,
35 houses -> 25 by 1667 through joining; Eekhoutstraat (main entrance road near centre): upper-middle; Sint-Clarastraat
(peripheral): 2nd-lowest value quintile, 53 -> 33. Values are tax at 6.25% (1583) and 5% (1667) of market price;
median house value rose 480 -> ? (text truncated), CV of values 1.55 -> 0.95. No numeric street ratio.

**A6. Newcastle (Robinson ch. 4)** [read, p. 97-100]: Sandhill, the quayside market place with the guildhall, "this
market place is many shops and stately houses for merchants" (Gray 1649), together with The Close and The Side
held the merchant houses; poor keelmen in Sandgate (east, 1.2 hearths/house vs Pink Tower 6.8). Confirms the
Hull finding: the commercial peak is the market-quay junction and the richest ward touches, but is not,
the working quay.

### B. Plot frontage by street rank (item 2): partial, no street-rank breakdown found in open sources

No source reached gives frontage distributions split by market / high street / lane. Numbers that exist:
- Alnwick (Conzen 1960): burgage widths mostly about 28 ft or simple fractions/multiples (28 ft = 8.53 m; 1 perch
  = 16.5 ft = 5.03 m; 28 ft = 1.7 perch); other sources quote about 30 ft = 9.1 m. Burton-upon-Trent about 70 ft
  = 21.3 m. [web: Deveson, Hampshire Studies 53, citing Conzen 1960, opened and read at lines 438-445.]
- Scottish burghs (Edinburgh, Canongate, St Andrews, Perth), unit plot width by street block/sector [read: Proc. Soc.
  Antiq. Scot. 138 (2008), Tables 1-4, "Burgage plot patterns and dimensions in four Scottish burghs"]: overall
  5.8 to 12.8 m; Edinburgh Royal Mile sectors 6.5-7.7 m; Canongate 7.7-9.6 m; St Andrews blocks 6.0-12.8 m, most
  7.5-9.1 m; Perth 7.7-9.6 m. Within a block plots come in quarter-multiples (3/4, 1, 1.25, 1.5, 2 units) from
  later exchange or planned subdivision. No evidence of perch/fall modules; foot likely.
- Hungerford High Street (centre) [read, hungerfordvirtualmuseum]: plots mostly 11 yards wide (= 2 rods = 10.06 m)
  by about 110 yards deep (20 rods = 100.6 m). Ludlow [web]: plots usually 2 perches wide (33 ft = 10.1 m) by 18
  perches deep (90.5 m); Slater is cited for wide width variation over the planned town. Salisbury primary plots
  3 poles x 7 deep (15.1 x 35.2 m); Stratford-upon-Avon original 3.5 poles (17.6 m), average about 15 m [web].
  Thame (New Thame, 1150-1340) standard width about 4 perches = 20.1 m; about 40% of measured frontages equal a
  perch or multiple; the 18 market-centre shops mid-High Street were narrow [read: Oxoniensia 2002, Spavold &
  Gilman, OCR-garbled]. Whitchurch (Hants): market-place corner plots awkward, widest plots on Newbury St [read].
- Winchester (Keene) [web, OCR-garbled thesis quoting Keene 1985 p.155]: commonest house width 16.5 ft (5.0 m),
  range 15-20 ft (4.6-6.1 m); shop/solar/passage widths 5, 8 or 10 ft (1.5, 2.4, 3.0 m); burgages up to 60 ft (18.3
  m) holding several buildings. London (Keene, Walbrook study) [web]: by 1200 common frontage 40-50 ft (12.2-15.2
  m); a Poultry property of twelve shops had mean frontage 7 ft 6 in = 2.29 m; Pantin: a 2-3-part house plan needs
  30-50 ft (9.1-15.2 m).
- Amalgamation (rich plots): Bruges Riddersstraat 35 -> 25 houses (-29%) and Sint-Clarastraat 53 -> 33 (-38%) by
  1667, so amalgamation was not only elite; Eekhoutstraat 42 -> 37 (-12%) [read, Deneweth]. Hull: frontage raises rent
  elasticity 0.37 and corner plots tend to be larger (frontage x corner correlation 0.33).
- Interpretation [inference]: market/high-street plots are narrow (2-8 m) at retail frontage but deep (burgage
  90-100 m) and subdivided into shop strips; low-rank streets and edges have the planned module (8-20 m). Rich
  houses amalgamate to 12-20 m on residential streets, not on the shopping street. Still need Conzen/Slater tables.

### C. Rich:poor ratios between wards (item 3): obtained (London 1693/4 computed, Newcastle 1665 read)

London table in A4. Newcastle 1665 hearths/house (already in Section 3): Pink Tower 6.8 : Sandgate 1.2 = 5.7:1.
Leiden 1561 to 1606 owner-occupancy Table 5 already listed. 1332 lay subsidy: BHO page returned 404 [not reached].
London 1693/4 shows the **richest wards are the market ones (Cheap, Cornhill, Langbourne), then bridgehead and
quay-customs wards**; edge wards (Portsoken, Cripplegate, Bishopsgate Without, Aldgate) lowest; the Paul's ward
(Farringdon Within) middling (median 16) and the Holborn/Fleet side (Farringdon Without) poor (median 12, 4,094
records, the largest). Median-to-median top:bottom is 6.7:1, similar to Newcastle's 5.7:1.

### D. Where the numbers change the first pass

| row | first pass | now | why |
|---|---|---|---|
| main street frontage -> side lane -> court | 0.8 -> 0.4 -> 0.2 (ratios 1:0.5:0.25) | 1.0 -> 0.7 -> 0.6 typical; range lane 0.4-0.9, court 0.4-0.85 (London 1693); allow a "worst court" step down to 0.3 on Amsterdam-style inner courts [inference] | London per-property rentals measured; first pass was inference. Per-unit-floor ratio is lower than per-property |
| main market | C 1.0 at 120 m half-value, isotropic | Peak at the junction of the main street and the quay/second main street; market place itself shows no significant premium over distance (Hull); decay ~ d^-0.43 (x0.74 per doubling) from that junction | Hull regression 2; Newcastle Sandhill; Amsterdam Dam is a spine node |
| distance decay | exponential-like, half-value 120 m | power law: rent ~ d^-0.43, +/- asymmetric by direction (steeper to the poorer side) | Hull. Use d0 of about 30-50 m to avoid the singularity [inference] |
| street hierarchy | 0.8 main | per-street multipliers 0.4-3.0x of a control street (7.5:1 total) in a 1 km walled town | Hull coefficients; use main street class as random-effect plus smooth distance term |
| ward spread | typical 2-3x on mean-to-top | 4.0:1 on means, 6.7:1 on medians, best-worst ward (London); 5.7:1 (Newcastle) | London 1693 [computed] |
| waterfront | C 0.7, A -0.4 if working | split: customs/quay wards rich (Billingsgate 36.6, Tower 33.9, Bridge 33.3 means); craft/wharf wards poor (Vintry 18.9, Queenhithe 17.0, Dowgate 20.9) | London 1693 |
| wall edge / periphery | -0.3 per 500 m | roughly 0.35-0.4x of core rent at edge wards (15 vs 40 means), about 800-1000 m from Cornhill to Portsoken/Cripplegate in a 3 km long city [inference on distance] | London 1693 ward means |
| amalgamation / plot width | unspecified | rich plots 12-20 m, shop strips 2-5 m, planned module 8-10 m; Bruges elite blocks lost 12-38% of house count | see B |

### E. Open questions
1. Conzen 1960 and Slater 1981 are not online; a physical/library plot-width-by-street-rank table is needed. Candidates:
   Ludlow (Lloyd 2008), Winchester Studies 2 (Keene 1985), Thame/Stratford burgage surveys (Slater). Library access
   or Internet Archive loan would settle it.
2. London 1693/4 is the only large per-property rental set; to get per-street ratios by distance, add geocoding
   (Locating London's Past street map) or use the BHO precinct names with a gazetteer. The distance unit in the
   Hull paper regression 2 is unstated; ask the author or check the underlying Rutledge/Hull replication data.
3. Hull coefficients are for a 1347 royal rental in a small port; do they transfer to 5-20 km cities? Probably
   only the shape (junction-centred, power-law decay, big street effect) does.
4. 1332 London subsidy per ward (Cheap vs Cornhill vs Vintry): BHO url unreachable; Keene/Harding's gazetteer
   may hold the figures via ward pages.
5. Deneweth text truncated for median house values; the Sint-Clarastraat to Riddersstraat ratio is not in the
   chapter text I read (probably in Deneweth 2020).
