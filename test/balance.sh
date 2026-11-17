#!/bin/bash
# usage: test/balance.sh "<difficulties>" runs  -> mirrored all-class CPU-vs-CPU results
for d in $1; do for i in $(seq 1 $2); do
  out=$("$(dirname "$0")/run.sh" bal_d${d}_r${i} 60000 "auto&ts=1200&d=$d&fleet=all&q=low" 400,225) || exit
  echo "d=$d run=$i $(echo "$out" | grep 'battle over' | sed 's/.*battle over //') latched=$(echo "$out" | grep -c latched) captured=$(echo "$out" | grep -c ' captured ') err=$(echo "$out" | grep -ci 'PAGEERR\|REJECTION\|Uncaught') resolved=$(echo "$out" | grep -c RESOLVED)"
done; done
