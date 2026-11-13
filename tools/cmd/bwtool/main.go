// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Command bwtool is Burgwright's repository tool: provenance and determinism checks, upstream fetch.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"

	"burgwright/tools/internal/app"
	"burgwright/tools/internal/config"
)

func main() {
	cfg, err := config.Parse(os.Args[1:])
	if err != nil {
		fmt.Fprintf(os.Stderr, "bwtool: %v\n\n%s", err, config.Usage)
		if errors.Is(err, config.ErrUsage) {
			os.Exit(app.ExitUsage)
		}
		os.Exit(app.ExitUnexpected)
	}
	os.Exit(app.Run(context.Background(), cfg, os.Stdout, os.Stderr))
}
