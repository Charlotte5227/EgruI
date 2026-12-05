import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ModalBuilder, StringSelectMenuBuilder,
  TextInputBuilder, TextInputStyle,
} from "discord.js";
import { randomUUID } from "node:crypto";
import { askAI } from "./ai.js";
import { ensureRoomThread } from "./discord-world.js";
import { runRoomSerial } from "./room-queue.js";

const ephemeral = { flags: MessageFlags.Ephemeral };
const now = () => new Date().toISOString();
const isAlive = (x) => x && x.status === "探索中" && !x.archived;
const missing = (x) => new Set(x.missingParts || []);
const digits = {
  "左腕": ["左手の親指", "左手の人差指", "左手の中指", "左手の薬指", "左手の小指"],
  "右腕": ["右手の親指", "右手の人差指", "右手の中指", "右手の薬指", "右手の小指"],
  "左足": ["左足の親指", "左足の人差指", "左足の中指", "左足の薬指", "左足の小指"],
  "右足": ["右足の親指", "右足の人差指", "右足の中指", "右足の薬指", "右足の小指"],
};

function salesFor(explorer) {
  const lost = missing(explorer), options = [];
  const singles = [
    ["左目", 1000], ["右目", 1000], ["左耳", 800], ["右耳", 800],
    ["鼻", 500], ["口", 700], ["心臓", 5000], ["脳", 5000 + Number(explorer.passedDoors || 0) * 100],
    ["左肺", 1000], ["右肺", 1000], ["髪", 20],
  ];
  const pairs = [
    ["両目", ["左目", "右目"], 2500], ["両耳", ["左耳", "右耳"], 2000], ["両肺", ["左肺", "右肺"], 3000],
  ];
  for (const [label, parts, price] of pairs) if (parts.every((part) => !lost.has(part))) options.push({ label: label + "（同時）", code: "pair:" + parts.join(","), parts, price });
  for (const [part, basePrice] of singles) {
    if (lost.has(part) || (part === "脳" && lost.has("脳味噌"))) continue;
    options.push({ label: part === "脳" ? "脳味噌（通過扉補正込み）" : part, code: "part:" + part, parts: [part], price: basePrice });
  }
  for (const [limb, attachedDigits] of Object.entries(digits)) {
    if (lost.has(limb)) continue;
    const availableDigits = attachedDigits.filter((d) => !lost.has(d) && !lost.has("指"));
    const price = availableDigits.length === 5 ? 1500 : 600 + availableDigits.length * 100;
    options.push({ label: limb + "と残っている指", code: "limb:" + limb, parts: [limb, ...availableDigits], price });
  }
  for (const group of Object.values(digits)) for (const part of group) {
    const parent = part.startsWith("左手") ? "左腕" : part.startsWith("右手") ? "右腕" : part.startsWith("左足") ? "左足" : "右足";
    if (!lost.has(part) && !lost.has("指") && !lost.has(parent)) options.push({ label: part, code: "part:" + part, parts: [part], price: 100 });
  }
  return options;
}

function findRoomAndExplorer(state, userId, channelId) {
  // A Discord thread ID and the persisted room ID are different identifiers.
  // Resolve either so shop buttons continue to work after a thread is recreated.
  const room = (state.rooms || []).find((x) => (x.id === channelId || x.discordThreadId === channelId) && !x.voided && !x.archived);
  const explorer = room && (state.explorers || []).find((x) => x.discordUserId === userId && x.locationId === room.id && isAlive(x));
  return { room, explorer };
}

function keeperForRoom(state, room) {
  if (!room) return null;
  const keepers = (state.keepers || []).filter((x) => !x.voided && !x.archived);
  return keepers.find((x) => x.id === room.keeperId) || keepers.find((x) => x.roomId === room.id) || null;
}

function keeperGoods(state, room, keeper) {
  if (!room || !keeper) return [];
  const inventory = new Set((keeper.inventory || []).map((x) => typeof x === "string" ? x : x?.id).filter(Boolean));
  return (state.items || []).filter((x) => inventory.has(x.id) && x.shopKeeperId === keeper.id && x.location === "shop" && x.roomId === room.id && !x.voided && !x.archived);
}

async function replenishLegacyGoods(stateClient, state, room, keeper) {
  const inventory = new Set((keeper.inventory || []).map((x) => typeof x === "string" ? x : x?.id).filter(Boolean));
  const unlistedGoods = (state.items || []).filter((x) => x.shopKeeperId === keeper.id && x.location === "shop" && x.roomId === room.id && !x.voided && !x.archived && !inventory.has(x.id));
  const availableKeys = new Set(keeperGoods(state, room, keeper).map((x) => x.catalogKey || x.name.toLocaleLowerCase("ja")));
  const previouslySold = new Map();
  for (const item of state.items || []) {
    if (item.shopKeeperId !== keeper.id || item.location !== "explorer" || !item.ownerId || item.voided || item.archived) continue;
    const key = item.catalogKey || item.name.toLocaleLowerCase("ja");
    if (!availableKeys.has(key) && !previouslySold.has(key)) previouslySold.set(key, item);
  }
  if (!unlistedGoods.length && !previouslySold.size) return state;
  const result = await stateClient.transact("shop-replenish:" + keeper.id + ":" + randomUUID(), (draft) => {
    const currentKeeper = keeperForRoom(draft, room);
    if (!currentKeeper) return { changed: false, value: {} };
    currentKeeper.inventory ||= [];
    const ids = new Set(currentKeeper.inventory.map((x) => typeof x === "string" ? x : x?.id).filter(Boolean));
    let changed = false;
    for (const item of draft.items || []) {
      if (item.shopKeeperId === currentKeeper.id && item.location === "shop" && item.roomId === room.id && !item.voided && !item.archived && !ids.has(item.id)) {
        currentKeeper.inventory.push(item.id); ids.add(item.id); changed = true;
      }
    }
    const keys = new Set(keeperGoods(draft, room, currentKeeper).map((x) => x.catalogKey || x.name.toLocaleLowerCase("ja")));
    for (const item of previouslySold.values()) {
      const sold = (draft.items || []).find((x) => x.id === item.id && x.shopKeeperId === currentKeeper.id && x.location === "explorer" && x.ownerId && !x.voided && !x.archived);
      if (!sold) continue;
      const key = sold.catalogKey || sold.name.toLocaleLowerCase("ja");
      if (keys.has(key)) continue;
      const replacement = { id: randomUUID(), name: sold.name, rank: sold.rank, effect: sold.effect, price: sold.price,
        location: "shop", ownerId: "", roomId: room.id, shopKeeperId: currentKeeper.id, catalogKey: key,
        restockedFromItemId: sold.id, createdAt: now() };
      draft.items.unshift(replacement); currentKeeper.inventory.push(replacement.id); keys.add(key); changed = true;
    }
    return changed ? { changed: true, value: { restored: true } } : { changed: false, value: {} };
  });
  return result.state || await stateClient.read();
}

function missingRecordMessage(state, userId, channelId) {
  const { room } = findRoomAndExplorer(state, userId, channelId);
  if (!room) return "このスレッドと保存された部屋記録が結び付いていません。探索者本人が /status を実行すると、現在地の部屋スレッドを再同期できます。";
  const explorer = (state.explorers || []).find((x) => x.discordUserId === userId);
  if (!explorer) return "このDiscordアカウントの探索者記録がありません。探索者登録ボタンから登録してください。";
  if (!isAlive(explorer)) return "この探索者は現在探索中ではありません。状態は /status で確認できます。新しい探索者として再登録することもできます。";
  if (explorer.locationId !== room.id) {
    const location = (state.rooms || []).find((x) => x.id === explorer.locationId && !x.voided && !x.archived);
    return "探索者の現在地は「" + (location?.name || "別の部屋") + "」です。/status を実行して現在地の部屋スレッドへ移動してください。";
  }
  return "探索者の記録を読み込めませんでした。少し待ってから再試行してください。解消しない場合は運営へお知らせください。";
}

function audit(draft, action, label, details, userId, meta = {}) {
  draft.audit ||= [];
  draft.audit.unshift({ id: randomUUID(), at: now(), action, type: "売買所", label, details, actor: userId });
  draft.audit = draft.audit.slice(0, 500);
  draft.events ||= [];
  draft.events.unshift({ id: randomUUID(), kind: "取引", title: action, description: details, ...meta, at: now() });
}

function rankPriceBounds(rank) {
  return ({ "リター": [0, 5], "ジャンク": [3, 50], "コモン": [50, 500], "レア": [500, 1000], "エピック": [1000, 100000] })[String(rank || "").replace(/^.*?\s/, "")];
}

async function createHandoff(i, stateClient, config, state, summary, uncertain, reason = "") {
  const id = randomUUID().slice(0, 8);
  await stateClient.transact(i.id + ":shop-handoff", (draft) => {
    draft.botHandoffs ||= [];
    draft.botHandoffs.unshift({ id, status: "open", kind: "shop", requesterDiscordId: i.user.id,
      explorerId: summary.explorerId, roomId: summary.roomId, roomThreadId: i.channel.id,
      caseSummary: summary.text, uncertainPoint: uncertain, aiReason: reason, createdAt: now() });
    return { changed: true, value: { id } };
  });
  const latest = await stateClient.read();
  const settings = (latest.operatorSettings || []).find((x) => x.id === "global") || {};
  const channelId = settings.operatorChannelId || config.operatorChannelId;
  const roleId = settings.operatorRoleId || config.operatorRoleIds[0];
  const channel = channelId ? await i.client.channels.fetch(channelId).catch(() => null) : null;
  if (channel?.isTextBased()) await channel.send({
    content: (roleId ? "<@&" + roleId + ">" : "運営") + " **売買所の確認 " + id + "**\n場所: <#" + i.channel.id + ">\n状況: " + summary.text + "\n迷った点: " + uncertain + (reason ? "\nAIの判断: " + reason : ""),
    allowedMentions: { roles: roleId ? [roleId] : [] },
  }).catch(() => {});
  return id;
}

async function selectReply(i, mode, state, stateClient) {
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
  if (mode === "sell") {
    const offers = salesFor(explorer);
    if (!offers.length) return i.reply({ content: "現在売却できる身体部位はありません。", ...ephemeral });
    const menu = new StringSelectMenuBuilder().setCustomId("er:shop:sell-select").setPlaceholder("売却する身体部位を選択").addOptions(offers.slice(0, 25).map((x) => ({ label: (x.label + " · " + x.price.toLocaleString("ja-JP") + "万円").slice(0, 100), value: x.code })));
    return i.reply({ content: "固定価格で売却します。心臓または脳味噌の売却は、特別なアイテム等がなければ死亡します。", components: [new ActionRowBuilder().addComponents(menu)], ...ephemeral });
  }
  let keeper = keeperForRoom(state, room);
  if (!keeper) return i.reply({ content: "この部屋に店員の記録がありません。", ...ephemeral });
  state = await replenishLegacyGoods(stateClient, state, room, keeper);
  keeper = keeperForRoom(state, room);
  const goods = keeperGoods(state, room, keeper);
  if (!goods.length) return i.reply({ content: "この店員の取扱商品が登録されていません。", ...ephemeral });
  const menu = new StringSelectMenuBuilder().setCustomId("er:shop:buy-select").setPlaceholder("購入する商品を選択").addOptions(goods.slice(0, 25).map((x) => ({ label: (x.name + " · " + x.rank).slice(0, 100), description: String(x.effect || "説明なし").slice(0, 100), value: x.id })));
  return i.reply({ content: "商品を選択してください。価格未確定の商品は、店員がランク基準に沿って価格を提示します。", components: [new ActionRowBuilder().addComponents(menu)], ...ephemeral });
}

async function offerPurchase(i, stateClient, config) {
  const itemId = i.values[0];
  const state = await stateClient.read();
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
  const keeper = keeperForRoom(state, room);
  const item = keeperGoods(state, room, keeper).find((x) => x.id === itemId);
  if (!keeper) return i.reply({ content: "この部屋に店員の記録がありません。", ...ephemeral });
  if (!item) return i.reply({ content: "商品が見つからないか、すでに購入されています。商品一覧を開き直してください。", ...ephemeral });
  await i.deferReply(ephemeral);
  const catalogKey = item.catalogKey || item.name.toLocaleLowerCase("ja");
  const previousPurchases = (state.items || []).filter((x) =>
    (x.obtainedFromKeeperId === keeper.id || (x.shopKeeperId === keeper.id && x.location === "explorer")) &&
    (x.catalogKey || x.name.toLocaleLowerCase("ja")) === catalogKey).length;
  if (previousPurchases > 0) {
    try {
      const raw = await askAI({ config, task: "keeper", role: "keeper", operatorSettings: (state.operatorSettings || []).find((x) => x.id === "global") || {}, timeoutMs: config.aiTimeoutMs,
        input: "店員として、同じ商品が繰り返し求められた今回の販売可否を決めます。商品は通常補充されるため、在庫数や購入上限を固定ルールとして作らないでください。ただし、繰り返し購入が不自然・大量購入・抜け道狙いに見える状況なら、今回だけ『今は品切れ』と断ることができます。普通の購入なら販売可能にします。運営への引き継ぎは不要です。JSONのみ: {\"available\":true,\"reply\":\"店員の短い返答\"}\n商品: " + JSON.stringify({ name: item.name, rank: item.rank, effect: item.effect, thisShopPriorPurchases: previousPurchases, explorer: explorer.name }) });
      const decision = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
      if (decision.available === false) return i.editReply("店員「" + String(decision.reply || "今は品切れだよ。").slice(0, 300) + "」");
    } catch (error) {
      console.warn("Shop availability judgment failed; keeping item available", error.message);
    }
  }
  let price = Number(item.price);
  if (item.price === "" || item.price == null || !Number.isFinite(price)) {
    const bounds = rankPriceBounds(item.rank);
    if (!bounds) {
      const id = await createHandoff(i, stateClient, config, state, { explorerId: explorer.id, roomId: room.id, text: explorer.name + " が「" + item.name + "」の購入を希望。ランク「" + item.rank + "」の価格範囲は未定義。" }, "このランクの価格範囲がルールで未定義です。", "");
      return i.editReply("この品の価格基準は未定義のため、運営へ確認を送りました（" + id + "）。");
    }
    const prompt = "この店員として、商品の初回販売価格を提示します。ランク価格の範囲内から具体的な万円価格をひとつ決めてください。レアリティ基準: リター=使い道不明で身体代替不可、ジャンク=使えるが普通より劣る、コモン=有用な補助で完全代替不可、レア=ありがたく機能をほぼ代用、エピック=最高級で部位機能の代用に加え強化。商品効果を見て範囲内の妥当な価格を選び、未確定であることを理由に運営へ回さないでください。価格を値下げする交渉は別の行動です。JSONのみ: {\"price\": number, \"reply\": \"店員の提示\", \"rationale\": \"短い根拠\"}\n商品: " + JSON.stringify({ name: item.name, rank: item.rank, effect: item.effect, min: bounds[0], max: bounds[1] });
    try {
      const raw = await askAI({ config, task: "keeper", role: "keeper", operatorSettings: (state.operatorSettings || []).find((x) => x.id === "global") || {}, timeoutMs: config.aiTimeoutMs, input: prompt });
      const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
      price = Number(parsed.price);
      if (!Number.isSafeInteger(price) || price < bounds[0] || price > bounds[1]) throw new Error("店員AIがランク価格範囲外の価格を提示しました。");
    } catch (error) {
      const id = await createHandoff(i, stateClient, config, state, { explorerId: explorer.id, roomId: room.id, text: explorer.name + " が「" + item.name + "」の価格提示を待っています。" }, "店員AIが価格を確定できませんでした。", error.message);
      return i.editReply("価格提示ができないため、運営へ引き継ぎました（" + id + "）。");
    }
  }
  const offerId = randomUUID();
  const firstPrice = item.price === "" || item.price == null || !Number.isFinite(Number(item.price));
  const savedOffer = await stateClient.transact("shop-offer:" + offerId, (draft) => {
    const targetKeeper = keeperForRoom(draft, room);
    const target = keeperGoods(draft, room, targetKeeper).find((x) => x.id === item.id);
    if (!target) return { changed: false, value: { error: "商品が売り切れました。" } };
    target.pendingOffers ||= [];
    target.pendingOffers = target.pendingOffers.filter((x) => Date.now() - Date.parse(x.createdAt) < 15 * 60 * 1000);
    target.pendingOffers.push({ id: offerId, discordUserId: i.user.id, price, createdAt: now() });
    return { changed: true, value: { price } };
  });
  if (savedOffer.value?.error) return i.editReply(savedOffer.value.error);
  const row = purchaseButtons(offerId, firstPrice);
  return i.editReply({ content: "**" + item.name + "** · " + item.rank + "\n" + (item.effect || "") + "\n店員の提示価格: **" + price.toLocaleString("ja-JP") + "万円**\n購入すると、この商品の価格が確定し、以後の売買所でも同じ価格になります。", components: [row] });
}

function purchaseButtons(offerId, canBargain) {
  const buttons = [new ButtonBuilder().setCustomId("er:shop:confirm:" + offerId).setLabel("購入する").setStyle(ButtonStyle.Success)];
  if (canBargain) buttons.push(new ButtonBuilder().setCustomId("er:shop:bargain:" + offerId).setLabel("値下げ交渉").setStyle(ButtonStyle.Primary));
  buttons.push(new ButtonBuilder().setCustomId("er:shop:cancel:" + offerId).setLabel("やめる").setStyle(ButtonStyle.Secondary));
  return new ActionRowBuilder().addComponents(buttons);
}

async function beginBargain(i, stateClient) {
  const offerId = i.customId.slice("er:shop:bargain:".length);
  const state = await stateClient.read();
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
  const keeper = keeperForRoom(state, room);
  const item = keeperGoods(state, room, keeper).find((x) => (x.pendingOffers || []).some((row) => row.id === offerId && row.discordUserId === i.user.id));
  const offer = item && { item, row: item.pendingOffers.find((row) => row.id === offerId && row.discordUserId === i.user.id) };
  if (!offer) return i.reply({ content: "交渉の有効期限が切れています。商品を選び直してください。", ...ephemeral });
  const modal = new ModalBuilder().setCustomId("er:shop:bargain-submit:" + offerId).setTitle("店員と価格交渉")
    .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("target").setLabel("希望価格（万円）").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(9).setPlaceholder("希望する価格を数字で入力")));
  return i.showModal(modal);
}

async function submitBargain(i, stateClient, config) {
  const offerId = i.customId.slice("er:shop:bargain-submit:".length);
  const targetPrice = Number(i.fields.getTextInputValue("target").replaceAll(",", "").trim());
  if (!Number.isSafeInteger(targetPrice) || targetPrice < 0) return i.reply({ content: "希望価格は0以上の整数（万円）で入力してください。", ...ephemeral });
  const state = await stateClient.read();
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
  const keeper = keeperForRoom(state, room);
  const item = keeperGoods(state, room, keeper).find((x) => (x.pendingOffers || []).some((offer) => offer.id === offerId && offer.discordUserId === i.user.id));
  const foundOffer = item?.pendingOffers?.find((offer) => offer.id === offerId && offer.discordUserId === i.user.id);
  const found = item && { item, offer: foundOffer };
  if (!found) return i.reply({ content: "交渉の有効期限が切れています。商品を選び直してください。", ...ephemeral });
  await i.deferReply(ephemeral);
  const bounds = rankPriceBounds(found.item.rank);
  const summary = { explorerId: "", roomId: found.item.roomId, text: "商品「" + found.item.name + "」の希望価格 " + targetPrice + "万円。店員の提示価格 " + found.offer.price + "万円。" };
  if (!bounds || targetPrice > found.offer.price) {
    return i.editReply("希望価格は、店員の提示額 " + found.offer.price.toLocaleString("ja-JP") + "万円以下にしてください。");
  }
  let newPrice, reply;
  try {
    const raw = await askAI({ config, task: "keeper", role: "keeper", operatorSettings: (state.operatorSettings || []).find((x) => x.id === "global") || {}, timeoutMs: config.aiTimeoutMs,
      input: "店員として値下げ交渉に返答します。値段が未確定の商品についての初回取引交渉です。提示価格 " + found.offer.price + "万円、探索者の希望 " + targetPrice + "万円、許容する最終価格はランク価格帯" + JSON.stringify(bounds) + "万円の範囲です。店員は同意するか、断るか、価格を提示し直すかを決めてください。値下げに応じる場合の最終価格は希望額以上、かつランク下限以上、元提示額以下の整数にします。希望額が下限未満なら下限価格を提示し直せます。拒否なら price は元提示額です。確定価格がある既存品の値段は変更しません。JSON: {\"accepted\":true,\"price\":数値,\"reply\":\"店員の短い返答\"}\n商品: " + JSON.stringify({ name: found.item.name, rank: found.item.rank, effect: found.item.effect }) });
    const parsed = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    reply = String(parsed.reply || "店員は交渉に応じませんでした.");
    newPrice = parsed.accepted === true ? Number(parsed.price) : found.offer.price;
    if (!Number.isSafeInteger(newPrice) || newPrice < Math.max(targetPrice, bounds[0]) && parsed.accepted === true || newPrice > found.offer.price || newPrice < bounds[0] || newPrice > bounds[1]) throw new Error("店員AIの交渉価格がルールの範囲外です。");
  } catch (error) {
    const id = await createHandoff(i, stateClient, config, state, summary, "店員AIが値下げ交渉を確定できませんでした。", error.message);
    return i.editReply("交渉を運営へ引き継ぎました（" + id + "）。");
  }
  await stateClient.transact("shop-bargain:" + offerId + ":" + i.id, (draft) => {
    const currentKeeper = keeperForRoom(draft, room);
    const item = keeperGoods(draft, room, currentKeeper).find((x) => x.id === found.item.id);
    const offer = item?.pendingOffers?.find((x) => x.id === offerId && x.discordUserId === i.user.id);
    if (!offer) return { changed: false, value: { error: "商品または交渉が更新されています。" } };
    offer.price = newPrice; offer.bargainedAt = now(); offer.requestedPrice = targetPrice;
    return { changed: true, value: { price: newPrice } };
  });
  const row = purchaseButtons(offerId, true);
  return i.editReply({ content: reply + "\n購入する場合は **" + newPrice.toLocaleString("ja-JP") + "万円** で確定します。", components: [row] });
}

async function commitSale(i, stateClient, code) {
  const state = await stateClient.read();
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
  const offer = salesFor(explorer).find((x) => x.code === code);
  if (!offer) return i.reply({ content: "身体状態が更新されているため売却できません。売却メニューを開き直してください。", ...ephemeral });
  const vital = offer.parts.includes("心臓") || offer.parts.includes("脳");
  await i.deferUpdate();
  const result = await runRoomSerial(room.id, () => stateClient.transact(i.id, (draft) => {
    const actor = (draft.explorers || []).find((x) => x.id === explorer.id && isAlive(x) && x.locationId === room.id);
    if (!actor) return { changed: false, value: { error: "探索者の状態が変わりました。" } };
    const lost = new Set(actor.missingParts || []);
    if (offer.parts.some((part) => lost.has(part))) return { changed: false, value: { error: "対象の部位はすでに欠損しています。" } };
    actor.missingParts = [...new Set([...(actor.missingParts || []), ...offer.parts])];
    actor.money = Number(actor.money || 0) + offer.price;
    actor.updatedAt = now();
    if (vital) {
      const keeper = (draft.keepers || []).find((x) => x.roomId === room.id && !x.voided);
      const shopkeeper = keeper || { id: randomUUID(), roomId: room.id, name: "店員", inventory: [], createdAt: now() };
      if (!keeper) { draft.keepers ||= []; draft.keepers.unshift(shopkeeper); }
      const belongings = (draft.items || []).filter((x) => x.ownerId === actor.id && !x.voided);
      shopkeeper.money = Number(shopkeeper.money || 0) + Number(actor.money || 0);
      shopkeeper.inventory ||= [];
      for (const item of belongings) {
        item.ownerId = ""; item.roomId = room.id; item.location = "shop"; item.shopKeeperId = shopkeeper.id; item.recoveredBy = shopkeeper.id; item.droppedAt = now();
        if (!shopkeeper.inventory.includes(item.id)) shopkeeper.inventory.push(item.id);
      }
      actor.status = "死亡"; actor.deathReason = "心臓または脳味噌を売却"; actor.diedAt = now(); actor.money = 0;
      actor.updatedAt = actor.diedAt;
    }
    audit(draft, "身体部位を売却", actor.name, actor.name + " が「" + offer.label + "」を " + offer.price.toLocaleString("ja-JP") + "万円で売却。", i.user.id, { explorerId: actor.id, roomId: room.id, amount: offer.price });
    if (vital) {
      draft.events.unshift({ id: randomUUID(), kind: "死亡", title: "探索者死亡", description: actor.name + " は心臓または脳味噌の売却により死亡。所持金と携帯品は店員が回収。", explorerId: actor.id, roomId: room.id, at: actor.diedAt });
    }
    return { changed: true, value: { price: offer.price, parts: offer.parts, vital, privateChannelId: actor.privateChannelId } };
  }));
  if (result.value?.error) return i.followUp({ content: result.value.error, ...ephemeral });
  const latestExplorer = (result.state.explorers || []).find((x) => x.id === explorer.id);
  const text = "**" + explorer.name + "** が " + offer.label + " を **" + offer.price.toLocaleString("ja-JP") + "万円** で売却しました。" + (vital ? "\n心臓または脳味噌の売却により死亡しました。所持金と携帯品は店員が回収しました。" : "\n所持金: " + Number(latestExplorer?.money || 0).toLocaleString("ja-JP") + "万円。");
  await i.channel.send({ content: text, allowedMentions: { parse: [] } });
  if (vital) {
    const settings = (result.state.operatorSettings || []).find((x) => x.id === "global") || {};
    const graveyard = settings.graveyardCategoryId || config.graveyardCategoryId;
    const characterChannel = result.value.privateChannelId && await i.guild.channels.fetch(result.value.privateChannelId).catch(() => null);
    if (graveyard && characterChannel?.setParent) await characterChannel.setParent(graveyard, { lockPermissions: false, reason: "心臓または脳味噌の売却で死亡。墓地カテゴリに保管。" }).catch(async (error) => {
      const id = await createHandoff(i, stateClient, config, result.state, { explorerId: explorer.id, roomId: room.id, text }, "死亡した探索者の個人チャンネルを墓地へ移動できませんでした。", error.message);
      await i.channel.send("墓地へのチャンネル移動を運営へ依頼しました（受付番号: " + id + "）。");
    });
    else {
      const id = await createHandoff(i, stateClient, config, result.state, { explorerId: explorer.id, roomId: room.id, text }, "墓地カテゴリまたは探索者チャンネルが設定されていません。", "死亡記録と店員による所持金・携帯品の回収は完了しています。");
      await i.channel.send("墓地への移動を運営へ依頼しました（受付番号: " + id + "）。");
    }
  }
  return i.editReply({ content: "取引を記録しました。", components: [] });
}

async function confirmPurchase(i, stateClient, offerId) {
  await i.deferUpdate();
  const state = await stateClient.read();
  const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
  if (!room || !explorer) return i.editReply({ content: missingRecordMessage(state, i.user.id, i.channel.id), components: [] });
  const result = await runRoomSerial(room.id, () => stateClient.transact(i.id, (draft) => {
    const actor = (draft.explorers || []).find((x) => x.id === explorer.id && isAlive(x) && x.locationId === room.id);
    const keeper = keeperForRoom(draft, room);
    const item = keeperGoods(draft, room, keeper).find((x) => (x.pendingOffers || []).some((o) => o.id === offerId && o.discordUserId === i.user.id));
    const offer = item?.pendingOffers?.find((x) => x.id === offerId && x.discordUserId === i.user.id);
    if (!actor || !item || !offer || Date.now() - Date.parse(offer.createdAt) > 15 * 60 * 1000) return { changed: false, value: { error: "購入内容の有効期限が切れたか、商品が売り切れました。" } };
    if (Number(actor.money || 0) < offer.price) return { changed: false, value: { error: "所持金が不足しています。" } };
    if (item.price !== "" && item.price != null && Number(item.price) !== Number(offer.price)) return { changed: false, value: { error: "商品価格がすでに確定しています。商品を選び直してください。" } };
    actor.money = Number(actor.money || 0) - offer.price; actor.updatedAt = now();
    item.price = offer.price;
    item.pendingOffers = [];
    const key = item.catalogKey || item.name.toLocaleLowerCase("ja");
    for (const other of draft.items || []) if ((other.catalogKey || other.name.toLocaleLowerCase("ja")) === key && (other.price === "" || other.price == null)) other.price = offer.price;
    const purchasedItemId = randomUUID();
    draft.items.unshift({ id: purchasedItemId, name: item.name, rank: item.rank, effect: item.effect, price: offer.price,
      location: "explorer", ownerId: actor.id, roomId: "", catalogKey: key, obtainedFromKeeperId: keeper.id,
      createdAt: now(), boughtAt: now() });
    if (keeper?.money != null) keeper.money = Number(keeper.money || 0) + offer.price;
    audit(draft, "商品を購入", actor.name, actor.name + " が「" + item.name + "」を " + offer.price.toLocaleString("ja-JP") + "万円で購入。", i.user.id, { explorerId: actor.id, roomId: room.id, itemId: purchasedItemId, amount: offer.price });
    return { changed: true, value: { itemName: item.name, price: offer.price, money: actor.money } };
  }));
  if (result.value?.error) return i.editReply({ content: result.value.error, components: [] });
  await i.channel.send({ content: "**" + explorer.name + "** が「" + result.value.itemName + "」を **" + result.value.price.toLocaleString("ja-JP") + "万円** で購入しました。所持金: " + result.value.money.toLocaleString("ja-JP") + "万円。", allowedMentions: { parse: [] } });
  return i.editReply({ content: "購入が成立しました。商品価格を確定して記録しました。", components: [] });
}

export async function handleShopComponent(i, stateClient, config) {
  if (i.isButton() && i.customId === "er:room:take") {
    const state = await stateClient.read();
    if ((state.operatorSettings || []).find((x) => x.id === "global")?.gameMode === "paused") return i.reply({ content: "現在、運営がゲーム進行を一時停止しています。", ...ephemeral });
    const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
    if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
    const items = (state.items || []).filter((x) => x.roomId === room.id && x.location === "room" && !x.voided && !x.archived).slice(0, 25);
    if (!items.length) return i.reply({ content: "この部屋に拾える品はありません。", ...ephemeral });
    const menu = new StringSelectMenuBuilder().setCustomId("er:room:take-select").setPlaceholder("拾う品を選択").addOptions(items.map((x) => ({ label: (x.name + " · " + x.rank).slice(0, 100), description: String(x.effect || "説明なし").slice(0, 100), value: x.id })));
    return i.reply({ content: "部屋にある品から拾うものを選んでください。", components: [new ActionRowBuilder().addComponents(menu)], ...ephemeral });
  }
  if (i.isStringSelectMenu?.() && i.customId === "er:room:take-select") {
    await i.deferUpdate();
    const selectedItemId = i.values[0];
    const state = await stateClient.read();
    const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
    if (!room || !explorer) return i.editReply({ content: missingRecordMessage(state, i.user.id, i.channel.id), components: [] });
    const result = await runRoomSerial(room.id, () => stateClient.transact(i.id, (draft) => {
      const actor = (draft.explorers || []).find((x) => x.id === explorer.id && isAlive(x) && x.locationId === room.id);
      const item = (draft.items || []).find((x) => x.id === selectedItemId && x.roomId === room.id && x.location === "room" && !x.voided && !x.archived);
      if (!actor || !item) return { changed: false, value: { error: "探索者または拾得品の状態が変わりました。品の一覧を開き直してください。" } };
      item.location = "explorer"; item.ownerId = actor.id; item.pickedUpFromRoomId = room.id; item.roomId = ""; item.pickedUpAt = now();
      audit(draft, "部屋の品を拾得", actor.name, actor.name + " が「" + item.name + "」を拾った。", i.user.id, { explorerId: actor.id, roomId: room.id, itemId: item.id });
      return { changed: true, value: { name: item.name } };
    }));
    if (result.value?.error) return i.editReply({ content: result.value.error, components: [] });
    await ensureRoomThread({ guild: i.guild, roomId: room.id, explorerId: explorer.id, userId: i.user.id, stateClient, config }).catch((error) => console.warn("Room item panel refresh failed", error.message));
    await i.channel.send({ content: "**" + explorer.name + "** が部屋で「" + result.value.name + "」を拾いました。", allowedMentions: { parse: [] } });
    return i.editReply({ content: "「" + result.value.name + "」を所持品に加えました。", components: [] });
  }
  if (i.isButton() && ["er:shop:buy", "er:shop:sell"].includes(i.customId)) {
    if (!i.channel?.isThread()) return i.reply({ content: "部屋スレッド内で操作してください。", ...ephemeral });
    const state = await stateClient.read();
    if ((state.operatorSettings || []).find((x) => x.id === "global")?.gameMode === "paused") return i.reply({ content: "現在、運営がゲーム進行を一時停止しています。", ...ephemeral });
    return selectReply(i, i.customId.endsWith("buy") ? "buy" : "sell", state, stateClient);
  }
  if (i.isButton() && i.customId.startsWith("er:shop:bargain:")) return beginBargain(i, stateClient);
  if (i.isButton() && (i.customId.startsWith("er:shop:confirm:") || i.customId.startsWith("er:shop:sell-confirm:"))) {
    const state = await stateClient.read();
    if ((state.operatorSettings || []).find((x) => x.id === "global")?.gameMode === "paused") return i.reply({ content: "現在、運営がゲーム進行を一時停止しています。", ...ephemeral });
  }
  if (i.isStringSelectMenu?.() && i.customId === "er:shop:sell-select") {
    const state = await stateClient.read();
    const { room, explorer } = findRoomAndExplorer(state, i.user.id, i.channel.id);
    const offer = explorer && salesFor(explorer).find((x) => x.code === i.values[0]);
    if (!room || !explorer) return i.reply({ content: missingRecordMessage(state, i.user.id, i.channel.id), ...ephemeral });
    if (!offer) return i.reply({ content: "身体状態が更新されています。売却メニューを開き直してください。", ...ephemeral });
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId("er:shop:sell-confirm:" + offer.code).setLabel("売却する").setStyle(ButtonStyle.Danger));
    return i.reply({ content: "**" + offer.label + "** を **" + offer.price.toLocaleString("ja-JP") + "万円** で売却しますか？" + (offer.parts.some((x) => ["心臓", "脳"].includes(x)) ? "\nこの部位の売却は、特別なアイテム等がなければ死亡につながります。" : ""), components: [row], ...ephemeral });
  }
  if (i.isStringSelectMenu?.() && i.customId === "er:shop:buy-select") return offerPurchase(i, stateClient, config);
  if (i.isButton() && i.customId.startsWith("er:shop:sell-confirm:")) return commitSale(i, stateClient, i.customId.slice("er:shop:sell-confirm:".length));
  if (i.isButton() && i.customId.startsWith("er:shop:confirm:")) return confirmPurchase(i, stateClient, i.customId.slice("er:shop:confirm:".length));
  if (i.isButton() && i.customId.startsWith("er:shop:cancel:")) {
    await i.deferUpdate();
    return i.editReply({ content: "購入を取り消しました。", components: [] });
  }
  return false;
}

export async function handleShopModal(i, stateClient, config) {
  if (i.isModalSubmit() && i.customId.startsWith("er:shop:bargain-submit:")) return submitBargain(i, stateClient, config);
  return false;
}
