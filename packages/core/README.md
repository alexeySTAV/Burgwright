# @burgwright/core

The headless core of Burgwright: the versioned settlement model, seeded generation from stacked era
layers, the invariant suite and the operation registry through which every edit is validated,
previewed, applied, undone and replayed. No DOM, no Node-only APIs; runs in Node ≥ 22.18 and
evergreen browsers. ESM, TypeScript sources. GPL-3.0-or-later.

Specification: [`docs/design/M1-headless-core.md`](../../docs/design/M1-headless-core.md) (§ numbers
below refer to it; §7 and §8 are in `M1-contracts.md`). Contributor rules: [`CONTRIBUTING.md`](../../CONTRIBUTING.md).

## Generate

```ts
import { generate, serialize } from "@burgwright/core";

const r = generate({ preset: "test-hamlet", seed: "s1", params: { base: { river: true } } });
if (r.ok) process.stdout.write(serialize(r.model)); // canonical JSON, byte-identical per seed
```

`generate(input, { logger?, signal?, registries? })` returns `{ ok, model, violations }` or
`{ ok: false, refusals }` (§7.3). Presets in M1: `empty`, `test-hamlet`.

## Edit

```ts
import { openSession } from "@burgwright/core";

const s = openSession(model);
const p = s.propose([{ op: "landmark.rename", params: { id: "hamlet.0.m1", name: "St Anne" } }]);
if (p.ok) s.apply(p);   // p.changes, p.flagged, p.invalidates, p.preexisting
s.undo();               // byte-identical to before (revision only increases)
```

Operations (`listOperations()`): `settlement.rename`, `landmark.add/rename/move/remove/setProtected`,
`street.rename`, `layer.regenerate` (cascades upward, replays edits as replayed / rebound / lost),
`layer.setLocked` (§7.1.3–7.1.4). Refusals are values with codes (§7.1.2).

## I/O

`serialize(model)`, `parse(text)` (runs migrations; refuses newer schemas with `schema-too-new`),
`validate(unknown)` (structural issues as JSON pointers), `checkInvariants(model, scope?)` (§7.4–7.5),
`deriveBuildings(model, lotId)` (placeholder derivation in M1 — see `STUBS.md`).

## Determinism

`streamFor(seed, ...path)` and `hashSeed(seed, ...path)` (§7.2). Same seed + path → same sequence in any
process; streams are independent of each other's draws.

## Extending

Strategies, presets, operations, invariants and migrations are registries:
`registerStrategy`, `registerPreset`, `registerOperation`, `registerInvariant`, `registerMigration`,
or an isolated set from `createRegistries()` passed as `registries` to `generate`/`openSession`.
Everything not exported from `src/index.ts` is internal.
