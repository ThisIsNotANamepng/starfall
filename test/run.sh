#!/bin/bash
# usage: test/run.sh name budget_ms query [WxH]
S=$HOME/snap/chromium/common
timeout 400 chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${4:-1600,900} --virtual-time-budget=$2 --enable-logging=stderr --v=0 --screenshot=$S/sf_$1.png "http://localhost:8124/test/fleet.html?$3" 2>&1 | grep -E "CONSOLE|ritten" | grep -v AudioContext | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//' | cut -c1-230
cp $S/sf_$1.png "$(dirname "$0")/shots/$1.png" && rm $S/sf_$1.png
