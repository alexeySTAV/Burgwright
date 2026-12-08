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
