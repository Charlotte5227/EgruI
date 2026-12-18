import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ChannelType } from "discord.js";
import { eventEmptyWindow } from "../src/event-sessions.js";

const logs = await mkdtemp(join(tmpdir(),"egrui-event-cleanup-"));
process.env.EGRUI_LOG_DIR = logs;
after(()=>rm(logs,{recursive:true,force:true}));
const { cleanEventThreads } = await import("../src/event-cleanup.js");

function fixture() {
  const room = {id:"event", discordParentChannelId:"parent", discordThreadId:"thread", discordControlMessageId:"panel",
    visitorIds:["past"], eventRun:{emptySince:0, rewardKeys:["paper"]}};
  const state = {rooms:[room], explorers:[], events:[{id:"outcome", eventRoomId:room.id}]};
  const db = {read:async()=>structuredClone(state), transact:async(key, mutate)=>{
    const draft = structuredClone(state);
    if (mutate(draft).changed) Object.assign(state,draft);
    return {state:structuredClone(state)};
  }};
  const deleted = [];
  const thread = {type:ChannelType.PrivateThread, guildId:"guild", parentId:"parent", ownerId:"bot",
    delete:async()=>deleted.push("thread")};
  const client = {user:{id:"bot"}, channels:{fetch:async()=>thread}};
  return {state, db, client, thread, deleted, sweep: now=>cleanEventThreads(client,db,{guildId:"guild"},now)};
}

test("last exit, return within the window and operator relocation restart the five-minute clock", async () => {
  const f=fixture(), t=eventEmptyWindow;
  await f.sweep(t-1);
  assert.deepEqual(f.deleted,[]);
  f.state.explorers.push({id:"arrived", status:"探索中", locationId:"event"});
  await f.sweep(t);
  assert.equal(f.state.rooms[0].eventRun.emptySince,null);
  f.state.explorers[0].locationId="next";
  await f.sweep(2*t);
  assert.equal(f.state.rooms[0].eventRun.emptySince,2*t);
  await f.sweep(3*t-1);
  assert.deepEqual(f.deleted,[]);
  await f.sweep(3*t);
  await f.sweep(4*t);
  assert.deepEqual(f.deleted,["thread"]);
  assert.equal(f.state.rooms[0].archived,true);
  assert.equal(f.state.rooms[0].discordThreadId,undefined);
  assert.deepEqual(f.state.rooms[0].eventRun.rewardKeys,["paper"]);
  assert.equal(f.state.events[0].id,"outcome");
});

test("restart completes a pending deletion after a permission failure or an already deleted thread", async () => {
  const f=fixture();
  f.thread.delete=async()=>{throw Object.assign(new Error("Missing Permissions"),{code:50013})};
  await f.sweep(eventEmptyWindow);
  assert.equal(f.state.rooms[0].eventRun.pendingThreadDeletion,"thread");
  assert.equal(f.state.rooms[0].discordThreadId,"thread");
  f.client.channels.fetch=async()=>{throw Object.assign(new Error("Unknown Channel"),{code:10003})};
  await f.sweep(2*eventEmptyWindow);
  assert.equal(f.state.rooms[0].discordThreadId,undefined);
  assert.ok(f.state.rooms[0].eventRun.threadDeletedAt);
});

test("a late arrival, a shared binding and a thread under a different parent are protected", async () => {
  const f=fixture();
  f.client.channels.fetch=async()=>{
    f.state.explorers.push({status:"探索中",locationId:"event"});
    return f.thread;
  };
  await f.sweep(eventEmptyWindow);
  f.state.explorers=[];
  f.client.channels.fetch=async()=>f.thread;
  f.state.rooms.push({id:"normal",discordThreadId:"thread"});
  await f.sweep(eventEmptyWindow);
  f.state.rooms.pop();
  f.thread.parentId="other-parent";
  await f.sweep(eventEmptyWindow);
  assert.deepEqual(f.deleted,[]);
  assert.equal(f.state.rooms[0].archived,undefined);
});
