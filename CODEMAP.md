# エグルアイのコード地図

Discordで起きたことが、どのコードで判断され、どこに記録され、運営室にどう見えるかを引くための保守資料です。[対象版 `be82e32`](https://github.com/Charlotte5227/EgruI/tree/be82e3242d33aba8c8d77c1537465369c0da861d) のGitツリーにある全92ファイルを対象としています。ファイル名はリポジトリ直下からの相対パスです。関数名はそのまま検索できます。

**最短の読み方**　下の早見表で症状を一つ選び、最初の関数と該当テストだけ開いてください。値が途中で変わるときは「主な処理経路」、変更の影響先を洗うときは「Botの直接依存」を使います。

[変更箇所の早見表](#routes) · [実行環境](#systems) · [主な処理経路](#flows) · [保存場所](#storage) · [Botの直接依存](#imports) · [Web・更新室・設定・資料の索引](#files) · [検証と反映](#checks)

<a name="routes"></a>

## 変更箇所の早見表

表中の短いJS名は `bot/src/` 配下です。「画面」はGitHub Pagesで動く `docs/index.html` 内の関数を指します。

| やりたいこと・症状 | 最初に開く場所 | 次に照合する場所 |
|---|---|---|
| 鞄を2個持っているのに枠が1個分 | `carrying.inventoryCapacity`、`slotBonus` | `perception.body` の個体数と採用品の設定、`play.answerInventory` の内訳。回帰例は `room-entry.test.js` の `each usable bag` |
| 運営室で設定した品の加算が既存品に届かない | 画面の `carryBonusForm`、`itemLimitField` → 採用品の `carryBonus` | `perception.js` の `describeItem` が個体と採用品を照合。購入・拾得前は `roomView` も通る |
| イベントで「一旦持ち物確認」が目的説明になる | `play.execute` の `inventoryQuestion` → `answerInventory` | `playEvent` のAI意図からも同じ回答へ。所持一覧・使い道相談・使用宣言を別々に試す |
| 何をすればよいか分からない／イベント報酬が誤る | 案内は `event-guidance.eventBrief`、結果は `event-sessions.settleEventTurn` | `play.playEvent` で渡す履歴・使用宣言・結果種別、`event-rules.resolveEvent`、画面の `readRules` |
| 扉の価格帯・深度制限・イベント発生率を調整 | `door-prices.drawDoor`、`event-rules.eventsForDoor` | `commands.refreshRoomDoorPrices`、画面の `doorRangeForm`／`eventFrequencyForm`。価格上限で数値が同じでも抽選帯を見る |
| 新しい部屋ができない／スレッドだけ違う階層にある | `commands.moveByText` の保存結果、次に `discord-world.ensureRoomThread` | DBの部屋ID・深度・扉の行き先とDiscordのスレッドID・親チャンネルを分けて確認。再構築は `rebuildRoomThread` |
| 登録・復活後に個人チャンネルやロールが合わない | `commands.registerExplorerLocked`、`handleCommand` の該当分岐 | `discord-world.js` の墓地移動・復活、`perception.characterChannel`。Webでの現人神操作は `applyAdminExplorerEdit` |
| 部位売却・値引きは描写されたが残高が違う | `shop.trade` → `confirm` | クーポン識別と丸めは `item-use.js`、扉での引き落としは `commands.moveByText`。Webまとめ買いは画面の `purchasePatch` |
| 「使えそう？」だけで道具が消える／使っても消えない | `play.execute`、`item-use.itemIntent` | 一般道具は `ordinary-items`、転移は `travel-items`、取引・通過は各精算先。所持数と残高・所在地を同時に検証 |
| DMで金庫を置いたら所持金だけ減った | `storage-dm.storageMessage`／`storageInteraction` → `savings.settle` | `savings`・`items`・`explorers` の対応。Web経路は `applyStorage`／`settleSafe`。家具の移動制限は `placementBlock` |
| 店員が前と違う／失った部位を無視した描写 | `story.initKeeper`／`portrait`、`perception.body`／`perceivedView` | 店員個人の記憶は `story`、探索者の外見は `appearance`、個別描写は `sendGuide`。実際に行動できるかは `play` 側も見る |
| メモ・書き置き・運営裁定が次の返答に出ない | メモは `memory.recall`、部屋の痕跡は `effects`／`story`、裁定は `rulings.selectRulings` | 会話履歴の公開範囲は `conversation-log.dialogue`、AIへの裁定の組み込みは `ai.askAI` |
| 提案チャンネル／運営スレッドの返信が通常行動になる | `index.js` の `MessageCreate` | 裁定返信は `commands.handleHandoffReply`、イベント・アイテム提案は `proposals.processProposalMessage`。両方を通過してから通常プレイ |
| AIの接続先・所要時間・利用額の概算 | `config.loadConfig` → `ai.js` の `providerSettings`／`requestProvider` | ロール・タスク別設定と呼び出し側の指示を照合。トークン集計は `usage.js`、料金表示は画面の `usagePrices`／`usageSummary` |
| 同時更新・二重決済・保存サイズエラー | Botは `StateClient.save`、Webは `queuedSave` | DBは `worker/world-state.js`。409は競合、413は送信本文の大きさ。前提が変わった取引と無関係な行の更新を別々に試す |
| 公開サイトだけ古い／VMだけ古い | サイトは `.github/workflows/pages.yml`、VMは `updater/deploy.py` | 配信元は順に `docs/` とGitHubの `bot/src/`。上書きしたファイルと、実際に配信・起動された版を照合する |

<a name="systems"></a>

## 実行環境と配布経路

```mermaid
flowchart TD
  Player[Discord] --> Bot[VM上のNode.js Bot]
  Bot --> AI[選択されたローカルAIまたは外部API]
  Bot --> API[Worker の /api/state]
  Operator[運営者のブラウザー] --> Pages[GitHub Pages の運営室]
  Pages --> API
  Site[Workerが返す運営室] --> API
  API --> DB[(D1 の world_records)]
  Git[GitHub main] --> Action[Pages workflow]
  Action --> Pages
  Operator --> Panel[VMの更新室]
  Panel -->|確認した版を取得| Git
  Panel -->|適用・再起動| Bot
```

運営室と更新室は別のWebアプリです。運営室の「保存」は共有ゲーム記録の更新、更新室の「適用」はVMのプログラムの更新です。GitHubにはプログラムや同梱のイベント資料があり、プレイ中の残高・部屋・所持品は共有APIで読み書きします。

<a name="flows"></a>

## 主な処理経路

**Discordの入口。** `bot/src/index.js` は起動時にルールブックを読み、基本アイテム、扉限定イベント、部屋コードの初期化を行います。準備完了後は運営スレッド同期とイベントスレッド整理を定期実行します。スラッシュコマンド・選択・モーダルは `InteractionCreate`、文章は `MessageCreate` です。貯蓄の操作部品も独自の受け口を持ちます。コマンドの定義を変えた際のDiscordへの登録入口は `register-commands.js` です。

**プレイヤーの一言。** `processRoomMessage` から現在の探索者・場所・発言先を照合し、`processActionMessage` で部屋の順番待ち、ログ、DMの貯蓄操作などを処理します。`execute` がメモ・所持照会・転移・イベント・通常行動へ振り分けます。通常行動の `interpret` はルールに基づく判定とAIの解釈を組み合わせます。ゲーム記録を書き換える処理は `ctx.commit` などを通して最新状態で再確認します。返答の文章が正しくても、精算結果まで正しいとは限らないため、テストでは両方を見ます。

**扉からイベントを通って次の部屋へ。** `moveByText` が元の部屋・扉番号・現在価格・支払者を照合し、既存接続を調べます。新規生成時に `eventsForDoor` が候補を絞り、部屋と経路を記録します。イベントがあれば `enterRouteEvent` が元の部屋・扉・目的地・テンプレートをもとにイベント部屋を選びます。Discord側のスレッド作成・再利用・招待はその後の処理です。決着は `playEvent → settleEventTurn`。成功・失敗・見送りで効果が変わり、成功時の指定品は探索者の所持品レコードに加わります。移動先のDB記録があり招待だけ失敗した場合、部屋を再生成する前に既存の対応付けを調べます。

**携帯枠を例に、設定から表示まで。** 運営室で品を選択 → `items` の採用品に `carryBonus` を保存 → `perception.describeItem` が所有個体と採用品を照合 → `carrying.inventoryCapacity` が使用可能な個体ごとに加算 → `standardLoad` が運び方を尋ねる必要を判定 → `answerInventory` が本人に合計と内訳を表示します。購入前や床から拾う前は、`roomView` の候補品を `fitsInventory` から同じ計算に追加します。表示用に同名品をまとめる `loadView` の数量と、個体を一つずつ数える計算の入力は区別します。基本9、防水鞄2個、普通のカバン1個なら `9 + 3 + 3 + 5 = 20` が一連の回帰例です。

**売買・報酬・運営による付与。** Discordの売買は店員と見積もりを作り、確認時に `shop.confirm` が現在の所持金・品・条件を点検して精算します。Webのまとめ買いは `purchasePatch`、運営が品を直接渡す操作は `assistPatch`、イベント報酬は `settleEventTurn` が別々に所有個体を作成・移動します。ある品の仕様を変えるときは、どの入口で入手しても、採用品の設定・所有者・所在地・効果が一致するか確認します。

**DMでの貯蓄。** 通常の部屋で設置や入金を相談すると、`storageMessage` が対象の容器と操作を絞り、DMで下書きとテンプレートを作ります。テンプレートへの返信と最終確認を経て、`storageInteraction` が参加・所持・相談時点との一致を確認し、`savings.settle` が同じ更新で残高・容器・設置状態を変更します。文章は届いたが精算されていない場合、まず「下書き」「最終確認」「確定」のどこまで到達したかを特定します。

**書き置きや部屋に残した物。** 通常行動の解釈から `prepareEffects` で必要な記録を調べ、`ctx.commit → story.recordScene → effects.applyEffects` で反映します。`verified` が保存結果を確かめ、その後の入室時には `scene`・`perception` が観察できる内容を拾います。「置いた」と返信したのに後続の探索者に見えない場合は、記録が作られていないケースと、知覚・表示条件から外れたケースをここで区別できます。

**裁定と提案。** 判断不能の案件は `createAiHandoff` などから `botHandoffs` に記録し、`handoff-threads` がDiscordスレッドと結び付けます。運営の返信を `handleHandoffReply` が読み、`resolveHandoff` と `rulings` が適用範囲を扱います。「今回のみ」では元の行動・探索者・訪問の一致も確認します。対して、アイテム案・イベント案の採否は `proposals.js` が扱い、採用後に品の定義またはイベントテンプレートになります。

**複数人が同時に動いたとき。** `runRoomSerial` は同じキーのBot処理をプロセス内で順番に進めます。`StateClient` には別に書き込みキューがあり、変更行を抽出して送信し、競合時には読み直します。既に確定した操作を識別するのが `botReceipts.actionId` です。ブラウザーには独自の `queuedSave`／`rebaseEdits` があり、最終的にWorkerの `saveWorldState` が個別行の版を確認してバッチ保存します。Discordメッセージ送信やスレッド作成はDBバッチの外なので、通知先IDと保存結果の両方が調査対象です。

<a name="storage"></a>

## データを探す場所

| 確認したい内容 | 保存先・対応関係 |
|---|---|
| 現在地と訪問 | `explorers.locationId → rooms.id`。訪問を識別する `arrivalId`、人間向けの部屋コード `rooms.code`、Discord上の `discordThreadId` は用途が異なる。扉の接続先は `rooms[].doors[].destinationId` |
| 品の定義・店頭在庫・所有物 | いずれも `items`。採用品は `location=catalog`、店頭は `shop` と部屋・店員の紐付け、本人所持は `ownerId` と `location=explorer`（旧データの所在空欄を扱う経路もある）。定義との対応は正規化した `catalogKey` または名前 |
| 店員・身体・設置物 | `keepers` は部屋ごとの店員、`explorers` は所持金・欠損・外見など。`savings` は設置した貯蓄と回収状況で、対応する `items` と入出金した探索者も照合する |
| イベントの定義・進行・実績 | `events` の `isEventTemplate` が候補、部屋の `eventRun` が今回の参加・進行、`events` の発生／決着行が履歴。発生率、イベント別の重み、成功報酬はそれぞれ別設定 |
| 裁定・設定・監査 | `botHandoffs` が案件、`aiRulings` が適用可能な判断、`itemProposals` が品の提案。イベント案は `operatorSettings` の「イベント案」。同コレクションには全体設定・携帯枠・利用量など異なる種類の行がある。`audit` は運営・取引の監査記録 |
| 会話とエラー | 会話本文はVMの `conversations` 以下のサーバー別・探索者別・日別JSONL。読み戻し時は部屋・スレッド・公開範囲なども照合。`runtime-errors.log` は直近の例外。いずれも `EGRUI_LOG_DIR` または既定の状態ディレクトリを使用 |
| 使用量と一時状態 | `usage.js` が月別の途中集計をVMに保持し、共有APIの `operatorSettings` に使用量を送信。見積もり・貯蓄相談の途中状態にはプロセス内のMapがあり、再起動をまたぐ確定済みの所有・残高とは寿命が異なる |

保管形式とAPIの契約は [共有状態API](docs/API.md)、SQLの実体は [行単位への移行](drizzle/0001_entity_records.sql) を参照してください。

<a name="imports"></a>

## Botの直接依存

`bot/src/` の全37モジュールについて、Node.jsのESモジュール解析結果からリポジトリ内の**直接の静的import 133本**を両方向に並べました。入力イベント、関数引数で渡すコールバック、ブラウザー側で独立実装する処理、ファイルやHTTPを介した連携は、前の節と次の節で追えます。

修正箇所に迷いやすい理由は3つあります。

- **入口に機能が集まっている。** `commands.js` はDiscordコマンドに加えて部屋生成・移動・裁定を持ち、`play.js` はテキストの解釈・イベント進行・問い合わせを持ちます。プレイヤーが扉を開ける不具合なら、まず `moveByText` に届いたかで調査を分けられます。
- **双方向の依存がある。** たとえば `perception → story → perception`。さらに `effects`、`memory`、`item-use` もこの循環に属します。コードを移動する際は、その関数がモジュール読込時に使われるのか、Discordの行動時にだけ使われるのかを確かめます。
- **直接importしない相手にも影響する。** Webで作った採用品をBotで購入したり、Botで設置した金庫をWebで回収したりできます。こうした変更では両者が読むフィールドと、それぞれの保存後の結果を比較します。

| ファイル | 担当と検索語 | このファイルが読むモジュール | このファイルを読むモジュール |
|---|---|---|---|
| [ai.js](bot/src/ai.js) | ルールブックの読込・関連文の抽出、役割別プロンプト、実際のプロバイダー呼び出しと使用量通知。`askAI` を共通入口にする。 | `rulings` | `commands`・`index`・`memory`・`perception`・`play`・`proposals`・`shop`・`storage-dm` |
| [appearance.js](bot/src/appearance.js) | 設定から公開可能な外見を初回に拾い、身体・装備による見た目と履歴を管理する。`reviewOnce` はチャンネルを呼び出し側から受け取る。 | — | `commands`・`cooperation`・`effects`・`event-sessions`・`perception`・`play`・`shop`・`story` |
| [carrying.js](bot/src/carrying.js) | 現在の個体と入手予定品から小物数・携帯枠を計算。`inventoryCapacity`、`standardLoad`、確認済みの運搬方法を保持する `rememberCarry`。 | — | `commands`・`item-use`・`ordinary-items`・`perception`・`play`・`shop`・`travel-items` |
| [catalog.js](bot/src/catalog.js) | 採用品と個体の名前の照合、限定品の売買可否、入手時の効果案内。`catalogItems`、`forSale`、`acquisitionGuide`。 | — | `commands`・`event-rules`・`event-sessions`・`perception`・`play`・`proposals`・`shop` |
| [commands.js](bot/src/commands.js) | Discord操作の定義と分岐、探索者登録、入口補完、扉移動、死亡、運営操作・引き継ぎ。`handleCommand` 全体を読む前に `moveByText` などの個別関数を検索する。 | `ai`・`appearance`・`carrying`・`catalog`・`conversation-log`・`cooperation`・`discord-world`・`door-prices`・`event-rules`・`event-sessions`・`handoff-threads`・`item-use`・`memory`・`perception`・`player-help`・`room-codes`・`room-queue`・`rulings`・`runtime-log`・`savings`・`story`・`travel-items` | `index`・`play`・`proposals`・`register-commands`・`shop`・`storage-dm` |
| [config.js](bot/src/config.js) | VM環境変数からBot・API・AI・Discordの初期設定を組み立てる。`loadConfig`。秘密値の供給箇所。 | — | `index`・`register-commands` |
| [conversation-log.js](bot/src/conversation-log.js) | 会話のJSONL保存と履歴の再構築、探索者・日時を選ぶ運営向け出力。`logTurn`、`dialogue`、`exportConversation`。 | `runtime-log` | `commands`・`perception`・`play`・`shop`・`storage-dm`・`story` |
| [cooperation.js](bot/src/cooperation.js) | 他の探索者への同行・肩代わりなどの合意、通過代金、同行者の移動反映。`social`、`passageCost`、`payAndFollow`。 | `appearance`・`perception`・`savings`・`story` | `commands`・`play` |
| [discord-world.js](bot/src/discord-world.js) | 層チャンネルと非公開スレッドの作成・招待・再構築、墓地と復活時のDiscord処理。`ensureRoomThread`、`normalizeLayerChannels`、`reconnectEventThread`。 | `runtime-log` | `commands`・`index`・`play` |
| [door-events.js](bot/src/door-events.js) | 起動時に価格帯限定の初期イベントを登録。`seedDoorEvents` は導入済みの印で運営による編集・削除を尊重する。 | — | `index` |
| [door-prices.js](bot/src/door-prices.js) | 運営設定から扉の価格帯・出現深度・上限を読み、抽選した帯と実額を返す。`drawDoor`、`priceBand`。 | — | `commands`・`event-rules` |
| [effects.js](bot/src/effects.js) | 文章による行動が残す物・部屋の痕跡などを事前検査し、再照合してから記録する。`prepareEffects`、`applyEffects`、`verified`。 | `appearance`・`item-use`・`memory`・`perception` | `play`・`story` |
| [event-cleanup.js](bot/src/event-cleanup.js) | 空いたイベント部屋の期限を確認し、対応するDiscordスレッドの削除を再試行可能な順に進める。`cleanEventThreads`。 | `event-sessions`・`runtime-log` | `index` |
| [event-guidance.js](bot/src/event-guidance.js) | 定義と今回の舞台・履歴を説明用にまとめ、目的や行動例を整形する。`eventBrief`、`formatEventGuidance`。 | `event-sessions` | `perception`・`play` |
| [event-rules.js](bot/src/event-rules.js) | 固定／任意、発生率と価格帯別の候補選択、参加条件、報酬・移動先の解決。`eventsForDoor`、`passesDoorRate`、`resolveEvent`。 | `catalog`・`door-prices` | `commands`・`event-sessions` |
| [event-sessions.js](bot/src/event-sessions.js) | 同じ経路の参加者が合流できるイベント部屋と空室5分の再利用窓。`enterRouteEvent` が入場、`settleEventTurn` が決着と付与を担う。 | `appearance`・`catalog`・`event-rules`・`room-codes`・`savings` | `commands`・`event-cleanup`・`event-guidance`・`play` |
| [handoff-threads.js](bot/src/handoff-threads.js) | 運営案件とDiscordスレッドの対応付け、裁定返信の形式、終了スレッドの維持。`syncHandoffThreads`、`maintainClosedThreads`。 | `room-queue`・`runtime-log` | `commands`・`index` |
| [index.js](bot/src/index.js) | 常駐Botの入口。クライアント、StateClient、利用量計を作り、起動時処理・Discordイベント・定期整理を接続する。 | `ai`・`commands`・`config`・`discord-world`・`door-events`・`event-cleanup`・`handoff-threads`・`play`・`proposals`・`room-codes`・`runtime-log`・`state-client`・`storage-dm`・`usage` | — |
| [item-use.js](bot/src/item-use.js) | 切符・優待券・小包など固有の使用意思と所持条件。`itemIntent`、`couponPrice`、`consumeItem`。精算先は用途で分かれる。 | `carrying`・`story` | `commands`・`effects`・`ordinary-items`・`play`・`shop`・`travel-items` |
| [memory.js](bot/src/memory.js) | 明示メモ・習慣・筆談等の伝達手段を現在の身体と照合。`recall`、`manageMemo`、`memoCommand`。 | `ai`・`perception`・`room-queue`・`runtime-log` | `commands`・`effects`・`play` |
| [ordinary-items.js](bot/src/ordinary-items.js) | 定型の道具操作の認識と個体状態の更新。`ordinaryRequest` と `applyOrdinary`。 | `carrying`・`item-use` | `play` |
| [perception.js](bot/src/perception.js) | 所有・身体・部屋から本人が知覚できる情報を組み立て、個別描写を届ける。`body`、`roomView`、`perceivedView`、`describeRoom`。 | `ai`・`appearance`・`carrying`・`catalog`・`conversation-log`・`event-guidance`・`room-queue`・`rulings`・`runtime-log`・`savings`・`story` | `commands`・`cooperation`・`effects`・`memory`・`play`・`shop`・`storage-dm`・`story` |
| [play.js](bot/src/play.js) | プレイヤーのテキスト行動の入口・分岐と再検証。`processRoomMessage`、`execute`、`interpret`、`playEvent`、`answerInventory`。 | `ai`・`appearance`・`carrying`・`catalog`・`commands`・`conversation-log`・`cooperation`・`discord-world`・`effects`・`event-guidance`・`event-sessions`・`item-use`・`memory`・`ordinary-items`・`perception`・`room-queue`・`rulings`・`runtime-log`・`savings`・`shop`・`storage-dm`・`story`・`travel-items` | `index` |
| [player-help.js](bot/src/player-help.js) | プレイヤー用ヘルプのテーマと回答を構築。行動や設定の意味が変わったら利用案内の表現も照合する。 | — | `commands` |
| [proposals.js](bot/src/proposals.js) | 指定された運営チャンネルのメンション／返信を提案・審査に変換。`processProposalMessage` が入口。 | `ai`・`catalog`・`commands`・`room-queue`・`runtime-log` | `index` |
| [register-commands.js](bot/src/register-commands.js) | Discord RESTにコマンド定義を登録する単発の入口。`config` と `commands` を読み込む。 | `commands`・`config` | — |
| [room-codes.js](bot/src/room-codes.js) | 部屋識別コードの発行・重複回避、既存記録の補完。`generateRoomCode`、`backfillRoomCodes`。 | — | `commands`・`event-sessions`・`index` |
| [room-queue.js](bot/src/room-queue.js) | 同じキーの処理をPromiseで順番待ちさせる。`runRoomSerial`。キーは部屋のほか登録・審査などにも使う。 | — | `commands`・`handoff-threads`・`memory`・`perception`・`play`・`proposals`・`storage-dm` |
| [rulings.js](bot/src/rulings.js) | 承認済みの運営判断を今回の探索者・部屋・用途に絞り、AIに渡す文章を組み立てる。`selectRulings`、`judgmentText`。 | — | `ai`・`commands`・`perception`・`play` |
| [runtime-log.js](bot/src/runtime-log.js) | 例外の文脈をVM上のサイズ制限付きログに記録し、運営の照会に使う。 | — | `commands`・`conversation-log`・`discord-world`・`event-cleanup`・`handoff-threads`・`index`・`memory`・`perception`・`play`・`proposals`・`story` |
| [savings.js](bot/src/savings.js) | 容器の識別、設置待ちの家具・移動制限、最新状態での貯蓄精算。`placementBlock`、`settle`。 | — | `commands`・`cooperation`・`event-sessions`・`perception`・`play`・`shop`・`storage-dm`・`travel-items` |
| [shop.js](bot/src/shop.js) | 部位・品の見積もり、交渉、確定精算、床の品の取得。`trade`、`confirm`、`takeItem`。 | `ai`・`appearance`・`carrying`・`catalog`・`commands`・`conversation-log`・`item-use`・`perception`・`savings`・`story` | `play` |
| [state-client.js](bot/src/state-client.js) | 共有APIの読み取り・差分送信・再試行・操作IDの重複防止。`StateClient.transact`、`save`。 | — | `index` |
| [storage-dm.js](bot/src/storage-dm.js) | DMでの貯蓄相談、テンプレートと最終確認、Discordのボタン等を `savings` の確定処理につなぐ。 | `ai`・`commands`・`conversation-log`・`perception`・`room-queue`・`savings`・`story` | `index`・`play` |
| [story.js](bot/src/story.js) | 部屋の雰囲気・店員の人格と記憶・探索者間の知覚・痕跡の伝達。`scene`、`portrait`、`recordScene`、`passage`。 | `appearance`・`conversation-log`・`effects`・`perception`・`runtime-log` | `commands`・`cooperation`・`item-use`・`perception`・`play`・`shop`・`storage-dm` |
| [travel-items.js](bot/src/travel-items.js) | 転移道具の宣言・行き先の選定・成功時の消費。`travelRequest`、`settleTravel`。 | `carrying`・`item-use`・`savings` | `commands`・`play` |
| [usage.js](bot/src/usage.js) | プロバイダー別のトークン統一、会話本文を含まない利用量のローカル集計と共有APIへの送信。`createMeter`。 | — | `index` |

<a name="files"></a>

## Web・更新室・設定・資料の索引

### 大きい画面ファイル内の入口

画面の関数名はGitHubで検索できます。変更の際は `docs/index.html`、`github-pages/index.html`、`worker/index.js` のうち、どの版に同じ機能があるか確認します。Site版は同一オリジンのAPIを、Pages版は設定された共有APIのURLを使います。

| 画面・操作 | 表示／入力 | 保存・反映・関連箇所 |
|---|---|---|
| ナビ・検索・一覧のスクロール | `render`、`refreshSearch`、`setupLists`、`folderBar` | 日本語入力はcompositionイベントも確認。アイテムは `filteredItems` と `updateItems` |
| 部屋・扉の設定 | `rooms`、`roomCards`、`doorRangeForm` | 画面の設定行をBotの `door-prices.js` が読み取る |
| アイテムの定義と付与 | `items`、`itemLibrary`、`carryLimitForm`、`itemCarryBonus`（フォームID） | `openEditor → readForm → saveRecord`。運営の直接付与・移動は `assistPatch` |
| 売買・まとめ買い | `stores`、`reviewPurchase` | `submitPurchase → purchasePatch` が最新の探索者・売買所・個数から計算 |
| 貯蓄と金庫 | `openStorage`、`openSafe` | `applyStorage`、`settleSafe`。Discord側の `savings.js` と同じ個体・探索者・貯蓄行を照合 |
| 探索者・現人神・メモ | `explorers`、`adminExplorerFields`、`habitControls` | `applyAdminExplorerEdit`、`saveHabits`。Discordの権限判定と探索者の `adminExplorer` は別の値 |
| イベント定義 | `history`、`eventFrequencyForm`、`eventPanel` | 個別ルールは `readRules`。候補テンプレート、通常抽選の全体設定、実際の発生履歴を分ける |
| 裁定・記憶・利用量 | `rulingsPage`、`lorePage`、`usage` | `storeRuling`、`saveLore`、`usageSummary`。利用量の表示単価とBotのトークン計測は別箇所 |
| 参照確認・削除・保全 | `referencesTo`、`blockingReferences`、`integrityFindings` | 部屋削除は `roomDeletePlan → deleteRoom`。探索者のvoidは `voidImpact → doVoid`。履歴と参照が残る対象を確認 |
| 全画面共通の保存 | `load`、`changedRows`、`rebaseEdits` | `queuedSave`、`persist`、`saveLiveOperation`。HTTP応答が競合なら最新データに対して編集差分を組み直す |

### 運営サイト・保存・ビルド

| ファイル | 担当とつながり |
|---|---|
| [docs/index.html](docs/index.html) | GitHub Pagesの実際の入口。HTML・CSS・画面ロジックを同梱し、外部の共有APIを呼ぶ。画面内の入口は下表。 |
| [github-pages/index.html](github-pages/index.html) | 別の静的配布版。`export-github-page.mjs` の出力先。Pagesのワークフローは `docs/` を公開する。 |
| [worker/index.js](worker/index.js) | Site版のHTMLを埋め込み、末尾の `default.fetch` が `/` と `/api/state` を振り分ける。Site版UIと共有APIの両方を含む。 |
| [worker/world-state.js](worker/world-state.js) | 公開コレクション、D1の読み出し・変更行の保存・削除・版検証。`readWorldState` と `saveWorldState`。 |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | `main` の `docs/**` またはこのワークフローの変更、あるいは手動起動で `docs/` をPagesへ配布する。 |
| [docs/.nojekyll](docs/.nojekyll) | Pagesの静的配信用マーカー。ブラウザーのゲームロジックは `index.html` にある。 |
| [package.json](package.json) | サイト側のESM設定と `build`／`validate`／`preview` のnpm入口。Botには別のpackage.jsonがある。 |
| [scripts/build.mjs](scripts/build.mjs) | `dist` を作り直し、WorkerのJS2本とホスティング定義をコピーする。ホスティング定義の前提は末尾に記載。 |
| [scripts/export-github-page.mjs](scripts/export-github-page.mjs) | Worker内のHTMLを取り出し、APIの向き先などをPages向けに変えて `github-pages/index.html` に書く。`docs/index.html` はこのスクリプトの書き込み先に含まれない。 |
| [scripts/preview.mjs](scripts/preview.mjs) | ローカルSQLiteに2本のSQLを適用し、D1の呼び出しを包み、`dist/server/index.js` をHTTPサーバーから呼ぶ。 |
| [scripts/validate-artifact.mjs](scripts/validate-artifact.mjs) | 生成物のマニフェスト・Workerの読み込み・返却HTMLのインラインJSなどを検査するスクリプト。ビルド後に実行する。 |
| [scripts/concurrent-saves.test.mjs](scripts/concurrent-saves.test.mjs) | 3つのWeb版の保存ヘルパーを実際のソースから取り出し、競合時の再計算・順序・編集内容を検証する。 |
| [drizzle/0000_initial.sql](drizzle/0000_initial.sql) | 旧形式の `app_state` テーブルを作る初回SQL。 |
| [drizzle/0001_entity_records.sql](drizzle/0001_entity_records.sql) | `world_records`、`world_meta`、書き込み検証用テーブルを作り、旧 `app_state` の配列をレコードへ移行する。 |
| [drizzle/meta/0000_snapshot.json](drizzle/meta/0000_snapshot.json) | 初回マイグレーションのスキーマスナップショット。実行SQLは `0000_initial.sql`。 |
| [drizzle/meta/0001_snapshot.json](drizzle/meta/0001_snapshot.json) | レコード化後のスキーマスナップショット。対応するSQLは `0001_entity_records.sql`。 |
| [drizzle/meta/_journal.json](drizzle/meta/_journal.json) | Drizzleマイグレーションの順番と識別子を保持するメタ情報。 |

### Botの設定・コンテンツとテスト

| ファイル | 担当とつながり |
|---|---|
| [bot/package.json](bot/package.json) | Node.jsの要件、discord.js依存、常駐起動とコマンド登録のnpm入口。 |
| [bot/.env.example](bot/.env.example) | VMに用意する `.env` の項目例。実際の読取と既定値は `src/config.js`。 |
| [bot/.gitignore](bot/.gitignore) | Botの `.env`、依存パッケージ、npmログをGitの対象外にする設定。 |
| [bot/Dockerfile](bot/Dockerfile) | Docker向けのBot起動定義。依存と `src` を入れて `src/index.js` を実行する。更新室はVMのtmux経路を使う。 |
| [bot/content/backstage.json](bot/content/backstage.json) | 舞台裏イベントと採用アイテムの定義セット。`backstage.test.js` が直接読み込む。Botの起動時に自動登録する扉限定2件は別の `door-events.js`。 |
| [bot/test/admin-explorer.test.js](bot/test/admin-explorer.test.js) | 現人神の部位精算、権限を外した後の確認、復活後のDiscordチャンネル。 |
| [bot/test/backstage.test.js](bot/test/backstage.test.js) | 同梱のイベント定義を `enterRouteEvent`／`settleEventTurn` に渡し、成功報酬と失敗・見送りを照合。 |
| [bot/test/event-cleanup.test.js](bot/test/event-cleanup.test.js) | 空室イベントの再利用期限とスレッド整理、対応先や占有状況が変わったケース。 |
| [bot/test/player-update.test.js](bot/test/player-update.test.js) | 扉の価格・深度境界、ヘルプ、店員人格・価格・裁定の回帰例。 |
| [bot/test/proposals.test.js](bot/test/proposals.test.js) | 運営の指定チャンネルから提案・返信で採否を決め、候補やルールに反映する経路。 |
| [bot/test/room-entry.test.js](bot/test/room-entry.test.js) | 模擬のDiscord・共有状態・AI応答をつないだ横断テスト。登録、描写、行動、取引、道具、イベント、協力、裁定など。テスト名で絞る。 |
| [bot/test/state-client.test.js](bot/test/state-client.test.js) | 書き込み順、競合、応答消失、全体が大きい世界での差分保存と413。 |
| [bot/test/storage.test.js](bot/test/storage.test.js) | DMでの容器の設置・回収、確認前の取消、状態変化、並行入金、Webとの金庫判定の整合。 |
| [bot/test/usage.test.js](bot/test/usage.test.js) | トークンの集計、VM上の保存と再起動、送信結果が不明な場合の再送、ゲーム保存との干渉。 |

### VMの更新室

| ファイル | 担当とつながり |
|---|---|
| [updater/index.html](updater/index.html) | 更新室の画面構造。`panel.css` と `panel.js` を読み込む。 |
| [updater/panel.css](updater/panel.css) | 更新室専用の画面・状態表示・レイアウト。 |
| [updater/panel.js](updater/panel.js) | 画面の操作を更新室の `/api/…` に送り、状態・差分・適用結果を表示する。 |
| [updater/server.py](updater/server.py) | ローカルHTTPサーバー。静的ファイルの配信、更新キー、status／check／apply／previous／recover受付から `Deployer` を呼ぶ。 |
| [updater/deploy.py](updater/deploy.py) | GitHubの対象版・ツリー・差分の取得、ステージング、検査、tmuxでの切り替え、復旧。`plan` と `apply` が主な入口。 |
| [updater/check.mjs](updater/check.mjs) | 更新候補のJSをESモジュールとして解析し、ローカル相対importと依存解決を確認する。`deploy.py` の `syntax` が起動する。 |
| [updater/install.py](updater/install.py) | 更新室一式をVMのユーザーディレクトリに配置し、更新室用のローカルキーとsystemdユーザーソケット／サービスを用意する。 |
| [updater/versions.json](updater/versions.json) | 既知の過去版とファイルの照合値。現在の更新候補は `deploy.latest` がGitHubから取得する。 |

### ルート設定と運営資料

| ファイル | 担当とつながり |
|---|---|
| [.gitignore](.gitignore) | 生成物 `dist/`、配布アーカイブ、プレビュー用DB、Botログなどの除外設定。 |
| [README.md](README.md) | リポジトリ入口。共有DBとローカルプレビューの概要。 |
| [運営者向け導入手順書.md](運営者向け導入手順書.md) | ルート版の導入・VM配置・DB・コマンド手順。Pages側の同名ファイルとも照合する。 |
| [運営保全画面の使い方.md](運営保全画面の使い方.md) | 退避・参照箇所確認・削除・不整合・バックアップとDiscord側の扱い。 |
| [docs/API.md](docs/API.md) | 共有状態APIのGET・POST・行の版・競合・明示削除・CORS・D1移行。 |
| [docs/運営者向け導入手順書.md](docs/運営者向け導入手順書.md) | Pages配布ディレクトリ内の導入書。ルート版と内容が異なる箇所がある。 |
| [bot/README.md](bot/README.md) | Botの起動・日常操作・シナリオ別の案内。プレイヤー向け文言は `player-help.js` も参照。 |
| [bot/STATUS.md](bot/STATUS.md) | 実装状況を記載した時点資料。挙動を確認するときは該当関数とテストへ進む。 |
| [bot/appearance-guide.md](bot/appearance-guide.md) | 外見の初回設定・更新と書き置き。`appearance`、`effects`、`story` に対応。 |
| [bot/backstage-guide.md](bot/backstage-guide.md) | 舞台裏イベントの内容と転移道具。`content/backstage.json`、`travel-items` に対応。 |
| [bot/event-guide.md](bot/event-guide.md) | イベントの設定・決着に関する運営案内。`event-rules`、`event-sessions` に対応。 |
| [bot/roleplay-guide.md](bot/roleplay-guide.md) | 協力、周囲への描写、店員とのロールプレイの案内。`cooperation`、`story`、`shop` に対応。 |
| [bot/rulings-guide.md](bot/rulings-guide.md) | 運営裁定と描写再開の手引き。`rulings`、`handoff-threads`、`commands` に対応。 |
| [bot/storage-guide.md](bot/storage-guide.md) | 貯金箱・タンス・金庫とDM操作のガイド。`storage-dm`、`savings` とWeb運営画面に対応。 |
| [bot/usage-guide.md](bot/usage-guide.md) | AI利用量画面の見方・反映の案内。`usage.js` と画面の `usageSummary` に対応。 |
| [updater/README.md](updater/README.md) | 更新室の導入・利用手順。実行環境、差分の確認、適用・復旧の入口。 |

<a name="checks"></a>

## 検証と反映

### 最小の確認から始める

Botのテストは [bot/package.json](bot/package.json) のNode.js要件と `discord.js` を使います。以下は **リポジトリ直下で実行**する例です。最初は変更した経路に絞り、共有ヘルパーを変えた場合は影響先のテストまで広げます。

```sh
# 携帯枠を変えたとき。同名の個体、入手直前の判定、数量表示を確認
node --test --test-name-pattern="each usable bag|bag thresholds|catalog capacity" bot/test/room-entry.test.js

# Botの書き込み競合とWebの3版の保存処理を確認
node --test bot/test/state-client.test.js scripts/concurrent-saves.test.mjs

# Bot全体
node --test bot/test/*.test.js
```

| 変わったもの | どこに反映されるか |
|---|---|
| `bot/src/*.js` | VMの更新室がGitHub上の対象版を確認し、手動適用する。Discordに登録するコマンド定義が変わった場合は、[Botの手順](bot/README.md)で登録手順も確認 |
| `docs/**` | `main` 上の変更がPagesワークフローを起動。GitHub Pagesの公開画面 |
| `worker/*.js` とDB移行 | Site／Worker側の配布経路。Pagesの公開やBotのVM更新とは別。DBの構造変更はSQLと既存データ移行を照合 |
| `updater/*` | VMに設置した更新室自身。[更新室の手順](updater/README.md)で配布・再設置を扱う。更新室の通常のBot更新対象は `bot/src/` 直下のJS |
| ドキュメント・コンテンツJSONのみ | ファイルごとに読者・読込元を索引で確認。たとえば `backstage.json` の編集だけで稼働中の共有DBへ登録されるわけではない |

**更新室で「確認」と「適用」が食い違うとき。** ブラウザーの `panel.js` → `server.py` → `Deployer.plan` がGitHubの対象コミットを取得し、パッケージ互換性と候補JSを検査します。`Deployer.apply` が確認済みの版を切り替え、tmuxのBotを起動して状態を確認します。`versions.json` の既知版、手元で確認した候補、現在VMで起動している版はそれぞれ別に識別します。依存パッケージや更新室自身を変えた場合は、通常のJS差分適用だけではカバーされません。

### GitHubのツリーと実行環境の差

- `scripts/build.mjs` は `.openai/hosting.json` を必須入力にしていますが、対象版のGitHubツリーにはありません。クリーンなチェックアウトでSite版のビルドに進むには、そのホスティング定義を用意する必要があります。Pagesのワークフローは `docs/` を直接公開します。
- `scripts/validate-artifact.mjs` はWorkerを `data:` URLからimportします。一方、Workerには `./world-state.js` への相対importがあります。このスクリプトでのモジュール解決と、実際のファイルとして読み込むプレビューは別に確認してください。
- Botが参照する運営用・プレイヤー用ルール本文は、VMで `OPERATOR_RULEBOOK_PATH` と `PLAYER_RULEBOOK_PATH` に設定したファイルです。GitHub上のガイド類は人向けの資料です。AIの接続先は現在の `config.js` と `ai.js`、運営設定で確認できます。
- この地図は指定コミットの92ファイルをカバーします。今回加えた `CODEMAP.md` と [AGENTS.md](AGENTS.md) は次回の調査入口です。ファイルの追加や処理の移動をしたときは、該当する早見表・依存行を更新し、`git ls-tree -r --name-only HEAD` で新しいファイルの掲載漏れを確認できます。
