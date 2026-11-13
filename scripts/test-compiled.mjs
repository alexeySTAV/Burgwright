// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Fallback test runner for Node versions without built-in type stripping (§4 "TS execution on Node 22").
// Bundles every test file (and the CLI entry) with esbuild into .test-build/, mirroring the source tree,
// then runs node:test on the bundles. Normal runs use `npm test`, which needs no compile step.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { cpSync, globSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const outRoot = ".test-build";
rmSync(outRoot, { recursive: true, force: true });
const tests = globSync("packages/*/test/**/*.test.ts").sort();
const entries = [...tests, "packages/cli/src/main.ts"];
for (const pkg of globSync("packages/*/package.json")) {
  mkdirSync(join(outRoot, dirname(pkg)), { recursive: true });
  cpSync(pkg, join(outRoot, pkg));
}
await build({
  entryPoints: entries,
  outdir: outRoot,
  outbase: ".",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "bundle",
  logLevel: "warning",
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
const files = tests.map((t) => join(outRoot, t.replace(/\.ts$/, ".mjs")));
const r = spawnSync(process.execPath, ["--test", "--test-reporter=dot", ...files], {
  stdio: "inherit",
  env: { ...process.env, BURGWRIGHT_CLI_ENTRY: join(process.cwd(), outRoot, "packages/cli/src/main.mjs") },
});
process.exit(r.status ?? 1);
