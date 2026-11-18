---
skill: design-doc-amender
applies-to: "M1-headless-core.md"
date: "2026-11-18"
caller-mode: "human"
change-count: 2
cross-cutting-count: 1
contradictions-found: 0
contradictions-resolved: 0
open-questions-count: 0
ready-to-apply: true
---

# M1 Headless Core — Amendment 4

Sources: the M2 CP-M2a report. Alexey approved C1 on 2026-11-18. C2 is a defect fix.

## 1. Change Set

```
[C1] CROSS-CUTTING / changed data contract — GenerateInput gains an optional per-layer era override.
[C2] PURELY-ADDITIVE (defect fix) — test.hamlet's lots must lie inside their blocks; it currently
     breaks the rule that M2 checks as INV-L2.
```

## 2. Patches

**§7.3 GenerateInput**
Replace:
> `interface GenerateInput { preset: string; seed: string; params?: { [layerId: string]: Json };
>                           name?: string; frame?: Rect }`

With:
> `interface GenerateInput { preset: string; seed: string; params?: { [layerId: string]: Json };
>                           name?: string; frame?: Rect;
>                           era?: { [layerId: string]: { from: number; to?: number } } }`
>
> `era` overrides the preset's `era` for the named layers. The bounds are those of `Layer.era` in
> §8.3 (calendar years 1000..1950, with `to` ≥ `from`). An unknown layer id or an out-of-range value
> is an `invalid-params` refusal. Strategies read it from `ctx.layer.era`.

**§4 row "Building derivation"** — mark it resolved: "Resolved in M2: derive/ implements row houses,
detached houses and farmsteads (M2 doc §6.6); the placeholder is removed."

**test.hamlet (C2)** — every lot's polygon lies inside its block. No contract text changes; the
existing hamlet tests gain an INV-L2-equivalent assertion inside core's tests.

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §7.3 GenerateInput | UPDATE | patched |
| §8.3 Layer.era | UNAFFECTED | the field and its bounds are unchanged; it can now be set per request |
| `layer.regenerate` params | UNAFFECTED | era is not a regenerate param; a regenerate keeps the layer's stored era |
| CLI `generate` | UPDATE | implementation: `--params` already takes a file. `--era <file.json>` maps to `GenerateInput.era`. |
| determinism | UNAFFECTED | era is input. Same input gives the same output, and the default era is unchanged. |
| M2 FR-39 (downstream) | UPDATE | the planner passes `SettlementRequest.era` through `GenerateInput.era`; notify M2 |
| test.hamlet golden hash (C2) | UPDATE | it may change once; record it |

## 4. Contradiction Check

No paired contracts touched.

## 5. Invariant Ledger

No tunable values touched.

## 6. Open Questions

None.
