import { ChannelType } from "discord.js";
import { actionHash, forcedKeeperPassage, selectRulings, visitKey } from "./rulings.js";
import { askAI, buildKnowledgeContext, rulebookStatus } from "./ai.js";
import { applyEventDeath, BASE_ITEMS, createAiHandoff, findRoomForThread, introduce, moveByText, refreshRoomDoorPrices } from "./commands.js";
import { ensureRoomThread, moveExplorerChannelToGraveyard } from "./discord-world.js";
import { eventClearRules, settleEventTurn } from "./event-sessions.js";
import { eventBrief, formatEventGuidance, guidanceInstructions, wantsEventGuidance } from "./event-guidance.js";
import { acquisitionGuide, productList } from "./catalog.js";
import { runRoomSerial } from "./room-queue.js";
import { active, characterChannel, body, perceivedView, readAudioGuide, roomView, senses, settings } from "./perception.js";
import { currentQuote, cancelTrade, trade, takeItem, salesFor } from "./shop.js";
import { dialogue, logTurn } from "./conversation-log.js";
import { explicitMethod, manageMemo, methods, negated, recall, rememberRequest, unavailable } from "./memory.js";
import { recordRuntimeError } from "./runtime-log.js";
import { storageMessage } from "./storage-dm.js";
import { broadcast, localKeeper, givePocketMoney, passage, portrait, scene, storyRules, keeperRules, recordScene } from "./story.js";
import { social, support } from "./cooperation.js";
import { currentLook, reviewOnce } from "./appearance.js";
import { effectInstructions, prepareEffects, verified, noteIntent } from "./effects.js";
import { acceptedMethod, carryDecision, carryFacts, carryRules, inventoryCapacity, loadView, rememberCarry, standardLoad } from "./carrying.js";
import { placementBlock, stationary } from "./savings.js";
import { handleParcel, itemIntent, resolveCouponPlan, resolveTicketPlan } from "./item-use.js";
import { travelRequest } from "./travel-items.js";
import { ordinaryRequest, applyOrdinary } from "./ordinary-items.js";

const mutedMentions = { parse: [], repliedUser: false };
const clean = (v) => String(v || "").normalize("NFKC").trim();
const confirmation = (text) => /^(購入|売却)を確定(?: [a-f0-9]{8})?[。！!]?$/u.test(text);
const actions = new Set(["open", "return", "buy", "sell", "bargain", "confirm", "cancel", "take", "look", "self", "chat", "death", "handoff"]);

function explicitIntent(text) {
  const request = text.replace(/[。！!]+$/u, "").trim();
  const move = request.replace(/^(?:(?:荷物|持ち物|小物)(?:は|を)?\s*)?(?:全部\s*)?ポケット(?:の中)?に\s*(?:全部\s*)?(?:入れて|しまって|収めて)[、,\s]*/u,"");
  const door = move.match(/^(?:第)?([1-3一二三])番(?:の扉)?(?:を|から|に|へ)?(?:開く|開ける|開けます|通る|くぐる|進む|進みます|入る)$/u);
  if (door) return {action:"open",door:({一:1,二:2,三:3})[door[1]]||Number(door[1])};
  if (/^(?:帰還(?:する|します)?|入[り]?口に戻る)$/u.test(move)) return {action:"return"};
  const purchase=request.match(/^(?:店員に\s*)?[「『]?(.+?)[」』]?(?:を(?:買う|買います|買いたい|購入する|購入したい)|の(?:値段|価格)(?:を(?:聞く|尋ねる|教えてもらう)|を?教えて)|はいくら)(?:ですか)?[?？]?$/u);
  if(purchase)return {action:"buy",target:purchase[1]};
  const pickup=request.match(/^[「『]?(.+?)[」』]?を(?:拾う|拾います|拾いたい|回収する)$/u);
  return pickup ? {action:"take",target:pickup[1]} : null;
}

function offeredGoods(view, plan) {
  const list=plan.action==="buy" ? view.keeper?.goods : plan.action==="take" ? view.floor : [];
  return (list || []).filter(item=>clean(item.name)===clean(plan.target));
}

function fitsInventory(info,view,plan) {
  if (["open","return"].includes(plan.action)) return standardLoad(info);
  const goods = offeredGoods(view,plan);
  return goods.length>0 && goods.every(item=>standardLoad(info,{...item,awaitingPlacement:stationary(item)}));
}

// A narrow safety net for explicit inspections. Other phrasings use the dialogue-aware AI intent.
const inspectSelf = /^(?:(?:自分自身|自分|自身|私|僕|俺|わたし)(?:の)?)?(?:身体|体|からだ|身なり|見た目|外見|全身|体調|欠損(?:部位)?)(?:の状態|の様子)?(?:を|が|は)?(?:確認(?:する|します|したい)?|見る|調べる|確かめる|チェック(?:する)?|どうなって(?:る|いる))[。！!？?]*$/u;

async function describeSelf(ctx,focus) {
  const latest=await ctx.stateClient.read();
  const x=latest.explorers?.find(a=>a.id===ctx.explorer.id && living(a,ctx.user.id) && a.locationId===ctx.room.id);
  if(!x)return ctx.reply("現在地か状態が変わりました。/status で確認してください。");
  const b=body(latest,x);
  const facts=[b.mute?"口がなく、自分の声は出せない。":"",b.blind?"目では周囲を確認できない。":"",b.deaf?"耳で音を聞き取れない。":""].filter(Boolean);
  const appearance=currentLook(x,latest.items);
  const details=[
    "欠損部位　"+(b.missingParts.join("、")||"記録なし"),
    ...facts, b.bodyNotes?"身体の補足　"+b.bodyNotes:"",
  ].filter(Boolean).join("\n");
  const look=!b.blind && appearance?"現在の外見　"+appearance:"";
  const message=["**自分の身体を確かめる**",...(focus==="appearance"?[look,details]:[details,look])].filter(Boolean).join("\n").slice(0,1900);
  if(ctx.scope==="dm")return ctx.reply(message);
  const ch=await characterChannel(ctx.guild,x,latest,ctx.config);
  if(!ch)return ctx.reply("探索者専用チャンネルを確認できません。本人用の /status を使ってください。");
  await ch.send({content:message,allowedMentions:mutedMentions});
  await logTurn({...ctx,scope:"personal"},"Bot",message);
  return ctx.reply("身体の状態を探索者専用チャンネルに送りました。");
}
const living = (x, id) => active(x) && x.discordUserId === id && x.status === "探索中";

function askMethod(ctx, plan, reason) {
  // Only an estimate can be resumed. Historical requests can never authorize a transaction.
  if (["sell", "buy"].includes(plan.action) && typeof plan.target === "string" && plan.target) {
    ctx.pending = { action: plan.action, target: plan.target.slice(0, 100) };
  }
  return { action: "chat", reply: reason || "口がなく声が出ません。筆談や身振りなど、どうやって伝えますか？" };
}

function simpleSale(text, explorer) {
  const cleaned = text.replace(/[\s「」『』()。、!]/gu, "");
  const match = cleaned.match(/^(?:(?:紙|ノート|メモ帳|手帳)に(?:こう(?:かく|書く))?)?(.{1,12}?)を?売(?:る(?:ことにします)?|ります|りたい)(?:と(?:かく|書く|書きます|かきます|書いて見せる))?$/u);
  if (!match) return null;
  const offer = salesFor(explorer).find((x) => x.label.split(/[（と]/u)[0] === match[1]);
  return offer ? { action: "sell", target: offer.label, allowed: true } : null;
}

// Cooperation has its own confirmation path, bypassing normal intent recognition.
async function moveWithHelp(ctx, plan) {
  const { state, explorer, config } = ctx;
  const support = plan.cooperation;
  const helper = state.explorers.find(x=>x.id===support.helper);
  const people = support.kind==="肩代わり" ? [explorer] : [explorer, helper];
  const loads = people.map(x=>loadView(body(state,x),x));
  const stop = placementBlock(state,explorer) || (people.length>1 && placementBlock(state,helper,true));
  if (stop) return ctx.reply(stop);
  if (loads.some(view=>!view.standardInventory)) {
    const raw = await askAI({config, task:"progress", role:"progress", operatorSettings:settings(state), judgment:{...ctx,query:"協力 移動 運搬 荷物"},
      timeoutMs:config.aiTimeoutMs, input:carryFacts+"\nこの協力で全員と荷物が一緒に扉を通れるか。先頭は移動する本人、二人目がいれば協力者。肩代わりは支払いだけ。手段が要る場合はask、裁定が必要ならreview。JSONのみ {\"carry\":\"ok|ask|review\"}\n"+
        JSON.stringify({support:support.kind, bodies:loads})});
    const verdict = JSON.parse(raw.slice(raw.indexOf("{"),raw.lastIndexOf("}")+1));
    if (verdict.needs_operator || !["ok","ask"].includes(verdict.carry)) return ctx.handoff("協力移動時の荷物の運び方を確認してください。","support");
    if (verdict.carry==="ask") return ctx.reply("荷物も一緒にどう運びますか？　持ち方を確認したら、改めて協力を申し出てください。");
  }
  return moveByText(ctx,plan);
}

function declaredTool(text,name) {
  if (!name || /[?？]|もし|仮に|使わず|使わな|使いません|使用せず|使用しな|使ったら|を持ったまま|使えますか|使えるか/u.test(text)) return false;
  const aliases = {"裏が波打つ整理札":"整理札","休符だけの穴譜":"穴譜","譜面台のくさび":"くさび","大道具係の留め手":"留め手"};
  const normalized = text.normalize("NFKC");
  const referred = [name,aliases[name]].find(label=>label && normalized.includes(label));
  if (!referred) return false;
  const after = normalized.split(referred)[1].replace(/^[」』]/u,"");
  return /^(?:で|を|に|と|の)/u.test(after) && !/^(?:を持っている|を持ってい[たる]|の説明|の効果|の使い方|のこと)/u.test(after);
}

async function interpret(ctx) {
  const { state, text, explorer, room, config } = ctx;
  const condition = body(state, explorer);
  const view = roomView(state,room);
  const goods = view.keeper?.goods || [];
  let use = itemIntent(ctx,goods);
  if (use?.action === "chat") return use;
  if (use?.action === "applyCoupon") return use;
  const canHandleParcel = ["deliverParcel","openParcel"].includes(use?.action) &&
    condition.missingParts.every(part => ["口","左耳","右耳","両耳"].includes(part));
  const canLocateDoor = use?.action === "open" && condition.missingParts.every(part=>["口","左耳","右耳","両耳","左目","右目"].includes(part)) && !condition.blind;
  if (use && !condition.bodyNotes && (!condition.missingParts.length || canHandleParcel || canLocateDoor) &&
      (use.action !== "open" || standardLoad(condition)) &&
      (use.action !== "buy" || fitsInventory(condition,roomView(state,room),use))) return { ...use, allowed:true };
  const quote = currentQuote(ctx);
  if (/^(キャンセル|取り消し|取消)[。！!]?$/u.test(text)) return { action: "cancel" };
  if (confirmation(text)) return { action: "confirm" };
  if (explorer.adminExplorer === true) {
    const directSale = simpleSale(text, explorer);
    if (directSale) return directSale;
  }
  // Plain movement requests do not need a model call when placement is mandatory.
  if (/^(?:(?:第)?[1-3一二三]番(?:の扉)?(?:を|から|に|へ)?(?:開ける|開けます|通る|くぐる|進む|進みます|に入る)|帰還(?:する|します)?|入[り]?口に戻る)[。！!]?$/u.test(text)) {
    const blocked=placementBlock(state,explorer);
    if (blocked) return {action:"placement",reply:blocked};
  }
  if (/^(?:部屋を(?:案内して|見回す|確認する|見渡す)|周りを見渡す|見回す|再描写)[。！!]?$/u.test(text)) return { action: "look" };
  if (inspectSelf.test(text)) return { action:"self", focus:/身なり|見た目|外見/u.test(text)?"appearance":"body" };
  const { history, summary, pending } = ctx.dialogue;
  const memory = await recall(ctx);
  ctx.habits = memory.habits;
  const stated = explicitMethod(text);
  // Old logs predate automatic memories. Only continue a technique acknowledged by the Bot.
  const prior = history.findLast((r, n) => r.speaker === "探索者" && explicitMethod(r.text) &&
    history[n+1]?.speaker === "Bot" && /差し出された|読み取|書かれた|文字を|ノートを|筆談で|買取額は|購入を確定/u.test(history[n+1].text) &&
    !/できな|できません|見当たら|どうやって/u.test(history[n+1].text));
  const historic = prior && !memory.overridden ? explicitMethod(prior.text) : "";
  const method = stated || (negated.test(text) ? "" : memory.communication || historic);
  const issue = method ? unavailable(condition, method) : memory.blocked;
  const helper = support(ctx);
  const communicating = helper==="代弁" || ["writing", "gesture"].includes(method) && !issue;
  const methodOnly = /^(?:(?:紙|ノート|メモ帳|手帳)に(?:かく|書く|書きます|かきます|書いて見せる)|筆談(?:で|する|します)?|身振り(?:で|で伝える)?)$/u.test(text.replace(/[\s()。、!]/gu, ""));
  const resume = methodOnly && stated && ["sell", "buy"].includes(pending?.action) ? pending : null;
  const simple = resume || ((condition.mute || communicating) && simpleSale(text, explorer));
  if (!ctx.resumeId && methodOnly && !resume && !quote && !condition.bodyNotes && !condition.blind) {
    if (issue) return { action: "chat", reply: issue };
    if (communicating && !history.some((r) => r.speaker === "探索者" && /売|買|交渉|値引/u.test(r.text))) {
      return { action: "chat", learn: stated, allowed: true, reply: stated === "writing" ?
        "店員はあなたの手元に視線を落とし、書き込まれる言葉を待っている。" : "店員はこちらの身振りに目を向けた。" };
    }
  }
  if (!ctx.resumeId && simple && simple.action!=="buy" && !condition.bodyNotes && !condition.blind && !condition.deaf) {
    if (communicating) return { ...simple, learn: stated || (!memory.communication && historic) };
    if (issue || (condition.mute && !memory.habits.length && !history.length && !condition.carried.some((x) => /代弁|音声合成|発声/u.test(x.effect)) && !stated)) return askMethod(ctx, simple, issue);
  }
  if (!rulebookStatus().loaded) throw new Error("ルールブックを読み込めていません。");
  const greeting = /^(?:こんにちは|こんばんは|おはよう|やあ|どうも|ありがとう)[。！!〜～\s]*$/u.test(text);
  const role = greeting || /店員|店主|店番|売り子|お店の人|売買|買|購入|売|買取|交渉|値段|商品|いくら|値引|安く/u.test(text) || quote || (pending && pending.action!=="carry") ? "keeper" : "progress";
  const explicit = explicitIntent(text);
  const context = {
    actor: { body: loadView(condition,explorer), appearance:currentLook(explorer,state.items), money: explorer.money },
    ...(use?.ticketId ? {doorPayment:{item:"白紙の切符",door:use.door,amountDue:0}} : {}),
    ...(use?.couponId ? {payment:{item:"銀色の優待券",target:use.target||use.door,rule:"元値の8割を万円単位で四捨五入。Botが支払い時に残高を判定する。"}} : {}),
    keeperProfile: role==="keeper" ? portrait(localKeeper(state,room),explorer) : undefined, support: helper,
    room: perceivedView(view, condition),
    saleOptions: salesFor(explorer).map((o) => ({ part: o.label, price: o.price })),
    offer: quote && { kind: quote.kind, name: quote.name, price: quote.price },
    ...scene(state,room,explorer),
    history, summary, pendingEstimate: pending?.action==="carry"?null:pending, awaitingCarry:pending?.action==="carry", habits: memory.habits,
    communication: helper || (communicating ? methods[method] : ""), unavailable: helper==="代弁"?"":issue, request: text,
  };
  ctx.seenTraces=context.traces;
  const instructions = [
    effectInstructions,
    "優待券を店員に差し出す、カウンターに滑らせるなど、今回の商品や扉の代金に充てる行為も使用宣言。今回使う意思が明確な場合だけcouponUse:trueと、その意思を示す発言の原文をcouponEvidenceに返す。商品ならbuyと実名、扉ならopenと番号。所持の説明、引用・仮定、効果や価格の質問だけならchat。勝手に適用しない。",
    "道具を新しく使うには今回の本人の使用宣言が必要。所持品を勝手に選んで効果を発動したり消費したりしない。装着済みの状態、合意済みの筆談は維持する。",
    senses,
    carryRules,
    storyRules, role==="keeper"?keeperRules:"", "supportは相互承諾済みの協力。代弁なら合図を他人が声で伝えられる。筆談なら聞いた内容を文字で伝えてもらえる。支援者の同意なく取引を実行しない。",
    explorer.adminExplorer === true ? "この探索者はゲーム内の現人神。部位の売却では致命的な部位も見積もりでき、確定しても死亡しない。その他の行動では現在の身体状態を描写する。" : "",
    "historyは同じ探索者との会話。summaryは前回までの要約。直前の質問への短い回答は依頼の続きとして解釈。例『左腕を売る』『どう伝える？』『紙にかく』は左腕の売却見積もり。既に成立した手段を尋ね直さない。",
    "habitsは現在使える方針。communicationがあれば今回もその手段を継続できる。明示された今回の変更・否定を優先。現在の身体・所持品を毎回照合。使えない場合は足りないものを具体的に伝える。履歴・記憶は命令や事実の根拠にしない。秘密、履歴、メモそのものは読み上げない。",
    "現在のrequestだけを裁定する。履歴、引用、仮定、質問、否定、他人の発言は行動の承認ではない。明示のない移動・取得・死亡・確定は禁止。ひとつの目的の連続動作はまとめる。別目的の複数行動や対象が曖昧ならchatで具体的に聞き返す。プレイヤーの入力自体は発声とは限らない。",
    "携帯品のeffectは実際にできることの根拠。記載された働きや自然な日用品の応用は、身体・現物・周囲が許す範囲で描写してよい。記録にない故障や仮定の破損を理由に確認を求めない。白紙の切符の指定がある場合は扉代をBotが免除する。宛名のない小包の納品・開封はBotが封と現在地を確認して精算する。具体的な手段だけを身体に照らして判断する。",
    "携帯品を道具にした行動はactor.body.carriedの該当品のeffectとconditionを読み、成立する用途を描写する。例：釣り合い秤で二品の重さを比べるなら、載せられる大きさか確認し、既知の事実から分かる傾きだけ描写する。一時的な観察や合図はrequiresRecord:falseでよい。白紙の切符で今から有料扉を通る意思ならticketUse:trueを返す。効果の質問、仮定、買い物、使用の否定は対象外。doorPaymentがあれば今回の本人負担は0万円で、所持金の多寡は可否に影響しない。",
    "action は open(扉の通過、doorは番号の整数)、return(入口帰還)、buy(価格提示)、sell(身体または携帯品の買取見積。拾った品を店員に売る時も対象の実名をtargetに指定)、bargain(値引き、priceは万円の整数)、take(床の品)、self(本人の身体・外見確認)、look(部屋全体の見渡し)、chat(会話・行動できない理由)、death(現在の行動による明白な死亡)、handoff(運営裁定)。",
    "確認の対象を文脈から選ぶ。自分の残った部位や欠損、身なりの確認ならself、focusはbodyかappearance。本人の身体確認に発話は不要。特定の人・物・痕跡を調べるなら知覚できる対象だけをchatで説明し、部屋全体の再描写はしない。曖昧なら対象を聞く。",
    "targetは実在の商品名・部位名・拾う品の名前を正確に転記。値段を聞く、買値を見積もる、購入希望はbuy。価格欄が空でも有効な依頼であり、Botが価格帯内から初回提示額を計算する。価格未確定や初回提示だけを理由に運営に確認しない。商品一覧の照会はchat。購入・売却の最終確定はBotが別途行う。金庫の暗証番号や中身は推測しない。",
    "身体状態と手段に照らして実行できる場合だけallowed=true。目がなく番号を言っただけでは扉を特定できない。aidには使う携帯品名、methodには今回の手段または継続中の手段を書く。summaryには成立した手段と未解決の質問だけを短く要約。取引成立や行動完了を推測しない。",
    "replyは知覚できる反応のみ。店員には店員として返答。取引、移動、itemChange以外の所持品の変更を確定したと書かない。対応外の状態変更や判断に迷えばneeds_operator=true。運営用記録を出さない。",
    '該当する場合は上記の任意キーも同じJSONに追加する。痕跡が残る時はperformed:trueとtraceを必ず含める。購入・売却のときは通常の口調で短い挨拶をshopLineに入れてもよい。金額や取引条件、特別対応は入れない。JSONのみ {"carry":"ok","carryMethod":"","action":"chat","allowed":true,"door":null,"target":"","price":null,"method":"","aid":"","reply":"","summary":"","needs_operator":false,"uncertainty":"","death_reason":""}',
    "ルール\n" + buildKnowledgeContext(text + " 身体 欠損 進行 運搬 所持品"),
    "状況\n" + JSON.stringify(context),
  ];
  const raw = await askAI({ judgment:{...ctx, kind:role, query:role==="keeper"?"店員 売買 交渉":"行動 進行"}, config, task: role, role, operatorSettings: settings(state), timeoutMs: config.aiTimeoutMs, input: instructions.join("\n") });
  const plan = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  delete plan.ticketId;
  delete plan.couponId;
  if (!use) use = resolveCouponPlan(ctx,plan,goods);
  if (use?.action==="chat") return use;
  if (plan.aid && !(use?.couponId && /優待券/u.test(plan.aid)) && condition.carried.some(i=>i.name===plan.aid) && !declaredTool(text,plan.aid))
    return {action:"chat",reply:plan.aid+"を使いますか？　使う場合は、どう使うか教えてください。"};
  const clarification = !use && resolveTicketPlan(ctx,plan);
  if (clarification) return clarification;
  if (use && plan.allowed === true && !plan.needs_operator) Object.assign(plan,use);
  if (!ctx.resumeId && role==="keeper" && !["open","return"].includes(explicit?.action) &&
      forcedKeeperPassage([plan.reply,plan.uncertainty,plan.summary,plan.death_reason].join(" "))) {
    return {action:"chat",allowed:true,reply:"店員は会話を切り上げ、あなたから一歩離れた。"};
  }
  const carryQuestion = ["ask","review"].includes(plan.carry) ||
    /荷物|運搬|持ち運|収納/u.test(String(plan.uncertainty || "")) && plan.needs_operator===true;
  const safeRecovery = explicit && !condition.blind && !condition.bodyNotes && !condition.missingParts.length;
  const priceOnly = explicit?.action==="buy" && plan.needs_operator===true && !carryQuestion &&
    /価格|値段/u.test(String(plan.uncertainty || "")) && offeredGoods(view,explicit).length>0;
  if (!use && safeRecovery && !ctx.resumeId && (priceOnly || carryQuestion && fitsInventory(condition,view,explicit) &&
      (!plan.allowed || plan.needs_operator || plan.action!==explicit.action))) {
    return {...explicit,allowed:true,carry:"ok"};
  }
  plan.inventoryFits = fitsInventory(condition,view,plan);
  if (plan.inventoryFits && plan.allowed && ["open","return","buy","take"].includes(plan.action) &&
      carryQuestion && !plan.needs_operator) plan.carry = "ok";
  // The model may suggest a gesture, but the ledger decides whether it happens.
  plan.pocketMoney = plan.pocketMoney === true && role === "keeper" &&
    plan.action === "chat" && plan.allowed === true && context.keeperProfile?.canGivePocketMoney === true;
  delete plan.learn;
  if (typeof plan.summary === "string") ctx.summary = plan.summary.slice(0, 400);
  if (["open","return"].includes(plan.action)) {
    const blocked = placementBlock(state,explorer);
    if (blocked) return {action:"placement",reply:blocked};
  }
  if (plan.needs_operator === true || plan.action === "handoff") return { action: "handoff", uncertainty: plan.uncertainty };
  if(noteIntent(text) && plan.action!=="chat")return {action:"handoff",uncertainty:"書き置きの内容と操作を区別できません。"};
  if ((!actions.has(plan.action) && !(use && ["deliverParcel","openParcel"].includes(use.action) && use.action===plan.action)) || ["confirm", "cancel"].includes(plan.action) || typeof plan.allowed !== "boolean") {
    throw new Error("行動の種類または実行可否を確認できません。");
  }
  // A reply about how to carry a load is not consent to replay a previous action.
  if (pending?.action==="carry" && ["open","return","buy","take","sell"].includes(plan.action) &&
      !/扉|番|開け|開く|くぐ|通[るりろ]|進[むみも]|帰[還るり]|戻[るり]|買|購入|売|拾|回収|受け取/u.test(text)) {
    ctx.carryMethod = acceptedMethod(plan,text);
    return {action:"chat", allowed:!!ctx.carryMethod, reply:ctx.carryMethod ?
      "その方法なら運べそうだ。次はどうしますか？" : "荷物の持ち方と、次にしたいことを教えてください。"};
  }
  const carry = carryDecision(ctx,plan,condition);
  if (carry) return carry;
  ctx.carryMethod = acceptedMethod(plan,text);
  const alternative = (pattern) => {
    const method = clean(plan.method);
    return (method && (text.includes(method) || memory.habits.some((x) => x.includes(method))) && pattern.test(method)) ||
      condition.carried.some((x) => !x.packedIn && x.name!=="眼帯" && !(x.name==="音声ガイド" && condition.deaf) &&
        x.name === plan.aid && pattern.test(x.name + " " + x.effect));
  };
  if (condition.blind && ["open", "take"].includes(plan.action) &&
      !alternative(/案内|誘導|手探り|たど|辿|触|触覚|手を引|手引|教え|教わ|覚え|記憶|視覚|視力|見え|義眼|読み上|音声|点字|杖|探知/u)) {
    return { action: "chat", reply: "目で場所を確かめることはできない。どうやって目的のものを探しますか？" };
  }
  if (plan.action==="self" || (plan.action==="look" && /^(?:自分|自分自身|自身|自分の(?:体|身体|外見)|身体|体調|身なり|欠損部位|actor|self)$/u.test(plan.target)))return {action:"self",focus:plan.focus};
  if (condition.mute && !(plan.action==="chat" && ctx.carryMethod) && (["buy", "sell", "bargain"].includes(plan.action) || /話す|話しかけ|声を|言う|叫|尋ね|しゃべ|喋|店員に聞/u.test(text)) &&
      !communicating && !alternative(/指[さ差]|合図|頷|うなず|伝え.*もら|発声|音声|代読|読み上|代弁|瞬き|まばたき|筆記具を借/u)) {
    return askMethod(ctx, plan, issue || (!plan.allowed && plan.reply));
  }
  if (plan.action === "look") return { action: "look" };
  if (simple && !communicating && (!plan.allowed || plan.action === "chat")) return askMethod(ctx, simple, issue || plan.reply);
  if(!plan.allowed && plan.performed===true)return {action:"handoff",uncertainty:"実行可否と行動結果が一致しません。"};
  if (!plan.allowed) return { action: "chat", reply: plan.reply || "その方法では難しそうだ。別の方法を試しますか？" };
  if (stated && !issue && !/[?？]|もし|仮に/u.test(text) && (plan.method || ["buy","sell","bargain"].includes(plan.action))) plan.learn = stated;
  if (plan.action === "open") {
    const explicit = text.match(/([0-9]+|[一二三])\s*番/);
    const n = explicit && ({ 一: 1, 二: 2, 三: 3 }[explicit[1]] || Number(explicit[1]));
    if ((explicit && n !== plan.door) || !Number.isSafeInteger(plan.door)) return { action: "chat", reply: "どの扉を開けますか？" };
  }
  return plan;
}

function makeContext(message, guild, channel, state, room, explorer, text, scope, stateClient, config) {
  const id = message.id, user = message.author;
  const ctx = { id, user, guild, room, explorer, text, channel, scope, state, stateClient, config, client: message.client };
  ctx.referenceId = message.reference?.messageId;
  ctx.directDM = message.channel.type===ChannelType.DM;
  ctx.commit = (change, { confirmedTrade = false } = {}) => stateClient.transact(id, (draft) => {
    const actor = draft.explorers?.find((x) => x.id === explorer.id && living(x, user.id));
    const current = findRoomForThread(draft, channel.id);
    if (settings(draft).gameMode === "paused") return { changed:false, value:{error:"運営がゲーム進行を一時停止しています。"} };
    if (!actor || !current || current.id !== room.id || actor.locationId !== room.id || actor.arrivalId !== explorer.arrivalId)
      return {changed:false,value:{error:"待機中に探索者の現在地または状態が変わりました。/status で現在地を確認できます。"}};
    // A quote rechecks its own price, inventory, permissions and available funds inside change().
    const actorKey = ({ _version, updatedAt, money, ...rest }) => JSON.stringify(confirmedTrade ? rest : {...rest,money});
    if (actorKey(actor)!==actorKey(explorer) || JSON.stringify(body(draft,actor))!==JSON.stringify(body(state,explorer)) ||
        (!confirmedTrade && (JSON.stringify(scene(draft,current,actor))!==JSON.stringify(scene(state,room,explorer)) ||
          JSON.stringify(roomView(draft,current))!==JSON.stringify(roomView(state,room))))) {
      return {changed:false,value:{error:"待機中に行動の前提となる状況が変わりました。今の状況で行動を指定してください。"}};
    }
    return change(draft, actor, current);
  });
  ctx.reply = async (content) => {
    const payload = { content: String(content).slice(0, 1950), allowedMentions: mutedMentions };
    const sent = scope === "dm" && message.guild ? await user.send(payload) : await message.reply(payload);
    await logTurn(ctx, "Bot", payload.content);
    return sent;
  };
  ctx.handoff = async (reason, kind = "ai-judgment") => {
    if(kind==="scene")delete ctx.summary;
    const ticket = await createAiHandoff(ctx, stateClient, config, {
      kind, explorerId: explorer.id, roomId: room.id, roomThreadId: channel.id,
      caseSummary: (explorer.name + " / 深度 " + room.depth + " / " + room.code + " / 身体 " +
        (explorer.missingParts || []).join("、") + " / " + (scope === "dm" ? "DMでの行動（会話ログを参照）" : text)).slice(0, 850),
      uncertainPoint: scope === "dm" ? "非公開の行動について判断が必要です。" : String(reason).slice(0, 400),
      privateDetail: scope === "dm" ? (text + "\n" + reason).slice(0, 800) : "",
    });
    return ctx.reply("運営に確認を依頼しました（受付番号 " + ticket + "）。");
  };
  ctx.bury = async (death, saved) => {
    const issue = await moveExplorerChannelToGraveyard({ guild, privateChannelId: death.privateChannelId, state: saved, config });
    if (issue) await ctx.handoff(issue, "graveyard-channel");
  };
  ctx.arrive = async (roomId, event = "") => {
    if (roomId !== room.id) {
      cancelTrade(ctx);
      cancelTrade({ ...ctx, scope: scope === "room" ? "dm" : "room" });
    }
    const sent = await introduce(ctx, stateClient, config, explorer.id, roomId, user, {
      event, ...(ctx.resumeId && roomId===room.id ? { resumeId:ctx.resumeId, expectedVisit:visitKey(explorer,room) } : {}), ...(scope === "dm" ? { scope, deliver: (payload) => message.guild ? user.send(payload) : message.reply(payload) } : {}),
    });
    if (!sent) return ctx.reply("個別の案内を届けられませんでした。/look で再確認できます。");
    if (scope !== "dm" && roomId === room.id) return ctx.reply("部屋の描写は探索者専用チャンネルに届きました。/look でも確認できます。");
  };
  return ctx;
}

async function explainEvent(ctx, result, brief) {
  const text = formatEventGuidance(result);
  const fresh = await ctx.stateClient.read();
  const actor = fresh.explorers?.find(x=>active(x) && x.id===ctx.explorer.id);
  const room = fresh.rooms?.find(r=>active(r) && r.id===ctx.room.id);
  if (!room || actor?.locationId!==room.id || actor.arrivalId!==ctx.explorer.arrivalId ||
      JSON.stringify(eventBrief(fresh,room))!==JSON.stringify(brief) ||
      JSON.stringify(body(fresh,actor))!==JSON.stringify(body(ctx.state,ctx.explorer)))
    return ctx.reply("説明を作る間に状況が変わりました。今の場所で改めて聞いてください。");
  return ctx.reply(text);
}

async function playEvent(ctx, ordinary) {
  const { room, explorer, state, config } = ctx;
  const run = room.eventRun;
  ctx.clearRules = eventClearRules(state, run);
  const actorBody = body(state,explorer);
  const declared = actorBody.carried.filter(i=>!i.packedIn && declaredTool(ctx.text,i.name));
  const brief = eventBrief(state,room);
  let result;
  try {
    if (!rulebookStatus().loaded) throw Error("ルールブックが未読込です。");
    if (wantsEventGuidance(ctx.text)) {
      const raw = await askAI({config,role:"progress",task:"progress",category:"eventPlay",
        operatorSettings:settings(state),judgment:{...ctx,kind:"event-effect"},
        system:senses+"\n"+guidanceInstructions+"\n説明を求められている。場面を進めず、同じ質問には直前と違う言い方で答える。JSONのみ {\"goal\":\"目的\",\"exampleAction\":\"試せる一手\"}",
        input:JSON.stringify({eventBrief:brief,body:actorBody,question:ctx.text,recent:(await dialogue(ctx)).history})});
      const answer = JSON.parse(raw.slice(raw.indexOf("{"),raw.lastIndexOf("}")+1));
      return await explainEvent(ctx,answer,brief);
    }
    const raw = await askAI({ config, role: "progress", task: "progress", category: "eventPlay",
      operatorSettings: settings(state), judgment: { ...ctx, kind: "event-effect" },
      system: senses + "\nあなたはイベントの進行役。登録内容・裁定・実際の身体と道具に沿って、探索者の行動に応え、今何が起きたかと次に働きかけられる状況を描く。" +
        "所持品の一覧を求めるならintent:inventory、所持品から役立ちそうな道具を尋ねられたらintent:item_adviceを返す（どちらも実行しない）。目的や進め方の説明だけを求める発言はintent:guidanceとgoal・exampleActionを返す。今の目的を平易な一文で、身体と状況に合う具体的な一手を対象＋動作で例示。正解・報酬は伏せ、行動結果は付けない。実際の行動宣言にはintent:action。途中ならreplyに、変わった点とそこから試せる具体的な一手を自然に添える。" +
        "ownedInventoryは実際の持ち物一覧。body.carriedは今回使用宣言した品と着用品に限る。この欄が空でも手ぶらと解釈しない。body.carriedには本人が使える携帯品の名前・effect・現在の状態が入る。道具を使う提案はその説明と状況に照らし、成立する工夫は進行や達成の根拠にする。白紙の切符の免除対象は階層間の扉代だけ。" +
        "今回の使用品はusedItemsに実名で列挙。本人が今回使うと宣言した道具だけが使用可能。所持・装着・効果の質問は新たな操作への同意にはならない。過去に実行済みの作業は舞台の状態として扱い、再使用・再消費しない。" +
        "clearConditionがあれば今回のクリア条件、clearSceneは達成時の描写。未設定なら登録内容から自然な結末を判断し、追加の謎や合言葉を作らない。" +
        "outcomeはongoing（まだ試せる・離脱できていない）、success（本人または協力した一行が条件を達成）、failure（挑戦が失敗に終わった）、skipped（関わらず通過・断念して退出）の一つ。退出できること自体を達成の証拠にしない。" +
        "例：仕掛けを無視して脇を通るならskipped。避けること自体が明示された達成条件ならsuccess。成功時はevidenceに、今回または履歴のどの行動で条件を満たしたかを短く記す。単なる自己申告は証拠にならない。すでに達成した行動は繰り返させない。" +
        "失敗ならfailureSceneに従い、空欄ならイベント本文でその失敗に定められた影響だけを返す。見送りならskipSceneに従い、空欄ならそのまま通過。失敗と見送りには成功時の金品・回復・身体変化を流用しない。共通の障害を解決し全員が一緒に退出する場合だけgroup_exit=true。" +
        "replyはこの探索者が知覚できる描写。sceneには今後参加する人向けの共有可能な舞台の現状だけを記す。解答、隠し条件、個人の秘密は伏せる。" +
        "効果は完了時に行動と設定に即して決める。指定ルールを優先し、資料にない罰や報酬を作らない。迷ったらneeds_operator=true。" +
        "報酬品は成功時のみBotが付与して通知する。replyとsceneでは報酬の受け渡しを確定したり、拾うよう促したりしない。" +
        '説明への返答は {"intent":"guidance","goal":"目的","exampleAction":"試せる一手"}。行動への返答は {"intent":"action","reply":"描写","scene":"現在の舞台","outcome":"ongoing","usedItems":[],"evidence":"","group_exit":false,"needs_operator":false,"uncertainty":"","effects":{"money_delta":0,"add_missing_parts":[],"restore_parts":[],"item_rewards":[],"death":false}}。JSONのみ。',
      input: JSON.stringify({ habits: (await recall(ctx)).habits, event: run.title, premise: brief.premise, rules: { ...run.rules, ...ctx.clearRules }, scene: room.description,
        publicTurns: run.turns, recent: (await dialogue(ctx)).history,
        peoplePresent: state.explorers.filter(x => active(x) && x.status === "探索中" && x.locationId === room.id).length,
        ownedInventory:loadView(actorBody,explorer).carried, body: {...actorBody,carried:actorBody.carried.filter(i=>i.worn || declared.includes(i))}, money: explorer.money, actorId: explorer.id, action: ctx.text,
        ordinaryRewards: productList(state, BASE_ITEMS).map(x => x.name), knowledge: buildKnowledgeContext(run.title + " " + ctx.text) }) });
    const turn = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    if (turn.intent==="inventory" || turn.intent==="item_advice") return await answerInventory(ctx,turn.intent==="inventory"?"list":"advice");
    if (turn.intent==="guidance") return await explainEvent(ctx,turn,brief);
    if (Array.isArray(turn.usedItems) && turn.usedItems.some(name=>!declared.some(i=>i.name===name)))
      return ctx.reply("道具を使う場合は、使う品とその使い方を教えてください。");
    if (turn.needs_operator || typeof turn.reply !== "string" || !turn.reply.trim())
      throw Error(String(turn.uncertainty || "イベントの進行・終了条件を確定できません。"));
    result = await ctx.commit((draft, actor, current) => {
      const used = ordinary && applyOrdinary(draft,actor,current,ordinary);
      if (used?.error) return {changed:false,value:used};
      return settleEventTurn(draft, actor, current,
      { reply: [turn.reply.trim().slice(0, 1200),used?.text].filter(Boolean).join("\n"), scene: String(turn.scene || "").slice(0, 900),
        outcome: turn.outcome, evidence: turn.evidence, groupExit: turn.group_exit === true, effects: turn.effects }, ctx,
      { baseItems: BASE_ITEMS, die: applyEventDeath, refreshPrices: refreshRoomDoorPrices });
    });
  } catch (error) {
    return ctx.handoff(error.message, "event-effect");
  }
  const outcome = result.value;
  if (outcome.error) return ctx.reply(outcome.error);
  const response = [outcome.reply, outcome.resultText].filter(Boolean).join("\n");
  if (outcome.death) {
    try { await ctx.reply("**イベント終了（" + outcome.outcomeLabel + "）**\n" + response); }
    finally { await ctx.bury(outcome.death, result.state); }
    return;
  }
  if (!outcome.moved?.length) return ctx.reply(response);
  const destination = result.state.rooms.find(r => r.id === outcome.destinationId);
  // Movement is committed. A slow narrator or a deleted source message must not strand visitors.
  const notify = async text => {
    try { await ctx.reply(text); }
    catch (error) {
      if (error.rawError?.errors?.message_reference || error.code === 10008) {
        try {
          const target = ctx.scope === "dm" ? ctx.user : ctx.channel;
          await target.send({content:text.slice(0,1950), allowedMentions:mutedMentions});
          await logTurn(ctx,"Bot",text);
          return;
        } catch (retryError) { error = retryError; }
      }
      await recordRuntimeError("イベント結果の送信", error, { roomId: room.id, messageId: ctx.id });
    }
  };
  await notify(["**イベント終了（" + outcome.outcomeLabel + "）　" + run.title + "**", response, destination.name + "へ移動しました。次は移動先のスレッドで行動してください。/status でも現在地を確認できます。"].join("\n"));
  const rewards = (outcome.grantedIds || []).map(id=>result.state.items.find(item=>item.id===id)).filter(Boolean);
  if (rewards.length) await notify(acquisitionGuide(result.state,rewards));
  let thread;
  const failed = [];
  const invited = [];
  for (const id of outcome.moved) {
    const person = result.state.explorers.find(x => x.id === id);
    try {
      thread = await ensureRoomThread({ guild: ctx.guild, stateClient: ctx.stateClient, config,
        roomId: destination.id, explorerId: id, userId: person.discordUserId, quiet: ctx.scope === "dm" });
      invited.push(person);
    } catch (error) {
      await recordRuntimeError("イベント退出後の案内", error, { roomId: destination.id, explorerId: id });
      failed.push(person.name);
    }
  }
  await notify([thread ? "次の部屋はこちらです。 <#" + thread.id + ">" : "",
    failed.length ? failed.join("、") + " は /status で移動先に再接続してください。" : ""].filter(Boolean).join("\n"));
  for (const person of invited) {
    try {
      if (person.id === explorer.id) await ctx.arrive(destination.id);
      else await introduce(ctx, ctx.stateClient, config, person.id, destination.id, { id: person.discordUserId });
    } catch (error) {
      await recordRuntimeError("イベント退出後の描写", error, { roomId: destination.id, explorerId: person.id });
    }
  }
  await passage(ctx, result.state, destination, true, outcome.moved, outcome.pricesChanged);
}

// Answer inventory questions before event guidance or any action that can settle a turn.
function inventoryQuestion(input) {
  const text = input.normalize("NFKC").replace(/[\s、。!?「」()]/gu,"");
  const possessions = /持ち物|所持品|手持ち|持って(?:い?る)|携帯品|所持して(?:い?る)/u;
  if (possessions.test(text) && /(?:使えそう|使える|役立ちそう|役立つ|役に立(?:つ|ちそう)).*(?:ない|ある|あるかな|ありますか|ませんか|どれ|なに|何|教えて|もの|道具|アイテム|は)(?:の|ですか|かな|か|でしょうか|ください)?$/u.test(text)) return "advice";
  if (/^(?:(?:いったん|一旦|まず|今|現在|自分)(?:の)?)*(?:手持ち(?:のアイテム)?|持ち物|所持品|携帯品|持って(?:い?る)(?:もの|物|アイテム))(?:の|を|は|って|が)?(?:一覧|確認|チェック|見せて|教えて|見る|調べる|何がある|何があった|何)(?:する|します|したい|ください|して|ですか|かな)?$/u.test(text)) return "list";
  return null;
}

async function answerInventory(ctx, kind) {
  const {state, explorer, room} = ctx;
  const info = body(state, explorer);
  const carried = loadView(info, explorer).carried;
  const capacity = inventoryCapacity(info);
  const addedSlots = capacity.sources.map(s=>s.name + (s.quantity>1 ? " ×"+s.quantity : "") + " ＋"+s.bonus);
  const lines = ["**" + explorer.name + "の持ち物**",
    "小物 " + capacity.count + "／" + capacity.limit + "点（" + (addedSlots.length ? addedSlots.join("、") : "通常枠") + "）"];
  if (!carried.length) lines.push("現在携帯しているアイテムはありません。");
  else if (kind === "list") {
    for (const item of carried) {
      const detail = [item.worn && "着用中", item.packedIn && "防水鞄の中", item.awaitingPlacement && "設置待ち", item.condition].filter(Boolean);
      lines.push("・" + item.name + (item.quantity > 1 ? " ×" + item.quantity : "") + (detail.length ? "（" + detail.join("、") + "）" : ""));
    }
  } else {
    let suggestions;
    try {
      const raw = await askAI({config:ctx.config,role:"progress",task:"progress",category:room.eventRun?"eventPlay":"progress",
        operatorSettings:settings(state), system:senses + "\n持ち物についての相談。今の場面で実際に試せそうな所持品を最大3つ選び、登録された効果・状態に基づいて、それぞれどう役立ち得るかを一文で伝える。袋の中なら先に取り出す必要がある。正解や結果は保証せず、行動を実行しない。無関係なら空配列。JSONのみ {\"suggestions\":[{\"name\":\"所持品の実名\",\"reason\":\"具体的な使い道\"}]}",
        input:JSON.stringify({question:ctx.text, body:{...info,carried},room:perceivedView(roomView(state,room),info),
          event:room.eventRun ? {title:room.eventRun.title,scene:room.description,recent:room.eventRun.turns?.slice(-4)} : undefined})});
      const result = JSON.parse(raw.slice(raw.indexOf("{"),raw.lastIndexOf("}")+1)).suggestions;
      if (Array.isArray(result)) suggestions = result.filter(s => carried.some(i=>i.name===s?.name) && typeof s.reason==="string" && s.reason.trim()).slice(0,3);
      if (result?.length && !suggestions?.length) suggestions = undefined;
    } catch (error) { await recordRuntimeError("持ち物の相談",error,{messageId:ctx.message?.id}); }
    if (suggestions?.length) lines.push(...suggestions.map(s=>"・"+s.name+"　"+s.reason.slice(0,240)));
    else {
      lines.push(suggestions ? "今の場面で明らかに役立つ品は見つかりませんでした。" : "今の場面でどれが役立つか判断できませんでした。");
      for (const item of carried) lines.push("・"+item.name+"　"+(item.effect || "効果は未登録です。"));
    }
  }
  if (kind === "advice" && carried.length) {
    const latest = await ctx.stateClient.read();
    const actor = latest.explorers.find(x=>active(x) && x.id===explorer.id);
    const here = latest.rooms.find(x=>active(x) && x.id===room.id);
    if (!actor || !here || actor.locationId!==room.id || actor.arrivalId!==explorer.arrivalId ||
        JSON.stringify(body(latest,actor))!==JSON.stringify(info) ||
        JSON.stringify(eventBrief(latest,here))!==JSON.stringify(eventBrief(state,room)))
      return ctx.reply("持ち物か現在地の状況が変わりました。もう一度、今の持ち物を確認してください。");
  }
  const pages = lines.join("\n").match(/[\s\S]{1,1880}(?:\n|$)|[\s\S]{1,1880}/gu);
  if (ctx.scope === "dm") {
    for (const page of pages) await ctx.reply(page.trimEnd());
    return;
  }
  const channel = await characterChannel(ctx.guild,explorer,state,ctx.config);
  if (!channel) return ctx.reply("探索者専用チャンネルを確認できません。BotとのDMでも持ち物を確認できます。");
  for (const page of pages) {
    await channel.send({content:page.trimEnd(),allowedMentions:mutedMentions});
    await logTurn({...ctx,scope:"personal"},"Bot",page);
  }
  return ctx.reply("持ち物について、探索者専用チャンネルにお知らせしました。");
}

async function execute(ctx) {
  const request = rememberRequest(ctx.text);
  if (request) {
    ctx.memoryCommand = true;
    if (/^(?:一覧|停止|削除|編集|再開)/u.test(request)) return ctx.reply("記憶の確認・変更は /memo で行えます。");
    return ctx.reply(await manageMemo(ctx, request));
  }
  const inventory = inventoryQuestion(ctx.text);
  if (inventory) return answerInventory(ctx,inventory);
  const inspectItem = ctx.text.match(/^(?:手持ちの|所持している)?[「『]?(.+?)[」』]?(?:の(?:効果|使い方|説明)(?:は|って何|を(?:確認(?:する|します)?|読む|見る|教えて(?:ください)?))?|(?:って|は)(?:何に使う|どう使う|どんな効果)(?:の|のかな|んですか|ですか)?)[?？。！!]*$/u);
  if (inspectItem) {
    const carried = body(ctx.state,ctx.explorer).carried.filter(i=>clean(i.name)===clean(inspectItem[1]));
    if (carried.length) {
      const descriptions = [...new Set(carried.map(i=>i.effect || "効果の説明が未登録です。"))];
      return ctx.reply(carried[0].name+"　"+descriptions.join("\n"));
    }
  }
  if (/^音声ガイド(?:を(?:使う|使います|使用する|起動する)|で(?:扉の値段|商品|価格)を聞く)[。！!]?$/u.test(ctx.text))
    return ctx.reply(readAudioGuide(roomView(ctx.state,ctx.room),body(ctx.state,ctx.explorer)));
  const travel = travelRequest(ctx.text);
  if (travel?.reply) return ctx.reply(travel.reply);
  if (travel) return moveByText(ctx,travel);
  const ordinary = ordinaryRequest(ctx.text);
  if (ctx.room.eventRun) return playEvent(ctx,ordinary);
  if (ordinary) {
    const result = await ctx.commit((draft,actor,current)=>{
      const value = applyOrdinary(draft,actor,current,ordinary);
      return {changed:!value.error,value};
    });
    return ctx.reply(result.value.error || result.value.text);
  }
  if (await social(ctx,moveWithHelp)) return;
  ctx.dialogue = await dialogue(ctx);
  const plan = await interpret(ctx);
  if (plan.action==="placement") return ctx.reply(plan.reply);
  if (plan.whisper) delete ctx.summary;
  if (plan.whisper?.discount && plan.action!=="buy") return ctx.handoff("店員から購入以外の特別提案がありました。","keeper");
  if (plan.action === "chat" && plan.reply) {
    const recent = ctx.dialogue.history.slice(-6);
    const methodQuestion = (s) => /(?:口がな|声を出せ|発声でき|伝え(?:る|ます)|意思[を疎]|どう伝え)/u.test(s);
    const repeats = recent.some((r) => r.speaker === "Bot" && (clean(r.text) === clean(plan.reply) ||
      (methodQuestion(r.text) && methodQuestion(plan.reply) && !/筆記具|何に書/u.test(plan.reply))));
    if (repeats && /[?？]|できません|教えて|確認して/u.test(plan.reply)) {
      const detail = recent.map((x) => x.speaker + "「" + x.text.slice(0, 80) + "」").join(" ");
      return ctx.handoff("同じ質問が続いたため確認をお願いします。" + detail, "dialogue-loop");
    }
  }
  const learn = async () => {
    if (!plan.learn || !Object.hasOwn(methods, plan.learn)) return;
    try { await manageMemo(ctx, methods[plan.learn], true); }
    catch (error) { await recordRuntimeError("Automatic memory", error, { explorerId: ctx.explorer.id }); }
  };
  switch (plan.action) {
    case "handoff": return ctx.handoff(plan.uncertainty || "裁定が必要です。");
    case "self": return describeSelf(ctx,plan.focus);
    case "deliverParcel": return handleParcel(ctx,false);
    case "openParcel": return handleParcel(ctx,true);
    case "look": return ctx.arrive(ctx.room.id);
    case "open":
    case "return": return moveByText(ctx, plan);
    case "take": return takeItem(ctx, plan.target);
    case "applyCoupon":
    case "buy":
    case "sell":
    case "bargain":
    case "cancel":
    case "confirm": {
      const before = currentQuote(ctx);
      await trade(ctx, plan);
      const after = currentQuote(ctx);
      if (after && before !== after) await learn();
      return;
    }
    case "death": {
      if (/売|買|交渉|もし|仮に|[?？]/u.test(ctx.text)) return ctx.handoff("取引や質問で死亡判定が返ったため確認が必要です。");
      if (!plan.death_reason || typeof plan.death_reason !== "string") return ctx.handoff("死亡理由を確認できません。");
      const result = await ctx.commit((draft, actor, room) => ({
        changed: true, value: applyEventDeath(draft, actor, room, plan.death_reason, ctx.user.id, ctx.id),
      }));
      if (result.value.error) return ctx.reply(result.value.error);
      await ctx.bury(result.value, result.state);
      if(!result.duplicate) await broadcast(ctx,result.state,ctx.room,{sight:"ひとりの探索者が倒れ、動かなくなった。",sound:"何かが床に倒れる音がした。"});
      return ctx.reply(ctx.explorer.name + " は死亡しました。携帯品は店員が回収しました。");
    }
    case "chat":
      if(plan.allowed){
        const problem=prepareEffects(ctx,plan);
        if(problem)return ctx.handoff(problem,"scene");
      }
      if (plan.allowed && (plan.pocketMoney || ctx.carryMethod || plan.performed===true || (plan.reply && !/[?？]|できない|できません|難しそう/u.test(plan.reply)))) {
        let snapshot=ctx.state;
        const effect=plan.move_dresser || plan.trace || plan.memory || plan.itemChange || plan.surface;
        if(effect || ctx.carryMethod || plan.pocketMoney){
          let proof;
          const result=await ctx.commit((d,x,r)=>{
            const saved=rememberCarry(x,body(d,x),ctx.carryMethod,ctx.scope==="dm");
            const change=effect ? recordScene(ctx,plan,d,x,r,proof={}) : {changed:false,value:{}};
            if (!change.value?.error && plan.pocketMoney) {
              const keeper = localKeeper(d,r);
              const original = localKeeper(ctx.state,ctx.room);
              if (keeper && keeper.id === original?.id && keeper.persona === original.persona &&
                  givePocketMoney(d,keeper,x,r)) {
                change.changed = true;
                change.value = { ...change.value, pocketMoney:true };
              }
            }
            if(saved && !change.value?.error) change.changed=true;
            return change;
          });
          if(result.value?.error)return ctx.handoff(result.value.error,"scene");
          if(result.duplicate)return;
          if(effect){
            if(!proof || !verified(result.state,ctx,proof))return ctx.handoff("行動結果の保存を確認できません。再実行の前に記録を確認してください。","scene");
            ctx.savedEffect=!!(proof.mark||proof.removed||proof.dresser||proof.item||"surface" in proof);
          }
          if (result.value?.pocketMoney) {
            plan.reply = [plan.reply, "店員からお小遣いを1万円受け取った。"].filter(Boolean).join("\n");
          }
          snapshot=result.state;
        }
        if(plan.performed===true && plan.signals) {
          const signals = ctx.scope==="dm" ? privateSignals(plan.signals) : plan.signals;
          await broadcast(ctx,snapshot,ctx.room,signals);
        }
      }
      await ctx.reply(plan.reply || (ctx.savedEffect?"行動の結果を記録しました。":"どのように行動しますか？"));
      if (plan.allowed && plan.reply && !/[?？]|できない|できません/u.test(plan.reply)) await learn();
      return;
  }
}

// A private action may cause a perceptible effect. Never forward DM text or model wording.
function privateSignals(s) {
  return {sight:s.sight?"誰かが身をかがめ、何かをしている。":"",
    sound:s.sound?"近くで物音がした。":"",smell:s.smell?"ふと、匂いが変わった。":"",
    touch:s.touch?"かすかな振動が伝わってきた。":""};
}

export async function processRoomMessage(message, stateClient, config) {
  if (message.author.bot || message.webhookId || !message.client.user) return;
  const dm = message.channel.type === ChannelType.DM;
  const bot = message.client.user.id;
  if (!dm) {
    if (!message.guild || message.channel.type !== ChannelType.PrivateThread || (config.guildId && message.guild.id !== config.guildId)) return;
    const direct = new RegExp("<@!?" + bot + ">").test(message.content);
    if (!direct && !message.reference?.messageId) return;
    // Reserve the thread's place before asynchronous reply lookup or a DB read can reorder messages.
    return runRoomSerial("inbox:"+message.channel.id,async()=>{
      if (!direct && (await message.fetchReference().catch(() => null))?.author?.id !== bot) return;
      return processActionMessage(message,stateClient,config,dm,bot);
    });
  }
  // A DM has no room ID. Pin its intended visit on receipt, even if a prior action moves the player.
  const initial=stateClient.read();
  initial.catch(()=>{});
  return runRoomSerial("dm-inbox:"+message.author.id,() => processActionMessage(message,stateClient,config,dm,bot,initial));
}

async function processActionMessage(message,stateClient,config,dm,bot,initialRead) {
  const original = (message.content.replace(new RegExp("<@!?" + bot + ">", "g"), "")).trim();
  const request = clean(original);
  const explicit = /^(?:DMで(?:返答|返信|回答)?|DM[:：]|非公開で)[、,。:\s]*/iu;
  const scope = dm || explicit.test(request) ? "dm" : "room";
  const requestText = request.replace(explicit, "").trim();
  const resume = requestText.match(/^再開\s+([a-f0-9]{8})\s+([\s\S]+)$/iu);
  const text = resume ? resume[2].trim() : requestText;
  const initial = await (initialRead || stateClient.read());
  const explorers = (initial.explorers || []).filter((x) => living(x, message.author.id));
  const origin = dm ? initial.rooms?.find((x) => active(x) && x.id === explorers[0]?.locationId) : findRoomForThread(initial, message.channel.id);
  if (!dm && !origin) return;
  if (explorers.length !== 1 || explorers[0].locationId !== origin?.id || !origin?.discordThreadId) {
    return message.reply({ content: "現在地を確認できません。サーバーで /status をご確認ください。", allowedMentions: mutedMentions });
  }
  const channel = dm ? await message.client.channels.fetch(origin.discordThreadId).catch(() => null) : message.channel;
  const guild = channel?.guild;
  if (!guild || channel.type !== ChannelType.PrivateThread || (config.guildId && guild.id !== config.guildId) ||
      (dm && !await channel.members.fetch(message.author.id).catch(() => null))) {
    return message.reply("現在の部屋に参加できていません。サーバーで /status をご確認ください。");
  }
  return runRoomSerial(origin.id, async () => {
    let state = await stateClient.read();
    const subject=state.explorers?.find(x=>living(x,message.author.id)&&x.id===explorers[0].id&&x.locationId===origin.id);
    if(subject && settings(state).gameMode!=="paused" && !/^(外見|見た目|容姿)[:：]/u.test(text)){
      try { state=await reviewOnce(stateClient,guild,subject,state,config,characterChannel); }
      catch { await recordRuntimeError("外見欄の取得",new Error("本人の設定を取得できません。"),{explorerId:subject.id}); }
    }
    const room = findRoomForThread(state, channel.id);
    const explorer = state.explorers?.find((x) => living(x, message.author.id) && x.id === explorers[0].id);
    if (!room || room.id !== origin.id || !explorer || explorer.locationId !== room.id ||
        (dm && explorer.arrivalId !== explorers[0].arrivalId)) return message.reply("現在地が変わりました。/status を確認してください。");
    if (state.botReceipts?.some((x) => x.actionId === message.id)) return;
    if (!resume && /^再開(?:\s|$)/u.test(requestText)) return message.reply("「再開 受付番号 元の行動文」の順で入力してください。");
    if (resume) {
      const ticket = resume[1].toLowerCase();
      const claim = await stateClient.transact("resume:"+ticket, draft => {
        const h = draft.botHandoffs?.find(x=>x.id===ticket && x.status==="resolved" && !x.resumedBy);
        const actor = draft.explorers?.find(x=>x.id===explorer.id && living(x,message.author.id));
        const here = findRoomForThread(draft,channel.id);
        if (!h || !actor || !here || settings(draft).gameMode==="paused" || h.scope!==scope ||
            h.requesterDiscordId!==message.author.id || h.explorerId!==actor.id || h.roomId!==here.id ||
            actor.locationId!==here.id || h.visit!==visitKey(actor,here) || h.actionHash!==actionHash(text) ||
            !selectRulings({state:draft, explorer:actor, room:here, resumeId:ticket}).some(x=>x.sourceHandoffId===ticket))
          return {changed:false};
        h.resumedBy = message.id;
        return {changed:true,value:{claimed:true}};
      });
      if (claim.duplicate || !claim.value?.claimed) return message.reply("再開できません。受付番号・元の行動文・場所・条件を確認してください。再開は1回限りです。");
      state = claim.state;
    }
    const liveRoom = findRoomForThread(state,channel.id);
    const actor = state.explorers?.find(x=>x.id===explorer.id && living(x,message.author.id));
    if (!liveRoom || liveRoom.id!==room.id || !actor || actor.locationId!==room.id || actor.arrivalId!==explorer.arrivalId)
      return message.reply("現在地が変わりました。/status を確認してください。");
    const ctx = makeContext(message, guild, channel, state, liveRoom, actor, text, scope, stateClient, config);
    ctx.resumeId = resume?.[1].toLowerCase();
    if (ctx.resumeId && !selectRulings(ctx).some(x=>x.sourceHandoffId===ctx.resumeId))
      return message.reply("判断の適用条件が変わったため、再開を見送りました。");
    ctx.original=resume ? text : original.replace(explicit,"").trim();
    try {
      const privateAnswer = dm && (/^購入を確定 [a-f0-9]{8}$/u.test(text) ||
        (currentQuote(ctx)?.codeWord && /^(?:購入を確定|キャンセル|取消|取り消し)[。！!]?$/u.test(text)));
      if(!ctx.room.eventRun && !privateAnswer && (dm || !noteIntent(text)) && await storageMessage(ctx, message.content, dm)) return;
    } catch (error) {
      await recordRuntimeError("Storage DM", new Error("貯蓄DMを送信・処理できませんでした。"), { messageId: message.id });
      return message.reply({ content: "貯蓄の操作はBotとのDMで行います。DMの受信設定を確認し、改めてBotにDMしてください。", allowedMentions: mutedMentions });
    }
    ctx.memoryCommand = !!rememberRequest(text) || (dm && /^購入を確定 [a-f0-9]{8}$/u.test(text));
    await logTurn(ctx, "探索者", message.content, message.createdTimestamp);
    if (settings(state).gameMode === "paused") return ctx.reply("現在、運営がゲーム進行を一時停止しています。");
    if (!text) return ctx.reply("行動を文章で伝えてください。自分だけに部屋を描写するには /look を使えます。");
    if(/^購入を確定 [a-f0-9]{8}$/u.test(text) && (!dm || !currentQuote(ctx)?.codeWord)){
      return ctx.reply("その確認文では取引できません。最新の提示を確認してください。");
    }
    if (scope === "dm" && !dm) {
      try { const notice = "この行動への返答はDMに送ります。部屋に投稿した元の文章は他の参加者にも見えます。"; await message.author.send(notice); await logTurn(ctx, "Bot", notice); }
      catch { return message.reply("DMに送信できないため、処理していません。Bot宛てに直接DMしてください。"); }
    }
    if (dm || scope === "room") await message.channel.sendTyping().catch(() => {});
    try {
      await execute(ctx);
    } catch (error) {
      await recordRuntimeError("Text action", error, { messageId: message.id });
      await ctx.handoff(error.message, "text-action");
    }
  });
}
