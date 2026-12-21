#!/usr/bin/env python3
"""Writing-rule check for AGD design docs (a light subset of ASD-STE100 plus AGD rules).

Every implementing agent re-reads the doc sections its card cites on every turn, so long or
ambiguous prose costs on every card. This flags:
  long      sentences over --max-words (default 25), or over --card-max (20) inside §10 cards
  hedge     hedging words (perhaps, probably, it seems …)
  history   narrative history outside the history places (previously, we tried, originally …)
  glossary  words listed under "Don't use" in docs/design/GLOSSARY.md
  size      a doc over --max-kb (default 40)
and counts likely passive constructions (info only; passive is allowed in descriptions).

Code blocks, inline code, link targets and table rows (except for glossary words) are skipped.

Usage:
  python3 -I tools/doc_lint.py docs/design/M2-streets.md [--glossary docs/design/GLOSSARY.md]
          [--max-words 25] [--card-max 20] [--max-kb 40] [--show 25] [--strict]
Exit 1 with --strict if anything but passive was flagged.
"""
import argparse
import os
import re
import sys

HEDGES = ["perhaps", "possibly", "probably", "it seems", "seems to", "arguably", "somewhat", "basically",
          "hopefully", "more or less", "kind of", "sort of", "in some sense"]
HISTORY = ["previously", "originally", "we tried", "we decided", "used to", "at first", "earlier version",
           "was changed to", "no longer", "in the past", "this replaces", "as before"]
PASSIVE = re.compile(r"\b(is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(\w+ed|built|made|written|done|given|"
                     r"taken|shown|known|seen|run|set|kept|held|found|left|put|read|sent|split|cut|drawn|"
                     r"chosen|thrown)\b", re.I)
HISTORY_SECTIONS = re.compile(r"amendment|history|changelog|decision log|options", re.I)


def load_glossary(path):
    bad = {}
    try:
        for ln in open(path, encoding="utf-8"):
            cells = [c.strip() for c in ln.strip().strip("|").split("|")]
            if len(cells) >= 3 and cells[0] and not set(cells[0]) <= set("-: ") and cells[0].lower() != "term":
                for w in re.split(r"[,;]", cells[2]):
                    w = w.strip().strip("`\"'").lower()
                    if w:
                        bad[w] = cells[0]
    except OSError:
        pass
    return bad


def clean(s):
    s = re.sub(r"`[^`]*`", "X", s)
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"[*_]{1,3}", "", s)
    return s


def sentences(s):
    s = re.sub(r"\b(e\.g|i\.e|etc|vs|cf|approx|incl|no|fig|sec)\.", lambda m: m.group(0).replace(".", "§"), s,
               flags=re.I)
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(\[])", s)
    return [p.replace("§", ".") for p in parts if p.strip()]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("docs", nargs="+")
    ap.add_argument("--glossary", default="docs/design/GLOSSARY.md")
    ap.add_argument("--max-words", type=int, default=25)
    ap.add_argument("--card-max", type=int, default=20)
    ap.add_argument("--max-kb", type=float, default=40)
    ap.add_argument("--show", type=int, default=25)
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args()
    gloss = load_glossary(a.glossary)
    total = 0
    for doc in a.docs:
        text = open(doc, encoding="utf-8").read()
        found, passive = [], 0
        in_code, in_cards, section = False, False, ""
        for no, raw in enumerate(text.splitlines(), 1):
            ln = raw.rstrip()
            if ln.lstrip().startswith("```"):
                in_code = not in_code
                continue
            if in_code or not ln.strip():
                continue
            h = re.match(r"^(#{1,4})\s+(.*)", ln)
            if h:
                section = h.group(2)
                if len(h.group(1)) <= 2:
                    in_cards = bool(re.match(r"(Section\s+)?10\b", section))
                continue
            low = " " + clean(ln).lower() + " "
            for w, term in gloss.items():
                if re.search(r"(?<![\w-])" + re.escape(w) + r"(?![\w-])", low):
                    found.append((no, "glossary", f"'{w}' → use '{term}'"))
            if ln.lstrip().startswith("|"):
                continue
            body = clean(re.sub(r"^\s*([-*+]|\d+\.)\s+", "", ln))
            for w in HEDGES:
                if re.search(r"\b" + re.escape(w) + r"\b", low):
                    found.append((no, "hedge", w))
            if not HISTORY_SECTIONS.search(section):
                for w in HISTORY:
                    if re.search(r"\b" + re.escape(w) + r"\b", low):
                        found.append((no, "history", w))
            limit = a.card_max if in_cards else a.max_words
            for s in sentences(body):
                n = len(re.findall(r"[\w'’-]+", s))
                if n > limit:
                    found.append((no, "long", f"{n} words > {limit}: {s[:70]}…"))
            passive += len(PASSIVE.findall(body))
        kb = len(text.encode()) / 1024
        if kb > a.max_kb:
            found.append((0, "size", f"{kb:.0f} KB > {a.max_kb:.0f} KB: split the milestone or cut text no card acts on"))
        kinds = {}
        for _, k, _ in found:
            kinds[k] = kinds.get(k, 0) + 1
        print(f"{doc}: {len(found)} flags " + (str(kinds) if kinds else "") + f"; passive (info): {passive}")
        for no, k, msg in found[:a.show]:
            print(f"  {no:>5}  {k:<8} {msg}")
        if len(found) > a.show:
            print(f"  … {len(found) - a.show} more (--show N)")
        total += len(found)
    return 1 if (a.strict and total) else 0


if __name__ == "__main__":
    sys.exit(main())
