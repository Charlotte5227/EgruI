import test from "node:test";
import assert from "node:assert/strict";
import { ChannelType, PermissionFlagsBits } from "discord.js";
import { restoreRevivedExplorerChannel } from "../src/discord-world.js";
import { trade } from "../src/shop.js";

function setupTrade(adminExplorer) {
  const explorer = { id: "e", name: "探索者", adminExplorer, money: 10, missingParts: [] };
  const room = { id: "room", discordThreadId: "thread" };
  const replies = [];
  const state = { explorers: [explorer], rooms: [room], keepers: [{ id: "keeper", roomId: room.id }], items: [] };
  const ctx = {
    guild: { id: "guild" }, user: { id: "user" }, explorer, room, state, scope: "room",
    reply: async (message) => { replies.push(message); },
    commit: async (apply) => ({ ...apply(state, explorer, room), state }),
    bury: async () => {},
  };
  return { ctx, replies, explorer };
}

test("現人神と通常の探索者では心臓を売った結果が異なる", async () => {
  for (const admin of [true, false]) {
    const { ctx, replies, explorer } = setupTrade(admin);
    await trade(ctx, { action: "sell", target: "心臓" });
    assert.equal(replies[0].includes("確定すると死亡"), !admin);
    ctx.text = "売却を確定";
    await trade(ctx, { action: "confirm" });
    assert.deepEqual(explorer.missingParts, ["心臓"]);
    assert.equal(explorer.status === "死亡", !admin);
    assert.equal(explorer.money, admin ? 5010 : 0);
  }
});

test("現人神を解除したら特例の売買見積もりを確定できない", async () => {
  const { ctx, replies, explorer } = setupTrade(true);
  await trade(ctx, { action: "sell", target: "心臓" });
  explorer.adminExplorer = false;
  ctx.text = "売却を確定";
  await trade(ctx, { action: "confirm" });
  assert.match(replies.at(-1), /現人神の設定が変わりました/);
  assert.deepEqual(explorer.missingParts, []);
  assert.equal(explorer.money, 10);
});

test("復活した探索者のチャンネルは閲覧権限を保ったまま移動する", async () => {
  const moves = [];
  const channel = {
    type: ChannelType.GuildText, parentId: "graveyard",
    permissionOverwrites: { cache: new Map([
      ["guild", { deny: new Set([PermissionFlagsBits.ViewChannel]) }],
      ["user", { allow: new Set([PermissionFlagsBits.ViewChannel]) }],
    ]) },
    setParent: async (parentId, options) => { moves.push({ parentId, options }); channel.parentId = parentId; },
  };
  const guild = { id: "guild", channels: { fetch: async (id) => id === "channel" ? channel : { type: ChannelType.GuildCategory } } };
  const request = {
    guild, explorer: { privateChannelId: "channel", discordUserId: "user" }, state: {},
    config: { graveyardCategoryId: "graveyard", explorerCategoryId: "explorers" },
  };
  await restoreRevivedExplorerChannel(request);
  await restoreRevivedExplorerChannel(request);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].parentId, "explorers");
  assert.equal(moves[0].options.lockPermissions, false);
  channel.parentId = "graveyard";
  channel.permissionOverwrites.cache.delete("user");
  await assert.rejects(restoreRevivedExplorerChannel(request), /閲覧権限を確認できません/);
  assert.equal(moves.length, 1);
});
