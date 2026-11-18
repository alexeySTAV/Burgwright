#!/usr/bin/env python3
"""Token/cost report for Claude Code transcripts (main session + subagents).

Usage:
    python3 -I tools/usage_report.py ~/.claude/projects/<project>/<session-id>.jsonl \
        ~/.claude/projects/<project>/<session-id>/subagents/*.jsonl

Replaces usage_extract.py, which counted usage once per content-block line.
Claude Code writes one JSONL line per content block, and each line repeats the
message's usage, so that script over-counted. This one deduplicates by message
id. Duplicate files (same agent transcript copied into two sessions) are skipped
by content hash.

Cost is shown in API list-price dollars. It is a proxy for how fast the plan
limit drains, not your bill (Pro/Max usage is not billed per token).
"""
import hashlib
import json
import sys
from collections import Counter

# $ per million tokens: input, 5-min cache write, 1-h cache write, cache read, output
PRICES = {
    "opus":   dict(inp=4.0, cw5=5.0, cw1h=8.0, cr=0.20, out=20.0),
    "sonnet": dict(inp=2.0, cw5=2.5, cw1h=4.0, cr=0.10, out=10.0),
    "haiku":  dict(inp=0.1, cw5=0.125, cw1h=0.2, cr=0.01, out=0.5),
}
BIG_REWRITE = 100_000  # cache write this large = a context re-cached after a pause


def price_for(model):
    for k in PRICES:
        if k in (model or ""):
            return PRICES[k]
    return PRICES["opus"]


def report(path):
    msgs, order, tools = {}, [], Counter()
    compactions = 0
    with open(path, encoding="utf-8") as f:
        for raw in f:
            try:
                e = json.loads(raw)
            except ValueError:
                continue
            if e.get("type") == "system" and e.get("subtype") == "compact_boundary":
                compactions += 1
            if e.get("type") != "assistant":
                continue
            m = e.get("message") or {}
            if m.get("model") == "<synthetic>":
                continue
            mid = m.get("id")
            if mid not in msgs:
                msgs[mid] = {"u": {}, "model": m.get("model"), "ts": e.get("timestamp", "")}
                order.append(mid)
            if m.get("usage"):
                msgs[mid]["u"] = m["usage"]
            for c in m.get("content") or []:
                if isinstance(c, dict) and c.get("type") == "tool_use":
                    tools[c.get("name")] += 1
    tok, usd, ctx, rewrites = Counter(), Counter(), [], []
    for mid in order:
        u, p = msgs[mid]["u"], price_for(msgs[mid]["model"])
        cw1 = (u.get("cache_creation") or {}).get("ephemeral_1h_input_tokens", 0)
        parts = dict(
            inp=u.get("input_tokens", 0),
            cw5=u.get("cache_creation_input_tokens", 0) - cw1,
            cw1h=cw1,
            cr=u.get("cache_read_input_tokens", 0),
            out=u.get("output_tokens", 0),
        )
        for k, v in parts.items():
            tok[k] += v
            usd[k] += v * p[k] / 1e6
        ctx.append(parts["inp"] + parts["cw5"] + parts["cw1h"] + parts["cr"])
        if parts["cw5"] + parts["cw1h"] > BIG_REWRITE:
            rewrites.append((msgs[mid]["ts"][:16], parts["cw5"] + parts["cw1h"]))
    return dict(turns=len(order), tok=tok, usd=usd, ctx=ctx, rewrites=rewrites,
                tools=tools, compactions=compactions,
                models=Counter(msgs[m]["model"] for m in order))


def main(paths):
    seen, rows = set(), []
    for p in paths:
        h = hashlib.sha256(open(p, "rb").read()).hexdigest()
        if h in seen:
            print(f"skip duplicate: {p}")
            continue
        seen.add(h)
        rows.append((p, report(p)))
    total = sum(sum(r["usd"].values()) for _, r in rows) or 1
    for p, r in rows:
        c = sorted(r["ctx"]) or [0]
        cost = sum(r["usd"].values())
        print(f"\n== {p.rsplit('/', 1)[-1]}  turns={r['turns']}  models={dict(r['models'])}")
        print(f"   cost ${cost:.2f} ({100 * cost / total:.0f}% of all)  "
              + "  ".join(f"{k} {r['tok'][k] / 1e6:.2f}M=${r['usd'][k]:.2f}" for k in r["tok"]))
        print(f"   context/turn: mean {sum(c) // len(c):,}  median {c[len(c) // 2]:,}  "
              f"max {c[-1]:,}  compactions {r['compactions']}  ->  ${cost / max(r['turns'], 1):.3f}/turn")
        if r["rewrites"]:
            print(f"   re-cached contexts (> {BIG_REWRITE:,} tokens): {len(r['rewrites'])}  "
                  f"sum {sum(x[1] for x in r['rewrites']):,} tokens  e.g. {r['rewrites'][:3]}")
        print(f"   tools: {r['tools'].most_common(8)}")
    print(f"\nTOTAL ${total:.2f} (API list-price equivalent)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
