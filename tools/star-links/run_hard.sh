#!/bin/bash
# Hard Star Links boards (Yazan 2026-12-06: too easy): fewer, longer trails than out2/ (about 0.6-0.8 trails per row
# instead of 1). Output in out3/, picked and graded by js/build.ts. Usage: ./run_hard.sh <seconds for the big sizes>
cd "$(dirname "$0")"
T=${1:-1500}
run() { timeout $T node js/make.ts $1 $2 $3 $4 $5 > out3/$1_$4.jsonl 2> out3/$1_$4.err; }
( run 13 9 10 31 200 ) &
( run 13 9 10 32 200 ) &
( run 12 8 9 31 200 ) &
( run 7 4 5 31 70; run 8 5 6 31 70; run 9 5 7 31 70; run 10 6 7 31 70; run 11 7 8 31 70; run 12 8 9 32 200 ) &
wait
