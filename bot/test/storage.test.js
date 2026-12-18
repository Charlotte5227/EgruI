import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { ChannelType } from "discord.js";

const logs = await mkdtemp(join(tmpdir(), "egrui-storage-"));
process.env.EGRUI_LOG_DIR = logs;
after(() => rm(logs, { recursive: true, force: true }));
const { storageInteraction } = await import("../src/storage-dm.js");
const { processRoomMessage } = await import("../src/play.js");
const { roomView } = await import("../src/perception.js");

let seq = 0;
function fixture(t, kind) {
  const a = String(++seq), b = String(++seq);
  const state = { rooms: ["r","next"].map(id => ({ id, name: "棚のある部屋", discordThreadId: id })),
    explorers: [a,b].map(id => ({ id, name: id, discordUserId: id, status: "探索中", locationId: "r", money: 100 })),
    items: [{ id: "box", name: kind, ownerId: a, location: "explorer", pickedUpFromRoomId: "r" }],
    savings: [], keepers: [], events: [], audit: [] };
  const ops = [], dm = [], room = [], prompts = [], replies = [], guild = { id: "10" };
  const thread = id => ({ type: ChannelType.PrivateThread, guild, id, members: { fetch: async uid => ({ uid }) } });
  const client = { user: { id: "99" }, channels: { fetch: async id => id === "ops" ?
    { id, guildId:guild.id,type:ChannelType.GuildText, send:async()=>({id:"starter",startThread:async()=>({
      id:"starter",parentId:"ops",messages:{fetch:async()=>({first:()=>null})},
      send:async p=>{ops.push(p);return {id:"notice"}}
    })}) } : id==="starter" ? null : thread(id) } };
  const user = id => ({ id, send: async p => dm.push(p) });
  const db = { read: async () => structuredClone(state), transact: async (id, fn) => {
    const draft = structuredClone(state), result = await fn(draft);
    if (result.changed) Object.assign(state, draft);
    return result;
  } };
  const config = { operatorRoleIds: ["42"], operatorChannelId: "ops", aiProviders: { default: "local" },
    localAiModel: "test", localAiBaseUrl: "http://test.invalid", aiTimeoutMs: 5000 };
  t.mock.method(globalThis, "fetch", async (url, opt) => {
    assert.equal(url, "http://test.invalid/chat/completions");
    prompts.push(opt.body);
    return Response.json({ choices: [{ message: { content: JSON.stringify(replies.shift()) } }] });
  });
  const direct = { type: ChannelType.DM };
  const receive = async (uid, content, inRoom = false) => {
    await processRoomMessage({ id: String(++seq), author: user(uid), client, guild: inRoom ? guild : null,
      channel: inRoom ? thread("r") : direct, content: (inRoom ? "<@99> " : "") + content,
      reply: async p => (inRoom ? room : dm).push(p) }, db, config);
    return dm.at(-1);
  };
  const click = async (uid, id, extra = {}) => {
    const reply = async p => dm.push(typeof p === "string" ? { content:p } : p);
    await storageInteraction({ id: String(++seq), client, user: user(uid), customId: id, channel: direct,
      reply, editReply: reply, showModal: reply, deferReply: async () => {}, ...extra }, db, config);
    return dm.at(-1);
  };
  const button = (action = "commit") => {
    const p = dm.at(-1);
    const id = p.components?.[0]?.components?.find(c => c.custom_id.startsWith("sav:" + action + ":"))?.custom_id;
    assert.ok(id, JSON.stringify(p));
    return id;
  };
  return { state, a, b, room, dm, ops, replies, prompts, receive, click, button };
}

test("room → DM, modal draft, template, edit, confirm once; carry then place and another explorer recovers", async t => {
  const { state, a, b, room, receive, click, button } = fixture(t, "貯金箱");
  const first = await receive(a, "貯金箱に30万円入れて持ち運ぶ", true);
  assert.equal(room.length, 0);
  assert.match(first.content, /金額：30/);
  const modal = await click(a, button("edit"));
  assert.equal(modal.components[1].component.type, 3);
  const draft = await click(a, modal.custom_id, { isModalSubmit: () => true, fields: {
    getTextInputValue: k => ({f0:"30",f2:"なし",f3:"なし"})[k], getStringSelectValues: () => ["持ち運ぶ"] } });
  assert.equal(state.explorers[0].money, 100);
  await receive(a, draft.content.split("\x60\x60\x60")[1].trim());
  const old = button();
  await receive(a, "金額：40\n扱い：持ち運ぶ\n置き方：なし\n隠し方：なし");
  const newId = button();
  await click(b, newId); await click(a, old);
  assert.equal(state.explorers[0].money, 100);
  await click(a, newId); await click(a, newId);
  assert.equal(state.explorers[0].money, 60);
  assert.equal(state.items[0].storedAmount, 40);
  assert.equal(state.savings.length, 0);
  assert.equal(state.items[0].ownerId, a);
  state.explorers.forEach(x => x.locationId = "next");
  await receive(a, "ここに貯金箱を設置する");
  await receive(a, "金額：0\n扱い：設置\n置き方：指定なし\n隠し方：なし");
  await click(a, button());
  assert.equal(state.savings[0].amount, 40);
  assert.equal(state.savings[0].roomId, "next");
  assert.equal(state.explorers[0].money, 60);
  assert.equal(state.items[0].storedAmount, undefined);
  await receive(b, "貯金箱を回収する");
  await receive(b, "操作：全額回収");
  await click(b, button());
  assert.equal(state.explorers[1].money, 140);
  assert.equal(state.savings[0].amount, 0);
});

test("DM consultation → hidden chest; failed search leaks nothing; successful search uses recovery condition", async t => {
  const { state,a,b,receive,click,button,replies,prompts } = fixture(t, "タンス");
  await receive(a, "タンスに預けたい");
  replies.push({ needs_operator:false, reply:"棚を使えます。", placement:"棚の横", hiding:"棚の後ろ" });
  const q = await receive(a, "棚を使えそう？");
  assert.match(q.content,/隠し方：棚の後ろ/);
  replies.push({ needs_operator:false, reply:"隙間を利用します。", placement:"棚の裏", hiding:"背板の奥" });
  await receive(a, "もう少し奥なら？");
  assert.match(prompts[1], /棚の後ろ/);
  replies.push({ needs_operator:false, possible:true, hidden:true, recovery:"棚をずらす" });
  await receive(a, "金額：５万円\n置き方：棚の裏\n隠し方：背板の奥");
  assert.equal(state.savings.length,0);
  await click(a, button());
  assert.equal(state.savings[0].hidden,true);
  assert.equal(roomView(state,state.rooms[0]).savings.length,0);
  replies.push({needs_operator:false,matches:[]});
  const miss = await receive(b,"タンスを回収したい");
  assert.doesNotMatch(miss.content,/背板|棚をずらす|全額回収/);
  replies.push({needs_operator:false,matches:[0]});
  await receive(b,"棚をずらして裏を調べる");
  assert.match(prompts.at(-1),/棚をずらす/);
  await receive(b,"操作：全額回収"); await click(b,button());
  assert.equal(state.explorers[1].money,105);
});

test("safe hash agrees with website, failed codes counted per explorer, raw PIN only in DM logs", async t => {
  const {state,a,b,receive,click,button,prompts,replies} = fixture(t,"金庫");
  await receive(a,"金庫を設置");
  replies.push({needs_operator:false,possible:true,hidden:false});
  await receive(a,"金額：30\n置き方：棚の横\n隠し方：なし\n暗証番号：01あＡ");
  await click(a,button());
  const safe = state.savings[0];
  assert.equal(safe.safeHash,createHash("sha256").update(safe.safeSalt+"\n01あＡ").digest("hex"));
  assert.doesNotMatch(JSON.stringify(state)+prompts.join(""),/01あ[ＡA]/);
  for(let n=0;n<4;n++){
    await receive(a,"金庫を開ける");
    await receive(a,"操作：全額回収\n暗証番号："+(n===3?"01あＡ":"abc"));
    await click(a,button());
  }
  assert.equal(state.savings[0].attempts[a],3);
  assert.equal(state.savings[0].amount,30);
  await receive(b,"金庫を開けたい");
  await receive(b,"操作：全額回収\n暗証番号：01あＡ");
  assert.equal(state.savings[0].attempts[b],undefined);
  await click(b,button());
  assert.equal(state.savings[0].attempts[b],1);
  assert.equal(state.explorers[1].money,130);
  const dir=join(logs,"conversations","guild-10","explorer-"+b);
  assert.match(await readFile(join(dir,(await readdir(dir))[0]),"utf8"),/01あＡ/);
});

test("uncertain placement escalates privately; no debit or attempt", async t => {
  const {state,a,receive,replies,ops} = fixture(t,"金庫");
  await receive(a,"金庫に預ける");
  replies.push({needs_operator:true,reason:"棚の強度が不明"});
  await receive(a,"金額：10\n置き方：棚の上\n隠し方：箱の陰\n暗証番号：秘密の番号");
  assert.equal(state.savings.length,0);
  assert.equal(state.explorers[0].money,100);
  assert.equal(state.botHandoffs[0].scope,"dm");
  assert.match(ops[0].content,/<@&42>.*|強度/);
  assert.doesNotMatch(ops[0].content,/秘密の番号/);
});

test("invalid, cancelled and stale drafts never debit", async t => {
  const {state,a,receive,button,click} = fixture(t,"タンス");
  await receive(a,"タンスを置く");
  for(const amount of ["-1","1.5","101"]){
    const invalid=await receive(a,"金額："+amount+"\n置き方：なし\n隠し方：なし");
    assert.doesNotMatch(invalid.content,/最終確認/);
  }
  const form="金額：10\n置き方：なし\n隠し方：なし";
  await receive(a,form);const old=button();
  await receive(a,"キャンセル");await click(a,old);
  await receive(a,"タンスを置く");await receive(a,form);
  state.explorers[0].locationId="next";
  await click(a,button());
  assert.equal(state.savings.length,0);
  assert.equal(state.explorers[0].money,100);
});

test("a confirmed DM deposit adds to a concurrent operator deposit using the current wallet",async t=>{
  const {state,a,receive,button,click}=fixture(t,"貯金箱");
  await receive(a,"貯金箱を設置する");
  await receive(a,"金額：10\n扱い：設置\n置き方：なし\n隠し方：なし");
  await click(a,button());
  await receive(a,"貯金箱に預ける");
  await receive(a,"金額：15");
  const confirm=button();
  Object.assign(state.savings[0],{amount:18,_version:2,updatedAt:"operator",recoveredBy:""});
  Object.assign(state.explorers[0],{money:82,_version:3});
  await click(a,confirm);
  assert.equal(state.savings[0].amount,33);
  assert.equal(state.explorers[0].money,67);
});

test("same kind selection isolates real items, simultaneous claims settle only once", async t => {
  const {state,a,b,receive,click,button}=fixture(t,"貯金箱");
  state.items.push({...state.items[0],id:"second",storedAmount:5});
  await receive(a,"貯金箱を設置する");
  const selection=button("select");
  await click(a,selection,{values:["1"]});
  await receive(a,"金額：10\n扱い：設置\n置き方：なし\n隠し方：なし");
  await click(a,button());
  assert.equal(state.items[0].ownerId,a);
  assert.equal(state.savings[0].amount,15);
  await receive(a,"貯金箱を回収する");
  await receive(a,"操作：全額回収");
  const first=button();
  await receive(b,"貯金箱を持ち出す");
  await receive(b,"操作：中身ごと持ち出す");
  const last=button();
  await Promise.all([click(b,last),click(a,first)]);
  assert.equal(state.items[1].storedAmount,15);
  assert.equal(state.items[1].ownerId,b);
  assert.equal(state.explorers[0].money,90);
  assert.equal(state.savings[0].amount,0);
  await receive(b,"貯金箱の中身を取り出す");
  await receive(b,"操作：全額回収");await click(b,button());
  assert.equal(state.explorers[1].money,115);
  assert.equal(state.items[1].storedAmount,undefined);
});

test("Web safe accepts additional deposit; hidden safe and piggy bank are absent from normal descriptions", async t=>{
  const {state,a,b,receive,click,button,replies}=fixture(t,"貯金箱");
  state.savings.push({id:"legacy",kind:"金庫",roomId:"r",status:"保管中",safeSalt:"abc",
    safeHash:createHash("sha256").update("abc\n0123").digest("hex"),amount:50,placedBy:a});
  await receive(b,"金庫に預ける");await receive(b,"金額：10");await click(b,button());
  assert.equal(state.savings[0].amount,60);
  state.savings[0].hidden=true;state.savings[0].recovery="机の裏を確かめる";
  await receive(a,"貯金箱を設置");replies.push({needs_operator:false,possible:true,hidden:true,recovery:"棚を動かす"});
  await receive(a,"金額：7\n扱い：設置\n置き方：棚の奥\n隠し方：棚で覆う");await click(a,button());
  assert.deepEqual(roomView(state,state.rooms[0]).savings,[]);
  replies.push({needs_operator:false,matches:[0]});
  await receive(b,"机の裏を確かめて金庫を開ける");await receive(b,"操作：全額回収\n暗証番号：0123");
  await click(b,button());
  assert.equal(state.explorers[1].money,150);
});

test("stationary furniture can be installed with zero funds, but cannot be carried out",async t=>{
  for(const kind of ["金庫","タンス"]){
    const {state,a,receive,click,button}=fixture(t,kind);
    assert.match((await receive(a,kind+"を持ち運ぶ")).content,/持ち運べません/);
    const form=await receive(a,kind+"を設置");
    assert.doesNotMatch(form.content,/扱い：/);
    await receive(a,"金額：0\n置き方：指定なし\n隠し方：なし"+(kind==="金庫"?"\n暗証番号：9911":""));
    await click(a,button());
    assert.equal(state.items[0].location,"saving");
    assert.equal(state.savings[0].amount,0);
    assert.equal(state.explorers[0].money,100);
    assert.match((await receive(a,kind+"を持ち出す")).content,/持ち運べません/);
    assert.equal(state.items[0].location,"saving");
  }
});

test("temporary furniture over the menu limit can still be placed",async t=>{
  const {state,a,receive,ops}=fixture(t,"タンス");
  for(let i=0;i<27;i++)state.items.push({...state.items[0],id:"held-"+i});
  const m=await receive(a,"タンスを設置");
  assert.equal(m.components[0].components[0].options.length,25);
  assert.equal(ops.length,0);
});

