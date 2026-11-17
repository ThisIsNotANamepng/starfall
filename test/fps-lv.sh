#!/bin/bash
# usage: test/fps-lv.sh "query" budget -> filtered console log
timeout ${3:-170} chromium --headless --no-sandbox --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=320,180 --virtual-time-budget=$2 --enable-logging=stderr --v=0 --screenshot=$HOME/snap/chromium/common/z.png "http://localhost:8124/test/fps.html?$1" > /tmp/claude-1000/-home-jack-code-vibe-gaming-saltline/77534afc-df3a-49f6-b520-fb78866041a9/scratchpad/raw.log 2>&1
grep -a CONSOLE /tmp/claude-1000/-home-jack-code-vibe-gaming-saltline/77534afc-df3a-49f6-b520-fb78866041a9/scratchpad/raw.log | grep -vE "AudioContext|kill " | sed 's/", source.*//; s/^.*CONSOLE:[0-9]*\] "//' | cut -c1-220
