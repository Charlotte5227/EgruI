import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, MessageFlags,
  ModalBuilder, PermissionFlagsBits, SlashCommandBuilder, TextInputBuilder, TextInputStyle,
} from "discord.js";
import { randomUUID } from "node:crypto";
import { askLocalAI, buildKnowledgeContext, parseAgentResult } from "./ai.js";
import { ensureRoomThread } from "./discord-world.js";
import { runRoomSerial } from "./room-queue.js";

const ephemeral = { flags: MessageFlags.Ephemeral };
const now = () => new Date().toISOString();
const dead = new Set(["死亡", "void", "消滅", "墓地"]);
const living = (x) => !dead.has(x.status) && !x.archived;

export const commands = [
  new SlashCommandBuilder().setName("explorer").setDescription("探索者を登録・確認します")
    .addSubcommand((s) => s.setName("register").setDescription("ボタンから探索者を登録します")
      .addUserOption((o) => o.setName("target").setDescription("別の人を登録する場合は運営が指定します")))
    .addSubcommand((s) => s.setName("list").setDescription("自分に紐づく探索者の記録を確認します")),
  new SlashCommandBuilder().setName("status").setDescription("現在の探索者の状態を確認します"),
  new SlashCommandBuilder().setName("return").setDescription("深度が5の倍数の部屋から入口へ戻ります"),
  new SlashCommandBuilder().setName("explore").setDescription("部屋で探索行動を行います")
    .addSubcommand((s) => s.setName("open").setDescription("扉を開き、行き先の部屋をその場で作ります")
      .addIntegerOption((o) => o.setName("door").setDescription("開ける扉番号（1〜3）").setRequired(true).setMinValue(1).setMaxValue(3))),
  new SlashCommandBuilder().setName("handoff").setDescription("運営へ相談を送ります")
    .addStringOption((o) => o.setName("reason").setDescription("相談したい行動や状況").setRequired(true).setMaxLength(800)),
  new SlashCommandBuilder().setName("operator").setDescription("運営者用のBot操作")
    .addSubcommand((s) => s.setName("status").setDescription("Botとゲーム進行の状態"))
    .addSubcommand((s) => s.setName("pause").setDescription("ゲーム進行を一時停止します")
      .addStringOption((o) => o.setName("reason").setDescription("理由").setMaxLength(300)))
    .addSubcommand((s) => s.setName("resume").setDescription("ゲーム進行を再開します"))
    .addSubcommand((s) => s.setName("handoffs").setDescription("運営引き継ぎ一覧"))
    .addSubcommand((s) => s.setName("room-link").setDescription("部屋のプライベートスレッドを作成・再接続します")
      .addStringOption((o) => o.setName("room_id").setDescription("運営サイトの部屋ID").setRequired(true)))
    .addSubcommand((s) => s.setName("resolve").setDescription("運営判断とAI用の理由を記録します")
      .addStringOption((o) => o.setName("id").setDescription("引き継ぎ番号").setRequired(true))
      .addStringOption((o) => o.setName("ruling").setDescription("運営の判断").setRequired(true).setMaxLength(700))
      .addStringOption((o) => o.setName("rationale").setDescription("AIが参考にできる判断理由").setRequired(true).setMaxLength(1000))
      .addBooleanOption((o) => o.setName("reusable").setDescription("類似事例にも適用できる基準ですか").setRequired(true)))
    .addSubcommand((s) => s.setName("item-propose").setDescription("アイテム案をAIに提案させます")
      .addStringOption((o) => o.setName("request").setDescription("必要な状況や雰囲気").setRequired(true).setMaxLength(600)))
    .addSubcommand((s) => s.setName("item-review").setDescription("アイテム案を採用・却下します")
      .addStringOption((o) => o.setName("id").setDescription("提案番号").setRequired(true))
      .addStringOption((o) => o.setName("decision").setDescription("判断").setRequired(true)
        .addChoices({ name: "採用", value: "approved" }, { name: "却下", value: "rejected" }))
      .addStringOption((o) => o.setName("reason").setDescription("理由（任意）").setMaxLength(700)))
    .addSubcommandGroup((g) => g.setName("config").setDescription("Discord上の運営設定")
      .addSubcommand((s) => s.setName("show").setDescription("現在の設定を表示します"))
      .addSubcommand((s) => s.setName("ops-channel").setDescription("運営通知先を設定します")
        .addChannelOption((o) => o.setName("channel").setDescription("運営通知チャンネル").addChannelTypes(ChannelType.GuildText).setRequired(true)))
      .addSubcommand((s) => s.setName("ops-role").setDescription("運営ロールを設定します")
        .addRoleOption((o) => o.setName("role").setDescription("運営ロール").setRequired(true)))
      .addSubcommand((s) => s.setName("explorer-category").setDescription("探索者チャンネルのカテゴリ")
        .addChannelOption((o) => o.setName("category").setDescription("作成先").addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
      .addSubcommand((s) => s.setName("layer-category").setDescription("層チャンネルの作成カテゴリ")
        .addChannelOption((o) => o.setName("category").setDescription("作成先").addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
      .addSubcommand((s) => s.setName("graveyard-category").setDescription("死亡した探索者チャンネルの移動先")
        .addChannelOption((o) => o.setName("category").setDescription("墓地カテゴリ").addChannelTypes(ChannelType.GuildCategory).setRequired(true)))
      .addSubcommand((s) => s.setName("layer-channel").setDescription("層名と既存チャンネルを対応づけます")
        .addStringOption((o) => o.setName("layer").setDescription("層名").setRequired(true).setMaxLength(40))
        .addChannelOption((o) => o.setName("channel").setDescription("層チャンネル").addChannelTypes(ChannelType.GuildText).setRequired(true)))),
].map((c) => c.toJSON());

const settingsOf = (s) => (s.operatorSettings || []).find((x) => x.id === "global") || { id: "global", layerChannels: {} };
function ensureSettings(s) {
  s.operatorSettings = Array.isArray(s.operatorSettings) ? s.operatorSettings : [];
  let x = s.operatorSettings.find((y) => y.id === "global");
  if (!x) { x = { id: "global", gameMode: "running", layerChannels: {} }; s.operatorSettings.push(x); }
  x.layerChannels ||= {};
  return x;
}
function hasRoles(i, ids) {
  const roles = i.member?.roles;
  return ids.some((id) => Array.isArray(roles) ? roles.includes(id) : roles?.cache?.has(id));
}
export function isOperator(i, s, envIds = []) {
  return hasRoles(i, [settingsOf(s).operatorRoleId, ...envIds].filter(Boolean));
}
function writeAudit(s, action, type, label, details, actor) {
  s.audit = Array.isArray(s.audit) ? s.audit : [];
  s.audit.unshift({ id: randomUUID(), at: now(), action, type, label, details, actor });
  s.audit = s.audit.slice(0, 500);
}
const owned = (s, uid) => (s.explorers || []).filter((x) => x.discordUserId === uid);

function registrationModal(targetId, actorId) {
  return new ModalBuilder().setCustomId("er:submit:" + targetId + ":" + actorId).setTitle("探索者を登録")
    .addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("name").setLabel("探索者の名前").setStyle(TextInputStyle.Short).setMaxLength(40).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId("personality").setLabel("人物設定・性格（任意）").setStyle(TextInputStyle.Paragraph).setMaxLength(500).setRequired(false)),
    );
}

async function registerExplorer(i, stateClient, config) {
  const targetId = i.customId.split(":")[2];
  return runRoomSerial("registration:" + targetId, () => registerExplorerLocked(i, stateClient, config));
}

async function registerExplorerLocked(i, stateClient, config) {
  const parts = i.customId.split(":");
  const targetId = parts[2], actorId = parts[3];
  if (i.user.id !== actorId) return i.reply({ content: "登録を開始した人だけが続けられます。", ...ephemeral });
  const member = await i.guild?.members.fetch(targetId).catch(() => null);
  if (!member) return i.reply({ content: "指定ユーザーがこのサーバーに見つかりません。", ...ephemeral });
  const name = i.fields.getTextInputValue("name").trim();
  const personality = i.fields.getTextInputValue("personality").trim();
  const state = await stateClient.read();
  const settings = settingsOf(state);
  const active = owned(state, targetId).find(living);
  if (active) return i.reply({ content: "このユーザーには探索中の人物「" + active.name + "」がいます。生還後はその人物で再挑戦してください。", ...ephemeral });
  const startRoom = (state.rooms || []).find((r) => r.isInitial && !r.voided && !r.archived);
  if (!startRoom) return i.reply({ content: "運営サイトで最初の部屋を設定してから登録してください。", ...ephemeral });
  const categoryId = settings.explorerCategoryId || config.explorerCategoryId;
  if (!categoryId) return i.reply({ content: "探索者カテゴリが未設定です。運営が /operator config explorer-category を設定してください。", ...ephemeral });
  await i.deferReply(ephemeral);
  let channel;
  try {
    const slug = name.toLocaleLowerCase("ja").replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/g, "").slice(0, 45) || "explorer";
    const overwrites = [
      { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: targetId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
      { id: i.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels] },
    ];
    const opRole = settings.operatorRoleId || config.operatorRoleIds[0];
    if (opRole) overwrites.push({ id: opRole, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
    channel = await i.guild.channels.create({
      name: ("探索者-" + slug).slice(0, 90), type: ChannelType.GuildText, parent: categoryId,
      permissionOverwrites: overwrites, reason: "エグルアイ探索者のプライベート設定チャンネル",
    });
    const result = await stateClient.transact(i.id, (draft) => {
      if (owned(draft, targetId).some(living)) return { changed: false, value: { error: "別の登録が先に完了しました。" } };
      const room = (draft.rooms || []).find((r) => r.id === startRoom.id && !r.voided);
      if (!room) return { changed: false, value: { error: "登録中に入口の設定が変わりました。" } };
      const explorer = {
        id: randomUUID(), discordUserId: targetId, name, personality, status: "探索中",
        locationId: room.id, money: 10, passedDoors: 0, passedDoorIds: [], missingParts: [],
        bodyNotes: "", routeNotes: "", privateChannelId: channel.id, createdAt: now(), updatedAt: now(),
      };
      draft.explorers.unshift(explorer);
      writeAudit(draft, "探索者を登録", "探索者", name, "別個の新しい人物として登録。初期資金10万円。", i.user.id);
      return { changed: true, value: { explorerId: explorer.id, roomName: room.name || "入口" } };
    });
    if (result.value?.error) {
      await channel.delete("探索者登録が競合したため削除").catch(() => {});
      return i.editReply(result.value.error);
    }
    const created = result.state?.explorers?.find((x) => x.id === result.value?.explorerId);
    let roomThread = null;
    let roomNotice = "";
    try {
      if (created) roomThread = await ensureRoomThread({
        guild: i.guild, roomId: startRoom.id, explorerId: created.id, userId: targetId, stateClient, config,
      });
    } catch (error) {
      roomNotice = "\n部屋スレッドを作れませんでした。運営にカテゴリ設定を確認してください。";
      console.error("Initial room thread failed", error);
    }
    await channel.send("このチャンネルは **" + name + "** の設定用です。人物設定などを記録できます。\n探索場所の会話は、訪問した部屋のプライベートスレッドで行います。");
    return i.editReply("探索者 **" + name + "** を登録しました。初期資金は10万円です。\n設定チャンネル: " + channel.toString() +
      (roomThread ? "\n入口の部屋: " + roomThread.toString() : "") + roomNotice);
  } catch (error) {
    if (channel) await channel.delete("登録失敗のためチャンネルを削除").catch(() => {});
    console.error("Explorer registration failed", error);
    return i.editReply("登録できませんでした。Botのチャンネル作成権限とカテゴリの空きを確認してください。");
  }
}

async function addHandoff(i, stateClient, config, item) {
  const id = randomUUID().slice(0, 8);
  const handoff = { id, status: "open", kind: item.kind || "judgment", requesterDiscordId: i.user.id,
    explorerId: item.explorerId || "", roomId: item.roomId || "", roomThreadId: item.roomThreadId || "",
    caseSummary: item.caseSummary || "", uncertainPoint: item.uncertainPoint || "",
    aiReason: item.aiReason || "", createdAt: now() };
  await stateClient.transact(i.id + ":" + id, (s) => {
    s.botHandoffs ||= [];
    s.botHandoffs.unshift(handoff);
    writeAudit(s, "運営へ引き継ぎ", "要確認", "引き継ぎ " + id, handoff.caseSummary + " / " + handoff.uncertainPoint, i.user.id);
    return { changed: true, value: { id } };
  });
  const state = await stateClient.read();
  const settings = settingsOf(state);
  const channelId = settings.operatorChannelId || config.operatorChannelId;
  const roleId = settings.operatorRoleId || config.operatorRoleIds[0];
  const channel = channelId ? await i.client.channels.fetch(channelId).catch(() => null) : null;
  if (channel?.isTextBased()) {
    await channel.send({
      content: (roleId ? "<@&" + roleId + ">" : "運営") + " **エグルアイ運営確認 " + id + "**\n" +
        "場所: " + (handoff.roomThreadId ? "<#" + handoff.roomThreadId + ">" : handoff.roomId || "未特定") +
        "\n実行者: <@" + i.user.id + ">\n状況: " + handoff.caseSummary +
        "\nAIが迷った点: " + handoff.uncertainPoint + (handoff.aiReason ? "\n理由: " + handoff.aiReason : "") +
        "\n対応後は /operator resolve で判断と理由を記録してください。",
      allowedMentions: { roles: roleId ? [roleId] : [], users: [i.user.id] },
    });
  }
  return id;
}

async function proposeItem(i, stateClient, config, request) {
  const state = await stateClient.read();
  const knowledge = buildKnowledgeContext(request, state.aiRulings || []);
  const existing = (state.items || []).map((x) => x.name + "（" + x.rank + "）").join("、");
  const prompt = "次の要望に合うアイテム案を1つ作ります。未採用案なので運営承認までゲームに適用しません。運営ルールに合わないか不明な点があれば needs_operator を true にします。\n要望: " + request +
    "\n既存品: " + existing + "\n資料:\n" + knowledge +
    '\nJSONだけで返答: {"name":"名称","rank":"リター|ジャンク|コモン|レア|エピック|リリック|スティグマ","effect":"効果","rationale":"根拠","needs_operator":false,"uncertainty":""}';
  const raw = await askLocalAI({ baseUrl: config.localAiBaseUrl, model: config.localAiModel, timeoutMs: config.aiTimeoutMs, role: "item", input: prompt });
  const parsed = parseAgentResult(raw);
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  const item = JSON.parse(raw.slice(start, end + 1));
  if (parsed.needsOperator || !item.name || !item.rank || !item.effect) throw new Error(parsed.uncertainty || "提案の形式を確認できませんでした。");
  const proposal = { id: randomUUID().slice(0, 8), status: "pending", name: String(item.name).slice(0, 80),
    rank: String(item.rank).slice(0, 30), effect: String(item.effect).slice(0, 1000),
    rationale: String(item.rationale || "").slice(0, 1000), request, createdByDiscordId: i.user.id, createdAt: now() };
  await stateClient.transact(i.id, (s) => {
    s.itemProposals ||= []; s.itemProposals.unshift(proposal);
    writeAudit(s, "AIがアイテム案を提案", "アイテム提案", proposal.name, "未採用・運営審査待ち", i.user.id);
    return { changed: true, value: { id: proposal.id } };
  });
  return proposal;
}

export async function handleCommand(i, stateClient, config) {
  if (i.commandName === "explorer") {
    const state = await stateClient.read();
    if (i.options.getSubcommand() === "list") {
      const list = owned(state, i.user.id);
      return i.reply({ content: list.length ? list.map((x) => "• **" + x.name + "** · " + x.status).join("\n").slice(0, 1800) : "探索者記録はありません。", ...ephemeral });
    }
    const target = i.options.getUser("target") || i.user;
    if (target.id !== i.user.id && !isOperator(i, state, config.operatorRoleIds)) return i.reply({ content: "別の人を登録できるのは運営だけです。", ...ephemeral });
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder()
      .setCustomId("er:start:" + target.id + ":" + i.user.id)
      .setLabel(target.id === i.user.id ? "自分の探索者を登録" : "指定ユーザーを登録").setStyle(ButtonStyle.Primary));
    return i.reply({ content: "ボタンを押して探索者名と人物設定を入力してください。", components: [row], ...ephemeral });
  }
  if (i.commandName === "status") {
    const state = await stateClient.read();
    const x = owned(state, i.user.id).find((e) => living(e));
    if (!x) return i.reply({ content: "活動中の探索者はいません。新しい探索者は死亡した探索者とは別人として登録できます。", ...ephemeral });
    const room = (state.rooms || []).find((r) => r.id === x.locationId);
    await i.deferReply(ephemeral);
    let roomThread = null;
    if (room && i.guild) {
      try { roomThread = await ensureRoomThread({ guild: i.guild, roomId: room.id, explorerId: x.id, userId: i.user.id, stateClient, config }); }
      catch (error) { console.error("Room thread sync failed", error); }
    }
    return i.editReply("**" + x.name + "** · " + x.status + "\n場所: " + (room?.name || "不明") + " · 深度 " + (room?.depth ?? "—") +
      "\n所持金: " + Number(x.money || 0).toLocaleString("ja-JP") + "万円\n通過扉: " + Number(x.passedDoors || 0) + "枚\n身体: " + ((x.missingParts || []).join("、") || "記録なし") +
      (roomThread ? "\n部屋の会話: " + roomThread.toString() : ""));
  }
  if (i.commandName === "return") {
    if (!i.guild || !i.channel?.isThread()) return i.reply({ content: "部屋のプライベートスレッド内で実行してください。", ...ephemeral });
    await i.deferReply(ephemeral);
    const state = await stateClient.read();
    if (settingsOf(state).gameMode === "paused") return i.editReply("現在、運営がゲーム進行を一時停止しています。");
    const room = findRoomForThread(state, i.channel.id);
    const explorer = room && findExplorerAtRoom(state, i.user.id, room.id);
    const entrance = (state.rooms || []).find((x) => x.isInitial && !x.voided && !x.archived);
    if (!room || !explorer) return i.editReply("この部屋にいる探索者の記録が見つかりません。");
    const depth = Number(room.depth);
    if (!(depth > 0 && depth % 5 === 0)) return i.editReply("深度が5の倍数の部屋でのみ、入口へ帰還できます。");
    if (!entrance) return i.editReply("入口部屋が見つかりません。運営へ確認してください。");
    const result = await runRoomSerial(room.id, () => stateClient.transact(i.id, (draft) => {
      const current = (draft.explorers || []).find((x) => x.id === explorer.id && living(x));
      const currentRoom = (draft.rooms || []).find((x) => x.id === room.id && !x.voided);
      const start = (draft.rooms || []).find((x) => x.isInitial && !x.voided && !x.archived);
      if (!current || !currentRoom || current.locationId !== currentRoom.id || !start) return { changed: false, value: { error: "現在の記録が更新されました。/statusで確認してください。" } };
      if (!(Number(currentRoom.depth) > 0 && Number(currentRoom.depth) % 5 === 0)) return { changed: false, value: { error: "帰還条件を満たさなくなりました。" } };
      current.locationId = start.id; current.updatedAt = now();
      current.routeNotes = [current.routeNotes, "深度 " + currentRoom.depth + " から入口へ帰還"].filter(Boolean).join("\n");
      draft.events ||= []; draft.events.unshift({ id: "return-" + i.id, kind: "帰還", title: "入口へ帰還", description: current.name + " が深度 " + currentRoom.depth + " から入口へ戻った", explorerId: current.id, roomId: start.id, at: now() });
      writeAudit(draft, "帰還", "探索進行", current.name, "深度 " + currentRoom.depth + " → 入口。所持金・身体・所持品はそのまま。", i.user.id);
      return { changed: true, value: { entranceId: start.id, name: current.name } };
    }));
    if (result.value?.error) return i.editReply(result.value.error);
    const start = result.state?.rooms?.find((x) => x.id === result.value?.entranceId);
    if (!start) return i.editReply("入口への帰還は記録しましたが、部屋スレッドを確認できません。運営へ連絡してください。");
    const thread = await ensureRoomThread({ guild: i.guild, roomId: start.id, explorerId: explorer.id, userId: i.user.id, stateClient, config });
    return i.editReply("入口へ戻りました。所持金・身体・所持品はそのままです。\n" + thread.toString());
  }
  if (i.commandName === "explore") {
    if (!i.guild || !i.channel?.isThread()) return i.reply({ content: "部屋のプライベートスレッド内で実行してください。", ...ephemeral });
    await i.deferReply(ephemeral);
    const doorNumber = i.options.getInteger("door", true);
    const state = await stateClient.read();
    if (settingsOf(state).gameMode === "paused") return i.editReply("現在、運営がゲーム進行を一時停止しています。");
    const room = findRoomForThread(state, i.channel.id);
    const explorer = room && findExplorerAtRoom(state, i.user.id, room.id);
    if (!room || !explorer) return i.editReply("この部屋にいる探索者の記録が見つかりません。");
    const result = await runRoomSerial(room.id, async () => {
      const latest = await stateClient.read();
      const currentRoom = (latest.rooms || []).find((x) => x.id === room.id && !x.voided && !x.archived);
      const current = (latest.explorers || []).find((x) => x.id === explorer.id && living(x));
      if (!currentRoom || !current || current.locationId !== currentRoom.id) return { error: "現在の部屋の記録が更新されています。/statusで確認してください。" };
      const door = currentRoom.doors?.[doorNumber - 1];
      if (!door || ["閉鎖", "closed"].includes(door.status)) return { error: "その扉は閉鎖されています。" };
      const amount = door.price === "" || door.price == null ? NaN : Number(door.price);
      if (!Number.isFinite(amount) || amount < 0) return { error: "この扉の値段が未記録です。", handoff: true };
      if (Number(current.money || 0) < amount) return { error: "この扉の値段を支払える所持金がありません。" };
      const existing = (latest.rooms || []).find((x) => x.id === door.destinationId && !x.voided && !x.archived);
      let generated = null;
      let selectedEvent = null;
      if (!existing) {
        const candidates = (latest.events || []).filter((x) => x.isEventTemplate && !x.archived && !x.voided);
        const catalog = candidates.map((x) => ({ id: x.id, title: x.title, description: x.description || "", priceGuidance: x.priceGuidance || "価格の目安なし" }));
        const knowledge = buildKnowledgeContext("扉を開く 部屋生成 イベント 価格 " + amount, latest.aiRulings || []);
        const prompt = "探索者が今選んだ扉を開きます。扉先の部屋は今この瞬間に新規生成し、存在済みの部屋を接続先に探してはいけません。扉価格は " + amount + " 万円です。イベントは必須ではありません。イベント候補一覧がある場合、候補の価格目安と扉価格、ルールを見て起こすのが自然な場合にだけ最大1件選びます。候補の説明にないイベントは選べません。候補がない、または何も起きない判断なら event_id を空文字にします。価格は固定式・確率表ではなく参考材料です。高額なら深層ワープや珍しい品、安価なら浅層ワープや損失、中間なら通常の部屋や小さな品などもあり得ますが必然ではありません。深度は通常1増やし、ワープ等を候補イベントが明示する場合だけルールに従って変更します。部屋は探索者に見える情報だけで構成します。不明・長時間を要する裁定は needs_operator=true にします。\n現在の探索者: " + JSON.stringify({ name: current.name, depth: currentRoom.depth, money: current.money, missingParts: current.missingParts || [], carriedItems: (latest.items || []).filter((x) => x.ownerId === current.id && !x.voided).map((x) => x.name) }) + "\n現在の部屋: " + JSON.stringify({ name: currentRoom.name, layer: currentRoom.layer, depth: currentRoom.depth, description: currentRoom.description }) + "\n扉: " + JSON.stringify({ number: doorNumber, price: amount, notes: door.notes || "" }) + "\nイベント候補: " + JSON.stringify(catalog) + "\n運営ルール・過去判断: " + knowledge + '\nJSONのみ: {"name":"部屋名","layer":"層名","depth":1,"description":"見える情報と選ばれたイベントを含む部屋描写","keeper_name":"店員名","event_id":"候補IDまたは空文字","event_reason":"価格との関係","needs_operator":false,"uncertainty":""}';
        let raw;
        try { raw = await askLocalAI({ baseUrl: config.localAiBaseUrl, model: config.localAiModel, timeoutMs: config.aiTimeoutMs, role: "progress", input: prompt }); }
        catch (error) { const id = await addHandoff(i, stateClient, config, { kind: "room-generation", explorerId: current.id, roomId: currentRoom.id, roomThreadId: i.channel.id, caseSummary: current.name + " が深度 " + currentRoom.depth + " で扉 " + doorNumber + "（" + amount + "万円）を開こうとしています。", uncertainPoint: "部屋生成AIの応答に失敗しました。", aiReason: error.message }); return { error: "部屋の生成に時間がかかっているか、AIに接続できません。運営へ状況を送りました。受付番号: " + id }; }
        let proposal;
        try { const start = raw.indexOf("{"); const end = raw.lastIndexOf("}"); proposal = JSON.parse(raw.slice(start, end + 1)); }
        catch { proposal = { needs_operator: true, uncertainty: "部屋生成AIの応答を読み取れませんでした。", raw }; }
        if (proposal.needs_operator || !proposal.name || !proposal.layer || !proposal.description || !proposal.keeper_name || (proposal.event_id && !candidates.some((x) => x.id === proposal.event_id))) {
          const id = await addHandoff(i, stateClient, config, { kind: "room-generation", explorerId: current.id, roomId: currentRoom.id, roomThreadId: i.channel.id, caseSummary: current.name + " が深度 " + currentRoom.depth + " で扉 " + doorNumber + "（" + amount + "万円）を開こうとしています。", uncertainPoint: proposal.uncertainty || "部屋またはイベントの内容が不十分か、候補外のイベントが返されました。", aiReason: String(proposal.rationale || proposal.event_reason || "").slice(0, 900) });
          return { error: "部屋の生成判断を運営に引き継ぎました。受付番号: " + id };
        }
        selectedEvent = candidates.find((x) => x.id === proposal.event_id) || null;
        generated = {
          id: randomUUID(), name: String(proposal.name).slice(0, 80), layer: String(proposal.layer).slice(0, 40),
          depth: Number.isFinite(Number(proposal.depth)) ? Number(proposal.depth) : Number(currentRoom.depth || 0) + 1,
          creatorId: current.id, description: [String(proposal.description), selectedEvent ? "発生した出来事: " + selectedEvent.title + (selectedEvent.description ? "。" + selectedEvent.description : "") : ""].filter(Boolean).join("\n").slice(0, 1800), isInitial: false,
          doors: [1, 2, 3].map(() => ({ price: "", status: "未開封", destinationId: "", warpTo: "", event: "", notes: "" })),
          visitorIds: [current.id], createdAt: now(), updatedAt: now(),
        };
        generated.keeperId = randomUUID();
      }
      const target = existing || generated;
      const receipt = await stateClient.transact(i.id, (draft) => {
        const source = (draft.rooms || []).find((x) => x.id === currentRoom.id && !x.voided && !x.archived);
        const actor = (draft.explorers || []).find((x) => x.id === current.id && living(x));
        if (!source || !actor || actor.locationId !== source.id) return { changed: false, value: { error: "現在の状態が更新されています。/statusで確認してください。" } };
        const liveDoor = source.doors?.[doorNumber - 1];
        if (!liveDoor || ["閉鎖", "closed"].includes(liveDoor.status)) return { changed: false, value: { error: "その扉は閉鎖されています。" } };
        const price = Number(liveDoor.price);
        if (!Number.isFinite(price) || price < 0 || Number(actor.money || 0) < price) return { changed: false, value: { error: "扉の値段または所持金が更新されています。" } };
        const linked = (draft.rooms || []).find((x) => x.id === liveDoor.destinationId && !x.voided && !x.archived);
        const destination = linked || generated;
        if (!destination) return { changed: false, value: { error: "行き先の部屋を確定できません。" } };
        if (!linked) {
          draft.rooms ||= []; draft.rooms.unshift(destination);
          const keeper = { id: destination.keeperId, roomId: destination.id, name: String(proposal.keeper_name).slice(0, 60), inventory: [], createdAt: now() };
          draft.keepers ||= []; draft.keepers.unshift(keeper);
          liveDoor.destinationId = destination.id;
          if (selectedEvent) {
            draft.events ||= [];
            draft.events.unshift({ id: "door-event-" + i.id, kind: "イベント", title: selectedEvent.title, description: selectedEvent.description || proposal.description, templateId: selectedEvent.id, explorerId: actor.id, roomId: destination.id, doorPrice: price, eventReason: String(proposal.event_reason || "").slice(0, 500), at: now() });
          }
        }
        actor.money = Number(actor.money || 0) - price;
        actor.locationId = destination.id;
        const key = source.id + ":" + doorNumber;
        const passed = new Set(actor.passedDoorIds || []); passed.add(key);
        actor.passedDoorIds = [...passed]; actor.passedDoors = actor.passedDoorIds.length;
        actor.routeNotes = [actor.routeNotes, (source.name || source.id) + " の扉 " + doorNumber + " → " + (destination.name || destination.id)].filter(Boolean).join("\n"); actor.updatedAt = now();
        liveDoor.status = "通過済み"; source.updatedAt = now();
        draft.events ||= []; draft.events.unshift({ id: "move-" + i.id, kind: "移動", title: "扉を開いて移動", description: actor.name + " が「" + (source.name || "部屋") + "」の扉 " + doorNumber + "（" + price + "万円）を開き「" + (destination.name || "部屋") + "」へ移動", explorerId: actor.id, roomId: destination.id, at: now() }); draft.events = draft.events.slice(0, 3000);
        writeAudit(draft, linked ? "扉を開いて移動" : "扉を開いて部屋を生成", "探索進行", actor.name, "扉 " + doorNumber + " / " + (source.name || "部屋") + " → " + (destination.name || "部屋") + " / " + price + "万円", i.user.id);
        return { changed: true, value: { targetId: destination.id, targetName: destination.name || "部屋", cost: price, created: !linked, eventTitle: !linked ? selectedEvent?.title || "" : "" } };
      });
      if (receipt.value?.error) return { error: receipt.value.error };
      return { receipt, target: receipt.state?.rooms?.find((x) => x.id === receipt.value?.targetId), value: receipt.value };
    });
    if (result?.error) {
      if (result.handoff) {
        const id = await addHandoff(i, stateClient, config, { kind: "door-price", explorerId: explorer.id, roomId: room.id, roomThreadId: i.channel.id, caseSummary: explorer.name + " が「" + (room.name || "部屋") + "」の扉 " + doorNumber + " を開こうとしています。", uncertainPoint: result.error });
        return i.editReply(result.error + " 運営へ送りました。受付番号: " + id);
      }
      return i.editReply(result.error);
    }
    const targetRoom = result?.target;
    if (!targetRoom) return i.editReply("移動記録は保存しました。移動先のDiscord設定を運営に確認してください。");
    try {
      const thread = await ensureRoomThread({ guild: i.guild, roomId: targetRoom.id, explorerId: explorer.id, userId: i.user.id, stateClient, config });
      return i.editReply("**" + result.value.targetName + "** へ移動しました。" + (result.value.created ? " 扉を開いた時点で部屋を生成しました。" : "") + " 扉の値段 " + result.value.cost + "万円を支払いました。" + (result.value.eventTitle ? "\n発生したイベント: " + result.value.eventTitle : "") + "\n" + thread.toString());
    } catch (error) {
      console.error("Room transition thread failed", error);
      const id = await addHandoff(i, stateClient, config, { kind: "room-thread", explorerId: explorer.id, roomId: targetRoom.id, caseSummary: explorer.name + " の移動記録は保存済み。到着先「" + (targetRoom.name || "部屋") + "」のスレッド作成に失敗しました。", uncertainPoint: error.message });
      return i.editReply("移動記録は保存しましたが、到着先スレッドを作れませんでした。運営確認の受付番号: " + id);
    }
  }
  if (i.commandName === "handoff") {
    await i.deferReply(ephemeral);
    const id = await addHandoff(i, stateClient, config, { kind: "player-question", caseSummary: i.options.getString("reason", true), uncertainPoint: "プレイヤーからの相談" });
    return i.editReply("運営へ送りました。受付番号: " + id);
  }
  if (i.commandName !== "operator") return;
  const state = await stateClient.read();
  if (!isOperator(i, state, config.operatorRoleIds)) return i.reply({ content: "運営ロール専用です。", ...ephemeral });
  await i.deferReply(ephemeral);
  const group = i.options.getSubcommandGroup(false);
  const sub = i.options.getSubcommand();
  if (group === "config") {
    if (sub === "show") {
      const s = settingsOf(state);
      return i.editReply("通知先: " + (s.operatorChannelId ? "<#" + s.operatorChannelId + ">" : "未設定") +
        "\n運営ロール: " + (s.operatorRoleId ? "<@&" + s.operatorRoleId + ">" : "環境設定") +
        "\n探索者カテゴリ: " + (s.explorerCategoryId ? "<#" + s.explorerCategoryId + ">" : "未設定") +
        "\n層カテゴリ: " + (s.layerCategoryId ? "<#" + s.layerCategoryId + ">" : "未設定") +
        "\n墓地カテゴリ: " + (s.graveyardCategoryId ? "<#" + s.graveyardCategoryId + ">" : "未設定") +
        "\n層対応: " + (Object.entries(s.layerChannels || {}).map(([k, v]) => k + " → <#" + v + ">").join("、") || "未設定"));
    }
    const ch = i.options.getChannel("channel"), cat = i.options.getChannel("category"), role = i.options.getRole("role");
    await stateClient.transact(i.id, (draft) => {
      const s = ensureSettings(draft);
      if (sub === "ops-channel") s.operatorChannelId = ch.id;
      if (sub === "ops-role") s.operatorRoleId = role.id;
      if (sub === "explorer-category") s.explorerCategoryId = cat.id;
      if (sub === "layer-category") s.layerCategoryId = cat.id;
      if (sub === "graveyard-category") s.graveyardCategoryId = cat.id;
      if (sub === "layer-channel") s.layerChannels[i.options.getString("layer", true).trim()] = ch.id;
      s.updatedAt = now(); s.updatedByDiscordId = i.user.id;
      writeAudit(draft, "Discord設定変更", "Bot設定", sub, "設定値を更新", i.user.id);
      return { changed: true, value: { sub } };
    });
    return i.editReply("設定を保存しました。");
  }
  if (sub === "room-link") {
    const roomId = i.options.getString("room_id", true).trim();
    const room = (state.rooms || []).find((x) => x.id === roomId && !x.voided);
    if (!room) return i.editReply("有効な部屋IDが見つかりません。");
    if (!i.guild) return i.editReply("サーバー内で実行してください。");
    let thread;
    try {
      const occupants = (state.explorers || []).filter((x) => x.locationId === roomId && living(x));
      if (occupants.length) {
        for (const x of occupants) thread = await ensureRoomThread({
          guild: i.guild, roomId, explorerId: x.id, userId: x.discordUserId, stateClient, config,
        });
      } else {
        thread = await ensureRoomThread({ guild: i.guild, roomId, stateClient, config });
      }
    } catch (error) {
      return i.editReply("スレッドを作成できませんでした: " + error.message);
    }
    return i.editReply("部屋のプライベートスレッドを接続しました: " + thread.toString());
  }
  if (sub === "status") {
    const s = settingsOf(state);
    return i.editReply("Bot接続: 稼働中\nゲーム進行: " + (s.gameMode === "paused" ? "一時停止中" : "進行中") +
      "\n未対応引き継ぎ: " + (state.botHandoffs || []).filter((x) => x.status === "open").length + "件");
  }
  if (sub === "pause" || sub === "resume") {
    const paused = sub === "pause", reason = i.options.getString("reason") || "";
    await stateClient.transact(i.id, (draft) => {
      const s = ensureSettings(draft); s.gameMode = paused ? "paused" : "running"; s.pauseReason = paused ? reason : ""; s.updatedAt = now();
      writeAudit(draft, paused ? "ゲーム進行を一時停止" : "ゲーム進行を再開", "運営操作", "ゲーム進行", reason, i.user.id);
      return { changed: true, value: { paused } };
    });
    return i.editReply(paused ? "ゲーム進行を一時停止しました。BotのDiscord接続は維持しています。" : "ゲーム進行を再開しました。");
  }
  if (sub === "handoffs") {
    const list = (state.botHandoffs || []).filter((x) => x.status === "open").slice(0, 12);
    return i.editReply(list.length ? list.map((x) => "• **" + x.id + "** · " + x.kind + "\n  状況: " + x.caseSummary + "\n  迷った点: " + x.uncertainPoint).join("\n").slice(0, 1850) : "未対応の引き継ぎはありません。");
  }
  if (sub === "resolve") {
    const id = i.options.getString("id", true).trim(), ruling = i.options.getString("ruling", true).trim();
    const rationale = i.options.getString("rationale", true).trim(), reusable = i.options.getBoolean("reusable", true);
    const result = await stateClient.transact(i.id, (draft) => {
      const h = (draft.botHandoffs || []).find((x) => x.id === id && x.status === "open");
      if (!h) return { changed: false, value: { error: "未対応の引き継ぎが見つかりません。" } };
      h.status = "resolved"; h.ruling = ruling; h.operatorRationale = rationale; h.resolvedAt = now(); h.resolvedByDiscordId = i.user.id;
      draft.aiRulings ||= [];
      draft.aiRulings.unshift({ id: randomUUID(), sourceHandoffId: id, status: "approved", reusable,
        caseSummary: h.caseSummary, uncertainPoint: h.uncertainPoint, ruling, rationale, createdAt: now(), createdByDiscordId: i.user.id });
      writeAudit(draft, "運営判断を記録", "AI判断例", id, ruling + " / " + rationale, i.user.id);
      return { changed: true, value: { id } };
    });
    if (result.value?.error) return i.editReply(result.value.error);
    const resolved = (result.state?.botHandoffs || []).find((x) => x.id === id);
    const resolutionText = "運営の判断: " + ruling + "\n理由: " + rationale;
    const thread = resolved?.roomThreadId ? await i.client.channels.fetch(resolved.roomThreadId).catch(() => null) : null;
    if (thread?.isThread()) await thread.send(resolutionText, { allowedMentions: { parse: [] } }).catch((error) => console.error("Handoff result delivery failed", error));
    else if (resolved?.requesterDiscordId) {
      const requester = await i.client.users.fetch(resolved.requesterDiscordId).catch(() => null);
      await requester?.send("**運営からの回答（" + id + "）**\n" + resolutionText).catch(() => {});
    }
    return i.editReply("判断と理由を記録しました。類似事例でAIが参照します。" + ((thread || resolved?.requesterDiscordId) ? "依頼元にも回答を送りました。" : "依頼元への送信先が記録されていません。"));
  }
  if (sub === "item-propose") {
    const request = i.options.getString("request", true).trim();
    try {
      const item = await proposeItem(i, stateClient, config, request);
      return i.editReply("未採用アイテム案を作成しました。提案番号: " + item.id + "\n**" + item.name + "** · " + item.rank + "\n" + item.effect + "\n\n運営の審査待ちです。");
    } catch (error) {
      const id = await addHandoff(i, stateClient, config, { kind: "item-proposal", caseSummary: request, uncertainPoint: "アイテム案を完成できませんでした。", aiReason: error.message });
      return i.editReply("提案を完了できず運営へ引き継ぎました。受付番号: " + id);
    }
  }
  if (sub === "item-review") {
    const id = i.options.getString("id", true).trim(), decision = i.options.getString("decision", true), reason = i.options.getString("reason") || "";
    const result = await stateClient.transact(i.id, (draft) => {
      const p = (draft.itemProposals || []).find((x) => x.id === id && x.status === "pending");
      if (!p) return { changed: false, value: { error: "審査待ち提案がありません。" } };
      p.status = decision; p.reviewedAt = now(); p.reviewedByDiscordId = i.user.id; p.reviewReason = reason;
      if (decision === "approved") {
        draft.items ||= [];
        draft.items.unshift({ id: randomUUID(), name: p.name, rank: p.rank, effect: p.effect, price: "", location: "", ownerId: "", createdBy: "AI提案:" + p.id, approvedAt: now() });
      }
      writeAudit(draft, decision === "approved" ? "アイテム案採用" : "アイテム案却下", "アイテム提案", p.name, reason, i.user.id);
      return { changed: true, value: { decision } };
    });
    return i.editReply(result.value?.error || (decision === "approved" ? "採用済みアイテムに登録しました。" : "提案を却下しました。"));
  }
}

export async function handleComponent(i, stateClient, config) {
  if (!i.isButton() || !i.customId.startsWith("er:start:")) return false;
  const [, , targetId, actorId] = i.customId.split(":");
  if (i.user.id !== actorId) { await i.reply({ content: "登録を開始した人だけが続けられます。", ...ephemeral }); return true; }
  if (i.user.id !== targetId) {
    const state = await stateClient.read();
    if (!isOperator(i, state, config.operatorRoleIds)) { await i.reply({ content: "別のユーザーを登録できるのは運営だけです。", ...ephemeral }); return true; }
  }
  await i.showModal(registrationModal(targetId, actorId));
  return true;
}

export async function handleModal(i, stateClient, config) {
  if (!i.isModalSubmit() || !i.customId.startsWith("er:submit:")) return false;
  await registerExplorer(i, stateClient, config);
  return true;
}

export async function createAiHandoff(i, stateClient, config, details) {
  return addHandoff(i, stateClient, config, details);
}

export function findRoomForThread(state, id) {
  return (state.rooms || []).find((x) => x.discordThreadId === id && !x.voided);
}

export function findExplorerAtRoom(state, userId, roomId) {
  return (state.explorers || []).find((x) => x.discordUserId === userId && x.locationId === roomId && living(x));
}
