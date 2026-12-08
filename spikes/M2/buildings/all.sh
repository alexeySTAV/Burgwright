#!/bin/sh
# reruns every number: node run.ts for both cases, then the side-by-side summary
cd "$(dirname "$0")"
node run.ts town s1 | grep sha256; node run.ts city s0 | grep sha256; node sum.ts
