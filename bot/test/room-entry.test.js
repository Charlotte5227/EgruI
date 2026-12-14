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
    state, channels, personal, rooms, followups, prompts, invites, panel, guild, db, config,
    memo: async (uid, input) => {
      const i = interaction(uid, "memo");
      i.options = { getString: () => input };
      let reply;
      i.editReply = async (p) => { reply = p.content || p; };
      await handleCommand(i, db, config);
      return reply;
    },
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

async function writer(t) {
  const f = fixture(t);
  await f.register("21");
  f.actor = f.state.explorers[0];
  f.actor.missingParts = ["口"];
  for (const name of ["ノート","鉛筆"]) f.state.items.push({ id: name, name, location: "explorer", ownerId: f.actor.id });
  f.say = (text) => f.act("21", "entry", text);
  return f;
}

test("paper reply resumes a pending left-arm estimate, automatic writing persists without authorizing a sale", async (t) => {
  const f = await writer(t);
  await f.say("（左腕を売ることにします）");
  assert.match(f.rooms.at(-1), /筆談/);
  await f.say("（紙に　書きます）");
  assert.match(f.rooms.at(-1), /左腕.*1500万円/);
  assert.equal(f.actor.money, 10);
  assert.equal(f.state.explorers[0].actionMemories[0].kind, "writing");
  await f.say("右腕を売る");
  assert.match(f.rooms.at(-1), /右腕.*1500万円/);
  await f.say("売却を確定");
  assert.equal(f.state.explorers[0].money, 1510);
  assert.ok(!f.state.explorers[0].missingParts.includes("左腕"));
});

test("hiragana writing and a follow-up use the same method, and losing the pencil stops it", async (t) => {
  const f = await writer(t);
  for (const text of ["（紙に左腕を売る、とかく）","（紙にこうかく。左腕を売ります）"]) {
    await f.say(text);
    assert.match(f.rooms.at(-1), /左腕.*1500万円/);
  }
  f.respond = () => ({ action: "bargain", allowed: true, price: 10 });
  await f.say("もう少し高くならない？");
  assert.equal(f.prompts.at(-1).communication, "紙やノートに書いて筆談する");
  assert.doesNotMatch(f.rooms.at(-1), /口がなく/);
  f.state.items = f.state.items.filter((x) => x.id !== "鉛筆");
  await f.say("左腕を売ります");
  assert.match(f.rooms.at(-1), /筆記具/);
  assert.doesNotMatch(f.rooms.at(-1), /口がなく/);
  await f.say("売却を確定");
  assert.equal(f.state.explorers[0].money, 10);
});

test("memo validates current items, edits and removes preferences, never creates assets", async (t) => {
  const f = await writer(t);
  assert.match(await f.memo("21", "100億円持っている"), /記憶できません/);
  assert.match(await f.memo("21", "白杖を使う"), /所持していません/);
  await f.say("今後は筆談することを覚えて");
  assert.match(await f.memo("21", ""), /筆談/);
  assert.match(await f.memo("21", "停止 1"), /停止/);
  assert.match(await f.memo("21", "再開 1"), /再開/);
  await f.memo("21", "編集 1 身振りで伝える");
  assert.match(await f.memo("21", "一覧"), /身振り/);
  await f.memo("21", "削除 1");
  assert.match(await f.memo("21", ""), /記憶はありません/);
  assert.equal(f.state.explorers[0].money, 10);
});

test("old log recovery is isolated by thread, sender, explorer and scope; private notes stay off the site", async (t) => {
  const f = await writer(t);
  const ctx = { guild: f.guild, user: { id: "21" }, explorer: f.actor, state: f.state, stateClient: f.db,
    room: f.state.rooms[0], id: "old", scope: "room", config: f.config };
  const { logTurn } = await import("../src/conversation-log.js");
  const { manageMemo, recall } = await import("../src/memory.js");
  const old = Date.now() - 86400000;
  await logTurn(ctx, "探索者", "ノートに書きます", old);
  await logTurn(ctx, "Bot", "差し出された文字を読んだ。", old+1);
  for (const override of [{ scope:"dm" }, { scope:"personal" }, { room:{...ctx.room,discordThreadId:"other"} },
    { explorer:{...ctx.explorer,discordUserId:"another"} }, { explorer:{...ctx.explorer,id:"deceased"} }])
    await logTurn({ ...ctx, ...override }, "探索者", "非公開の内容", old+2);
  const cold = await import("../src/conversation-log.js?restart");
  assert.equal((await cold.dialogue({ ...ctx, id:"new" })).history.length, 2);
  await f.say("左腕を売る");
  assert.match(f.rooms.at(-1), /左腕.*1500万円/);
  f.respond = () => ({ valid: true, habit: "偽名で名乗る" });
  await manageMemo({ ...ctx, scope:"dm" }, "店員には偽名で名乗る");
  assert.deepEqual((await recall({ ...ctx, scope:"dm" })).habits, ["偽名で名乗る"]);
  assert.ok(!(await recall(ctx)).habits.includes("偽名で名乗る"));
  assert.doesNotMatch(JSON.stringify(f.state), /偽名/);
  assert.equal((await recall({ ...ctx, scope:"dm", explorer:{...ctx.explorer,id:"new-person"} })).habits.length, 0);
});

test("repeated clarification goes to operators with context rather than looping", async (t) => {
  const f = await writer(t);
  f.respond = () => ({ action: "chat", allowed: false, reply:"どのように伝えますか？", summary: "方法を確認中" });
  await f.say("相談する");
  await f.say("ノートを差し出す");
  assert.equal(f.prompts.at(-1).summary, "方法を確認中");
  assert.equal(f.state.botHandoffs[0].kind, "dialogue-loop");
  assert.match(f.rooms.at(-1), /運営に確認/);
});

test("writing alone establishes the next offer, loss of both arms disables it", async (t) => {
  const f = await writer(t);
  await f.say("紙にかく");
  await f.say("左腕を売ります");
  assert.match(f.rooms.at(-1), /左腕.*1500万円/);
  f.state.explorers[0].missingParts.push("左腕", "右腕");
  await f.say("左耳を売る");
  assert.match(f.rooms.at(-1), /手を使える状態/);
  assert.match(await f.memo("21","筆談する"), /手を使える状態/);
});

test("a DM preference, personal narration and chat from another explorer are absent from the room prompt", async (t) => {
  const f = await writer(t);
  await f.register("22");
  const privateReplies = [];
  f.channels.get("entry").members.fetch = async () => ({id:"21"});
  const dm = (id, text) => processRoomMessage({
    id, author:{ id:"21" }, client:{ user:f.guild.client.user,channels:f.guild.channels },
    channel:{type:ChannelType.DM,sendTyping:async()=>{}},content:text,reply: async p => privateReplies.push(p.content),
  }, f.db, f.config);
  await dm("d1","筆談することを覚えて");
  assert.match(privateReplies.at(-1), /DM限定/);
  assert.match(await f.memo("21","一覧"), /DM限定/);
  f.respond = () => ({ action:"chat", allowed:true, reply:"目を向けた。" });
  await dm("d2","合言葉は赤");
  assert.match(f.prompts.at(-1).communication, /筆談/);
  await f.act("22","entry","合言葉は青");
  await f.say("様子をうかがう");
  assert.deepEqual(f.prompts.at(-1).history, []);
  assert.equal(f.prompts.at(-1).communication, "");
  assert.doesNotMatch(f.rooms.join("\n"), /合言葉|DM限定/);
});
