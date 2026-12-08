#!/bin/sh
# regenerates every PNG in out/
cd "$(dirname "$0")"
node render.ts town s1 1000; node render.ts city s0 1000
TAG=core node render.ts town s1 zoom 40 30 150 1000; TAG=core node render.ts city s0 zoom 40 30 150 1000; TAG=water node render.ts city s0 zoom 167 -1043 150 1000
rm -f out/*.svg
