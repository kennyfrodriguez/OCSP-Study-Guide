#!/usr/bin/env python3
"""Local server for The Learning Hall. Static files plus one shared save."""
import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
SAVE = os.path.join(ROOT, "save", "learning-hall.json")
MAX_BYTES = 2_000_000


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        code = str(args[1]) if len(args) > 1 else ""
        if code not in ("200", "204", "304"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/save":
            body = b"null"
            if os.path.isfile(SAVE):
                with open(SAVE, "rb") as f:
                    body = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/save":
            self.send_error(404)
            return
        n = int(self.headers.get("Content-Length", "0") or "0")
        if n < 2 or n > MAX_BYTES:
            self.send_error(400, "Save is empty or too large")
            return
        raw = self.rfile.read(n)
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            self.send_error(400, "Save is not JSON")
            return
        if not isinstance(data, dict) or not isinstance(data.get("ranges"), dict):
            self.send_error(400, "Save is missing ranges")
            return
        os.makedirs(os.path.dirname(SAVE), exist_ok=True)
        tmp = SAVE + ".tmp"
        with open(tmp, "wb") as f:
            f.write(raw)
        os.replace(tmp, SAVE)
        self.send_response(204)
        self.end_headers()


def main():
    port = int(sys.argv[1] if len(sys.argv) > 1 else "4731")
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.serve_forever()


if __name__ == "__main__":
    main()
