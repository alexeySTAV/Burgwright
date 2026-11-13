---
skill: design-doc-amender
applies-to: "M1-headless-core.md"
date: "2026-11-14"
caller-mode: "human"
change-count: 5
cross-cutting-count: 2
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
ready-to-apply: true
---

# M1 Headless Core — Amendment 3

Source: the M2 design (`M2-water-organic-village.md`). Its era layers live in a separate package,
`@burgwright/layers`, which keeps core free of dependencies and treats layers as plugins over a
neutral core, as roadmap §Brainstormer Notes requires. That package needs a few things from core
that are not public today. Approved together with the M2 doc ("once it's done — spawn an agent",
Alexey, 2026-11-14).

## 1. Change Set

```
[C1] PURELY-ADDITIVE — public subpath exports `@burgwright/core/geom` (the geometry kernel) and
     `@burgwright/core/math` (det.ts).
[C2] PURELY-ADDITIVE — every register* function takes an optional `reg: Registries` (default
     `defaultRegistries`).
[C3] CROSS-CUTTING / changed default — REBIND_TOLERANCE_M becomes a per-kind table.
[C4] CROSS-CUTTING / changed lifecycle — the CLI registers plugins from a static list, and detlint
     covers every package except cli.
[C5] CROSS-CUTTING / changed data contract — a strategy may refuse (expected failure), not only
     succeed or throw.
```

## 2. Patches

**§6.2, first bullet** — append:
> In addition to `index.ts`, two subpaths are public and semver-stable: `@burgwright/core/geom` (types,
> quantize, basic, predicates, `SpatialGrid`, clip) and `@burgwright/core/math` (the `det.ts`
> functions). Plugins use these instead of deep imports.

**§7.1.1 `registerOperation`, §7.3 `registerStrategy` / `registerPreset`, §7.4 `registerMigration`,
§7.5 `registerInvariant`** — each signature gains a trailing optional `reg?: Registries`, which
defaults to `defaultRegistries`.

**§8.6 Rebinding** — replace `REBIND_TOLERANCE_M` with `REBIND_TOLERANCE_M[kind]`, a table in
`ops/rebind.ts` with one entry per `EntityKind`. Invariant: each value is larger than the typical
drift of "the same" entity when lower layers change, and smaller than half the typical spacing
between neighbouring entities of that kind. Initial values [VERIFY]: lots 4, buildings 3, streetNodes
8, streetEdges 10, blocks 15, districts 40, landmarks 25, walls 20, gates 10, water 30, rail and
stations 15. M2 tunes them; its doc authorizes that edit.

**§4 row "Edit rebinding tolerance"** — "Constant `REBIND_TOLERANCE_M = 25`" becomes "Per-kind table
`REBIND_TOLERANCE_M` (§8.6)".

**§7.7 CLI** — append:
> At startup the CLI registers every plugin listed in `packages/cli/src/plugins.ts`, a static array
> of `(reg: Registries) => void`. The array is empty in M1. A plugin milestone adds its entry.

**§3 FR-13** — the path scope "in `packages/core/src`" becomes "in `packages/*/src` except
`packages/cli/src`". `det.ts` is still the only file allowed transcendental `Math` calls. A plugin
imports them from `@burgwright/core/math`.

**§7.3 LayerOutput** — add an alternative return shape:
> `generate(ctx)` returns either a `LayerOutput` or `{ refuse: { message: string } }`. A refusal is
> an expected failure: the strategy could not satisfy its parameters, for example a requested
> confluence that cannot be placed after deterministic retries. `generate()` then returns
> `{ ok:false, refusals:[{ code:"strategy-failed", message:"<strategy id>: <message>" }] }`, and
> `layer.regenerate` is refused with the same refusal. Throwing remains a programmer error
> (`StrategyError`).

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.2 public API rule | UPDATE | patched (C1) |
| §5 Platform rule (no Node APIs in core/src) | UNAFFECTED | the subpaths export existing browser-safe modules |
| register* signatures | UPDATE | patched (C2); existing callers keep working through the default |
| §8.6, §4 rebind row | UPDATE | patched (C3) |
| rebind tests | UPDATE | implementation: run the replay tests per kind; the existing hamlet tests must still pass with the new values |
| CLI `presets` / `ops` listings | UNAFFECTED | they read the registry, which now also holds plugin entries |
| FR-13 detlint scope | UPDATE | patched (C4); its Go fixtures gain a case for a plugin package |
| `bwtool provenance` | UNAFFECTED | it already scans every `packages/` file |
| §7.3 generate result / §7.1.4 regenerate (C5) | UPDATE | both map a strategy refusal to `strategy-failed`, naming the strategy; regenerate leaves the session untouched |
| CLI `generate` exit codes (C5) | UNAFFECTED | a refusal already exits 3 |

## 4. Contradiction Check

The C4 detlint scope and the C1 math subpath fit together: plugins get trig from `core/math`, and
detlint forbids calling `Math.sin` directly anywhere outside det.ts. No conflict.

## 5. Invariant Ledger

| Value | Invariant | Supplied | Verify? |
|---|---|---|---|
| `REBIND_TOLERANCE_M[kind]` | larger than the typical same-entity drift, smaller than half the same-kind neighbour spacing | table above | [VERIFY] in M2 |

## 6. Open Questions

None.
