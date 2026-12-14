"""Install the independent updater only. No network or Bot restart during install."""
import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOME = Path.home()
DEST = HOME / ".local" / "share" / "egrui-update"
STATE = HOME / ".local" / "state" / "egrui-update"
UNITS = HOME / ".config" / "systemd" / "user"


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def ctl(*args):
    subprocess.run(["systemctl", "--user", *args], check=True)


def main():
    require(os.geteuid() != 0, "sudo を付けず、Botの実行ユーザーで実行してください。")
    require(sys.version_info >= (3, 10), "Python 3.10以上が必要です。")
    require(all(shutil.which(x) for x in ["tmux", "systemctl", "node"]), "tmux、systemctl、node を確認してください。")
    os.umask(0o077)
    bot = HOME / "bot"
    require(all((bot / name).is_file() for name in ("src/index.js", "package.json", "start-bot.sh", ".env")),
            "~/bot の構成が一致しません。手順書を確認してください。")
    node = Path(shutil.which("node")).resolve()
    require(tuple(map(int, subprocess.check_output([node, "-p", "process.versions.node"], text=True).strip().split("."))) >= (24,17,0),
            "Node.js 24.17以上を有効にしてください。例　nvm use 24")
    require(os.access(bot, os.W_OK | os.X_OK) and os.access(bot / "src", os.R_OK | os.X_OK),
            "~/bot への書き込みと ~/bot/src の読み取り権限が必要です。")
    files = ["server.py", "deploy.py", "check.mjs", "index.html", "panel.css", "panel.js", "versions.json"]
    require(all((HERE / f).is_file() for f in files), "ZIPのファイルをすべて同じ場所に展開してください。")
    require(subprocess.run(["systemctl", "--user", "show-environment"], stdout=subprocess.DEVNULL).returncode == 0,
            "systemd のユーザーサービスに接続できません。SSHでBotのユーザーに直接ログインしてください。")
    for folder in (DEST, STATE, UNITS):
        folder.mkdir(parents=True, exist_ok=True)
    for folder in (DEST, STATE):
        folder.chmod(0o700)
    if subprocess.run(["systemctl","--user","is-active","--quiet","egrui-update.service"]).returncode == 0:
        raise SystemExit("更新画面が稼働中です。更新が完了してから手順書の再設置の項を確認してください。")
    for name in files:
        shutil.copyfile(HERE / name, DEST / name)
    if not (STATE / "key").exists():
        (STATE / "key").write_text(secrets.token_urlsafe(32) + "\n")
    (STATE / "key").chmod(0o600)
    (STATE / "node").write_text(str(node) + "\n")
    (UNITS / "egrui-update.socket").write_text("""[Unit]
Description=EgruI private update panel socket
[Socket]
ListenStream=127.0.0.1:18765
Accept=no
[Install]
WantedBy=sockets.target
""")
    (UNITS / "egrui-update.service").write_text("""[Unit]
Description=EgruI on-demand updater
Requires=egrui-update.socket
After=egrui-update.socket
[Service]
Type=simple
WorkingDirectory=%h/.local/share/egrui-update
ExecStart=/usr/bin/python3 -B -u %h/.local/share/egrui-update/server.py
UMask=0077
Nice=10
NoNewPrivileges=true
MemoryMax=144M
""")
    ctl("daemon-reload")
    ctl("enable", "--now", "egrui-update.socket")
    ctl("is-active", "egrui-update.socket")
    print("設置完了。Bot本体と起動状態は変更していません。")
    from deploy import Deployer, Problem
    try:
        app = Deployer(bot, str(node))
        status = app.info()
        print("現在の版", status["current"][:7] or "未特定", "／ 空きメモリ", status["ram"], "MiB")
        app.runtime.verify()
        print("tmux の egrui-bot を確認しました。")
    except (Problem, OSError) as error:
        print("Botの確認が必要です。", error)
    print("更新キーの確認　cat ~/.local/state/egrui-update/key")


if __name__ == "__main__":
    main()
