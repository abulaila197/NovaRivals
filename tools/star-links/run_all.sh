#!/bin/bash
# Makes the boards for every size 7..15 with 4 makers at once: ./run_all.sh  (output in out2/)
cd "$(dirname "$0")"
jobs_list() {
  # size lo hi count-per-job jobs
  for spec in "7 6 7 60 1" "8 7 8 70 1" "9 8 10 40 2" "10 9 11 40 2" "11 10 12 30 3" "12 11 13 26 3" "13 12 14 12 6" "14 13 15 9 8" "15 13 15 7 9"; do
    set -- $spec
    for j in $(seq 1 $5); do echo "$1 $2 $3 $4 $j"; done
  done
}
jobs_list | xargs -P 4 -L 1 sh -c 'node js/make.ts $0 $1 $2 $4 $3 > out2/$0_$4.jsonl 2> out2/$0_$4.err'
