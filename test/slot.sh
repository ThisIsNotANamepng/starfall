#!/bin/bash
# Run a command (normally test/chrome.sh ...) under nice, holding one of 2 machine-wide slots so parallel agents never run more than 2 headless browsers at once.
L=${TMPDIR:-/tmp}/starfall-chrome-slot  # NOTE: running agents use the scratchpad copy (other lock path); do not mix the two while they run
while true; do
  for i in 1 2; do
    exec 9>"$L$i.lock"
    if flock -n 9; then nice -n 10 "$@"; exit $?; fi
    exec 9>&-
  done
  sleep 3
done
