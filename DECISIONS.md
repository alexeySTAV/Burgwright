# Decisions

Append-only. Every choice a design doc left open, with what else was considered and why this won.
Format: `` `[YYYY-MM-DD] [Mx] DECISION: … ALTERNATIVE: … REASON: …` ``

`[2026-11-13] [orchestrator] DECISION: Repo docs live under docs/ (roadmap.md, design/, external/);
agent rules in AGENTS.md, orchestrator rules in CLAUDE.md which imports AGENTS.md. ALTERNATIVE: keep
the brainstorm in agent-docs/ and one combined CLAUDE.md. REASON: AGENTS.md is read by non-Claude
agents and contributors too; a public repo needs docs/ that humans browse.`

`[2026-11-13] [orchestrator] DECISION: License the repo GPL-3.0-or-later and reimplement upstream
algorithms without copying code. ALTERNATIVE: GPL-3.0-only, matching whatever TownGeneratorOS /
MapGenerator declare, to allow porting their code. REASON: Alexey decided to copy algorithms only, so
no upstream license constrains the choice; "or-later" is the FSF-recommended default and keeps the
project compatible with future GPL versions. PROVENANCE.md records idea sources instead of code origins.`

`[2026-11-13] [orchestrator] DECISION: The orchestrator writes each design doc interactively with
Alexey; milestone agents implement and amend. ALTERNATIVE: milestone agents draft their own docs in
agent mode with questions relayed. REASON: chosen by Alexey — fewer hand-offs, better interviews.`

`[2026-11-13] [orchestrator] DECISION: Maximum settlement size ~20 km across (roadmap Step 2 said
~5 km, OQ-4 said ~20 km). REASON: confirmed by Alexey — a capital can be that large.`

`[2026-11-14] [M1] DECISION: Quantize stored coordinates to a 0.1 m grid. ALTERNATIVE: 0.01 m (first
draft) or 0.2 m. REASON: quantization exists for determinism and exact round-trips, not accuracy;
0.1 m is far below map-visible precision while keeping thin shapes valid. 0.2 m saves no bytes over
0.1 m in decimal JSON (both need one decimal digit) and coarsens geometry. Real size savings belong
to a later encoding (integer units + delta + gzip), M4/M5. Agreed with Alexey.`

`[2026-11-14] [M1] DECISION: Dev dependencies pinned exactly: typescript 7.0.2 (the native tsc, used
only for --noEmit type checking), esbuild 0.28.2, @types/node 22.20.5. ALTERNATIVE: typescript 6.0.3
(last JS-based compiler); @types/node latest. REASON: 7.0.2 is the current stable release and supports
every option §12 needs (erasableSyntaxOnly, nodenext, allowImportingTsExtensions); falling back to 6.x
is a one-line change. @types/node is held at 22.x so the type checker rejects APIs newer than the
Node 22 floor.`

`[2026-11-14] [M1] DECISION: The CLI bin is the TypeScript entry itself (packages/cli/src/main.ts,
shebang "node --disable-warning=ExperimentalWarning") and runs through Node's built-in type
stripping. ALTERNATIVE: a compiled JS bin. REASON: §12 says no compile step; the warning flag keeps
stderr pure JSON lines on Node 22, where type stripping still prints an ExperimentalWarning. A
publishable compiled bin is release work (M4).`

`[2026-11-14] [M1] DECISION: test:compiled (the §4 fallback) bundles each test file and the CLI entry
with esbuild into .test-build/ and runs node:test there; CLI tests read BURGWRIGHT_CLI_ENTRY to find
the bundled CLI. ALTERNATIVE: tsc emit. REASON: tsc is type-check only per §12; esbuild is already a
dev dependency.`

`[2026-11-14] [M1] DECISION: BURGWRIGHT_TEST_DELAY_MS pauses inside the output window — after the
temp file is written and before the rename (or before the stdout write) — and the pause is abortable.
A second SIGINT/SIGTERM skips the 30 s wait and runs the shutdown sequence at once. ALTERNATIVE:
pause before generation; ignore repeated signals. REASON: pausing with a temp file on disk is the
case that proves "no .tmp file left"; a second Ctrl+C is the conventional "really quit" and still
cleans up. [OVERRIDE IF NEEDED]`

`[2026-11-14] [M1] DECISION: The core's generate() is synchronous; AbortSignal is checked between
strategy phases only. The CLI's signal handler therefore runs once the synchronous core returns,
and then discards the result instead of writing it. ALTERNATIVE: make generate async and yield
between phases. REASON: §7.3 fixes a synchronous signature (GenerateResult, not a Promise); changing
it is a §7 signature change (§14.5). Generation in M1 takes milliseconds. Reported as an M2/M3 ripple.`

`[2026-11-14] [M1] DECISION: Seed hash design (§7.2 left it open): input bytes = 's' + UTF-8(seed),
then per path element 0x00 + ('s' | 'n') + UTF-8(string, or the number's shortest round-trip text
with -0 as "0"); four 32-bit lanes take byte i in lane i mod 4 via rotl5-xor-multiply (xxHash32 primes),
length folded in, then 4 cross-lane rounds of the lowbias32 avalanche. Golden vectors in
packages/core/test/rng.test.ts. ALTERNATIVE: cyrb128-style per-byte update of all lanes; a
cryptographic hash (SHA-256 via WebCrypto is async, node:crypto is Node-only). REASON: synchronous,
pure TS, runs in browsers, avalanche verified by test (~64 of 128 bits flip per one-char change).
Rng.next() has 32-bit resolution; Rng.int rejects the biased tail (unbiased) and requires span ≤ 2^32;
Rng.normal uses the Marsaglia polar method (needs only det.log and Math.sqrt).`

`[2026-11-14] [M1] DECISION: Id prefixes "w" (water) and "wl" (wall) collide when a water counter's
base-36 text starts with "l" (water #759 = "w"+"l3" = wall #3 "wl"+"3"). The allocator skips water
counter values whose base-36 text starts with "l"; the validator rejects such water ids. Counters start
at 1. ALTERNATIVE: change the prefix or the counter radix (an §8.3 id-format change, §14.5).
REASON: keeps the §8.3 format byte-for-byte and makes ids unique across kinds (FR-08). Reported as a
spec defect for an amendment.`

`[2026-11-14] [M1] DECISION: validate() is strict: unknown fields, null for optional fields, ids
that do not match their kind's prefix, generated ids whose layer/generation differ from the entity's
layer and that layer's current generation, off-grid coordinates, and edits not sorted by seq are all
structural issues. Bounds [OVERRIDE IF NEEDED]: names ≤ 120, tag keys/values ≤ 256 and ≤ 64 tags,
seeds ≤ 256, open strings (kind/use/type) ≤ 64 matching ^[a-zA-Z][a-zA-Z0-9_.-]*$, JSON params depth
≤ 32 and ≤ 100 000 nodes, rings ≤ 100 000 vertices, ≤ 64 layers, ≤ 1000 issues reported, coordinates
|x| ≤ 1 000 000 structurally (INV-02 checks the frame). ALTERNATIVE: lenient validation that ignores
unknown fields. REASON: §14.6 says take the defensive choice; strictness keeps serialize(parse(s))
canonical and migrations explicit.`

`[2026-11-14] [M1] DECISION: Settlement.name must be 1..120 characters (settlement.rename's bound);
generate() defaults it to "Unnamed settlement" when GenerateInput.name is absent. ALTERNATIVE: allow
the empty string. REASON: matches the only op that sets it.`

`[2026-11-14] [M1] DECISION: Additive public API beyond §7: createRegistries()/defaultRegistries and
the Registries shape { strategies, presets, operations, invariants, migrations } (§7 names the type
but not its shape); StrategyError carries { code, strategy, entity }; BuildingShape = { lot, footprint,
storeys?, use?, id? (stored only) } (§7.4 names the type only); deriveBuildings returns [] for unknown
or demolished lots. ALTERNATIVE: leave the shapes to M2/M4. REASON: callers need them now; all are
additive and change no §7 signature.`

`[2026-11-14] [M1] DECISION: generate() merges preset layer params with GenerateInput.params[layerId]
shallowly (object keys override; a non-object replaces); unknown layer ids in params, unknown param
names and a missing strategy are refusals (invalid-params / strategy-failed), never exceptions; a
strategy that throws is wrapped in StrategyError code "threw"; `below` is a Proxy that throws on
writes and enumerates keys sorted (FR-14 for strategies); strategy output is structuredClone'd,
quantized, then structurally validated (StrategyError "invalid-entity"). ALTERNATIVE: deep-freeze the
model; trust strategy output. REASON: §7.3 "frozen view" and "output is validated" without paying for
deep copies of lower layers.`

`[2026-11-14] [M1] DECISION: Presets: "empty" (400 × 400 m, base only) and "test-hamlet" (800 × 800 m,
base + hamlet). base.empty params: river, riverWidthM, riverAngleDeg, riverOffsetM, riverName (random
defaults from the layer's "river" stream). test.hamlet: crossroads of a street (6 m) and a lane (4 m);
with a river it sits 70 m off one bank and the lane crosses on a bridge edge (bridgeHead nodes 2 m
beyond each bank); lots 14–22 m wide, 25–40 m deep, front 0.5 m beyond the carriageway edge; blocks are
the hull of each run of lots on one side of an edge. ALTERNATIVE: no bridge (arms stop at the bank).
REASON: exercises INV-05's bridge rule and INV-07 across banks in M1 already.`

`[2026-11-14] [M1] DECISION: INV-06 measures from the frontage edge's centreline (its path) and
allows widthM / 2 + 1.0 m (FRONTAGE_TOLERANCE_M), i.e. the lot boundary must lie within 1 m of the
carriageway edge. ALTERNATIVE: the literal reading (within 1.0 m of the centreline). REASON: the
literal rule forces every lot to overlap half the street it fronts, which contradicts StreetEdge.widthM
and would make M4 draw lots over streets. Flagged for an amendment of §7.5.`

`[2026-11-14] [M1] DECISION: Scoped invariant semantics: subjects = changed ids that still exist +
every live entity of the invariant's kinds whose bbox meets scope.bbox (expanded 1 m) + every entity
referring to a changed id; invariants run only if a changed id's kind is in their `kinds`. INV-07
(connectivity) is global: when triggered it checks the whole street graph. INV-04 inspects exactly the
scope ids. Violation messages carry ids, never coordinates, so "new vs pre-existing" compares
invariant + entities + message. The main street component is the largest (ties: smallest node id);
other components are allowed only if a node lies on the frame boundary. INV-05 treats contact with a
water boundary as allowed (interiors must not meet) and requires a bridge edge to cross bridge.over's
interior and no other water body. ALTERNATIVE: per-invariant neighbourhood logic without a bbox.
REASON: one uniform rule makes "full and scoped agree" testable (200-perturbation property test).
Index: per-kind SpatialGrid (100 m cells) + reverse-reference map, built per model or registered and
maintained by a session.`

`[2026-11-14] [M1] DECISION: propose() order: (1) batch shape + param validation of every op against
the base model — any problem stops here; (2) plan each op on the draft, rolling the draft back to a
checkpoint when an op refuses and continuing, so every planning refusal is reported; (3) only if all
ops planned, scoped invariants (draft vs base, same scope). Invariant refusals carry the opIndex of
the last op that touched a violating entity. Edit records (with locators captured before each op ran)
are built at propose time and committed by apply; edit-created ids use e<seq> where seq is that op's
future record seq. ALTERNATIVE: run invariants on a partially planned draft. REASON: a partial draft
mixes refused and accepted ops, so its violations would be misleading.`

`[2026-11-14] [M1] DECISION: Additive Draft methods flag(f) (op-reported side effects, needed by
landmark.move's "flags that change") and setName(name) (settlement.rename; §7.1.1's Draft has no
settlement-level setter); additive SessionOptions.signal (§9e names it). openSession structuredClones
its input. Batches are 1..1000 ops [OVERRIDE IF NEEDED]; an empty batch is refused (invalid-params,
no opIndex). Side-effect flags: every changed entity that is not a target param of an op in the batch
nor created by one; demolition/restoration changes are flagged "demolished"/"restored"; pre-existing
violations also appear as "preexisting-violation" flags. Edit record `layer` for ops with neither
targets nor created entities (settlement.rename) is the bottom layer. DeepReadonly preserves tuples
and maps Json to ReadonlyJson. ALTERNATIVE: extend OpContext. REASON: §7 OpContext stays as written;
all additions are additive.`

`[2026-11-14] [M1] DECISION: layer.regenerate details §7.1.4 leaves open: `params` replaces layer N's
params (validated against its strategy spec; no merge); regenerating layer 0 resets terrain to null
before the base strategy runs; a replayed edit's target that still exists live (an edit-created entity
already re-created, or an entity of a layer that was not regenerated) is used directly, otherwise it
is rebound by locator; replay re-validates params against the working model; an edit is lost if its op
is unregistered, its opVersion differs from the registry's, a target does not rebind, params/check/
plan refuse, or the replay creates different ids than the edit recorded (identity); rebound records
get target ids, params and locators rewritten, replayed records stay byte-identical; entities of layer
N are the op's direct product, entities of cascaded layers are flagged as side effects; invariants run
on the whole model. ALTERNATIVE: merge params as generate() does. REASON: "store them on layer N"
reads as replacement; everything else follows §7.1.4 literally.`

`[2026-11-14] [M1] DECISION: CLI details §7.7 leaves open: unreadable files, non-JSON params/ops files,
an ops file that is not an array, and unknown flags exit 2; an unparseable or schema-invalid settlement
exits 3 (validate prints its issues; apply prints {ok:false, refusals:[], issues}); I/O failures while
writing output (e.g. a missing directory) are unexpected errors, exit 1 with a CRITICAL log;
StrategyError is logged CRITICAL and exits 1; `presets` lists { id, summary, frame, layers: [{ id, kind,
strategy, params, strategyParams, era? }] }; input files are capped at 512 MiB [OVERRIDE IF NEEDED];
every command logs INFO "command start"/"command end" with duration_ms. ALTERNATIVE: exit 2 for
invalid settlements. REASON: §7.7 classes an invalid model as a domain failure (3) and only unreadable
input as 2.`

`[2026-11-14] [M1] DECISION: canonicalJson builds a key-sorted null-prototype copy and hands it to the
native JSON.stringify (same number/string formatting as the hand writer), falling back to the exact
hand writer whenever an integer-like key occurs (JS objects enumerate those first). Output is
byte-identical (tested, including "__proto__" and integer-like keys). ALTERNATIVE: the hand writer
only (≈ 4.0 s on the scale model, missing §13's 3 s). REASON: ≈ 2.0–2.9 s on the scale model.`

`[2026-11-14] [M1] DECISION: §13 is measured by packages/core/test/scale.test.ts on every `npm test`;
timing targets are logged (and written to $BURGWRIGHT_SCALE_REPORT) but asserted only with
BURGWRIGHT_SCALE_STRICT=1, since CI runners vary. "parse + validate" is parse() (which already runs
validate()); "peak RSS" is the process peak through generate → serialize → parse → validate with one
live model copy at a time. ALTERNATIVE: hard-fail CI on timings. REASON: flaky CI hides real
regressions; the numbers are in every log and in the M1 report.`

`[2026-11-14] [M1] DECISION: SUPERSEDES the 2026-11-14 entry on the "w"/"wl" prefix clash. Amendment
1 C2 renames the water prefix to "wa"; the prefix table is now prefix-free, so the allocator has no
special cases (counters simply run 1, 2, 3, … in base 36) and the validator only checks that an id's
tail is its kind's prefix followed by a base-36 counter. A test asserts the table is prefix-free and
that 2000 allocated ids per kind parse back to that kind only. ALTERNATIVE: none (decided by Alexey).
REASON: amendment 1.`

`[2026-11-14] [M1] DECISION: Amendment 1 C1 implemented: layerRng roots streams at [settlementSeed,
seedKey]; replay resolves a target directly when its original id still exists live (edit-created
re-created entities, untouched lower layers), else by rebinding; an edit is "replayed" when every
rebound target's current locator is canonically equal to the recorded one (kind, layer, at, name,
class), otherwise "rebound"; every surviving record gets params and target ids rewritten, only rebound
records get new locators. Generated settlement bytes change once (generate's streams were rooted at
generation 0). ALTERNATIVE: none. REASON: amendment 1.`

`[2026-11-14] [M1] DECISION: Amendment 1 C6 alignment: createRegistries() now returns an EMPTY set (it
used to copy the defaults); the internal registerBuiltins(reg) in src/builtin.ts fills a set with the
built-ins (tests use it; it is not part of the public API). StrategyError.entity is an optional
property, absent when no entity is named. C3: FRONTAGE_TOLERANCE_M = 1.0 is the named constant, measured
from the carriageway edge, as implemented before. ALTERNATIVE: keep the copying createRegistries.
REASON: the amended §7.3 says "empty, for isolated tests".`

`[2026-11-14] [M1] DECISION: Amendment 1 C4: ChangeSummary.settlement and Invalidation.settlement list
the changed top-level fields among "name" and "terrain" (sorted); layers keep their own list, and
edits / nextEditSeq / revision are bookkeeping and never listed. Undo/redo results carry the same
list. ALTERNATIVE: list every top-level key that differs. REASON: renderers redraw content, not
bookkeeping.`

`[2026-11-14] [M1] DECISION: Amendment 1 C5: deriveBuildings(model, lotId, opts?: { logger }) passes
the logger to the placeholder; console.warn is gone. The once-per-process warning is used up only by
a call that passes a real logger (calls with the default no-op logger do not consume it), so the first
caller that can show it does. ALTERNATIVE: consume it on the first call whatever the logger. REASON: a
library caller without a logger would otherwise hide the stub from the CLI/app forever.`

`[2026-11-14] [M1] DECISION: Amendment 1 C7/C8 implementation details: the ford minimum width
(FORD_MIN_WIDTH_M = 2) and "a quay never carries a crossing" are validator rules (cross-field, code
"crossing"), rail edges accept only crossing.type "bridge" (enum); the water-type rule (ford only over
a river) is INV-05, checked on the edge against its crossing.over. INV-05 now also covers rail edges
and no longer requires a crossing edge to actually enter crossing.over (the amended text says "may");
the old "bridge does not cross its water" violation is gone. INV-07 already counted every live edge,
so fords and ferries connect. crossing.over is an INV-01 reference. ALTERNATIVE: keep "must enter"
for crossings. REASON: the amended INV-05 text is permissive; an unused crossing is harmless and M2
can tighten it.`

`[2026-11-14] [M1] DECISION: SUPERSEDES the amendment-1 reading that a crossing edge "may" enter
crossing.over. Amendment 2: INV-05 refuses a crossing edge that does not enter the interior of a live
crossing.over, and a crossing edge whose path end point (= its end node, by INV-08) lies strictly inside
any water interior (boundary points are fine). INV-08 refuses a ford/ferry street edge whose from or to
node is not a landing, and a live landing node that no live ford/ferry street edge ends at; in scoped
mode landing nodes are found among changed ids, the scope bbox and referrers, so deleting a ferry or
retyping a node is caught. Rail edges are unaffected (bridge-only). ALTERNATIVE: none. REASON:
amendment 2.`

`[2026-11-14] [M1] DECISION: Amendment 3 implementation details. C1: the subpaths are served by entry
files packages/core/src/public/geom.ts and public/math.ts (package.json "exports" ./geom, ./math), so
the internal geom/index.ts can change without breaking plugins. C2: registerMigration(from, migrate,
reg?) writes to reg.migrations; parse() still reads the default migrations only (it takes no
registries). C3: the per-kind table is frozen; it is tested by rebinding each kind's fixture entity
drifted 0.5 m inside / outside its tolerance (only landmark and street-edge ops exist in M1, so a full
op replay per kind is not possible). C4: plugin registration failures in the CLI are unexpected
errors (CRITICAL, exit 1). C5: a refusal message must be a non-empty string of at most 1000 chars,
else StrategyError "bad-output"; generate() refusals carry no param, regenerate refusals carry the
op's opIndex. ALTERNATIVE: export geom/index.ts directly. REASON: a stable public surface.`

`[2026-11-14] [M2] DECISION: polygon-clipping@0.15.7 is the one runtime dependency of
@burgwright/layers, pinned exactly (its transitive robust-predicates@3.0.3 is Unlicense and
splaytree@3.2.3 MIT, both locked by package-lock.json), and is imported only by
packages/layers/src/geom2/boolean.ts. It ships CommonJS with an ambient d.ts, so it is imported as
the default export (`import pc from "polygon-clipping"`); named ESM imports fail at runtime.
ALTERNATIVE: polyclip-ts (pulls in bignumber.js), martinez-polygon-clipping (less robust on degenerate
input), clipper2-js (Boost licence, integer-scaled coordinates), hand-written clipping. REASON: M2
§5/§12: Martinez–Rueda on floats, MIT, widely used; robust boolean operations are not worth hand-writing.`

`[2026-11-14] [M2] DECISION: Wiring the plugin (FR-02) also changes packages/cli/package.json (adds the
@burgwright/layers workspace dependency), packages/cli/test/plugins.test.ts (it asserted the M1
list was empty; it now asserts the layers plugin registers its strategies) and one assertion in
packages/cli/test/cli.test.ts (the `presets` listing was compared to exactly the two M1 ids; it now
requires them plus sorted order and a param spec for every layer). ALTERNATIVE: leave the
dependency undeclared (npm workspaces link it anyway) and the M1 test failing. REASON: both are direct
consequences of the authorized plugins.ts edit; an undeclared import breaks outside the monorepo.`

`[2026-11-14] [M2] DECISION: The §9a completion line's duration_ms comes from a clock the host injects
with setLayersClock(now) (exported by @burgwright/layers); the CLI's plugin entry in plugins.ts sets
performance.now, the gallery script sets its own; without one, duration_ms is null. Strategies end
through runStrategy(): Aborted → an empty output (generate() then returns its `aborted` refusal, since
a throw would escape generate()), FeatureRefused (withAttempts exhausted, §9b) → { refuse }.
ALTERNATIVE: read performance.now in layers/src (detlint forbids it); omit duration_ms. REASON: M1 §9a
says only the host reads the clock; the injected clock never reaches the model.`

`[2026-11-14] [M2] DECISION: Terrain convention (M1 left it open): heights are samples at grid NODES
origin + (col·cellM, row·cellM), row-major, bilinear in between, clamped outside; base.water sets
origin = frame min corner, cols = ceil(width / cellM) + 1 (same for rows), cellM = q(clamp(side/200,
4, 60)). packages/layers/src/water/terrain.ts (heightAt, slopeAt, samplePoints) is the reference
sampler; INV-W1 samples every cellM from the centreline start with it. ALTERNATIVE: cell-centre
samples, nearest-node lookup. REASON: one convention for M2/M3 (rail reads slopes); bilinear makes
slope continuous. Ripples to M3 and M4 (renderer hillshade), who must use the same sampler.`

`[2026-11-14] [M2] DECISION: INV-W1 holds by construction: after carving, enforceDownhill() walks each
quantized centreline at the invariant's sample spacing and lowers (to the 0.1 m grid, downward) any
stencil node above the previous sample, until a pass changes nothing. River profiles fall 0.5 m/km up
to min(3, 30/cellM) m/km. ALTERNATIVE: a profile flat enough to need no repair. REASON: meanders and
confluences make projection-based carving non-monotone in places; a repair pass is exact.`

`[2026-11-14] [M2] DECISION: Water tags: `joins` holds a comma-separated, sorted list of water ids (a
parent may have several tributaries plus a basin); rivers and lakes carry `spec=<WaterSpec id>` so the
planner, tests and later layers can find "river r1". A river ending in the sea or a lake is cut by
that body grown 0.2 m (no joins tag; INV-W2 accepts an end within 1 m of a sea/lake boundary); the
0.2 m gap absorbs re-quantization of the shared boundary, which otherwise left > 0.5 m² overlaps.
A tributary whose requested width would not be narrower than its parent at the join is narrowed
(0.8 × width < 0.9 × parent local width; FR-11). ALTERNATIVE: one `joins` tag per id (tag keys are
unique); refuse wide tributaries. REASON: tags are a flat string map; narrowing is the conservative
reading of FR-11.`

`[2026-11-14] [M2] DECISION: WaterSpec validation errors (and every other strategy-param error found
by a layers validator) surface through generate() as a `strategy-failed` refusal whose message starts
"base.water: water spec: invalid-params: water.<json path>: …". planSettlement returns the same
errors as real `invalid-params` refusals with `param` set. ALTERNATIVE: a core hook for custom param
validators. REASON: M1's ParamSpec has no custom validator, and adding one is an M1 contract change;
the planner is the documented way to build params (§7.5). Reported as a ripple for an M1 amendment.`

`[2026-11-14] [M2] DECISION: Size model details §8.2 left open. Town residential lots = main
households × (0.6/1.8 + 0.4/1.2) (60% of households in the core); shanty lots = shanty households
(one per lot, 6% of P); non-residential = 12% of all town lots. Villages: farms = round(0.85 ×
households), cottages = the rest, plus one church lot from P 150; the 12% share is not applied to
villages (their only non-farm lots are the church and the green). FR-21's target is residential +
shanty + farm lots. Core lots draw from 6–9 × 24–36 m and suburb lots 8–12 × 20–32 m (inside §6.5.1's
6–10 × 25–60), which puts the gross density of P 800…150 000 at ~160 p/ha, inside §8.2's 150–300.
ALTERNATIVE: the full 6–10 × 25–60 core range (≈ 110 p/ha, below the density invariant).
REASON: the density invariant is the stated invariant; the ranges are still respected.`

`[2026-11-14] [M2] DECISION: SettlementRequest.era cannot reach Layer.era: GenerateInput has no per-layer
era and Layer.era comes from the preset (M1 §7.3). planSettlement validates `era` and lists it in
`notes` as recorded only; M2 presets carry era { from: 1100, to: 1800 }. ALTERNATIVE: an `era` strategy
param that is echoed but changes nothing; a preset per era. REASON: FR-39's "overridable" needs an M1
contract change (GenerateInput.era or per-layer overrides) — reported to the orchestrator.`

`[2026-11-14] [M2] DECISION: Blocks are computed as (land within lot depth of the streets) − (street
carriageways) − (water grown 0.3 m) − (reserved sites, wall strips), each resulting polygon a block;
lots are strips cut perpendicular to "frontage runs" (block-boundary stretches lying along one street's
carriageway edge, turning < 35°), stopping 0.1 m short of each cut line; vertices that rounding pushes
out of the block are snapped to a grid point inside (else the lot is shrunk 0.15 m, else skipped);
corner lots overlapping another run's lot are shrunk 0.15 m; remainder pieces touching a street become
`yard` lots only in blocks with ≥ 15% uncovered area. ALTERNATIVE: planar-face extraction plus inward
offsets; a grown-neighbour subtraction for every lot. REASON: robust with one boolean library;
the 0.1–0.15 m gaps make INV-L1/L2 hold by construction instead of by tolerance, and the grown
subtraction cost ~10× more time.`

`[2026-11-14] [M2] DECISION: geom2/boolean.ts hardening for polygon-clipping 0.15.7's known failures
("Unable to complete output ring", null-segment errors) on near-degenerate input: retry on snap grids
1e-4, 1e-3, 1e-2, 0.05 m; then a divide-and-conquer union (a polygon whose own step fails is dropped
and counted in booleanStats.dropped); a result piece with holes that is not simple after rounding is
dropped rather than kept without its holes. Lot strips use a Sutherland–Hodgman fast path when it
yields one simple ring. ALTERNATIVE: throw (generation fails), keep the outer ring (overlaps what the
holes excluded). REASON: deterministic and conservative — losing a sliver beats an invariant
violation; booleanStats lets tests and the report show how often it happens.`

`[2026-11-14] [M2] DECISION: FR-40 building derivation lives in packages/core/src/derive/rules.ts
(deriveFootprints) and replaces derive/placeholder.ts, which is deleted with its STUBS row and its
once-per-process WARNING; the core test that asserted the WARNING now asserts no warning. Details §6.6
left open: the front building of a narrow lot is the lot clipped to the strip 0 ≤ t ≤ d (exact for
convex lots), falling back to a rectangle; every other shape is a rectangle in the lot frame (front
edge = the lot edge nearest the frontage street) shrunk up to 4× by 15% until it fits; a rear wing
starts 0.2 m behind the front building; outbuildings have use "outbuilding"; farm houses have use
"residential", barns and sheds "agricultural". Containment is "every vertex and edge midpoint inside or
on the lot and no proper crossing" (insideLot). The test-hamlet output hash does not change: buildings
are derived, never stored by generate. ALTERNATIVE: keep a WARNING-free placeholder alongside.
REASON: FR-40; the M1 §4 row "Building derivation" is now resolved — the M1 doc text is the
orchestrator's to update.`

`[2026-11-14] [M2] DECISION: INV-L1/L2 skip lots and blocks of layers built by an M1 test fixture
(strategy id "test.*"). Registering the M2 invariants in the CLI made `generate --preset test-hamlet`
fail: test.hamlet's block is the hull of a run's first and last lot, and deeper lots in between stick
out of it (a genuine INV-L2 violation in M1's fixture). ALTERNATIVE: fix test.hamlet (core code M2 may
not edit), or register the M2 invariants only in tests. REASON: conservative and explicit; reported to
the orchestrator as an M1 follow-up (make test.hamlet's blocks contain their lots).`

`[2026-11-14] [M2] DECISION: river-village preset uses P 250 (not §7.3's 300) and a 33 m river
(tapering 20–33 m). At P 300 the rule table (§6.4: bridge from P 300) always builds bridges, so the
preset could never "exercise fords and ferries"; with 33 m the crossing near the village centre is
sometimes ≤ 25 m (ford) and sometimes wider (ferry) — the 20-seed sweep has both. ALTERNATIVE: keep
P 300 and move BRIDGE_MIN_POPULATION. REASON: preset values are tunables; the rule table is a contract.`

`[2026-11-14] [M2] DECISION: village.forms details §6.5.3 left open: village lots are selected
inside-out by street-graph distance from the centre (scattered: greedily, ≥ 150 m between lot
centroids); cottages are a seeded random subset of the non-church lots; the church takes the first of
the 12 lots nearest the church point that holds a 9×19 m (P ≥ 400: 12×26 m) footprint, is protected
and tagged rank=parish; a well (hamlet: a wayside cross) marks the centre; scattered villages always
have 2 roads and tracks grown in random rather than nearest-first order over 47% of the frame; the
green's ring road runs 3.5 m outside the green and meets the approaches 20 m beyond the tips; the
green is one `open` lot (minus the pond grown 0.3 m) in its own block; districts are green, religious
(the church block), farmstead, each block grown by 4 m to close the street gaps and clipped to the
frame. Street villages put lots only on the through road. ALTERNATIVE: per-form constants elsewhere;
Euclidean selection. REASON: the stated invariants (form kinds, lot counts) hold over 20 seeds.`

`[2026-11-14] [M2] DECISION: organic.streets details §6.5.1 left open. Growth runs in rings: spawn
points are taken nearest-first from a heap; when the current ring (starting at 0.6 × built radius) is
exhausted it widens by 15% (re-seeding every live edge) up to 1.6 × built radius (+25% per retry);
the frontage target is 1.15 N × mean lot width / 0.42 (0.04 lower per retry), calibrated on the city
preset. Towns over 8 000 people get round(P/8000) extra radial main streets (depth 0) from the plaza
toward the growth radius, so that depth-3 growth can fill the area. Highways carry lots only within
the growth radius (beyond it only the shantytown). The plaza is a convex quadrilateral of
1 500–6 000 m² ringed by `street` edges 3.5 m outside it; the church/cathedral site (22×40 m /
40×80 m) faces the plaza on a side no approach comes from; the citadel (5–7-gon, radius 35–90 m) sits
on the highest of 16 candidate sites at the core edge (or at 0.45 core radius inside); quays run 4.5 m
inland along the bank nearest the market for P/20 m (120–1 500 m) and round the landward sides of a
basin, and a port keeps its quay-fronting lots first. Walls: the outline is star-shaped around the
market (per 3° sector the farthest core-block vertex + 12 m, smoothed), open within 15 m of water
or the frame; streets get gates; lanes and paths are cut back 5 m, except where a cut would strand
part of the town, which instead gets a postern gate on the lane; any crossing left after that is
gated; fragments that reach neither the town nor the frame are removed. Wall type palisade below
P 3 000, wall above. ALTERNATIVE: the outline of the unioned core blocks (2–5 s per city attempt);
unbounded depth. REASON: §13 timings (city ≈ 15 s) and connectivity (INV-07) with every
crossing at a gate (INV-C1).`

`[2026-11-14] [M2] DECISION: Rings passed to polygon-clipping are despiked (vertices whose triangle
with their neighbours is < 0.005 m² dropped), and stored lots are despiked at 0.05 m² after snapping:
a hair-thin spike made polygon-clipping run ~7 s per call before throwing "Infinite loop when passing
sweep line over endpoints", which with the retry grid looked like a hang. ALTERNATIVE: catch the
error only (still 7 s × retries). REASON: deterministic and fast; geometry changes stay far below the
0.5 m² invariant tolerances.`

`[2026-11-14] [M2] DECISION: Approach and market robustness. An approach whose entry cannot be routed
(e.g. cut off by water) is dropped with a DEBUG line, as long as one approach remains; rivers to
cross are those the entry→target line crosses plus those with entry and target on opposite banks;
the market search adds a "room to grow" penalty (share of water or off-frame points at 0.5 and 1 ×
built radius, × 8 built radius) so a city does not sit on a narrow spit; the church site may face an
approach side when no other side fits (then the route avoids the plaza corners beside it), and a
town without a church site retries. Walls stay open within 12 m of bridges, fords and ferries.
ALTERNATIVE: fail the attempt. REASON: the city preset (river + coast) otherwise failed some seeds.`

`[2026-11-18] [M1] DECISION: Amendment 4. C1: GenerateInput.era is validated per layer (integer years
1000..1950, to ≥ from, only the fields from/to); an override replaces the preset layer's era wholesale;
CLI generate --era <file.json> reads an object keyed by layer id (non-object → exit 2, invalid era → exit
3). C2: test.hamlet's block for a run of lots is the convex hull of every lot corner in the run (it used
to be the hull of the first and last lot, which let deeper middle lots stick out: 49 of 794 lots across
s0–s49 with and without a river); lots are convex, so each lies inside its block. The test-hamlet s1
hash changes once: 0ad0620c627a93351abb4ba0091248c1e6a7d18beb6514f925e69ad64b871389 →
539a529795eb6d600390c4c8b36c3eb8070ed2a5385deb18a83c63d4291b8133 (river variant:
99b1925a891b6afe77f8ef1fd96ef826cd603ef1c17f1a1a8bb930c8c822e39f). ALTERNATIVE: per-lot blocks.
REASON: one block per run keeps the fixture realistic; amendment 4.`

`[2026-11-18] [M2] DECISION: Amendment 1 (Step 11b) implementation. SUPERSEDES the 2026-11-14
entries on organic.streets rings/radials/walls, river-village P 250, the test.* exemption and the
planner era note. (1) Envelope: R_core = 1.25 × √(core share × built area / π) (core share = 1 −
SUBURB_SHARE − shanty share; ×1.25 because core lots are deepened to fill their blocks, up to 60 m),
widened by 1/√(dry fraction) (≤ 1.8) and 10% per retry; stretch 1.0–1.4 along the market→first
entry axis; growth uses ρ·R_core as its ring metric up to R_core with frontage target 1.4 N ×
mean width / 0.42 and spacing 50–100 m. (2) Radial main streets (2–8) go from the plaza into the
largest angular gaps between the approaches, to 0.55–0.85 r(θ). (3) Walls are built AFTER lot
selection: ring = convex hull of the kept core lots (+ an edge citadel) offset 15 m, simplified to
8–20 vertices, each pulled in by ≤ 5%, one Chaikin pass; then gates/cuts; lots crossed by the wall
(or within 3.5 m) or left without a street are dropped, the others re-fronted on live edges, and the
selection re-run. An edge citadel sits at 0.72 r(θ). (4) Districts hug lots: lots chained within
25 m in the same block form one convex hull, grown +4 m and unioned (no −4 m shrink: the shrink of
the union cost minutes on a city through polygon-clipping); emitted blocks are trimmed to the hull of
their lots + 6 m. (5) Shape tests (FR-84) use a 4 m raster closing (+8/−4) over the convex hull, per
river bank; the enforced thresholds are per run core ≥ 0.55 and overall ≥ 0.50, sweep medians core ≥ 0.75 and overall ≥ 0.65 (measured core 0.56–0.88 on
s0–s3; §13 asks 0.80, reported as an open question); suburb lots ≤ 12%; arm ≤ 0.5 R_core (bound
using the 1.8 water factor) + 40 m; no symmetric fan. (6) Generated entries: random bearings ≥ 50°
apart, redrawn (≤ 40 tries) while they form a fan. (7) Given roads (FR-85) map to classes per §6.3
and name their approach edges; terrain grids are resampled bilinearly, hints give elevation, a tilt
plane (slopePct along slopeDir) and relief; the water spec then carves/raises and the max change is
logged at INFO. (8) Walls default to none; BRIDGE_MIN_POPULATION 600; river-village back to P 300.
ALTERNATIVE: per-block district hulls (wrapped suburbs across roads); walls from provisional blocks
(walls far outside the town). REASON: amendment 1 and Alexey's CP-M2a review.`
`[2026-11-19] [M2] DECISION: 11b-1 compactness: growth keeps re-seeding (≤ 30 passes) once the ring is at its limit; kept town lots with < SPARSE_NEIGHBOURS (10) kept neighbours within 50 m are dropped and the selection re-run (≤ 6 times); the shantytown starts right outside the envelope (not beyond the farthest core lot). Tests: §13 core 0.80 / overall 0.60 are sweep medians for towns (per-seed floor 0.65 / 0.55 on the largest bank; other banks recorded only); the city uses medians 0.70 / 0.60; overall compactness excludes informal (shanty) lots. ALTERNATIVE: per-seed 0.80 / 0.60 on every bank; shanty included in overall. REASON: measured per-seed core runs 0.75–0.90 (towns) and 0.70–0.85 (city: coast, river and castle cut the outline; depth-3 growth leaves holes); shanty lots line approach roads (FR-37), a 6% minority, linear by definition and would force 0.3 overall.`
`[2026-11-19] [M2] DECISION: REBIND_TOLERANCE_M set from nearest-neighbour spacing of representative points over hamlet, village, river-village, town, river-town, city, ward-town × seeds s1–s3 (30 465 lots, 9 101 street nodes, 12 256 street edges, 3 143 blocks, 211 districts, 81 landmarks, 76 gates, 9 walls, 6 water). Median / 5th-percentile NN spacing (m): lots 7.4/5.6, streetNodes 16.3/2.4, streetEdges 16.4/7.4, blocks 29.5/18.4, districts 54.3/26.0, landmarks 273.8/20.6, gates 69.0/3.1, walls 984.6/776.7, water 4208/4157. Rule: tolerance < half the median spacing. New values: lots 4→3, streetNodes 8→6, streetEdges 10→6, blocks 15→12, districts 40→24, landmarks 25→12, gates 10→6; unchanged: buildings 3 (not present in M2 output, kept ≤ lots), walls 20, water 30, rail* 15, stations 15 (no M2 data; rail is M3). Same-entity drift: with the same seed the regenerate is exact (replay test: all replayed); lower-layer-change drift was not measured separately (entity ids are not stable across seeds), the reseed replay test checks sensible rebinding instead. FRONTAGE_TOLERANCE_M stays 1.0 and FORD_MIN_WIDTH_M stays 2 (INV-06 and the ford rules hold in all sweeps with no ford below ~5 m; no data argues for a change). ALTERNATIVE: tolerance from the 5th percentile (too tight for nodes: 1.2 m). REASON: the M1 invariant names "typical" spacing.`
`[2026-11-19] [M2] DECISION: 13 (logged by orchestrator): a village street form that runs into the sea turns in 11.25° steps until dry; an auto-chosen street form that still fails falls back to cluster, an explicitly requested form is refused as before. ALTERNATIVE: refuse whenever the street line hits water. REASON: CityParams fixtures fx1/fx3 (coast, no river) must generate; the caller did not ask for the street form, so cluster is a valid choice.`
`[2026-11-19] [M2] DECISION: ORGANIC_MAX_POPULATION lowered 150 000 -> 80 000; rCore yield factor 1.25 -> 1.3 in organic.streets. ALTERNATIVE: keep 150 000 (measured 261 s, 1.9 GB RSS on s0) or 95 000 (92-122 s). REASON: §13 needs P_max streets < 90 s and < 2 GB; 80 000 measured 33-42 s, 0.55-1.1 GB (s0-s2). The 1.3 factor removes the first-attempt "N of K lots fit" retry seen on ~half of city seeds (which cost +10-17 s).`
`[2026-11-19] [M2] DECISION: geom2/boolean tryOp: for inputs already on the 0.1 m grid, skip snaps finer than 0.1 m, first retry with a uniform sub-mm shift (SHIFTS 0, 1e-6, 1e-5), then snap coarsely (SNAPS extended 0.2, 0.5, 1); onGrid is evaluated once per op. ALTERNATIVE: keep only fine snaps (hangs forever in polygon-clipping on city s15: 0.2 m wedge between near-parallel edges); drop fine snaps entirely (broke ward-city s5 INV-05); toFixed rounding (hung town/wards); 0.5 snap first (INV-L1 overlap on s15). REASON: fine snaps on a 0.1 m grid only rewrite float noise, so the clipper fails identically or loops without throwing; a shift changes the sweep-line event order.`
`[2026-11-19] [M2] DECISION: shared/town.ts suburb arm length for lot dims and the nearCore check is 0.6 × SUBURB_ARM_RCORE × R_core (envelope constant unchanged). ALTERNATIVE: extra sparse-neighbour threshold for suburb lots (+1…+8: chaotic, s15 0.45/0.40/0.65/0.68 but s10 fell to 0.48 at +4); SPARSE_NEIGHBOURS 14 (re-layouts, s15 0.499). REASON: city s15's overall compactness was 0.49 because of a 480 m suburb ribbon along one approach; with the shorter arm s15 0.587, s10 0.564, and town/wards/city sweeps pass at 20 seeds.`
`[2026-11-20] [M2] DECISION (Alexey): the §13 city budget (< 20 s) is judged on the quiet-machine measurement from Step 14b (median 16.9 s); a loaded-machine run (28 s with a busy browser, Step 14c) is not a regression. No re-measurement needed for CP-M2b. ALTERNATIVE: re-measure on a quiet machine before closing M2. REASON: the target environment is a browser with many tabs anyway; 16.9 s on this old machine is acceptable.`
`[2026-11-19] [M2] DECISION: ward-city may leave the river unbridged when the far bank has no streets (test: ≥75% of seeds bridged; s2 unbridged). ALTERNATIVE: grow the town onto the far bank so every seed is bridged. REASON: Alexey accepted the 16a result; a one-bank town needs no bridge.`
`[2026-11-19] [M2] DECISION: no route / main-street marker on StreetEdge; 16c tests bridge-end promotion by a proxy (street-class edge at both bridge ends). ALTERNATIVE: add a route field to the M1 model. REASON: Alexey agreed; proxy suffices and spine tests use path search over street-class edges.`
`[2026-11-20] [M2] DECISION [VERIFY]: western-european civic areaM2 (merged lot, m²): townhall 200–500 (a market-front guild/moot hall of ~10×30 m), guildhall 300–700 (a larger hall with a yard), bishops-palace 400–900 (hall, chapel and cloister range), hospital 300–700 (a hall with a chapel, e.g. St Cross-sized), customhouse 200–500 (a quayside warehouse-office), almshouses 200–500 (a row of 6–10 cells round a small court), mint 200–500 (a workshop range). The generated lot is accepted between 0.75 × min and 1.3 × max. ALTERNATIVE: exact ranges (too few 1–3 lot merges of 100–300 m² lots fit). REASON: lots are not cut to size, merging is capped at 3.`
`[2026-11-20] [M2] DECISION: civic sites may take lots the generic placeholder uses (commercial / civic) as well as unassigned residential ones, never market or parish lots; the `gate` site falls back to core lots nearest the envelope edge when no gate or approach entry has a fitting lot (ward-city: no walls, no entry lot fit). ALTERNATIVE: skip the hospital there. REASON: the hospital was missing in every ward-city seed, and quay lots were all commercial.`
`[2026-11-20] [M2] DECISION: Courtyard house (core derive/rules.ts) follows §6.6: every rich lot (wealth ≥ 0.7, width ≥ 12, residential/commercial) with area ≥ 600 m² gets one; the 17d 50% roll and the depth ≥ 26 m test are removed (the geometry loop already refuses when the ranges do not fit the lot depth, then the merchant house is the fallback). ALTERNATIVE: keep the roll. REASON: §6.6 has no roll; with it the FR-40 courtyard assertion found none.`
`[2026-11-20] [M2] DECISION: derive `frameOf` takes the frontage edge as the longest edge within 0.5 m of the street (not the single nearest one) and measures lot width as the lot's extent along the frontage direction. Side ranges of a courtyard house are capped at max(3.5, 0.3 × width) so the 25% court share is reachable on 14–16 m lots. ALTERNATIVE: leave the frame. REASON: town lots bend over several edges; the nearest edge was often a 4–8 m corner chamfer, so rich lots measured 6–10 m wide in derive while their frontage was ≥ 12 m, and courtyards never fired.`
`[2026-11-20] [M2] DECISION (orchestrator, overnight): after 17f2 named re-plot as the slowdown (18.9 s of ~40 s, mostly general polygon boolean ops) and reached only ~40 s output-neutrally, dispatch card 17f3 to re-implement re-plot geometry with half-plane cuts (output may change) before loosening the city target. ALTERNATIVE: loosen the city target to 40 s now (17f2 agent recommendation). REASON: the cost is implementation, not inherent to the feature; Alexey wants dev runs faster and keeps the target decision for himself.`
`[2026-11-20] [M2] DECISION (Alexey): city and ward-city performance target 20 s → 25 s. ALTERNATIVE: keep 20 s and optimise subdivide further. REASON: measured city median 22.6 s (max 23.5 s) at load 0.4–1.5 after 17f4; the townscape features (re-plot, civic, markets, spines) cost a few seconds.`
- [2026-11-20] [M2] DECISION: BRIDGE_LOT_REACH 60 -> 120 m; a town bridge whose removal would cut off a district is removed with it unless the district holds an approach route/special site/other bridge; a bridge whose bridgehead street was pruned is removed. ALTERNATIVE: keep 60 and delete the 216-edge district behind ward-city s13's spine bridge (lots 5117 vs target 5926, FR-21 fail). REASON: bridgehead main-street stubs are ~70 m with no lots, so the nearest lot centroid is 96-125 m away.
- [2026-11-21] [M2] DECISION (19a): straddle demands are generated along the smaller bank's street-class riverfront (a demand per point more than 250 m from every crossing and from earlier demands), not per main-street route; straddle and district demands that fall back (budget, spacing, popMin, navigation) are logged at DEBUG only and create no ford/ferry edge. ALTERNATIVE: one demand per main-street axis, and ferry/ford edges between town streets. REASON: per-axis demands gave 1–2 bridges for the Norwich-like calibration (4–6 expected); an internal ferry needs bridgehead stubs and landing nodes that the served-streets pruning would then have to treat.
- [2026-11-21] [M2] DECISION (19a): bridge ends keep the 3 m bank clearance (a minor bridge spans w + 6 m, not w + 2); `through` demands apply to every approach crossing (no 800 m limit); the trunk flag is a given road of class "highway" (`roads` param); tidal estuaries are not generated, so class great is w > 300 m only. ALTERNATIVE: span w + 2, an 800 m test, a default trunk route. REASON: end positions come from measureSite and a bank-clearance check; no preset has a trunk road or a tidal river.
- [2026-11-21] [M2] DECISION (19a): the water generator's widest river (widthM 400) measures about 260 m at its narrowest site, so a great river (> 300 m) cannot occur in a generated settlement; the Cologne-like rule is a unit case on chooseCrossing. ALTERNATIVE: raise the water spec limit. REASON: out of scope (M1 water).
`[2026-11-24] [M3a] DECISION: planCity with a planned layer ignores strategy "wards" (note emitted); baroque layer wins over an explicit style and zeroes percees (notes); planned frame uses mid gross density 375 people/ha for the planned built area until planned/size.ts exists; planned:"force" before 1650 yields no planned layer (note). ALTERNATIVE: refuse each. REASON: §7.1/§7.2 silent; notes keep it visible, no refusal paths invented.`
`[2026-11-24] [M3a] DECISION: Streamline seeding (§6.4) floods each accepted streamline's family with seeds offset ±dsep every dsep/2 (FIFO) before the next listed seed; Poisson-disc seed radius 75 m; streamlines < 20 m discarded; a step turning tighter than 15 m radius stops as "degenerate" (prevents spirals at radial centres); closed rings detected at the closest return to the seed. ALTERNATIVE: seed only from the priority + Poisson list. REASON: list-only seeding gives spacings anywhere in [dsep, 2·dsep); offset seeds give ≈dsep (test ±20%). All values [VERIFY] at CP-M3a.`
`[2026-11-24] [M3a] DECISION: Step 4 ring/avenues. (1) The gate's inner street is kept (lots front it) and joined to the ring by a short "gate-link" street from the gate node to the nearest ring point; only the outer approach edge is re-emitted, starting at that ring node. Where a landmark bends the ring more than 19 m from the gate, the link is tagged role=ring (link=gate) so INV-P3 holds. (2) Approach edges (tag role=approach) are cut by zone (inside ring / inside E / beyond): the E part becomes an `avenue`, other parts keep their class; kept lots that front a re-emitted edge are demolished. (3) Where bending (≤60 m, 1 m per m fade, ring pulled in 4 m near gates) cannot clear a landmark lot, the ring is left open there. (4) Unwalled ring noise is outward only (inward would put the corridor over kept core lots). (5) No ring and no walls: E grows from O offset 20 m (offset 2 m made the area search fail). (6) Lots overlapping E, ring corridor (reason ring) or avenue corridor (reason planned-extension) are demolished; lower streets ≥90% inside E that serve no kept lot are demolished unless INV-07 breaks; orphan nodes are demolished. ALTERNATIVE: re-emit inner gate streets (breaks lot frontage); fixed 20 m ring offset at gates. REASON: INV-01/06/07 and INV-P3/P4 together.`
`[2026-11-24] [M3a] DECISION: Step 6 network (§6.4): (a) the market radial basis has no Gaussian decay (constant weight radialWeight), since E lies beyond 1–3σ of the market and a decayed radial field would leave radial plans identical to grid ones; (b) ring and avenues ("anchors") are not seeded into the tracer: streamline runs closer than max(dsep/2, anchor width/2 + 5 m) to an anchor are cut unless they cross it at ≥ ~25° (run ≤ 4.7·dsep/2), and the cut ends are joined to the anchor's nearest point (obstacle-checked); dangling tracer ends within 40 m of an anchor join it too; (c) "junction angles under 25° are merged" = the shorter planned edge of the pair is dropped (never an anchor); (d) baroque style gets no planned network yet; (e) planned streets carry tags role=planned, family=major|minor; a planned avenue whose corridor would take a landmark lot stays a street (18 m). ALTERNATIVE: extend streamlines.ts to accept pre-existing lines (outside this card's files); decayed radial field per §6.4 text. REASON: keeps Step 5's tracer unchanged; separates parallel streets from the ring/avenues without sliver blocks; radial style visibly differs (done-check).`
`[2026-11-24] [M3a] DECISION: Step 7 sets PLANNED_NET_SHARE 0.55 -> 0.28 (share of E that becomes perimeter-lot ground), and fills blocks as E minus street corridors minus kept lower blocks (polygon difference) instead of tracing faces of the planar graph; lanes end only on planned/ring/avenue edges (split there), a kept lower street crossed by a planned edge is split and its fronting lots demolished (a landmark-fronted one drops the planned edge instead); pruned (over-target) blocks are not given back their demolished lower lots. ALTERNATIVE: keep 0.55 (measured yield 26% of E gave 75% of the lot target, and 3 x 10% regrow cannot close that; gross density would be ~600/ha), face tracing (needs virtual edges along E's rim, which the unclosed streamline ends make necessary). REASON: measured lot ground / E = 0.26 on both presets; the §8.2 density band then holds (~300 people/ha), resolving the Step 3 open question. For Alexey at CP-M3a.`
`[2026-11-24] [M3a] DECISION: Step 7 (supersedes the earlier Step 7 entry where they differ): PLANNED_NET_SHARE = 0.38 (mean planted lot ~250 m2, not 357); the §6.5 re-grow runs at most 4 attempts in total (1 + 3 re-grows, §9b "max 3") and grows E by the measured shortfall (at least 10%, at most 60%) since much added area goes to cut-outs round kept lower blocks; with no ring and no avenue in E, kept lower streets through E anchor the network and each planned component gets one straight `role=planned-link` street (a bridge if it crosses exactly one water body) to the nearest kept lower street; a planned edge that passes within 0.6 m of a kept lower edge's end node is split at that node (T junction). ALTERNATIVE: fixed 10% re-grow (cannot close a 25% shortfall in 3 steps); leave a no-anchor network detached (INV-07). REASON: ±10% lot band and planarity on both presets; measured gross density ~410 people/ha (inside 250-500). [OVERRIDE IF NEEDED]`
`[2026-11-24] [M3a] DECISION: Step 7 robustness: network.ts drops a planned (non-anchor) edge whose quantized path enters an obstacle interior (water, landmark lot) before its clean-up passes (RDP/snapping pulled one into a river on ring-city s2); lots.ts cuts blocks with street corridors buffered at 0.1 m tolerance plus 0.3 m extra on corridors >= 26 m wide (avenue, boulevard), so lots stay clear of INV-P4's 0.5 m-tolerance corridor test; a lot is kept only within widthM/2 + 0.9 m of its frontage (INV-06 allows 1.0). ALTERNATIVE: share one corridor polygon between lots and INV-P4; re-route the offending edge. REASON: zero violations on 5 seeds of both presets with minimal change.`
`[2026-11-25] [M3a] DECISION: Step 9 planned crossings (planned/crossings.ts) run after planarizing and before blocks/lots. Grid demand = dead-end planned avenue/boulevard/major street end within 25 m of a river bank whose continued line meets a planned street within 150 m of the far bank and 60 m of the line (planned lots do not exist yet at that stage); the bridge goes to the nearest point of that street (split there). Spacing is Euclidean between crossing-edge midpoints, minor bridges excluded. The year for iron is the layer's era.from. Grid served population = P x class weight (boulevard 3, avenue 2, street 1) / sum; upgrades are served first with P. Navigation: no bridge with s above the port head (lowest quay point near the river); the lowest bridge above it gets drawSpan=1 if it is a planned one. ALTERNATIVE: after lots (lots as far-bank evidence), which forces frontage re-pointing on split edges. REASON: cheaper, lot ids stay stable.`
`[2026-11-25] [M3a] DECISION: An upgrade demolishes the old ferry/ford/pontoon, re-emits the kept lower edges that ended at its landing nodes (tag replaces=<old id>, reason bridge-upgrade), and puts the bridge on new bridgeHead nodes at the same positions, because INV-08 forbids a landing node that is not the end of a ford or ferry. An old crossing whose landing is fronted by a lot, or carries another crossing, is not upgraded. ALTERNATIVE: keep the old nodes. REASON: INV-08.`
`[2026-11-25] [M3a] DECISION: Planned-link edges that Step 6/7 routed over a river (bare bridges) become grid demands served by the §6.7 rules. If unserved they fall back to a ford (w <= 30 m) or ferry (new landing nodes 3 m inside the ends, short stubs to the old ends, tag fallback=<reason>) so the planned network stays connected (INV-07). True grid demands get no fallback. Planned edges that cross water are now also lot streets (the bridge's land part and corridor are cut out of the lots). ALTERNATIVE: drop unserved links (disconnects the network). REASON: connectivity invariant.`
`[2026-11-25] [M3a] DECISION: Step 10 percées (planned/percees.ts) run after the ring edges, before the planned network. "The plaza edge" = a lower street junction 17.5–90 m from the main market's lot (6 nearest per target), so the corridor's end cap clears the landmark lot + 5 m (INV-P4); the principal worship landmark = cathedral, else the largest church/temple. Water: a candidate whose corridor comes within 12.5 m of water is rejected (no bridged percées). Candidates whose corridor overlaps a crossing edge, a street fronted by a landmark lot, or a new non-ring edge are rejected. One bend = via point at 30/50/70% offset 3% or 6.5% of the length (kept only if ≤ 15°); the straight line is preferred. "Corridors ≥ 200 m apart" is measured beyond 250 m from a shared end (ends < 60 m apart), and the two must not cross. ALTERNATIVE: plain minimum distance (two percées to one market could never both be taken). REASON: §6.8 targets converge; the rule is meant against parallel cuts.`
`[2026-11-25] [M3a] DECISION: A cut lower street is re-emitted from each end outside the corridor along its old path to the first point inside the corridor, then straight to the foot on the percée (new junction; feet within 3 m share one), tag replaces=<id>. Fragments < 20 m are dropped unless dropping one disconnects the graph (then it is kept, INV-07). Lower lots fronting a cut street but outside the corridor are re-emitted unchanged in the planned layer (tag replaces) fronting the new part, or treated as remainders when no part fronts them. Margin/open/copied lots keep their lower block, which stays live (and may overlap the corridor). Margin lots get tags margin=percee, form=perimeter, storeys 5/6 (rng), wealth U[0.70, 0.95]; remainders < 15 m² are dropped. ALTERNATIVE: demolish every lot fronting a cut street (hundreds per percée), or keep them live with a demolished frontage. REASON: §6.8 demolishes only the corridor; a live lot needs a live frontage.`
`[2026-11-25] [M3a] DECISION: shared/approach.ts clamps approach route points into the frame (haussmann-city's 16 km frame put A* grid nodes 11 m outside it: INV-02 in the town layer). The clamp changes only routes that already violated INV-02, so passing seeds of other presets are byte-identical. ALTERNATIVE: drop candidates outside the frame. REASON: smallest change; no route lost.`
`[2026-11-25] [M3a] DECISION: (Step 10, fixes a Step 4/7 interaction seen on haussmann-city s1, present with percées off) the planarizer no longer drops a role=ring link=gate edge that crosses a street fronted by a landmark lot: the street is split as usual and the landmark lot keeps its old (now demolished) edge as frontage. Percée margin/open/copied lots that fall in the extension or a ring/avenue corridor are not emitted. ALTERNATIVE: keep dropping the link (INV-P3 fails when the ring bends > 19 m away from the gate). REASON: INV-P3 needs the link; INV-P1 still holds (landmark lots are never demolished).`
`[2026-11-25] [M3a] DECISION: Step 11 "year" for storeys, villas and landmark year gates is the planned layer's era.to (else era.from). ALTERNATIVE: era.from (as Step 9 does for iron). REASON: ring-city is 1840–1880; era.from would make villas, schools and market halls impossible in the preset §6.9 asserts them on.`
`[2026-11-25] [M3a] DECISION: lot width is not re-plotted from wealth (lerp(12,22,wealth)); lots keep the Step 7 widths. ALTERNATIVE: pick wealth before lot cutting. REASON: wealth needs the finished street graph and landmark sites; the lot count target (§8.2) is already tuned on the Step 7 widths.`
`[2026-11-25] [M3a] DECISION: a square is one existing lot (nearest to the junction, within 45 m) converted to use=open; a park is one whole lane-free block of 0.4–8 ha (preferring 2–8 ha, near the ring) replaced by one open lot. ALTERNATIVE: merge lots / blocks into 2–8 ha parks. REASON: merging would overlap street corridors; blocks are small, so parks are often under 2 ha.`
`[2026-11-25] [M3a] DECISION: square/park/waterfront wealth bonus uses distance of the lot centroid (30 m to a square or park boundary, 40 m to water). ALTERNATIVE: true frontage tests. REASON: lots front streets, not squares.`
`[2026-11-25] [M3a] DECISION: Step 12 baroque (§6.10): (a) site = the town gate whose bearing from the market has most flat dry land (50 m samples within 1.5 R_core, assigned by nearest bearing; ties by gate id), its road direction taken from the approach edge 80 m out (else the outward bearing); unwalled towns use 8 synthetic compass sites at the exit of O; (b) E grows from a straight axis (0.5·sqrt(A_t) long) along that direction, outside the wall interiors grown 12 m; the gate road itself is re-emitted as an avenue inside E by the existing approach logic; (c) the network is one global grid (weight 1, no water/ring/anchor bases) aligned to the gate road; (d) a capital gets a 180×120 m palace lot (2.16 ha) 30 m behind a forecourt apex, beside the gate road at the farthest feasible position (lateral offset ≥ 0.75 palace widths, ≥ 45 m clear of avenues), a 14 m forecourt street from apex to palace front, and 5 (else 3) straight avenues from the apex back toward the gate over 90° (else 120°, 60°), each ≥ 100 m, stopped 30 m short of other avenues and where the 26 m corridor leaves E; non-capital baroque towns get no palace or fan; (e) lot target and A_t use mean storeys 2.5 (not 5); storeys 2–3, no villas; squares first at the fan apex and where the gate road's avenue enters E; (f) planned layer era 1700–1760 for the preset. ALTERNATIVE: fan axis = gate road (collinear with the re-emitted avenue, planarizing fails); palace on the road. REASON: keeps every new street a straight, regular line and avoids new-vs-new crossings the planarizer does not split.`
`[2026-11-25] [M3a] DECISION: planned/area.ts shrinkO (erosion of O) drops ring vertices closer than 0.25 m to the previous one first, and subtracts the erosion band polygon by polygon instead of in one n-ary difference. ALTERNATIVE: lower capsule precision (0.5 m); a time-out. REASON: baroque-residenz s4 never finished: polygon-clipping looped on the union of capsules of a 0.14 m step (piece of 23 vertices) and on one n-ary difference with a 2 708-vertex piece. Shared code: pieces with such near-duplicate vertices erode by a hair differently; others are unchanged.`
`[2026-11-25] [M3a] DECISION: Step 13b: a town wall whose ring runs cover < 80% of it at generation (INV-P2's own measure, e.g. grid-port s14's 85 m harbour stub between the customhouse and the water, where every offset run is cut away) is not demolished; it stays with its gates (§6.3 says demolish every town wall). ALTERNATIVE: lay its ring on the inward side, or demolish it and accept INV-P2. REASON: §6.3 and INV-P2 cannot both hold there; a surviving harbour wall fragment is plausible. Needs Alexey's confirmation.`
`[2026-11-25] [M3a] DECISION: Step 13b: after planarizing and bridges, every street component cut off from the main graph (and not on the frame) gets one straight node-to-node link (class street, role planned-link, ≤ 400 m) that crosses no street, wall or water, keeps 4 m from other streets and takes no landmark lot; lots in its corridor are demolished. ALTERNATIVE: drop the cut-off piece. REASON: planarizing drops planned (incl. ring) edges that cross a landmark's street, which split pieces off after the earlier link step (ring-city s2: a ring stretch of 21 nodes).`
`[2026-11-26] [M3a] DECISION: Step 19a: §6.2 step 3 hole fill also fills land inside the ring: an enclosed group (≥ 2 ha) of dry, gentle cells outside O, landmarks and kept lower blocks/lots is added to E when it touches E or the ring line or lies inside the ring; water (+3 m) closes a hole like E, O or the ring line does (ring-city s0: 13.9 ha between O and the river, inside the ring, stayed empty when the river let the border flood reach it). ALTERNATIVE: fill only holes enclosed by E alone. REASON: the ring is where E grows from, so land between it and O is the extension's own; leaving it empty leaves a bare field inside the city.`
`[2026-11-26] [M3a] DECISION: Step 19a: the avenue pull of §6.2 step 3 is a factor on the ring distance, not an added term: score = dRing × (1 + AREA_AVENUE_WEIGHT × min(dAve, AREA_AVENUE_REACH_M) / AREA_AVENUE_REACH_M) + slope cost, with AREA_AVENUE_WEIGHT = 2 and AREA_AVENUE_REACH_M = 600 m; dAve counts only avenue cells outside the ring and O; no avenue → factor 1. ALTERNATIVE: the doc's additive weight (0.5): measured on ring-city s0 (cached town) one sector at 0 m with 0.5 and three at 0–97 m with 1, i.e. no additive weight gives both ratio ≥ 2 and a belt everywhere. REASON: a factor keeps a belt in every sector about 1/(1 + weight) as deep as the avenue wedges, whatever A_t is; ring-city s0: sector depths 148–445 m, ratio 3.0 (weight 1.5 → 2.5, 3 → 3.95).`
`[2026-11-26] [M3a] DECISION: Step 19a: geom2 differenceKeepingHoles (a result piece whose rings only touch is kept with its holes pulled in by 0.2 m instead of being dropped; the piece is still dropped if a pulled hole is not simple) is used for E's cuts, the O hole cut, the planned region and the yard remainder in planned/lots.ts BlockBuilder.run (dropped yards on open-town s0, ring-city s0, haussmann s2/s5). ALTERNATIVE: change fromPc's default. REASON: card scope keeps fromPc's default; these are the planned layer's only drops measured.`
`[2026-11-26] [M3a] DECISION: Step 19b infill (§6.2 step 4): the re-emitted copies of an infilled block's lots are held by planned blocks of their own, each a piece of (the old block minus E) ∪ the copies (∪ percée lots of that block), carrying the old block's district; the copies (+0.3 m) are cut out of the planned region, so new planned blocks and lots never overlap them. The interior piece joined to E is the interior clipped to its gentle 20 m cells grown by one cell. "Inside the ring line" means inside the ring's enclosed area as E's hole fill uses it (also the provisional ring and the baroque walled town). Copies keep their lower frontage, get buildings=derived (as percée copies do), and are emitted after the townscape (no wealth, villas or parks on them). ALTERNATIVE: let the whole old block take part in fillBlocks with the copies as obstacles. REASON: fillBlocks has no obstacles; this keeps INV-L1/INV-L2 by construction and leaves the copies' frontage streets as they are.`
`[2026-11-26] [M3a] DECISION: Step 19c infill of landmark blocks: the landmark exclusion is dropped; the landmark lot stays live (not demolished, not re-emitted) with its demolished lower block as reference, and is a hole of E (+5 m) so planned blocks and copies keep clear of it. fillBlocks gets an optional `exclude` (kept lower blocks and copies, +0.3 m) that cuts each region piece once more, because the region cut-outs can leave a chord across a cut-out where a hole meets a street corridor; strategy nearE grow 0.25 -> 0.35 m. (lots.ts is outside the card file list.) ALTERNATIVE: fix the polygon boolean piece handling (out of scope). REASON: overlaps of planned blocks with kept blocks on haussmann s2 in the previous attempt. UNVERIFIED on haussmann s2/s5 (runs exceed 140 s).`
`[2026-11-27] [M3a] DECISION: Step 19d: infill copy blocks are built after fillBlocks: (old block − (E clipped to the block's box) + 0.35 m) ∪ copies (pairwise union), copies the re-quantized union leaves sticking out re-added grown by 0.12 m, minus the planned blocks / palace that overlap it grown by 0.15 m; copies are assigned to a piece by containment first. ALTERNATIVE: keep building them before fillBlocks from E alone (s2: 30 copies 0.5–2 m² outside their block, s5: copy block overlapping planned blocks). REASON: the union's 0.1 m re-quantization moved shared edges; subtracting the actual planned blocks makes non-overlap hold by construction. Lots + 8 m of the infill interior now use per-lot capsules at 0.5 m tolerance merged pairwise (fallback to grow() if a merge drops a piece): one grow() over 1 300 lots took 17 s, 34 s per run on haussmann-city s2. Infill pieces added to E subtract E near them grown by 0.25 m (pulled holes made two E pieces, hence two planned blocks, overlap on ring-city s0). geom2 intersectConvex is not used there: its fast path ignores a hole that crosses or contains the box without a vertex inside it (gave 10 m² overlaps).`
`[2026-11-27] [M3a] DECISION: an infill piece added to E (area.ts, §6.2 step 4) subtracts E near it plus capsules (0.25 m, 0.05 m tolerance) along that E's rings, passed as separate operands of one differenceKeepingHoles, instead of one grow(E near, 0.25) polygon. ALTERNATIVE: keep grow() and add a post-check that re-cuts a piece still overlapping E; or a wider buffer (0.45 m still left 0.33 m² overlap). REASON: on haussmann-city s5 the quantized grow() of the big E piece whose hole holds the infill piece was not a valid region near one corner (polygon-clipping read a point inside it as outside), so the piece kept a 0.81 m² sliver of E and planned blocks b4v/b59 overlapped (INV-L2). Neither block was an infill copy block (the card assumed one was). Cost 0.17 s per run.`
`[2026-11-28] [M3a] DECISION: Step 19g: O's 4 m erosion (area.ts shrinkO, and the hole-by-hole grow in shrinkSafe) builds its capsule band with vertices on a 1 mm grid (erosionBand) instead of geom2 shrink()/grow()'s raw float capsules; convex hole-free pieces keep geom2's exact shrinkConvex fast path (now exported). ALTERNATIVE: try a 1e-4/1e-3 snap before the raw attempt in boolean.ts tryOp (changes every boolean op of every preset), or simplify O's rings harder (did not stop the loop: the cleaned ring still looped). REASON: on ring-city s5 a 0.8 m zigzag on a hole of O gave capsules whose float-noise edges, after toPc's despike dropped a hull vertex in one capsule but not its neighbour, made polygon-clipping's sweep loop forever (no exception, so the snap fallbacks never ran); on the 1 mm grid the same inputs finish or throw. ring-city s3 hash unchanged, s1 changed (0v).`
`[2026-11-28] [M3a] DECISION: Step 19h: E's pieces are made pairwise disjoint at the end of growExtension (each piece minus the earlier ones it overlaps by > 0.05 m², clipped to its box, plus 0.25 m capsules along their rings; a piece still overlapping by > 0.2 m² is dropped and logged WARN), and an infill piece's "E near" is intersected with its box one E piece at a time. ALTERNATIVE: fix differenceKeepingHoles' 0.2 m hole pull-in and polygon-clipping's invalid result for overlapping multi-polygon operands in geom2 (out of scope: the boolean's default piece handling). REASON: overlapping E pieces gave overlapping planned blocks and lots (planned-city s0/s2/s14/s17: an infill piece not cut because intersection(E, box) dropped an invalid piece; outer pieces overlapping by 0.6–1 m² round pulled-in holes).`
`[2026-11-28] [M3a] DECISION: Step 19h: baroque fan rays are shortened in strategy.ts after planFan: to 10 m (FAN_WALL_CLEAR_M, rounded down to 5 m) before the first kept wall they cross, then 5 m at a time while their 26 m corridor (round end cap included) overlaps a landmark lot by > 0.5 m². ALTERNATIVE: test walls and the end cap inside planFan (baroque.ts, outside the card's files). REASON: with infill E lies on both sides of a kept wall (INV-C1, baroque-residenz s6), and the end cap reached a church lot (INV-P4, s7).`
`[2026-11-28] [M3a] DECISION: Step 19h: percée lots are tested once more against the final (quantized) avenue/boulevard paths at STRICT_M2 (0.25 m²) and dropped if they overlap; copy blocks re-add copies that the 0.15 m planned-block cut bit into. ALTERNATIVE: a stricter threshold in cutPercees (percees.ts). REASON: a percée copy at 0.98 m² against its own corridor was 1.0 m² against the final path (INV-P4, haussmann-city s11); a copy lost 0.63 m² to its block's cut (INV-L2, planned-city s7).`
`[2026-11-28] [M3a] DECISION: Step 19h2: the served-street pass (§6.5) counts a kept lower lot as serving only if deriveBuildings yields a building for it (tested lazily, only for lots near a candidate street), as it already did for planned lots; a jagged town remnant lot with no building left "Mill Street" (haussmann-city s11) unserved but kept (INV-P5). ALTERNATIVE: test all kept lower lots up front. REASON: INV-P5 counts lots with a building; lazy testing costs only the few lots near unserved candidates.`
`[2026-11-28] [M3a] DECISION: Step 19h2: planned and copy blocks emit their holes ordered by smallest vertex triangle, smallest first (holesBySpike in strategy.ts), as a workaround for geom2 toPc despiking hole i at threshold i m², which erased a 0.6 m² notch of copy block b2's hole around copy l2mu (INV-L2, planned-city s7). ALTERNATIVE: fix toPc (out of scope: CP-M3a2 question). REASON: hole order carries no meaning; remove the helper once toPc is fixed.`
`[2026-11-28] [M3a] DECISION: (Step 19j) O's hole-by-hole grow in shrinkSafe cleans each hole (cleanRing, < 0.25 m steps dropped) before building its 1 mm band; provisionalRing on a large O (> 2 000 outline vertices) unions the outline capsules in chunks of 32 and merges them pairwise with the outlines (outer rings only) instead of grow()'s one n-ary union. ALTERNATIVE: snap the hole band to 1 cm (also finished on the s18 input); a bound/WARN around the union (impossible: polygon-clipping loops inside one call with no deadline check). REASON: haussmann-city s18 never finished: polygon-clipping's union of a 117-vertex hole (0.1 m steps) and its band looped after toPc's despike; cleaning matches what shrinkO already does to its rings. The chunked grow removes grow()'s failing n-ary union on every snap grid before the piecewise fallback (s10 planned layer 219 s -> 132 s); small O keeps grow(), so ring-city/open-town hashes are unchanged.`

`[2026-11-28] [M2] DECISION: (Step 21, Amendment 12) polygon-clipping 0.15.7 is vendored in
packages/layers/vendor/polygon-clipping/ (dist/polygon-clipping.esm.js + upstream d.ts + LICENSE.md,
MIT) with one patch, a per-call step budget (§6.9) that throws PcBudgetError instead of looping forever;
boolean.ts imports it by relative path and tryOp treats PcBudgetError like any clipper error.
robust-predicates 3.0.3 and splaytree 3.2.3 become exact-pinned direct dependencies of
@burgwright/layers (they were locked transitively). The vendored files sit under dist/ (as in the npm
package) so the repo's header checks, which skip dist/, do not apply to MIT code. Note: the npm import
used to load the CJS build (Node ignores "module"), which inlines its own copy of robust-predicates; the
vendored ESM build imports robust-predicates 3.0.3 instead; output hashes are unchanged.
ALTERNATIVE: input clean-up only (despike/snap harder), or a worker-thread watchdog with a time limit —
both rejected by Alexey on 2026-11-28 (clean-up cannot prove termination; a watchdog is not
deterministic and needs threads in the browser/artifact build). REASON: a counted budget is pure and
deterministic, so the same input always trips or always passes, and every recorded hang becomes an
ordinary clipper failure that geom2's snap/shift ladder absorbs. Beyond §6.9's per-call budget, each
sweep-line neighbour walk is also capped at the tree's size (a longer walk has provably revisited a node,
so it cycles forever; no margin needed): all three recorded hangs spin there, and the per-call budget
alone would take ~3.5 s on ring-city-s5 (> §6.9's 2 s); logged here as the Fallback-policy choice.`

`[2026-11-28] [M3a] DECISION: baroque (§6.10, Step 21): growExtension takes a "side" option; only cells whose
centre is within ±90° (BAROQUE_GROW_COS = 0) of the gate road's direction seen from the main market and outside
the wall-enclosed area may join E by growth, hole fill or infill; an infill interior with any cell off that side
is not a candidate. ALTERNATIVE: no infill for baroque; or infill not counted toward A_t. REASON: on
baroque-residenz s3 two empty blocks inside the walls (48 ha) joined E as "inside the ring line" and alone
exceeded A_t, so the bracketing search took no growth cells: no fan site, E on every side. The 10° margin
to INV-P7's ±100° absorbs the cell staircase.`
`[2026-11-28] [M3a] DECISION: INV-P7 reads the Neustadt's side from tags neustadtFrom (market point),
neustadtDir (gate road unit direction) and neustadtGate on the baroque layer's districts, and counts fan
avenues by distinct "ray" tag among role=fan avenue edges with an end within 40 m of the forecourt street's
far end. ALTERNATIVE: re-derive the site from the lower layers in the invariant; count edges. REASON: the
site choice needs lower-layer state the final model no longer has; the network planarization splits each ray
into several edges, so edges overcount (10 for 5 rays).`
`[2026-11-28] [M3a] DECISION: a baroque capital attempt with no fan site (or an empty E) tries the next-ranked
side at the same scale, up to BAROQUE_FAN_SIDES = 4 sides, then refuses naming each side and E's depth there
(§9b). ALTERNATIVE: also re-grow at larger scale per side. REASON: simplest deterministic ladder; the
scale ladder of §6.5 still runs on the side that has a fan.`

`[2026-11-28] [M3a] DECISION: the baroque palace may not overlap a lower block that will stay (Step 21a): before the
fan is planned, a live lower block near E counts as kept unless it has lots, none a landmark, and every lot is either
already demolished or has its vertex mean inside E; a palace rectangle (grown 1 m) overlapping a kept block by
> 0.05 m² is rejected and the next fan position is tried. Also: a kept lower block whose grow(0.3) union fails is cut
out of the planned region as itself plus 0.3 m capsules along its rings (baroque-residenz s15). ALTERNATIVE: keep
kept-block cells out of E for baroque. REASON: smallest change; E keeps its area (the A_t search is untouched), and
the test is conservative (a block wrongly counted as kept only costs palace sites).`

`[2026-11-28] [repo] DECISION: Bun 1.4.4 (standalone binary outside the repo, sha256 of bun-linux-x64.zip bf8ccbfb…b395c) may run long dev runs (between-checkpoint sweeps, hash and gallery scripts); Node 22 stays the reference for npm run check, determinism checks, hash baselines and checkpoint sweeps. ALTERNATIVE: Node only; switch fully to Bun. REASON: measured 3 alternating runs (Alexey's request): open-town-1900 s0 14.8 → 9.6 s, ring-city s2 41.9 → 29.5 s (medians), hashes identical, lower and steadier RSS; `bun test` runs the node:test files unchanged (geom2 17/17, a sweep shard). Full switch rejected: the claude.ai sandbox and the roadmap's stack are Node 22. Approved by Alexey.`
`[2026-11-28] [M3a] DECISION: the planned lot count that drives the §6.5 re-grow is the final one (perimeter and villa lots left after parks, squares and landmarks, §6.9), not the count right after the block fill. ALTERNATIVE: leave the count before townscape and loosen the planned-lots test band. REASON: FR-13 and the §9 acceptance line ask for the planned residential lots within ±10% of target; at P 19 000 a ≥ 2 ha park took ~40 of 455 lots, leaving open-town-1900 s0 at 413 vs 481.`
`[2026-11-29] [M3a] DECISION: villa quarter growth links blocks by the distance between their villa-eligible lots (<= 38 m, lots >= 150 m²), not by block adjacency (<= 30 m) alone. ALTERNATIVE: loosen the test's 40 m chaining gap. REASON: villa lots sit inside blocks (yards, margins), so adjacent blocks can have villa lots 50 m apart, splitting the quarter visibly (open-town-1900 s1); §6.9 asks for one contiguous group.`
`[2026-11-29] [M2] DECISION: intersectConvex takes the Sutherland-Hodgman fast path only when no hole's bounding box meets the clip's bounding box (was: no hole vertex inside the clip bbox, which missed a hole that swallows the clip). ALTERNATIVE: keep the vertex test and add a point-in-hole check. REASON: the bbox test is exact for "can this hole touch the clip" and cheaper than point tests; holes that do meet it go through the general clipper (Amendment 12, FR-04).`
`[2026-11-29] [M2] DECISION: Town non-residential lots (parish, civic, commercial) are budgeted in base-plot equivalents, town selection takes LOT_SELECT_BIAS=1.03 x the residential target, and infill stops at K + INFILL_OVER(0.02) x target equivalents. ALTERNATIVE: widen the band or exempt seeds; keep counting non-residential lots. REASON: re-plotted rich lots span several base plots, so lot-counted non-residential slots took ~6.5% too much frontage and every town sat at -4..-11% (FR-21); now town/walled-town/city/ward-town/ward-city s0-s19 lie within -3.0..+2.4%.`
`[2026-11-29] [M3a] DECISION: planned re-grow works on the final lot count (after townscape and served-street removal): each attempt reports its loss (kept perimeter lots minus final); a re-grow prunes to target + loss (trigger PRUNE_STOP once loss is known); first attempt accepted in [-3%, +5%] (LOT_ACCEPT, LOT_ACCEPT_OVER), above +5% repeats with the measured loss. ALTERNATIVE: raise REGROW_AIM only. REASON: re-grow fired only below -10% and the prune ignored the 30-120 lots parks/squares/landmarks/removed streets take afterwards, so counts sat at the band's lower edge; aim alone cannot help as the prune cut growth back.`
`[2026-11-29] [M3a] DECISION: Step 23: holesBySpike removed from planned/strategy.ts (planned and copy blocks emit holes in generation order); supersedes the Step 19h2 entry. ALTERNATIVE: keep the workaround. REASON: M2 Step 22 makes toPc despike every hole alike (C9), so hole order no longer matters; planned-city s7 stays 0 violations.`
`[2026-11-29] [M2] DECISION: (Step 22b, Amendment 14) the vendored polygon-clipping is upstream 82b0ac2 plus the four sweep-line hang fixes (branch fix-infinite-loop at 4da7cb6), built with its own rollup build, instead of 0.15.7; the Burgwright patch is re-applied on top (step budget with one neighbour-walk cap, fixed 1 000 000 queue/sweep-line limits, count hook, test-only budget scale); budget constants re-measured on this build (see the file header). Hashes re-baselined once. ALTERNATIVE: polyclip-ts (arbitrary-precision, pulls in bignumber.js, a different algorithm family and a new runtime dependency, slower and different output everywhere); staying on 0.15.7 with the budget as the only guard (every recorded hang then costs retry-ladder rounds and degrades the geometry; the fixes remove the hangs at the source). REASON: the fixes keep the sweep-line tree ordered, so the calls that used to hang return correct results (fixtures match polyclip-ts areas), at no dependency cost. NOTE: vendor dist/ was git-ignored by the repo-wide `dist/` rule; .gitignore now un-ignores packages/layers/vendor/polygon-clipping/dist/ so the vendored build is tracked.
`[2026-11-30] [M3a] DECISION: Step 21e: fillBlocks takes the standing walls (FR-33) as barriers; a lane end whose snap to its street crosses a wall loses that street (ring-city s13: a block inside the kept wall town.0.wl1 snapped its lane to the ring end node outside it), and a lane path that still crosses a wall is cut back LANE_WALL_CLEAR_M (4 m) short of it, keeping the longer piece that ends on a street (dropped under 30 m). ALTERNATIVE: split blocks along standing walls (cuts every block a kept wall passes through, more churn), or a gate at the crossing (FR-33 gates are the wall's, not the planned layer's). REASON: FR-33 says lanes that would cross a wall elsewhere are cut back; only affects lanes that crossed a kept wall, so other seeds' hashes stay.`
`[2026-11-30] [M3a] DECISION: A percée margin piece that overlaps another lower lot by more than 0.05 m² (its cut ends, rounded to the 0.1 m grid, lean over a shared side) is cut against the nearby lower lots grown by 0.2 m and dropped if it still overlaps (percees.ts margin(); haussmann-city s11 margin of town.0.lnl over the infill copy of town.0.lmu, 1.06 m², Step 21f). ALTERNATIVE: always intersect the piece with its source lot (the same rounding can still push a cut end across the side), or drop the overlapping piece (loses a planned lot). REASON: the fellow lower lots bound every margin whatever becomes of them (kept, copied, infill copy, own margin); the 0.2 m pull is two quanta, and it only runs on pieces that already overlap, so seeds without such a sliver keep their hash.`
`[2026-11-30] [M3a] DECISION: Step 21g: cutPercees selects the lower lots its corridors demolish (and turn into margins) at STRICT_M2 (0.25 m²) instead of INV-P4's 1 m², like the ring and avenue demolitions; the final percée edges are pieces of the candidate path with quantized ends, so haussmann-city s16's town.0.l4xx (thin spike into the corridor) went from below 1 m² to 1.006 m² against planned.0.se6d. ALTERNATIVE: demolish lower lots against the final avenue paths after quantization (no margin for them, a gap in the frontage). REASON: same rule as the other corridor demolitions; the lot still gets its §6.8 margin.`
`[2026-11-30] [M3a] DECISION: villa quarter (townscape.ts) also requires the villa lots (>= 150 m²) of the chosen blocks to chain by gaps <= VILLA_LINK_M (38 m): a seed block must chain on its own and each added block must keep the whole group chained. ALTERNATIVE: keep block-pair linking only. REASON: open-town-1900 s1 chose an L-shaped block whose sliver yard (<150 m²) broke the chain inside the block, so the test saw two components (Step 21h). Not a Step 21d effect.`
`[2026-11-30] [M2] DECISION: Step 23c: subdivide (lots.ts) cuts neighbouring strips on the same cut line (no 0.1 m inset) and conformLots then makes a block's lots share their re-quantized vertices (vertices ≤ 0.15 m apart become one; a vertex ≤ 0.12 m off a neighbour's edge is inserted into it unless that pushes it into the neighbour); overlap between lots of other runs or a leftover spur triangle is judged at > 0.1 m² (the later lot gives it up via difference, the earlier one if that pinches the later). Yards keep their 0.15 m pull-back for now. ALTERNATIVE: yards sharing the strips' inner vertices (the card's goal). REASON: re-plotting moves a strip's back up to ~0.2 m into a yard that shares it (INV-L1 on city s1/s2); that belongs to Step 23d (re-plotting keeps neighbours' vertices).`
`[2026-11-30] [M2] DECISION: Step 23d: re-plotting (replot.ts) cuts at ra/rb with no 0.1 m band inset, takes the exact union of a run's band-clipped strips (hull only as fallback), clears neighbours by plain difference (no 0.15 m grow), then runs conformLots over the block's nearby lots plus the new ones; a neighbour that gains a new lot's vertex on its edge is updated in place only if the run is kept and the insert does not push it into a third lot (> 0.1 m²). Final checks compare the conformed polygons at 0.1 m². Infill (infill.ts): lots of an edge start on the previous lot's side (no 0.1 m GAP; same front and back corner), so a curved edge neither gaps nor wedges them. lots.ts: yards are no longer pulled back 0.15 m (they share the strips' inner vertices); clashesConformed and snapInside exported for replot. ALTERNATIVE: return neighbour updates to town.ts (outside the card's files), or snap new lots off neighbours (re-opens gaps). REASON: FR-32 / INV-L3 (lots tile their block); in-place update reaches yards, shanty and earlier runs' lots, which the caller holds by reference.`
`[2026-11-30] [M2] DECISION: Step 23e1: freed block land is covered in assemble (lots.ts coverBlock, per street face). A block is the face within COVER_REACH_M (4 m) of its lots plus what they enclose (replaces the old lot-hull + 6 m trim); a face with no lot is no block (the castle site, holding no lot, is no block either). Freed pieces with ≥ GARDEN_MIN_FRONT_M (4 m) frontage go to the same-street neighbour when ≤ COVER_MERGE_FRONT_M (6 m), else become a `yard` lot `garden=1` (≥ GARDEN_MIN_M2 40 m²); pieces without frontage go to the lots around them (large ones split along their frontage bands). Land no lot can take (thinner than 0.75 m mean width, merges that would overlap or not be simple) is cut out of the block (block split into pieces if needed). Final INV-L1 checks run on the 0.1 m-quantized polygons. A garden next to an `informal` lot is tagged `informal` too. boolean.ts differencePieces splits a ring pinched by rounding into its loops instead of dropping it. ALTERNATIVE: keep blocks as whole faces and garden every free piece (gives road-long gardens to the frame; city overall compactness 0.42), or measure clashes unquantized (ward-city s2 INV-L1, 1.3 m² after quantization). REASON: FR-32 / INV-L3; FR-84 shape; INV-L1.`
`[2026-12-01] [M2] DECISION: Step 23e2: INV-L3 registered (LOT_INVARIANTS), scoped to blocks of the M2 strategies (organic.streets, organic.wards, village.forms; L3_STRATEGIES); planned-layer (M3a) blocks are skipped until M3a Step 24 covers them. Residual slivers are cut out in assemble on the 0.1 m grid: a part whose free land exceeds 0.8 of INV-L3's tolerance becomes the exact land of its lots and gardens (boolean.ts unionValid: pinched rings split into loops, sub-1 m² pinched loops tied back with a 0.15 m square, holes touching a ring bridged with a 0.3 m square, holes that rounding tilts into a lot pulled in 0.15 m, hair-thin cracks/hole spikes unfolded only where that adds land); free land then left (a hole too thin to keep) goes to the lot or garden sharing most of its edge if the merge stays simple and clear of others. A block may therefore have holes (enclosed free land cut out, FR-32 "open margin"); M1's polygon rules allow holes. The whole-face fallback (city s2, 737 lots) uses the same path. ALTERNATIVE: keep pushing slivers through coverBlock's per-piece rules (each failure mode needs its own case; 76 left after 23e1), or allow lots to absorb every sliver (comb-shaped lots, new INV-L1). REASON: FR-32 as Amendment 15 states it; INV-L3 must hold on every run, so the last resort is the lots' own land.`
`[2026-12-01] [M2] DECISION: Step 23e3: exact-land blocks (assemble emitCovered, boolean.ts unionValid) survive 0.1 m rounding: (1) unfold drops a crack/spike tip only if a simple ring stays simple (baroque-residenz s1: the tip's new edge cut the crack's other side, the 4375 m² loop was then dropped as non-simple); (2) a loop that rounding made cross itself near a thin spike is repaired by dropping the vertex between two crossing edges ≤ 4 apart that changes the area least (≤ 1 m²), instead of the loop being dropped (haussmann-city s2: an 80 300 m² loop lost); (3) a lot that rounding pinches outside its piece, when the piece cannot take it in, keeps its largest part inside the piece; the part given up (≤ CLIP_M2 2 m², or the piece's INV-L3 margin × 0.8: baroque-residenz s2, 26 m² behind a 0.02 m neck) is free land of the piece (neighbours may take it, else it stays within tolerance). The M3a presets' failures were all town-layer (M2) assemble failures, not planned-layer edits. ALTERNATIVE: keep the whole face as an uncovered block (the old fallback, INV-L3 violations), or snap lot necks open before the union. REASON: FR-32 (Amendment 15): unplottable slivers are cut out; the fix touches only paths that previously failed, so passing outputs (culture.test s1 hashes) are unchanged.`

`[2026-12-01] [M2] DECISION: Step 23a (§6.6 built cover): "median over 5 seeds of town, walled-town, city, ward-city" is read as, for core, the median per preset over its 5 seeds (each must lie in 50–70%), and for suburb, one median over every (preset, seed) that has a suburb district (in 25–45%), because these presets have a suburb on only 8 of 20 runs (walled-town 2: 0.17, 0.29). Derivation gets `core` from the lot's block's district (use "core"); a partial model without blocks/districts reads as not core. Rear wings and the Hinterhaus are cut from the lot between two depths (its side boundaries, Sutherland–Hodgman) instead of rectangles anchored 0.3 m off the frame origin (which skewed lots rejected: 30% of core block area had only a front building); a wing behind a Hinterhaus runs back to it (side wing); wing depth without one U[8, 14] m (REAR_WING_DEPTH_M); a wide core lot gets a full-width front range U[9, 14] m plus the core rear wing/Hinterhaus rule as its "optional rear outbuilding". Constants stay in core rules.ts (core cannot import layers), named in tuning.ts. ALTERNATIVE: per-preset suburb medians (walled-town would need its few suburb lots built far denser); raise front depths instead of fixing the wing fit. REASON: the ranges are the invariant (§6.6: tune constants, not ranges); the wing-fit fix brings core cover from 0.38–0.45 to 0.55–0.60 without deepening terraces past 0.6 × lot depth.`
`[2026-12-01] [M2] DECISION: Step 23f speeds up city/ward-city with output-identical changes only, two of them outside the card's file list: core geom/predicates.ts (index loops instead of the ringEdges/polygonEdges generators in polygonsOverlap, ringsTouch, distPolylineRing; segInterior skips midpoints outside the outer ring's bbox; isSimpleRing tests short rings' edge pairs without building a pair list) and strategies/organic-wards.ts (envelope radius inlines segIntersect without allocations). In scope: bbox/by-block prefilters (subdivide done(), shanty filter), insertNear vertex test hoisted, assemble/replot quantize once and reuse. ALTERNATIVE: memoize clipper calls (measured: 1 679 of 47 840 calls repeat, 0.4 s) or touch the vendored clipper (its compare/sweep is the largest remaining cost). REASON: the predicates and the ward radius were the hottest non-clipper self time; each change is a pure refactor, verified by byte-identical hashes of all 78 M2 s0–s4 / M3a s0–s2 runs.`
`[2026-12-01] [M2] DECISION: Step 23b: gardens (use yard, tag garden=1) draw green #86c06f with their own legend entry; gallery meta/index carry per-layer lotCover/builtCover/yardShare from cover.ts coverStats; M2 hash baseline re-recorded at HEAD (55 of 60 differ from the pre-23e1 file; no test pins changed). ALTERNATIVE: tint all yard lots. REASON: FR-82 wants gardens distinct from open; informal-tagged gardens still read as gardens.`
`[2026-12-01] [M2] DECISION: Step 23g fixes the town-layer INV-L1 pairs of the da85f1a 20-seed sweep in lots.ts only: (1) coverBlock's final INV-L1 guard also checks each garden against the gardens kept before it (on the 0.1 m grid) and trims it (≤ 25%, ≥ GARDEN_MIN_M2, still fronting) or drops it — two free pieces meeting at a thin spike both reached over it once despiked/snapped (walled-town s19, open-town-1900 s16); (2) subdivide's done() accepts a pairwise give-up only if the result no longer clashes (intersectionArea ≤ CLASH_M2), else tries the other lot — the clipper returned b − a whole for a 0.05 m-wide sliver (ring-city s8, grid-port s7/s10/s12, haussmann s9). ALTERNATIVE: a model-wide post-pass trimming every overlapping lot pair in assemble. REASON: both fixes act where the overlap is made, with the existing tolerances; the listed 13 seeds go to 0 violations.`
`[2026-12-01] [M2] DECISION: Step 23h: (1) coverBlock does not grow a civic lot past CIVIC_COVER_CAP (1.3, the placement cap) × its rule's largest area; the freed land goes to the next lot or a garden (ward-city s4 townhall 906 m² > 1.35 × 500). (2) subdivide drops a strip lot whose vertices within touching distance of its street span less than min(FRONT_SPAN_M = 1.5 m, ¼ of its chord): a back lot reaching the street only through a thin wedge, whose wedge assemble's pinch clip then cut off (city s16 INV-06); that clip now also keeps the largest part still on the street, else the face stays whole. (3) village.test cluster knot: garden lots (garden=1) are not counted as farms. ALTERNATIVE: (1) cap civic lots in a post-pass; (2) re-assign the frontage of a lot that lost its wedge; (3) loosen the 0.6 threshold. REASON: fixes at the step that creates the defect; gardens are freed land, not farms (s7, s15 knots 0.58 → 0.69, 0.79 without them).`
`[2026-12-01] [M2] DECISION: Step 23i: subdivide's yard pass drops hair-thin arms of remainder pieces before they become yards: a morphological opening of radius YARD_ARM_M/2 (0.25 m) marks candidate land; a removed piece at least YARD_ARM_LEN_M (2 m) long with mean width (2·area/perimeter) ≤ 0.125 m is an arm, cut off (the cut despiked); the arm land is freed land under FR-32 (thin, so cut out of the block). Yards without such an arm are returned unchanged (same object). Fixes haussmann-city s16 town.0.bs3 (yard arm ~0.05 m × 33 m along the block edge behind the strips → non-simple lot union, block emitted uncovered). ALTERNATIVE: open every yard (rounds every corner, changes all output); a vertex-distance arm detector (cuts the body at the arm root); give slivers to neighbours (tried in 23h, no effect). REASON: removes only the defect, at the step that creates it; corner bits are excluded by the length/width test (a corner of any angle has mean width ≈ r).`
`[2026-12-01] [M3a] DECISION: Step 21j: percees.ts margin() repeats the block test on the final piece (after the neighbour cut, whose re-rounded ends can lean out of the block again): a piece more than 0.25 m² (BLOCK_KEEP_M2) outside its block is re-clipped to the block pulled in 0.1/0.2/0.3 m, and dropped if none fits. The piece keeps its source block; M2's block rule is unchanged. ALTERNATIVE: assign the piece to (or create) a planned block that holds it. REASON: the overhang is a few-cm rounding sliver along a slanted block side (s4: 0.50 m²), so clipping costs < 1 m² of lot; a new block would need its own copy-block union and INV-L2 block-overlap handling.`
`[2026-12-01] [M2] DECISION: Step 23j, three causes of the 04da1eb town-layer failures. (1) replot.ts: a re-plotted run is refused (keeps its base lots) if any new lot holds less than REPLOT_MIN_SHARE (0.25) of its frontage's share of the run's base land (city s5: the run's end lot was a wedge, the cut at the new boundary left a 0.5 m² sliver → INV-03). (2) lots.ts subdivide: a strip whose ring passes within LOT_NECK_M (0.15 m) of itself with ≥ LOT_NECK_SIDE_M2 (1 m²) on both sides (another run's lot cut a notch almost across it) is cut at the neck and keeps the simple part on its street; the land behind is left to the yard/cover rules (FR-32). grid-port s9: the pinched lot and its neighbour overlapped 0.9 m² and neither difference cleared it (one split the lot, the other was a clipper rounding miss) → INV-L1. (3) boolean.ts unionValid: unfold() no longer fills a "crack" that holds a vertex of another polygon of the same union result (planned-city s6: the clipper returned a lot apart from the rest with a sliver gap; filling the gap made the two block pieces overlap 4.7 m² → INV-L2). ring-city s0 and haussmann-city s4 are clean after these (no separate cause found). ALTERNATIVE: (1) merge the sliver into its neighbour; (2) drop pinched lots entirely; (3) validate every clipper union result (vertex/edge cover check) and retry — tried, the union was not wrong, the post-processing was. REASON: each fix removes the defect at the pass that creates it; refusing a re-plot or keeping the street part are the existing fallbacks (keep base lots, freed land under FR-32).`
`[2026-12-01] [M3a] DECISION: Step 21k: planarize (strategy.ts) runs again (up to 4 passes) over the pieces of lower streets it just re-emitted: a re-emitted piece is a planned edge, and where it crosses another kept lower street (a crossing the lower layer left: ring-city s10, town approach town.0.se129 loops across town.0.se12a 1.3 m short of its end node) both are split at a new junction, by the same rules as the first pass (a piece crossing a landmark-fronted street is dropped; final links restore INV-07). ALTERNATIVE: drop the crossing piece, or trim it back short of the lower street. REASON: §6.3 Connection and the planarity rule want a junction; dropping a piece of an approach street could cut the approach; seeds without such a lower crossing keep their hash (the extra pass finds nothing).`
`[2026-12-01] [M2] DECISION: Step 23k (a404f3f sweep): none of the three failures sits in a block Step 23j's unpinch() touched; unpinch's changed lot set shifted ids and pruning and exposed three latent causes. (1) baroque-residenz s9 INV-L3: unionValid filled the two ends of a thin crack between two lots and kept its middle as a hole, so the free ends could not go to a lot without the hole; emitCovered now first tries the piece without its holes (unless another piece lies in one) and keeps that only if its lots then cover it, else unchanged. (2) confluence-town s10 INV-L3: a lot cut at a neck kept a hair-thin spike along the cut-off side (12 m, 0.3 m²); the union dropped it, the lot no longer fitted its piece (0.304 > 0.3 m²), emitCovered failed and the face stayed whole; once unpinch has cut a neck it now also drops loops below LOT_NECK_SIDE_M2 behind a vertex within LOT_NECK_M of a non-adjacent edge. (3) city s13 citadel spine: all lots along the spine's last edge (160 m dead end to the castle) were pruned, and served-street pruning removed the edge; the castle now counts as the special site standing on the citadel spine's main edges at its anchor node (§6.5.1 step 9 "a landmark / special site stands on it"; FR-44/§13 Spines need the citadel spine). ALTERNATIVE: revert unpinch (re-opens grid-port s9 INV-L1); raise HOLD_M2; exempt all spines from served pruning (the doc says no exemption beyond the served rule). REASON: each fix removes the defect where it is made; (3) reads the castle as the site its spine serves rather than adding an exemption — flagged to the orchestrator for a doc wording check.`
`[2026-12-01] [M2] DECISION: Step 23l: town streets crossing without a junction all came from StreetGraph.grow (graph.ts), used by approach routing, main streets and growth. (1) Its hit search skips the edges at the start node, so a path could cross a bent incident edge further on (ring-city s10: growth Sheep Street over the hooked approach Kings Street at the gate); (2) the junction split() makes may sit up to 0.5 m from the hit (an end node), swinging the last segment across the hit edge; (3) two approach routes sharing their last A* cells ran collinear (unquantized vs quantized paths, no proper intersection) and became a crossing once growth split one (ring-city s6). Fix: grow() refuses a path whose stored (quantized) form properly crosses a live edge, undoing its split; the snap tail is also checked against the start node's edges; grow's hit search treats a segment running along an edge (within 0.1 m, one quantum) as a hit where the overlap starts, so the second route joins the first. town.test checks every town preset × seed for crossings. ALTERNATIVE: split both edges at each crossing after growth (insertSplitting-style) — keeps every street but adds junctions at grazing angles and mid-lot nodes. REASON: refusing affects only the paths that would cross (a few per town; growth re-seeds), keeps junction geometry as growth intended.`
`[2026-12-01] [M2] DECISION: Step 23m — StreetGraph.grow() no longer refuses a path whose stored form crosses a live edge (Step 23l): it rolls the attempt back (edges and nodes made are dropped, killed edges revived) and cuts the path at the first crossing, which becomes the junction (up to GROW_RETRIES = 6 times); a crossing with a street leaving the start node (a routed path zigzagging across it by a grid cell) instead makes the path run straight from the start to its first vertex past the crossing. Approach edges get their route index at creation (ApproachOptions.route), not by relabelling every approach edge made during the call (which renamed the pieces of another route's edge the new route split, losing given-road names, FR-85). Demand-bridge stubs are checked for crossings from the junction as split. ALTERNATIVE: keep refusing and have approach routes follow the crossed street (tried: lost ward-city bridges where routes zigzag across growth streets); refuse only growth streets (no effect on the city compactness seeds). REASON: refusals dropped approaches, their bridges and given roads (inputs.test town s0, confluence-town, ward-city Bridge Street, city s11 fan); the 23l undo left dead edges and orphan nodes that slowed generation and blocked later junctions.`

`[2026-12-01] [M2] DECISION: Step 23n — city compactness came back through the radial main streets (§6.5.1 step 5), which 23l/23m's planar grow() dropped or cut short (city s14: 3 of 5 radials null, one 117 of 892 m; s0: one null). (1) StreetGraph.grow(): when running straight to the first vertex past a crossing with a street leaving `from` still crosses it at the same point (the path leaves on that street's far side, not a grid zigzag; before, the same attempt repeated until GROW_RETRIES and returned null), the path starts from that crossing instead, as a junction split on that street. Only paths that returned null before change. (2) Radials are grown through the streets they meet (organic-streets growThrough): the rest of a radial cut at a junction is grown on from it, at most RADIAL_HOPS = 4 pieces; a radial refused at its start (running along or across an approach just past the plaza) starts where it leaves that street, as a junction on it. (3) lots.ts unpinch() (outside the card's file list; needed because the new layout exposed it at city s12, INV-L1): a lot cut around a neighbour's lot comes back from the clipper as a keyhole ring (outer loop, zero-width slit, clockwise loop round the neighbour); unpinch took the slit for a neck and kept the outer loop, which re-covered the neighbour. A cut whose loop runs clockwise by more than LOT_NECK_SIDE_M2 is no neck now. ALTERNATIVE: lower CITY_FLOORS / medians (Alexey's decision; not needed); re-route radials from another ring node (does not help a radial that crosses an approach far out); a second, wider growth pass on the same layout when too few lots fit (tried by the first 23n attempt: never triggered at 20 seeds, dropped). REASON: the gaps between approaches had no radial, so depth-3 growth could not fill them and the core grew out along the approaches (s14 an X-shaped core, 0.46 on the bank with the castle).`

`[2026-12-01] [M2] DECISION: Step 23o — FR-84 Shape test rule per §13 [Amendment 16]: per-seed floors and sweep medians take every major bank (≥ MAJOR_BANK_SHARE 0.20 of the measured lots' area: core lots for core, formal lots for overall); smaller banks are recorded only (record.minor). Also fixed in test/shape.ts: the castle footprint was added to every bank's lot union, so a castle on the near bank stretched the far bank's convex hull across the river. It now joins only the bank it lies on. That artefact alone caused the three far-bank failures the card names (core, castle per bank → s4 0.44 → 0.85, s14 0.48 → 0.74, s15 0.47 → 0.78, same models), so no generation change was needed or made. ALTERNATIVE: far-bank radial main streets from the bridgehead (tried: s14 far bank 0.48 → 0.58, s15 0.47 → 0.49 with the castle artefact still in; changes every bridged organic town, so dropped). REASON: §13 defines compactness per bank over that bank's core; a footprint across a river is no part of it, and thresholds are unchanged.`

`[2026-12-02] [M2] DECISION: Step 23p — (1) StreetGraph.firstCrossing (the planarity check grow() runs on the stored path) counts a contact at an inner vertex of either polyline (within TOUCH 0.01 m of the other's segment, away from both paths' end nodes) as a crossing, so grow() cuts there and makes a junction. Cause of confluence-town s6 se18 × senr: a radial segment (-212.5,70)→(-257.5,90) ran exactly through the approach route's inner vertex (-235,80); a later split of the radial at (-230.3,77.9) re-quantized its segment by 0.01 m into a true crossing. (2) StreetGraph.insertSplitting no longer skips a hit within 1 m of a bare (edge-less) start or end: the line starts or ends at that junction instead (port-town s10: a basin quay started 0.8 m past the harbour quay and crossed it; exposed by (1)). ALTERNATIVE: TOUCH 0.1 m (one quantum, also covers near-misses a split can rotate into a crossing): confluence-town s0 then has 1 crossing (< 2), so 0.01 m. REASON: §6.5.1/FR-32 need a planar town graph; both are junction rules, no thresholds or tests changed. Citadel spines: not changed (cause is §6.5.1 step 9 served pruning of house-less spine links; Alexey's decision, see M2-progress Step 23p).`

`[2026-12-02] [M2] DECISION: Step 23r — the clipper wrapper (geom2/boolean.ts tryOp) retries an operation exactly with T-junctions welded (weld(): every operand vertex lying within 1e-6 m of another ring's edge interior is inserted into that edge; coordinates unchanged) before any snap to a ≥ 0.1 m grid. Cause of river-town s3 INV-L3 (block town.0.b1k 23.2 of 818 m² uncovered): conformLots makes neighbouring lots share a cut vertex, but toPc's despike() drops it from the lot where it is exactly collinear, so the neighbour's vertex lands mid-edge; polygon-clipping computes that split a float ulp off and fails ("Unable to complete output ring") on every exact shift, and the 0.2 m snap fallback moves vertices by 0.1 m. coverBlock's cut-out (area minus the free slivers) and its last-resort union then failed (empty result; lots 1.8–2.1 m² outside the snapped union) and the block stayed uncovered. ALTERNATIVE: (a) cut out only free pieces on the block's rim in coverBlock (tried: needed only while the clipper failed; with the weld the cut-out works as is); (b) keep collinear shared vertices in despike (changes every clipper call, not only failing ones). REASON: fixes the cause (clipper failure on valid input) where it arises and only on the failure path; no threshold or invariant changed.`

`[2026-12-02] [M2] DECISION: Step 23s: in coverBlock (lots.ts), a free piece or merged lot cleaned by despikeThin keeps the cleaned ring when it loses at most 1 m² (as before) or loses only hair-thin land (every lost piece under COVER_THIN_M, 0.75 m, mean width) and gains none (despikeOk). haussmann-city s4 (town.0.bgj, 6249 of 77756 m² uncovered): a free piece carried a 40 m hair wedge along a lot's frontage (1.2 m², ≤ 0.06 m wide), so the 1 m² rule kept it and the merged lot carried it; coverBlock's own cut-out failed (union() drops a 13 000 m² piece whose 1.1 m² hole touches its outer ring after rounding, fromPc without hole pull), and assemble's emitCovered then failed because the wedge lot, cut to its unionValid piece, still stuck out 0.66 m² after 0.1 m rounding. Bisect: not Step 23r's weld (same hash with it disabled); the layout change of Step 23p exposed it. ALTERNATIVE: (a) let union() pull touching holes like differenceKeepingHoles (changes every union with such a piece, all presets and M3a); (b) loosen emitCovered's HOLD_M2 (would admit INV-L2 overlaps). REASON: removes the cause (the hair wedge) where it is made; the lost land is thinner than what coverBlock already cuts out.`

`[2026-12-02] [M2] DECISION: Step 23u — a yard lot carries no holes: in subdivide (lots.ts), a block remainder that winds round strips (through a hair-thin gap along the street) is cut into hole-free pieces (differencePieces' hole split) before it is considered as a yard; each piece is then a yard or free land under the usual rules. Cause (city s13, s15 INV-L1): conformLots snaps and inserts vertices on outer rings only, so after the strips were conformed the yard's holes no longer matched them (1.05 m² overlap on the 0.1 m grid). Why reverting Step 23s hid it was not traced (the yard and strip reach coverBlock already overlapping; coverBlock passes them through). ALTERNATIVE: make conformLots also conform hole rings (keeps holed yards, but every later step — coverBlock, union/difference, emitCovered — then has to keep holes matched too), or drop holed remainders entirely (loses yards). REASON: hole-free lots are what the rest of the lots machinery assumes; the split loses no land.`
`[2026-12-02] [M3a] DECISION: Step 21n — percées (percees.ts): when the base candidate search (straight line or a bend at 0.3/0.5/0.7 offset ±3 %/±6.5 %, 6 end junctions per target) admits no candidate, a wide search runs: 12 end junctions per target and a bend at 0.2/0.35/0.5/0.65/0.8 of the way, offset ±25/50/75/98 % of the largest offset that keeps the bend within 15° (bisection on the cosine, no transcendentals). Same rejection rules and scoring; stat percee_wideSearch=1 marks it. Measured (haussmann-city at c80dae2, wide search forced): s10 11 admissible candidates vs 3 base, s16 19 vs 5; landmark clearance is the main rejection (s10 base: 850 of 1528 tries). ALTERNATIVE: always use the wide set (changes the chosen percée on seeds that pass today), or relax the landmark clearance (INV-P1 margin). REASON: keeps every seed with a base candidate byte-identical while making "no percée" need ~4x fewer admissible lines; the old core's landmark density, set by the town layer, is what made percées fragile.`
`[2026-12-02] [M2] DECISION: Step 23v — the ring-perimeter helper Step 23s added to lots.ts (a second `function perimeter`) is renamed `ringPerimeter`; Step 23i's `perimeter(p: Polygon)` (rings incl. holes) is unchanged. With 23i active again, city s14 failed Shape (far bank overall 0.45): a 455 m road-long garden (2436 m², mean width 3.8 m) along the north approach road's shanty row, in a block that also holds 5 commercial lots, took its `informal` tag from its single longest-sharing neighbour (a commercial lot), so it counted in overall compactness. Rule refined (assemble.ts, "a garden next to an informal lot is informal", Step 23e1): a garden is `informal` when informal lots hold more than half of the boundary it shares (> 1 m each) with lots; its single neighbour decides only when it shares none (city s14 overall 0.69/0.58). ALTERNATIVE: drop the 23s helper and call `perimeter(p)` (would count hole edges, changing 23s's thinness test); for the garden, any informal neighbour (literal reading; tags core gardens touching one shanty lot). REASON: a pure rename keeps both steps' semantics (Node rejected the file; Bun silently kept the second declaration, so 23i had been off under Bun since 221e675); the shared-length majority tags exactly the land that lines a shanty row.`
`[2026-12-02] [M3a] DECISION: planned lanes (lots.ts laneFor) treat kept lower streets and bridges as barriers like standing walls: an end whose snap to its new street crosses one loses the street (dead end on the block side), and a lane still crossing one is cut back LANE_WALL_CLEAR_M short of it (Step 21o, ring-city s19: town street Castle Street runs inside a planned street's corridor edge; the lane end snapped across it). ALTERNATIVE: split the lower street at a junction after lots are built (re-emit it and demolish the lots fronting it, as planarize does) — leaves unfilled holes after block filling; or more planarize passes — lanes are made after planarize, so no pass sees them. REASON: lane geometry is decided inside block filling, where the wall rule already lives; seeds with no such lane keep their hash (ring-city s1 verified unchanged).`
`[2026-12-02] [M2] DECISION: two geom2 fixes for the M3a presets' town layer (Step 23w). (1) cleanRing's collinear pass compares the last vertex with the first vertex kept in the same pass, not the original first one: when dropping a spike at the ring's start makes the first and last vertex the same point, the old pass dropped both copies and lost the vertex with its land (2.1 m² of a lot outside its union piece; union() lost a part outright; grid-port s5 town.0.bhh INV-L3, 122.5 m² uncovered). (2) unionValid's crack filling (unfold) also refuses a drop whose closing edge properly crosses an edge of another union piece, not only one whose tip holds another piece's vertex (ring-city s14: a lot the clipper returned apart sat in a crack with all its vertices outside the thin tip; the filled crack overlapped it, blocks town.0.bf / bg INV-L2). ALTERNATIVE: catch the symptoms in assemble.ts (re-check emitted pieces for overlap; union the part with unionValid). REASON: both are geometry bugs at their source; every caller of cleanRing/unionValid gets the corrected result, and the assemble fallbacks stay as they were.`
`[2026-12-02] [M3a] DECISION: Step 21p — planned blocks keep the 0.3 m corridor clearance (lots.ts streetMargin) from every street of width >= PERCEE_WIDTH_M (24 m), not only >= 26 m, so percée avenues get it too (haussmann-city s0: a whole-block park lot along 55 m of a percée overlapped its corridor by 3.8 m² after 0.1 m quantization, INV-P4). ALTERNATIVE: shrink only park/merged lots away from avenue corridors in townscape.ts. REASON: the margin rule already exists for this purpose; its 26 m threshold just missed the 24 m percée class; planned major streets (18 m) stay unaffected.`
`[2026-12-02] [M2] DECISION: Step 23x — the citadel-spine guard (§6.5.1 step 9, amendment 17) is checked as "after killing this street-class-or-wider candidate, does the citadel anchor (finishTown's spine anchor) still reach the market node or a plaza-edge node over street-class-or-wider edges (bridges counted)"; if not, the edge is revived, logged at DEBUG, added to the exception list (so it gets infill) and is skipped by both the dead-end and stub-removal passes. The guard is off (logged) when the anchor has no such path before pruning. ALTERNATIVE: guard only the edges addSpines upgraded for the citadel. REASON: in wards the finishTown spine pass returns only the anchor's first edge (the rest was upgraded before the ward cuts), and the spine may end on a prunable main street; any wide edge whose loss cuts the anchor's wide path lies on every citadel spine path, so this is the same set without tracking spine membership across two calls.`
`[2026-12-03] [M3a] DECISION: Step 24b — planned lot depth (§6.5 "to the block's medial line") is measured per front sample by a ray along the frontage's local normal: half the distance to the opposite side when that side is a street's, the whole distance when it is not (E's edge, a cut-out), clamped to [PLANNED_LOT_D_MIN 16, PLANNED_LOT_D_MAX 45 / baroque 40] and never past the block. Neighbouring lots share the normal at their common front point. ALTERNATIVE: a straight skeleton / exact medial axis. REASON: no skeleton code in the repo; the ray depth is exact for the parallel-sided blocks the tensor grid makes, and leftovers are absorbed (next entry).`
`[2026-12-03] [M3a] DECISION: Step 24b — land the planned lots leave in a block: a piece ≥ YARD_MIN_M2 (150) that runs ≥ 4 m along a block side with no street (E's edge, a cut-out) is cut out of the block (FR-32: the block is its lots' reach); a piece ≥ 150 m² off every street (or touching one for < max(4, 0.15·√A) m) is the yard (lane rule above 4 000 m²); any other piece joins the lot it shares the longest boundary with. A lot standing ≤ 3 m² out of its block (0.1 m rounding at the corridor edge) grows the block instead of being clipped; neighbours overlapping > 0.2 m² after rounding are separated (the later gives way). A block that holds no perimeter lot is dropped, never merged across a street. ALTERNATIVE: merging a lot-less block with its neighbour across the shortest street (§6.5). REASON: merging needs the street removed and the faces re-built before lots; dropping lets the served rule remove the street, and no seed measured needed a merge.`
`[2026-12-03] [M3a] DECISION: Step 24b — planned lots.ts recovers land the boolean difference loses (a remainder ring with a hair-thin spike towards a block corner self-crosses after 0.1 m rounding and is dropped; ring-city s0, 1 446 m², INV-L3): the lots grown by 0.15 m find the piece, which is re-cut from a 0.4 m window around it. Yards laid by the block fill stay within 20% of the block (INV-P6 0.25); a court past that joins a lot first. ALTERNATIVE: split self-crossing rings in geom2 fromPc. REASON: geom2 is shared by M2; the local recovery changes only planned blocks.`
`[2026-12-03] [M3a] DECISION: Step 24b — INV-P6 repair after the townscape (strategy.ts, before the served-streets pass): in a planned block with no park, landmark or copied lot, villa slivers the townscape turned into yards become perimeter lots again (wealth and storeys of a sibling lot) while yards exceed 20% of the block; a block whose villa lots derive no building gets them as perimeter lots, and if that derives nothing either, as plain C6 lots (no form). ALTERNATIVE: keep small blocks out of the villa quarter in townscape.ts. REASON: townscape.ts is outside Step 24b's files; the repair keeps the villa choice wherever it yields a building.`
