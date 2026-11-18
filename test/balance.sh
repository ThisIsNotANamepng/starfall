#!/bin/bash
# usage: test/balance.sh "<difficulties>" runs  -> mirrored all-class CPU-vs-CPU results (~7 s per run; run in background)
# WRAP=<cmd> prefixes each chrome launch (e.g. a concurrency limiter).
for d in $1; do for i in $(seq 1 $2); do
  out=$($WRAP "$(dirname "$0")/chrome.sh" bal_d${d}_r${i} "fleet.html?auto&ts=1200&d=$d&fleet=all&q=low" 60000 400,225 400)
  echo "d=$d run=$i $(echo "$out" | grep 'battle over' | sed 's/.*battle over //') latched=$(echo "$out" | grep -c latched) captured=$(echo "$out" | grep -c ' captured ') err=$(echo "$out" | grep -ci 'PAGEERR\|REJECTION\|Uncaught') resolved=$(echo "$out" | grep -c RESOLVED)"
done; done
