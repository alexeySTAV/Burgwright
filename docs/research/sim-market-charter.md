# S-R5: how often chartered markets moved (amendment 59, `[charter]`)

Tags: [F] fact in a source, [S] sourced figure, [K] known/background (not re-checked), [I] inference/bound.
Read 2026-12-18. Not read: docs/research/thirdparty/ holds only PGC/graphics papers, none on markets;
sim-site-histories.md has no market relocations (only "priory moved to Stein" 1005-7, not a market).

## Question
What kinds of event moved a chartered market, and at what rate per chartered market per 25 years?

## Answer
- **Tied to a place [F]:** English market rights were a royal franchise, tied to "the manor" or "the
  borough", hereditary unless stated otherwise. From c.1200 grants carried a "not to the nuisance of
  neighbouring markets" clause, so a rival market was open to objection (rule of thumb 6 2/3 miles, mid-13th c.).
  A move to another place therefore needed a fresh grant, or a royal or papal confirmation tied to a
  refounding. A change of day was not counted as a new market (Combwell 1233). Bohemia/Moravia: market
  right, storage right and the one-mile right (mílové právo) were basic privileges of the royal town (Litovel
  1291) [F]; the exact radius was not verified. Swiss/South German: no source found beyond Munich 1158.
- **Event kinds that moved a market (all cases below), for the switch:**
  1. lord's or king's refounding beside the old place (Salisbury, Aberystwyth, Beaumaris, Bala, Plzeň);
  2. river/bridge/toll-route conflict (Bridgnorth/Quatford [K], Munich/Föhring);
  3. sea or flood destruction (Winchelsea);
  4. church or ban on selling in the churchyard, market shifted to an open square (Northampton 1235; cause
     "often given", not verified for this case).
  No sourced case of "new market hall" or fire alone moving a market within a town was found (Northampton
  1675 fire: square rebuilt, not moved) [F].
- **Rate [I], to be calibrated (S10h):** no source gives relocations per market. Central **0.4 % per
  chartered market per generation (25 y)** (≈ 1.5 % per century), range 0.1–1 % per generation. Applied only
  at events 1–4 as a fire-or-war-independent random draw, once per site. For a sim of one town that stays one
  town, only moves that land inside the sim's site count; refoundings 2+ km away are a different site.
  Event weights [I]: refounding/new lord 40 %, bridge or route change 25 %, flood 10 %, churchyard/square 25 %.
- **Lapse [S]:** 72 % of places with a market in 1200 and 39 % of those with a market or grant in 1300 were
  still market towns c.1600 (Letters). Added second markets: not modelled now; no rate found.

## Cases (9 moves + 1 borderline; ≥10 asked, so 1 short on strict moves)
| # | Place | Years | Cause | Distance | Tags |
|---|---|---|---|---|---|
| 1 | Quatford → Bridgnorth (Shropshire) | 1101 | new borough by lord on river crossing | ~4 km | [F] move; distance [I] |
| 2 | Old Sarum → New Salisbury | 1219-27 | bishop's refounding; Friday market held before the 1227 right | ~3 km (2 mi) | [S] |
| 3 | Old → New Winchelsea | 1287-92 | storms; Edward I's planned town | ~5 km (3 mi) | [S] |
| 4 | Llanbadarn Fawr → Aberystwyth | 1277 | Earl Edmund's new town; market moved from Llanfor too | ~3 km (2 mi) | [S] |
| 5 | Llanfaes → Beaumaris | 1296 | order to move the Saturday market to the new castle town | ~2 km | [F] move; distance [I] |
| 6 | Llanfor → Bala | c.1310 | market and fair moved to new town | ~4 km | [F] move; distance [I] |
| 7 | Old Plzeň → Nová Plzeň | 1295 | Wenceslas II royal refounding at a river confluence | 9-10 km | [S] |
| 8 | Föhring → Munich | 1158 | duke burned bishop's toll bridge; Augsburg award ended Föhring market | ~5-6 km | [F] move (disputed whether it replaced Föhring); distance [I] |
| 9 | Northampton, churchyard (All Saints) → present square | 1235 | ban on churchyard selling (cause unverified) | within town, ~100-300 m | [F] date; distance [I] |
| 10 | Chelmsford (borderline) | bridge c.1100; market 1199 | bishop's bridge moved the road; market chartered there (new, not a move) | n/a | [F] |

## Rate reasoning
- Denominator [S]: Letters lists 2,393 places in England and Wales with markets or fairs to 1516 (2,254 places,
  2,466 markets for England). Only 19 places are listed as ceasing commercial life; no total of moves is given [F].
- Documented relocations found here in England/Wales: 7 (rows 1-6, 9) over ~400 y among ~2,500 markets
  = 0.3 % per market per 400 y [I]. The search was shallow and within-town moves are barely recorded, so
  multiply by 3-5 for undercount: ~1-1.5 % per market per century ≈ 0.25-0.4 % per 25 y. Central 0.4 %, bound 0.1-1 %.
- Bohemia (new royal towns replacing old centres, e.g. Plzeň) and Wales (Edward I's plantation towns) show
  clusters 1100-1300; after c.1350 no case was found, so the rate should be era-weighted [I]: ×3 before 1300,
  ×1 1300-1600, ×0.3 after 1600 (market halls built on the existing market place; Northampton 1675 stayed).
- Cases are mostly refoundings, which a one-site sim sees as a new site, not a move. Within-site moves
  (case 9 type) are the main thing `[charter]` allows.

## Open uncertainties
- No relocations-per-market source; the Letters survival table (Table 2) and Fig. 5 are PDFs not read.
- Distances tagged [I] come from general knowledge, not a source.
- Swiss and South German evidence is nearly absent (one search); Bohemian mile-right radius unchecked.
- Bohemian and Moravian within-town moves: no case found.
- Whether Munich's move was a replacement or a separate founding is disputed.

## Sources
- Letters, Gazetteer of Markets and Fairs in England and Wales to 1516, introduction: https://archives.history.ac.uk/cmh/gaz/fullintro.html (2026-12-18)
- Gazetteer, Wales entries (Llanfor/Bala, Llanfaes/Beaumaris, Aberystwyth): https://archives.history.ac.uk/gazetteer/wales.html (2026-12-18)
- Gazetteer, Shropshire (Bridgnorth from Quatford): https://archives.history.ac.uk/cmh/gaz/salop.html (search snippet, 2026-12-18)
- Augsburg Decision: https://en.wikipedia.org/wiki/Augsburg_Decision ; Bavarian State Archives, founding of Munich: https://www.gda.bayern.de/en/vermitteln/schulen-entdecken-archive/quellenbeispiele-aus-verschiedenen-historischen-epochen/stadtgeschichte-als-rollenspiel-die-gruendung-muenchens/ (2026-12-18)
- Plzeň history: https://web.zcu.cz/plzen/history and https://en.wikipedia.org/wiki/Plze%C5%88 (2026-12-18)
- New Winchelsea: https://www.winchelsea.com/the-town-story/history/new-winchelsea (2026-12-18)
- Salisbury market and New Sarum: https://prod.british-history.ac.uk/node/34872 ; https://archive.british-history.ac.uk/node/34886 (snippets, 2026-12-18)
- Northampton market: https://www.westnorthants.gov.uk/northampton-market/history-northampton-market (snippet, 2026-12-18)
- Chelmsford market: https://chelmsford.gov.uk/leisure-theatres-and-museums/chelmsford-market/800-years-of-history (snippet, 2026-12-18)
- Litovel charters (mile right): https://historica.upol.cz/artkey/hol-201702-0001_litovelske-listiny-z-let-1287-a-1291-v-kontextu-mestske-kolonizace-v-ceskych-zemich.php (snippet, 2026-12-18)
