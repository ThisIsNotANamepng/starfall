#!/bin/bash
# usage: test/vis-shot.sh name "query" [budget_ms] [W,H]  -> test/shots/vis_<name>.png (+ console lines)
S=$HOME/snap/chromium/common
timeout 300 chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${4:-1280,720} --virtual-time-budget=${3:-6000} --enable-logging=stderr --v=0 --screenshot=$S/vis_$1.png "http://localhost:8124/test/vis.html?w=$(echo ${4:-1280,720}|cut -d, -f1)&h=$(echo ${4:-1280,720}|cut -d, -f2)&$2" 2>&1 | grep -a "CONSOLE" | grep -avE "AudioContext" | sed 's/^.*CONSOLE:[0-9]*\] //' | cut -c1-300 | sort | uniq -c
cp $S/vis_$1.png "$(dirname "$0")/shots/vis_$1.png" && rm $S/vis_$1.png
