import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDoorPrice, doorPriceRanges } from "../src/door-prices.js";
import { eventsForDoor, passesDoorRate } from "../src/event-rules.js";
import { handleCommand, handleModal, refreshRoomDoorPrices } from "../src/commands.js";
import { initKeeper, keeperPrompt, personality, roomTheme } from "../src/story.js";
import { initialItemPrice } from "../src/shop.js";
import { selectRulings } from "../src/rulings.js";

test("door bands exclude gaps and change exactly at 25 and 75", () => {
  for (const depth of [0, 1, 24, 25, 26, 74, 75, 76, 100, 10000]) {
    const bands = new Set();
    for (let n = 0; n < 1000; n++) {
      for (const sample of [0, 0.999999999]) {
        const draws = [n / 1000, sample];
        const price = nextDoorPrice(depth, () => draws.shift());
        if (price >= 50 && price <= 200) bands.add("cheap");
        else if (price >= 500 && price <= 1000) bands.add("middle");
        else { assert.ok(price >= 2000 && price <= 20000); bands.add("high"); }
      }
    }
    assert.equal(bands.has("cheap"), depth < 25);
    assert.equal(bands.has("middle"), depth < 75);
    assert.ok(bands.has("high"));
  }
  const highAt = (d, q) => { const draws = [0.999999, q]; return nextDoorPrice(d, () => draws.shift()); };
  for (const q of [0, 0.5, 0.999999]) {
    assert.ok(highAt(75,q) > highAt(25,q));
    assert.ok(highAt(10000,q) >= highAt(75,q));
  }
  assert.equal(highAt(0,0),2000);
  assert.equal(highAt(10000,0.999999),20000);
});

test("through depth 50 at least one usable door has an ordinary price, including repairs", t=>{
  t.mock.method(Math,"random",()=>0.99999);
  for (const depth of [0,24,25,49,50,51,74,75]) {
    const room={depth,doors:[{status:"closed",price:600},{price:2300,destinationId:"old"},{price:""}]};
    for (const missingOnly of [true,false,false]) {
      refreshRoomDoorPrices(room,missingOnly);
      assert.equal(room.doors[0].price,600);
      assert.equal(room.doors[1].destinationId,"old");
      if (missingOnly) assert.equal(room.doors[1].price,2300);
      assert.equal(room.doors.slice(1).some(d=>d.price>=500 && d.price<=1000),depth<=50);
    }
  }
  const old={depth:50,doors:[{status:"closed",price:800},{price:2400},{status:"閉鎖",price:100}]};
  assert.ok(refreshRoomDoorPrices(old,true));
  assert.equal(old.doors[1].price,1000);
  assert.equal(refreshRoomDoorPrices(old,true),false);
  const closed={depth:50,doors:Array.from({length:3},()=>({status:"閉鎖",price:2500}))};
  assert.equal(refreshRoomDoorPrices(closed),false);
  assert.equal(refreshRoomDoorPrices({eventRun:{},doors:[]}),false);
});

test("configured price ranges apply to ordinary guarantees, deep floors and event selection",t=>{
  const row={id:"door-price-ranges",cheapMin:0,cheapMax:5,normalMin:10,normalMax:10,highMin:15,highMax:45};
  const state={operatorSettings:[row,{id:"event-frequency",percent:100}]};
  t.mock.method(Math,"random",()=>0.99999);
  assert.equal(nextDoorPrice(0,()=>0,doorPriceRanges(state)),0);
  for(const depth of [0,25,50,51,75]){
    const room={depth,doors:[{status:"closed",price:99}]};
    refreshRoomDoorPrices(room,false,state);
    assert.equal(room.doors[0].price,99);
    assert.equal(room.doors.some(d=>d.price===10),depth<=50);
    assert.ok(room.doors.slice(1).every(d=>d.price===10 || d.price>=15 && d.price<=45));
  }
  const event={id:"t",eventRules:{cheapChance:0,normalChance:100,highChance:0}};
  assert.ok(passesDoorRate(state,event,"room",1,10));
  assert.equal(passesDoorRate(state,event,"room",1,4),false);
  assert.equal(passesDoorRate(state,event,"room",1,15),false);
  assert.ok(nextDoorPrice(1000,Math.random,row)>nextDoorPrice(0,Math.random,row));
  assert.equal(doorPriceRanges({operatorSettings:[{...row,normalMin:4}]}).normalMin,500);
});

test("inclusive depth cutoffs and tiered price caps keep the original door type for events",t=>{
  const policy={id:"door-depth-rules",cheapEnd:1,normalEnd:null,highEnd:4,caps:[{through:3,max:75},{through:6,max:150}]};
  const event={id:"high",isEventTemplate:true,eventRules:{cheapChance:0,normalChance:0,highChance:100}};
  const state={operatorSettings:[policy,{id:"event-frequency",percent:100}],events:[event]};
  let sample=0.99999;
  t.mock.method(Math,"random",()=>sample);
  for (const [depth,max] of [[3,75],[4,150],[5,150],[6,150],[7,1000],[99,1000]]) {
    const room={id:"source",depth,doors:[]};
    refreshRoomDoorPrices(room,false,state);
    assert.ok(room.doors.every(d=>d.price===max));
    assert.ok(room.doors.some(d=>d.priceBand==="normal"));
    assert.equal(room.doors.some(d=>d.priceBand==="high"),depth<=4);
    for (const [i,d] of room.doors.entries()){
      assert.equal(eventsForDoor(state,{},room,d.price,i+1).choices.includes(event),d.priceBand==="high");
      assert.equal(passesDoorRate(state,event,room.id,i+1,d.price,false,d),d.priceBand==="high");
    }
  }
  sample=0;
  for(const depth of [1,2]){
    const room={depth,doors:[]};
    refreshRoomDoorPrices(room,false,state);
    assert.equal(room.doors.some(d=>d.priceBand==="cheap"),depth===1);
  }
  policy.cheapEnd=null;policy.normalEnd=10;
  const deep={depth:100,doors:[]};refreshRoomDoorPrices(deep,false,state);
  assert.ok(deep.doors.every(d=>d.priceBand==="cheap"));
});

test("each help topic opens from the slash command and returns one private answer", async () => {
  const modal = await handleCommand({commandName:"help", showModal: x => x});
  const select = modal.components[0].component;
  assert.equal(select.type,3);
  const answers = new Set();
  for (const option of select.options) {
    const answer = await handleModal({ customId: modal.custom_id,
      fields:{getStringSelectValues:key=>{assert.equal(key,select.custom_id); return [option.value]}}, reply:x=>x });
    assert.equal(answer.flags,64);
    assert.ok(answer.content.startsWith("**"+option.label+"**"));
    answers.add(answer.content);
  }
  assert.equal(answers.size,9);
  assert.match([...answers].find(answer=>answer.includes("イベントを進める")),/自動的に決着/);
  assert.match([...answers].find(answer=>answer.includes("持ち物を運ぶ")),/9点まで/);
});

test("shopkeepers have varied generation prompts and keep authored personalities", () => {
  const prompts = Array.from({length:32}, (_, i)=>keeperPrompt("room-"+i));
  assert.ok(new Set(prompts).size > 20);
  assert.equal(prompts[0],keeperPrompt("room-0"));
  assert.equal(personality({id:"old",persona:"夢見がちな店主"}),"夢見がちな店主");
  const keeper = {id:"old",persona:"夢見がちな店主"};
  initKeeper(keeper,"規律に厳しい監督");
  assert.equal(keeper.persona,"夢見がちな店主");
});

test("a door gets a stable room theme independent of the room it came from", () => {
  const samples = Array.from({length:100},(_,i)=>roomTheme({id:"room-"+i},1)[0]);
  for (const key of ["暮らし","余白","夢","現実のずれ","工業"]) assert.ok(samples.includes(key),key);
  assert.ok(samples.filter(key=>key==="工業").length<20);
  assert.equal(roomTheme({id:"room-0"},1)[0],samples[0]);
  assert.notEqual(roomTheme({id:"room-0",generationTheme:samples[0]},1)[0],samples[0]);
});

test("indicative prices stay in the rank range and agree between stores before settlement", () => {
  for (const [rank,min,max] of [["リター",0,5],["ジャンク",3,50],["コモン",50,500],["レア",500,1000],["エピック",1000,100000]]) {
    const prices = new Set();
    for (let n=0;n<25;n++) {
      const item = {id:"shop1-"+n,name:"商品"+n,rank};
      const amount = initialItemPrice(item);
      assert.ok(amount>=min&&amount<=max);
      assert.equal(initialItemPrice({...item,id:"shop2-"+n}),amount);
      prices.add(amount);
    }
    assert.ok(prices.size>1);
  }
  assert.equal(initialItemPrice({name:"特殊品",rank:"リリック"}),undefined);
});

test("a one-off forced passage is omitted from later rulings and available during its own resumption", () => {
  const exception={status:"approved",appliesTo:"global",sourceHandoffId:"case",ruling:"水圧で一番高い扉に流す。"};
  const regular={status:"approved",appliesTo:"global",ruling:"迷惑な客を店員が口頭で注意する。"};
  const ctx={state:{aiRulings:[exception,regular]},query:"店員 迷惑な客"};
  assert.deepEqual(selectRulings(ctx),[regular]);
  assert.deepEqual(selectRulings({...ctx,resumeId:"case"}),[exception,regular]);
});
