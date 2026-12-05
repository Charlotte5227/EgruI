# 実装状況

このBotは機能仕様案の初期基盤です。ゲーム進行やAI裁定を完了したものとして扱わないでください。

## 実装済み

- 既存の`GET /api/state`・`POST /api/state`との共有状態接続。
- `_revision`競合時に最新状態を読み直して操作を再評価する処理。
- Discord interaction IDを使った短期重複防止。
- `/explorer create`、`/explorer list`、`/status`。プレイヤー応答はephemeral。
- 初期部屋未設定時に探索者を作成せず保留。
- `/handoff reason`と運営向け`/operator handoffs`・`handoff-close`。
- 環境変数で指定したDiscordロールによる運営コマンド制限。
- `/operator pause`・`resume`による探索者作成の停止。
- Discordトークンとルールブックを公開リポジトリへ入れない実行構成。

## 未実装

- 探索者の選択・アクティブキャラクター。
- 扉の提示・通過・部屋生成・ワープ・イベント。
- 売買、身体部位売却、所持品、貯蓄、帰還、死亡、void。
- 自由行動のルール検索・AI裁定、申請、人間審査・審査AI。
- 長時間処理の復旧キュー、Discord通知再送、処理段階の永続化。
- API障害や裁定不能を自動で引き継ぎキューへ追加する処理。

## 起動前に必要

- Discordアプリの`DISCORD_TOKEN`と`DISCORD_CLIENT_ID`。
- `/operator`を使う運営ロールの`OPERATOR_ROLE_IDS`。
- 運営サイトで初期部屋を作成し、「最初の部屋」として登録。
- 常時稼働環境。再起動・停止時はBotから操作できなくなります。

運営者・プレイヤー向けルールブックは、公開リポジトリではなく、Botを動かす環境の非公開設定から提供してください。

