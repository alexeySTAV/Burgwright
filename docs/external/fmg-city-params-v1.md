# CityParams v1 — the city hand-off contract

FMG pin: **8cc7f8e4a00fa4b2fab5a29d619b310cfcd60272** (Azgaar's Fantasy Map Generator 1.157.0)
Design doc: `fmg-artifact-design-doc.md` FR-19a–FR-19c (Amendment 4 [C5])
Implementation on the map side: `bridge/city.ts`, properties in `bridge/city.test.ts`

This file is the contract a future **city generator artifact** implements. The map artifact produces
the fragment; the city artifact consumes it. Neither calls the other, and neither reaches any
external host: the map bundle contains no link, iframe or request to `watabou.github.io` or any
other city-generator host (FR-19a).

## 1. How a hand-off travels

The map's burg editor has one **"Open city"** button. Its target is configuration, not code:

| Document | Written by | Shape |
|---|---|---|
| `meta/cityPreview` | Claude (owner) | `{ artifactUrl: string, paramsVersion: 1 }` |

`artifactUrl` must match `^https://claude\.ai/artifact/[A-Za-z0-9]+$`. Anything else is ignored with
a WARNING, and the button stays visible but disabled with the tooltip "City generator not set up
yet". There is no fallback.

With a valid configuration the button opens, in a new tab:

```
<artifactUrl> "#" <fragment>
```

The artifact platform passes **only a plain `#name`** from a link into the target page's
`location.hash` — letters, digits and hyphens; no `#key=value`, no `#/path`, no query string. So the
parameters travel **encoded inside the name**. The city artifact reads `location.hash`, strips the
leading `#`, and decodes it with the rules in §3.

Opening a link is navigation, not a request: this adds nothing to the map bundle's single network
call site (FR-20a).

## 2. The fields

Every field is one FMG's own preview link builder passed at the pin
(`Burgs.createWatabouCityLinks`, now `Burgs.getCityParams`). None is invented.

| Field | Type | From | MFCG's name for it |
|---|---|---|---|
| `seed` | string | `burg.MFCG`, else `options.map.seed + id.padStart(4, "0")` | `seed` |
| `name` | string | `burg.name` (`""` when unnamed) | `name` |
| `population` | integer | `burg.population × population.scale × urbanization.rate`, rounded | `population` |
| `size` | integer 6–100 | `minmax(ceil(2.13 × (population × scale / urbanization.density) ** 0.385), 6, 100)` | `size` |
| `coast` | boolean | `burg.port && cells.haven[cell]` — a river port inland has no coast | `coast` |
| `river` | boolean | `cells.r[cell]` | `river` |
| `farms` | boolean | the cell's biome is arable (river cells allow more biomes) | `farms` |
| `citadel` | boolean | `burg.citadel` | `citadel` |
| `urbanCastle` | boolean | `citadel && each(2)(burg.i)` | `urban_castle` |
| `hub` | boolean | `Routes.isCrossroad(cell)` | `hub` |
| `plaza` | boolean | `burg.plaza` | `plaza` |
| `temple` | boolean | `burg.temple` | `temple` |
| `walls` | boolean | `burg.walls` | `walls` |
| `shantytown` | boolean | `burg.shanty` | `shantytown` |
| `port` | boolean | `burg.port` | — (MFCG derived `coast` from it) |
| `sea` | number, optional | sea direction: `0` east, `0.5` north, `1` west, `1.5` south; absent without a coast | `sea` |

Two fields upstream sent are deliberately **absent**, because they were not information:

- `style` was the constant `"natural"`. v1 fixes it; a reader assumes it.
- `greens` was `plaza ? 1 : 0`. A reader derives it from `plaza`.

## 3. The encoding

```
fragment  ::= "city-v1" segment+
segment   ::= "-" key value
key       ::= "s" | "n" | "p" | "z" | "f" | "d"
```

and the whole fragment matches `^city-v1(-[a-z0-9]+)+$`.

| Key | Carries | Encoding |
|---|---|---|
| `s` | `seed` | lowercase base32 of the UTF-8 bytes |
| `n` | `name` | lowercase base32 of the UTF-8 bytes |
| `p` | `population` | base36 integer |
| `z` | `size` | base36 integer |
| `f` | the flags | base36 integer bitfield, §3.1 |
| `d` | `sea` | base36 integer **hundredths** (`0.75` → `4b`); omitted when `sea` is absent |

Each segment carries its own key letter, so a reader does not depend on segment order and v1 can
gain a key without moving the others. An unknown key is ignored by a v1 reader.

**base32** is RFC 4648's alphabet in lowercase with no padding: `abcdefghijklmnopqrstuvwxyz234567`.
Every character it produces is already inside `[a-z0-9]`, which is all a fragment name may hold. A
name travels as its UTF-8 bytes, so any script round-trips.

### 3.1 The flag bit order

Bit 0 is the least significant. **Appending is the only safe change inside v1.**

| Bit | Field |
|---|---|
| 0 | `coast` |
| 1 | `river` |
| 2 | `farms` |
| 3 | `citadel` |
| 4 | `urbanCastle` |
| 5 | `hub` |
| 6 | `plaza` |
| 7 | `temple` |
| 8 | `walls` |
| 9 | `shantytown` |
| 10 | `port` |

### 3.2 Invariants

1. The fragment matches `^city-v1(-[a-z0-9]+)+$`.
2. It never equals a platform-reserved name (`settings`, `sidebar`, `customize`, `upgrade`,
   `downloads`, `comment-*`). It always starts with `city-v1-`, so this holds by construction and is
   asserted anyway.
3. `decodeCityParams(encodeCityParams(p))` deep-equals `p` — asserted for every burg on the
   verification maps (§13) and as a property in `bridge/city.test.ts`.
4. The same burg on the same map always yields the same fragment.
5. Length: the encoder logs it, and warns past **512 characters**. Whether the platform truncates a
   longer name is unknown ([OQ-1]); a truncation is diagnosable from that log.

### 3.3 Example

```
city-v1-sge3dqmrxgm2dambrgi-nijzgsz3ior3wc5dfoi-p3px-zn-f12d-d23
```

decodes to seed `16827340012`, name `Brightwater`, population 4821, size 23, flags
`coast, farms, hub, plaza, walls, port` (`f12d` = 1381 = bits 0, 2, 5, 6, 8, 10), sea direction
0.75 — 64 characters in all.

## 4. Versioning

A reader that sees an unknown `city-vN` prefix shows **"made by a newer map"** and does not guess.
A reader that sees `city-v1` must accept every valid v1 fragment, including one with keys it does
not know.

The map side refuses to encode anything but v1, and refuses a `meta/cityPreview` whose
`paramsVersion` is not `1` — so a city artifact built for v2 is not fed v1 fragments by accident.

## 5. What the city artifact owes

Nothing to this bundle: the hand-off is one-way. For the record, the constraints discussed when the
decision was taken (Amendment 4 OQ-2): the open-source TownGeneratorOS is GPL-3.0 and is a 2017
snapshot without water bodies, so the city artifact is its own project with its own licensing
decision, not a port of the generator this contract replaced.
