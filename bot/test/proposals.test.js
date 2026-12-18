import test from "node:test";
import assert from "node:assert/strict";
import { ChannelType } from "discord.js";
import { handleComponent } from "../src/commands.js";
import { processProposalMessage } from "../src/proposals.js";

const items = "100000000000000001", events = "100000000000000002";
function fixture(t) {
  const state = { operatorSettings: [{ id: "global", operatorRoleId: "ops" }], items: [], events: [] };
  const config = { guildId: "g", operatorRoleIds: [], aiProviders: { default: "local" },
    localAiModel: "test", localAiBaseUrl: "http://test.invalid", aiTimeoutMs: 5000 };
  const db = {
    read: async () => structuredClone(state),
    async transact(id, fn) {
      const draft = structuredClone(state), change = await fn(draft);
      if (change.changed) Object.assign(state, draft);
      return { state: structuredClone(state), value: change.value };
    },
  };
  const answers = [], posts = [];
  const guild = { id: "g", channels: { fetch: async id => ({ id, type: ChannelType.GuildText }) } };
  const client = { user: { id: "99" }, channels: guild.channels };
  let seq = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "http://test.invalid/chat/completions");
    return Response.json({ choices: [{ message: { content: JSON.stringify(answers.shift()) } }] });
  });
  const configure = async (kind, id, roles = ["ops"]) => {
    let reply;
    await handleComponent({
      id: String(++seq), user: { id: "1" }, member: { roles }, guildId: guild.id, guild,
      customId: "er:operator:channel:" + kind + "-channel", values: [id], isChannelSelectMenu: () => true,
      isButton: () => false, deferReply: async () => {}, editReply: async text => { reply = text; },
    }, db, config);
    return reply;
  };
  const send = async (id, content, ref, roles = ["ops"]) => {
    const start = posts.length;
    const message = {
      guild, client, channel: { id, type: ChannelType.GuildText }, author: { id: ref ? "reviewer" : "author" },
      member: { roles }, content, id: String(++seq), reference: ref && { messageId: ref.id },
      fetchReference: async () => ref,
      reply: async payload => {
        const post = { id: String(++seq), author: client.user, edit: async p => Object.assign(post, p), ...payload };
        posts.push(post);
        return post;
      },
    };
    await processProposalMessage(message, db, config);
    return posts[start];
  };
  return { state, configure, send, answers };
}

test("operator channel selection, public item preview and explicit reply decisions", async t => {
  const f = fixture(t);
  assert.match(await f.configure("item", items, []), /専用/);
  assert.match(await f.configure("item", items), /アイテム追加/);
  assert.match(await f.configure("event", items), /別のチャンネル/);
  assert.match(await f.configure("event", events), /イベント追加/);
  assert.equal(await f.send(items, "普通の会話"), undefined);
  assert.equal(await f.send(items, "<@99> 作成", null, []), undefined);
  assert.equal(await f.send("other", "<@99> 依頼"), undefined);
  f.answers.push({ name: "鈴", rank: "コモン", effect: "音を出す", price: 99, eventOnly: true });
  const post = await f.send(items, "<@99> イベント限定の鈴が欲しい");
  assert.match(post.content, /イベント限定獲得/);
  assert.equal(f.state.items.length, 0);
  assert.equal(f.state.itemProposals[0].request, "イベント限定の鈴が欲しい");
  assert.equal(await f.send(events, "採用", post), undefined);
  assert.equal(await f.send(items, "採用", post, []), undefined);
  await f.send(items, "採用しないほうがいい？", post);
  await f.send(items, "採用\n不採用", post);
  assert.equal(f.state.items.length, 0);
  await Promise.all([f.send(items, "採用　探索に使える", post), f.send(items, "採用", post)]);
  assert.equal(f.state.items.length, 1);
  assert.equal(f.state.items[0].price, "");
  assert.equal(f.state.items[0].eventOnly, true);
  assert.equal(f.state.itemProposals[0].reviewReason, "探索に使える");
  assert.equal(f.state.itemProposals[0].reviewedByDiscordId, "reviewer");
  assert.match(post.content, /採用済み/);
});

test("event reviews are bound to each post, rejection is final and approval carries verified settings", async t => {
  const f = fixture(t);
  await f.configure("event", events);
  f.state.items.push({ name: "鈴", location: "catalog", id: "bell", eventOnly: true });
  f.answers.push({ title: "鐘の間", description: "鈴が落ちている", eventRules: {
    trigger: "fixed", fixedDepth: 5, reward: "items", rewardNames: ["鈴"], warp: "existing", distance: 3,
    clearCondition:"鐘を鳴らす",clearScene:"余韻の先に通路が現れる",
    failureScene:"鐘が割れると10万円を失う",skipScene:"音が止む",
  } }, { title: "回廊", description: "音が反響する", eventRules:{clearCondition:"回廊を通る",clearScene:"残響が静まる"} });
  const first = await f.send(events, "<@!99> 鈴を拾える場所");
  const second = await f.send(events, "<@99> 音のイベント");
  assert.match(first.content, /固定深度 5.*鈴/);
  assert.match(first.content, /クリア条件 鐘を鳴らす/);
  assert.match(first.content, /失敗時 鐘が割れると10万円を失う.*見送り時 音が止む/);
  await f.send(events, "他と似ている\n不採用", second);
  await f.send(events, "採用", second);
  assert.equal(f.state.events.length, 0);
  assert.equal(f.state.operatorSettings.find(row => row.title === "回廊").reviewReason, "他と似ている");
  await f.send(events, "<@99> 採用：音の活用が良い", first);
  assert.equal(f.state.events.length, 1);
  const event = f.state.events[0];
  assert.equal(event.title, "鐘の間");
  assert.equal(event.isEventTemplate, true);
  assert.equal(event.eventRules.fixedDepth, 5);
  assert.equal(event.eventRules.clearScene,"余韻の先に通路が現れる");
  assert.equal(event.eventRules.failureScene,"鐘が割れると10万円を失う");
  assert.equal(event.eventRules.skipScene,"音が止む");
  assert.deepEqual(event.eventRules.rewardIds, ["bell"]);
});

test("old pending proposals survive channel changes and can only be reviewed on the new post", async t => {
  const f = fixture(t);
  f.state.itemProposals = [{ id:"old", name:"飾り", rank:"リター", effect:"光る", status:"pending" }];
  await f.configure("item", items);
  assert.match((await f.send(items, "<@99> 審査待ち")).content, /old/);
  const first = await f.send(items, "<@99> 再掲 old");
  await f.configure("item", events);
  const second = await f.send(events, "<@99> 再掲 old");
  await f.send(items, "採用", first);
  assert.equal(f.state.items.length, 0);
  await f.send(events, "却下。理由：似た品がある", second);
  assert.equal(f.state.itemProposals[0].status, "rejected");
  assert.equal(f.state.itemProposals[0].reviewReason, "似た品がある");
});

test("proposal previews and approvals preserve zero, fractional and omitted door rates", async t=>{
  const f=fixture(t);
  await f.configure("event",events);
  const ending={clearCondition:"雨を抜ける",clearScene:"雨が止む"};
  f.answers.push({title:"雨",description:"天井から雨が降る",eventRules:{cheapChance:0,highChance:12.5,...ending}});
  const post=await f.send(events,"<@99> 最安0%、最高12.5%で雨");
  assert.match(post.content,/最安の重み 0/);
  assert.match(post.content,/最高の重み 12.5/);
  await f.send(events,"採用：天井の変化",post);
  assert.deepEqual(f.state.events[0].eventRules,{cheapChance:0,highChance:12.5,...ending,trigger:"optional"});
});

test("door-band weights change the mix but never the overall encounter rate", async()=>{
  const {eventsForDoor}=await import("../src/event-rules.js");
  const event=(id,rules)=>({id,title:id,isEventTemplate:true,eventRules:rules});
  const rain=event("rain",{cheapChance:30,normalChance:0,highChance:12.5});
  const fog=event("fog",{}),wind=event("wind",{cheapChance:10,normalChance:10});
  const settings={id:"event-frequency",percent:20};
  const state={events:[rain,fog,wind],operatorSettings:[settings]};
  const run=(room,price)=>eventsForDoor(state,{id:"p"},{id:room,depth:4},price,1);
  const counts={rain:0,fog:0,wind:0};
  for(let n=0;n<10000;n++){
    const room="passage-"+n,cheap=run(room,185);
    const normal=run(room,500);
    assert.equal(Boolean(cheap.choices.length),Boolean(normal.choices.length));
    if(!cheap.required)continue;
    assert.equal(cheap.choices.length,1);
    counts[cheap.required.id]++;
    assert.ok(normal.required&&normal.required!==rain);
    state.events.reverse();
    assert.equal(run(room,185).required.id,cheap.required.id);
  }
  const hits=counts.rain+counts.fog+counts.wind;
  assert.ok(hits>1800&&hits<2200);
  assert.ok(counts.rain/hits>0.56&&counts.rain/hits<0.64);
  assert.ok(counts.wind/hits>0.16&&counts.wind/hits<0.24);
  settings.percent=100;
  state.events=[rain,fog,{templateId:"rain",explorerId:"p",eventRoomId:"last",at:"2026-12-16"}];
  assert.deepEqual(run("room",200).choices,[fog]);
  state.events=[rain];
  assert.deepEqual(run("room",500).choices,[]);
  assert.deepEqual(run("room",2000).choices,[rain]);
  const fixed=event("fixed",{trigger:"fixed",fixedDepth:5});
  state.events.push(fixed);settings.percent=0;
  assert.equal(run("room",2000).required,fixed);
});

test("the optional pool gets one stable draw per door regardless of pool size",async()=>{
  const {eventsForDoor}=await import("../src/event-rules.js");
  const templates=["rain","fog","wind"].map(id=>({id,isEventTemplate:true}));
  const last={explorerId:"p",templateId:"rain",eventRoomId:"last",at:"2026-12-16"};
  const pick=(id,events)=>eventsForDoor({events},{id:"p"},{id,depth:8},500,1).choices;
  let hits=0;
  for(let n=0;n<10000;n++){
    const id="passage-"+n, single=pick(id,[templates[0],last]), pool=pick(id,[...templates,last]);
    assert.equal(Boolean(single.length),Boolean(pool.length));
    if(single.length){
      hits++;
      assert.deepEqual(pool.map(e=>e.id),["fog","wind"]);
      assert.equal(single[0].id,"rain");
    }
  }
  assert.ok(hits>1800 && hits<2200);
});

test("the shared percentage applies to new and existing optional routes, including individually weighted events",async()=>{
  const {eventsForDoor,passesDoorRate}=await import("../src/event-rules.js");
  const event={id:"fog",isEventTemplate:true}, actor={id:"p"}, source={id:"room",depth:4};
  const setting={id:"event-frequency",percent:0}, state={events:[event],operatorSettings:[setting]};
  const pick=door=>eventsForDoor(state,actor,source,500,door).choices;
  for(const percent of [0,12.5,100]){
    setting.percent=percent;
    let hits=0;
    for(let door=1;door<=4000;door++){
      const hit=pick(door).length===1;
      assert.equal(passesDoorRate(state,event,source.id,door,500),hit);
      if(hit)hits++;
    }
    if(percent===12.5)assert.ok(hits>400&&hits<600);
    else assert.equal(hits,percent===0?0:4000);
  }
  setting.percent=0;
  assert.ok(passesDoorRate(state,event,source.id,1,500,true));
  event.eventRules={normalChance:100};
  assert.deepEqual(pick(1),[]);
  assert.equal(passesDoorRate(state,event,source.id,1,500),false);
  assert.equal(passesDoorRate(state,event,source.id,1,500,true),true);
  event.eventRules={trigger:"fixed",fixedDepth:5};
  assert.deepEqual(pick(1),[event]);
  setting.percent=100;
  event.eventRules={normalChance:0};
  assert.deepEqual(pick(1),[]);
  state.events=[];
  assert.deepEqual(pick(1),[]);
});
