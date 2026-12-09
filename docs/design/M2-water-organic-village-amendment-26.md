---
skill: design-doc-amender
applies-to: "M2-water-organic-village.md"
date: "2026-12-09"
caller-mode: "human"
change-count: 1
cross-cutting-count: 1
contradictions-found: 1
contradictions-resolved: 1
open-questions-count: 0
reissue-count: 1
downstream-docs-count: 0
ready-to-apply: true
status: folded
---
<!-- approved by Alexey 2026-12-09 (chose "Rich-slot mix" for the merchant gate) -->

# M2 Amendment 26: merchants and inns from a rich-slot mix

Input: Step 31a (4a3bf0e) measured merchants 0.17–1.25% and inns 0.3–0.7% of town households
(§13 Wealth: 3–8%, 1.5–5%) under Amendment 25's gate (top 10% of the town's W) with the spec
rank table. Cause: with `LV_RING_V` 0.6 the W peak lies on rank-2 frontage just off the main street,
where the table's merchant weight is 4. Alexey 2026-12-09: rich-slot mix.

## 1. Change Set

[B1] symptom: merchants and inns ~10× below §13 Wealth.
     → wrong decision: §6.5.5 gates merchant/inn by W but leaves the draw to the rank table, whose
       merchant/inn weights assume rich slots are rank 1.
     → [C1] CROSS-CUTTING / changed data contract — a slot is *rich* when it is rank 1–2 and its w is
       in the top `RICH_SLOT_PCT` (10%) of W over rank 1–2 frontage samples; a rich slot draws from
       the rich mix, every other slot from the rank table with merchant and inn weights 0.

## 2. Patches

#### [C1] Rich-slot mix

**§6.5.5 — Households, merchant gate**
Replace:
> - `merchant` and `inn` only on slots with w ≥ `W_merchant`, the 90th percentile of W over the
>   town's frontage samples (§6.5.1 step 8; W per sample from the field, no noise) [Amendment 25;
>   was the absolute `WEALTH_MERCHANT`, which stays for lots without a `household` tag, §6.6];

With:
> - **Rich slots** [Amendment 26; replaces Amendment 25's gate]. `W_merchant` is the
>   (1 − `RICH_SLOT_PCT`) quantile (`RICH_SLOT_PCT` 0.10 [VERIFY]) of W over the rank 1–2 frontage
>   samples (§6.5.1 step 8; W per sample from the field, no noise). A rank 1–2 slot with
>   w ≥ `W_merchant` is rich and draws its household from the **rich mix**: merchant 55, inn 30,
>   shop-house 15 [VERIFY]. Every other slot draws from the rank table below with merchant and inn
>   weights set to 0. Wharf plots keep the wharf mix (§6.6), ungated. `WEALTH_MERCHANT` stays for
>   lots without a `household` tag (§6.6). Invariant (§13 Wealth): merchants 3–8%, inns 1.5–5% of
>   town households; tune `RICH_SLOT_PCT` (0.06–0.15) and the rich mix, never the rank table;
>   expected shares ≈ (rank 1–2 share of household slots) × `RICH_SLOT_PCT` × mix weight.

**§6.5.5 — weights note**
Replace:
>   14 / inn 8 are retired. If the §13 shares miss, tune `W_merchant`'s percentile (0.85–0.95), not
>   the table.)

With:
>   14 / inn 8 are retired. Merchant and inn columns apply only through the rich mix (above,
>   Amendment 26); in the table they read as 0.)

## 3. Impact Table

| Consumer | Disposition | New text or reason |
|---|---|---|
| §6.5.5 merchant gate | UPDATE | patch [C1] |
| §6.5.5 weights note | UPDATE | patch [C1] |
| §6.5.5 rank table | UNAFFECTED | kept as written; merchant/inn columns are superseded by the note |
| §6.5.5 corner ×2 for inns and shop houses | UNAFFECTED | applies in both the rich mix and the table |
| §6.5.5 smithy near gates | UNAFFECTED | table only |
| §6.5.5 Planned wide plots, fallback ≤ 20% | UNAFFECTED | still applies to merchant/inn draws |
| §6.5.5 courtyard aim `W_courtyard` (P98 of all samples) | UNAFFECTED | a rich merchant slot still checks it; P98 of all samples ≥ `W_merchant` |
| §6.6 Wharf mix | UNAFFECTED | stated explicitly as ungated |
| §6.6 untagged merchant/courtyard (`WEALTH_MERCHANT`) | UNAFFECTED | untagged lots only |
| §13 Wealth shares, courtyard ≥ 1 | UNAFFECTED | same invariants |
| tuning.ts `W_MERCHANT_PCT` | UPDATE | replaced by `RICH_SLOT_PCT` and `RICH_MIX` (card 31a3) |
| Card 31a2 | UNAFFECTED | A residual only |

## 4. Contradiction Check

Paired: rich slots (rank 1–2 only) ↔ wharf plots (rank 1–2 per FR-36, wharf mix)
  Side A: a rich rank 1–2 slot draws from the rich mix.
  Side B: a wharf plot draws from the wharf mix.
  Verdict: CONFLICT on a rich wharf slot. Resolution: the wharf mix wins on quay frontage (stated in
  the patch: "Wharf plots keep the wharf mix, ungated").

Value coherence: `W_courtyard` is P98 over all samples; rank 1–2 frontage holds the top of W, so
P98 of all ≥ P90 of rank 1–2 in practice; a courtyard slot is always rich. If not, the courtyard
aim simply never fires on a non-rich slot (it applies only to merchant draws). Consistent.

## 5. Invariant Ledger

| Value | Invariant | Supplied number | Verify? |
|---|---|---|---|
| `RICH_SLOT_PCT` | merchants 3–8%, inns 1.5–5% | 0.10 (tune 0.06–0.15) | [VERIFY] 31a3 |
| rich mix | merchant ≈ 5%, inn ≈ 3% of households (RESEARCH §3) | merchant 55, inn 30, shop-house 15 | [VERIFY] 31a3 |

## 6. Re-issue List

| Card | Kind | Implemented already? | Covers |
|---|---|---|---|
| Step 31a3 — Rich-slot mix | NEW (DELTA of 31a) | 31a gate, 4a3bf0e | [C1] |

31b's dependency moves from 31a2 to 31a3.

**Step 31a3 — Merchants and inns from the rich-slot mix.**  model: sonnet · parallel-ok: no · depends: Step 31a2 · Amendments 25, 26
Goal: rich rank 1–2 slots draw from the rich mix; merchants 3–8% and inns 1.5–5% of town households.
Read: §6.5.5 (Rich slots, rank table, Planned wide plots); §6.6 (Wharf mix); §13 (Wealth)
Files: packages/layers/src/tuning.ts, src/shared/landfirst/plots.ts (`frontageThresholds`), src/shared/households.ts, src/shared/town.ts (where 31a put the gate), test/wealth.test.ts, test/culture.test.ts (pins)
Do:
- `W_merchant` = quantile over rank 1–2 samples; rich mix draw; merchant/inn 0 in the table; wharf mix untouched.
- Tune `RICH_SLOT_PCT` (0.06–0.15) and the mix if shares miss; report the numbers.
- Make the merchant/inn/courtyard asserts in wealth.test hard (town, walled-town, port-town; city command handed back).
Done-check: typecheck rc 0; detlint rc 0; wealth town, walled-town s0–s2 green on merchant/inn shares with numbers (gap, deciles, merchant %, inn %) reported; culture re-pin.
Out of scope: gap and deciles (report only; 31b's widths may move them); A residual (31a2).

## 7. Downstream Contracts

None — M3a C10 restates §6.5.8 only; the gate lives in §6.5.5, which no downstream doc restates.

## 8. Open Questions

None.
