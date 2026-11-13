// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package upstream

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"burgwright/tools/internal/repo"
	"burgwright/tools/internal/retry"
)

type fakeGit struct {
	calls     []string
	cloneErrs []string // stderr for successive clone failures
}

func (f *fakeGit) run(ctx context.Context, dir string, args ...string) (string, error) {
	f.calls = append(f.calls, strings.Join(args, " "))
	switch args[0] {
	case "clone":
		if len(f.cloneErrs) > 0 {
			e := f.cloneErrs[0]
			f.cloneErrs = f.cloneErrs[1:]
			return "", &retry.CommandError{Err: errors.New("exit 128"), Stderr: e}
		}
		dest := args[len(args)-1]
		return "", os.MkdirAll(filepath.Join(dest, ".git"), 0o755)
	case "rev-parse":
		return "0123456789abcdef0123456789abcdef01234567", nil
	}
	return "", nil
}

func setup(t *testing.T) string {
	root := t.TempDir()
	if err := repo.WriteFixture(root, map[string]string{"tools/upstream.json": repo.FixtureManifest}); err != nil {
		t.Fatal(err)
	}
	return root
}

func noSleep(context.Context, time.Duration) error { return nil }

func TestFetchClonesNonExcludedAtPin(t *testing.T) {
	root := setup(t)
	g := &fakeGit{cloneErrs: []string{"fatal: Could not resolve host: example.invalid"}}
	if err := Fetch(context.Background(), root, Options{Git: g.run, Sleep: noSleep}); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, ".upstream", "Up", ".git")); err != nil {
		t.Fatal("Up not cloned")
	}
	if _, err := os.Stat(filepath.Join(root, ".upstream", "Bad")); err == nil {
		t.Fatal("excluded upstream was cloned")
	}
	clones := 0
	for _, c := range g.calls {
		if strings.HasPrefix(c, "clone") {
			clones++
		}
	}
	if clones != 2 {
		t.Fatalf("want 2 clone attempts (1 retry), got %d: %v", clones, g.calls)
	}
	if !strings.Contains(strings.Join(g.calls, "\n"), "checkout --quiet --detach 0123456789abcdef0123456789abcdef01234567") {
		t.Fatalf("not checked out at pin: %v", g.calls)
	}
	// second run: already at the pin
	g2 := &fakeGit{}
	if err := Fetch(context.Background(), root, Options{Git: g2.run, Sleep: noSleep}); err != nil {
		t.Fatal(err)
	}
	if len(g2.calls) != 1 || g2.calls[0] != "rev-parse HEAD" {
		t.Fatalf("expected only rev-parse, got %v", g2.calls)
	}
}

func TestFetchPermanentFailureLeavesNoPartial(t *testing.T) {
	root := setup(t)
	g := &fakeGit{cloneErrs: []string{"remote: Repository not found."}}
	if err := Fetch(context.Background(), root, Options{Git: g.run, Sleep: noSleep}); err == nil {
		t.Fatal("expected error")
	}
	entries, _ := os.ReadDir(filepath.Join(root, ".upstream"))
	if len(entries) != 0 {
		t.Fatalf("partial clone left behind: %v", entries)
	}
}

func TestFetchCancelled(t *testing.T) {
	root := setup(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := Fetch(ctx, root, Options{Git: (&fakeGit{}).run, Sleep: noSleep}); !errors.Is(err, context.Canceled) {
		t.Fatalf("want context.Canceled, got %v", err)
	}
	entries, _ := os.ReadDir(filepath.Join(root, ".upstream"))
	if len(entries) != 0 {
		t.Fatalf("partial clone left behind: %v", entries)
	}
}
