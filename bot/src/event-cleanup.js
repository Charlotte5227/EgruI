import { randomUUID } from "node:crypto";
import { ChannelType } from "discord.js";
import { eventEmptyWindow, eventOccupants } from "./event-sessions.js";
import { recordRuntimeError } from "./runtime-log.js";

function nextStep(state, room, now) {
  if (!room?.eventRun || room.voided || !room.discordThreadId) return;
  const run = room.eventRun;
  const occupied = eventOccupants(state, room).length > 0;
  if (room.archived) {
    if (!occupied && run.pendingThreadDeletion === room.discordThreadId) return "delete";
    return;
  }
  if (occupied) return run.emptySince != null ? "reset" : undefined;
  if (!Number.isFinite(run.emptySince)) return "start";
  if (now - run.emptySince >= eventEmptyWindow) return "delete";
}

function uniqueBinding(state, room, threadId) {
  return room?.discordThreadId === threadId && !state.rooms.some(r => r.id !== room.id && r.discordThreadId === threadId);
}

async function cleanRoom(client, db, config, candidate, step, now) {
  const {id, discordThreadId:threadId} = candidate;
  const find = state => state.rooms.find(r => r.id === id);
  if (step !== "delete") {
    await db.transact("event-empty:" + randomUUID(), draft => {
      const room = find(draft);
      if (nextStep(draft, room, now) !== step) return {changed:false};
      room.eventRun.emptySince = step === "start" ? now : null;
      return {changed:true};
    });
    return;
  }

  let thread;
  try {
    thread = await client.channels.fetch(threadId, {force:true});
    if (!thread || thread.type !== ChannelType.PrivateThread || thread.ownerId !== client.user.id ||
        (config.guildId && thread.guildId !== config.guildId) || thread.parentId !== candidate.discordParentChannelId)
      throw new Error("イベント部屋に紐づくBot所有のプライベートスレッドを確認できません。");
  } catch (error) {
    if (Number(error.code) !== 10003) throw error;
  }

  // Reserve the expired run before the Discord side effect. A restart retries the same ID.
  const claim = await db.transact("event-close:" + randomUUID(), draft => {
    const room = find(draft);
    if (!uniqueBinding(draft, room, threadId) || nextStep(draft, room, now) !== "delete" ||
        room.discordParentChannelId !== candidate.discordParentChannelId || room.archived) return {changed:false};
    room.archived = true;
    room.eventRun.pendingThreadDeletion = threadId;
    return {changed:true};
  });
  const live = find(claim.state);
  if (!uniqueBinding(claim.state, live, threadId) || !live.archived || live.eventRun?.pendingThreadDeletion !== threadId ||
      live.discordParentChannelId !== candidate.discordParentChannelId || nextStep(claim.state, live, now) !== "delete") return;
  try {
    if (thread) await thread.delete("最後の探索者が退出して5分経過したイベントスレッドを削除");
  } catch (error) {
    if (Number(error.code) !== 10003) throw error;
  }
  await db.transact("event-thread-deleted:" + id + ":" + threadId, draft => {
    const room = find(draft);
    if (!room?.archived || room.discordThreadId !== threadId || room.eventRun?.pendingThreadDeletion !== threadId) return {changed:false};
    delete room.eventRun.pendingThreadDeletion;
    room.eventRun.threadDeletedAt = new Date().toISOString();
    delete room.discordThreadId;
    delete room.discordControlMessageId;
    return {changed:true};
  });
}

export async function cleanEventThreads(client, db, config, now = Date.now()) {
  const state = await db.read();
  for (const room of state.rooms) {
    const step = nextStep(state, room, now);
    if (!step) continue;
    try {
      await cleanRoom(client, db, config, room, step, now);
    } catch (error) {
      await recordRuntimeError("イベントスレッドの削除 " + room.id, error, {roomId:room.id, threadId:room.discordThreadId});
    }
  }
}
