// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

// Package repo holds what several bwtool checks share: findings, the upstream manifest,
// PROVENANCE.md tables and the source-file walk.
package repo

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// Finding is one problem at path:line (path is slash-separated, relative to the root).
type Finding struct {
	Path    string
	Line    int
	Message string
}

func (f Finding) String() string { return fmt.Sprintf("%s:%d: %s", f.Path, f.Line, f.Message) }

// SortFindings orders findings by path, then line, then message.
func SortFindings(fs []Finding) {
	sort.Slice(fs, func(i, j int) bool {
		if fs[i].Path != fs[j].Path {
			return fs[i].Path < fs[j].Path
		}
		if fs[i].Line != fs[j].Line {
			return fs[i].Line < fs[j].Line
		}
		return fs[i].Message < fs[j].Message
	})
}

// Upstream is one entry of tools/upstream.json.
type Upstream struct {
	Name    string `json:"name"`
	URL     string `json:"url"`
	Commit  string `json:"commit"`
	License string `json:"license"`
	Policy  string `json:"policy"`
	Note    string `json:"note"`
}

// Manifest is tools/upstream.json.
type Manifest struct {
	Upstreams []Upstream `json:"upstreams"`
}

// LoadManifest reads and validates tools/upstream.json under root.
func LoadManifest(root string) (Manifest, error) {
	var m Manifest
	b, err := os.ReadFile(filepath.Join(root, "tools", "upstream.json"))
	if err != nil {
		return m, err
	}
	dec := json.NewDecoder(strings.NewReader(string(b)))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&m); err != nil {
		return m, fmt.Errorf("tools/upstream.json: %w", err)
	}
	seen := map[string]bool{}
	for i, u := range m.Upstreams {
		switch {
		case u.Name == "" || seen[u.Name]:
			return m, fmt.Errorf("tools/upstream.json: upstream %d: empty or duplicate name %q", i, u.Name)
		case len(u.Commit) != 40 || strings.Trim(u.Commit, "0123456789abcdef") != "":
			return m, fmt.Errorf("tools/upstream.json: %s: commit must be a full 40-character SHA", u.Name)
		case u.Policy != "ideas-only" && u.Policy != "excluded":
			return m, fmt.Errorf("tools/upstream.json: %s: policy must be ideas-only or excluded", u.Name)
		case !strings.HasPrefix(u.URL, "https://"):
			return m, fmt.Errorf("tools/upstream.json: %s: url must be https", u.Name)
		}
		seen[u.Name] = true
	}
	return m, nil
}

// Find returns the upstream with the given name.
func (m Manifest) Find(name string) (Upstream, bool) {
	for _, u := range m.Upstreams {
		if u.Name == name {
			return u, true
		}
	}
	return Upstream{}, false
}

// Tables are the PROVENANCE.md tables, keyed by the first cell of each row (backticks stripped).
type Tables struct {
	Upstreams  map[string]bool
	References map[string]bool
	Modules    []string
}

// LoadProvenance parses PROVENANCE.md under root.
func LoadProvenance(root string) (Tables, error) {
	t := Tables{Upstreams: map[string]bool{}, References: map[string]bool{}}
	b, err := os.ReadFile(filepath.Join(root, "PROVENANCE.md"))
	if err != nil {
		return t, err
	}
	section := ""
	rowInSection := 0
	for _, line := range strings.Split(string(b), "\n") {
		trim := strings.TrimSpace(line)
		if strings.HasPrefix(trim, "## ") {
			section = strings.ToLower(strings.TrimSpace(trim[3:]))
			rowInSection = 0
			continue
		}
		if !strings.HasPrefix(trim, "|") {
			continue
		}
		rowInSection++
		if rowInSection <= 2 { // header and separator
			continue
		}
		cells := strings.Split(strings.Trim(trim, "|"), "|")
		key := strings.Trim(strings.TrimSpace(cells[0]), "`")
		if key == "" {
			continue
		}
		switch {
		case section == "upstreams":
			t.Upstreams[key] = true
		case section == "references":
			t.References[key] = true
		case strings.HasPrefix(section, "modules"):
			t.Modules = append(t.Modules, key)
		}
	}
	return t, nil
}

// SourceFiles lists files under root/dirs with one of exts, skipping dependency, build and
// VCS directories. Paths are slash-separated and relative to root, sorted.
func SourceFiles(root string, dirs []string, exts []string) ([]string, error) {
	skip := map[string]bool{"node_modules": true, ".git": true, ".test-build": true, "dist": true, "coverage": true, ".upstream": true, "testdata": true}
	var out []string
	for _, d := range dirs {
		base := filepath.Join(root, d)
		if _, err := os.Stat(base); os.IsNotExist(err) {
			continue
		}
		err := filepath.WalkDir(base, func(p string, e fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if e.IsDir() {
				if skip[e.Name()] {
					return filepath.SkipDir
				}
				return nil
			}
			for _, x := range exts {
				if strings.HasSuffix(p, x) {
					rel, err := filepath.Rel(root, p)
					if err != nil {
						return err
					}
					out = append(out, filepath.ToSlash(rel))
					break
				}
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	sort.Strings(out)
	return out, nil
}
