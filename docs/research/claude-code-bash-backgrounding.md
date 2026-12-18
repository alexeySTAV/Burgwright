# Why subagent Bash calls get backgrounded in Claude Code, and how to stop it

Question: In Claude Code CLI 2.1.332 (Linux), why does a subagent's foreground Bash call get moved to the background before its timeout, and how do we stop it? (Repo observations dated 2026-12-18.)

Answer (short):
- Foreground Bash calls are moved to the background when they reach their timeout (default 120 s, `timeout` parameter up to 600 s). Sourced.
- The 26 s move cannot be explained by any documented timer. The documented early-move timers are: a background subagent's command moves after 3 min in an interactive session (sourced), and `CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS` (unset by default, min 2000 ms, main conversation only per docs). Inferred: the 26 s move was triggered by a message or turn boundary (e.g. the SendMessage you sent), which the harness resolves by moving the running call to the background. The SendMessage result text you saw is consistent with this, but no doc describes it.
- To stop auto-backgrounding entirely: `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` (sourced). Side effects: no `run_in_background`, no Ctrl+B, no background subagents (Claude waits for them), and a timed-out command is killed.
- First check: `env | grep -iE 'BACKGROUND|AUTO_BACK|BASH_'` in the shell that launches claude (the settings-file check does not cover the process environment). Also `CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS` and `CLAUDE_AUTO_BACKGROUND_TASKS` would produce early moves.
- Tokens: a background result or completion notification wakes the agent in a new turn, which is a new model call over the full context (inferred from the turn model; prompt caching may cut the cost, not verified here).

## 1. Mechanisms that move a running Bash call to the background

| Mechanism | Trigger | Source | Fits 26 s? |
|---|---|---|---|
| Timeout move (default) | Foreground command reaches `timeout`: `BASH_DEFAULT_TIMEOUT_MS` (120 000 ms) or the `timeout` param (max `BASH_MAX_TIMEOUT_MS`, 600 000 ms). Result text: "Command did not complete within its 120s timeout and was moved to the background". | Sourced: tools reference, interactive mode | No (not 26 s) |
| Background subagent early move | In an interactive session, a background subagent's command can move after 3 min, before its timeout ("Command was moved to the background (ID: …) after running for 180s"). | Sourced: tools reference | No |
| `CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS` | Foreground command in the main conversation moves after N ms (min 2000), unset by default. | Sourced: env-vars page | Only if set in the process env; docs say main conversation |
| `CLAUDE_AUTO_BACKGROUND_TASKS=1` | Forces auto-backgrounding of long agent tasks; subagent moves after about 2 min. | Sourced: env-vars page | No (about 2 min) |
| `run_in_background: true` / Ctrl+B / `/tasks` | Explicit user or model request. | Sourced: tools reference, interactive mode | Only if the call asked for it |
| Message or turn-boundary move | Parent sends SendMessage to a subagent with a tool call running. Your SendMessage result ("Moved 1 running tool call to the background without stopping it, so that round no longer waits for it") shows the harness moves running calls in this case. | Quoted from your observation; no doc or changelog found describing it | Best fit for 26 s, inferred |
| Completion notification wake-up | A background command ends, or a background subagent finishes, and Claude gets a notification in a later turn. | Sourced: sub-agents page, tools reference | Not a move, but it creates the extra turns |

Changelog: the v2.1.325 CHANGELOG was read only to v2.1.318 (the fetch was truncated). No entry found on subagent timeouts or SendMessage moves. Not checked: the 2.1.332 changelog.

## 2. Settings and env vars

Set them in `settings.json` `env` or in the shell environment. All names are from the env-vars page (sourced).

| Variable | Effect | Subagents? |
|---|---|---|
| `BASH_DEFAULT_TIMEOUT_MS` | Default timeout when Claude passes none (default 120000). Above 1800000 it also replaces the 30-min background limit (unattended sessions only). | Applies to Bash generally; the timeout move is the same for subagents (inferred that it covers subagents) |
| `BASH_MAX_TIMEOUT_MS` | Ceiling Claude may request (default 600000). Effective ceiling is max of this and `BASH_DEFAULT_TIMEOUT_MS`. | Same as above |
| `CLAUDE_CODE_AUTO_BACKGROUND_TIMEOUT_MS` | Early auto-move of foreground commands (min 2000). | Docs say main conversation only |
| `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` | Removes `run_in_background` from Bash, PowerShell and subagent tools; turns off Ctrl+B and background forked skills; stops auto-backgrounding of subagents, long MCP calls and timed-out shell commands. Command at timeout stops. | Yes, documented for subagents |
| `CLAUDE_CODE_FORK_SUBAGENT=0` | Turns off fork mode (on by default). Interactive Claude then waits for subagents instead of running them in the background. | Yes (sub-agents page) |
| `CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP=1` | Stops memory-pressure kills of background shells. Not related to the move. | n/a |
| `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` | `-p` runs only: wait cap for background work (default 10 min; 0 = no cap). | `-p` only |

Not found: a setting that makes a timeout kill the command while leaving `run_in_background` working. GitHub issues #98092 and #109754 request exactly this. No maintainer reply in either. No setting found that disables only the 26 s type of move.

The `--bare` flag also turns off background commands and subagents (sourced, headless page).

## 3. Token cost of a wake-up

- Sourced: "A background subagent's results reach Claude as a completion notification in a later turn. Claude waits for that notification before reporting the subagent's results" (sub-agents page). The notification starts a new turn.
- Inferred: each turn is a new model request over the full context of the agent. So each background move plus its notification costs one more full-context call, plus any polling calls. Prompt caching (not checked in the docs read) should discount the repeated prefix. Measure with `python3 -I tools/usage_report.py` if it matters.
- Sourced: a foreground subagent's command ends when the subagent's run ends, so a backgrounded command the agent never waits on can be killed when it stops (tools reference, "When a background command stops").

## 4. Recommendation

For long S10f-style jobs (about 250 s, run in series):
1. Check the env first: `env | grep -iE 'BACKGROUND|AUTO_BACK|BASH_(DEFAULT|MAX)'`. Remove any stray variable. Then rerun the 26 s case to see if the move still happens.
2. Option A (simplest, no code change): set `BASH_DEFAULT_TIMEOUT_MS=600000` and `BASH_MAX_TIMEOUT_MS=600000` in the project's `.claude/settings.json` `env`. This removes the reliance on each agent passing `timeout`. It does not stop a message-triggered move.
3. Option B (no background moves at all): `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` in `.claude/settings.json` `env`. Trade-offs: a command that exceeds its timeout is killed (so keep timeouts above the job length), the orchestrator's Agent calls wait (fine for serial jobs), and `run_in_background` is gone. This is the only documented switch that stops the move.
4. For AGENTS.md (suggested text, not yet written): "Run each long job as a foreground Bash call with an explicit `timeout` at least 1.5× the expected run time (max 600000). Do not send messages to a subagent while it has a Bash call running; a message moves the call to the background. If a call is moved to the background, do not poll it; wait for its completion notification and stop the wait with TaskStop if it hangs."

Do not change global settings (`~/.claude/settings.json`) without Alexey's go-ahead; these settings change every project.

## Open uncertainties

- The 26 s move: no source explains it. The SendMessage link is inferred from one tool-result sentence.
- Whether `BASH_DEFAULT_TIMEOUT_MS` changes the timeout a subagent gets when it passes its own `timeout` (the explicit param should win; not tested here).
- Whether the early 3-min move for interactive background subagents applies to this orchestrator setup (sourced, but how it interacts with the explicit timeout is not documented).
- Changelog after v2.1.318 and the 2.1.332 release notes were not read.

## Sources

- Claude Code tools reference (Bash timeout, background commands, time limits): https://code.claude.com/docs/en/tools-reference (read 2026-12-18)
- Environment variables reference: https://code.claude.com/docs/en/env-vars (read 2026-12-18, via the settings fetch)
- Interactive mode, "How backgrounding works": https://code.claude.com/docs/en/interactive-mode (read 2026-12-18)
- Subagents, "Run subagents in foreground or background": https://code.claude.com/docs/en/sub-agents (read 2026-12-18)
- Headless / Agent SDK, background tasks at exit and bare mode: https://code.claude.com/docs/en/headless (read 2026-12-18)
- Issue #109754, background subagents' Bash moved at timeout, never stopped: https://github.com/anthropics/claude-code/issues/109754 (read 2026-12-18)
- Issue #98092, timed-out commands run unbounded: https://github.com/anthropics/claude-code/issues/98092 (read 2026-12-18)
- Issue #108551, subagent exit orphans processes (search snippet only): https://github.com/anthropics/claude-code/issues/108551
- Issue #104986, background subagent killed at first Bash call (search snippet only): https://github.com/anthropics/claude-code/issues/104986
- Issue #89044, completion notifications for auto-backgrounded commands in subagents (search snippet only): https://github.com/anthropics/claude-code/issues/89044
- Changelog, v2.1.325 (read to v2.1.318 only): https://raw.githubusercontent.com/anthropics/claude-code/v2.1.325/CHANGELOG.md
