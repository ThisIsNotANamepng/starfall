#!/bin/bash
# usage: test/run.sh name budget_ms query [WxH]
set -o pipefail
S=${FLEET_BROWSER_DIR:-$HOME/snap/chromium/common}
shot=$S/sf_${1}_$$.png
timeout 400 "${CHROMIUM:-chromium}" --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${4:-1600,900} --virtual-time-budget=$2 --enable-logging=stderr --v=0 --screenshot="$shot" "http://localhost:8124/test/${FLEET_PAGE:-fleet.html}?$3" 2>&1 | grep -E "CONSOLE|ritten" | grep -v AudioContext | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//'
status=$?
if [ "$status" -ne 0 ]; then exit "$status"; fi
cp "$shot" "$(dirname "$0")/shots/$1.png" && rm "$shot"
