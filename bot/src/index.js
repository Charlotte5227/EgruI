import { Client, Events, GatewayIntentBits, MessageFlags } from "discord.js";
import { loadConfig } from "./config.js";
import { handleCommand } from "./commands.js";
import { StateClient } from "./state-client.js";

const config = loadConfig();
const stateClient = new StateClient(config.apiBaseUrl);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (readyClient) => {
  console.info(`EgruI Bot ready as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  try {
    await handleCommand(interaction, stateClient, config);
  } catch (error) {
    console.error("Command failed", { command: interaction.commandName, error });
    const message = "処理を完了できませんでした。状態を確認してから、もう一度お試しください。";
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({ content: message, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

await client.login(config.token);

