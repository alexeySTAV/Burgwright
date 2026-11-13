// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package app runs bwtool commands.
package app

import (
	"context"
	"fmt"
	"io"

	"burgwright/tools/internal/config"
	"burgwright/tools/internal/detlint"
	"burgwright/tools/internal/provenance"
	"burgwright/tools/internal/repo"
	"burgwright/tools/internal/upstream"
)

// Exit codes (§7.8).
const (
	ExitOK         = 0
	ExitUnexpected = 1
	ExitUsage      = 2
	ExitFindings   = 3
)

// Run executes cfg and returns the exit code.
func Run(ctx context.Context, cfg config.Config, stdout, stderr io.Writer) int {
	switch cfg.Command {
	case config.CmdHelp:
		fmt.Fprint(stdout, config.Usage)
		return ExitOK
	case config.CmdProvenance:
		return report(provenance.Check(cfg.Root))(stdout, stderr, "provenance")
	case config.CmdDetlint:
		return report(detlint.Check(cfg.Root))(stdout, stderr, "detlint")
	case config.CmdUpstreamFetch:
		if err := upstream.Fetch(ctx, cfg.Root, upstream.Options{Log: stderr}); err != nil {
			fmt.Fprintf(stderr, "ERROR upstream fetch: %v\n", err)
			return ExitUnexpected
		}
		return ExitOK
	default:
		fmt.Fprintf(stderr, "bwtool: unknown command %q\n", cfg.Command)
		return ExitUsage
	}
}

func report(findings []repo.Finding, err error) func(stdout, stderr io.Writer, name string) int {
	return func(stdout, stderr io.Writer, name string) int {
		if err != nil {
			fmt.Fprintf(stderr, "bwtool %s: %v\n", name, err)
			return ExitUnexpected
		}
		for _, f := range findings {
			fmt.Fprintln(stdout, f.String())
		}
		if len(findings) > 0 {
			fmt.Fprintf(stderr, "bwtool %s: %d finding(s)\n", name, len(findings))
			return ExitFindings
		}
		return ExitOK
	}
}
