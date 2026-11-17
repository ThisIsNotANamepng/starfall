#!/bin/bash
# usage: test/levels-run.sh <level0based> [budget_ms] [ts]  -> prints RESULT / errors; full stderr in ~/snap/chromium/common/lvl_<n>.log
S=$HOME/snap/chromium/common; n=$1
timeout ${4:-580} chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=${WIN:-640,360} --virtual-time-budget=${2:-400000} --enable-logging=stderr --v=0 --screenshot=$S/lvl_$n.png "http://localhost:8124/test/fps.html?levels=$n&ts=${3:-40}&q=low" > $S/lvl_$n.log 2>&1
grep -a "CONSOLE" $S/lvl_$n.log | grep -avE "AudioContext|kill |console used" | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//' | cut -c1-200 | grep -aE "RESULT|ERR|rror|WARN|stage|PAGE|REJECT|freed|ALARM" | tail -${5:-25}
