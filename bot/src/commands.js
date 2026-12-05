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

export async function handleCommand(interaction, stateClient) {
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

