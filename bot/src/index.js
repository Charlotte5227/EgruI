import { Client, Events, GatewayIntentBits, MessageFlags } from "discord.js";
import { loadConfig } from "./config.js";
import { handleCommand, handleComponent, handleModal, createAiHandoff, findRoomForThread, findExplorerAtRoom, BASE_ITEMS } from "./commands.js";
import { StateClient } from "./state-client.js";
import { backfillRoomCodes } from "./room-codes.js";
import { askAI, buildKnowledgeContext, parseAgentResult, loadRulebooks, rulebookStatus } from "./ai.js";
import { runRoomSerial } from "./room-queue.js";
import { randomUUID } from "node:crypto";
import { recordRuntimeError } from "./runtime-log.js";

const config = loadConfig();
const stateClient = new StateClient(config.apiBaseUrl);
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});
function visibleRoom(room, state) {
  const keeper = (state.keepers || []).find((x) => x.roomId === room.id && !x.voided);
  const items = (state.items || []).filter((x) => x.roomId === room.id && !x.voided && x.location === "room");
  const doors = (room.doors || []).map((door, index) => ({
    number: index + 1,
    price: door.price || "",
    status: door.status || "",
    destination: door.destinationId || "",
  }));
  return {
    id: room.id, name: room.name, layer: room.layer || "", depth: room.depth,
    description: room.description || "",
    visibleObjects: room.objects || room.visibleObjects || [],
    doors,
    keeper: keeper ? { name: keeper.name, money: keeper.money, inventory: (keeper.inventory || []).map((entry) => typeof entry === "string" ? (state.items || []).find((x) => x.id === entry)?.name || entry : entry.name || entry.id || String(entry)) } : null,
    items: items.map((x) => ({ name: x.name, rank: x.rank, effect: x.effect })),
  };
}

function selectRole(content, room) {
  if (/(店員|売買|買う|購入|売る|買取|交渉|値段|商品|いくら)/u.test(content)) return "keeper";
  return "progress";
}

function handoffSummary(explorer, room, state, action) {
  const current = [
    "探索者 " + explorer.name,
    "深度 " + (room.depth ?? "不明") + " の " + (room.name || "部屋"),
    "所持金 " + Number(explorer.money || 0) + "万円",
    "身体 " + ((explorer.missingParts || []).join("、") || "記録なし"),
    "行動: " + action,
  ];
  const visible = visibleRoom(room, state);
  if (visible.keeper) current.push("店員 " + (visible.keeper.name || "在室"));
  if (visible.items.length) current.push("見える品 " + visible.items.map((x) => x.name).slice(0, 5).join("、"));
  return current.join(" / ").slice(0, 900);
}

function recordAudit(state, action, type, label, details, actor) {
  state.audit ||= [];
  state.audit.unshift({ id: "audit-" + randomUUID(), at: new Date().toISOString(), action, type, label, details, actor });
  state.audit = state.audit.slice(0, 500);
}

async function applyDeath(message, explorerId, roomId, stateClient, config, reason) {
  const result = await stateClient.transact(message.id + ":death", (draft) => {
    const explorer = (draft.explorers || []).find((x) => x.id === explorerId && x.status === "探索中");
    const room = (draft.rooms || []).find((x) => x.id === roomId && !x.voided && !x.archived);
    if (!explorer || !room || explorer.locationId !== room.id) return { changed: false, value: { error: "死亡処理前に探索者または部屋の状態が変わりました。" } };
    draft.keepers ||= [];
    let keeper = draft.keepers.find((x) => x.roomId === room.id && !x.voided);
    if (!keeper) { keeper = { id: randomUUID(), roomId: room.id, name: "店員", inventory: [], createdAt: new Date().toISOString() }; draft.keepers.unshift(keeper); }
    const carried = (draft.items || []).filter((x) => x.ownerId === explorer.id && !x.voided);
    if (keeper) {
      keeper.money = Number(keeper.money || 0) + Number(explorer.money || 0);
      keeper.inventory ||= [];
    }
    for (const item of carried) {
      item.ownerId = ""; item.roomId = room.id; item.location = "shop"; item.recoveredBy = keeper.id; item.droppedAt = new Date().toISOString();
      if (!keeper.inventory.includes(item.id)) keeper.inventory.push(item.id);
    }
    explorer.status = "死亡"; explorer.deathReason = String(reason || "AIが死亡と判断").slice(0, 800); explorer.diedAt = new Date().toISOString(); explorer.money = 0; explorer.updatedAt = explorer.diedAt;
    draft.events ||= []; draft.events.unshift({ id: "death-" + message.id, kind: "死亡", title: "探索者死亡", description: explorer.name + " は「" + explorer.deathReason + "」により死亡。所持品はこの部屋の店員が回収。", explorerId, roomId, at: explorer.diedAt });
    recordAudit(draft, "探索者死亡", "探索進行", explorer.name, explorer.deathReason + " / 携帯品 " + carried.length + "点を店員が回収", message.author.id);
    return { changed: true, value: { privateChannelId: explorer.privateChannelId, keeperName: keeper?.name || "", itemCount: carried.length } };
  });
  if (result.value?.error) return result.value;
  const state = result.state || await stateClient.read();
  const settings = (state.operatorSettings || []).find((x) => x.id === "global") || {};
  const cemeteryCategoryId = settings.graveyardCategoryId || config.graveyardCategoryId;
  if (!cemeteryCategoryId || !result.value?.privateChannelId) return { ...result.value, channelError: "墓地カテゴリまたは探索者チャンネルが未設定です。" };
  const characterChannel = await message.guild.channels.fetch(result.value.privateChannelId).catch(() => null);
  if (!characterChannel?.isTextBased() || typeof characterChannel.setParent !== "function") return { ...result.value, channelError: "探索者チャンネルを移動できませんでした。" };
  try { await characterChannel.setParent(cemeteryCategoryId, { lockPermissions: false, reason: "探索者死亡。閲覧記録を墓地カテゴリに保管。" }); }
  catch (error) { return { ...result.value, channelError: error.message }; }
  return result.value;
}

async function processRoomMessage(message) {
  if (!message.guild || message.author.bot || message.webhookId || !message.channel.isThread()) return;
  const botUserId = client.user?.id;
  if (!botUserId) return;
  let addressedToBot = message.mentions.has(botUserId);
  if (!addressedToBot && message.reference?.messageId) {
    const referencedMessage = await message.fetchReference().catch(() => null);
    addressedToBot = referencedMessage?.author?.id === botUserId;
  }
  if (!addressedToBot) return;
  const state = await stateClient.read();
  const room = findRoomForThread(state, message.channel.id);
  if (!room) return;
  const settings = (state.operatorSettings || []).find((x) => x.id === "global") || {};
  if (settings.gameMode === "paused") {
    await message.reply("現在、運営がゲーム進行を一時停止しています。").catch(() => {});
    return;
  }
  const explorer = findExplorerAtRoom(state, message.author.id, room.id);
  if (!explorer) return;
  if ((state.botReceipts || []).some((x) => x.actionId === message.id)) return;

  const knowledgeStatus = rulebookStatus();
  if (!knowledgeStatus.loaded) {
    const id = await createAiHandoff({ id: message.id, user: message.author, client }, stateClient, config, {
      kind: "rulebook-unavailable", explorerId: explorer.id, roomId: room.id, roomThreadId: message.channel.id,
      caseSummary: handoffSummary(explorer, room, state, message.content), uncertainPoint: "AIが参照する運営ルールブックが読み込まれていません。",
    });
    await message.reply("運営ルールを確認できないため、運営へ確認を送りました（受付番号: " + id + "）。").catch(() => {});
    return;
  }

  await runRoomSerial(room.id, async () => {
    const fresh = await stateClient.read();
    const currentRoom = findRoomForThread(fresh, message.channel.id);
    const currentExplorer = currentRoom && findExplorerAtRoom(fresh, message.author.id, currentRoom.id);
    if (!currentRoom || !currentExplorer) return;
    const currentOperatorSettings = (fresh.operatorSettings || []).find((x) => x.id === "global") || {};
    const role = selectRole(message.content, currentRoom);
    const recent = await message.channel.messages.fetch({ limit: 12 }).catch(() => null);
    const transcript = recent
      ? [...recent.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp)
        .filter((m) => !m.author.bot || m.id !== message.id)
        .map((m) => (m.author.bot ? "Bot" : m.author.username) + ": " + m.content.slice(0, 800)).join("\n")
      : message.content;
    const knowledge = buildKnowledgeContext(message.content, fresh.aiRulings || []);
    const context = {
      explorer: { name: currentExplorer.name, status: currentExplorer.status, money: currentExplorer.money,
        missingParts: currentExplorer.missingParts || [], carriedItems: (fresh.items || []).filter((x) => x.ownerId === currentExplorer.id && !x.voided).map((x) => ({ name: x.name, effect: x.effect || "" })) },
      room: visibleRoom(currentRoom, fresh),
      otherExplorersInRoom: (fresh.explorers || [])
        .filter((x) => x.locationId === currentRoom.id && x.id !== currentExplorer.id && x.status === "探索中")
        .map((x) => ({ name: x.name, status: x.status })),
      recentConversation: transcript.slice(-6000),
      approvedRulings: knowledge,
    };
    const prompt = "次のDiscord会話に、選択された役割で自然に返答してください。固定ルールと承認済み判断例を使って処理できる範囲は進め方を提案します。所持金・身体・部屋位置・商品・アイテムなどの状態は変更しません。プレイヤーに許されていない情報、運営用メモ、運営専用の判断理由は開示せず、見て分かる情報だけを描写してください。資料や状態にない事実を作らないでください。判断に迷う・資料にない行動は needs_operator=true にしてください。\n" +
      "JSONだけで返答: {\"reply\":\"プレイヤーへの返答\",\"decision\":\"判断内容または空欄\",\"rationale\":\"理由\",\"death\":false,\"death_reason\":\"死亡時の理由\",\"needs_operator\":false,\"uncertainty\":\"不明点\"}\n心臓または脳が特別なアイテム等なしに失われた場合、またはイベント等で死亡が明白なら death=true にします。身体状態は欠損による不便と手持ちアイテム・状況を考えて判断します。死亡か迷うなら death=false と needs_operator=true にし、運営に確認します。\n\n状況:\n" + JSON.stringify(context);
    let result;
    try {
      const raw = await askAI({ config, task: role, operatorSettings: currentOperatorSettings, timeoutMs: config.aiTimeoutMs, role, input: prompt });
      result = parseAgentResult(raw);
    } catch (error) {
      const id = await createAiHandoff({ id: message.id, user: message.author, client }, stateClient, config, {
        kind: "ai-timeout-or-error", explorerId: currentExplorer.id, roomId: currentRoom.id, roomThreadId: message.channel.id,
        caseSummary: handoffSummary(currentExplorer, currentRoom, fresh, message.content), uncertainPoint: "選択されたAIの応答が時間切れ、または読み取り不能でした。",
        aiReason: error.message,
      });
      await message.reply("判断に時間がかかっているため、運営へ引き継ぎました（受付番号: " + id + "）。").catch(() => {});
      return;
    }

    if (result.needsOperator) {
      const id = await createAiHandoff({ id: message.id, user: message.author, client }, stateClient, config, {
        kind: "ai-judgment", explorerId: currentExplorer.id, roomId: currentRoom.id, roomThreadId: message.channel.id,
        caseSummary: handoffSummary(currentExplorer, currentRoom, fresh, message.content),
        uncertainPoint: result.uncertainty || "AIが判断を確定できませんでした。",
        aiReason: result.rationale || result.decision,
      });
      await message.reply((result.reply ? result.reply + "\n" : "") + "運営に確認しています（受付番号: " + id + "）。").catch(() => {});
      return;
    }

    if (result.death) {
      const death = await applyDeath(message, currentExplorer.id, currentRoom.id, stateClient, config, result.deathReason || result.decision || result.reply);
      if (death.error) {
        const id = await createAiHandoff({ id: message.id, user: message.author, client }, stateClient, config, { kind: "death-transition", explorerId: currentExplorer.id, roomId: currentRoom.id, roomThreadId: message.channel.id, caseSummary: handoffSummary(currentExplorer, currentRoom, fresh, message.content), uncertainPoint: death.error, aiReason: result.rationale });
        await message.reply("死亡と記録する前提でしたが、状態が更新されていたため運営へ引き継ぎました（受付番号: " + id + "）。").catch(() => {});
        return;
      }
      let notice = "**" + currentExplorer.name + " は死亡しました。** 携帯品は店員が回収しました。";
      if (death.channelError) {
        const id = await createAiHandoff({ id: message.id + ":graveyard", user: message.author, client }, stateClient, config, { kind: "graveyard-channel", explorerId: currentExplorer.id, roomId: currentRoom.id, roomThreadId: message.channel.id, caseSummary: handoffSummary(currentExplorer, currentRoom, fresh, message.content), uncertainPoint: death.channelError, aiReason: result.rationale });
        notice += " 墓地へのチャンネル移動を運営へ依頼しました（受付番号: " + id + "）。";
      }
      await message.reply({ content: (result.reply ? result.reply + "\n" : "") + notice, allowedMentions: { parse: [] } }).catch(() => {});
      return;
    }

    await stateClient.transact(message.id, (draft) => {
      draft.events = Array.isArray(draft.events) ? draft.events : [];
      draft.events.unshift({ id: "ai-" + message.id, kind: role, title: role === "keeper" ? "店員AI会話" : "進行AI会話",
        description: (message.content + "\n" + result.reply).slice(0, 1800), explorerId: currentExplorer.id, roomId: currentRoom.id,
        at: new Date(message.createdTimestamp).toISOString(), aiDecision: result.decision, aiRationale: result.rationale });
      draft.events = draft.events.slice(0, 3000);
      return { changed: true, value: { reply: result.reply } };
    });
    if (result.reply) await message.reply({ content: result.reply.slice(0, 1900), allowedMentions: { parse: [] } }).catch((error) => {
      console.error("AI response delivery failed", error);
    });
  });
}

try {
  const loaded = await loadRulebooks({ operatorPath: config.operatorRulebookPath, playerPath: config.playerRulebookPath });
  console.info("Rulebooks loaded", loaded);
  await stateClient.transact("base-item-catalog-v1", (draft) => {
    draft.items ||= [];
    let added = 0;
    for (const item of BASE_ITEMS.filter((x) => x.status === "採用済み")) {
      const key = item.name.toLocaleLowerCase("ja");
      if (draft.items.some((x) => x.catalogKey === key || (x.name === item.name && x.location === "catalog"))) continue;
      draft.items.unshift({ id: "base-" + key.replace(/[^\p{L}\p{N}]+/gu, "-"), name: item.name, rank: item.rank,
        effect: item.effect, price: "", location: "catalog", ownerId: "", roomId: "", catalogKey: key, createdAt: new Date().toISOString() });
      added++;
    }
    return { changed: added > 0, value: { added } };
  }).then((result) => console.info("Base item catalog", result.value));
} catch (error) {
  console.error("Rulebook load failed; AI actions will be handed to operators", error.message);
}

try {
  console.info("Room codes", await backfillRoomCodes(stateClient));
} catch (error) {
  console.error("Room code backfill failed", error.message);
}

client.once(Events.ClientReady, (readyClient) => {
  console.info("EgruI Bot ready as " + readyClient.user.tag);
  const status = rulebookStatus();
  console.info("Rulebook status", status);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) await handleCommand(interaction, stateClient, config);
    else if (interaction.isButton()) await handleComponent(interaction, stateClient, config);
    else if (interaction.isChannelSelectMenu?.() || interaction.isRoleSelectMenu?.()) await handleComponent(interaction, stateClient, config);
    else if (interaction.isUserSelectMenu()) await handleComponent(interaction, stateClient, config);
    else if (interaction.isStringSelectMenu()) await handleComponent(interaction, stateClient, config);
    else if (interaction.isModalSubmit()) await handleModal(interaction, stateClient, config);
  } catch (error) {
    console.error("Interaction failed", { id: interaction.id, error });
    await recordRuntimeError("Interaction failed", error, { interactionId: interaction.id, command: interaction.commandName || interaction.customId || "unknown" });
    const message = "処理を完了できませんでした。状態を確認してから、もう一度お試しください。";
    if (interaction.deferred || interaction.replied) await interaction.editReply(message).catch(() => {});
    else await interaction.reply({ content: message, flags: MessageFlags.Ephemeral }).catch(() => {});
  }
});

client.on(Events.MessageCreate, async (message) => {
  try { await processRoomMessage(message); }
  catch (error) { console.error("Room message failed", { messageId: message.id, error }); await recordRuntimeError("Room message failed", error, { messageId: message.id }); }
});

await client.login(config.token);

