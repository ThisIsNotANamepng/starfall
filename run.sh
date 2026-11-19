#!/bin/sh
# ES modules need http://, not file://. Local play only (127.0.0.1); to play with friends use: npm run serve (see CLAUDE.md)
cd "$(dirname "$0")"
[ -d node_modules/three ] || npm install || exit 1
# no-cache: the browser must re-check every module after an update (stale cached modules break imports)
python3 -c 'import http.server as h
class H(h.SimpleHTTPRequestHandler):
    def end_headers(s): s.send_header("Cache-Control", "no-cache"); super().end_headers()
h.ThreadingHTTPServer(("127.0.0.1", 8137), H).serve_forever()' >/dev/null 2>&1 &
trap "kill $! 2>/dev/null" EXIT
sleep 0.5
kill -0 $! 2>/dev/null || { echo "Port 8137 is busy - close the other copy of the game (or its terminal) first."; exit 1; }
xdg-open http://127.0.0.1:8137/ >/dev/null 2>&1
echo "Starfall running at http://127.0.0.1:8137/  (Ctrl+C to stop)"; wait
