# Holds each request for ?ms=N (default 0.05 s), empty JS reply. test/net.html loads it as a <script> so headless chromium (run WITHOUT virtual time)
# delays its load event, i.e. the screenshot, until WebRTC has finished; virtual time races ahead of real network I/O and breaks ICE/DTLS.
# usage: python3 test/slow.py  (binds 127.0.0.1:8126; kill it when done)
import time, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        time.sleep(int((urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('ms') or ['50'])[0]) / 1000)
        self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', '0'); self.end_headers()
    def log_message(self, *a): pass
ThreadingHTTPServer(('127.0.0.1', 8126), H).serve_forever()
