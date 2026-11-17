#!/bin/bash
# usage: test/fps-run.sh name budget_ms query [W,H]
S=$HOME/snap/chromium/common
timeout 500 chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${4:-1280,720} --virtual-time-budget=$2 --enable-logging=stderr --v=0 --screenshot=$S/fps_$1.png "http://localhost:8123/test/fps.html?$3" 2>&1 | grep -E "CONSOLE|ritten" | grep -v AudioContext | sed 's/", source: \(.*\)/ @\1/; s/^.*CONSOLE:[0-9]*\] "//' | cut -c1-260
cp $S/fps_$1.png "$(dirname "$0")/shots/fps_$1.png" && rm $S/fps_$1.png
