# 共有状態API

ベースURL: `https://egrui-operations.charlotte-5227.chatgpt.site`

このAPIは現在、認証なしの読み書きAPIです。URLを知っている人は記録を読んだり変更したりできます。Discord Botなどから利用する場合は、Bot専用の認証と権限設計を別途追加してください。ブラウザーに秘密鍵を置かないでください。

## GET /api/state

現在の運営記録を返します。

```http
GET /api/state
Accept: application/json
```

レスポンス例（実際のデータ項目を一部省略）:

```json
{
  "_revision": 12,
  "explorers": [],
  "rooms": [],
  "items": []
}
```

`_revision`は競合検出用の整数です。

## POST /api/state

GETで取得したオブジェクトを更新し、取得時の`_revision`を含めて送信します。成功すると次のrevisionがレスポンスに含まれます。

```http
POST /api/state
Content-Type: application/json
```

```json
{
  "_revision": 12,
  "explorers": [],
  "rooms": [],
  "items": []
}
```

成功レスポンスは`{"ok":true,"_revision":13}`です。別の保存が先に行われていた場合はHTTP `409 Conflict`になり、データは上書きされません。最新状態をGETして差分を統合してから再送してください。

## CORS

ブラウザー利用向けにGitHub PagesオリジンとSite自身のオリジンを許可しています。BotやサーバーからのHTTPリクエストでは通常CORSの制約は適用されませんが、認証は現在ありません。
