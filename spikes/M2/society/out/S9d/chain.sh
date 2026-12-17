#!/bin/bash
cd "$(dirname "$0")/../.."
while read v d t; do out/S9d/run.sh $v out/S9d/$d $t </dev/null > out/S9d/log_${v}_$t.txt 2>&1; done
echo ok3 > out/S9d/ok3
