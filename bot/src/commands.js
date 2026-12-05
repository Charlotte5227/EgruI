import { SlashCommandBuilder, MessageFlags } from "discord.js";
import { randomUUID } from "node:crypto";

export const commands = [
  new SlashCommandBuilder()
    .setName("explorer")
    .setDescription("探索者を作成・確認します")
    .addSubcommand((command) => command
      .setName("create")
      .setDescription("新しい探索者を作成します")
      .addStringOption((option) => option.setName("name").setDescription("探索者の名前").setRequired(true).setMaxLength(40))
      .addStringOption((option) => option.setName("personality").setDescription("人物設定（任意）").setMaxLength(500)))
    .addSubcommand((command) => command.setName("list").setDescription("自分の探索者を確認します")),
  new SlashCommandBuilder()
    .setName("status")
    .setDescription("自分の探索者の状態を確認します"),
  new SlashCommandBuilder()
    .setName("operator")
    .setDescription("運営者用のBot操作")
    .addSubcommand((command) => command.setName("status").setDescription("Botの運転状態を確認します"))
    .addSubcommand((command) => command
      .setName("pause")
      .setDescription("プレイヤーの状態変更コマンドを停止します")
      .addStringOption((option) => option.setName("reason").setDescription("停止理由（任意）").setMaxLength(300)))
    .addSubcommand((command) => command.setName("resume").setDescription("プレイヤーの状態変更コマンドを再開します"))
    .addSubcommand((command) => command.setName("handoffs").setDescription("未処理の運営引き継ぎを確認します"))
    .addSubcommand((command) => command
      .setName("handoff-close")
      .setDescription("運営引き継ぎを対応済みにします")
      .addStringOption((option) => option.setName("id").setDescription("引き継ぎID").setRequired(true))),
  new SlashCommandBuilder()
    .setName("handoff")
    .setDescription("運営者に判断を引き継ぎます")
    .addStringOption((option) => option.setName("reason").setDescription("相談内容").setRequired(true).setMaxLength(500)),
].map((command) => command.toJSON());

const ephemeral = { flags: MessageFlags.Ephemeral };
const fmt = (value) => Number(value || 0).toLocaleString("ja-JP");

function ownedExplorers(state, discordUserId) {
  return (state.explorers || []).filter((explorer) => explorer.discordUserId === discordUserId && !explorer.archived);
}

function renderStatus(explorer, state) {
  const room = (state.rooms || []).find((item) => item.id === explorer.locationId && !item.voided);
  const parts = Array.isArray(explorer.missingParts) && explorer.missingParts.length
    ? explorer.missingParts.join("、")
    : "記録なし";
  return [
    `**${explorer.name}** · ${explorer.status || "状態未設定"}`,
    `現在位置: ${room ? `${room.name || `深度 ${room.depth}`}（深度 ${room.depth ?? "未設定"}）` : "未設定"}`,
    `所持金: ${fmt(explorer.money)}万円 · 通過扉: ${fmt(explorer.passedDoors)}枚`,
    `欠損部位: ${parts}`,
  ].join("\n");
}

export async function handleCommand(interaction, stateClient, config) {
  if (interaction.commandName === "operator") {
    const memberRoles = interaction.member?.roles;
    const authorized = config.operatorRoleIds.length > 0
      && config.operatorRoleIds.some((roleId) => Array.isArray(memberRoles)
        ? memberRoles.includes(roleId)
        : memberRoles?.cache?.has(roleId));
    if (!authorized) return interaction.reply({ content: "この操作は運営者専用です。", ...ephemeral });

    const subcommand = interaction.options.getSubcommand();
    await interaction.deferReply(ephemeral);
    const state = await stateClient.read();
    if (subcommand === "status") {
      const openHandoffs = (state.botHandoffs || []).filter((item) => item.status === "open").length;
      return interaction.editReply(`Bot: ${state.botControl?.mode === "paused" ? "停止中" : "稼働中"}\n未処理の引き継ぎ: ${openHandoffs}件`);
    }
    if (subcommand === "handoffs") {
      const queue = (state.botHandoffs || []).filter((item) => item.status === "open").slice(0, 15);
      return interaction.editReply(queue.length
        ? queue.map((item) => `• ${item.id} · ${item.createdAt}\n  ${String(item.reason || "理由未記入").slice(0, 160)}`).join("\n").slice(0, 1900)
        : "未処理の引き継ぎはありません。");
    }

    if (subcommand === "handoff-close") {
      const handoffId = interaction.options.getString("id", true).trim();
      const result = await stateClient.transact(interaction.id, async (draft) => {
        const item = (draft.botHandoffs || []).find((entry) => entry.id === handoffId && entry.status === "open");
        if (!item) return { changed: false, value: { error: "未処理の引き継ぎが見つかりません。" } };
        item.status = "resolved";
        item.resolvedAt = new Date().toISOString();
        item.resolvedByDiscordId = interaction.user.id;
        draft.audit = Array.isArray(draft.audit) ? draft.audit : [];
        draft.audit.unshift({
          id: randomUUID(),
          at: item.resolvedAt,
          action: "引き継ぎを対応済みに変更",
          type: "運営操作",
          label: `引き継ぎ ${item.id}`,
          details: "Discord運営者がキューをクローズ",
          actor: "Discord運営者",
        });
        draft.audit = draft.audit.slice(0, 500);
        return { changed: true, value: { id: item.id } };
      });
      return interaction.editReply(result.value?.error || `引き継ぎ ${result.value.id} を対応済みにしました。`);
    }

    const mode = subcommand === "pause" ? "paused" : "running";
    const reason = interaction.options.getString("reason")?.trim() || "";
    const result = await stateClient.transact(interaction.id, async (draft) => {
      const current = draft.botControl || { mode: "running" };
      if (current.mode === mode && current.reason === reason) {
        return { changed: false, value: { mode, unchanged: true } };
      }
      draft.botControl = { mode, reason, updatedAt: new Date().toISOString(), updatedByDiscordId: interaction.user.id };
      draft.audit = Array.isArray(draft.audit) ? draft.audit : [];
      draft.audit.unshift({
        id: randomUUID(),
        at: draft.botControl.updatedAt,
        action: mode === "paused" ? "Bot停止" : "Bot再開",
        type: "運営操作",
        label: "Bot運転状態",
        details: reason,
        actor: "Discord運営者",
      });
      draft.audit = draft.audit.slice(0, 500);
      return { changed: true, value: { mode, reason } };
    });
    return interaction.editReply(result.value?.mode === "paused"
      ? `プレイヤーの状態変更コマンドを停止しました。${reason ? `\n理由: ${reason}` : ""}`
      : "プレイヤーの状態変更コマンドを再開しました。");
  }

  if (interaction.commandName === "handoff") {
    await interaction.deferReply(ephemeral);
    const reason = interaction.options.getString("reason", true).trim();
    const result = await stateClient.transact(interaction.id, async (draft) => {
      draft.botHandoffs = Array.isArray(draft.botHandoffs) ? draft.botHandoffs : [];
      const handoff = {
        id: randomUUID().slice(0, 8),
        actionId: interaction.id,
        status: "open",
        reason,
        discordUserId: interaction.user.id,
        createdAt: new Date().toISOString(),
      };
      draft.botHandoffs.unshift(handoff);
      draft.audit = Array.isArray(draft.audit) ? draft.audit : [];
      draft.audit.unshift({
        id: randomUUID(),
        at: handoff.createdAt,
        action: "運営への引き継ぎ",
        type: "要確認",
        label: `引き継ぎ ${handoff.id}`,
        details: reason.slice(0, 300),
        actor: "Discord利用者",
      });
      draft.audit = draft.audit.slice(0, 500);
      return { changed: true, value: { id: handoff.id } };
    });
    return interaction.editReply(result.value?.id
      ? `運営へ引き継ぎました。受付ID: ${result.value.id}`
      : "引き継ぎを保存できませんでした。時間をおいてから再度お試しください。");
  }

  if (interaction.commandName === "status") {
    await interaction.deferReply(ephemeral);
    const state = await stateClient.read();
    const explorers = ownedExplorers(state, interaction.user.id);
    return interaction.editReply(explorers.length
      ? explorers.map((explorer) => renderStatus(explorer, state)).join("\n\n").slice(0, 1900)
      : "あなたに紐づいた探索者はいません。`/explorer create` で作成できます。");
  }

  if (interaction.commandName !== "explorer") return;
  const subcommand = interaction.options.getSubcommand();
  if (subcommand === "list") {
    await interaction.deferReply(ephemeral);
    const state = await stateClient.read();
    const explorers = ownedExplorers(state, interaction.user.id);
    return interaction.editReply(explorers.length
      ? explorers.map((explorer) => `• **${explorer.name}** · ${explorer.status || "状態未設定"}`).join("\n")
      : "あなたに紐づいた探索者はいません。`/explorer create` で作成できます。");
  }

  if (subcommand === "create") {
    await interaction.deferReply(ephemeral);
    const name = interaction.options.getString("name", true).trim();
    const personality = interaction.options.getString("personality")?.trim() || "";
    const result = await stateClient.transact(interaction.id, async (state) => {
      if (state.botControl?.mode === "paused") return { changed: false, value: { error: "現在、運営者がBotの状態変更を一時停止しています。しばらくしてから再度お試しください。" } };
      const duplicateName = ownedExplorers(state, interaction.user.id).some((explorer) => explorer.name.toLocaleLowerCase("ja") === name.toLocaleLowerCase("ja"));
      if (duplicateName) return { changed: false, value: { error: "同じ名前の探索者をすでに登録しています。" } };
      const initialRoom = (state.rooms || []).find((room) => room.isInitial && !room.voided && !room.archived);
      if (!initialRoom) return { changed: false, value: { error: "運営の初期設定が完了していません。時間をおいてから再度お試しください。" } };
      const explorer = {
        id: randomUUID(),
        discordUserId: interaction.user.id,
        name,
        personality,
        status: "探索中",
        locationId: initialRoom.id,
        money: 10,
        passedDoors: 0,
        missingParts: [],
        bodyNotes: "",
        routeNotes: "",
        createdAt: new Date().toISOString(),
      };
      state.explorers.unshift(explorer);
      state.audit = Array.isArray(state.audit) ? state.audit : [];
      state.audit.unshift({
        id: randomUUID(),
        at: explorer.createdAt,
        action: "Discordから作成",
        type: "探索者",
        label: explorer.name,
        details: "Discord利用者が新しい探索者を作成",
        actor: "Discord Bot",
      });
      state.audit = state.audit.slice(0, 500);
      return { changed: true, value: { explorerId: explorer.id, name: explorer.name, roomName: initialRoom.name || `深度 ${initialRoom.depth}` } };
    });

    if (result.value?.error) return interaction.editReply(result.value.error);
    const created = (result.state.explorers || []).find((explorer) => explorer.id === result.value?.explorerId);
    return interaction.editReply(created
      ? `探索者 **${created.name}** を作成しました。初期資金は10万円、現在位置は「${result.value.roomName}」です。\n\n${renderStatus(created, result.state)}`
      : "保存結果を確認できませんでした。`/status` で状態を確認してください。");
  }
}

