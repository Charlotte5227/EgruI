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
  const provider = (value, fallback = "") => String(value || fallback).trim().toLowerCase();
  const aiProviders = {
    default: provider(process.env.AI_PROVIDER_DEFAULT, "gemini"),
    progress: provider(process.env.AI_PROVIDER_PROGRESS),
    keeper: provider(process.env.AI_PROVIDER_KEEPER),
    item: provider(process.env.AI_PROVIDER_ITEM),
    chores: provider(process.env.AI_PROVIDER_CHORES),
  };
  for (const key of Object.keys(aiProviders)) {
    if (aiProviders[key] === "anthropic") aiProviders[key] = "claude";
  }
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const geminiModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY?.trim() || "";
  const claudeModel = process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-5";
  const openaiApiKey = process.env.OPENAI_API_KEY?.trim() || "";
  const openaiModel = process.env.OPENAI_MODEL?.trim() || "gpt-6.2-astra";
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
    aiProviders, geminiApiKey, geminiModel, anthropicApiKey, claudeModel, openaiApiKey, openaiModel,
    aiTimeoutMs, operatorChannelId, explorerCategoryId, layerCategoryId, graveyardCategoryId,
    operatorRulebookPath, playerRulebookPath,
  };
}

