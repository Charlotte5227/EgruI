export function loadConfig() {
  const token = process.env.DISCORD_TOKEN?.trim();
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim() || undefined;
  const operatorRoleIds = (process.env.OPERATOR_ROLE_IDS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const apiBaseUrl = (process.env.SITE_API_BASE_URL || "https://egrui-operations.charlotte-5227.chatgpt.site").replace(/\/+$/, "");
  const localAiBaseUrl = (process.env.LOCAL_AI_BASE_URL || "").replace(/\/+$/, "");
  const localAiModel = process.env.LOCAL_AI_MODEL?.trim() || "";
  const aiTimeoutMs = Math.max(10_000, Math.min(300_000, Number(process.env.AI_HANDOFF_AFTER_MS || 60_000)));
  const operatorChannelId = process.env.OPERATOR_CHANNEL_ID?.trim() || "";
  const explorerCategoryId = process.env.EXPLORER_CATEGORY_ID?.trim() || "";
  const layerCategoryId = process.env.LAYER_CATEGORY_ID?.trim() || "";
  const graveyardCategoryId = process.env.GRAVEYARD_CATEGORY_ID?.trim() || "";
  const operatorRulebookPath = process.env.OPERATOR_RULEBOOK_PATH?.trim() || "";
  const playerRulebookPath = process.env.PLAYER_RULEBOOK_PATH?.trim() || "";

  if (!token) throw new Error("DISCORD_TOKEN is required");
  if (!clientId) throw new Error("DISCORD_CLIENT_ID is required");
  const apiUrl = new URL(apiBaseUrl);
  if (apiUrl.protocol !== "https:" && apiUrl.hostname !== "localhost") throw new Error("SITE_API_BASE_URL must use HTTPS");

  if (localAiBaseUrl) {
    const localUrl = new URL(localAiBaseUrl);
    if (localUrl.protocol !== "http:" && localUrl.protocol !== "https:") throw new Error("LOCAL_AI_BASE_URL must use HTTP or HTTPS");
  }
  return {
    token, clientId, guildId, apiBaseUrl, operatorRoleIds, localAiBaseUrl, localAiModel,
    aiTimeoutMs, operatorChannelId, explorerCategoryId, layerCategoryId, graveyardCategoryId,
    operatorRulebookPath, playerRulebookPath,
  };
}
