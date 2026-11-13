// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package upstream implements `bwtool upstream fetch` (FR-02): clone every non-excluded upstream
// into .upstream/<name> at its pinned commit, for reading only.
package upstream

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"burgwright/tools/internal/repo"
	"burgwright/tools/internal/retry"
)

// Git runs git with args in dir and returns trimmed stdout, or a *retry.CommandError.
type Git func(ctx context.Context, dir string, args ...string) (string, error)

// RealGit runs the system git.
func RealGit(ctx context.Context, dir string, args ...string) (string, error) {
	cmd := exec.CommandContext(ctx, "git", args...)
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	var out, errb bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &errb
	if err := cmd.Run(); err != nil {
		return "", &retry.CommandError{Err: fmt.Errorf("git %s: %w", strings.Join(args, " "), err), Stderr: errb.String()}
	}
	return strings.TrimSpace(out.String()), nil
}

// Options configure Fetch; zero values mean the defaults.
type Options struct {
	Git    Git
	Policy retry.Policy
	Sleep  func(context.Context, time.Duration) error
	Log    io.Writer
}

// Fetch clones or updates each non-excluded upstream. Partial clones are removed on failure or
// cancellation. It returns the first error after trying every upstream.
func Fetch(ctx context.Context, root string, o Options) error {
	if o.Git == nil {
		o.Git = RealGit
	}
	if o.Policy.MaxAttempts == 0 {
		o.Policy = retry.Default
	}
	if o.Log == nil {
		o.Log = io.Discard
	}
	logf := func(level, format string, args ...any) {
		fmt.Fprintf(o.Log, "%s %s\n", level, fmt.Sprintf(format, args...))
	}
	m, err := repo.LoadManifest(root)
	if err != nil {
		return err
	}
	dir := filepath.Join(root, ".upstream")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	var firstErr error
	for _, u := range m.Upstreams {
		if u.Policy == "excluded" {
			logf("INFO", "%s: excluded, skipped", u.Name)
			continue
		}
		if err := fetchOne(ctx, dir, u, o, logf); err != nil {
			if firstErr == nil {
				firstErr = fmt.Errorf("%s: %w", u.Name, err)
			}
			if ctx.Err() != nil {
				return ctx.Err()
			}
		}
	}
	return firstErr
}

func fetchOne(ctx context.Context, dir string, u repo.Upstream, o Options, logf retry.Logf) error {
	target := filepath.Join(dir, u.Name)
	if _, err := os.Stat(filepath.Join(target, ".git")); err == nil {
		head, err := o.Git(ctx, target, "rev-parse", "HEAD")
		if err == nil && head == u.Commit {
			logf("INFO", "%s: already at %s", u.Name, u.Commit)
			return nil
		}
		if _, err := o.Git(ctx, target, "cat-file", "-e", u.Commit+"^{commit}"); err != nil {
			if err := retry.Do(ctx, o.Policy, "fetch "+u.Name, logf, o.Sleep, func(ctx context.Context) error {
				_, err := o.Git(ctx, target, "fetch", "--quiet", "origin")
				return err
			}); err != nil {
				return err
			}
		}
		if _, err := o.Git(ctx, target, "checkout", "--quiet", "--detach", u.Commit); err != nil {
			return err
		}
		logf("INFO", "%s: checked out %s", u.Name, u.Commit)
		return nil
	}
	partial := filepath.Join(dir, fmt.Sprintf(".%s.partial-%d", u.Name, os.Getpid()))
	_ = os.RemoveAll(partial)
	defer os.RemoveAll(partial) // removes the partial clone on any failure or cancellation
	err := retry.Do(ctx, o.Policy, "clone "+u.Name, logf, o.Sleep, func(ctx context.Context) error {
		_ = os.RemoveAll(partial)
		_, err := o.Git(ctx, dir, "clone", "--quiet", "--no-checkout", u.URL, partial)
		return err
	})
	if err != nil {
		return err
	}
	if _, err := o.Git(ctx, partial, "checkout", "--quiet", "--detach", u.Commit); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := os.Rename(partial, target); err != nil {
		return err
	}
	logf("INFO", "%s: cloned at %s", u.Name, u.Commit)
	return nil
}
