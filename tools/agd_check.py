#!/usr/bin/env python3
"""AGD checks that would otherwise cost a session many small full-context turns.

  handback   after a card: commits since base, the card's files tracked / not ignored / clean,
             files changed outside the card's Files line, the progress entry and its status
  ci         a CI run's head SHA and state, before anyone reads its result
  constants  acceptance constants (ACC-n rows in the doc) against the test lines that cite them

Usage (from the repo root):
  python3 -I tools/agd_check.py handback --doc docs/design/M2-streets.md --card 12b --base 1a2b3c4
  python3 -I tools/agd_check.py ci --run 123456789 --sha 1a2b3c4
  python3 -I tools/agd_check.py constants --doc docs/design/M2-streets.md [--tests 'packages/**/test/**']

Output is short plain text, first line `VERDICT ok|warn|fail`. Exit code 0 ok/warn, 1 fail,
2 usage error. Keep it that way: the output lands in an orchestrator's context.
"""
import argparse
import json
import os
import re
import subprocess
import sys

MAX_LIST = 8
BOOKKEEPING = ("DECISIONS.md", "STUBS.md", "docs/design/KNOWN-FAILURES.md", "docs/design/DESIGN-QUEUE.md",
               "docs/design/OPTIONS.md")


def git(*args, check=False):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    if check and r.returncode != 0:
        raise SystemExit(f"VERDICT fail\n- git {' '.join(args)}: {r.stderr.strip()[:200]}")
    return r.returncode, r.stdout


def expand_braces(pat):
    m = re.search(r"\{([^{}]*)\}", pat)
    if not m:
        return [pat]
    out = []
    for alt in m.group(1).split(","):
        out += expand_braces(pat[:m.start()] + alt + pat[m.end():])
    return out


def glob_re(pat):
    pat = pat.strip().lstrip("./")
    if pat.endswith("/"):
        pat += "**"
    rx, i = "", 0
    while i < len(pat):
        if pat.startswith("**/", i):
            rx += "(?:.*/)?"; i += 3
        elif pat.startswith("**", i):
            rx += ".*"; i += 2
        elif pat[i] == "*":
            rx += "[^/]*"; i += 1
        elif pat[i] == "?":
            rx += "[^/]"; i += 1
        else:
            rx += re.escape(pat[i]); i += 1
    return re.compile("^" + rx + "$")


def card_block(doc_text, card):
    cid = re.sub(r"^(step\s+)", "", card.strip(), flags=re.I)
    head = re.compile(r"^\*\*(?:Step\s+)?" + re.escape(cid) + r"\s*[—–-]", re.I)
    lines = doc_text.splitlines()
    for i, ln in enumerate(lines):
        if head.match(ln.strip()):
            j = i + 1
            while j < len(lines) and not re.match(r"^\s*(\*\*(Step\s|CP-|[A-Z]?\d)|#{1,4}\s)", lines[j]):
                j += 1
            return lines[i:j]
    return None


def card_files(block):
    text, grab = [], False
    for ln in block:
        s = ln.strip()
        if re.match(r"^Files\s*:", s):
            grab = True
            text.append(s.split(":", 1)[1])
            continue
        if grab:
            if re.match(r"^[A-Z][A-Za-z -]{1,20}:", s) or not s:
                break
            text.append(s)
    raw = " ".join(text)
    raw = re.sub(r"\([^)]*\)", " ", raw).replace("`", " ")
    pats, last_dir = [], ""
    for tok in re.split(r"[,;]|\s+and\s+|\s{2,}", raw):
        tok = tok.strip()
        if not tok or tok.lower() in ("none", "n/a"):
            continue
        tok = tok.split()[0]
        if "/" not in tok and last_dir:
            tok = last_dir + "/" + tok
        if "/" in tok:
            last_dir = tok.rsplit("/", 1)[0]
        pats += expand_braces(tok)
    return pats


def matches(path, rxs):
    return any(rx.match(path) for rx in rxs)


def dir_overlaps(entry, pats):
    """An ignored directory entry ('dist/') overlaps a pattern if the pattern lies under it."""
    entry = entry.rstrip("/") + "/"
    return any(p.lstrip("./").startswith(entry) for p in pats)


def short(items):
    items = list(items)
    s = ", ".join(items[:MAX_LIST])
    return s + (f" (+{len(items) - MAX_LIST} more)" if len(items) > MAX_LIST else "")


def progress_path(doc):
    m = re.match(r"(.*/)?([A-Za-z]*\d+[a-z]?)-", os.path.basename(doc))
    mx = m.group(2) if m else "M?"
    return os.path.join(os.path.dirname(doc), f"{mx}-progress.md")


def cmd_handback(a):
    fails, warns, notes = [], [], []
    try:
        doc_text = open(a.doc, encoding="utf-8").read()
    except OSError as e:
        print(f"VERDICT fail\n- cannot read doc: {e}"); return 1
    block = card_block(doc_text, a.card)
    pats = card_files(block) if block else []
    if block is None:
        warns.append(f"card {a.card} not found in {a.doc}; file checks use changed files only")
    elif not pats:
        warns.append("card has no parsable Files: line")
    rxs = [glob_re(p) for p in pats]

    base = a.base
    if not base:
        base = "HEAD~1"
        warns.append("no --base given; using HEAD~1 (pass the SHA from before the dispatch)")
    code, _ = git("rev-parse", "--verify", base + "^{commit}")
    if code:
        print(f"VERDICT fail\n- base {base} is not a commit"); return 1
    _, revs = git("rev-list", f"{base}..HEAD")
    n_commits = len(revs.split())
    _, subj = git("log", "--format=%h %s", f"{base}..HEAD")
    if n_commits == 0:
        fails.append("no commits since base")
    else:
        notes.append(f"{n_commits} commit(s): " + short(subj.strip().splitlines()))

    _, changed = git("diff", "--name-only", base, "HEAD")
    changed = [c for c in changed.splitlines() if c]
    prog = a.progress or progress_path(a.doc)
    if rxs:
        outside = [c for c in changed if not matches(c, rxs) and c not in BOOKKEEPING and c != prog
                   and c != a.doc]
        if outside:
            warns.append("changed outside the card's Files: " + short(outside))

    _, untracked = git("ls-files", "-o", "--exclude-standard")
    untracked = [u for u in untracked.splitlines() if u]
    if rxs:
        bad = [u for u in untracked if matches(u, rxs)]
        if bad:
            fails.append("new files not added: " + short(bad))
    _, ignored = git("ls-files", "-o", "-i", "--exclude-standard", "--directory")
    ignored = [i for i in ignored.splitlines() if i]
    if pats:
        bad = [i for i in ignored if matches(i.rstrip("/"), rxs) or (i.endswith("/") and dir_overlaps(i, pats))]
        if bad:
            fails.append("card files are gitignored (a clean clone won't have them): " + short(bad))
    _, status = git("status", "--porcelain")
    dirty = [ln[3:] for ln in status.splitlines() if ln and not ln.startswith("??")]
    if rxs:
        bad = [d for d in dirty if matches(d.split(" -> ")[-1], rxs)]
        if bad:
            fails.append("card files modified but not committed: " + short(bad))

    try:
        ptext = open(prog, encoding="utf-8").read()
        cid = re.sub(r"^(step\s+)", "", a.card.strip(), flags=re.I)
        heads = re.findall(r"^##\s+(?:Step\s+)?" + re.escape(cid) + r"\s+—.*$", ptext, re.M | re.I)
        if not heads:
            fails.append(f"no progress entry '## {cid} — …' in {prog}")
        else:
            h = heads[-1]
            st = re.search(r"—\s*(done|blocked|WIP|restart-done)\b", h, re.I)
            notes.append("progress: " + (st.group(1) if st else "status unreadable") + f" ({h[:90]})")
            if st and st.group(1).lower() in ("blocked", "wip"):
                warns.append(f"card handed back {st.group(1)}")
            if prog in untracked:
                fails.append(f"{prog} is not tracked")
    except OSError:
        fails.append(f"progress file {prog} missing")

    verdict = "fail" if fails else ("warn" if warns else "ok")
    print(f"VERDICT {verdict}")
    for f in fails:
        print("- FAIL " + f)
    for w in warns:
        print("- WARN " + w)
    for n in notes:
        print("- " + n)
    return 1 if fails else 0


def cmd_ci(a):
    r = subprocess.run(["gh", "run", "view", str(a.run), "--json",
                        "headSha,status,conclusion,headBranch,workflowName,url"], capture_output=True, text=True)
    if r.returncode:
        print(f"VERDICT fail\n- gh run view failed: {r.stderr.strip()[:200]}"); return 1
    d = json.loads(r.stdout)
    sha_ok = d.get("headSha", "").startswith(a.sha) or a.sha.startswith(d.get("headSha", "")[:len(a.sha)] or "x")
    fails = [] if sha_ok else [f"head SHA {d.get('headSha', '')[:10]} != {a.sha[:10]}: this run is for another commit"]
    warns = [] if d.get("status") == "completed" else [f"run not finished (status {d.get('status')})"]
    print(f"VERDICT {'fail' if fails else ('warn' if warns else 'ok')}")
    for f in fails:
        print("- FAIL " + f)
    for w in warns:
        print("- WARN " + w)
    print(f"- {d.get('workflowName')} on {d.get('headBranch')}: {d.get('status')}/{d.get('conclusion')} {d.get('url')}")
    return 1 if fails else 0


NUM = re.compile(r"(?<![\w.])-?\d+(?:\.\d+)?(?:e-?\d+)?")


def cmd_constants(a):
    text = open(a.doc, encoding="utf-8").read()
    consts = {}
    for ln in text.splitlines():
        m = re.match(r"^\|\s*(ACC-\d+)\s*\|([^|]*)\|([^|]*)\|", ln)
        if m:
            consts[m.group(1)] = (m.group(2).strip(), m.group(3).strip())
    if not consts:
        print("VERDICT warn\n- no `| ACC-n | name | value |` rows in the doc"); return 0
    _, files = git("ls-files")
    files = [f for f in files.splitlines() if f]
    if a.tests:
        rxs = [glob_re(t) for t in a.tests]
        files = [f for f in files if matches(f, rxs)]
    else:
        files = [f for f in files if re.search(r"(^|/)(tests?|spec|__tests__)/|[._-](test|spec)\.", f)]
    cited, mism = {k: 0 for k in consts}, []
    for f in files:
        try:
            lines = open(f, encoding="utf-8", errors="ignore").read().splitlines()
        except OSError:
            continue
        for i, ln in enumerate(lines, 1):
            for cid in re.findall(r"ACC-\d+", ln):
                if cid not in consts:
                    mism.append(f"{f}:{i} cites unknown {cid}")
                    continue
                cited[cid] += 1
                want = [float(x) for x in NUM.findall(consts[cid][1])]
                window = " ".join(lines[max(0, i - 2):i + 1]).replace(cid, " ")
                have = [float(x) for x in NUM.findall(window)]
                if want and not any(abs(w - h) <= 1e-9 * max(1, abs(w)) or abs(w / 100 - h) < 1e-12
                                    for w in want for h in have):
                    mism.append(f"{f}:{i} {cid} doc value {consts[cid][1]!r} not on the citing lines")
    uncited = [k for k, n in cited.items() if n == 0]
    verdict = "fail" if mism else ("warn" if uncited else "ok")
    print(f"VERDICT {verdict}")
    for m in mism[:MAX_LIST]:
        print("- FAIL " + m)
    if len(mism) > MAX_LIST:
        print(f"- FAIL (+{len(mism) - MAX_LIST} more)")
    if uncited:
        print("- WARN not cited by any test: " + short(uncited))
    print(f"- {len(consts)} constants, {len(files)} test files scanned")
    return 1 if mism else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    h = sub.add_parser("handback")
    h.add_argument("--doc", required=True)
    h.add_argument("--card", required=True)
    h.add_argument("--base", default="")
    h.add_argument("--progress", default="")
    c = sub.add_parser("ci")
    c.add_argument("--run", required=True)
    c.add_argument("--sha", required=True)
    k = sub.add_parser("constants")
    k.add_argument("--doc", required=True)
    k.add_argument("--tests", nargs="*", default=[])
    a = ap.parse_args()
    return {"handback": cmd_handback, "ci": cmd_ci, "constants": cmd_constants}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
