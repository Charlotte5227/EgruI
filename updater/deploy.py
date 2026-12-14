"""Manual EgruI deployment. Python 3.10+, standard library only."""
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
REPO = "Charlotte5227/EgruI"
API = "https://api.github.com/repos/" + REPO
SESSION = "egrui-bot"
LIMIT = 2 * 1024 * 1024
MAX_FILE = 512 * 1024
MIN_RAM = 144
MIN_DISK = 64
JS = re.compile(r"[A-Za-z0-9_][A-Za-z0-9_.-]{0,90}\.js")
HASH = re.compile("[a-f0-9]{40}")
SLOT = re.compile(r"v-[0-9]{10,12}-[a-f0-9]{10}")


class Problem(Exception):
    pass


def atomic(path, obj):
    tmp = path.with_suffix(".writing")
    with tmp.open("w", encoding="utf8") as f:
        json.dump(obj, f, ensure_ascii=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def git_hash(raw):
    return hashlib.sha1(b"blob %d\0" % len(raw) + raw).hexdigest()


def normal(raw):
    # Old updates were often pasted via a web editor on Windows.
    return raw.removeprefix(b"\xef\xbb\xbf").replace(b"\r\n", b"\n").rstrip(b"\n")


def manifest(folder):
    if not folder.is_dir() or folder.is_symlink():
        raise Problem("src フォルダを確認できません。")
    result, size = {}, 0
    for p in sorted(folder.iterdir()):
        if p.is_symlink() or not p.is_file() or not JS.fullmatch(p.name):
            raise Problem("src 内に対象外のファイルがあります。手動で確認してください。")
        size += p.stat().st_size
        if size > LIMIT or p.stat().st_size > MAX_FILE or len(result) >= 96:
            raise Problem("src のサイズが軽量更新の上限を超えています。")
        result[p.name] = hashlib.sha256(normal(p.read_bytes())).hexdigest()
    if "index.js" not in result:
        raise Problem("src/index.js が見つかりません。")
    return result


def free(bot):
    mem = Path("/proc/meminfo").read_text()
    ram = int(re.search(r"MemAvailable:\s+(\d+)", mem)[1]) // 1024
    return {"ram": ram, "disk": shutil.disk_usage(bot).free // 1048576}


def guard(bot):
    capacity = free(bot)
    if capacity["ram"] < MIN_RAM:
        raise Problem("空きメモリが144 MiB未満です。Botを止めずに中断しました。")
    if capacity["disk"] < MIN_DISK:
        raise Problem("ディスクの空きが64 MiB未満です。更新を中断しました。")


def fetch(url, cap):
    req = Request(url, headers={"User-Agent": "EgruI-Manual-Updater/1", "Accept-Encoding": "identity"})
    try:
        with urlopen(req, timeout=18) as f:
            if f.geturl() != url:
                raise Problem("取得先が変わりました。リポジトリ名を確認してください。")
            raw = f.read(cap + 1)
    except HTTPError as exc:
        if exc.code in (403, 429):
            raise Problem("GitHubの利用上限に達した可能性があります。時間を置いて再確認してください。") from None
        raise Problem("GitHubから取得できませんでした（HTTP %d）。" % exc.code) from None
    except (URLError, TimeoutError, OSError):
        raise Problem("GitHubとの通信に失敗しました。少し待って再確認してください。") from None
    if len(raw) > cap:
        raise Problem("ダウンロードがサイズ上限を超えました。")
    return raw


def latest():
    # Only commits affecting the actual Bot, never the updater or Pages.
    commits = json.loads(fetch(API + "/commits?sha=main&path=bot%2Fsrc&per_page=1", 65536))
    commit = commits[0]
    sha, tree = commit["sha"], commit["commit"]["tree"]["sha"]
    if not HASH.fullmatch(sha) or not HASH.fullmatch(tree):
        raise Problem("GitHubの版情報が不正です。")
    entries = json.loads(fetch(API + "/git/trees/" + tree + "?recursive=1", 524288))
    if entries.get("truncated"):
        raise Problem("ファイル一覧を最後まで取得できませんでした。")
    files = {}
    for e in entries["tree"]:
        path = e["path"]
        if path != "bot/package.json" and not path.startswith("bot/src/"):
            continue
        name = path.split("/")[-1]
        if (path != "bot/package.json" and (not JS.fullmatch(name) or path != "bot/src/" + name)) or \
           e["mode"] not in ("100644", "100755") or e["type"] != "blob" or not HASH.fullmatch(e["sha"]) or \
           not 0 < e["size"] <= MAX_FILE or name in files:
            raise Problem("GitHubの構成が軽量更新の対応範囲外です。")
        files[name] = e
    if ("index.js" not in files or "package.json" not in files or len(files) > 97 or
            sum(e["size"] for e in files.values()) > LIMIT):
        raise Problem("GitHubのBot構成またはサイズが対応範囲外です。")
    return sha, commit["commit"]["message"].splitlines()[0][:140], files


def download(sha, entry):
    raw = fetch("https://raw.githubusercontent.com/" + REPO + "/" + sha + "/" + entry["path"], entry["size"])
    if len(raw) != entry["size"] or git_hash(raw) != entry["sha"]:
        raise Problem("ファイルの照合に失敗しました。もう一度確認してください。")
    return raw


def check_package(bot, raw):
    current = json.loads((bot / "package.json").read_text(encoding="utf-8-sig"))
    incoming = json.loads(raw)
    for key in ("type", "dependencies", "optionalDependencies", "engines", "scripts"):
        if current.get(key) != incoming.get(key):
            raise Problem("依存関係・Nodeの要件・起動方法が異なります。今回は手動での環境確認が必要です。")


def syntax(node, bot, folder):
    # A single bounded Node process compiles and links the modules without evaluating Bot code.
    try:
        proc = subprocess.run([node, "--max-old-space-size=40", "--experimental-vm-modules",
                               str(HERE / "check.mjs"), str(folder)], cwd=bot, timeout=35,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    except (OSError, subprocess.TimeoutExpired):
        raise Problem("Nodeの検査を完了できませんでした。") from None
    if proc.returncode:
        where = proc.stdout.strip()[:110]
        raise Problem("構文・読み込み検査に失敗しました。 " + where)


def tmux(*args, strict=True):
    proc = subprocess.run(["tmux", *args], capture_output=True, timeout=6, encoding="utf8", errors="replace")
    if strict and proc.returncode:
        raise Problem("tmux で egrui-bot を操作できませんでした。")
    return proc.stdout.strip() if proc.returncode == 0 else ""


def descendants(pid):
    result = [pid]
    for p in result:
        try:
            children = Path("/proc/%s/task/%s/children" % (p, p)).read_text().split()
            result.extend(c for c in children if c not in result)
        except FileNotFoundError:
            pass
    return result


class Runtime:
    def __init__(self, bot, node):
        self.bot, self.node = bot, node

    def pane(self):
        info = tmux("list-panes", "-s", "-t", "=" + SESSION + ":", "-F",
                    "#{pane_id} #{pane_pid} #{pane_current_path}", strict=False)
        if not info:
            return None
        if "\n" in info:
            raise Problem("egrui-bot は専用の1ペイン構成で使用してください。")
        pane, pid, cwd = info.split(" ", 2)
        if Path(cwd).resolve() != self.bot:
            raise Problem("egrui-bot の作業場所が ~/bot ではありません。停止せず中断します。")
        return pane, pid

    def running(self):
        pane = self.pane()
        if not pane:
            return None
        for pid in descendants(pane[1]):
            try:
                args = Path("/proc/" + pid + "/cmdline").read_bytes().split(b"\0")
                if Path(os.fsdecode(args[0])).name == "node" and any(a.endswith(b"src/index.js") for a in args[1:]):
                    return pid
            except FileNotFoundError:
                continue
        return None

    def verify(self):
        if not (self.bot / "start-bot.sh").is_file() or not (self.bot / ".env").is_file():
            raise Problem("~/bot の start-bot.sh と .env を確認してください。")
        if not self.running():
            raise Problem("egrui-bot の起動を確認できません。既存のBotを起動してから再確認してください。")

    def hold(self):
        # Keep the original tmux server alive when this was its only session.
        if not tmux("list-sessions", "-F", "#{session_id}", strict=False):
            raise Problem("tmuxサーバーがありません。VMで手順書の復旧用セッションを起動してください。")
        self.anchor = "egrui-swap-" + secrets.token_hex(6)
        tmux("new-session", "-d", "-s", self.anchor, "/bin/sleep", "360")

    def release(self):
        tmux("kill-session", "-t", "=" + self.anchor, strict=False)

    def stop(self):
        pane = self.pane()
        if not pane:
            return
        pids = descendants(pane[1])
        tmux("kill-session", "-t", "=" + SESSION)
        for _ in range(50):
            if not any(Path("/proc/" + p).exists() for p in pids):
                return
            time.sleep(.2)
        raise Problem("前のBotの停止を確認できません。二重起動防止のため中断しました。")

    def start(self):
        # A previous tmux session may have disappeared before its Node process exited.
        for proc in Path("/proc").iterdir():
            if not proc.name.isdigit():
                continue
            try:
                if (proc / "cwd").readlink() != self.bot:
                    continue
                args = (proc / "cmdline").read_bytes().split(b"\0")
                if Path(os.fsdecode(args[0])).name == "node" and any(a.endswith(b"src/index.js") for a in args[1:]):
                    raise Problem("旧Botがまだ動いています。二重起動を防ぐため起動しません。")
            except (FileNotFoundError, PermissionError, ProcessLookupError):
                continue
        path = str(Path(self.node).parent) + ":/usr/local/bin:/usr/bin:/bin"
        tmux("new-session", "-d", "-s", SESSION, "-c", str(self.bot),
             "/usr/bin/env", "PATH=" + path, "/bin/bash", str(self.bot / "start-bot.sh"))
        deadline = time.monotonic() + 90
        seen, stable = None, None
        while time.monotonic() < deadline:
            time.sleep(1)
            pane = self.pane()
            if not pane:
                break
            out = tmux("capture-pane", "-p", "-t", pane[0], "-S", "-150")
            if "Bot stopped." in out or "Rulebook load failed" in out or "SyntaxError:" in out:
                break
            pid = self.running()
            if seen and pid != seen:
                break
            if pid and "EgruI Bot ready as " in out:
                if not seen:
                    seen, stable = pid, time.monotonic()
                elif time.monotonic() - stable >= 4:
                    return
        raise Problem("Discordへの接続完了を確認できませんでした。")


def changes(here, there):
    return [{"name": name, "action": "追加" if name not in here else "削除" if name not in there else "変更"}
            for name in sorted(set(here) | set(there)) if here.get(name) != there.get(name)]


class Deployer:
    def __init__(self, bot, node, runtime=None):
        self.bot, self.node = bot.resolve(), node
        self.src = self.bot / "src"
        self.home = self.bot / ".egrui-updates"
        if self.home.is_symlink():
            raise Problem("保存先を確認してください。")
        self.home.mkdir(mode=0o700, exist_ok=True)
        self.staged = self.home / "staged"
        self.journal = self.home / "switch.json"
        self.installed = self.home / "installed.json"
        self.runtime = runtime or Runtime(self.bot, node)
        self.order = None
        self.known = json.loads((HERE / "versions.json").read_text(encoding="utf8"))

    def version(self, files):
        records = [*self.known]
        if self.installed.is_file():
            records.insert(0, json.loads(self.installed.read_text(encoding="utf8")))
        return next((r["sha"] for r in records if r["files"] == files), "")

    def clear_stage(self):
        if self.staged.is_symlink():
            raise Problem("検査用フォルダを確認してください。")
        if self.staged.exists():
            shutil.rmtree(self.staged)
        self.staged.mkdir(mode=0o700)

    def backups(self):
        return sorted([p for p in self.home.iterdir() if SLOT.fullmatch(p.name) and p.is_dir()
                       and not p.is_symlink() and (p / "src").is_dir() and (p / "version.json").is_file()],
                      key=lambda p: p.stat().st_mtime_ns, reverse=True)

    def info(self):
        files = manifest(self.src)
        copies = self.backups()
        return {"current": self.version(files), "backup": copies[0].name if copies else "",
                "running": bool(self.runtime.running()), **free(self.bot)}

    def plan(self, rollback, report):
        self.order = None
        if self.journal.exists():
            raise Problem("前回の切り替えが未完了です。復旧手順を確認してください。")
        guard(self.bot)
        self.runtime.verify()
        old = manifest(self.src)
        self.clear_stage()
        downloaded = 0
        if rollback:
            copies = self.backups()
            if not copies:
                raise Problem("戻せるバックアップがありません。")
            previous = copies[0]
            record = json.loads((previous / "version.json").read_text(encoding="utf8"))
            sha, title = record["sha"], "直前のバックアップに戻す"
            if manifest(previous / "src") != record["files"]:
                raise Problem("バックアップが変更されています。復元を中断しました。")
            for name in record["files"]:
                shutil.copyfile(previous / "src" / name, self.staged / name)
        else:
            report("GitHubでBotの最新版を確認中")
            sha, title, files = latest()
            pkg = files.pop("package.json")
            check_package(self.bot, download(sha, pkg))
            for name, entry in sorted(files.items()):
                local = self.src / name
                raw = local.read_bytes() if name in old else b""
                if git_hash(raw) != entry["sha"]:
                    normalized = normal(raw) + b"\n"
                    if name in old and git_hash(normalized) == entry["sha"]:
                        raw = normalized
                    else:
                        guard(self.bot)
                        report(name + " を取得中")
                        raw = download(sha, entry)
                        downloaded += len(raw)
                (self.staged / name).write_bytes(raw)
            # Never delete untracked local scripts. An explicit removal is valid only for a known release.
            if set(old) - set(files) and not self.version(old):
                raise Problem("VM独自のファイルがあります。削除を避けるため中断しました。")
        new = manifest(self.staged)
        diff = changes(old, new)
        result = {"sha": sha, "title": title, "files": diff, "rollback": rollback,
                  "unknown": not self.version(old), "bytes": downloaded}
        if diff:
            guard(self.bot)
            report("構文・依存ファイルを検査中")
            syntax(self.node, self.bot, self.staged)
            result["ticket"] = secrets.token_hex(16)
            self.order = (result, old, new, time.monotonic() + 900)
        return result

    def apply(self, ticket, report):
        order, self.order = self.order, None
        if not order or ticket != order[0]["ticket"] or time.monotonic() > order[3]:
            raise Problem("確認の有効期限が切れました。もう一度更新を確認してください。")
        plan, old, new, _ = order
        if manifest(self.src) != old or manifest(self.staged) != new or self.journal.exists():
            raise Problem("確認後にファイルが変更されました。再確認してください。")
        self.runtime.verify()
        guard(self.bot)
        prior = {"sha": self.version(old), "files": old}
        slot = self.home / ("v-%d-%s" % (int(time.time()), secrets.token_hex(5)))
        slot.mkdir(mode=0o700)
        atomic(slot / "version.json", prior)
        self.runtime.hold()
        try:
            atomic(self.journal, {"backup": slot.name})
            report("Botを停止し、現在のsrcを退避中")
            self.runtime.stop()
            try:
                self.src.rename(slot / "src")
                self.staged.rename(self.src)
                report("新しい版で起動中 · Discordへの接続を確認中")
                self.runtime.start()
                atomic(self.installed, {"sha": plan["sha"], "files": new})
                self.journal.unlink()
            except Exception:
                report("起動確認に失敗 · 直前の版に戻しています")
                self.restore(slot)
                raise Problem("更新に失敗しました。直前の版に戻し、Discordへの再接続を確認しました。") from None
        finally:
            self.runtime.release()
        for expired in self.backups()[3:]:
            shutil.rmtree(expired, ignore_errors=True)
        return plan["sha"]

    def restore(self, slot):
        try:
            self.runtime.stop()
            if (slot / "src").is_dir():
                if self.src.exists():
                    self.src.rename(slot / "rejected")
                (slot / "src").rename(self.src)
            prior = json.loads((slot / "version.json").read_text(encoding="utf8"))
            if manifest(self.src) != prior["files"]:
                raise Problem("バックアップを確認できません。")
            atomic(self.installed, prior)
            self.runtime.start()
            self.journal.unlink()
            # This slot now contains only an already rejected staging copy.
            if not (slot / "src").exists():
                shutil.rmtree(slot, ignore_errors=True)
        except Exception:
            raise Problem("自動復旧を確認できません。VMで復旧手順を実行してください。") from None

    def recover(self):
        if not self.journal.exists():
            raise Problem("未完了の更新はありません。")
        name = json.loads(self.journal.read_text(encoding="utf8"))["backup"]
        if not SLOT.fullmatch(name):
            raise Problem("退避先を確認できません。")
        slot = self.home / name
        self.runtime.hold()
        try:
            self.restore(slot)
        finally:
            self.runtime.release()
