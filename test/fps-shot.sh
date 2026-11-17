#!/bin/bash
# usage: test/fps-shot.sh name "query" [budget_ms] [W,H]  -> test/shots/<name>.png (+ console errors)
S=$HOME/snap/chromium/common
timeout 300 chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${4:-960,540} --virtual-time-budget=${3:-3000} --enable-logging=stderr --v=0 --screenshot=$S/sh_$1.png "http://localhost:8124/test/fps.html?shot&ts=2&$2" 2>&1 | grep -a "CONSOLE" | grep -avE "AudioContext|kill |\[fps\]|CAMPAIGN" | sed 's/^.*CONSOLE:[0-9]*\] //' | cut -c1-300 | sort | uniq -c
cp $S/sh_$1.png "$(dirname "$0")/shots/$1.png" && rm $S/sh_$1.png
