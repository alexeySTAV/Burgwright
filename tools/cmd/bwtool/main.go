// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Command bwtool is Burgwright's repository tool: provenance and determinism checks, upstream fetch.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"syscall"

	"burgwright/tools/internal/app"
	"burgwright/tools/internal/config"
)

func main() {
	os.Exit(run())
}

func run() int {
	cfg, err := config.Parse(os.Args[1:])
	if err != nil {
		fmt.Fprintf(os.Stderr, "bwtool: %v\n\n%s", err, config.Usage)
		if errors.Is(err, config.ErrUsage) {
			return app.ExitUsage
		}
		return app.ExitUnexpected
	}
	// §9e: SIGINT/SIGTERM cancel the context; subprocesses are killed and partial clones removed.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	code := app.Run(ctx, cfg, os.Stdout, os.Stderr)
	if ctx.Err() != nil && code != app.ExitOK {
		fmt.Fprintln(os.Stderr, "bwtool: interrupted")
		return 130
	}
	return code
}
