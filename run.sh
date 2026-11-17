#!/bin/sh
# ES modules need http://, not file://
cd "$(dirname "$0")"
python3 -m http.server 8137 --bind 127.0.0.1 >/dev/null 2>&1 &
trap "kill $!" EXIT
sleep 0.5; xdg-open http://127.0.0.1:8137/ >/dev/null 2>&1
echo "Starfall Concord running at http://127.0.0.1:8137/  (Ctrl+C to stop)"; wait
