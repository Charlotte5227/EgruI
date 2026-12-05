export function loadConfig() {
  const token = process.env.DISCORD_TOKEN?.trim();
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim() || undefined;
  const operatorRoleIds = (process.env.OPERATOR_ROLE_IDS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const apiBaseUrl = (process.env.SITE_API_BASE_URL || "https://egrui-operations.charlotte-5227.chatgpt.site").replace(/\/+$/, "");

  if (!token) throw new Error("DISCORD_TOKEN is required");
  if (!clientId) throw new Error("DISCORD_CLIENT_ID is required");
  const apiUrl = new URL(apiBaseUrl);
  if (apiUrl.protocol !== "https:" && apiUrl.hostname !== "localhost") throw new Error("SITE_API_BASE_URL must use HTTPS");

  return { token, clientId, guildId, apiBaseUrl, operatorRoleIds };
}

