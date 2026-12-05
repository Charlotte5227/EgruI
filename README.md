# エグルアイ運営室

探索者、ダンジョン、所持金、身体状態、取引やイベントの運営記録を管理するWebアプリです。スマートフォンとPCの両方で使えます。

## 利用

- 公開URL: https://charlotte5227.github.io/EgruI/
- Site版: https://egrui-operations.charlotte-5227.chatgpt.site/
- ログインなしで閲覧・編集できます。URLを知っている人は誰でも共有記録を変更できます。
- PCとスマートフォン、Site版とGitHub Pages版は同じデータを共有します。
- 検索エンジンには登録しない設定ですが、URLを知る人へのアクセス制限にはなりません。

## データとAPI

記録はSite版のD1データベースで共有されます。GitHub Pagesは画面のホスティングを担い、データは次のJSON APIを利用します。

- `GET /api/state`: 現在の共有データと`_revision`を返します。
- `POST /api/state`: `_revision`を含めて共有データを保存します。
- 他の端末から先に変更されていた場合は`409 Conflict`になります。画面を再読み込みして最新記録を確認してください。

詳細は[API仕様](docs/API.md)を参照してください。将来Discord BotからAPIを利用する場合は、Bot用認証と権限設定を追加してください。現在のAPIはリンクを知っている人なら誰でも読み書きできます。

## Discord Bot

`bot/` に、既存APIを共有するDiscord Botの第1段階を追加しました。現時点では探索者作成・本人の探索者一覧・ステータス確認を行います。起動手順と制約は[Bot README](bot/README.md)を参照してください。運営用ルールブックと秘密情報は公開リポジトリへ含めていません。

## 運営機能

探索者、部屋と扉、店員、アイテム、所持金・貯蓄、残留物、取引・イベント履歴、void処理、変更履歴を記録できます。ゲーム進行、裁定、価格決定、在庫補充を自動で行うものではありません。JSONバックアップをエクスポート・インポートできます。

## デプロイ

GitHub Pagesのソースは`docs/`です。`.github/workflows/pages.yml`により、`main`ブランチの更新時にGitHub Actionsから公開します。
