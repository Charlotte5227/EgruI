# 共有状態API

ベースURL: `https://egrui-operations.charlotte-5227.chatgpt.site`

このAPIはリンクを知る人が閲覧・編集できる公開APIです。認証はありません。秘密情報や公開したくない個人情報を保存しないでください。Site版、GitHub Pages版、Discord Botが同じ世界記録を利用します。

## GET /api/state

画面とBot向けに、探索者・部屋・アイテムなどを配列形式で返します。画面/APIの形は従来版と互換ですが、D1内部では各記録を`world_records(collection, id)`の個別行として保存します。各行に`_version`が付き、`_revision`は一覧の変更回数です。

```http
GET /api/state
Accept: application/json
```

## POST /api/state

取得した一覧を更新してPOSTします。変更のない記録は保存し直さず、変わった行だけをその行の版番号で条件付き更新します。`_revision`のみの競合ではなく、同じ探索者・部屋など同一レコードが先に変更されたときに`409 Conflict`になります。別の部屋や別の探索者に対する更新は独立して保存できます。

```http
POST /api/state
Content-Type: application/json
```

新しいレコードは`_version: 0`または版番号なしで追加します。既存のレコードを更新する場合は、GETで得た`_version`をそのまま保ってください。成功すると最新版の`state`が返ります。409を受けた時は最新一覧を取り直し、対象レコードの内容を再確認します。古い全体データをそのまま再送しないでください。

voidやバックアップ置換など、記録そのものを削除する必要がある操作は、同じPOST本文の`hardDelete`配列に`{ "collection": "rooms", "id": "...", "_version": 1 }`の形で対象を明記します。削除も対象行の版番号が一致するときだけ保存されます。

## CORS

GitHub Pagesオリジン（`https://charlotte5227.github.io`）とSite自身のオリジンからのブラウザーAPI利用を許可しています。Botなどサーバー間通信では通常CORSは不要です。CORSは認証や利用者制限の代わりにはなりません。

## D1移行

`drizzle/0001_entity_records.sql`は`app_state`にある既存配列を`world_records`へ一度移します。既存`app_state`は移行元として残します。Site公開時に登録済みマイグレーションを先に適用してからWorkerを更新します。移行前にサイトからJSONバックアップを保存してください。
