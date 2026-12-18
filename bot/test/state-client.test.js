import { test } from "node:test";
import assert from "node:assert/strict";
import { StateClient } from "../src/state-client.js";

test("Discord transactions keep their order across a Web conflict and a lost acknowledgement",async t=>{
  let state={explorers:[{id:"a",money:100,_version:1}],botReceipts:[]};
  let writes=0;
  t.mock.method(globalThis,"fetch",async (_url,request)=>{
    if(request.method!=="POST")return Response.json(state);
    const patch=JSON.parse(request.body);
    if(++writes===1){
      state.explorers[0]={id:"a",money:90,_version:2};
      return new Response(null,{status:409});
    }
    assert.equal(patch.explorers[0]._version,state.explorers[0]._version);
    state={explorers:[{...patch.explorers[0],_version:patch.explorers[0]._version+1}],
      botReceipts:[...state.botReceipts,...patch.botReceipts]};
    if(writes===2)throw Error("ack lost");
    return Response.json({ok:true});
  });
  const client=new StateClient("https://example.invalid");
  const spend=(id,amount)=>client.transact(id,draft=>{
    const actor=draft.explorers[0];
    if(actor.money<amount)return {changed:false,value:"残高不足"};
    actor.money-=amount;
    return {changed:true,value:actor.money};
  });
  const results=await Promise.all([spend("first",50),spend("second",60),spend("third",10),spend("first",50)]);
  assert.deepEqual(results.map(result=>result.value),[40,"残高不足",30,40]);
  assert.equal(results[3].duplicate,true);
  assert.equal(state.explorers[0].money,30);
  assert.equal(writes,3);
  assert.deepEqual(state.botReceipts.map(row=>row.id),["first","third"]);
});

test("a handoff binding fits even when the world exceeds the POST limit", async t=>{
  const ticket={id:"case",status:"open",operatorStarterId:"thread",_version:6};
  const old={id:"expired",createdAt:0,_version:3};
  const state={rooms:[{id:"big",description:"あ".repeat(1_510_000)}],botHandoffs:[ticket,{id:"other"}],botReceipts:[old]};
  let posts=0;
  t.mock.method(globalThis,"fetch",async (_url,request)=>{
    if(request.method!=="POST")return Response.json(state);
    posts++;
    assert.ok(request.body.length<2000);
    const patch=JSON.parse(request.body);
    assert.deepEqual(Object.keys(patch).sort(),["botHandoffs","botReceipts","hardDelete"]);
    assert.deepEqual(patch.botHandoffs,[{...ticket,operatorThreadId:"thread"}]);
    assert.deepEqual(patch.hardDelete,[{collection:"botReceipts",id:"expired",_version:3}]);
    Object.assign(ticket,patch.botHandoffs[0]);
    state.botReceipts=patch.botReceipts;
    return Response.json({ok:true});
  });
  const db=new StateClient("https://example.invalid");
  const bind=()=>db.transact("link",draft=>{
    draft.botHandoffs[0].operatorThreadId="thread";
    return {changed:true,value:{saved:true}};
  });
  assert.equal((await bind()).value.saved,true);
  assert.equal((await bind()).duplicate,true);
  assert.equal(posts,1);
});

test("an oversized individual change fails once and releases the queue", async t=>{
  let posts=0;
  t.mock.method(globalThis,"fetch",async (_url,req)=>{
    if(req.method!=="POST")return Response.json({});
    return ++posts===1 ? new Response(null,{status:413}) : Response.json({ok:true});
  });
  const db=new StateClient("https://example.invalid");
  await assert.rejects(db.transact("large",()=>({changed:true})),/413/);
  await db.transact("small",()=>({changed:true}));
  assert.equal(posts,2);
});
