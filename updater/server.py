"""Local endpoint for Tailscale Serve or an SSH port forward. Never listens publicly."""
import json
import os
import re
import secrets
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from deploy import Deployer, HERE, Problem, atomic

ROOT = Path.home() / ".local" / "state" / "egrui-update"
PORT = 18765


class Panel:
    def __init__(self, deploy, key, root):
        self.deploy, self.key, self.root = deploy, key, root
        self.lock = threading.Lock()
        self.busy = False
        self.plan = None
        self.status = "idle"
        self.message = ""
        self.touched = time.monotonic()
        self.history = []
        try:
            self.history = json.loads((root / "history.json").read_text(encoding="utf8"))
        except (FileNotFoundError, ValueError):
            pass

    def update(self, msg):
        with self.lock:
            self.message = msg

    def run(self, action, ticket):
        message, state, plan = "", "done", None
        try:
            if action in ("check", "previous"):
                plan = self.deploy.plan(action == "previous", self.update)
                if plan["files"]:
                    state, message = "confirm", "検査が完了しました。変更内容をご確認ください。"
                else:
                    message = "変更はありません。Botは再起動していません。"
            elif action == "recover":
                self.deploy.recover()
                message = "中断された更新を取り消し、直前の版で起動しました。"
            else:
                version = self.deploy.apply(ticket, self.update)
                message = "切り替え完了。Discordへの接続を確認しました。 " + version[:7]
        except Problem as err:
            state, message = "error", str(err)
        except Exception as err:
            state, message = "error", "処理を完了できませんでした。VMの状態を確認してください。"
            print("Updater:", type(err).__name__, flush=True)
        finally:
            with self.lock:
                self.status, self.message, self.plan = state, message, plan
                self.busy = False
                self.touched = time.monotonic()
                if action in ("apply", "recover"):
                    self.history = [[int(time.time()), message]] + self.history[:4]
                    try:
                        atomic(self.root / "history.json", self.history)
                    except OSError:
                        pass

    def submit(self, action, ticket):
        with self.lock:
            if self.busy:
                return 409
            if action == "apply" and (not ticket or not self.plan or ticket != self.plan.get("ticket")):
                return 409
            self.busy, self.status, self.plan = True, "working", None
            self.message = "確認しています…" if action in ("check", "previous") else "切り替えを準備しています…"
            threading.Thread(target=self.run, args=(action, ticket), daemon=False).start()
            return 202

    def view(self):
        with self.lock:
            view = dict(status=self.status, message=self.message, plan=self.plan, history=self.history,
                        interrupted=not self.busy and self.deploy.journal.exists())
            if not self.busy:
                try:
                    view.update(self.deploy.info())
                except Problem as exc:
                    view["warning"] = str(exc)
                except Exception:
                    view["warning"] = "VMのBot構成を確認できません。"
            return view


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(6)

    def log_message(self, *args):
        pass

    def reply(self, code, value=None, mime="application/json; charset=utf-8"):
        raw = value if isinstance(value, bytes) else json.dumps(value, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        name = {"/": ("index.html", "text/html"), "/panel.css": ("panel.css", "text/css"),
                "/panel.js": ("panel.js", "text/javascript")}.get(self.path)
        if not name:
            return self.reply(404)
        self.reply(200, (HERE / name[0]).read_bytes(), name[1] + "; charset=utf-8")

    def do_POST(self):
        panel = self.server.panel
        origin = self.headers.get("Origin", "")
        # Tailscale Serve can rewrite Host. No ambient cookies and no cross-origin access.
        if not re.fullmatch(r"https://[a-zA-Z0-9.-]+\.ts\.net:9443|http://(?:127\.0\.0\.1|localhost):[0-9]{1,5}", origin):
            return self.reply(403)
        if self.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin":
            return self.reply(403)
        if not secrets.compare_digest(self.headers.get("Authorization", "").encode(), b"Bearer " + panel.key.encode()):
            return self.reply(401)
        if self.headers.get_content_type() != "application/json":
            return self.reply(415)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 2 or length > 256:
                return self.reply(400)
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                return self.reply(400)
        except (ValueError, RecursionError):
            return self.reply(400)
        panel.touched = time.monotonic()
        if self.path == "/api/status":
            return self.reply(200, panel.view())
        action = self.path.removeprefix("/api/")
        if self.path not in ("/api/check", "/api/apply", "/api/previous", "/api/recover"):
            return self.reply(404)
        return self.reply(panel.submit(action, payload.get("ticket", "")))


def main():
    os.umask(0o077)
    key = (ROOT / "key").read_text().strip()
    if len(key) < 40:
        raise RuntimeError("Run install.py first")
    node = (ROOT / "node").read_text().strip()
    panel = Panel(Deployer(Path.home() / "bot", node), key, ROOT)
    if os.environ.get("LISTEN_FDS") != "1" or os.environ.get("LISTEN_PID") != str(os.getpid()):
        raise RuntimeError("Start via egrui-update.socket")
    server = HTTPServer(("127.0.0.1", PORT), Handler, bind_and_activate=False)
    server.socket.close()
    server.socket = socket.socket(fileno=3)
    assert server.socket.getsockname() == ("127.0.0.1", PORT)
    server.panel = panel
    server.timeout = 2
    while panel.busy or time.monotonic() - panel.touched < (915 if panel.plan and panel.plan.get("ticket") else 90):
        server.handle_request()
    server.server_close()


if __name__ == "__main__":
    main()
