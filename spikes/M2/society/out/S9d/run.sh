#!/bin/bash
# usage: run.sh VARIANT(found|both) OUTDIR TAG(A|B|C|P)
cd "$(dirname "$0")/../.."
case $1 in found) export S_FLOOD=0 S_FOUND=1;; both) export S_FLOOD=1 S_FOUND=1;; esac
export S6_OUT=$2
case $3 in A) S=CeskyKrumlov,KutnaHora,Ludlow,Prachatice;; B1) S=Salisbury;; B2) S=Shrewsbury,Stamford,SteinamRhein;; C) S=Tabor,Totnes,York;; esac
if [ "$3" = P ]; then ./batch_full.sh $2 pool; else SITES=$S ./batch_full.sh $2 dev $3; fi
