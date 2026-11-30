#!/usr/bin/env python3
"""EmulatorLab AI bridge.

Lets the browser-based emulator ask local AI terminal assistants
(shell-gpt `sgpt` and `vity`) questions about the firewall CLI you are using.

    python3 tools/ai-bridge.py            # listens on http://127.0.0.1:8181

Security model
- Binds to 127.0.0.1 only.
- Only answers requests from the emulator's own origin(s) (CORS + Origin check),
  so other websites open in your browser cannot use it.
- Runs only the two fixed tool commands below. The prompt is passed as a single
  argument (never through a shell), stdin is closed, and output is returned as
  text. Nothing the AI suggests is ever executed.

Environment variables
  EMULAB_AI_PORT      port to listen on (default 8181)
  EMULAB_AI_ORIGINS   extra allowed origins, comma separated
                      (e.g. https://<user>.github.io)
  EMULAB_SGPT_CMD     command prefix for shell-gpt (default: "sgpt")
  EMULAB_VITY_CMD     command prefix for vity      (default: "vity chat")
  EMULAB_AI_TIMEOUT   seconds before a request is abandoned (default 120)
"""
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = int(os.environ.get("EMULAB_AI_PORT", "8181"))
TIMEOUT = int(os.environ.get("EMULAB_AI_TIMEOUT", "120"))
MAX_PROMPT = 12000
ORIGINS = {
    "http://localhost:8180", "http://127.0.0.1:8180",
    *[o.strip().rstrip("/") for o in os.environ.get("EMULAB_AI_ORIGINS", "").split(",") if o.strip()],
}
TOOLS = {
    "sgpt": shlex.split(os.environ.get("EMULAB_SGPT_CMD", "sgpt")),
    "vity": shlex.split(os.environ.get("EMULAB_VITY_CMD", "vity chat")),
}
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")


def tool_status():
    return {name: shutil.which(cmd[0]) for name, cmd in TOOLS.items()}


def ask(tool, prompt):
    cmd = TOOLS[tool]
    if not shutil.which(cmd[0]):
        return {"ok": False, "tool": tool, "error": f"'{cmd[0]}' is not installed or not on PATH"}
    env = dict(os.environ, NO_COLOR="1", TERM="dumb", PYTHONIOENCODING="utf-8")
    try:
        p = subprocess.run(cmd + [prompt], stdin=subprocess.DEVNULL, capture_output=True,
                           text=True, timeout=TIMEOUT, env=env)
    except subprocess.TimeoutExpired:
        return {"ok": False, "tool": tool, "error": f"{tool} timed out after {TIMEOUT}s"}
    out = ANSI.sub("", p.stdout).strip()
    err = ANSI.sub("", p.stderr).strip()
    if p.returncode != 0 and not out:
        return {"ok": False, "tool": tool, "error": err or f"{tool} exited with code {p.returncode}"}
    return {"ok": True, "tool": tool, "output": out}


class Handler(BaseHTTPRequestHandler):
    server_version = "EmulatorLabAIBridge/1.0"

    def _origin_ok(self):
        return (self.headers.get("Origin") or "").rstrip("/") in ORIGINS

    def _send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        if self._origin_ok():
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        if not self._origin_ok():
            return self._send(403, {"ok": False, "error": "origin not allowed"})
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-EmulatorLab")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Vary", "Origin")
        self.end_headers()

    def do_GET(self):
        if not self._origin_ok():
            return self._send(403, {"ok": False, "error": "origin not allowed"})
        if self.path.split("?")[0] == "/health":
            return self._send(200, {"ok": True, "tools": tool_status()})
        self._send(404, {"ok": False, "error": "not found"})

    def do_POST(self):
        if not self._origin_ok() or self.headers.get("X-EmulatorLab") != "1":
            return self._send(403, {"ok": False, "error": "origin not allowed"})
        if self.path.split("?")[0] != "/ask":
            return self._send(404, {"ok": False, "error": "not found"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > MAX_PROMPT * 4:
                return self._send(413, {"ok": False, "error": "request too large"})
            req = json.loads(self.rfile.read(n) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self._send(400, {"ok": False, "error": "invalid JSON"})
        tool, prompt = req.get("tool"), str(req.get("prompt", ""))
        if tool not in TOOLS:
            return self._send(400, {"ok": False, "error": "tool must be 'sgpt' or 'vity'"})
        if not prompt.strip() or len(prompt) > MAX_PROMPT:
            return self._send(400, {"ok": False, "error": "prompt is empty or too long"})
        self._send(200, ask(tool, prompt))

    def log_message(self, fmt, *args):
        sys.stderr.write("[ai-bridge] " + (fmt % args) + "\n")


def main():
    st = tool_status()
    print(f"EmulatorLab AI bridge on http://{HOST}:{PORT}")
    for name, path in st.items():
        print(f"  {name:5} {'found at ' + path if path else 'NOT FOUND (install it, see README)'}")
    print(f"  allowed origins: {', '.join(sorted(ORIGINS))}")
    try:
        ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print("\nbridge stopped")


if __name__ == "__main__":
    main()
