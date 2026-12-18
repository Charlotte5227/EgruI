import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { askAI } from "../src/ai.js";
import { createMeter, tokenCounts } from "../src/usage.js";
import { StateClient } from "../src/state-client.js";

test("provider totals count cache and thoughts once", () => {
  const expected={ input:120, cached:20, output:30, thoughts:10, written:0 };
  assert.deepEqual(tokenCounts("gemini",{total_input_tokens:120,total_cached_tokens:20,total_output_tokens:20,total_thought_tokens:10}),expected);
  assert.deepEqual(tokenCounts("openai",{input_tokens:120,input_tokens_details:{cached_tokens:20},output_tokens:30,output_tokens_details:{reasoning_tokens:10}}),expected);
  assert.deepEqual(tokenCounts("claude",{input_tokens:95,cache_read_input_tokens:20,cache_creation_input_tokens:5,output_tokens:30}),{...expected,thoughts:0,written:5});
  assert.deepEqual(tokenCounts("local",{prompt_tokens:120,completion_tokens:30}),{...expected,cached:0,thoughts:0});
  assert.equal(tokenCounts("gemini",{}),null);
  assert.equal(tokenCounts("gemini",{total_input_tokens:1,total_output_tokens:2,total_cached_tokens:5}),null);
});

test("measurement uses the original reply, keeps credentials and text out of telemetry, and never waits for uploads",async t=>{
  const seen=[];
  const config={geminiApiKey:"not-a-real-key",geminiModel:"gemini-3.8-flash",aiTimeoutMs:5000,
    usageMeter:{record(x){seen.push(x);return new Promise(()=>{});}}};
  let calls=0;
  t.mock.method(globalThis,"fetch",async()=>{
    calls++;
    if(calls===3)throw Error("test network failure");
    return Response.json({output_text:calls===1?"test output":"",usage:{total_input_tokens:10,total_output_tokens:3}});
  });
  const req={config,role:"progress",category:"guide",input:"private sentence"};
  assert.equal(await askAI(req),"test output");
  await assert.rejects(askAI(req),/応答が空/);
  await assert.rejects(askAI(req),/network failure/);
  assert.equal(calls,3);
  assert.equal(seen[0].category,"guide");
  assert.deepEqual(seen.map(x=>x.failed),[false,true,true]);
  assert.equal(seen[1].usage.total_input_tokens,10);
  assert.doesNotMatch(JSON.stringify(seen),/private sentence|not-a-real-key|test output/);
});

test("durable snapshots survive a lost acknowledgement, VM restart and midnight JST", async t=>{
  const directory=await mkdtemp(join(tmpdir(),"egrui-meter-"));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  let now=Date.parse("2026-12-31T14:59:59Z"),posts=0;
  const remote=new Map();
  const request=async(url,opts)=>{
    assert.equal(url,"https://test.invalid/api/state");
    if(opts.method==="GET")return Response.json({operatorSettings:[...remote.values()]});
    const body=JSON.parse(opts.body);
    assert.deepEqual(Object.keys(body),["operatorSettings"]);
    for(const row of body.operatorSettings){
      assert.equal(row._version,remote.get(row.id)?._version||0);
      remote.set(row.id,{...row,_version:row._version+1});
    }
    if(++posts===1)throw Error("ack lost");
    return Response.json({ok:true});
  };
  t.mock.method(console,"warn",()=>{});
  const make=()=>createMeter("https://test.invalid",{directory,clock:()=>now,background:false,request});
  const sample={category:"room",provider:"gemini",model:"gemini-3.8-flash",
    usage:{total_input_tokens:5000,total_cached_tokens:1000,total_output_tokens:200,total_thought_tokens:250}};
  let meter=make();
  await Promise.all([meter.record(sample),meter.record(sample)]);
  await meter.flush();
  assert.equal(posts,1);
  assert.equal(JSON.parse(await readFile(join(directory,"2026-12.json"))).dirty,true);
  meter=make();
  await meter.flush();
  assert.equal(posts,1);
  await meter.record({...sample,usage:undefined,failed:true});
  now+=1000;
  await meter.record(sample);
  await Promise.all([meter.flush(),meter.flush()]);
  assert.equal(posts,2);
  assert.equal(remote.size,2);
  const [dec,jan]=remote.values();
  assert.deepEqual(dec.rows[0],[31,"gemini","gemini-3.8-flash","room",3,10000,2000,900,500,1,1,0]);
  assert.equal(jan.month,"2027-01"); assert.equal(jan.rows[0][0],1);
  assert.equal(jan.rows[0][4],1);
});

test("game writes do not write back stale metering snapshots",async t=>{
  let post;
  t.mock.method(globalThis,"fetch",async(url,request)=>{
    if(request.method==="POST"){post=JSON.parse(request.body);return Response.json({ok:true});}
    return Response.json({operatorSettings:[{id:"global"},{kind:"aiUsageV1",id:"meter"}]});
  });
  await new StateClient("https://test.invalid").transact("id",draft=>{
    draft.operatorSettings[0].gameMode="running";
    draft.operatorSettings[1].tokens=12;
    return {changed:true,value:{}};
  });
  assert.deepEqual(post.operatorSettings,[{id:"global",gameMode:"running"}]);
});
