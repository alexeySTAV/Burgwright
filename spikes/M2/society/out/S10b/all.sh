#!/bin/bash
cd "$(dirname "$0")"
for k in 1 2 3 4 5 6 7 8 9 10; do
  J="York:$k"; for s in Shrewsbury Salisbury Tabor Totnes Prachatice Stamford SteinamRhein; do J="$J,$s:$k"; done
  ./chain.sh Y$k "$J"
done
echo alldone
