import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ChannelType, MessageFlags } from "discord.js";

const logs = await mkdtemp(join(tmpdir(), "egrui-guide-"));
process.env.EGRUI_LOG_DIR = logs;
after(() => rm(logs, { recursive: true, force: true }));
const { handleCommand, handleModal } = await import("../src/commands.js");
const { processRoomMessage } = await import("../src/play.js");
const { loadRulebooks } = await import("../src/ai.js");
await loadRulebooks({ playerPath: new URL("../README.md", import.meta.url) });

function fixture(t) {
  const state = {
    rooms: [{ id: "start", isInitial: true, name: "始まりの部屋", description: "古い石壁", doors: [],
      discordThreadId: "entry", discordControlMessageId: "old-panel", visitorIds: ["past"] }],
    explorers: [], keepers: [], items: [], events: [], operatorSettings: [],
  };
  const db = {
    read: async () => structuredClone(state),
    transact: async (id, fn) => {
      const draft = structuredClone(state);
      const result = fn(draft);
      if (result.changed) Object.assign(state, draft);
      return { value: result.value, state: structuredClone(state) };
    },
  };
  const config = { explorerCategoryId: "characters", operatorRoleIds: [], aiProviders: { default: "local" },
    localAiModel: "test", localAiBaseUrl: "http://test.invalid", aiTimeoutMs: 60000 };
  const rooms = [], channels = new Map(), personal = [], followups = [], prompts = [], invites = [];
  const client = { user: { id: "99" } };
  const guild = { id: "10", client, members: { fetch: async (id) => ({ user: { id } }) }, channels: {
    fetch: async (id) => channels.get(id),
    create: async ({ permissionOverwrites }) => {
      const cache = new Map(permissionOverwrites.map(({ id, allow, deny }) => [id, { id, allow: new Set(allow), deny: new Set(deny) }]));
      cache.some = (fn) => [...cache.values()].some(fn);
      const id = "private-" + channels.size;
      const channel = { id, type: ChannelType.GuildText, permissionOverwrites: { cache },
        send: async (payload) => personal.push({ id, payload }) };
      channels.set(id, channel);
      return channel;
    },
  } };
  const panel = { id: "old-panel", author: client.user, components: [{}], edit: async (payload) => Object.assign(panel, payload) };
  for (const id of ["entry", "next"]) channels.set(id, {
    id, guild, client, type: ChannelType.PrivateThread, members: { add: async (uid) => invites.push([id, uid]) },
    messages: { fetch: async () => panel }, sendTyping: async () => {},
    send: async (p) => { rooms.push(p.content); return { id: "new-panel" }; },
  });
  let seq = 0;
  const interaction = (uid, commandName) => ({
    id: String(++seq), guild, client, user: { id: uid }, commandName, isModalSubmit: () => true,
    customId: "er:submit:" + uid + ":" + uid, fields: { getTextInputValue: (k) => k === "name" ? "同名" : "" },
    deferReply: async () => {}, editReply: async () => {}, followUp: async (p) => followups.push(p),
  });
  const f = {
    state, channels, personal, rooms, followups, prompts, invites, panel,
    register: (uid) => handleModal(interaction(uid), db, config),
    status: (uid) => handleCommand(interaction(uid, "status"), db, config),
    act: (uid, thread, text) => processRoomMessage({
      id: String(++seq), client, guild, channel: channels.get(thread), author: { id: uid },
      content: "<@99> " + text, reply: async (p) => rooms.push(p.content),
    }, db, config),
    respond: (data) => ({ reply: data.room.base + " " + data.room.doors[0].price + "万円" }),
    guides: () => personal.filter((x) => x.payload.content),
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "http://test.invalid/chat/completions");
    const input = JSON.parse(opts.body).messages.at(-1).content;
    const data = JSON.parse(input.split("\n").at(-1));
    prompts.push(data);
    const content = JSON.stringify(await f.respond(data));
    return Response.json({ choices: [{ message: { content } }] });
  });
  return f;
}

test("existing entrance: two explorers get separate guides and share one shop and thread", async (t) => {
  const f = fixture(t);
  await f.register("21");
  await f.register("22");
  assert.equal(f.state.keepers.length, 1);
  assert.equal(f.state.items.length, 3);
  assert.equal(f.state.rooms.length, 1);
  assert.equal(f.state.rooms[0].visitorIds.length, 3);
  assert.deepEqual(f.invites, [["entry", "21"], ["entry", "22"]]);
  assert.deepEqual(f.panel.components, []);
  assert.equal(f.guides().length, 2);
  assert.equal(f.prompts.length, 2);
  assert.equal(f.prompts[1].room.keeper.goods.length, 3);
  for (const [i, guide] of f.guides().entries()) {
    assert.equal(guide.id, f.state.explorers[1 - i].privateChannelId);
    assert.match(guide.payload.content, /深度 0.*古い石壁/s);
  }
  assert.doesNotMatch(f.rooms.join(" "), /古い石壁|万円/);
  await f.status("21");
  assert.equal(f.followups.length, 0);
});

test("failed panel edit does not block narration, legacy status recovery is private and once only", async (t) => {
  const f = fixture(t);
  f.panel.edit = async () => { throw Error("cannot edit"); };
  await f.register("21");
  assert.equal(f.guides().length, 1);
  delete f.state.explorers[0].lastRoomGuide;
  delete f.state.explorers[0].arrivalId;
  f.state.rooms[0].doors = [{ price: 31, destinationId: "linked" }];
  f.state.keepers = [];
  f.state.items = [];
  await f.status("21");
  await f.status("21");
  assert.equal(f.state.rooms[0].doors[0].price, 31);
  assert.equal(f.state.rooms[0].doors[0].destinationId, "linked");
  assert.equal(f.state.rooms[0].doors.length, 3);
  assert.equal(f.state.keepers.length, 1);
  assert.equal(f.followups.length, 1);
  assert.equal(f.followups[0].flags, MessageFlags.Ephemeral);
  assert.match(f.followups[0].content, /古い石壁/);
});

test("new price while writing: discard old text and deliver only the current view", async (t) => {
  const f = fixture(t);
  f.respond = (data) => {
    if (f.prompts.length === 1) f.state.rooms[0].doors[0].price = 99999;
    return { reply: data.room.doors[0].price + "万円" };
  };
  await f.register("21");
  assert.equal(f.prompts.length, 2);
  assert.equal(f.guides().length, 1);
  assert.match(f.guides()[0].payload.content, /99999万円/);
});

test("linked room and return both deliver fresh private descriptions, without generating rooms", async (t) => {
  const f = fixture(t);
  await f.register("21");
  f.state.rooms[0].doors[0] = { destinationId: "r5", price: 1 };
  f.state.rooms.push({ id: "r5", name: "旧室", description: "窓辺", depth: 5, discordThreadId: "next", doors: [] });
  let action = "open";
  const narrate = f.respond;
  f.respond = (data) => data.actor ? { action, allowed: true, door: 1 } : narrate(data);
  await f.act("21", "entry", "1番の扉を開ける");
  assert.equal(f.state.explorers[0].locationId, "r5");
  action = "return";
  await f.act("21", "next", "帰還する");
  assert.equal(f.state.explorers[0].locationId, "start");
  assert.equal(f.state.explorers[0].money, 9);
  assert.equal(f.state.rooms.length, 2);
  assert.equal(f.guides().length, 3);
  assert.match(f.guides()[1].payload.content, /窓辺/);
  assert.match(f.guides()[2].payload.content, /古い石壁/);
  assert.doesNotMatch(f.rooms.join(" "), /古い石壁|窓辺/);
});

test("AI failure: intact explorer gets basic guide, impaired explorer receives no visual fallback", async (t) => {
  const f = fixture(t);
  f.respond = () => { throw Error("offline"); };
  await f.register("21");
  assert.match(f.guides()[0].payload.content, /簡易案内.*古い石壁.*3番の扉.*売買所/s);
  f.state.explorers[0].missingParts = ["両目"];
  delete f.state.explorers[0].lastRoomGuide;
  await f.status("21");
  assert.equal(f.followups.length, 1);
  assert.doesNotMatch(f.followups[0].content, /古い石壁|万円|扉|売買所/);
  assert.equal(f.prompts.at(-1).room.doors, undefined);
  assert.equal(f.state.botHandoffs.length, 2);
});

test("unsafe personal channel: no public fallback, status recovers via private follow-up", async (t) => {
  const f = fixture(t);
  const narrate = f.respond;
  f.respond = (data) => {
    f.channels.get(f.state.explorers[0].privateChannelId).permissionOverwrites.cache.delete("10");
    return narrate(data);
  };
  await f.register("21");
  assert.equal(f.guides().length, 0);
  assert.equal(f.state.explorers[0].lastRoomGuide, undefined);
  assert.equal(f.state.botHandoffs.length, 1);
  await f.status("21");
  assert.equal(f.followups[0].flags, MessageFlags.Ephemeral);
  assert.match(f.followups[0].content, /古い石壁/);
  assert.doesNotMatch(f.rooms.join(" "), /古い石壁/);
});
