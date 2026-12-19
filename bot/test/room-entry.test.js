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
  const guild = { id: "10", client, roles:{fetch:async()=>null}, members: { fetch: async (id) => ({ user: { id } }) }, channels: {
    fetch: async (id) => channels.get(id),
    create: async ({ permissionOverwrites, name, parent }) => {
      if (!permissionOverwrites) {
        const channel = { id: name === "イベント" ? "events" : "layer-" + name, parentId: parent, name, type: ChannelType.GuildText,
          lockPermissions: async () => {}, send: async () => {}, threads: { create: async options => {
            assert.equal(options.type, ChannelType.PrivateThread);
            assert.equal(options.invitable, false);
            const id = "event-" + channels.size;
            const thread = { ...channels.get("entry"), id, parentId: channel.id,
              members: { add: async uid => invites.push([id, uid]) } };
            channels.set(id, thread);
            return thread;
          } } };
        channels.set(channel.id, channel);
        return channel;
      }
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
    state, channels, personal, rooms, followups, prompts, invites, panel, guild, db, config, inputs:[], interaction,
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
    guides: () => personal.filter((x) => x.payload.content?.startsWith("**深度")),
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "http://test.invalid/chat/completions");
    const input = JSON.parse(opts.body).messages.at(-1).content;
    f.inputs.push(input);
    const data = input.includes("イベント候補: ") ? { generate:true,input } : JSON.parse(input.split("\n").at(-1));
    prompts.push(data);
    const content = JSON.stringify(await f.respond(data));
    return Response.json({ choices: [{ message: { content } }] });
  });
  return f;
}

test("operators can reconnect an existing private event thread after a failed save without replaying the door or event", async t => {
  const f = fixture(t), threadId = "123456789012345678";
  f.config.operatorRoleIds = ["operator"];
  f.state.operatorSettings.push({id:"global",layerChannels:{"イベント":"events"}});
  const run = {templateId:"bell",sourceId:"start",doorNumber:1,destinationId:"dest",turns:[{action:"鐘を調べる"}],rewardKeys:["鈴"]};
  const room = {id:"r",code:"E-10",eventRun:run,name:"イベント・鐘",visitorIds:["earlier"]};
  f.state.rooms.push(room,{...room,id:"other",code:"E-11"});
  f.state.explorers.push({id:"a",discordUserId:"21",locationId:"r",money:9,status:"探索中"});
  const thread = {...f.channels.get("entry"),id:threadId,guildId:f.guild.id,ownerId:f.guild.client.user.id,
    name:room.name,parentId:"events",toString:()=>"<#"+threadId+">",
    members:{fetch:async()=>new Map([["21",{}]]),add:async uid=>f.invites.push(uid)}};
  f.channels.set(threadId,thread);
  const channelCount = f.channels.size;
  const link = async code => {
    const i = f.interaction("staff","operator");
    Object.assign(i,{customId:"er:operator:modal:room-link",channelId:threadId,member:{roles:["operator"]}});
    i.fields.getTextInputValue = key => key==="room_id" ? code : "ここ";
    let answer;
    i.editReply = async text => {answer=text};
    await handleModal(i,f.db,f.config);
    return answer;
  };
  assert.match(await link("E-11"),/滞在中の探索者/);
  thread.type=ChannelType.PublicThread;
  assert.match(await link("E-10"),/プライベートスレッド/);
  thread.type=ChannelType.PrivateThread;
  assert.match(await link("E-10"),/既存のスレッドに接続/);
  assert.match(await link("E-10"),/既存のスレッドに接続/);
  assert.match(await link("E-11"),/別の部屋に接続/);
  const saved=f.state.rooms.find(r=>r.id==="r");
  assert.equal(saved.discordThreadId,threadId);
  assert.equal(saved.discordParentChannelId,"events");
  assert.deepEqual(saved.visitorIds,["earlier","a"]);
  assert.deepEqual(saved.eventRun,run);
  assert.equal(f.state.explorers[0].money,9);
  assert.equal(f.state.explorers[0].locationId,"r");
  assert.equal(f.channels.size,channelCount);
});

test("new private room threads ping the configured operator role once after saving, including quiet arrivals and rebuilds", async t => {
  const { ensureRoomThread, rebuildRoomThread } = await import("../src/discord-world.js");
  const f = fixture(t);
  const layer = "第2層";
  f.config.layerCategoryId = "layers";
  f.config.operatorRoleIds = ["42"];
  f.state.operatorSettings.push({id:"global", operatorRoleId:"43"});
  f.state.rooms.push({id:"a", name:"窓辺", depth:2}, {id:"b", name:"中庭", depth:2});
  const notices = [];
  const send = f.channels.get("entry").send;
  f.channels.get("entry").send = async function(payload) {
    if (payload.allowedMentions?.roles?.length) {
      assert.equal(this.type, ChannelType.PrivateThread);
      assert.ok(f.state.rooms.some(room => room.discordThreadId === this.id));
      notices.push([this.id, payload]);
    }
    return send(payload);
  };
  const params = {guild:f.guild, stateClient:f.db, config:f.config, roomId:"a", quiet:true};
  const first = await ensureRoomThread(params);
  assert.equal(f.channels.get(first.parentId).name, layer);
  await ensureRoomThread(params);
  delete f.state.operatorSettings[0].operatorRoleId;
  const {thread:second} = await rebuildRoomThread({...params, roomId:"b"});
  assert.equal(second.parentId, first.parentId);
  assert.deepEqual(notices.map(([id,p]) => [id,p.allowedMentions]), [
    [first.id,{parse:[], roles:["43"]}], [second.id,{parse:[], roles:["42"]}],
  ]);
  assert.match(notices[0][1].content, /<@&43>/);
  assert.match(notices[1][1].content, /<@&42>/);
});

test("room creation combines arrival and operator mentions without pinging the same recipient twice", async t => {
  const { ensureRoomThread } = await import("../src/discord-world.js");
  const f = fixture(t);
  f.config.layerCategoryId = "layers";
  f.config.operatorRoleIds = ["43"];
  const operator = { id:"21", roles:{cache:new Map([["43", {}]])} };
  // The arriving operator is missing from the role cache on a cold start.
  const others = new Map([["31",{id:"31"}],["32",{id:"32"}]]);
  f.guild.roles.fetch = async () => ({members:others});
  f.guild.members.fetch = async id => id===operator.id ? operator : {id,roles:{cache:new Map()}};
  const notices = [];
  const send = f.channels.get("entry").send;
  f.channels.get("entry").send = async function(payload) {
    if (payload.content.includes("<@")) {
      notices.push(payload);
      // Discord admitted one observer through the role mention, but another still needs an invite.
      this.members.fetch = async () => new Map([["31",{id:"31"}]]);
    }
    return send(payload);
  };
  const enter = async (id, quiet = false) => {
    f.state.rooms.push({id, name:"中庭", depth:2});
    f.state.explorers.push({id,discordUserId:id});
    return ensureRoomThread({guild:f.guild,stateClient:f.db,config:f.config,roomId:id,explorerId:id,userId:id,quiet});
  };
  const first = await enter("21");
  assert.equal(notices.length,1);
  assert.deepEqual(notices[0].allowedMentions,{parse:[],roles:["43"]});
  assert.match(notices[0].content, /<@21> さんがこの部屋に到着/);
  assert.deepEqual(f.invites.filter(([id])=>id===first.id), [[first.id,"21"],[first.id,"32"]]);
  await enter("22");
  assert.equal(notices.length,2);
  assert.deepEqual(notices[1].allowedMentions,{parse:[],roles:["43"],users:["22"]});
  await enter("23", true);
  assert.equal(notices.length,3);
  assert.doesNotMatch(notices[2].content, /<@23>|到着/);
  f.config.operatorRoleIds=[];
  await enter("24");
  assert.equal(notices.length,4);
  assert.deepEqual(notices[3].allowedMentions,{users:["24"]});
});

test("a blank ticket pays for one chosen door only on a successful crossing", async t => {
  const f=fixture(t); await f.register("21");
  const actor=()=>f.state.explorers[0], item=()=>f.state.items.find(i=>i.id==="ticket");
  actor().money=0;
  f.state.rooms[0].doors=[1,2,3].map(n=>({price:500,status:n===3?"閉鎖":"未開封",destinationId:"dst"}));
  f.state.rooms.push({id:"dst",depth:1,name:"庭",description:"庭",discordThreadId:"next",doors:[{price:1}]});
  f.state.items.push({id:"ticket",name:"白紙の切符",ownerId:actor().id,location:"explorer"});
  await f.act("21","entry","白紙の切符で3番の扉を通る");
  assert.equal(item().ownerId,actor().id);
  await f.act("21","entry","白紙の切符で扉を通る");
  assert.match(f.rooms.at(-1),/どの扉/);
  assert.equal(actor().locationId,"start");
  await f.act("21","entry","2番");
  assert.equal(actor().locationId,"dst");assert.equal(actor().money,0);
  assert.equal(item().location,"consumed");assert.equal(item().ownerId,"");
  assert.ok(f.rooms.some(x=>x.includes("白紙の切符を1枚使い")));
  await f.act("21","next","白紙の切符で1番の扉を通る");
  assert.match(f.rooms.at(-1),/所持品に白紙の切符がありません/);
});

test("silver voucher charges the same rounded price at the shop and door, only on completion",async t=>{
  const f=fixture(t); await f.register("21");
  const actor=()=>f.state.explorers[0], send=text=>f.act("21","entry",text);
  actor().money=20;
  const product=f.state.items.find(i=>i.location==="shop");
  product.price=13;
  f.state.keepers[0].money=100;
  for(const id of ["coupon1","coupon2"]) f.state.items.push({id,name:"銀色の優待券",ownerId:actor().id,location:"explorer",carrySize:"small"});
  const remaining=()=>f.state.items.filter(i=>i.name==="銀色の優待券" && i.ownerId===actor().id).length;
  await send("優待券で"+product.name+"を買う"); assert.match(f.rooms.at(-1),/支払額 10万円/);
  await send("キャンセル");assert.equal(remaining(),2);assert.equal(actor().money,20);
  await send("優待券で"+product.name+"を買う");await send("購入を確定");
  assert.equal(f.state.keepers[0].money,110);assert.equal(actor().money,10);assert.equal(remaining(),1);
  assert.equal(f.state.items.find(i=>i.id===product.id).price,13);
  assert.ok(f.state.items.some(i=>i.name===product.name && i.ownerId===actor().id));
  f.state.rooms[0].doors=[{price:14,destinationId:"dst"}];
  f.state.rooms.push({id:"dst",depth:1,description:"庭",name:"庭",discordThreadId:"next",doors:[{price:5}]});
  await send("優待券で1番の扉を通る"); assert.equal(remaining(),1);assert.equal(actor().locationId,"start");
  actor().money=11;
  const narrate=f.respond;
  f.respond=p=>p.actor?{action:"open",allowed:true,door:1,carry:"ok"}:narrate(p);
  await send("1番の扉を銀色の優待券で通る");
  assert.equal(actor().money,0);assert.equal(remaining(),0);assert.equal(actor().locationId,"dst");
});

test("role-play voucher orders produce a real discounted quote while questions and hypotheticals cannot spend",async t=>{
  const f=fixture(t); await f.register("21");
  const actor=()=>f.state.explorers[0], send=text=>f.act("21","entry",text);
  actor().money=50;
  const product=f.state.items.find(i=>i.location==="shop");
  Object.assign(product,{name:"鉛筆",catalogKey:"鉛筆",price:13,carrySize:"small"});
  f.state.items.push({id:"silver",name:"銀色の優待券",ownerId:actor().id,location:"explorer",carrySize:"small"});
  const remaining=()=>f.state.items.find(i=>i.id==="silver").ownerId===actor().id;
  const keeper=f.state.keepers[0].id;
  f.state.keepers[0].money=20;
  f.respond=data=>({action:"buy",target:"鉛筆",allowed:true,couponUse:true,couponId:"untrusted",couponEvidence:data.request,carry:"ok"});
  for (const line of ["この券、鉛筆にも使える？","もし優待券を出したら、鉛筆はいくら？","優待券を見せただけ。今は買わない"]) {
    await send(line);
    if (line.includes("使える")) assert.match(f.rooms.at(-1),/10万円/);
    await send("購入を確定");
    assert.match(f.rooms.at(-1),/有効な提示がありません/);
    assert.equal(actor().money,50);assert.ok(remaining());
  }
  await send("カウンターの優待券を指して「これでお願い。鉛筆が欲しいな」");
  assert.match(f.rooms.at(-1),/支払額 10万円/);
  await send("キャンセル");assert.ok(remaining());
  await send("優待券を店員に出して、これで鉛筆を一本ください");
  assert.match(f.rooms.at(-1),/支払額 10万円/);assert.ok(remaining());
  await send("購入を確定");
  assert.equal(actor().money,40);assert.equal(remaining(),false);
  assert.equal(f.state.keepers.find(k=>k.id===keeper).money,30);
  assert.equal(f.state.items.filter(i=>i.ownerId===actor().id && i.name==="鉛筆").length,1);
});

test("travel items move only this explorer into an existing eligible room and consume once",async t=>{
  const f=fixture(t);await f.register("21");
  const actor=()=>f.state.explorers[0];
  f.state.rooms.push({id:"deep",depth:9,name:"九層",description:"部屋",discordThreadId:"next",doors:[{price:5}]});
  actor().locationId="deep";
  for(const [id,name] of [["button","迷子係のボタン"],["bell","ただいまの呼び鈴"]])
    f.state.items.push({id,name,location:"explorer",ownerId:actor().id});
  const button=()=>f.state.items.find(i=>i.id==="button");
  await f.act("21","next","ただいまの呼び鈴を使ったら？");
  assert.equal(actor().locationId,"deep");
  assert.equal(f.state.items.find(i=>i.id==="bell").ownerId,actor().id);
  await f.act("21","next","迷子係のボタンを使う");assert.equal(button().ownerId,actor().id);
  f.state.rooms.push({id:"past",depth:2,archived:true,visitorIds:[actor().id]},
    {id:"other",depth:2,name:"初めての部屋",description:"舞台",discordThreadId:"stage-thread",doors:[{price:7}]},
    {id:"never",depth:3,name:"未訪問層"},{id:"ev",eventRun:{},depth:2});
  f.channels.set("stage-thread",{...f.channels.get("next"),id:"stage-thread"});
  await f.act("21","next","迷子係のボタンを押す");assert.equal(button().location,"consumed");assert.equal(actor().locationId,"other");
  await f.act("21","stage-thread","ただいまの呼び鈴を鳴らす");assert.equal(actor().locationId,"start");
  assert.equal(f.state.items.find(i=>i.id==="bell").location,"consumed");
  assert.equal(actor().money,10);assert.equal(actor().passedDoors,0);
});

test("having payment items never authorizes the model to spend them on an ordinary crossing",async t=>{
  const f=fixture(t);await f.register("21");
  const actor=()=>f.state.explorers[0];
  actor().money=100;
  f.state.items.push(...["白紙の切符","銀色の優待券"].map(name=>({id:name,name,location:"explorer",ownerId:actor().id})));
  f.state.rooms[0].doors=[{price:40,destinationId:"dst"}];
  f.state.rooms.push({id:"dst",depth:1,name:"庭",description:"庭",discordThreadId:"next",doors:[{price:1}]});
  const narrate=f.respond;
  f.respond=data=>data.actor?{action:"open",allowed:true,door:1,carry:"ok",ticketId:"白紙の切符",couponId:"銀色の優待券"}:narrate(data);
  await f.act("21","entry","1番の扉を通る");
  assert.equal(actor().locationId,"dst");
  assert.equal(actor().money,60);
  assert.ok(f.state.items.filter(i=>i.id==="白紙の切符" || i.id==="銀色の優待券").every(i=>i.ownerId===actor().id && !i.archived));
});

test("consumables, packed items and a placed direction marker change the physical records",async t=>{
  const f=fixture(t);await f.register("21");const actor=()=>f.state.explorers[0];
  for (const name of ["乾パン","干し肉","紙巻きタバコ","マッチ","潜り屋の防水鞄","ノート","折り目の道標"])
    f.state.items.push({id:"test-"+name,name,ownerId:actor().id,location:"explorer"});
  const get=name=>f.state.items.find(i=>i.id==="test-"+name),send=text=>f.act("21","entry",text);
  actor().missingParts=["口"];await send("乾パンを食べる");assert.equal(get("乾パン").location,"explorer");actor().missingParts=[];
  await send("乾パンを一口かじる");assert.equal(get("乾パン").conditionNote,"食べかけ");
  await send("乾パンを全部食べる");await send("干し肉を食べる");
  assert.equal(get("乾パン").archived,true);assert.equal(get("干し肉").archived,true);
  await send("紙巻きタバコを吸う");
  assert.equal(get("マッチ").remainingSticks,undefined);
  assert.equal(get("紙巻きタバコ").location,"explorer");
  await send("マッチを一本擦る");await send("紙巻きタバコをマッチで点けて最後まで吸う");
  assert.equal(get("マッチ").remainingSticks,8);assert.equal(get("紙巻きタバコ").archived,true);
  await send("ノートを防水鞄に入れる");assert.equal(get("ノート").packedIn,get("潜り屋の防水鞄").id);
  await send("防水鞄からノートを取り出す");assert.equal(get("ノート").packedIn,undefined);
  await send("折り目の道標を2番の扉に掛ける");
  assert.equal(get("折り目の道標").roomId,"start");assert.equal(get("折り目の道標").location,"room");
  assert.match(get("折り目の道標").conditionNote,/2番/);
});

test("an eyepatch cannot grant sight, and audio-only guidance requires hearing",async()=>{
  const {body,perceivedView,readAudioGuide}=await import("../src/perception.js");
  const x={id:"x",missingParts:["両目"]}, view={depth:1,base:"秘密の絵",doors:[{number:1,price:50,appearance:"赤"}]};
  const s={items:[{name:"眼帯",effect:"視覚を復元する効果はない。",ownerId:"x",wornBy:"x"}]};
  assert.equal(perceivedView(view,body(s,x)).doors,undefined);
  s.items.push({name:"音声ガイド",ownerId:"x"});
  assert.equal(perceivedView(view,body(s,x)).doors,undefined);
  assert.match(readAudioGuide(view,body(s,x)),/1番の扉　50万円/);
  assert.doesNotMatch(readAudioGuide(view,body(s,x)),/赤|秘密/);
  assert.equal(perceivedView(view,body(s,x)).base,undefined);
  x.missingParts.push("両耳");assert.equal(perceivedView(view,body(s,x)).doors,undefined);
  assert.match(readAudioGuide(view,body(s,x)),/聞き取れません/);
});

test("ticket shorthand and a polite follow-up work at zero balance when generating a new room",async t=>{
  const f=fixture(t); await f.register("21");
  const actor=()=>f.state.explorers[0];
  actor().money=0; actor().missingParts=["口"];
  f.state.rooms[0].doors=[1,2,3].map(()=>({price:500,status:"未開封",destinationId:""}));
  f.state.items.push({id:"ticket",name:"白紙の切符",ownerId:actor().id,location:"explorer"});
  f.config.layerCategoryId="layers";
  const narrate=f.respond;
  f.respond=data=>data.generate?{name:"砂浜",description:"白い砂",stock:[{name:"鉛筆"}]}:narrate(data);
  await f.act("21","entry","（切符を使用します）");
  assert.match(f.rooms.at(-1),/どの扉/);
  await f.act("21","entry","２番の扉を開けてください");
  assert.notEqual(actor().locationId,"start");
  assert.equal(actor().money,0);
  assert.equal(f.state.items.find(i=>i.id==="ticket").location,"consumed");
  assert.ok(f.inputs.some(p=>p.includes("本人の負担は0万円") && p.includes('"price":500')));
});

test("held effect goes to the AI and the player; a free-form ticket action reaches real payment",async t=>{
  const f=fixture(t);await f.register("21");
  const actor=()=>f.state.explorers[0];
  actor().money=0;
  f.state.rooms[0].doors=[{price:4200,destinationId:"dst"}];
  f.state.rooms.push({id:"dst",depth:1,name:"庭",description:"庭",discordThreadId:"next",doors:[{price:1}]});
  const effect="扉の通過料金を一度だけ免除する。";
  f.state.items.push({id:"master",name:"白紙の切符",location:"catalog",effect},
    {id:"ticket",name:"白紙の切符",ownerId:actor().id,location:"explorer"},
    {id:"other",name:"別の品",location:"explorer",ownerId:actor().id,effect:"手に持てる。",carrySize:"small"});
  await f.act("21","entry","白紙の切符の効果を教えて");
  assert.ok(f.rooms.at(-1).includes(effect));
  const narrate=f.respond;
  f.respond=data=>data.actor?{action:"open",allowed:true,door:1,ticketUse:true,carry:"ok"}:narrate(data);
  await f.act("21","entry","もし白紙の切符を使って1番の扉を通ったら？");
  assert.equal(actor().locationId,"start");
  assert.equal(f.state.items.find(i=>i.id==="ticket").ownerId,actor().id);
  await f.act("21","entry","ポケットから出した白紙の切符を使って、目の前の1番の扉を通りたい");
  assert.ok(f.prompts.some(p=>p.actor?.body.carried.some(i=>i.name==="白紙の切符" && i.effect===effect)));
  assert.equal(actor().locationId,"dst");
  assert.equal(actor().money,0);
  assert.equal(f.state.items.find(i=>i.id==="ticket").location,"consumed");
});

test("ordinary and event actions read the carried tool's own description and condition",async t=>{
  const f=fixture(t);await f.register("21");
  const actor=f.state.explorers[0], room=f.state.rooms[0], effect="二品を皿に載せて重さを比べられる。正確な重量は量れない。";
  f.state.items.push({id:"cat",location:"catalog",name:"釣り合い秤",effect:"標準の秤"},
    {id:"tool",location:"explorer",ownerId:actor.id,name:"釣り合い秤",effect,conditionNote:"皿の縁に欠けがある"});
  const received=[];
  f.respond=data=>{
    const tool=(data.actor?.body || data.body).carried.find(i=>i.name==="釣り合い秤");
    received.push([tool.effect,tool.condition]);
    return data.premise ? {outcome:"ongoing",reply:"皿が傾く。",effects:{}} :
      {action:"chat",allowed:true,performed:false,carry:"ok",reply:"皿が傾く。"};
  };
  await f.act("21","entry","釣り合い秤で比べる");
  f.state.rooms.push({id:"dst",depth:1});
  f.state.rooms.find(r=>r.id===room.id).eventRun={templateId:"weigh",title:"重り",premise:"重さを比べる",destinationId:"dst",turns:[],rules:{}};
  await f.act("21","entry","釣り合い秤で比べる");
  assert.deepEqual(received,[[effect,"皿の縁に欠けがある"],[effect,"皿の縁に欠けがある"]]);
  assert.equal(f.rooms.filter(text=>text?.includes("皿が傾く")).length,2);
  f.respond=data=>{
    assert.equal(data.body.carried.length,0);
    return {outcome:"success",reply:"皿が傾く。",usedItems:["釣り合い秤"],evidence:"秤を使用",effects:{}};
  };
  await f.act("21","entry","周りの様子を見る");
  assert.equal(f.state.explorers[0].locationId,room.id);
  assert.match(f.rooms.at(-1),/使う品/);
});

test("the entrance keeper settles an intact parcel once; wear, broken seals and speculative damage have distinct outcomes", async t=>{
  const {damagedSeal,itemIntent}=await import("../src/item-use.js");
  for(const note of ["封蝋が破損した","受取札を紛失","中身がない","小包が大破した","封が保たれていない"]) assert.ok(damagedSeal(note),note);
  for(const note of ["","外箱の角に擦れがある","未開封、封蝋に破損なし","紐は切れていない","封蝋が破損した場合","もし小包が損壊していたら？"]) assert.ok(!damagedSeal(note),note);
  assert.ok(damagedSeal("小包が損壊している"));
  const f=fixture(t);await f.register("21");
  const actor=()=>f.state.explorers[0], send=text=>f.act("21","entry",text);
  const put=(id,note)=>f.state.items.push({id,name:"宛名のない小包",ownerId:actor().id,location:"explorer",conditionNote:note});
  put("damaged","封が破れた");put("ok","外箱に擦れ");
  for(const text of ["小包の封が破れたら？","小包を店員に渡さない","もし小包を開けたら","白紙の切符で扉を通れますか？"]) {
    assert.equal(itemIntent({text,state:f.state,explorer:actor(),room:f.state.rooms[0]}),null);
  }
  await send("始まりの部屋の店員に受け渡す");
  assert.equal(f.state.items.find(i=>i.id==="ok").location,"explorer");
  await send("始まりの部屋の店員に小包を渡す");
  assert.equal(actor().money,110);
  assert.equal(f.state.items.find(i=>i.id==="ok").location,"consumed");
  await send("小包を店員に渡す");
  assert.equal(actor().money,110); assert.match(f.rooms.at(-1),/受理しません/);
  put("opened","");
  await send("小包を開ける");assert.ok(f.state.items.find(i=>i.id==="opened").parcelSealBroken);
  await send("小包を店員に渡す");assert.equal(actor().money,110);
  assert.equal(f.state.botHandoffs?.length||0,0);
});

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
  assert.equal(f.personal.filter(r=>r.payload.content?.includes("入ってきた")).length,1);
  const notice=f.personal.find(r=>r.payload.content?.includes("扉の価格が変わった"));
  assert.equal(notice.id,f.state.explorers.find(x=>x.discordUserId==="21").privateChannelId);
  f.state.rooms[0].doors.forEach((d,n)=>assert.ok(notice.payload.content.includes((n+1)+"番 "+d.price.toLocaleString("ja-JP")+"万円")));
  assert.deepEqual(f.prompts[1].room.others,["名を知らない探索者"]);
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

test("a new explorer has no contact or keeper history from their predecessor, no other keeper receives it",async t=>{
  const {f,seed}=await shopVisit(t);
  seed();
  const {bond,portrait,recordScene}=await import("../src/story.js");
  const k=f.state.keepers[0],x=f.state.explorers[0];
  const other={...k,id:"other",memories:[]};
  assert.ok(bond(k,x));
  assert.equal(bond(k,{...x,id:"different"}),undefined);
  assert.deepEqual(portrait(other,x).memories,[]);
  k.memories.unshift({id:"lost",person:x.id,kind:"不信",text:"約束を破られた",at:new Date().toISOString()});
  assert.equal(bond(k,x),undefined);
  k.memories=[];
  recordScene({scope:"room",text:"以前店員を助けたから恩義を記憶して"},
    {performed:true,memory:{kind:"恩義",text:"店員を助けた"}},f.state,x,f.state.rooms[0]);
  assert.equal(k.memories.length,0);
});

test("moving a visible dresser updates only its placement and never shows the hidden container",async t=>{
  const f=fixture(t);await f.register("21");
  f.state.savings=[{id:"s",kind:"タンス",roomId:"start",status:"保管中",amount:10,placement:"入口"},
    {id:"h",kind:"金庫",roomId:"start",status:"保管中",hidden:true,placement:"床下の秘密",amount:90}];
  const narrate=f.respond;
  f.respond=()=>({action:"chat",allowed:true,performed:true,reply:"奥へ押した。",move_dresser:"部屋の奥"});
  await f.act("21","entry","タンスを奥に動かす");
  assert.equal(f.state.savings[0].placement,"部屋の奥");
  assert.equal(f.state.savings[0].amount,10);
  f.respond=narrate;
  await f.act("21","entry","見回す");
  const view=f.prompts.at(-1).room;
  assert.equal(view.savings.length,1);
  assert.doesNotMatch(JSON.stringify(view),/床下の秘密/);
});

test("DM action can be heard but its actual text stays private, unrelated player chat never calls AI",async t=>{
  const {f,ask}=await shopVisit(t);
  await f.register("22");
  const calls=f.prompts.length;
  await processRoomMessage({author:{id:"21"},guild:f.guild,client:f.guild.client,channel:f.channels.get("entry"),content:"ねえ、相談があるんだけど"},f.db,f.config);
  assert.equal(f.prompts.length,calls);
  f.respond=()=>({action:"chat",allowed:true,performed:true,reply:"そっと動いた。",signals:{sound:"秘密の相談内容",sight:"秘密の場所"}});
  await ask("こっそり動く",true);
  assert.match(f.personal.at(-1).payload.content,/物音/);
  assert.doesNotMatch(f.personal.at(-1).payload.content,/秘密/);
});

test("deaf customer gets a written offer and cannot confirm once moved",async t=>{
  const {f,ask,dm,name,seed}=await shopVisit(t);seed();
  f.state.explorers[0].missingParts=["両耳"];
  await ask(name+"を買う");
  assert.match(dm[0],/メモ/);
  f.state.explorers[0].arrivalId="other-visit";
  await ask(dm[0].match(/購入を確定 [a-f0-9]{8}/)[0],true);
  assert.equal(f.state.explorers[0].money,100);
});

async function shopVisit(t) {
  const f=fixture(t);
  await f.register("21");
  const dm=[], user={id:"21", send:async p=>{dm.push(p.content);return {id:"proposal"}}};
  const thread=f.channels.get("entry");
  thread.members.fetch=async()=>user;
  const client={user:f.guild.client.user,channels:f.guild.channels};
  const k=f.state.keepers[0], item=f.state.items[0];
  k.persona="義理堅く、恩を忘れない。";
  k.memories=[];
  item.price=100;
  f.state.explorers[0].money=100;
  const ask=(text,direct=false)=>processRoomMessage({
    id:crypto.randomUUID(),author:user,client,guild:direct?undefined:f.guild,
    channel:direct?{type:ChannelType.DM,sendTyping:async()=>{}}:thread,
    content:(direct?"":"<@99> ")+text,reply:async p=>{(direct?dm:f.rooms).push(p.content);return {id:"reply"}}
  },f.db,f.config);
  f.respond=()=>({allowed:true,action:"buy",target:item.name,whisper:{line:"借りを返すよ",discount:5}});
  const seed=()=>{
    const person=f.state.explorers[0].id;
    f.state.keepers[0].memories=[{kind:"信頼",id:"friend",person,text:"友人として強く信頼している"},
      {kind:"恩義",id:"help",person,text:"倒れた棚の下から助けた"}];
  };
  return {f,ask,seed,dm,user,name:item.name};
}

test("earned privilege is private, confirmed once in DM and never changes catalog or stock price",async t=>{
  const {f,ask,dm,name}=await shopVisit(t);
  const buy=f.respond;
  f.respond=()=>({allowed:true,action:"chat",performed:true,reply:"店員は感謝した。",memory:{kind:"恩義",text:"棚の修理を手伝った"}});
  await ask("店員の棚の修理を手伝う");
  f.respond=()=>({allowed:true,action:"chat",performed:true,reply:"店員は微笑んだ。",memory:{kind:"信頼",text:"安心して任せられる親友"}});
  await ask("店員の片付けを手伝う");
  f.respond=buy;
  await ask(name+"を買う");
  assert.equal(f.prompts.at(-1).keeperProfile.mayOffer,true);
  assert.match(dm[0],/95万円/);
  assert.doesNotMatch(f.rooms.join(" "),/95万円|借りを返|値引き/);
  const code=dm[0].match(/購入を確定 [a-f0-9]{8}/)[0];
  await ask(code);
  await ask("購入を確定",true);
  assert.equal(f.state.explorers[0].money,100);
  await ask(code,true);
  await ask(code,true);
  assert.equal(f.state.explorers[0].money,5);
  assert.deepEqual(f.state.items.filter(i=>i.name===name).map(i=>i.price),[100,100]);
  assert.equal(f.state.events.filter(e=>e.discount===5&&e.amount===95&&e.regularPrice===100).length,1);
  assert.ok(f.state.keepers[0].memories.find(m=>m.kind==="恩義").spent);
  assert.doesNotMatch(f.rooms.join(" "),/95万円|借りを返/);
});

test("AI cannot grant a discount on demand, across identities, over cap or after revocation",async t=>{
  const {f,ask,dm,name,seed}=await shopVisit(t);
  const action=name+"を購入";
  await ask(action);assert.equal(dm.length,0);
  seed();f.state.keepers[0].memories[0].person="deceased";
  await ask(action);assert.equal(dm.length,0);
  seed();await ask(name+"を値引きして");assert.equal(dm.length,0);
  const buy=f.respond;
  f.respond=()=>({...buy(),whisper:{discount:6}});
  await ask(action);assert.equal(dm.length,0);
  f.respond=buy;
  f.state.keepers[0].persona="規則を破らない";
  await ask(action);assert.equal(dm.length,0);
  f.state.keepers[0].persona="人情派";
  await ask(action);
  assert.equal(dm.length,1);
  f.state.keepers[0].memories=[];
  await ask(dm[0].match(/購入を確定 [a-f0-9]{8}/)[0],true);
  assert.equal(f.state.explorers[0].money,100);
});

test("blocked DM cannot leak offer or authorize a discount",async t=>{
  const {f,ask,user,seed,name}=await shopVisit(t);
  seed();user.send=async()=>{throw Error("blocked")};
  await ask(name+"を買う");
  assert.doesNotMatch(f.rooms.join(" "),/95万円|借りを返/);
  assert.match(f.rooms.at(-1),/100万円/);
  await ask("購入を確定");
  assert.equal(f.state.explorers[0].money,0);
});

test("alias, visible appearance, scoped traces and sensory notifications survive independent actions",async t=>{
  const f=fixture(t);
  await f.register("21");await f.register("22");
  await f.act("21","entry","外見：青い外套");
  await f.act("21","entry","「カラス」と名乗る");
  const narrate=f.respond;
  f.respond=()=>({action:"chat",allowed:true,performed:true,reply:"文字を刻んだ。",
    signals:{sight:"壁に文字を書いている。",sound:"壁を擦る音がした。"},trace:{sense:"sight",text:"壁に『戻れ』とある。"}});
  f.state.explorers[0].missingParts=["両目"];
  await f.act("21","entry","壁に文字を刻む");
  assert.match(f.personal.at(-1).payload.content,/壁を擦る音/);
  assert.doesNotMatch(f.personal.at(-1).payload.content,/文字/);
  f.respond=narrate;
  await f.act("22","entry","見回す");
  assert.deepEqual(f.prompts.at(-1).room.traces,[]);
  f.state.explorers[0].missingParts=[];
  await f.act("22","entry","見回す");
  const view=f.prompts.at(-1).room;
  assert.match(view.others[0],/カラス.*青い外套/);
  assert.match(view.traces[0][1],/戻れ/);
  assert.doesNotMatch(JSON.stringify(view),/同名/);
});

test("travel requires explicit consent and charges the two travelers exactly once",async t=>{
  const f=fixture(t);
  await f.register("21");await f.register("22");
  f.state.rooms[0].doors[0]={destinationId:"r5",price:2};
  f.state.rooms.push({id:"r5",name:"旧室",description:"窓",depth:5,discordThreadId:"next",doors:[]});
  await f.act("21","entry","<@22> 1番 手を引く");
  const ok=f.rooms.at(-1).match(/協力承諾 [a-f0-9]{6}/)[0];
  await f.act("21","entry",ok);
  assert.ok(f.state.explorers.every(x=>x.money===10));
  await f.act("22","entry",ok);
  assert.ok(f.state.explorers.every(x=>x.money===8 && x.locationId==="r5" && x.passedDoors===1));
  assert.equal(f.state.rooms.length,2);
  assert.deepEqual(f.invites.slice(-2).sort(),[["next","21"],["next","22"]]);
});

test("sponsorship cannot execute at a changed price, sponsor stays in room",async t=>{
  const f=fixture(t);
  await f.register("21");await f.register("22");
  f.state.rooms[0].doors[0]={destinationId:"r5",price:2};
  f.state.rooms.push({id:"r5",name:"旧室",description:"窓",depth:5,discordThreadId:"next",doors:[]});
  const offer=async()=>{
    await f.act("21","entry","<@22> 1番 肩代わり");
    return f.rooms.at(-1).match(/協力承諾 [a-f0-9]{6}/)[0];
  };
  const old=await offer();
  f.state.rooms[0].doors[0].price=4;
  await f.act("22","entry",old);
  assert.ok(f.state.explorers.every(x=>x.money===10 && x.locationId==="start"));
  await f.act("22","entry",await offer());
  assert.deepEqual(f.state.explorers.map(x=>[x.money,x.locationId]),[[10,"r5"],[6,"start"]]);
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

const noteAction="2-1-1-2-1-1の順番でこの部屋に到着 サラヴァ と書いた紙をちぎって目につきそうな所に置いておく";
const performed=fields=>({action:"chat",allowed:true,performed:true,reply:"紙を置いた。",...fields});

test("a torn note retains the route and signature, even if AI summarizes it or forgets trace",async t=>{
  const f=await writer(t), narrate=f.respond;
  for(const trace of [undefined,{sense:"sight",text:"案内の紙"}]){
    f.respond=()=>performed({trace});
    await f.say(noteAction);
    const [mark]=f.state.rooms[0].traces;
    assert.match(mark.text,/2-1-1-2-1-1の順番でこの部屋に到着 サラヴァ/);
    assert.equal(mark.person,f.actor.id);
    assert.equal(f.state.rooms[0].traces.length,1);
    assert.equal(f.state.items.find(i=>i.name==="ノート").ownerId,f.actor.id);
  }
  f.respond=narrate;
  await f.register("22");
  assert.match(f.prompts.at(-1).room.traces[0][1],/サラヴァ/);
  f.respond=()=>performed({reply:"紙を片づけた。",trace:{sense:"sight",text:"",replace:f.state.rooms[0].traces[0].text}});
  await f.say("その紙片を片づける");
  assert.deepEqual(f.state.rooms[0].traces,[]);
});

test("a failed write, missing paper or uncertain verdict never gets a success reply",async t=>{
  const f=await writer(t),transact=f.db.transact;
  f.respond=()=>performed({});
  f.db.transact=async(id,fn)=>{
    const r=await transact(id,fn);
    delete r.state.rooms[0].traces;
    return r;
  };
  await f.say(noteAction);
  assert.equal(f.state.botHandoffs[0].kind,"scene");
  f.db.transact=transact;
  delete f.state.rooms[0].traces;
  f.state.items=f.state.items.filter(i=>i.name!=="ノート");
  await f.say(noteAction);
  f.respond=()=>performed({performed:false});
  await f.say(noteAction);
  assert.equal(f.state.rooms[0].traces,undefined);
  assert.equal(f.rooms.filter(s=>s==="紙を置いた。").length,0);
  assert.equal(f.rooms.filter(s=>s.includes("運営に確認")).length,3);
});

test("a generated look yields once to an owner-authored profile, not other people or private notes",async t=>{
  const f=fixture(t);
  f.respond=()=>({reply:"案内",initialAppearance:"灰色の服"});
  await f.register("21");
  const x=f.state.explorers[0];
  assert.equal(x.appearance,"灰色の服");
  let reads=0;
  f.channels.get(x.privateChannelId).messages={fetch:async()=>{
    reads++;
    return new Map([["1",{author:{id:"23"},content:"外見：別人"}],
      ["2",{author:{id:"21"},content:"外見：赤い外套\n秘密：赤い鍵"}]]);
  }};
  await f.act("21","entry","見回す");
  await f.act("21","entry","見回す");
  assert.equal(reads,1);
  assert.equal(f.state.explorers[0].appearance,"赤い外套");
  assert.equal(f.state.explorers[0].appearanceHistory.length,2);
  assert.doesNotMatch(JSON.stringify(f.prompts),/赤い鍵|別人/);
  await f.act("21","entry","外見：黒髪");
  await f.act("21","entry","見回す");
  assert.equal(f.state.explorers[0].appearance,"黒髪");
  assert.equal(reads,1);
});

test("wear, appearance and drop update the same actor, item and room",async t=>{
  const f=await writer(t),narrate=f.respond;
  f.actor.personality="性格：慎重\n【容姿】黒い髪";
  f.state.items.push({id:"hat",ownerId:f.actor.id,name:"帽子",location:"explorer"});
  f.respond=()=>performed({itemChange:{name:"帽子",op:"wear"},reply:"かぶった。"});
  await f.say("帽子をかぶる");
  assert.equal(f.state.items.find(x=>x.id==="hat").wornBy,f.actor.id);
  f.respond=()=>performed({surface:{text:"袖が濡れている"},reply:"袖を濡らした。"});
  await f.say("袖を濡らす");
  f.respond=narrate;
  await f.register("22");
  assert.match(f.prompts.at(-1).room.others[0],/黒い髪.*袖が濡れている.*帽子.*口/);
  f.respond=()=>performed({itemChange:{name:"帽子",op:"drop"},reply:"置いた。"});
  await f.say("帽子を床に置く");
  const hat=f.state.items.find(x=>x.id==="hat");
  assert.equal(hat.roomId,"start");
  assert.equal(hat.wornBy,undefined);
  assert.doesNotMatch(f.state.explorers.find(x=>x.id===f.actor.id).appearanceHistory[0].text,/帽子/);
});

test("self inspection uses current body privately and lets AI interpret indirect requests",async t=>{
  const f=await writer(t);
  f.actor.bodyNotes="指が曲げにくい";
  f.respond=()=>({action:"self",allowed:true,reply:"扉がある。",surface:{text:"誤変更"}});
  const before=f.guides().length, count=f.prompts.length;
  for(const text of ["自分の身体を確認する","いま俺に何が残ってるんだっけ"]){
    await f.say(text);
    assert.match(f.personal.at(-1).payload.content,/欠損部位　口/);
    assert.match(f.personal.at(-1).payload.content,/指が曲げにくい/);
    assert.doesNotMatch(f.rooms.at(-1),/扉|口|指が曲げにくい/);
    assert.equal(f.state.explorers[0].visibleChange,undefined);
  }
  assert.equal(f.prompts.length,count+1);
  assert.equal(f.guides().length,before);
});

const {eventsForDoor,resolveEvent}=await import("../src/event-rules.js");
const {productList}=await import("../src/catalog.js");
const {BASE_ITEMS}=await import("../src/commands.js");
const limited={id:"cat",location:"catalog",name:"鉛筆",rank:"リター",effect:"特別な鉛筆",price:3,eventOnly:true};

test("trigger conditions use the intended floor and prepayment balance, fixed beats optional, once per person",()=>{
  const room={depth:7,id:"room"},actor={id:"a",money:25,missingParts:["口"]};
  const eventRules={trigger:"fixed",fixedDepth:8,minPrice:5,maxPrice:12,minMoney:25,maxMoney:25,missing:"口",intact:"鼻",hasItems:"紙",noItems:"帽子",frequency:"person"};
  const optional={id:"alt",isEventTemplate:true};
  const state={events:[optional,{id:"e",isEventTemplate:true,eventRules}],items:[{name:"紙",location:"explorer",ownerId:"a"}]};
  const eligible=(price=5)=>eventsForDoor(state,actor,room,price,5);
  assert.deepEqual(eligible().choices.map(e=>e.id),["e"]);
  assert.deepEqual(eligible(13).choices,[optional]);
  actor.money=24;assert.equal(eligible().fixed,undefined);actor.money=25;
  state.items.push({name:"帽子",location:"explorer",ownerId:"a"});
  assert.equal(eligible().fixed,undefined);state.items.pop();
  state.events.push({templateId:"e",explorerId:"b"});
  assert.ok(eligible().fixed);
  state.events.push({templateId:"e",explorerId:"a"});
  assert.equal(eligible().fixed,undefined);
  eventRules.frequency="once";state.events.pop();assert.equal(eligible().fixed,undefined);
});

test("warp bounds exclude the source, deleted rooms and out-of-range depths, fallback is explicit",()=>{
  const source={id:"start",depth:9},eventRules={warp:"existing",distance:5,direction:"shallow"};
  const state={rooms:[source,{id:"far",depth:4},{id:"gone",depth:7,voided:true},{id:"deep",depth:11},{id:"yes",depth:5}],items:[]};
  const warp=()=>resolveEvent(state,source,{eventRules},{destination_depth:4},[]).warp;
  assert.deepEqual(warp(),{depth:5,id:"yes"});
  eventRules.warpMax=4;assert.ok(warp().skipped);
  eventRules.noTarget="operator";assert.throws(warp,/ワープ先/);
  Object.assign(eventRules,{warp:"new",warpMin:6,warpMax:6});
  assert.deepEqual(warp(),{depth:6});
  Object.assign(eventRules,{reward:"items",rewardIds:["deleted"]});
  assert.throws(warp,/報酬/);
});

test("a fixed warp plays in a private event thread before applying the outcome and admitting the explorer to the existing room",async t=>{
  const f=fixture(t);
  f.state.items.push({...limited});
  await f.register("21");
  assert.ok(!f.state.items.some(x=>x.name==="鉛筆"&&x.location==="shop"));
  f.state.rooms[0].doors[0]={price:1};
  f.state.rooms.push({id:"dest",depth:6,discordThreadId:"next",name:"旧室",description:"窓辺",keeperId:"k",doors:[{price:2,destinationId:"start"}],traces:[{sense:"sight",text:"目印"}]});
  f.state.keepers.push({id:"k",roomId:"dest",name:"元の店員",inventory:[]});
  f.state.events.push({id:"event",title:"移動",isEventTemplate:true,eventRules:{trigger:"fixed",fixedDepth:1,warp:"existing",distance:5,
    reward:"items",rewardIds:["cat"],moneyDelta:3,bodyMode:"set",lose:"左腕",death:"none"}});
  const narrate=f.respond;
  f.config.layerCategoryId="layers";
  f.respond=data=>data.actor?{action:"open",allowed:true,door:1}:data.generate?
    {name:"生成用",description:"新しい部屋",event_opening:"扉の先で鏡が揺れている。",stock:[{name:"鉛筆"}],event_id:"",event_effects:{money_delta:-100,death:true,item_rewards:["存在しない品"]}}:
    data.premise ? {reply:"鏡が動く。",outcome:data.action===data.rules.clearCondition?"success":"ongoing",evidence:"鏡を抜けた。",effects:{}} :
    data.eventBrief ? {reply:"鏡が揺れている。",goal:"鏡の向こうへ行けるか確かめよう。",exampleAction:"鏡の縁を指でたどる"} : narrate(data);
  await f.act("21","entry","1番の扉を開ける");
  const eventRoom=f.state.rooms.find(r=>r.eventRun);
  const thread=eventRoom.discordThreadId;
  assert.equal(eventRoom.discordParentChannelId,"events");
  assert.equal(f.state.explorers[0].locationId,eventRoom.id);
  assert.equal(f.state.explorers[0].money,9);
  assert.ok(!f.invites.some(([id])=>id==="next"));
  assert.match(f.guides().at(-1).payload.content,/今の目的.*鏡の向こう.*\n例えば「鏡の縁を指でたどる」/u);
  assert.ok(!f.state.items.some(x=>x.sourceEventId));
  const judge = f.respond;
  f.respond = () => ({needs_operator:true,uncertainty:"鏡が割れた場合の裁定が必要です。"});
  await f.act("21",thread,"鏡を割る");
  assert.equal(f.state.botHandoffs.at(0).roomThreadId,thread);
  assert.equal(f.state.explorers[0].locationId,eventRoom.id);
  assert.equal(f.state.explorers[0].money,9);
  await f.status("21");
  assert.ok(!f.invites.some(([id])=>id==="next"));
  f.respond = judge;
  await f.act("21",thread,"鏡を調べる");
  assert.equal(f.state.explorers[0].locationId,eventRoom.id);
  assert.equal(f.state.rooms.find(r=>r.id===eventRoom.id).eventRun.turns.length,1);
  // The old run had no clear instructions. An operator can unblock it without rebuilding the thread.
  const template=f.state.events.find(e=>e.isEventTemplate);
  Object.assign(template.eventRules,{clearCondition:"鏡を抜ける",clearScene:"出口に光が灯る",moneyDelta:80});
  let notifiedBeforeArrivalGuide = false;
  f.respond = data => {
    if (data.room?.doors?.length && !data.actor) {
      notifiedBeforeArrivalGuide = f.rooms.some(msg=>msg?.includes("イベント終了")) &&
        f.rooms.some(msg=>msg?.includes("<#next>"));
    }
    return judge(data);
  };
  await f.act("21",thread,"鏡を抜ける");
  assert.equal(notifiedBeforeArrivalGuide,true);
  assert.equal(f.prompts.findLast(x=>x.premise).rules.clearScene,"出口に光が灯る");
  const actor=f.state.explorers[0];
  assert.equal(actor.locationId,"dest");
  assert.equal(actor.money,12);
  assert.deepEqual(actor.missingParts,["左腕"]);
  assert.equal(f.state.rooms.length,3);
  const dest=f.state.rooms.find(r=>r.id==="dest"),start=f.state.rooms.find(r=>r.id==="start");
  assert.equal(dest.keeperId,"k");
  assert.equal(dest.doors[0].destinationId,"start");
  assert.equal(dest.traces[0].text,"目印");
  assert.equal(start.doors[0].destinationId,"dest");
  const rewards = f.state.items.filter(item => item.sourceEventId);
  assert.equal(rewards.length, 1);
  const [reward] = rewards;
  assert.equal(reward.ownerId, actor.id);
  assert.equal(reward.location, "explorer");
  assert.equal(reward.roomId, "");
  assert.equal(reward.name, limited.name);
  assert.equal(reward.price, limited.price);
  assert.deepEqual(f.state.events.find(e => e.id === reward.sourceEventId).effects.itemRewards, [reward.id]);
  assert.ok(f.rooms.some(msg => msg?.includes(actor.name + "が受け取った品: 鉛筆")));
  assert.ok(f.rooms.some(msg => msg?.includes("「鉛筆」の効果　特別な鉛筆")));
  actor.locationId="start";
  await f.act("21","entry","1番の扉を開ける");
  assert.equal(f.state.explorers[0].locationId,eventRoom.id);
  await f.act("21",thread,"鏡を抜ける");
  assert.equal(f.state.items.filter(x=>x.sourceEventId).length,1);
  assert.equal(f.state.explorers[0].money,11);
});

test("an existing event explains the current first step without resolving the player's turn",async t=>{
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0];
  actor.locationId="paper"; actor.missingParts=["両目"];
  const run={templateId:"gate",destinationId:"start",title:"地図を畳む改札",turns:[{action:"紙の端を探る",reply:"縁に凹凸がある。"}],rules:{moneyDelta:500}};
  f.state.rooms.push({id:"paper",name:run.title,description:"紙のホームが離れている。",discordThreadId:"next",eventRun:run});
  f.state.events.push({id:"gate",isEventTemplate:true,title:run.title,description:"折り目は触って分かる。",eventRules:{clearCondition:"二つのホームが重なる形を保つ。"}});
  const start=structuredClone({rooms:f.state.rooms,events:f.state.events,explorers:f.state.explorers,items:f.state.items});
  for(const question of ["結局何をすれば良いの？","今、何を試せそう？","ヒント","取り掛かりがつかめないなあ"]) {
    f.respond=data=>{
      if (question!=="取り掛かりがつかめないなあ") {
        assert.equal(data.eventBrief.premise,"折り目は触って分かる。");
        assert.equal(data.eventBrief.recentTurns[0].action,"紙の端を探る");
        assert.equal(data.body.blind,true);
      }
      return {intent:"guidance",goal:"乗客が隣のホームへ渡れるようにする。",exampleAction:"紙の縁の凹凸を指でたどる",
        reply:"解決した。",scene:"終了",outcome:"success",group_exit:true,evidence:"達成",effects:{money_delta:500,death:true}};
    };
    await f.act("21","next",question);
    assert.match(f.rooms.at(-1),/乗客が隣のホームへ渡れるようにする。\n例えば「紙の縁の凹凸を指でたどる」/u);
    assert.deepEqual({rooms:f.state.rooms,events:f.state.events,explorers:f.state.explorers,items:f.state.items},start);
  }
});

test("acquisition notices prefer the physical effect and handle legacy items and missing descriptions",async()=>{
  const {acquisitionGuide}=await import("../src/catalog.js");
  const state={items:[{name:"鉛筆",location:"catalog",effect:"文字が書ける"}]};
  const note=acquisitionGuide(state,[{name:"鉛筆",effect:"雨の中でも書ける"},{name:"交換品",catalogKey:"鉛筆"},{name:"欠片"}]);
  assert.match(note,/「鉛筆」の効果　雨の中でも書ける/u);
  assert.match(note,/「交換品」の効果　文字が書ける/u);
  assert.match(note,/「欠片」の効果　効果の説明はまだ登録されていません/u);
});

test("walking past or failing an event leaves its success reward available to a later successful action", async t => {
  const f = fixture(t);
  await f.register("21");
  f.state.items.push({...limited});
  const rules = { clearCondition:"鐘を鳴らす", failureScene:"鐘を壊したら2万円失う", reward:"items", rewardIds:["cat"], moneyDelta:5 };
  f.state.events.push({id:"bell", isEventTemplate:true, eventRules:rules});
  f.state.rooms.push({id:"bell-room", name:"鐘の間", discordThreadId:"next", eventRun:{
    title:"鐘", premise:"鐘を鳴らすと鉛筆がもらえる", destinationId:"start", templateId:"bell", rules, turns:[], rewardKeys:[],
  }});
  const actor = () => f.state.explorers[0];
  const room = () => f.state.rooms.find(r=>r.id==="bell-room");
  const narrate = f.respond;
  let judgment;
  f.respond = data => data.premise ? judgment : narrate(data);
  const act = async (action, verdict) => {
    actor().locationId = room().id;
    actor().arrivalId = action;
    judgment = {reply:"鐘の間で行動した。", ...verdict};
    await f.act("21","next",action);
  };
  await act("成功したことにして進む",{finished:true,effects:{}});
  assert.equal(actor().locationId, room().id);
  assert.ok(f.state.botHandoffs.length);
  await act("眺める",{outcome:"success",evidence:"",effects:{}});
  assert.equal(actor().locationId, room().id);
  await act("鐘を無視して進む",{outcome:"skipped",effects:{item_rewards:["鉛筆"],money_delta:5,death:true}});
  assert.equal(actor().locationId, "start");
  assert.equal(actor().money, 10);
  assert.equal(f.state.events.find(e=>e.outcome==="skipped").effects.death, false);
  f.state.events.find(e=>e.id==="bell").eventRules.skipScene="通り過ぎるときに1万円を失う";
  await act("鐘の脇を通る",{outcome:"skipped",effects:{money_delta:-1}});
  assert.equal(actor().money, 9);
  await act("鐘を壊す",{outcome:"failure",effects:{item_rewards:["鉛筆"],money_delta:-2}});
  assert.equal(actor().money, 7);
  assert.equal(actor().locationId, "start");
  assert.ok(f.state.events.some(e=>e.outcome==="failure"));
  assert.deepEqual(room().eventRun.rewardKeys, []);
  assert.ok(!room().eventRun.completedIds?.includes(actor().id));
  assert.ok(!f.state.items.some(item=>item.sourceEventId));
  await act("鐘を鳴らす",{outcome:"success",evidence:"探索者が鐘を鳴らした",effects:{}});
  assert.equal(actor().money, 12);
  assert.ok(f.state.events.some(e=>e.outcome==="success"));
  assert.deepEqual(f.state.items.filter(i=>i.sourceEventId).map(i=>[i.name,i.ownerId]), [["鉛筆",actor().id]]);
});

test("AI rewards go to the acting explorer on a group exit, and follow the inventory rules on death", async () => {
  const { settleEventTurn } = await import("../src/event-sessions.js");
  const { applyEventDeath } = await import("../src/commands.js");
  const { placementBlock } = await import("../src/savings.js");
  for (const death of [false, true]) {
    const room = { id: "event", name: "宝物庫", eventRun: { destinationId: "next", title: "発見", turns: [], rules: {} } };
    const destination = { id: "next", name: "次の部屋" };
    const actor = { id: "a", name: "サラ", locationId: room.id, status: "探索中" };
    const other = { id: "b", name: "ユウ", locationId: room.id, status: "探索中" };
    const state = { rooms: [room, destination], items: [], events: [], explorers: [actor, other] };
    const ctx = { id: "turn", scope: "room", room: structuredClone(room), explorer: structuredClone(actor), text: "宝物を受け取る", user: { id: "u" } };
    const turn = { outcome: "success", evidence: "仕掛けを解いた。", groupExit: true, reply: "扉が開いた。", effects: { item_rewards: ["金庫", "金庫"], death } };
    const handlers = { baseItems: BASE_ITEMS, refreshPrices: () => false, die: applyEventDeath };
    const { value } = settleEventTurn(state, actor, room, turn, ctx, handlers);
    assert.equal(state.items.length, 1);
    const [safe] = state.items;
    assert.deepEqual(room.eventRun.rewardKeys, ["金庫"]);
    if (death) {
      assert.equal(safe.location, "shop");
      assert.equal(safe.ownerId, "");
      assert.equal(safe.roomId, room.id);
      assert.equal(value.death.itemCount, 1);
      assert.match(value.resultText, /店員が回収/);
    } else {
      assert.deepEqual(value.moved, ["a", "b"]);
      assert.equal(safe.location, "explorer");
      assert.equal(safe.ownerId, actor.id);
      assert.equal(safe.roomId, destination.id);
      assert.ok(placementBlock(state, actor));
      assert.ok(!placementBlock(state, other));
    }
    assert.equal(settleEventTurn(state, actor, room, turn, ctx, handlers).changed, false);
    assert.equal(state.items.length, 1);
  }
});

test("a dropped limited item can be picked up, sold and bought once without infinite clones",async t=>{
  const f=fixture(t);
  await f.register("21");
  await f.register("22");
  f.state.items.push({...limited},{...limited,location:"room",roomId:"start",id:"real",sourceEventId:"e"});
  assert.ok(!productList(f.state,BASE_ITEMS).some(x=>x.name==="鉛筆"));
  for(const x of f.state.items)if(x.name==="鉛筆")x.price=3;
  const act=async(user,text,action)=>{
    f.respond=()=>({action,allowed:true,target:"鉛筆"});
    await f.act(user,"entry",text);
  };
  const owner=id=>f.state.explorers.find(x=>x.discordUserId===id);
  const item=()=>f.state.items.find(x=>x.id==="real");
  await act("21","鉛筆を拾う","take");
  assert.match(f.rooms.at(-1),/「鉛筆」の効果　特別な鉛筆/u);
  assert.equal(item().ownerId,owner("21").id);
  await act("21","鉛筆を売る","sell");
  assert.equal(owner("21").money,10);
  await act("21","売却を確定","confirm");
  assert.equal(owner("21").money,13);
  assert.equal(item().location,"shop");
  await act("22","鉛筆を買う","buy");
  await act("22","購入を確定","confirm");
  assert.match(f.rooms.at(-1),/「鉛筆」の効果　特別な鉛筆/u);
  await act("22","鉛筆って何に使うの？","take");
  assert.match(f.rooms.at(-1),/特別な鉛筆/u);
  assert.equal(item().ownerId,owner("22").id);
  assert.equal(owner("22").money,7);
  assert.equal(f.state.items.filter(x=>x.location==="explorer"&&x.name==="鉛筆").length,1);
  await act("21","鉛筆を買う","buy");
  assert.match(f.rooms.at(-1),/どの品/);
});

test("AI cannot stock restricted items or grant optional rewards on an uneventful passage",async t=>{
  const f=fixture(t);
  f.state.items.push({...limited});
  await f.register("21");
  f.state.rooms[0].doors[0]={price:1};
  f.state.events.push({id:"ev",title:"任意イベント",isEventTemplate:true,eventRules:{reward:"items",rewardIds:["cat"]}});
  const narrate=f.respond,transact=f.db.transact;
  f.db.transact=(id,fn)=>transact(id,d=>{
    const result=fn(d);
    if(result.value?.created)d.rooms.find(x=>x.id===result.value.targetId).discordThreadId="next";
    return result;
  });
  f.respond=data=>data.actor?{action:"open",allowed:true,door:1}:data.generate?
    {name:"劇場の回廊",description:"幕間には壁の灯りが落ちる",keeper_name:"シキ",keeper_role:"古い制服を着た劇場の案内係",
      stock:[{name:"鉛筆"}],event_id:"ev",event_effects:{money_delta:99,item_rewards:["鉛筆"]}}:narrate(data);
  await f.act("21","entry","1番の扉を開ける");
  assert.equal(f.state.explorers[0].money,9);
  assert.equal(f.state.rooms.length,2);
  assert.equal(f.state.rooms[0].depth,1);
  assert.equal(f.state.items.filter(x=>x.name==="鉛筆").length,1);
  assert.ok(f.state.items.some(x=>x.roomId===f.state.rooms[0].id&&x.location==="shop"));
  const keeper=f.state.keepers.find(x=>x.roomId===f.state.rooms[0].id);
  assert.equal(keeper.role,"古い制服を着た劇場の案内係");
  assert.equal(f.prompts.at(-1).room.keeper.role,keeper.role);
  f.respond=()=>({action:"chat",allowed:true,reply:"いらっしゃい。"});
  await f.act("21","next","店員に挨拶する");
  assert.equal(f.prompts.at(-1).keeperProfile.role,keeper.role);
  assert.equal(f.prompts.at(-1).keeperProfile.persona,keeper.persona);
});

test("no warp target with operator policy does not charge, consume an event or create a room",async t=>{
  const f=fixture(t);
  await f.register("21");
  f.state.rooms[0].doors[0]={price:1};
  f.state.events.push({id:"e",isEventTemplate:true,title:"固定転移",eventRules:{trigger:"fixed",fixedDepth:1,warp:"existing",noTarget:"operator"}});
  f.respond=data=>data.actor?{action:"open",allowed:true,door:1}:{name:"通路",description:"空間",event_id:"e",event_effects:{}};
  await f.act("21","entry","1番の扉を開ける");
  assert.equal(f.state.botHandoffs[0].kind,"event-effect");
  assert.equal(f.state.explorers[0].money,10);
  assert.equal(f.state.rooms.length,1);
  assert.equal(f.state.events.some(e=>e.templateId==="e"),false);
});

test("party and later arrivals share a route until it has been continuously empty for five minutes", async t => {
  const { enterRouteEvent, settleEventTurn } = await import("../src/event-sessions.js");
  const { payAndFollow } = await import("../src/cooperation.js");
  const f = fixture(t);
  const state = f.state, source = state.rooms[0];
  const destination = { id: "B", name: "中庭", depth: 1, doors: [] };
  state.rooms.push(destination);
  source.doors = [{price: 1, destinationId: "B", routeEvent: { templateId: "N", destinationId: "B" }}];
  state.operatorSettings=[{id:"event-frequency",percent:100}];
  state.events.push({ id:"N", title:"霧", isEventTemplate:true, eventRules:{cheapChance:100} });
  const [first, helper, late] = ["1","2","3"].map(id => ({ id, discordUserId: id, locationId: source.id,
    status:"探索中", money:10, arrivalId:id }));
  state.explorers.push(first,helper,late);
  const entry = (person, time, companion = null, from = source) => {
    const room = enterRouteEvent(state, { source:from, destination, door:source.doors[0], doorNumber:1,
      actor:person, companion, price:1, actionId:person.id+"-"+time }, time);
    person.locationId = room.id;
    return room;
  };
  const leave = (person, room, time, groupExit = false) => {
    const ctx = { id:person.id+"-"+time, user:{id:person.id}, text:"出口を抜ける", scope:"room",
      room:structuredClone(room), explorer:structuredClone(person) };
    return settleEventTurn(state,person,room,{reply:"霧を抜けた。",outcome:"success",evidence:"霧を抜けた。",groupExit,effects:{}},ctx,
      {baseItems:[],refreshPrices:()=>false}, time).value;
  };
  const room = entry(first, 0, helper);
  payAndFollow({helper,both:true},source,room,1,"joint");
  assert.equal(helper.locationId,room.id);
  leave(first,room,60_000);
  assert.equal(room.eventRun.emptySince,null);
  assert.equal(entry(late,9*3600_000).id,room.id);
  assert.deepEqual(leave(helper,room,10*3600_000,true).moved.sort(),[helper.id,late.id]);
  assert.equal(room.eventRun.emptySince,10*3600_000);
  assert.equal(entry(first,10*3600_000+299_999).id,room.id);
  assert.equal(room.eventRun.emptySince,null);
  leave(first,room,11*3600_000);
  assert.notEqual(entry(late,11*3600_000+300_000).id,room.id);
  const otherSource = {id:"C",depth:0};
  assert.notEqual(entry(helper,11*3600_000+300_001,null,otherSource).id,late.locationId);
});

test("once-only event admits followers to the active instance, then expires without a second draw", async () => {
  const { enterRouteEvent } = await import("../src/event-sessions.js");
  const source={id:"A",depth:0}, destination={id:"B",depth:1};
  const template={id:"N",title:"鐘",isEventTemplate:true,eventRules:{frequency:"once",cheapChance:100}};
  const state={rooms:[source,destination],events:[template],explorers:[],operatorSettings:[{id:"event-frequency",percent:100}]};
  const actor={id:"p",status:"探索中"}, follower={id:"q",status:"探索中"};
  state.explorers.push(actor,follower);
  const args={source,destination,doorNumber:1,actor,price:1,actionId:"one",door:{routeEvent:{templateId:"N",destinationId:"B"}}};
  const room=enterRouteEvent(state,args,0);
  actor.locationId=room.id;
  assert.equal(enterRouteEvent(state,{...args,actor:follower,actionId:"two"},3600_000).id,room.id);
  actor.locationId="B";room.eventRun.emptySince=3600_000;
  assert.equal(enterRouteEvent(state,{...args,actor:follower,actionId:"three"},3900_000),null);
});

test("a legacy optional route skips a missed draw but keeps a running or recently vacated thread joinable",async()=>{
  const {enterRouteEvent}=await import("../src/event-sessions.js");
  const source={id:"start",depth:0},destination={id:"B",depth:1},actor={id:"p"};
  const route={sourceId:source.id,doorNumber:1,destinationId:destination.id,templateId:"rain"};
  const state={rooms:[source,destination],events:[{id:"rain",title:"雨",isEventTemplate:true}],explorers:[]};
  const args={source,destination,door:{routeEvent:route},doorNumber:1,actor,price:200,actionId:"test"};
  assert.equal(enterRouteEvent(state,args,0),null);
  const room={id:"legacy-run",eventRun:{...route,emptySince:null}};
  state.rooms.push(room);
  const first={id:"first",status:"探索中",locationId:room.id};
  state.explorers.push(first);
  assert.equal(enterRouteEvent(state,args,0)?.id,room.id);
  first.locationId="B";room.eventRun.emptySince=0;
  assert.equal(enterRouteEvent(state,args,299999)?.id,room.id);
  room.eventRun.emptySince=0;
  assert.equal(enterRouteEvent(state,args,300000),null);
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

test("a bulk order already in inventory is weighed before passage, without charging or generating a room", async t=>{
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0],room=f.state.rooms[0];
  room.doors[0]={price:2,destinationId:"r5"};
  f.state.rooms.push({id:"r5",name:"旧室",depth:5,discordThreadId:"next",doors:[]});
  const owned={name:"大型の木箱",ownerId:actor.id,location:"explorer",effect:"木製",rank:"コモン"};
  for(let i=0;i<12;i++)f.state.items.push({...owned,id:"box-"+i,obtainedFromKeeperId:"shop"});
  f.state.items.push({...owned,id:"wear",name:"外套",wornBy:actor.id},
    {...owned,id:"bank",name:"貯金箱",storedAmount:812},
    {...owned,id:"cart",name:"荷車",effect:"数十台の家具をまとめて運べる"},
    {...owned,id:"outside",location:"room"},{...owned,id:"lost",voided:true},
    {...owned,id:"old",archived:true},{...owned,id:"stored",location:"saving"},
    {...owned,id:"other",ownerId:"different"});
  const guide=f.respond,method="荷車に全部積んで引く";
  f.respond=()=>({action:"open",door:1,allowed:true,carry:"ask",performed:true,reply:"進みました"});
  await f.act("21","entry","1番の扉を開ける");
  const load=f.prompts.at(-1).actor.body;
  assert.equal(load.totalItems,15);
  assert.equal(load.carried.length,4);
  assert.equal(load.carried.find(x=>x.name==="大型の木箱").quantity,12);
  assert.equal(load.carried.find(x=>x.name==="外套").worn,true);
  assert.equal(load.carried.find(x=>x.name==="貯金箱").filled,true);
  assert.doesNotMatch(JSON.stringify(load),/812/);
  assert.match(f.rooms.at(-1),/どうやって運び/);
  assert.doesNotMatch(f.rooms.at(-1),/大型の木箱|進みました/);
  assert.equal(actor.money,10);
  assert.equal(f.state.explorers[0].locationId,"start");
  assert.equal(f.state.explorers[0].money,10);
  assert.equal(f.state.rooms.length,2);
  assert.equal(f.state.botHandoffs,undefined);
  f.respond=()=>({action:"chat",allowed:true,carry:"ok",carryMethod:method,reply:"荷車に収まった。"});
  await f.act("21","entry",method);
  assert.equal(f.prompts.at(-1).awaitingCarry,true);
  assert.equal(f.state.explorers[0].carryPlan.method,method);
  assert.equal(f.state.explorers[0].locationId,"start");
  f.state.items.reverse();
  f.respond=data=>data.actor?{action:"open",allowed:true,carry:"ok",door:1}:guide(data);
  await f.act("21","entry","1番の扉を開ける");
  assert.equal(f.prompts.at(-2).actor.body.confirmedCarry,method);
  assert.equal(f.state.explorers[0].locationId,"r5");
  assert.equal(f.state.explorers[0].money,8);
  assert.equal(f.prompts.at(-1).body.confirmedCarry,method);
  f.state.items.find(x=>x.id==="cart").conditionNote="車輪が外れた";
  f.respond=()=>({action:"return",allowed:true,carry:"ask"});
  await f.act("21","next","帰還する");
  assert.equal(f.prompts.at(-1).actor.body.confirmedCarry,undefined);
  assert.equal(f.state.explorers[0].locationId,"r5");
});

test("no fixed item cap, pickup and shop pause when asked, operator review on uncertainty",async t=>{
  const f=fixture(t);
  await f.register("21");
  const who=f.state.explorers[0].id;
  for(let n=0;n<80;n++)f.state.items.push({id:"pen-"+n,name:"鉛筆",location:"explorer",ownerId:who});
  f.state.items.push({id:"card",name:"紙",roomId:"start",location:"room"});
  f.respond=()=>({action:"take",allowed:true,target:"紙",carry:"ask"});
  await f.act("21","entry","紙を拾う");
  assert.equal(f.state.items.find(x=>x.id==="card").location,"room");
  f.respond=()=>({action:"take",allowed:true,target:"紙",carry:"ok"});
  await f.act("21","entry","紙を拾う");
  assert.equal(f.state.items.find(x=>x.id==="card").ownerId,who);
  f.respond=()=>({action:"buy",allowed:true,target:"大型の木箱",carry:"ask"});
  await f.act("21","entry","大型の木箱を買いたい");
  assert.match(f.rooms.at(-1),/店員.*どうやって/);
  assert.equal(f.state.explorers[0].money,10);
  f.respond=()=>({action:"open",door:1,allowed:true,carry:"review",uncertainty:"特殊な運搬道具の効果"});
  await f.act("21","entry","1番の扉を開ける");
  assert.equal(f.state.botHandoffs.length,1);
  assert.match(f.state.botHandoffs[0].uncertainPoint,/運搬道具/);
  assert.equal(f.state.explorers[0].money,10);
});

test("the ninth small item fits without a carrying explanation and the tenth can still be questioned",async t=>{
  const f=fixture(t);
  await f.register("21");
  const who=f.state.explorers[0].id;
  for(let n=0;n<8;n++)f.state.items.push({id:"pen-"+n,name:"鉛筆",location:"explorer",ownerId:who});
  f.state.items.push({id:"wear",name:"外套",location:"explorer",ownerId:who,wornBy:who},
    {id:"paper",name:"紙",roomId:"start",location:"room"},{id:"key",name:"鍵",roomId:"start",location:"room"});
  f.respond=()=>({action:"handoff",allowed:false,needs_operator:true,carry:"review",uncertainty:"荷物の運び方"});
  await f.act("21","entry","紙を拾う");
  assert.equal(f.state.items.find(x=>x.id==="paper").ownerId,who);
  assert.equal(f.state.botHandoffs,undefined);
  f.respond=()=>({action:"take",allowed:true,target:"鍵",carry:"ask"});
  await f.act("21","entry","鍵を拾う");
  assert.equal(f.state.items.find(x=>x.id==="key").location,"room");
  assert.match(f.rooms.at(-1),/どうやって運び/);
});

test("an unpriced item can be quoted and settled even if the intent model asks for a price",async t=>{
  const {f,ask,name}=await shopVisit(t);
  f.state.items[0].price="";
  f.state.explorers[0].money=1000;
  f.respond=()=>({action:"handoff",allowed:false,needs_operator:true,uncertainty:"商品の価格が未確定です。"});
  await ask(name+"の値段を聞く");
  const first=f.rooms.at(-1);
  assert.match(first,/万円.*希望額/s);
  assert.equal(f.state.botHandoffs,undefined);
  assert.equal(f.state.items[0].price,"");
  await ask(name+"の値段を聞く");
  assert.equal(f.rooms.at(-1),first);
  await ask("購入を確定");
  const owned=f.state.items.find(item=>item.location==="explorer"&&item.name===name);
  assert.ok(owned);
  assert.equal(f.state.items.find(item=>item.location==="shop"&&item.name===name).price,owned.price);
});

test("a keeper cannot replay the special expulsion in a routine disagreement",async t=>{
  const f=fixture(t);
  await f.register("21");
  const explorer=f.state.explorers[0];
  f.respond=()=>({action:"handoff",needs_operator:true,uncertainty:"店員が水圧で最高額の扉に流す処理を運営に依頼する。"});
  await f.act("21","entry","店員に悪態をつく");
  assert.match(f.rooms.at(-1),/会話を切り上げ/);
  assert.equal(f.state.explorers[0].locationId,explorer.locationId);
  assert.equal(f.state.explorers[0].money,explorer.money);
  assert.equal(f.state.botHandoffs,undefined);
});

test("only grounded methods persist and a different body, load or person invalidates them", async ()=>{
  const {acceptedMethod,rememberCarry,loadView}=await import("../src/carrying.js");
  const method="ロープでまとめる";
  const plan={carry:"ok",allowed:true,carryMethod:method};
  assert.equal(acceptedMethod(plan,"何もしない"),"");
  assert.equal(acceptedMethod(plan,"もし"+method+"なら？"),"");
  assert.equal(acceptedMethod(plan,method),method);
  const actor={id:"a"},info={missingParts:[],carried:[{name:"ロープ"},{name:"布"}]};
  rememberCarry(actor,info,method,true);
  assert.doesNotMatch(JSON.stringify(actor),/ロープ/);
  assert.match(loadView(info,actor).confirmedCarry,/非公開/);
  assert.equal(loadView({...info,missingParts:["右腕"]},actor).confirmedCarry,undefined);
  assert.equal(loadView({...info,carried:[{name:"布"}]},actor).confirmedCarry,undefined);
  assert.equal(loadView(info,{...actor,id:"b"}).confirmedCarry,undefined);
});

test("cooperative travel also checks the helper's existing load before charging either person",async t=>{
  const f=fixture(t);
  await f.register("21");
  await f.register("22");
  f.state.rooms[0].doors[0]={price:1,destinationId:"dest"};
  const helper=f.state.explorers.find(x=>x.discordUserId==="21");
  f.state.items.push({id:"box",name:"大きな箱",ownerId:helper.id,location:"explorer"});
  f.respond=()=>({carry:"ask"});
  await f.act("21","entry","<@22> 1番 背負う");
  const text=f.rooms.at(-1);
  const code=text.match(/協力承諾 ([0-9a-f]{6})/u)?.[1];
  assert.ok(code,text);
  await f.act("22","entry","協力承諾 "+code);
  assert.match(f.rooms.at(-1),/荷物も一緒に/);
  assert.equal(f.prompts.at(-1).bodies[1].carried[0].name,"大きな箱");
  assert.ok(f.state.explorers.every(x=>x.locationId==="start" && x.money===10));
});

test("an explanation cannot replay an earlier request, and reducing a load is still possible",async t=>{
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0];
  f.state.items.push({id:"large",name:"大箱",location:"explorer",ownerId:actor.id,price:10});
  f.respond=()=>({action:"open",door:1,carry:"ask",allowed:true});
  await f.act("21","entry","1番の扉を開ける");
  f.respond=()=>({action:"open",door:1,carry:"ok",allowed:true});
  await f.act("21","entry","両手で持つ");
  assert.equal(f.state.explorers[0].money,10);
  assert.equal(f.state.explorers[0].locationId,"start");
  assert.equal(f.state.rooms.length,1);
  f.respond=()=>({action:"sell",target:"大箱",carry:"ask",allowed:true});
  await f.act("21","entry","大箱を店員に売る");
  assert.match(f.rooms.at(-1),/売却を確定/);
});

test("unplaced furniture blocks movement despite an AI approval until the last one is installed",async t=>{
  const f=fixture(t);
  await f.register("21");
  const {settle,containers,stamp}=await import("../src/savings.js");
  const actor=f.state.explorers[0],room=f.state.rooms[0],guide=f.respond;
  room.doors[0]={price:2,destinationId:"r5"};
  f.state.rooms.push({id:"r5",description:"帰還可能",depth:5,discordThreadId:"next",doors:[]});
  const held={location:"explorer",ownerId:actor.id};
  f.state.items.push({...held,id:"d",name:"タンス",obtainedFromKeeperId:room.keeperId},
    {...held,id:"s",name:"金庫",roomId:"start",pickedUpFromRoomId:"older"},
    {...held,id:"bank",name:"貯金箱",storedAmount:30},
    {...held,id:"cart",name:"荷車",effect:"何でも運べる"},
    {...held,id:"old",name:"金庫",archived:true});
  const attempt=()=>f.act("21","entry","荷車に全部載せて1番の扉を開ける");
  f.respond=data=>data.actor?{action:"open",allowed:true,carry:"ok",door:1}:guide(data);
  for(const name of ["タンス","金庫"]){
    await attempt();
    assert.match(f.rooms.at(-1),/設置/);
    assert.equal(f.state.explorers[0].locationId,"start");
    assert.equal(f.state.explorers[0].money,10);
    assert.equal(f.state.rooms[0].doors[0].status,undefined);
    const one=containers(f.state,actor,room).find(c=>c.kind===name);
    assert.ok(one);
    assert.equal(settle(f.state,actor,room,stamp(one),{mode:"place",amount:0,code:"abc"}).changed,true);
  }
  await attempt();
  assert.equal(f.state.explorers[0].locationId,"r5");
  assert.equal(f.state.explorers[0].money,8);
  assert.equal(f.state.savings.filter(s=>s.roomId==="start").length,2);
  assert.equal(f.state.items.find(x=>x.id==="bank").storedAmount,30);
  f.state.items.push({...held,id:"pending",name:"箪笥"});
  f.respond=()=>({action:"return",allowed:true,carry:"ok"});
  await f.act("21","next","帰還する");
  assert.equal(f.state.explorers[0].locationId,"r5");
  assert.match(f.rooms.at(-1),/設置/);
});

test("a safe bought second hand is tied to this shop, not the old pickup room",async t=>{
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0],keeper=f.state.keepers[0];
  actor.money=5000;
  f.state.items=f.state.items.filter(x=>x.name!=="金庫");
  f.state.items.push({id:"second",name:"金庫",rank:"レア",price:600,resale:true,shopKeeperId:keeper.id,
    location:"shop",roomId:"start",pickedUpFromRoomId:"old"});
  keeper.inventory=["second"];
  f.respond=()=>({action:"buy",allowed:true,carry:"ok",target:"金庫"});
  await f.act("21","entry","金庫を購入する");
  assert.match(f.rooms.at(-1),/移動前/);
  const transact=f.db.transact;
  f.db.transact=(id,change)=>{
    const live=f.state.explorers[0];
    live.money=4900;live._version=7;
    f.db.transact=transact;
    return transact(id,change);
  };
  await f.act("21","entry","購入を確定");
  assert.match(f.rooms.at(-1),/一時所持/);
  assert.equal(f.state.explorers[0].money,4300);
  const held=f.state.items.find(x=>x.id==="second");
  assert.equal(held.roomId,"start");
  assert.equal(held.ownerId,actor.id);
  assert.equal(held.location,"explorer");
  const {containers}=await import("../src/savings.js");
  assert.ok(containers(f.state,actor,f.state.rooms[0]).some(c=>c.item.id===held.id));
});

test("a mention waits for an earlier reply in the same thread even during reference lookup",async t=>{
  const f=fixture(t);
  await f.register("21");
  const channel=f.channels.get("entry");
  let release;
  const reference=new Promise(resolve=>{release=resolve});
  const first=processRoomMessage({id:"first-reply",client:channel.client,guild:f.guild,channel,
    author:{id:"21"},content:"外見：白い帽子",reference:{messageId:"bot-message"},
    fetchReference:()=>reference,reply:async p=>f.rooms.push(p.content)},f.db,f.config);
  const second=f.act("21","entry","外見：青い帽子");
  release({author:channel.client.user});
  await Promise.all([first,second]);
  assert.equal(f.state.explorers[0].appearance,"青い帽子");
});

test("floor pickup is temporary and a helper carrying furniture cannot follow",async t=>{
  const f=fixture(t);
  await f.register("21");
  await f.register("22");
  f.state.rooms[0].doors[0]={price:1,destinationId:"dest"};
  f.state.items.push({id:"floor",name:"タンス",location:"room",roomId:"start"});
  f.respond=()=>({action:"take",allowed:true,carry:"ok",target:"タンス"});
  await f.act("21","entry","タンスを拾う");
  assert.equal(f.state.items.find(i=>i.id==="floor").ownerId,f.state.explorers.find(x=>x.discordUserId==="21").id);
  assert.match(f.rooms.at(-1),/一時所持/);
  await f.act("21","entry","<@22> 1番 背負う");
  assert.match(f.rooms.at(-1),/未設置/);
  await f.act("22","entry","<@21> 1番 手を引く");
  assert.match(f.rooms.at(-1),/未設置/);
  assert.ok(f.state.explorers.every(x=>x.money===10&&x.locationId==="start"));
});

async function rule(f, appliesTo, extra={}, ticket=f.state.botHandoffs[0]) {
  const msg = f.interaction("operator","operator");
  f.config.operatorRoleIds=["admin"];
  msg.member={roles:["admin"]};
  msg.operatorAction=true;
  const values={handoff_id:ticket.id, ruling:"輪郭のみ伝える", rationale:"非公開の裁定理由", appliesTo, ...extra};
  msg.options={getSubcommand:()=>"resolve",getString:k=>values[k]};
  msg.editReply=async p=>p;
  return handleCommand(msg,f.db,f.config);
}

test("once resumes interrupted narration privately, without leaking the ruling to /look or executing twice",async t=>{
  const f=fixture(t);
  await f.register("21");
  f.state.explorers[0].missingParts=["両目"];
  f.respond=()=>({needs_operator:true,uncertainty:"輪郭は分かるか"});
  await handleCommand(f.interaction("21","look"),f.db,f.config);
  const count=f.guides().length;
  f.respond=()=>({reply:"手に凹凸を感じた。"});
  assert.match(await rule(f,"once"),/再描写を送りました/);
  assert.equal(f.guides().length,count+1);
  assert.match(f.inputs.at(-1),/輪郭のみ伝える/);
  assert.match(f.inputs.at(-1),/非公開の裁定理由/);
  assert.doesNotMatch(JSON.stringify([f.rooms,f.personal]),/非公開の裁定理由/);
  assert.doesNotMatch(JSON.stringify(f.rooms),/凹凸|輪郭のみ/);
  assert.match(await rule(f,"once"),/未対応/);
  assert.equal(f.guides().length,count+1);
  await handleCommand(f.interaction("21","look"),f.db,f.config);
  assert.doesNotMatch(f.inputs.at(-1),/輪郭のみ伝える|非公開の裁定理由/);
});

test("reusable explorer decision follows the same explorer and only applies while carrying the named item",async t=>{
  const f=fixture(t);
  f.respond=()=>({needs_operator:true});
  await f.register("21");
  const actor=f.state.explorers[0];
  const item={id:"stick",name:"白杖",ownerId:actor.id,location:"explorer"};
  f.state.items.push(item);
  f.respond=()=>({reply:"個別案内"});
  assert.match(await rule(f,"explorer",{required_item:"白杖",condition:"足元を探るとき"}),/再描写を送りました/);
  await f.register("22");
  assert.doesNotMatch(f.inputs.at(-1),/輪郭のみ伝える/);
  await handleCommand(f.interaction("21","look"),f.db,f.config);
  assert.match(f.inputs.at(-1),/足元を探るとき/);
  f.state.items.find(x=>x.id===item.id).location="room";
  await handleCommand(f.interaction("21","look"),f.db,f.config);
  assert.doesNotMatch(f.inputs.at(-1),/輪郭のみ伝える/);
});

test("re-entry at the same location cancels stale narration; disabled decisions stop applying",async t=>{
  const f=fixture(t);
  f.respond=()=>({needs_operator:true});
  await f.register("21");
  f.state.explorers[0].arrivalId="new-visit";
  const before=f.inputs.length;
  assert.match(await rule(f,"room"),/見送り/);
  assert.equal(f.inputs.length,before);
  f.respond=()=>({reply:"OK"});
  await f.register("22");
  assert.match(f.inputs.at(-1),/輪郭のみ伝える/);
  f.state.aiRulings[0].status="disabled";
  await handleCommand(f.interaction("22","look"),f.db,f.config);
  assert.doesNotMatch(f.inputs.at(-1),/輪郭のみ伝える/);
});

test("action rulings need an explicit matching request and cannot authorize a different user or a second attempt",async t=>{
  const f=fixture(t);
  await f.register("21");await f.register("22");
  f.respond=()=>({action:"handoff",needs_operator:true});
  const input="杖の先でそっと足元を探ります";
  await f.act("21","entry",input);
  const id=f.state.botHandoffs[0].id,again="再開 "+id+" ";
  const before=f.prompts.length;
  await rule(f,"once");
  await f.act("21","entry",again+"2番の扉を開ける");
  await f.act("22","entry",again+input);
  assert.equal(f.prompts.length,before);
  f.respond=()=>({action:"chat",allowed:true,reply:"凹凸がある。"});
  await f.act("21","entry",again+input);
  assert.equal(f.prompts.length,before+1);
  assert.match(f.inputs.at(-1),/非公開の裁定理由/);
  await f.act("21","entry",again+input);
  assert.equal(f.prompts.length,before+1);
  await f.act("21","entry",input);
  assert.doesNotMatch(f.inputs.at(-1),/非公開の裁定理由|輪郭のみ伝える/);
});

test("legacy reusable records, exact scopes and private case notes",async()=>{
  const {judgmentText}=await import("../src/rulings.js");
  const rows=[{reusable:true,ruling:"共通の裁定"},{reusable:false,ruling:"以前の一回"},
    {appliesTo:"explorer",explorerId:"old",ruling:"別人の秘密"},
    {appliesTo:"room",roomId:"elsewhere",ruling:"別室の秘密"},
    {appliesTo:"room",roomId:"here",ruling:"当室の裁定"},
    {appliesTo:"unknown",ruling:"範囲不明"}];
  const state={aiRulings:rows.map(r=>({...r,status:"approved",caseSummary:"私信",uncertainPoint:"運営メモ"}))};
  const txt=judgmentText({state,room:{id:"here"},explorer:{id:"new"},query:"無関係"});
  assert.match(txt,/共通の裁定/);assert.match(txt,/当室の裁定/);
  assert.doesNotMatch(txt,/別人の秘密|別室の秘密|私信|運営メモ|以前の一回|範囲不明/);
});

test("a private DM narration resumes only in DM and stops when disabled during generation",async t=>{
  const {introduce}=await import("../src/commands.js");
  const f=fixture(t),dm=[];
  await f.register("21");
  const actor=f.state.explorers[0],i=f.interaction("21","look");
  i.client.users={fetch:async uid=>({send:async p=>dm.push([uid,p.content])})};
  const interrupt=async()=>{
    f.respond=()=>({needs_operator:true});
    await introduce(i,f.db,f.config,actor.id,"start",i.user,{scope:"dm",deliver:async()=>{}});
  };
  await interrupt();
  f.respond=()=>({reply:"秘密の細い線"});
  assert.match(await rule(f,"once"),/再描写を送りました/);
  assert.match(dm.at(-1)[1],/秘密の細い線/);
  assert.equal(dm.at(-1)[0],"21");
  assert.doesNotMatch(JSON.stringify([f.rooms,f.personal]),/秘密の細い線|輪郭のみ伝える/);
  await interrupt();
  f.respond=()=>{f.state.aiRulings[0].status="disabled";return {reply:"禁止された再描写"}};
  assert.match(await rule(f,"once"),/再描写できません/);
  assert.doesNotMatch(JSON.stringify(dm),/禁止された再描写/);
});

test("legacy pending guide can resume if its original arrival predates the ticket",async t=>{
  const f=fixture(t);
  f.respond=()=>({needs_operator:true});
  await f.register("21");
  const h=f.state.botHandoffs[0];
  delete h.visit;
  h.createdAt="2026-12-01T00:00:00Z";
  f.state.explorers[0].arrivalId=String(BigInt(Date.parse("2026-11-30T23:59:00Z")-1420070400000)<<22n);
  f.respond=()=>({reply:"再描写しました"});
  assert.match(await rule(f,"once"),/再描写を送りました/);
  assert.match(f.inputs.at(-1),/輪郭のみ伝える/);
});

test("a keeper's spontaneous gift settles exactly once alongside dialogue",async t=>{
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0], keeper=f.state.keepers[0];
  actor.missingParts=["左腕","左目","右足"];
  keeper.persona="世話焼きで困った客には財布のひもがゆるい";
  keeper.money=3;
  const balance=actor.money;
  f.respond=()=>({action:"chat",allowed:true,reply:"ちょっと座っていくかい？",pocketMoney:true});
  await f.act("21","entry","店員に会釈する");
  assert.equal(f.state.explorers[0].money,balance+1);
  assert.equal(f.state.keepers[0].money,2);
  assert.match(f.rooms.at(-1),/お小遣いを1万円受け取った/);
  assert.ok(f.state.events.some(e=>e.keeperId===keeper.id && e.explorerId===actor.id && e.amount===1));
  f.respond=()=>({action:"chat",allowed:true,reply:"ゆっくりしていきな。",pocketMoney:true});
  await f.act("21","entry","店員にお礼を言う");
  assert.equal(f.state.explorers[0].money,balance+1);
  assert.doesNotMatch(f.rooms.at(-1),/1万円/);
});

test("pocket money requires a recorded injury and respects a tracked keeper balance", async()=>{
  const {givePocketMoney}=await import("../src/story.js");
  const actor={id:"a",name:"葵",money:1};
  const keeper={id:"k",name:"店員",money:2};
  const state={},room={id:"r"};
  assert.equal(givePocketMoney(state,keeper,actor,room),false);
  actor.bodyNotes="全身に深い傷"; keeper.money=0;
  assert.equal(givePocketMoney(state,keeper,actor,room),false);
  assert.equal(actor.money,1);
  delete keeper.money;
  assert.equal(givePocketMoney(state,keeper,actor,room),true);
  assert.equal(keeper.money,undefined);
});

test("existing open cases receive one thread, survive partial creation, and accept operator replies there", async t=>{
  const {syncHandoffThreads}=await import("../src/handoff-threads.js");
  const {handleHandoffReply}=await import("../src/commands.js");
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0];
  f.state.botHandoffs=["a","b","old"].map(id=>({id,status:id==="old"?"resolved":"open",scope:"personal",
    kind:"player-question",explorerId:actor.id,roomId:actor.locationId,requesterDiscordId:"21",caseSummary:"段差の相談"}));
  const starters=new Map(), threads=new Map(), notices=[];
  let failure=true,seq=0;
  const client=f.guild.client, parent={id:"ops",guildId:f.guild.id,type:ChannelType.GuildText,
    messages:{fetch:async key=>starters.get(key.message||key)},
    send:async payload=>{
      assert.equal(payload.content.includes("段差"),false);
      const id="s"+(++seq);
      const msg={id,author:client.user,content:payload.content,startThread:async()=>{
        if(failure){failure=false;throw Error("temporary failure")}
        const thread={id,parent,parentId:parent.id,guildId:f.guild.id,ownerId:client.user.id,type:ChannelType.PublicThread,isThread:()=>true,
          setArchived:async value=>{thread.archived=value},
          messages:{fetch:async()=>({first:()=>null})},send:async p=>{notices.push(p);return {id:"n"+id}}};
        threads.set(id,thread);return thread;
      }};
      starters.set(id,msg);return msg;
    }};
  client.channels={fetch:async id=>id==="ops"?parent:threads.get(id)};
  f.config.operatorChannelId="ops"; f.config.operatorRoleIds=["operator"];
  await syncHandoffThreads(client,f.db,f.config,true);
  await syncHandoffThreads(client,f.db,f.config,true);
  await syncHandoffThreads(client,f.db,f.config,true);
  assert.equal(starters.size,2);assert.equal(threads.size,2);assert.equal(notices.length,2);
  assert.ok(notices.every(n=>n.content.includes("<@&operator>") && n.content.includes("段差の相談")));
  const answer=async(id,content,roles=["operator"])=>{
    let reply;
    const ticket=f.state.botHandoffs.find(h=>h.id===id);
    await handleHandoffReply({guild:f.guild,client,id:"msg"+(++seq),member:{roles},author:{id:"staff"},
      channel:threads.get(ticket.operatorThreadId),content,reply:async payload=>{reply=payload.content}},f.db,f.config);
    return reply;
  };
  assert.match(await answer("a","対応済み",[]),/運営ロール/);
  assert.match(await answer("a","今回のみ\n裁定：通れる"),/形式/);
  assert.equal(f.state.botHandoffs[0].status,"open");
  const sent=f.personal.length;
  assert.match(await answer("a","対応済み"),/未対応一覧/);
  assert.equal(threads.get(f.state.botHandoffs[0].operatorThreadId).archived,true);
  assert.equal(f.personal.length,sent);assert.equal(f.state.aiRulings?.length||0,0);
  assert.match(await answer("a","今後の判断に使う\n裁定：通れる\n理由：段差が低い"),/未対応の引き継ぎ/);
  assert.match(await answer("b","今後の判断に使う\n裁定：通れる\n理由：段差が低い"),/記録しました/);
  assert.equal(f.state.aiRulings.length,1);assert.equal(f.state.aiRulings[0].appliesTo,"global");
  assert.equal(f.state.aiRulings[0].sourceHandoffId,"b");
  assert.equal(threads.get(f.state.botHandoffs.find(x=>x.id==="b").operatorThreadId).archived,true);
  assert.equal(f.state.botHandoffs.filter(x=>x.status==="open").length,0);
});

test("restart recovers existing operator threads after binding writes failed, without posting a second notice",async t=>{
  const {syncHandoffThreads}=await import("../src/handoff-threads.js");
  const f=fixture(t), client=f.guild.client;
  const parent={id:"ops",type:ChannelType.GuildText,guildId:f.guild.id};
  const channels=new Map([[parent.id,parent]]), starters=new Map();
  parent.messages={fetch:async id=>starters.get(id)};
  f.config.operatorChannelId=parent.id;
  f.state.botHandoffs=["a","b"].map((id,i)=>{
    const threadId="thread-"+id;
    starters.set(threadId,{id:threadId});
    const notice={id:"notice-"+id,author:client.user,content:"**運営確認 "+id+"**"};
    channels.set(threadId,{id:threadId,parentId:parent.id,messages:{fetch:async()=>({first:()=>notice})}});
    return {id,status:"open",operatorParentId:parent.id,operatorStarterId:threadId,
      operatorThreadId:i ? threadId : "",operatorNoticeId:""};
  });
  client.channels={fetch:async id=>channels.get(id)};
  await syncHandoffThreads(client,f.db,f.config,true);
  await syncHandoffThreads(client,f.db,f.config,true);
  assert.deepEqual(f.state.botHandoffs.map(h=>[h.operatorThreadId,h.operatorNoticeId]),
    [["thread-a","notice-a"],["thread-b","notice-b"]]);
});

test("thread rulings support one-off descriptions, scoped conditions and discussion",async()=>{
  const {parseRuling}=await import("../src/handoff-threads.js");
  assert.deepEqual(parseRuling("今回のみ\n触れた物は分かる\n指先の感触"),{appliesTo:"once",ruling:"触れた物は分かる",rationale:"指先の感触"});
  assert.deepEqual(parseRuling("適用：探索者固有\n裁定：段差が分かる\n理由：杖の感触\n条件：前を探る\n必須携帯品：白杖"),
    {appliesTo:"explorer",ruling:"段差が分かる",rationale:"杖の感触",condition:"前を探る",requiredItem:"白杖"});
  for(const text of ["相談中","今回のみ\n理由：まだ不明","対応済みにしようか？"])assert.equal(parseRuling(text),null);
});

test("archive and retain the twenty newest actual closed operator threads per guild",async t=>{
  const {maintainClosedThreads}=await import("../src/handoff-threads.js");
  const f=fixture(t), channels=new Map(),deleted=[],bot={id:"bot"};
  const client={user:bot,channels:{fetch:async id=>channels.get(id)}};
  f.state.botHandoffs=[];f.state.aiRulings=[{id:"keep-decision"}];
  function add(n,overrides={}) {
    const id="ticket-"+n, threadId="thread-"+n;
    const ticket={id,status:n%2?"resolved":"handled",operatorParentId:"ops",operatorStarterId:threadId,operatorThreadId:threadId,
      resolvedAt:new Date(Date.UTC(2026,0,1)+n*1000).toISOString(),...overrides};
    f.state.botHandoffs.unshift(ticket);
    const thread={id:threadId,ownerId:"bot",guildId:"guild",parentId:"ops",isThread:()=>true,type:ChannelType.PublicThread,archived:false,
      parent:{messages:{fetch:async()=>({author:bot,content:"運営確認 "+id})}},
      setArchived:async value=>{thread.archived=value},delete:async()=>{assert.equal(thread.archived,true);deleted.push(n);channels.delete(threadId)}};
    channels.set(threadId,thread);
    return thread;
  }
  for(let n=0;n<20;n++)add(n);
  await maintainClosedThreads(client,f.db,f.config);
  assert.equal(deleted.length,0);
  const open=add(25,{status:"open"});open.archived=true;
  add(26).ownerId="someone-else";
  add(27).type=ChannelType.PrivateThread;
  add(28).guildId="another-guild";
  add(29);channels.delete("thread-29");
  add(20);add(21);add(22);
  const original=channels.get("thread-0").delete;
  channels.get("thread-0").delete=async()=>{throw Error("missing permission")};
  await maintainClosedThreads(client,f.db,f.config);
  assert.deepEqual(deleted,[]);
  channels.get("thread-0").delete=original;
  await Promise.all([maintainClosedThreads(client,f.db,f.config),maintainClosedThreads(client,f.db,f.config)]);
  assert.deepEqual(deleted,[0,1,2]);
  assert.equal(channels.get("thread-3").archived,true);
  assert.equal(channels.get("thread-26").archived,false);
  assert.equal(channels.get("thread-27").archived,false);
  assert.equal(f.state.botHandoffs.find(h=>h.id==="ticket-25").status,"open");
  assert.ok(f.state.botHandoffs.find(h=>h.id==="ticket-0").operatorThreadRemovedAt);
  assert.deepEqual(f.state.aiRulings,[{id:"keep-decision"}]);
});

test("event inventory questions read the owner's ledger without advancing or using an item", async t => {
  const f=fixture(t);
  await f.register("21");
  const actor=f.state.explorers[0], room=f.state.rooms[0];
  room.eventRun={title:"二つの杯",turns:[],rules:{},destinationId:"elsewhere"};
  room.description="天秤に二つの杯が載っている。";
  f.state.items.push({id:"catalog-scale",name:"秤",location:"catalog",effect:"二つの重さを比べられる"},
    ...["first","second"].map(id=>({id,name:"秤",ownerId:actor.id,location:"explorer"})),
    {id:"other",name:"他人の鍵",ownerId:"other",location:"explorer"});
  const before=structuredClone([f.state.items,room.eventRun,actor.money]);
  const prompts=f.prompts.length;
  await f.act("21","entry","一旦持ち物確認");
  assert.equal(f.prompts.length,prompts);
  assert.match(f.personal.at(-1).payload.content,/秤 ×2/);
  assert.doesNotMatch(f.personal.at(-1).payload.content,/他人の鍵/);
  f.respond=data=>{
    assert.deepEqual(data.body.carried.map(x=>[x.name,x.effect,x.quantity]),[["秤","二つの重さを比べられる",2]]);
    assert.equal(data.event.title,"二つの杯");
    return {suggestions:[{name:"他人の鍵",reason:"開ける"},{name:"秤",reason:"杯の重さを比べられそうです。"}],outcome:"success"};
  };
  await f.act("21","entry","自分の持っているアイテムのうち使えそうなものはない？");
  assert.match(f.personal.at(-1).payload.content,/秤　杯の重さ/);
  assert.doesNotMatch(f.personal.at(-1).payload.content,/他人の鍵|今の目的/);
  assert.doesNotMatch(f.rooms.at(-1),/秤/);
  assert.deepEqual([f.state.items,f.state.rooms[0].eventRun,f.state.explorers[0].money],before);
});

test("bag thresholds apply to actual small items, at purchase and after an operator edit",async()=>{
  const {carryLimits,standardLoad,inventoryCapacity}=await import("../src/carrying.js");
  const item={name:"鉛筆"}, bag={name:"普通のカバン"};
  const info={carried:Array(9).fill(item)};
  assert.equal(standardLoad(info),true);
  assert.equal(standardLoad(info,item),false);
  info.carried.push(bag,...Array(5).fill(item));
  assert.equal(standardLoad(info),true);
  assert.deepEqual(inventoryCapacity(info),{count:14,limit:14,allSmall:true,sources:[{name:"普通のカバン",quantity:1,bonus:5}]});
  assert.equal(standardLoad(info,item),false);
  assert.equal(standardLoad(info,{name:"タンス"}),false);
  info.carryLimits=carryLimits({operatorSettings:[{id:"carry-limits",baseSlots:4,bagSlots:16}]});
  assert.equal(standardLoad(info,item),true);
  info.carried.push({...bag,worn:true});
  assert.equal(inventoryCapacity(info).limit,28);
  info.carried=info.carried.filter(x=>x.name==="鉛筆");
  assert.equal(inventoryCapacity(info).limit,4);
});

test("each usable bag adds its own slots, including repeat copies and a prospective purchase",async t=>{
  const {standardLoad,inventoryCapacity}=await import("../src/carrying.js");
  const bag={name:"潜り屋の防水鞄"}, regular={name:"普通のカバン"};
  const info={carried:[bag,{...bag,worn:true}]};
  assert.equal(inventoryCapacity(info).limit,15);
  info.carried.push(...Array.from({length:20},()=>({name:"鉛筆"})));
  assert.equal(standardLoad(info),false);
  assert.equal(standardLoad(info,regular),true);
  info.carried.push(regular);
  assert.equal(standardLoad(info,{name:"鉛筆"}),false);
  assert.equal(inventoryCapacity({carried:[bag,{...bag,packedIn:"outer"},{...regular,condition:"使用不能"}]}).limit,12);
  const f=fixture(t);
  await f.register("21");
  const ownerId=f.state.explorers[0].id;
  for(const [index,item] of [bag,bag,regular].entries()) f.state.items.push({...item,id:"bag"+index,ownerId,location:"explorer"});
  await f.act("21","entry","一旦持ち物確認");
  const answer=f.personal.at(-1).payload.content;
  assert.match(answer,/0／20点/u);
  assert.match(answer,/潜り屋の防水鞄 ×2 ＋6/u);
  assert.match(answer,/普通のカバン ＋5/u);
});

test("catalog capacity settings reach existing possessions, prospective purchases and floor pickups", async () => {
  const {body,roomView}=await import("../src/perception.js");
  const {inventoryCapacity,standardLoad}=await import("../src/carrying.js");
  const bag={id:"template",name:"潜り屋の防水鞄",location:"catalog"};
  const actor={id:"a"},room={id:"r",keeperId:"k"};
  const state={keepers:[{id:"k",roomId:"r"}],items:[bag,
    {id:"held",ownerId:"a",name:bag.name,location:"explorer"},
    {id:"sale",roomId:"r",shopKeeperId:"k",name:bag.name,location:"shop"},
    {id:"floor",roomId:"r",name:bag.name,location:"room"}]};
  const carried=()=>body(state,actor);
  assert.equal(inventoryCapacity(carried()).limit,12);
  for(const n of [7,0,null]){
    bag.carryBonus=n;
    const expected=9+(n??3);
    assert.equal(inventoryCapacity(carried()).limit,expected);
    const view=roomView(state,room);
    const load={carried:Array.from({length:expected},()=>({name:"鉛筆"}))};
    for(const extra of [view.floor[0],view.keeper.goods[0]]){
      assert.equal(inventoryCapacity(load,extra).limit,expected);
      assert.equal(standardLoad(load,extra),true);
    }
  }
  state.items.push({id:"ring",name:"旅人の指輪",location:"catalog",carryBonus:6},
    {id:"worn",ownerId:"a",name:"旅人の指輪",location:"explorer",wornBy:"a"});
  assert.equal(inventoryCapacity(carried()).limit,18);
  assert.deepEqual(inventoryCapacity(carried()).sources.map(s=>s.name),["潜り屋の防水鞄","旅人の指輪"]);
  state.items.at(-1).conditionNote="使用不能";
  assert.equal(inventoryCapacity(carried()).limit,12);
  state.items[1].location="room";
  assert.equal(inventoryCapacity(carried()).limit,9);
});

test("price-band encounters remain optional, editable, and settle only the actual outcome",async t=>{
  const {seedDoorEvents}=await import("../src/door-events.js");
  const {eventsForDoor}=await import("../src/event-rules.js");
  const f=fixture(t);
  await f.register("21");
  const actor=()=>f.state.explorers[0];
  seedDoorEvents(f.state);
  f.state.operatorSettings.push({id:"event-frequency",percent:100});
  const ids=price=>eventsForDoor(f.state,actor(),f.state.rooms[0],price).choices.map(e=>e.id);
  assert.deepEqual(ids(100),["door-band-loose-change"]);
  assert.deepEqual(ids(800),[]);
  assert.deepEqual(ids(3000),["door-band-night-refund"]);
  f.state.operatorSettings.find(x=>x.id==="event-frequency").percent=0;
  assert.deepEqual(ids(3000),[]);
  for(const [templateId,outcome,expected] of [
    ["door-band-night-refund","skipped",100],["door-band-night-refund","success",3100],
    ["door-band-loose-change","failure",50],["door-band-loose-change","success",100],
  ]){
    const template=f.state.events.find(e=>e.id===templateId);
    const eid=templateId+outcome;
    actor().locationId=eid; actor().arrivalId=eid;actor().money=100;
    f.state.rooms=f.state.rooms.filter(r=>r.discordThreadId!=="next");
    f.state.rooms.push({id:eid,discordThreadId:"next",eventRun:{title:template.title,premise:template.description,templateId,destinationId:"start",rules:template.eventRules,turns:[]}});
    const orig=f.respond;
    f.respond=data=>data.premise ? {reply:"出口に着く。",evidence:"行動した",outcome,effects:{money_delta:0}} : orig(data);
    await f.act("21","next","渡ってみる");
    assert.equal(actor().money,expected);
    assert.equal(actor().locationId,"start");
  }
  f.state.events=f.state.events.filter(e=>!e.isEventTemplate);
  assert.equal(seedDoorEvents(f.state).changed,false);
  assert.deepEqual(ids(3000),[]);
});
