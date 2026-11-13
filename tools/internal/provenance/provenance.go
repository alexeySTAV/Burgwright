// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package provenance implements `bwtool provenance` (FR-04, §7.6): every .ts and .go file under
// packages/ and tools/ starts with an SPDX line and a Provenance line naming known idea sources.
package provenance

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"burgwright/tools/internal/repo"
)

const spdx = "// SPDX-License-Identifier: GPL-3.0-or-later"

var (
	upstreamSrc = regexp.MustCompile(`^([A-Za-z0-9_.-]+)@([0-9a-f]{7,40}) (\S.*)$`)
	refSrc      = regexp.MustCompile(`^ref:([A-Za-z0-9_.-]+)$`)
)

// Check returns every header finding under root.
func Check(root string) ([]repo.Finding, error) {
	manifest, err := repo.LoadManifest(root)
	if err != nil {
		return nil, err
	}
	tables, err := repo.LoadProvenance(root)
	if err != nil {
		return nil, err
	}
	var findings []repo.Finding
	for _, u := range manifest.Upstreams {
		if !tables.Upstreams[u.Name] {
			findings = append(findings, repo.Finding{Path: "PROVENANCE.md", Line: 1, Message: fmt.Sprintf("upstream %q from tools/upstream.json is missing from the Upstreams table", u.Name)})
		}
	}
	files, err := repo.SourceFiles(root, []string{"packages", "tools"}, []string{".ts", ".go"})
	if err != nil {
		return nil, err
	}
	for _, f := range files {
		lines, err := firstLines(filepath.Join(root, filepath.FromSlash(f)), 3)
		if err != nil {
			return nil, err
		}
		findings = append(findings, checkHeader(f, lines, manifest, tables)...)
	}
	repo.SortFindings(findings)
	return findings, nil
}

func firstLines(path string, n int) ([]string, error) {
	fh, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer fh.Close()
	var out []string
	sc := bufio.NewScanner(fh)
	sc.Buffer(make([]byte, 64*1024), 1024*1024)
	for len(out) < n && sc.Scan() {
		out = append(out, strings.TrimRight(sc.Text(), "\r"))
	}
	return out, sc.Err()
}

func checkHeader(path string, lines []string, m repo.Manifest, t repo.Tables) []repo.Finding {
	off := 0
	if len(lines) > 0 && strings.HasPrefix(lines[0], "#!") {
		off = 1
	}
	at := func(i int) string {
		if off+i < len(lines) {
			return lines[off+i]
		}
		return ""
	}
	bad := func(line int, msg string) []repo.Finding {
		return []repo.Finding{{Path: path, Line: off + line + 1, Message: msg}}
	}
	if at(0) != spdx {
		return bad(0, "missing license header: first line must be \""+spdx+"\"")
	}
	prov, ok := strings.CutPrefix(at(1), "// Provenance: ")
	if !ok {
		return bad(1, "missing provenance header: second line must be \"// Provenance: original\" or \"// Provenance: idea — …\"")
	}
	if prov == "original" {
		return nil
	}
	ideas, ok := strings.CutPrefix(prov, "idea — ")
	if !ok || strings.TrimSpace(ideas) == "" {
		return bad(1, fmt.Sprintf("malformed provenance %q: want \"original\" or \"idea — <source>[; <source>]\"", prov))
	}
	var out []repo.Finding
	for _, src := range strings.Split(ideas, ";") {
		src = strings.TrimSpace(src)
		if mm := refSrc.FindStringSubmatch(src); mm != nil {
			if !t.References[mm[1]] {
				out = append(out, bad(1, fmt.Sprintf("unknown idea source ref:%s (not in PROVENANCE.md References)", mm[1]))...)
			}
			continue
		}
		mm := upstreamSrc.FindStringSubmatch(src)
		if mm == nil {
			out = append(out, bad(1, fmt.Sprintf("malformed idea source %q: want <upstream>@<short-commit> <path> or ref:<key>", src))...)
			continue
		}
		u, found := m.Find(mm[1])
		switch {
		case !found || !t.Upstreams[mm[1]]:
			out = append(out, bad(1, fmt.Sprintf("unknown idea source %q (must be in tools/upstream.json and PROVENANCE.md)", mm[1]))...)
		case u.Policy == "excluded":
			out = append(out, bad(1, fmt.Sprintf("idea source %q is excluded", mm[1]))...)
		case !strings.HasPrefix(u.Commit, mm[2]):
			out = append(out, bad(1, fmt.Sprintf("commit %s is not the pinned commit of %s", mm[2], mm[1]))...)
		}
	}
	if !hasModuleRow(path, t.Modules) {
		out = append(out, bad(1, "implements an upstream idea but has no row in PROVENANCE.md's module table")...)
	}
	return out
}

func hasModuleRow(path string, modules []string) bool {
	for _, m := range modules {
		m = strings.TrimSuffix(m, "/")
		if path == m || strings.HasPrefix(path, m+"/") {
			return true
		}
	}
	return false
}
