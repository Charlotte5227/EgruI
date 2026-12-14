# エグルアイ　AI利用量の更新手順

## どこで見る？

[運営サイト](https://charlotte5227.github.io/EgruI/) のダッシュボードにある「AI利用量」→「詳細を表示」を開きます。PCではサイドメニューからも開けます。「最新に更新」で最新の集計を取得します。

- 今月と今日の概算、月末の見込み、5,000円に対する進捗を表示します。5,000円は表示の目安です。超過しても停止、モデル変更、プレイヤーへの通知はありません。
- 「今月」「今日」で処理別・モデル別の内訳を切り替えられます。過去の記録は上部で月を選択します。
- 計測は更新後のBotがAIを利用した時点から始まります。30秒ごとに変更分を同期します。初回の操作後は少し待って「最新に更新」を押してください。過去の請求額は取り込みません。
- 月末の見込みはその月の最初の記録日から今日までの1日平均をもとに、残りの日数分を加えます。導入前の金額は含みません。日付の区切りは日本時間です。

## VMの更新

直前の貯蓄DM版（30609e6）を導入済みの ~/bot 向けです。未確定の取引や貯蓄相談が終わったタイミングで作業してください。再起動すると未確定の下書きは失われます。

1. ZIPをPCで展開し、src フォルダ内の8ファイルをVMに転送します。新規の usage.js と、更新の ai.js、index.js、state-client.js、commands.js、memory.js、perception.js、storage-dm.js が対象です。
2. Google Cloud の SSH 画面からホーム直下にアップロードした場合は、次をVMで実行してください。同名ファイルがある場合は、今回転送したファイル名を確認してください。

```bash
mkdir -p "$HOME/egrui-usage/src"
cp "$HOME"/{usage,ai,index,state-client,commands,memory,perception,storage-dm}.js "$HOME/egrui-usage/src/"
```

3. 8ファイルを ~/egrui-usage/src/ に置いたら、次をまとめて実行します。専用の tmux セッション名が egrui-bot の場合の例です。更新前に元の src を保存します。

```bash
(
  set -e
  cd "$HOME/bot"
  test -f src/savings.js
  test -x start-bot.sh
  tmux has-session -t '=egrui-bot'
  files=("$HOME"/egrui-usage/src/{usage,ai,index,state-client,commands,memory,perception,storage-dm}.js)
  for file in "${files[@]}"; do node --check "$file"; done
  backup="$HOME/bot-src-$(date +%Y%m%d-%H%M%S)"
  cp -a src "$backup"
  echo "バックアップ先 $backup"
  cp "${files[@]}" src/
  node --input-type=module -e "await import('./src/play.js'); await import('./src/usage.js')"
  tmux kill-session -t '=egrui-bot'
  tmux new-session -d -s egrui-bot "$HOME/bot/start-bot.sh"
  sleep 5
  tmux capture-pane -pt '=egrui-bot' | tail -25
)
```

4. 「EgruI Bot ready」を確認します。コマンドの再登録、.env の変更、新規パッケージ、DB移行は不要です。開いていた運営サイトは再読み込みしてください。
5. 探索中の探索者が /look で部屋を確認するなど、AIを使った後に30秒ほど待ち、運営サイトの「AI利用量」で「最新に更新」を押してください。

## 数字の見方

- APIから返った入力・出力・キャッシュ・思考トークン数を集計します。思考分は出力に含みます。エラー応答でも使用量が報告された場合は計算します。呼び出し回数には失敗も含みます。
- 1ドル150円の固定換算です。標準有料単価を使うため、無料枠、クレジット、税、為替変動、別のアプリ、ローカルPCやVMの費用は含みません。正確な請求額は各社の明細で確認してください。
- Gemini 3.8 Flash と 3.6 Flash は2026年12月までと2027年1月以降の公表単価を利用月で切り替えます。3.5 Flash-Lite、3.1 Flash-Lite、Claude Sonnet 5、GPT-6.2 Astra の標準単価にも対応します。ローカルAIのAPI料金は0円です。不明な単価と使用量が報告されない有料API呼び出しは金額から除外し、件数を表示します。将来の料金改定は自動取得しません。
- 料金の参照先は [Gemini](https://ai.google.dev/gemini-api/docs/pricing)、[Claude](https://platform.claude.com/docs/en/about-claude/pricing)、[OpenAI](https://developers.openai.com/api/docs/models/gpt-6.2-astra) です。
- VMの ~/.local/state/egrui-bot/usage/ に月ごとの集計を保存します。EGRUI_LOG_DIR があれば、その下の usage/ です。共有DBでは operatorSettings 内の aiUsageV1 に、処理名、モデル、利用日、更新日時、件数とトークン数などの集計だけを保存します。プロンプト・会話本文・暗証番号・APIキーは集計に含めません。運営サイトのリンクを知っている人は集計を閲覧できます。
- 通信に失敗した場合は自動で再送します。集計を止めずにゲームを継続できます。VMの更新後も集計フォルダを残してください。
