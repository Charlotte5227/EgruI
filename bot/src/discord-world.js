import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from "discord.js";
import { randomUUID } from "node:crypto";

const locks = new Map();
const cleanName = (value) => String(value || "").toLocaleLowerCase("ja")
  .replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-|-$/g, "").slice(0, 80) || "room";

async function locked(key, action) {
  const previous = locks.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(action);
  locks.set(key, next);
  try { return await next; }
  finally { if (locks.get(key) === next) locks.delete(key); }
}

function settings(state) {
  return (state.operatorSettings || []).find((item) => item.id === "global") || {};
}

export async function moveExplorerChannelToGraveyard({ guild, privateChannelId, state, config }) {
  const cemeteryCategoryId = settings(state).graveyardCategoryId || config.graveyardCategoryId;
  if (!cemeteryCategoryId || !privateChannelId) return "墓地カテゴリまたは探索者チャンネルが未設定です。";
  const channel = await guild.channels.fetch(privateChannelId).catch(() => null);
  if (!channel?.isTextBased() || typeof channel.setParent !== "function") return "探索者チャンネルを移動できませんでした。";
  try {
    await channel.setParent(cemeteryCategoryId, { lockPermissions: false, reason: "探索者死亡。閲覧記録を墓地カテゴリに保管。" });
    return "";
  } catch (error) {
    return error.message;
  }
}

async function inviteCurrentOperators(guild, thread, state, config) {
  const roleId = settings(state).operatorRoleId || config.operatorRoleIds[0];
  if (!roleId) return;
  const role = await guild.roles.fetch(roleId).catch(() => null);
  for (const member of role?.members?.values() || []) {
    await thread.members.add(member.id).catch(() => {});
  }
}

async function setLayerChannel(stateClient, layer, channelId, actionId) {
  await stateClient.transact(actionId, (draft) => {
    draft.operatorSettings = Array.isArray(draft.operatorSettings) ? draft.operatorSettings : [];
    let row = draft.operatorSettings.find((item) => item.id === "global");
    if (!row) { row = { id: "global", gameMode: "running", layerChannels: {} }; draft.operatorSettings.push(row); }
    row.layerChannels ||= {};
    row.layerChannels[layer] = channelId;
    row.updatedAt = new Date().toISOString();
    return { changed: true, value: { layer, channelId } };
  });
}

async function putChannelInLayerCategory(channel, categoryId) {
  if (categoryId && channel.parentId !== categoryId) {
    await channel.setParent(categoryId, { lockPermissions: true, reason: "ダンジョン階層チャンネルを正しいカテゴリへ再配置" });
    return true;
  }
  if (channel.parentId) {
    await channel.lockPermissions();
  }
  return false;
}

async function setCanonicalLayerName(channel, layer) {
  const expectedName = cleanName(layer);
  if (channel.name === expectedName) return false;
  await channel.setName(expectedName, "深度に対応する固定の層名へ統一");
  return true;
}

function mostUsedRoomParent(state, depth) {
  const counts = new Map();
  for (const candidate of state.rooms || []) {
    if (candidate.voided || Number(candidate.depth) !== depth || !candidate.discordParentChannelId) continue;
    const id = candidate.discordParentChannelId;
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

function canonicalLayer(room) {
  const depth = Number(room.depth);
  return room.isInitial || !(depth > 0) ? "入口" : "第" + Math.floor(depth) + "層";
}

export async function normalizeLayerChannels({ guild, state, stateClient, config, actionId = randomUUID() }) {
  const categoryId = settings(state).layerCategoryId || config.layerCategoryId;
  if (!categoryId) throw new Error("層カテゴリが未設定です。先に /operator layer-category を設定してください。");
  const activeRooms = (state.rooms || []).filter((room) => !room.voided && !room.archived);
  const layers = new Set(["入口", ...activeRooms.map(canonicalLayer)]);
  const layerMap = settings(state).layerChannels || {};
  const candidates = new Map([...layers].map((layer) => [layer, new Map()]));
  for (const [layer, channelId] of Object.entries(layerMap)) {
    if (candidates.has(layer) && channelId) candidates.get(layer).set(channelId, (candidates.get(layer).get(channelId) || 0) + 0.25);
  }
  for (const room of activeRooms) {
    if (!room.discordParentChannelId) continue;
    const layer = canonicalLayer(room);
    candidates.get(layer).set(room.discordParentChannelId, (candidates.get(layer).get(room.discordParentChannelId) || 0) + 1);
  }

  // Give a reused Discord channel to the depth with the strongest existing
  // claim, then allocate a distinct channel to every other depth.
  const orderedLayers = [...layers].sort((a, b) => {
    const best = (layer) => Math.max(0, ...candidates.get(layer).values());
    return best(b) - best(a) || (a === "入口" ? -1 : b === "入口" ? 1 : Number(a.match(/\d+/)?.[0] || 0) - Number(b.match(/\d+/)?.[0] || 0));
  });
  const assigned = new Map();
  const claimed = new Set();
  const failures = [], missing = [];
  let checked = 0, moved = 0, created = 0, renamed = 0;
  for (const layer of orderedLayers) {
    const choices = [...candidates.get(layer).entries()].sort((a, b) => b[1] - a[1]);
    let channel = null;
    for (const [id] of choices) {
      if (claimed.has(id)) continue;
      const candidate = await guild.channels.fetch(id).catch((error) => {
        if (Number(error.code) === 10003) missing.push(id);
        else failures.push(id + ": " + error.message);
        return null;
      });
      if (candidate?.type === ChannelType.GuildText) { channel = candidate; break; }
      if (candidate) failures.push(id + ": テキストチャンネルではありません");
    }
    if (!channel) {
      try {
        channel = await guild.channels.create({
          name: cleanName(layer), type: ChannelType.GuildText, parent: categoryId,
          reason: "深度ごとの共有チャンネルを重複なく再構成",
        });
        try {
          await channel.lockPermissions();
          await channel.send("このチャンネル内の各部屋はプライベートスレッドで作成されます。部屋を訪問していない人にはスレッドの内容を見せません。");
        } catch (error) {
          await channel.delete("深度チャンネルの初期設定に失敗").catch(() => {});
          throw error;
        }
        created++;
      } catch (error) {
        failures.push(layer + ": チャンネルを作成できません: " + error.message);
        continue;
      }
    }
    claimed.add(channel.id);
    assigned.set(layer, channel.id);
    try {
      if (await putChannelInLayerCategory(channel, categoryId)) moved++;
      else checked++;
      if (await setCanonicalLayerName(channel, layer)) renamed++;
    } catch (error) { failures.push(layer + " / " + channel.id + ": " + error.message); }
  }
  await stateClient.transact("layer-channel-normalize:" + actionId, (draft) => {
    draft.operatorSettings ||= [];
    let row = draft.operatorSettings.find((item) => item.id === "global");
    if (!row) { row = { id: "global", gameMode: "running" }; draft.operatorSettings.push(row); }
    row.layerChannels = Object.fromEntries(assigned);
    row.updatedAt = new Date().toISOString();
    return { changed: true, value: { layers: assigned.size } };
  });
  return { checked, moved, created, renamed, failures, missing, assigned };
}

async function layerChannel(guild, room, state, stateClient, config) {
  const values = settings(state);
  const depth = Number(room.depth);
  // Depth is the sole layer key. Every room at one depth shares one channel;
  // the starting room uses the entrance channel.
  const layer = room.isInitial || !(depth > 0)
    ? "入口"
    : "第" + Math.floor(depth) + "層";
  const map = values.layerChannels || {};
  const mappedForAnotherLayer = (source, channelId) => Object.entries(settings(source).layerChannels || {})
    .some(([otherLayer, id]) => id === channelId && otherLayer !== layer);
  const usedByAnotherDepth = (source, channelId) => (source.rooms || []).some((other) =>
    !other.voided && !other.archived && other.discordParentChannelId === channelId && canonicalLayer(other) !== layer);
  let mappedId = map[layer];
  if (mappedId && mappedForAnotherLayer(state, mappedId)) mappedId = "";
  // Adopt an existing per-room channel mapping from before canonical depth
  // keys were introduced. This avoids creating yet another channel and
  // converges future rooms on the same depth to one shared parent channel.
  if (!mappedId) {
    mappedId = mostUsedRoomParent(state, depth);
    if (mappedId && (mappedForAnotherLayer(state, mappedId) || usedByAnotherDepth(state, mappedId))) mappedId = "";
  }
  if (mappedId) {
    const existing = await guild.channels.fetch(mappedId).catch(() => null);
    if (existing?.type === ChannelType.GuildText) {
      await putChannelInLayerCategory(existing, values.layerCategoryId || config.layerCategoryId);
      const renamed = await setCanonicalLayerName(existing, layer);
      if (!map[layer]) await setLayerChannel(stateClient, layer, existing.id, "layer-channel-migrate:" + guild.id + ":" + layer);
      return { channel: existing, layer, created: false, renamed };
    }
  }
  return locked("layer:" + guild.id + ":" + layer, async () => {
    const latest = await stateClient.read();
    const existingId = settings(latest).layerChannels?.[layer];
    if (existingId && !mappedForAnotherLayer(latest, existingId)) {
      const channel = await guild.channels.fetch(existingId).catch(() => null);
      if (channel?.type === ChannelType.GuildText) {
        await putChannelInLayerCategory(channel, settings(latest).layerCategoryId || config.layerCategoryId);
        const renamed = await setCanonicalLayerName(channel, layer);
        return { channel, layer, created: false, renamed };
      }
    }
    const existingDepthChannelId = mostUsedRoomParent(latest, depth);
    if (existingDepthChannelId && !mappedForAnotherLayer(latest, existingDepthChannelId) && !usedByAnotherDepth(latest, existingDepthChannelId)) {
      const channel = await guild.channels.fetch(existingDepthChannelId).catch(() => null);
      if (channel?.type === ChannelType.GuildText) {
        await putChannelInLayerCategory(channel, settings(latest).layerCategoryId || config.layerCategoryId);
        const renamed = await setCanonicalLayerName(channel, layer);
        await setLayerChannel(stateClient, layer, channel.id, "layer-channel-migrate:" + guild.id + ":" + layer);
        return { channel, layer, created: false, renamed };
      }
    }
    const categoryId = settings(latest).layerCategoryId || config.layerCategoryId;
    if (!categoryId) throw new Error("層チャンネルの作成カテゴリが未設定です。運営が /operator の『層カテゴリを設定』から設定してください。");
    const channel = await guild.channels.create({
      name: cleanName(layer).slice(0, 95),
      type: ChannelType.GuildText,
      parent: categoryId,
      reason: "エグルアイの層用チャンネル",
    });
    try {
      await channel.lockPermissions();
      await setLayerChannel(stateClient, layer, channel.id, "layer-channel:" + guild.id + ":" + layer);
    } catch (error) {
      await channel.delete("層チャンネル設定を保存できなかったため削除").catch(() => {});
      throw error;
    }
    await channel.send("このチャンネル内の各部屋はプライベートスレッドで作成されます。部屋を訪問していない人にはスレッドの内容を見せません。");
    return { channel, layer, created: true, renamed: false };
  });
}

function roomPanel(room, state) {
  const doors = room.doors || [];
  const buttons = doors.slice(0, 3).map((door, index) => {
    const price = door.price === "" || door.price == null ? null : Number(door.price);
    const closed = ["閉鎖", "closed"].includes(door.status);
    const priceLabel = Number.isFinite(price) ? " · " + price + "万円" : " · 値段未設定";
    return new ButtonBuilder()
      .setCustomId("er:door:" + (index + 1))
      .setLabel((index + 1) + "番の扉" + priceLabel)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(closed);
  });
  const depth = Number(room.depth);
  buttons.push(new ButtonBuilder().setCustomId("er:return").setLabel("入口へ帰還")
    .setStyle(ButtonStyle.Secondary).setDisabled(!(depth > 0 && depth % 5 === 0)));
  const components = [
    new ActionRowBuilder().addComponents(buttons),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("er:shop:buy").setLabel("商品を買う").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("er:shop:sell").setLabel("身体を売る").setStyle(ButtonStyle.Danger),
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("er:room:take").setLabel("部屋の品を拾う").setStyle(ButtonStyle.Secondary)
        .setDisabled(!(state.items || []).some((item) => item.roomId === room.id && item.location === "room" && !item.voided && !item.archived)),
    ),
  ];
  const keeper = (state.keepers || []).find((item) => item.roomId === room.id && !item.voided);
  const description = String(room.description || "").slice(0, 950);
  const text = [
    "部屋: **" + (room.name || "名称未設定") + "** · 深度 " + (room.depth ?? "未設定"),
    "部屋識別コード（運営用）: `" + (room.code || room.id) + "`",
    description,
    "下の扉ボタンから進めます。ボタンは部屋の参加者に表示され、操作結果もこのスレッドに共有されます。",
    keeper ? "売買所 — 店員: **" + (keeper.name || "店員") + "**。商品購入・身体部位売却は下のボタンから行えます。価格交渉を希望するときは店員に話しかけてください。" : "",
  ].filter(Boolean).join("\n").slice(0, 1950);
  return { content: text, components, allowedMentions: { parse: [] } };
}

async function ensureRoomPanel(thread, room, state, stateClient) {
  const payload = roomPanel(room, state);
  let panel = room.discordControlMessageId
    ? await thread.messages.fetch(room.discordControlMessageId).catch(() => null)
    : null;
  if (panel) await panel.edit(payload);
  else panel = await thread.send(payload);
  await stateClient.transact("room-control-panel:" + room.id + ":" + panel.id, (draft) => {
    const target = (draft.rooms || []).find((item) => item.id === room.id && !item.voided);
    if (!target || target.discordControlMessageId === panel.id) return { changed: false, value: { messageId: panel.id } };
    target.discordControlMessageId = panel.id;
    return { changed: true, value: { messageId: panel.id } };
  });
}

export async function ensureRoomThread({ guild, roomId, explorerId, userId, stateClient, config }) {
  let state = await stateClient.read();
  let room = (state.rooms || []).find((item) => item.id === roomId && !item.voided && !item.archived);
  if (!room) throw new Error("部屋が見つかりません。");
  const oldThread = room.discordThreadId ? await guild.channels.fetch(room.discordThreadId).catch(() => null) : null;
  if (oldThread?.isThread()) {
    if (oldThread.archived) await oldThread.setArchived(false).catch(() => {});
    if (userId) {
      await oldThread.members.add(userId).catch((error) => { throw new Error("訪問者をプライベートスレッドに招待できません: " + error.message); });
    }
    await inviteCurrentOperators(guild, oldThread, state, config);
    await ensureRoomPanel(oldThread, room, state, stateClient);
    if (explorerId && !room.visitorIds?.includes(explorerId)) {
      await stateClient.transact("room-visit:" + room.id + ":" + explorerId, (draft) => {
        const target = (draft.rooms || []).find((item) => item.id === roomId);
        if (!target) return { changed: false, value: {} };
        target.visitorIds = [...new Set([...(target.visitorIds || []), explorerId])];
        return { changed: true, value: { threadId: oldThread.id } };
      });
      if (userId) await oldThread.send("<@" + userId + "> さんがこの部屋に到着しました。").catch(() => {});
    }
    return oldThread;
  }

  const parent = await layerChannel(guild, room, state, stateClient, config);
  const thread = await parent.channel.threads.create({
    name: (room.name || "部屋 " + (room.depth ?? "")).slice(0, 95),
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: 1440,
    reason: "エグルアイの部屋スレッド",
  });
  const visitors = new Set(room.visitorIds || []);
  if (explorerId) visitors.add(explorerId);
  const explorers = (state.explorers || []).filter((x) => visitors.has(x.id));
  for (const explorer of explorers) {
    await thread.members.add(explorer.discordUserId).catch((error) => {
      throw new Error("探索者をプライベートスレッドに招待できません: " + error.message);
    });
  }
  await inviteCurrentOperators(guild, thread, state, config);
  // Thread IDs change when a deleted Discord thread is recreated. Include the
  // new ID in the receipt key so the idempotency guard does not suppress that update.
  const saved = await stateClient.transact("room-thread:" + room.id + ":" + thread.id, (draft) => {
    const target = (draft.rooms || []).find((item) => item.id === roomId && !item.voided);
    if (!target) return { changed: false, value: { error: "部屋が保存中に消えました。" } };
    target.discordThreadId = thread.id;
    target.discordParentChannelId = parent.channel.id;
    target.discordLayerName = parent.layer;
    target.visitorIds = [...new Set([...(target.visitorIds || []), ...visitors])];
    target.updatedAt = new Date().toISOString();
    return { changed: true, value: { threadId: thread.id } };
  });
  const persistedRoom = saved.state?.rooms?.find((item) => item.id === roomId && !item.voided);
  if (saved.value?.error || persistedRoom?.discordThreadId !== thread.id) {
    await thread.delete("部屋スレッドを状態に保存できなかったため削除").catch(() => {});
    throw new Error(saved.value?.error || "新しい部屋スレッドIDを保存できませんでした。/statusを再実行するか運営へお知らせください。");
  }
  state = await stateClient.read();
  room = (state.rooms || []).find((item) => item.id === roomId && !item.voided && !item.archived) || room;
  await ensureRoomPanel(thread, room, state, stateClient);
  if (userId) await thread.send({ content: "<@" + userId + "> さんがこの部屋に到着しました。", allowedMentions: { users: [userId] } });
  return thread;
}

export async function rebuildRoomThread({ guild, roomId, stateClient, config }) {
  let state = await stateClient.read();
  let room = (state.rooms || []).find((item) => item.id === roomId && !item.voided && !item.archived);
  if (!room) throw new Error("有効な部屋記録が見つかりません。");
  const parent = await layerChannel(guild, room, state, stateClient, config);
  const oldThread = room.discordThreadId ? await guild.channels.fetch(room.discordThreadId).catch(() => null) : null;
  const validPrivateThread = oldThread?.type === ChannelType.PrivateThread;
  const warnings = [];
  const invitedUsers = new Set();
  const visitIds = new Set(room.visitorIds || []);
  if (oldThread?.members) {
    await oldThread.members.fetch().catch(() => null);
    for (const member of oldThread.members.cache.values()) {
      if (member.id !== guild.members.me?.id) invitedUsers.add(member.id);
    }
  }
  for (const explorer of state.explorers || []) {
    if (visitIds.has(explorer.id) || explorer.locationId === room.id) invitedUsers.add(explorer.discordUserId);
  }

  if (validPrivateThread && oldThread.parentId === parent.channel.id) {
    if (room.name && oldThread.name !== room.name) {
      await oldThread.setName(String(room.name).slice(0, 95), "部屋記録の名称に同期").catch((error) => warnings.push("スレッド名を部屋名に同期できません: " + error.message));
    }
    for (const userId of invitedUsers) {
      if (!userId) continue;
      await oldThread.members.add(userId).catch((error) => warnings.push("訪問者 " + userId + " を追加できません: " + error.message));
    }
    await inviteCurrentOperators(guild, oldThread, state, config);
    await ensureRoomPanel(oldThread, room, state, stateClient);
    return { thread: oldThread, rebuilt: false, channelCreated: parent.created === true, channelRenamed: parent.renamed === true, warning: warnings.join(" / ") };
  }

  const archiveDuration = [60, 1440, 4320, 10080].includes(oldThread?.autoArchiveDuration) ? oldThread.autoArchiveDuration : 1440;
  const thread = await parent.channel.threads.create({
    name: String(room.name || oldThread?.name || "部屋 " + (room.depth ?? "")).slice(0, 95),
    type: ChannelType.PrivateThread,
    invitable: false,
    autoArchiveDuration: archiveDuration,
    ...(Number.isInteger(oldThread?.rateLimitPerUser) ? { rateLimitPerUser: oldThread.rateLimitPerUser } : {}),
    reason: "部屋スレッドを正しい階層チャンネルに再配置",
  });
  for (const userId of invitedUsers) {
    if (!userId) continue;
    await thread.members.add(userId).catch((error) => warnings.push("訪問者 " + userId + " を新しいスレッドへ追加できません: " + error.message));
  }
  await inviteCurrentOperators(guild, thread, state, config);

  const saved = await stateClient.transact("room-rebuild:" + room.id + ":" + thread.id, (draft) => {
    const target = (draft.rooms || []).find((item) => item.id === roomId && !item.voided && !item.archived);
    if (!target) return { changed: false, value: { error: "再配置中に部屋記録が見つからなくなりました。" } };
    target.discordThreadId = thread.id;
    target.discordParentChannelId = parent.channel.id;
    target.discordLayerName = parent.layer;
    target.discordControlMessageId = "";
    target.updatedAt = new Date().toISOString();
    return { changed: true, value: { threadId: thread.id } };
  });
  if (saved.value?.error || saved.state?.rooms?.find((item) => item.id === roomId)?.discordThreadId !== thread.id) {
    await thread.delete("部屋再配置の記録に失敗したため削除").catch(() => {});
    throw new Error(saved.value?.error || "新しいスレッドIDを保存できませんでした。");
  }
  state = await stateClient.read();
  room = (state.rooms || []).find((item) => item.id === roomId && !item.voided && !item.archived) || room;
  await ensureRoomPanel(thread, room, state, stateClient);

  if (oldThread && oldThread.id !== thread.id) {
    await oldThread.send({ content: "この部屋は運営操作で正しい階層チャンネルへ再配置されました。現在の部屋スレッド: " + thread.toString() + "\nこのスレッドの過去ログは閲覧用に残しています。", allowedMentions: { parse: [] } }).catch(() => {});
    await oldThread.setLocked(true, "部屋スレッド再配置。旧ログを閲覧用に保管。").catch((error) => warnings.push("旧スレッドをロックできません: " + error.message));
    await oldThread.setArchived(true, "部屋スレッド再配置。旧ログを閲覧用に保管。").catch((error) => warnings.push("旧スレッドをアーカイブできません: " + error.message));
  }
  return { thread, rebuilt: true, channelCreated: parent.created === true, channelRenamed: parent.renamed === true, warning: warnings.join(" / ") };
}

export async function inviteExplorerToRoom({ guild, room, explorer, stateClient }) {
  if (!room.discordThreadId) return null;
  const thread = await guild.channels.fetch(room.discordThreadId).catch(() => null);
  if (!thread?.isThread()) return null;
  await thread.members.add(explorer.discordUserId);
  await stateClient.transact("room-visit:" + room.id + ":" + explorer.id + ":" + randomUUID(), (draft) => {
    const target = (draft.rooms || []).find((item) => item.id === room.id);
    if (!target) return { changed: false, value: {} };
    target.visitorIds = [...new Set([...(target.visitorIds || []), explorer.id])];
    return { changed: true, value: { threadId: thread.id } };
  });
  return thread;
}

