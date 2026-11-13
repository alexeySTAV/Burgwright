// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original

package config

import (
	"errors"
	"testing"
)

func TestParse(t *testing.T) {
	c, err := Parse([]string{"upstream", "fetch", "--root", "/x"})
	if err != nil || c.Command != CmdUpstreamFetch || c.Root != "/x" {
		t.Fatalf("%v %v", c, err)
	}
	c, err = Parse([]string{"detlint"})
	if err != nil || c.Root != "." {
		t.Fatalf("%v %v", c, err)
	}
	for _, bad := range [][]string{{}, {"nope"}, {"upstream"}, {"detlint", "extra"}, {"provenance", "--bogus"}} {
		if _, err := Parse(bad); !errors.Is(err, ErrUsage) {
			t.Errorf("Parse(%v) = %v, want ErrUsage", bad, err)
		}
	}
}
