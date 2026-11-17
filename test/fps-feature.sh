#!/bin/bash
# usage: test/fps-feature.sh name "query" budget_ms  -> filtered console log (test/fps*.html, unique name per run)
S=$HOME/snap/chromium/common; LOG=${TMPDIR:-/tmp}/eng_$1.log
timeout ${4:-400} chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${WIN:-640,360} --virtual-time-budget=$3 --enable-logging=stderr --v=0 --screenshot=$S/eng_$1.png "http://localhost:8124/test/${PAGE:-fps.html}?$2" > $LOG 2>&1
grep -a CONSOLE $LOG | grep -vE "AudioContext" | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//' | cut -c1-240
[ -f $S/eng_$1.png ] && cp $S/eng_$1.png "$(dirname "$0")/shots/eng_$1.png" && rm $S/eng_$1.png
