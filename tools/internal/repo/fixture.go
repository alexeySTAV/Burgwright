// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package repo

import (
	"os"
	"path/filepath"
)

// WriteFixture writes files (slash paths → contents) under root. Used by tests of several packages.
func WriteFixture(root string, files map[string]string) error {
	for p, c := range files {
		full := filepath.Join(root, filepath.FromSlash(p))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			return err
		}
		if err := os.WriteFile(full, []byte(c), 0o644); err != nil {
			return err
		}
	}
	return nil
}

// FixtureManifest and FixtureProvenance are a minimal valid manifest/PROVENANCE.md pair for tests.
const FixtureManifest = `{"upstreams":[
 {"name":"Up","url":"https://example.invalid/up","commit":"0123456789abcdef0123456789abcdef01234567","license":"MIT","policy":"ideas-only","note":""},
 {"name":"Bad","url":"https://example.invalid/bad","commit":"89abcdef0123456789abcdef0123456789abcdef","license":"?","policy":"excluded","note":""}]}`

const FixtureProvenance = "# P\n\n## Upstreams\n\n| Name | URL |\n|---|---|\n| Up | x |\n| Bad | x |\n\n## References\n\n| Key | Source |\n|---|---|\n| paper | x |\n\n## Modules implementing an upstream idea\n\n| Module | Source |\n|---|---|\n| `packages/core/src/idea/` | Up |\n"
