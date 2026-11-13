// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package retry implements the §9b retry policy for bwtool's git subprocesses.
package retry

import (
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"strings"
	"time"
)

// Policy is the retry schedule. All values are [OVERRIDE IF NEEDED] per §9b.
type Policy struct {
	MaxAttempts    int
	InitialBackoff time.Duration
	MaxDelay       time.Duration
	Jitter         float64 // ±fraction, e.g. 0.10
}

// Default is the §9b policy: 3 attempts, 1 s initial, exponential, ±10 % jitter, 30 s cap.
var Default = Policy{MaxAttempts: 3, InitialBackoff: time.Second, MaxDelay: 30 * time.Second, Jitter: 0.10}

// Delay returns the pause before retry n (n = 1 for the first retry): initial × 2^(n-1), capped,
// with jitter drawn from rnd in [0,1).
func (p Policy) Delay(n int, rnd float64) time.Duration {
	d := float64(p.InitialBackoff) * float64(uint64(1)<<uint(max(n-1, 0)))
	if d > float64(p.MaxDelay) {
		d = float64(p.MaxDelay)
	}
	d *= 1 + p.Jitter*(2*rnd-1)
	if d > float64(p.MaxDelay) {
		d = float64(p.MaxDelay)
	}
	return time.Duration(d)
}

// CommandError is a failed subprocess with its captured stderr.
type CommandError struct {
	Err    error
	Stderr string
}

func (e *CommandError) Error() string {
	return fmt.Sprintf("%v: %s", e.Err, strings.TrimSpace(e.Stderr))
}
func (e *CommandError) Unwrap() error { return e.Err }

var networkMarkers = []string{
	"timed out", "timeout", "could not resolve host", "connection reset", "connection refused",
	"temporary failure in name resolution", "the remote end hung up unexpectedly",
	"http 429", "http 502", "http 503", "http 504",
	"error: 429", "error: 502", "error: 503", "error: 504",
	"returned error: 429", "returned error: 502", "returned error: 503", "returned error: 504",
}

var permanentMarkers = []string{
	"repository not found", "not our ref", "unadvertised object", "authentication failed",
	"could not read username", "permission denied", "unknown revision", "did not match any",
	"reference is not a tree", "couldn't find remote ref",
}

// Retryable reports whether stderr of a failed git command is a network-class failure (§9b).
// Permanent failures (unknown commit, repository not found, authentication) are never retried.
func Retryable(stderr string) bool {
	s := strings.ToLower(stderr)
	for _, m := range permanentMarkers {
		if strings.Contains(s, m) {
			return false
		}
	}
	for _, m := range networkMarkers {
		if strings.Contains(s, m) {
			return true
		}
	}
	return false
}

// Logf receives per-attempt messages: level is "WARNING" or "ERROR".
type Logf func(level, format string, args ...any)

// Do runs fn up to p.MaxAttempts times, retrying only CommandErrors whose stderr is Retryable.
func Do(ctx context.Context, p Policy, what string, logf Logf, sleep func(context.Context, time.Duration) error, fn func(context.Context) error) error {
	if sleep == nil {
		sleep = sleepCtx
	}
	var last error
	for attempt := 1; attempt <= p.MaxAttempts; attempt++ {
		if err := ctx.Err(); err != nil {
			return err
		}
		last = fn(ctx)
		if last == nil {
			return nil
		}
		var ce *CommandError
		retryable := errors.As(last, &ce) && Retryable(ce.Stderr) && ctx.Err() == nil
		if !retryable || attempt == p.MaxAttempts {
			break
		}
		logf("WARNING", "attempt %d/%d %s failed: %v", attempt, p.MaxAttempts, what, last)
		if err := sleep(ctx, p.Delay(attempt, rand.Float64())); err != nil {
			return err
		}
	}
	logf("ERROR", "%s failed: %v", what, last)
	return last
}

func sleepCtx(ctx context.Context, d time.Duration) error {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.C:
		return nil
	}
}
