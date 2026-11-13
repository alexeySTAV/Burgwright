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
