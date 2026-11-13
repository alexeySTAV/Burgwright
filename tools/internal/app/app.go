// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package app runs bwtool commands.
package app

import (
	"context"
	"fmt"
	"io"

	"burgwright/tools/internal/config"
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
	default:
		fmt.Fprintf(stderr, "bwtool: %s is not implemented yet\n", cfg.Command)
		return ExitUnexpected
	}
}
