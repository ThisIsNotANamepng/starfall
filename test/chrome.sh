#!/bin/bash
# The one headless-browser launcher. usage: test/chrome.sh <name> "<page>?<query>" [budget_ms=8000] [W,H=960,540] [timeout_s=600]
#   prints the page's console lines; full log ~/snap/chromium/common/<name>.log; screenshot -> test/shots/<name>.png
# URL=<full url> overrides the page (used to test the built site/ under a sub-path, see CLAUDE.md Deploy).
# Needs a static server on 8124: python3 -m http.server 8124 --bind 127.0.0.1   (snap chromium can only write under ~/snap/chromium/common)
VT=--virtual-time-budget=${3:-8000}; [ "$3" = real ] && VT=   # budget "real" = no virtual time (WebRTC needs real I/O; see test/net.html)
S=$HOME/snap/chromium/common; name=$1; log=$S/$name.log
# own profile per run name: parallel runs on the shared default profile could hand a page to another run (seen 2026-11-18)
timeout ${5:-600} "${CHROMIUM:-chromium}" --headless --user-data-dir="$S/prof/$name" --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader \
  --window-size=${4:-960,540} $VT ${CHROME_ARGS:+"$CHROME_ARGS"} --enable-logging=stderr --v=0 --screenshot="$S/$name.png" \
  "${URL:-http://localhost:${PORT:-8124}/test/$2}" > "$log" 2>&1
grep -a CONSOLE "$log" | grep -av AudioContext | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//'
[ -f "$S/$name.png" ] && mv "$S/$name.png" "$(dirname "$0")/shots/$name.png"
true
