// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package provenance

import (
	"strings"
	"testing"

	"burgwright/tools/internal/repo"
)

const hdr = "// SPDX-License-Identifier: GPL-3.0-or-later\n"

func run(t *testing.T, files map[string]string) []repo.Finding {
	t.Helper()
	root := t.TempDir()
	all := map[string]string{"tools/upstream.json": repo.FixtureManifest, "PROVENANCE.md": repo.FixtureProvenance}
	for k, v := range files {
		all[k] = v
	}
	if err := repo.WriteFixture(root, all); err != nil {
		t.Fatal(err)
	}
	f, err := Check(root)
	if err != nil {
		t.Fatal(err)
	}
	return f
}

func expectOne(t *testing.T, got []repo.Finding, path, substr string) {
	t.Helper()
	if len(got) != 1 || got[0].Path != path || !strings.Contains(got[0].Message, substr) {
		t.Fatalf("want one finding at %s containing %q, got %v", path, substr, got)
	}
}

func TestCleanTree(t *testing.T) {
	got := run(t, map[string]string{
		"packages/core/src/a.ts":          hdr + "// Provenance: original\nexport {};\n",
		"packages/cli/src/main.ts":        "#!/usr/bin/env node\n" + hdr + "// Provenance: original\n",
		"tools/x/x.go":                    hdr + "// Provenance: original\npackage x\n",
		"packages/core/src/idea/b.ts":     hdr + "// Provenance: idea — Up@0123456 src/Foo.hx; ref:paper\n",
		"packages/core/node_modules/z.ts": "no header, skipped\n",
	})
	if len(got) != 0 {
		t.Fatalf("unexpected findings: %v", got)
	}
}

func TestMissingLicenseHeader(t *testing.T) {
	got := run(t, map[string]string{"packages/core/src/a.ts": "// Provenance: original\n"})
	expectOne(t, got, "packages/core/src/a.ts", "missing license header")
}

func TestMissingProvenanceLine(t *testing.T) {
	got := run(t, map[string]string{"tools/x/x.go": hdr + "package x\n"})
	expectOne(t, got, "tools/x/x.go", "missing provenance header")
}

func TestUnknownIdeaSource(t *testing.T) {
	got := run(t, map[string]string{"packages/core/src/idea/c.ts": hdr + "// Provenance: idea — Nope@0123456 a.hx\n"})
	expectOne(t, got, "packages/core/src/idea/c.ts", "unknown idea source \"Nope\"")
}

func TestUnknownReference(t *testing.T) {
	got := run(t, map[string]string{"packages/core/src/idea/c.ts": hdr + "// Provenance: idea — ref:missing\n"})
	expectOne(t, got, "packages/core/src/idea/c.ts", "unknown idea source ref:missing")
}

func TestExcludedAndWrongCommit(t *testing.T) {
	got := run(t, map[string]string{"packages/core/src/idea/c.ts": hdr + "// Provenance: idea — Bad@89abcdef x\n"})
	expectOne(t, got, "packages/core/src/idea/c.ts", "excluded")
	got = run(t, map[string]string{"packages/core/src/idea/c.ts": hdr + "// Provenance: idea — Up@fffffff x\n"})
	expectOne(t, got, "packages/core/src/idea/c.ts", "not the pinned commit")
}

func TestIdeaWithoutModuleRow(t *testing.T) {
	got := run(t, map[string]string{"packages/core/src/other/c.ts": hdr + "// Provenance: idea — ref:paper\n"})
	expectOne(t, got, "packages/core/src/other/c.ts", "no row in PROVENANCE.md")
}

func TestManifestUpstreamMissingFromProvenance(t *testing.T) {
	root := t.TempDir()
	prov := strings.Replace(repo.FixtureProvenance, "| Bad | x |\n", "", 1)
	if err := repo.WriteFixture(root, map[string]string{"tools/upstream.json": repo.FixtureManifest, "PROVENANCE.md": prov}); err != nil {
		t.Fatal(err)
	}
	got, err := Check(root)
	if err != nil {
		t.Fatal(err)
	}
	expectOne(t, got, "PROVENANCE.md", "\"Bad\"")
}
