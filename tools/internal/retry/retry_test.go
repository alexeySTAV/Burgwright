// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package retry

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestDelaySchedule(t *testing.T) {
	p := Default
	if d := p.Delay(1, 0.5); d != time.Second {
		t.Fatalf("delay(1) = %v", d)
	}
	if d := p.Delay(2, 0.5); d != 2*time.Second {
		t.Fatalf("delay(2) = %v", d)
	}
	if d := p.Delay(10, 0.5); d != 30*time.Second {
		t.Fatalf("delay(10) = %v, want cap", d)
	}
	if lo, hi := p.Delay(1, 0), p.Delay(1, 0.999999); lo < 900*time.Millisecond || hi > 1100*time.Millisecond {
		t.Fatalf("jitter out of ±10%%: %v %v", lo, hi)
	}
}

func TestRetryable(t *testing.T) {
	cases := map[string]bool{
		"fatal: unable to access 'x': Could not resolve host: github.com":           true,
		"error: RPC failed; HTTP 503 curl 22 The requested URL returned error: 503": true,
		"fatal: repository 'x' not found":                                           false,
		"remote: Repository not found.":                                             false,
		"fatal: Authentication failed for 'x'":                                      false,
		"fatal: reference is not a tree: deadbeef":                                  false,
		"something else": false,
	}
	for in, want := range cases {
		if got := Retryable(in); got != want {
			t.Errorf("Retryable(%q) = %v, want %v", in, got, want)
		}
	}
}

func TestDoRetriesNetworkOnly(t *testing.T) {
	noSleep := func(context.Context, time.Duration) error { return nil }
	var logs []string
	logf := func(level, f string, a ...any) { logs = append(logs, level) }

	n := 0
	err := Do(context.Background(), Default, "clone", logf, noSleep, func(context.Context) error {
		n++
		return &CommandError{Err: errors.New("exit 128"), Stderr: "Connection reset by peer"}
	})
	if err == nil || n != 3 {
		t.Fatalf("network failure: n=%d err=%v", n, err)
	}
	if len(logs) != 3 || logs[0] != "WARNING" || logs[2] != "ERROR" {
		t.Fatalf("logs = %v", logs)
	}

	n = 0
	err = Do(context.Background(), Default, "clone", logf, noSleep, func(context.Context) error {
		n++
		return &CommandError{Err: errors.New("exit 128"), Stderr: "remote: Repository not found."}
	})
	if err == nil || n != 1 {
		t.Fatalf("permanent failure retried: n=%d", n)
	}

	n = 0
	err = Do(context.Background(), Default, "clone", logf, noSleep, func(context.Context) error {
		n++
		if n < 2 {
			return &CommandError{Err: errors.New("exit 128"), Stderr: "operation timed out"}
		}
		return nil
	})
	if err != nil || n != 2 {
		t.Fatalf("recovering failure: n=%d err=%v", n, err)
	}
}
