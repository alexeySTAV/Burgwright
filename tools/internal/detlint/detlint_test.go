// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package detlint

import (
	"strings"
	"testing"

	"burgwright/tools/internal/repo"
)

func lint(t *testing.T, files map[string]string) []repo.Finding {
	t.Helper()
	root := t.TempDir()
	if err := repo.WriteFixture(root, files); err != nil {
		t.Fatal(err)
	}
	f, err := Check(root)
	if err != nil {
		t.Fatal(err)
	}
	return f
}

func TestMathRandom(t *testing.T) {
	got := lint(t, map[string]string{"packages/core/src/a.ts": "const x = 1;\nconst r = Math.random();\n"})
	if len(got) != 1 || got[0].Line != 2 || !strings.Contains(got[0].Message, "Math.random") {
		t.Fatalf("got %v", got)
	}
}

func TestDirectMathSin(t *testing.T) {
	got := lint(t, map[string]string{"packages/core/src/geom/a.ts": "export const s = Math.sin(1) + Math . atan2(1, 2);\n"})
	if len(got) != 2 || !strings.Contains(got[0].Message, "Math.atan2") && !strings.Contains(got[1].Message, "Math.atan2") {
		t.Fatalf("got %v", got)
	}
}

func TestDetModuleMayUseTranscendentals(t *testing.T) {
	got := lint(t, map[string]string{DetModule: "export const sin = (x: number) => Math.sin(x);\n"})
	if len(got) != 0 {
		t.Fatalf("got %v", got)
	}
	got = lint(t, map[string]string{DetModule: "export const r = Math.random();\n"})
	if len(got) != 1 {
		t.Fatalf("det.ts must still not use Math.random: %v", got)
	}
}

func TestClockAndCrypto(t *testing.T) {
	src := "a = Date.now();\nb = new Date();\nc = performance.now();\nd = crypto.getRandomValues(x);\ne = crypto.randomUUID();\nf = Date();\n"
	got := lint(t, map[string]string{"packages/core/src/a.ts": src})
	if len(got) != 6 {
		t.Fatalf("want 6 findings, got %v", got)
	}
}

func TestCommentsStringsAndOtherDirsIgnored(t *testing.T) {
	src := "// Math.random is banned\n/* Math.sin(\n Date.now() */\nconst s = \"Math.random()\";\nconst t = `x ${a} Math.cos(1)`;\nconst ok = Math.sqrt(2) + Math.floor(1);\nconst o = { getUpdate: 1 }.getUpdate;\n"
	got := lint(t, map[string]string{
		"packages/core/src/a.ts":    src,
		"packages/core/test/b.ts":   "Math.random();\n",
		"packages/cli/src/c.ts":     "Date.now();\n",
		"packages/layers/test/d.ts": "Math.sin(1);\n",
	})
	if len(got) != 0 {
		t.Fatalf("got %v", got)
	}
}

func TestTemplateExpressionsAreCode(t *testing.T) {
	got := lint(t, map[string]string{"packages/core/src/a.ts": "const t = `a ${Math.random()} b ${ {x:1}.x } c`;\nconst u = Math.exp(1);\n"})
	if len(got) != 2 || got[0].Line != 1 || got[1].Line != 2 {
		t.Fatalf("got %v", got)
	}
}

func TestPluginPackageIsLinted(t *testing.T) {
	got := lint(t, map[string]string{
		"packages/layers/src/organic/wards.ts": "import { sin } from \"@burgwright/core/math\";\nconst a = sin(1);\nconst b = Math.cos(1);\nconst r = Math.random();\n",
		"packages/layers/src/det.ts":           "export const s = Math.sin(1);\n",
		"packages/cli/src/plugins.ts":          "const t = Date.now();\n",
	})
	if len(got) != 3 {
		t.Fatalf("want 3 findings (cos, random, sin in a non-core det.ts), got %v", got)
	}
	for _, f := range got {
		if !strings.HasPrefix(f.Path, "packages/layers/src/") {
			t.Fatalf("unexpected path %s", f.Path)
		}
	}
	if got[0].Line != 1 || !strings.Contains(got[0].Message, "Math.sin") {
		t.Fatalf("only packages/core/src/math/det.ts may call Math.sin: %v", got[0])
	}
}

func TestPowerOperatorAndLogFamily(t *testing.T) {
	src := "a = x ** 2;\nb = x ** n;\nc = x ** 0.5;\nd = Math.log2(x);\ne = Math.log10(x) + Math.log1p(x) + Math.expm1(x);\nf = Math.pow(x, 2);\ng = x ** (1 / 3);\nh = x ** -1;\n"
	got := lint(t, map[string]string{"packages/core/src/a.ts": src})
	lines := map[int]int{}
	for _, f := range got {
		lines[f.Line]++
	}
	want := map[int]int{2: 1, 3: 1, 4: 1, 5: 3, 6: 1, 7: 1}
	if len(lines) != len(want) {
		t.Fatalf("got %v", got)
	}
	for l, n := range want {
		if lines[l] != n {
			t.Fatalf("line %d: want %d findings, got %v", l, n, got)
		}
	}
}
