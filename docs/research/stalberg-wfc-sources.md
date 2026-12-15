# Stålberg WFC on irregular grids: primary and secondary sources

Question: find primary sources on Oskar Stålberg's use of Wave Function Collapse (WFC) on irregular grids in Bad North and Townscaper, plus Paul Merrell's model synthesis papers and thesis. Sources only, no summary of the ideas.

Checked 2026-12-15. "Fetched" means WebFetch returned content. "Search only" means the URL came from search results and was not fetched.

## Key correction

The "Wave Function Collapse in Bad North" talk is **EPC 2018 (Everything Procedural, Breda University)**, not GDC 2018. No GDC Vault page for it was found.

## Sources

| # | Source | URL | Access | Verified | Covers |
|---|---|---|---|---|---|
| 1 | EPC2018 "Wave Function Collapse in Bad North", Oskar Stålberg (YouTube, uploader BUas Games) | https://www.youtube.com/watch?v=0bcZb-SsnrA | Free | oEmbed title and uploader confirmed; full description not read | WFC theory, implementation and Bad North pipeline (per 80.lv listing). Primary source. |
| 2 | "Organic Towns from Square Tiles", Stålberg, IndieCade Europe 2019 (YouTube, uploader IndieCade Europe, posted 2020-03-17 per Wikipedia) | https://www.youtube.com/watch?v=1hqt8JkYRdI | Free | oEmbed title confirmed | Townscaper-era talk on organic towns from square tiles. Closest to the Townscaper grid, but abstract not read, so the grid detail is unconfirmed. |
| 3 | "Developing the Bad North Look", Stålberg, Konsoll 2018 (YouTube) | https://www.youtube.com/watch?v=6JcFbivo8dQ | Free | Link from Game Developer article; not fetched | Art and look, not WFC. Low priority. |
| 4 | "The Story of Townscaper", Stålberg, Konsoll 2021 (YouTube) | https://www.youtube.com/watch?v=APIdkBwwWJI | Free | Link from Game Developer article; not fetched | Townscaper history. Grid detail unconfirmed. |
| 5 | "Beyond Townscaper", Stålberg, Sweden Game Arena 2021 (YouTube) | https://www.youtube.com/watch?v=Uxeo9c-PX-w | Free | Link from Game Developer article; not fetched | Post-Townscaper work. Grid detail unconfirmed. |
| 6 | "How Townscaper Works: A Story Four Games in the Making", Game Developer (article with Stålberg interview) | https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making | Free | Fetched | Secondary, but the most direct written account: irregular "relaxed" quad grid and WFC adapted to real time. Cites talks 1–5. |
| 7 | Paul Merrell, project page | https://paulmerrell.org/model-synthesis/ | Free | Fetched | Index of Merrell's papers, slides and code. |
| 8 | Merrell, "Example-Based Model Synthesis", I3D 2007 (PDF) | https://paulmerrell.org/wp-content/uploads/2022/03/model_synthesis.pdf | Free | Fetched (title and author confirmed; 2007 date not on the PDF text) | Original model synthesis. |
| 9 | Merrell, "Model Synthesis" PhD dissertation, UNC, 2009 (PDF) | https://paulmerrell.org/wp-content/uploads/2021/06/thesis.pdf | Free | Search/index only (10 MB fetch limit hit) | Full thesis. |
| 10 | Merrell and Manocha, "Model Synthesis: A General Procedural Modeling Algorithm", IEEE TVCG 2010 (PDF) | https://paulmerrell.org/wp-content/uploads/2021/06/tvcg.pdf | Free (author copy) | Fetched via Read (page 1 rendered; title and authors confirmed) | General model synthesis with constraints. |
| 11 | Merrell, "Continuous Model Synthesis", ACM TOG 2008 (PDF) | https://paulmerrell.org/wp-content/uploads/2021/06/continuous.pdf | Free | Index only | Continuous variant. |
| 12 | Merrell, comparison of model synthesis and WFC (PDF) | https://paulmerrell.org/wp-content/uploads/2021/07/comparison.pdf | Free | Index only (10 MB fetch limit hit) | Direct comparison with Gumin's WFC. Useful for the irregular-grid question. |
| 13 | Merrell, dissertation defense slides (PPT, 2009) | https://paulmerrell.org/wp-content/uploads/2021/07/defense.ppt | Free | Index only | Slides for the thesis. |
| 14 | Merrell, i3D 2007 slides (PPT) | https://paulmerrell.org/wp-content/uploads/2021/06/i3d-model-synthesis.ppt | Free | Index only | Slides for the 2007 paper. |
| 15 | Merrell, model synthesis C++ code | https://github.com/merrell42/model-synthesis | Free | Index only | Reference implementation. |
| 16 | Merrell, "Example-Based Curve Generation", Computers & Graphics 2010 (PDF) | https://paulmerrell.org/wp-content/uploads/2021/06/curveSynthesis.pdf | Free | Index only | Not on-topic. Low priority. |
| 17 | Gumin, WaveFunctionCollapse (reference implementation, lists Bad North and Townscaper as users) | https://github.com/mxgmn/WaveFunctionCollapse | Free | Search only | Original WFC, not Stålberg's version. |
| 18 | Aalborg University master thesis, WFC on irregular quadrilateral grids (PDF) | https://projekter.aau.dk/projekter/files/306190012/masterThesis_Tobias_Nordvig_Moller_Jonas_Aksel_Billeskov.pdf | Free | Search only (10 MB fetch limit hit) | Academic WFC on irregular quad grids. Not Townscaper-specific. |
| 19 | POV-Ray newsgroup thread, Townscaper-style relaxed grid with WFC on a node graph | https://news.povray.org/povray.binaries.images/thread/%3C68925833%241%40news.povray.org%3E | Free | Search only | Hobbyist reconstruction, not Stålberg's method. Shows the grid can't be mapped to a regular grid. |

## Not found

- A GDC Vault page for a Stålberg WFC talk. The GDC Vault search returned none (search results also showed a login limit).
- The Everything Procedural 2018 slide deck. No PDF or PPT was found. Its recording is the only artefact.
- A Stålberg written post or thread with the Townscaper relaxation or grid algorithm.
- A full-text reconstruction of Townscaper's grid by another developer. Only the POV-Ray hobbyist thread was found.
- The 2007 and 2009 Merrell PDF dates were not confirmed in the text.

## Manual download needed

Nothing found is paywalled. The Merrell PDFs are free. The items below could not be fetched by the tool, so a local copy is the only way to read them in full. Target folder: `docs/research/thirdparty/`.

| Item | URL | Target filename |
|---|---|---|
| Merrell dissertation, 2009 | https://paulmerrell.org/wp-content/uploads/2021/06/thesis.pdf | `docs/research/thirdparty/merrell-2009-model-synthesis-thesis.pdf` |
| Merrell comparison with WFC | https://paulmerrell.org/wp-content/uploads/2021/07/comparison.pdf | `docs/research/thirdparty/merrell-model-synthesis-vs-wfc.pdf` |
| Aalborg thesis, WFC on irregular quad grids | https://projekter.aau.dk/projekter/files/306190012/masterThesis_Tobias_Nordvig_Moller_Jonas_Aksel_Billeskov.pdf | `docs/research/thirdparty/aau-2025-wfc-irregular-quad-grids.pdf` |
| EPC 2018 talk transcript or slides (if the uploader shares them) | https://www.youtube.com/watch?v=0bcZb-SsnrA | `docs/research/thirdparty/stalberg-epc2018-wfc-bad-north.txt` (transcript) |

## Open uncertainties

- Whether the EPC 2018 talk or the IndieCade 2019 talk covers the irregular grid relaxation. Neither description was read in full. Watch or transcribe before relying on it.
- The Game Developer article is secondary. It gives the concept, not the algorithm.

## Sources

- EPC2018 "Wave Function Collapse in Bad North": https://www.youtube.com/watch?v=0bcZb-SsnrA (oEmbed read 2026-12-15)
- "Organic Towns from Square Tiles": https://www.youtube.com/watch?v=1hqt8JkYRdI (oEmbed read 2026-12-15)
- Game Developer, "How Townscaper Works": https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making (read 2026-12-15)
- Paul Merrell project page: https://paulmerrell.org/model-synthesis/ (read 2026-12-15)
- Merrell PDFs as listed above (read 2026-12-15)
