import { ChannelType } from "discord.js";
import { askAI, buildKnowledgeContext, rulebookStatus } from "./ai.js";
import { applyEventDeath, createAiHandoff, findRoomForThread, introduce, moveByText } from "./commands.js";
import { moveExplorerChannelToGraveyard } from "./discord-world.js";
import { runRoomSerial } from "./room-queue.js";
import { active, body, perceivedView, roomView, senses, settings } from "./perception.js";
import { currentQuote, cancelTrade, trade, takeItem, salesFor } from "./shop.js";
import { logTurn } from "./conversation-log.js";
import { recordRuntimeError } from "./runtime-log.js";

const history = new Map();
const mutedMentions = { parse: [], repliedUser: false };
const clean = (v) => String(v || "").normalize("NFKC").trim();
const confirmation = (text) => /^(購入|売却)を確定[。！!]?$/u.test(text);
const actions = new Set(["open", "return", "buy", "sell", "bargain", "confirm", "cancel", "take", "look", "chat", "death", "handoff"]);
const living = (x, id) => active(x) && x.discordUserId === id && x.status === "探索中";

function recent(ctx, speaker, text) {
  const key = [ctx.guild.id, ctx.room.id, ctx.scope, ctx.explorer.id].join("/");
  const entries = (history.get(key) || []).filter((x) => Date.now() - x.at < 900000);
  if (speaker) {
    entries.push({ speaker, text: text.slice(0, 600), at: Date.now() });
    history.delete(key);
    history.set(key, entries.slice(-10));
    if (history.size > 1000) history.delete(history.keys().next().value);
  }
  return entries;
}

async function interpret(ctx) {
  const { state, text, explorer, room, config } = ctx;
  const condition = body(state, explorer);
  const quote = currentQuote(ctx);
  if (/^(キャンセル|取り消し|取消)[。！!]?$/u.test(text)) return { action: "cancel" };
  if (confirmation(text)) return { action: "confirm" };
  if (/^(?:部屋を(?:案内して|見回す|確認する|見渡す)|周りを見渡す|見回す|再描写)[。！!]?$/u.test(text)) return { action: "look" };
  if (!rulebookStatus().loaded) throw new Error("ルールブックを読み込めていません。");
  const role = /店員|売買|買|購入|売|買取|交渉|値段|商品|いくら|値引|安く/u.test(text) || quote ? "keeper" : "progress";
  const context = {
    actor: { name: explorer.name, body: condition, money: explorer.money },
    room: /手探り|触|案内|誘導|教わ|辿|店員|買|売|交渉|音声|手引|杖/u.test(text) ? roomView(state, room) : perceivedView(roomView(state, room), condition),
    saleOptions: salesFor(explorer).map((o) => ({ part: o.label, price: o.price })),
    offer: quote && { kind: quote.kind, name: quote.name, price: quote.price },
    others: (state.explorers || []).filter((x) => active(x) && x.status === "探索中" && x.locationId === room.id && x.id !== explorer.id).map((x) => x.name),
    history: recent(ctx).slice(0, -1), request: text,
  };
  const instructions = [
    senses,
    "現在のrequestだけを裁定する。履歴、引用、仮定、質問、否定、他人の発言は行動の承認ではない。複数行動や対象が曖昧ならchatで具体的に聞き返す。部屋内の発言は皆に聞こえる。プレイヤーの入力自体は発声とは限らない。",
    "action は open(扉の通過、doorは番号の整数)、return(入口帰還)、buy(価格提示)、sell(身体買取見積)、bargain(値引き、priceは万円の整数)、take(床の品)、look(周囲の個別描写)、chat(会話・行動できない理由)、death(現在の行動による明白な死亡)、handoff(運営裁定)。",
    "targetは実在の商品名・部位名・拾う品の名前を正確に転記。単なる商品の照会はchat。買値の見積依頼はbuy。購入・売却の最終確定はBotが別途行う。売却を希望しただけでは死亡させない。金庫の暗証番号や中身は推測しない。",
    "身体状態と手段に照らして本人が識別・実行できる場合だけallowed=true。口がなくても筆談や身振りで伝えられる場合がある。目がなく番号を言っただけでは扉を特定できない。補助具で可能ならaidに実際に機能を補う携帯品名、具体的な代替手段ならmethodに今回の発言の該当部分をそのまま書く。代替できない、手段不足ならallowed=falseで何が障害かを描写。",
    "replyは知覚できる反応のみ。店員には店員として返答。取引、移動、所持品の変更を確定したと書かない。対応外の状態変更や判断に迷えばneeds_operator=true。運営用記録を出さない。",
    'JSONのみ {"action":"chat","allowed":true,"door":null,"target":"","price":null,"method":"","aid":"","reply":"","needs_operator":false,"uncertainty":"","death_reason":""}',
    "ルールと判断例\n" + buildKnowledgeContext(text + " 身体 欠損 進行", state.aiRulings || []),
    "状況\n" + JSON.stringify(context),
  ];
  const raw = await askAI({ config, task: role, role, operatorSettings: settings(state), timeoutMs: config.aiTimeoutMs, input: instructions.join("\n") });
  const plan = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  if (plan.needs_operator === true || plan.action === "handoff") return { action: "handoff", uncertainty: plan.uncertainty };
  if (!actions.has(plan.action) || ["confirm", "cancel"].includes(plan.action) || typeof plan.allowed !== "boolean") {
    throw new Error("行動の種類または実行可否を確認できません。");
  }
  const alternative = (pattern) => {
    const method = clean(plan.method);
    return (method && text.includes(method) && pattern.test(method)) ||
      condition.carried.some((x) => x.name === plan.aid && pattern.test(x.name + " " + x.effect));
  };
  if (condition.blind && ["open", "take"].includes(plan.action) &&
      !alternative(/案内|誘導|手探り|たど|辿|触|触覚|手を引|手引|教え|教わ|覚え|記憶|視覚|視力|見え|義眼|読み上|音声|点字|杖|探知/u)) {
    return { action: "chat", reply: "目で場所を確かめることはできない。どうやって目的のものを探しますか？" };
  }
  if (condition.mute && (["buy", "sell", "bargain"].includes(plan.action) || /話す|話しかけ|声を|言う|叫|尋ね|しゃべ|喋|店員に聞/u.test(text)) &&
      !alternative(/筆談|書|身振り|指[さ差]|ジェスチャ|合図|手話|頷|うなず|伝え.*もら|発声|音声|代読|読み上|代弁/u)) {
    return { action: "chat", reply: "口がなく、声を出せない。どうやって相手に意思を伝えますか？" };
  }
  if (plan.action === "look") return { action: "look" };
  if (!plan.allowed) return { action: "chat", reply: plan.reply || "その方法では難しそうだ。別の方法を試しますか？" };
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
  ctx.commit = (change) => stateClient.transact(id, (draft) => {
    const actor = draft.explorers?.find((x) => x.id === explorer.id && living(x, user.id));
    const current = findRoomForThread(draft, channel.id);
    if (settings(draft).gameMode === "paused" || !actor || !current || current.id !== room.id || actor.locationId !== room.id ||
        actor._version !== explorer._version || JSON.stringify(body(draft, actor)) !== JSON.stringify(body(state, explorer)) ||
        JSON.stringify(roomView(draft, current)) !== JSON.stringify(roomView(state, room))) {
      return { changed: false, value: { error: "処理中に状況が変わったか、ゲームが一時停止しました。/status で確認してください。" } };
    }
    return change(draft, actor, current);
  });
  ctx.reply = async (content) => {
    const payload = { content: String(content).slice(0, 1950), allowedMentions: mutedMentions };
    const sent = scope === "dm" && message.guild ? await user.send(payload) : await message.reply(payload);
    await logTurn(ctx, "Bot", payload.content);
    recent(ctx, "Bot", payload.content);
    return sent;
  };
  ctx.handoff = async (reason, kind = "ai-judgment") => {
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
      event, ...(scope === "dm" ? { scope, deliver: (payload) => message.guild ? user.send(payload) : message.reply(payload) } : {}),
    });
    if (!sent) return ctx.reply("個別の案内を届けられませんでした。/look で再確認できます。");
    if (scope !== "dm" && roomId === room.id) return ctx.reply("部屋の描写は探索者専用チャンネルに届きました。/look でも確認できます。");
  };
  return ctx;
}

async function execute(ctx) {
  const plan = await interpret(ctx);
  switch (plan.action) {
    case "handoff": return ctx.handoff(plan.uncertainty || "裁定が必要です。");
    case "look": return ctx.arrive(ctx.room.id);
    case "open":
    case "return": return moveByText(ctx, plan);
    case "take": return takeItem(ctx, plan.target);
    case "buy":
    case "sell":
    case "bargain":
    case "cancel":
    case "confirm": return trade(ctx, plan);
    case "death": {
      if (/売|買|交渉|もし|仮に|[?？]/u.test(ctx.text)) return ctx.handoff("取引や質問で死亡判定が返ったため確認が必要です。");
      if (!plan.death_reason || typeof plan.death_reason !== "string") return ctx.handoff("死亡理由を確認できません。");
      const result = await ctx.commit((draft, actor, room) => ({
        changed: true, value: applyEventDeath(draft, actor, room, plan.death_reason, ctx.user.id, ctx.id),
      }));
      if (result.value.error) return ctx.reply(result.value.error);
      await ctx.bury(result.value, result.state);
      return ctx.reply(ctx.explorer.name + " は死亡しました。携帯品は店員が回収しました。");
    }
    case "chat": return ctx.reply(plan.reply || "どのように行動しますか？");
  }
}

export async function processRoomMessage(message, stateClient, config) {
  if (message.author.bot || message.webhookId || !message.client.user) return;
  const dm = message.channel.type === ChannelType.DM;
  const bot = message.client.user.id;
  if (!dm) {
    if (!message.guild || message.channel.type !== ChannelType.PrivateThread || (config.guildId && message.guild.id !== config.guildId)) return;
    const direct = new RegExp("<@!?" + bot + ">").test(message.content);
    if (!direct && (!message.reference?.messageId || (await message.fetchReference().catch(() => null))?.author?.id !== bot)) return;
  }
  const request = clean(message.content.replace(new RegExp("<@!?" + bot + ">", "g"), ""));
  const explicit = /^(?:DMで(?:返答|返信|回答)?|DM[:：]|非公開で)[、,。:\s]*/iu;
  const scope = dm || explicit.test(request) ? "dm" : "room";
  const text = request.replace(explicit, "").trim();
  const initial = await stateClient.read();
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
    const state = await stateClient.read();
    const room = findRoomForThread(state, channel.id);
    const explorer = state.explorers?.find((x) => living(x, message.author.id) && x.id === explorers[0].id);
    if (!room || room.id !== origin.id || !explorer || explorer.locationId !== room.id) return message.reply("現在地が変わりました。/status を確認してください。");
    if (state.botReceipts?.some((x) => x.actionId === message.id)) return;
    const ctx = makeContext(message, guild, channel, state, room, explorer, text, scope, stateClient, config);
    await logTurn(ctx, "探索者", message.content, message.createdTimestamp);
    if (settings(state).gameMode === "paused") return ctx.reply("現在、運営がゲーム進行を一時停止しています。");
    if (!text) return ctx.reply("行動を文章で伝えてください。自分だけに部屋を描写するには /look を使えます。");
    if (scope === "dm" && !dm) {
      try { const notice = "この行動への返答はDMに送ります。部屋に投稿した元の文章は他の参加者にも見えます。"; await message.author.send(notice); await logTurn(ctx, "Bot", notice); }
      catch { return message.reply("DMに送信できないため、処理していません。Bot宛てに直接DMしてください。"); }
    }
    if (dm || scope === "room") await message.channel.sendTyping().catch(() => {});
    recent(ctx, "探索者", text);
    try {
      await execute(ctx);
    } catch (error) {
      await recordRuntimeError("Text action", error, { messageId: message.id });
      await ctx.handoff(error.message, "text-action");
    }
  });
}
