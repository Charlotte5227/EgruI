# エグルアイ　Bot更新室の使い方

## 最初に

このZIPは、VMに独立した更新画面を設置するためのものです。初回の設置では今のBotを止めず、AI利用量版の適用も行いません。前回のZIPを先に入れる必要はありません。

- 想定環境は Ubuntu 22.04、Python 3.10以上、Node.js 24.17以上、~/bot、専用の tmux セッション egrui-bot です。SSHにはいつもBotを動かすユーザーで入ります。
- 毎回の作業は、更新室を開く → 「更新を確認」 → 差分を確認 → 「この版に更新して再起動」です。勝手に更新されることはありません。
- 最初の1回だけ、以下の1〜4をVMのSSHで行います。公開のゲーム管理サイトとは別のURLです。

## 1　ZIPのままVMへアップロード

Google Cloud の VM インスタンス一覧から、Botが動いているVMの「SSH」を開きます。画面上の「ファイルをアップロード」から EgruI-WebUpdate.zip をそのまま転送します。PCで展開した中身を1個ずつ転送する必要はありません。

SSHで次の枠をまとめて実行します。ホーム直下に転送した想定です。

```bash
cd ~
ls -lh EgruI-WebUpdate.zip
node -v
tmux ls
tailscale ip -4
```

Nodeが v24.23.0 などで、egrui-bot があれば進めます。Nodeが古ければ「nvm use 24」を実行します。Tailscaleのアドレスが表示されない場合は、下の「Tailscaleを使えないとき」を参照してください。

## 2　更新室を設置

SSHからログアウトした後も、必要なときに更新画面を起動できるようにします。sudo は下の最初の行だけです。install.py 自体は通常ユーザーで実行してください。

```bash
sudo loginctl enable-linger "$(id -un)"
cd ~
python3 -m zipfile -e EgruI-WebUpdate.zip "$HOME/egrui-web-setup" &&
python3 -B "$HOME/egrui-web-setup/install.py"
```

「active」「設置完了」「tmux の egrui-bot を確認しました」が目安です。「版未特定」は手作業でファイルを調整した場合などにも表示されます。Botを確認できない旨が出た場合は、下の「困ったとき」を確認してください。

## 3　スマホ・PCから開けるようにする

VMと同じTailscaleネットワークにスマホ・PCを接続します。既存の設定と重ならないよう、VMでまず次を実行します。

```bash
sudo tailscale serve status
```

9443番が既に別の用途で使われていたら、その設定は変更せず下のSSH転送を使ってください。使われていなければ次を実行します。

```bash
sudo tailscale serve --bg --https=9443 http://127.0.0.1:18765
```

初回に有効化用リンクが出た場合は、管理者がブラウザで開き、Tailscale Serve とHTTPSの設定を確認します。必要に応じて同じコマンドを再実行してください。

```bash
sudo tailscale serve status
```

「https://（VM名など）.ts.net:9443」のように表示されたURLが更新室です。このURLをブックマークします。アクセスできない場合は、端末のTailscaleをオンにし、VMへの接続許可を確認します。

Google Cloudの外部向けファイアウォールを開ける必要はありません。Tailscale Funnel や外部IPでの一般公開はしないでください。

## 4　更新キーでログイン

SSHで次を実行し、表示される1行を安全な場所に保管します。更新キーはVMごとに作られます。

```bash
cat ~/.local/state/egrui-update/key
```

先ほどのURLを開き、更新キーを入力します。DiscordトークンやGeminiのAPIキーは不要です。更新キーを持つ人はBotを更新できるので、公開サイト・Discord・GitHubには貼らないでください。共有端末では作業後にログアウトしてください。

## 5　初回はAI利用量表示の更新で試す

1. 「更新を確認」を押します。ファイルの一時取得と検査を行うだけで、ゲームはそのまま続きます。
2. 貯蓄DM版のままなら、現在の版は 30609e6 です。この手順書作成時の更新先は 366b716 です。GitHubの「bot/src」を最後に変更した版を取得するので、今後の更新で表示は変わります。
3. 初回の想定は変更7件と追加1件です。変更は ai.js、commands.js、index.js、memory.js、perception.js、state-client.js、storage-dm.js で、新規は usage.js です。通常の取得量はJSだけで約193 KiBです。貼り付け時の改行や以前の版との差により、取得量・差分が変わる場合があります。
4. 「GitHubで見る」で更新先と差分を確認します。想定外の版や変更がある場合はここで止められます。15分で確認が失効したら「更新を確認」を押し直してください。
5. 未確定の見積もりや貯蓄相談がないタイミングで確認欄にチェックし「この版に更新して再起動」を押します。再起動中は遊べません。切り替え中にタブを閉じても処理は続きます。結果を確認するには同じURLを開き直してください。
6. 「切り替え完了。Discordへの接続を確認しました」と表示されたら、現在の版を確認します。この更新では npm install、コマンド再登録、.env 編集、DB移行は不要です。
7. 探索中の探索者で /look などを使い、AIを一度呼びます。30秒ほど待って[運営サイト](https://charlotte5227.github.io/EgruI/)の「ダッシュボード」→「AI利用量」→「最新に更新」を開きます。導入前の利用分は集計されません。

## 今後の更新と復元

- 同じURLで「更新を確認」から始めます。SSHやZIPの再転送は通常不要です。
- 対象は Charlotte5227/EgruI の main にある bot/src 直下のJSです。更新ボタンは検査した版だけを適用します。内容を確認し、信頼できる変更だけを適用してください。ファイルの照合は作者の本人確認を兼ねません。
- 構文と依存ファイルを確認し、現在の src をフォルダごと退避して、準備済みの src に切り替えます。Botの起動後、Discordの接続完了ログとプロセスの継続を確認します。ゲーム全機能の動作を保証する検査ではありません。
- 90秒以内に接続完了を確認できない場合などは、直前の src に戻して再起動を試みます。Discord障害などで旧版も起動できない場合はVM側で確認してください。
- 起動に成功しても問題があるときは「直前の版を確認」→変更内容を確認→チェック→「直前の版に戻して再起動」です。VMの ~/bot/.egrui-updates/ に最大3世代の正常な退避分を残します。画面で選べるのは直前の1世代です。
- .env、manual、ログ、DB、node_modules、start-bot.sh は差し替えません。Bot自身が起動時に行う通常のDB処理は実行されます。復元はプログラムだけが対象で、取引やゲーム記録は巻き戻しません。
- 依存関係・起動方法に変更がある更新は中断します。Discordコマンド定義の変更時は別途登録が必要です。Bot更新室自体の更新も対象外です。

## 負荷対策

GitHubを定期巡回しません。アクセス時に更新用Pythonが起動し、操作がなければ通常約90秒、確認待ちなら約15分で終了します。受け付け用のソケットとTailscaleの設定は残ります。Gitの全履歴やリポジトリ全体はダウンロードしません。変更ファイルを順番に取得し、Nodeの検査も一度に1プロセスです。

空きメモリの目安が144 MiB未満、ディスク空きが64 MiB未満の場合は切り替え前に中断します。1ファイル512 KiB、対象全体2 MiBが更新上限です。これらは小さいVM向けの予防策で、他の処理やBot自身によるメモリ不足までは防げません。

## 困ったとき

**Tailscaleを使えないとき**　既にPCからVMにSSHできる場合、PCのターミナルで次を実行します。最後の「接続先」は普段SSHで使うユーザー名とホスト名に置き換えます。このターミナルを開いた状態でPCのブラウザから http://127.0.0.1:18765 を開きます。Google CloudのブラウザSSHだけで利用している場合はTailscale方式が簡単です。

```bash
ssh -N -L 18765:127.0.0.1:18765 接続先
```

**起動状態を確認できないとき**　VMで次の結果を確認します。更新室の service が操作していないときに inactive になるのは正常です。socket は active が正常です。

```bash
tmux ls
tmux list-panes -s -t '=egrui-bot:' -F '#{pane_current_path}'
tmux capture-pane -pt '=egrui-bot:' | tail -25
systemctl --user is-active egrui-update.socket
journalctl --user -u egrui-update.service -n 20 --no-pager
```

egrui-bot は作業場所 ~/bot の1ペイン専用セッションを想定しています。Nodeのバージョンを切り替えて旧版の実行ファイルを消したときは、正しい node -v を確認して更新室を再設置してください。

**中断された更新**　更新室を開き直し「直前の版で復旧する」を押します。VM再起動後などに「tmuxサーバーがありません」と出た場合だけ、VMで次を実行してから復旧ボタンを押します。これはBot本体を起動しません。

```bash
tmux new-session -d -s egrui-recovery 'sleep 600'
```

復旧確認が取れなければ繰り返し操作せず、上の稼働状況と ~/bot/.egrui-updates/switch.json を確認してください。トークンや .env の内容は共有しないでください。

**更新室の再設置**　更新処理が終わったことを確認してから次を実行し、手順2をやり直します。キーは保持されます。

```bash
systemctl --user stop egrui-update.socket egrui-update.service
```

**更新室を使わなくなったとき**　この手順で設定した9443番だけを停止します。Bot本体は動いたままです。

```bash
sudo tailscale serve --https=9443 off
systemctl --user disable --now egrui-update.socket
systemctl --user stop egrui-update.service
```

参考資料は [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)、[Serveのコマンド](https://tailscale.com/docs/reference/tailscale-cli/serve)、[loginctl](https://man7.org/linux/man-pages/man1/loginctl.1.html) です。
