import { Client, Events, GatewayIntentBits, MessageFlags, Partials } from "discord.js";
import { loadConfig } from "./config.js";
import { handleCommand, handleComponent, handleModal, handleHandoffReply, BASE_ITEMS } from "./commands.js";
import { syncHandoffThreads } from "./handoff-threads.js";
import { cleanEventThreads } from "./event-cleanup.js";
import { StateClient } from "./state-client.js";
import { createMeter } from "./usage.js";
import { backfillRoomCodes } from "./room-codes.js";
import { loadRulebooks, rulebookStatus } from "./ai.js";
import { processRoomMessage } from "./play.js";
import { processProposalMessage } from "./proposals.js";
import { storageInteraction } from "./storage-dm.js";
import { retireRoomButtons } from "./discord-world.js";
import { recordRuntimeError } from "./runtime-log.js";

import { seedDoorEvents } from "./door-events.js";

const config = loadConfig();
config.usageMeter = createMeter(config.apiBaseUrl);
const stateClient = new StateClient(config.apiBaseUrl);
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Channel],
});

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
  await stateClient.transact("seed-door-band-events-v1", seedDoorEvents);
} catch (error) {
  console.error("扉限定イベントの登録に失敗", error.message);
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
  const sync = verify => syncHandoffThreads(readyClient,stateClient,config,verify)
    .catch(error=>recordRuntimeError("運営スレッドの同期",error));
  void sync(true);
  setInterval(()=>void sync(false), 5 * 60_000).unref();
  const cleanEvents = async () => {
    try { await cleanEventThreads(readyClient, stateClient, config); }
    catch (error) { await recordRuntimeError("イベント空室の確認", error); }
    finally { setTimeout(cleanEvents, 60_000).unref(); }
  };
  void cleanEvents();
  stateClient.read().then((state) => retireRoomButtons(readyClient, state, config))
    .catch((error) => recordRuntimeError("Room panel migration", error));
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.customId?.startsWith("sav:")) {
      await storageInteraction(interaction, stateClient, config);
      return;
    }
    if (!interaction.guild || (config.guildId && interaction.guildId !== config.guildId)) return;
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
  try {
    if (await handleHandoffReply(message,stateClient,config)) return;
    if (await processProposalMessage(message, stateClient, config)) return;
    await processRoomMessage(message, stateClient, config);
  } catch (error) {
    console.error("Message failed", { messageId: message.id, error });
    await recordRuntimeError("Discord message", error, { messageId: message.id });
  }
});

await client.login(config.token);
