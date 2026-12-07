// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package detlint implements `bwtool detlint` (FR-13, amendment 3 C4): no non-deterministic APIs in
// packages/*/src except packages/cli/src, and transcendental Math only inside
// packages/core/src/math/det.ts (plugins import it from @burgwright/core/math).
package detlint

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"burgwright/tools/internal/repo"
)

// DetModule is the only file allowed to call transcendental Math functions.
const DetModule = "packages/core/src/math/det.ts"

type rule struct {
	re      *regexp.Regexp
	message string
	inDet   bool // also applies inside DetModule
	// notAfterNew skips matches preceded by the keyword "new" (reported by the new-Date rule instead).
	notAfterNew bool
}

var intLiteral = regexp.MustCompile(`^-?\s*\d+$`)

var rules = []rule{
	{regexp.MustCompile(`\bMath\s*\.\s*random\b`), "Math.random is non-deterministic; use a stream from streamFor()", true, false},
	{regexp.MustCompile(`\bDate\s*\.\s*now\b`), "Date.now reads the clock; generation must not", true, false},
	{regexp.MustCompile(`\bnew\s+Date\b`), "new Date reads the clock; generation must not", true, false},
	{regexp.MustCompile(`(^|[^.\w$])Date\s*\(`), "Date() reads the clock; generation must not", true, true},
	{regexp.MustCompile(`\bperformance\s*\.\s*now\b`), "performance.now reads the clock; generation must not", true, false},
	{regexp.MustCompile(`\bgetRandomValues\b`), "crypto.getRandomValues is non-deterministic", true, false},
	{regexp.MustCompile(`\brandomUUID\b`), "crypto.randomUUID is non-deterministic", true, false},
	{regexp.MustCompile(`\bMath\s*\.\s*(sin|cos|tan|asin|acos|atan|atan2|exp|log|pow|hypot|cbrt|sinh|cosh|tanh|log2|log10|log1p|expm1|asinh|acosh|atanh)\b`), "transcendental Math.%s outside math/det.ts; import it from math/det.ts", false, false},
	// `**` is pow(): allowed only with an integer-literal exponent (x ** 2), which engines evaluate exactly.
	{regexp.MustCompile(`\*\*=?\s*(-?\s*[\w.]+|[^\s\w])`), "operator ** with a non-integer-literal exponent is pow(); use math/det.ts or multiply out", false, false},
}

// inScope reports whether a file is generation code: under packages/<pkg>/src for every package
// except the CLI (FR-13 as amended by M1 amendment 3 C4).
func inScope(path string) bool {
	parts := strings.SplitN(path, "/", 4)
	return len(parts) == 4 && parts[0] == "packages" && parts[2] == "src" && parts[1] != "cli"
}

// Check returns every finding under root/packages/*/src, except packages/cli/src.
func Check(root string) ([]repo.Finding, error) {
	files, err := repo.SourceFiles(root, []string{"packages"}, []string{".ts"})
	if err != nil {
		return nil, err
	}
	var findings []repo.Finding
	for _, f := range files {
		if !inScope(f) {
			continue
		}
		b, err := os.ReadFile(filepath.Join(root, filepath.FromSlash(f)))
		if err != nil {
			return nil, err
		}
		findings = append(findings, CheckSource(f, string(b))...)
	}
	repo.SortFindings(findings)
	return findings, nil
}

// CheckSource lints one file's text. Comments and string contents are ignored.
func CheckSource(path, src string) []repo.Finding {
	code := StripCommentsAndStrings(src)
	isDet := path == DetModule
	var out []repo.Finding
	for i, line := range strings.Split(code, "\n") {
		for _, r := range rules {
			if isDet && !r.inDet {
				continue
			}
			for _, loc := range r.re.FindAllStringSubmatchIndex(line, -1) {
				if r.notAfterNew {
					at := loc[0] + strings.Index(line[loc[0]:loc[1]], "Date")
					if strings.HasSuffix(strings.TrimRight(line[:at], " \t"), "new") {
						continue
					}
				}
				if strings.HasPrefix(line[loc[0]:], "**") && len(loc) >= 4 && loc[2] >= 0 && intLiteral.MatchString(line[loc[2]:loc[3]]) {
					continue
				}
				m := []string{line[loc[0]:loc[1]]}
				if len(loc) >= 4 && loc[2] >= 0 {
					m = append(m, line[loc[2]:loc[3]])
				}
				msg := r.message
				if strings.Contains(msg, "%s") {
					msg = fmt.Sprintf(msg, m[1])
				}
				out = append(out, repo.Finding{Path: path, Line: i + 1, Message: msg})
			}
		}
	}
	return out
}

// StripCommentsAndStrings blanks comments and the contents of string and template literals
// (template ${…} expressions stay code), preserving newlines so line numbers survive.
// Regular-expression literals are not recognised; they are rare in core and harmless here.
func StripCommentsAndStrings(src string) string {
	b := []byte(src)
	out := make([]byte, len(b))
	copy(out, b)
	blank := func(i int) {
		if out[i] != '\n' {
			out[i] = ' '
		}
	}
	// stack of brace depths for nested template expressions
	var tmpl []int
	depth := 0
	i := 0
	n := len(b)
	inTemplate := func() bool { return len(tmpl) > 0 && tmpl[len(tmpl)-1] == -1 }
	for i < n {
		c := b[i]
		if inTemplate() {
			switch {
			case c == '\\' && i+1 < n:
				blank(i)
				blank(i + 1)
				i += 2
			case c == '`':
				tmpl = tmpl[:len(tmpl)-1]
				i++
			case c == '$' && i+1 < n && b[i+1] == '{':
				tmpl[len(tmpl)-1] = depth // now in an expression; resume template at this depth
				depth++
				i += 2
			default:
				blank(i)
				i++
			}
			continue
		}
		switch {
		case c == '/' && i+1 < n && b[i+1] == '/':
			for i < n && b[i] != '\n' {
				blank(i)
				i++
			}
		case c == '/' && i+1 < n && b[i+1] == '*':
			blank(i)
			blank(i + 1)
			i += 2
			for i < n && !(b[i] == '*' && i+1 < n && b[i+1] == '/') {
				blank(i)
				i++
			}
			if i < n {
				blank(i)
				blank(i + 1)
				i += 2
			}
		case c == '"' || c == '\'':
			q := c
			i++
			for i < n && b[i] != q && b[i] != '\n' {
				if b[i] == '\\' && i+1 < n {
					blank(i)
					i++
				}
				blank(i)
				i++
			}
			i++
		case c == '`':
			tmpl = append(tmpl, -1)
			i++
		case c == '{':
			depth++
			i++
		case c == '}':
			depth--
			if len(tmpl) > 0 && tmpl[len(tmpl)-1] == depth {
				tmpl[len(tmpl)-1] = -1 // back inside the template text
			}
			i++
		default:
			i++
		}
	}
	return string(out)
}
