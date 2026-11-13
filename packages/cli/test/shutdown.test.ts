// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { logLines, spawnCli, tempDir } from "./helpers.ts";

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  test(`${sig} during generate leaves no partial file and exits 130`, async () => {
    const dir = tempDir();
    const out = join(dir, "out.burg.json");
    const child = spawnCli(["generate", "--preset", "test-hamlet", "--seed", "s1", "--out", out], {
      BURGWRIGHT_TEST_DELAY_MS: "20000",
    });
    let stderr = "";
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    // Wait until the temp file exists: we are inside the atomic-write window.
    const deadline = Date.now() + 15_000;
    while (!readdirSync(dir).some((f) => f.includes(".tmp-"))) {
      assert.ok(Date.now() < deadline, `temp file never appeared; stderr: ${stderr}`);
      await new Promise((r) => setTimeout(r, 20));
    }
    child.kill(sig);
    const code = await new Promise<number | null>((r) => child.on("close", (c) => r(c)));
    assert.equal(code, 130);
    assert.deepEqual(readdirSync(dir), [], "no output and no temp file");
    assert.equal(existsSync(out), false);
    const msgs = logLines(stderr).map((l) => l.message);
    assert.ok(msgs.includes(`Shutdown signal received: ${sig}`), msgs.join("|"));
    assert.equal(msgs.at(-1), "Shutdown complete");
  });
}
