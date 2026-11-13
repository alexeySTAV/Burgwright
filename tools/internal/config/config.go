// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package config parses bwtool's command line into a typed Config.
package config

import (
	"errors"
	"flag"
	"fmt"
	"io"
)

// Command names a bwtool subcommand.
type Command string

const (
	CmdProvenance    Command = "provenance"
	CmdDetlint       Command = "detlint"
	CmdUpstreamFetch Command = "upstream fetch"
	CmdHelp          Command = "help"
)

// Config is the validated command line.
type Config struct {
	Command Command
	Root    string
}

// ErrUsage marks invalid arguments (exit code 2).
var ErrUsage = errors.New("usage error")

// Usage is printed by --help and on argument errors.
const Usage = `Usage: bwtool <command> [--root <dir>]

Commands:
  provenance       check SPDX and Provenance headers of every .ts/.go file under packages/ and tools/
  detlint          forbid non-deterministic and non-det.ts transcendental APIs in packages/*/src (not cli)
  upstream fetch   clone each non-excluded upstream into .upstream/<name> at its pinned commit

Exit codes: 0 clean, 1 unexpected error, 2 bad arguments, 3 findings.
`

// Parse turns os.Args[1:] into a Config.
func Parse(args []string) (Config, error) {
	if len(args) == 0 {
		return Config{}, fmt.Errorf("%w: missing command", ErrUsage)
	}
	var cmd Command
	rest := args[1:]
	switch args[0] {
	case "-h", "--help", "help":
		return Config{Command: CmdHelp}, nil
	case "provenance":
		cmd = CmdProvenance
	case "detlint":
		cmd = CmdDetlint
	case "upstream":
		if len(args) < 2 || args[1] != "fetch" {
			return Config{}, fmt.Errorf("%w: expected \"upstream fetch\"", ErrUsage)
		}
		cmd = CmdUpstreamFetch
		rest = args[2:]
	default:
		return Config{}, fmt.Errorf("%w: unknown command %q", ErrUsage, args[0])
	}
	fs := flag.NewFlagSet("bwtool "+string(cmd), flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	root := fs.String("root", ".", "repository root")
	if err := fs.Parse(rest); err != nil {
		return Config{}, fmt.Errorf("%w: %v", ErrUsage, err)
	}
	if fs.NArg() > 0 {
		return Config{}, fmt.Errorf("%w: unexpected argument %q", ErrUsage, fs.Arg(0))
	}
	return Config{Command: cmd, Root: *root}, nil
}
