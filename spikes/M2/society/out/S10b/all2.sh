#!/bin/bash
cd "$(dirname "$0")"
for k in 3 6 7 10; do ./chain.sh YY$k "York:$k"; done
for p in "3 6" "7 10"; do set -- $p; J=""; for s in Shrewsbury Salisbury Tabor Totnes Prachatice Stamford SteinamRhein; do J="$J,$s:$1,$s:$2"; done; ./chain.sh R$1 "${J#,}"; done
cp res_A.jls res_A1.jls
./chain.sh A2 "$(python3 -c "print(','.join(f'{s}:{k}' for s in ['Ludlow','CeskyKrumlov','KutnaHora'] for k in range(1,11)))")"
echo alldone
