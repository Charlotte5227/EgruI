import { REST, Routes } from "discord.js";
import { loadConfig } from "./config.js";
import { commands } from "./commands.js";

const config = loadConfig();
const rest = new REST({ version: "10" }).setToken(config.token);
const route = config.guildId
  ? Routes.applicationGuildCommands(config.clientId, config.guildId)
  : Routes.applicationCommands(config.clientId);

await rest.put(route, { body: commands });
console.info(config.guildId ? "Guild commands registered." : "Global commands registered.");

