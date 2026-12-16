import { ChannelType } from "discord.js";
import { runRoomSerial } from "./room-queue.js";
import { recordRuntimeError } from "./runtime-log.js";

const scopes = new Map([
  ["今回のみ","once"], ["今回限り","once"], ["今回だけ","once"],
  ["今後の判断に使う","global"], ["今後も適用","global"], ["共通判断基準","global"],
  ["探索者固有","explorer"], ["部屋固有","room"],
]);
export const rulingTemplate = "今回のみ\n裁定：杖で触れた段差の形が分かる\n理由：手に感触が伝わるため";
const instructions = "このスレッドに3行で返信してください。1行目は「今回のみ」「今後の判断に使う」「探索者固有」「部屋固有」から選びます。\n" +
  "例\n" + rulingTemplate + "\n必要なら「条件：…」「必須携帯品：…」も追記できます。裁定は依頼元に届きます。\n" +
  "処理済みの案件を一覧から外すだけなら「対応済み」と送ってください。";

export function parseRuling(text) {
  const lines = String(text || "").trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (lines.length===1 && lines[0]==="対応済み") return { closeOnly:true };
  const scope = lines.shift()?.replace(/^(?:適用範囲|範囲|適用)\s*[:：]\s*/u,"");
  const appliesTo = scopes.get(scope);
  if (!appliesTo) return null;
  if (lines.length===2 && lines.every(line=>!/^(裁定|判断|理由|条件|適用条件|必須携帯品)\s*[:：]/u.test(line))) {
    lines[0]="裁定："+lines[0]; lines[1]="理由："+lines[1];
  }
  const fields = {};
  const keys = {裁定:"ruling",判断:"ruling",理由:"rationale",条件:"condition",適用条件:"condition",必須携帯品:"requiredItem"};
  let field;
  for (const line of lines) {
    const match = /^(裁定|判断|理由|条件|適用条件|必須携帯品)\s*[:：]\s*(.*)$/u.exec(line);
    if (match) {
      field = keys[match[1]];
      if (Object.hasOwn(fields,field)) return null;
      fields[field] = match[2];
    } else if (field) fields[field] += "\n"+line;
    else return null;
  }
  if (!fields.ruling?.trim() || !fields.rationale?.trim()) return null;
  if (fields.ruling.length>700 || fields.rationale.length>1000 || fields.condition?.length>400 || fields.requiredItem?.length>100) return null;
  return { appliesTo, ...fields };
}

const find = (state,id) => state.botHandoffs?.find(h=>h.id===id);
const settings = state => state.operatorSettings?.find(s=>s.id==="global") || {};
async function fetchKnown(fetch) {
  try { return await fetch(); }
  catch (error) { if ([10003,10008].includes(Number(error.code))) return null; throw error; }
}

async function saveBinding(db,id,fields) {
  const result = await db.transact("handoff-link:"+id+":"+Object.values(fields).join(":"),draft=>{
    const ticket = find(draft,id);
    if (ticket?.status!=="open") return {changed:false};
    Object.assign(ticket,fields);
    return {changed:true,value:{saved:true}};
  });
  return !!result.value?.saved;
}

function threadNotice(ticket,roleId,detail) {
  const mention = roleId ? "<@&"+roleId+">" : "運営";
  const lines = [mention+"　**運営確認 "+ticket.id+"**", instructions,
    "依頼者 <@"+ticket.requesterDiscordId+">　／　場所 "+(ticket.roomThreadId?"<#"+ticket.roomThreadId+">":ticket.roomId||"未特定"),
    "状況　"+(ticket.caseSummary || "記録なし"), "判断に迷った点　"+(ticket.uncertainPoint || "記録なし")];
  if (ticket.aiReason) lines.push("AIからの補足　"+ticket.aiReason);
  if (detail) lines.push("DMの依頼内容　"+detail);
  if (!detail && ticket.scope==="dm") lines.push("必要に応じて探索者の会話ログを確認してください。");
  return {content:lines.join("\n").slice(0,1990),
    allowedMentions:{parse:[],roles:roleId?[roleId]:[]},nonce:"notice-"+ticket.id,enforceNonce:true};
}

// A thread started from a message has that message's ID. Save the starter before
// creating the thread so a restart can finish the same job without making a second thread.
export function ensureHandoffThread(client,db,config,id,detail="") {
  return runRoomSerial("handoff-thread:"+id, async()=>{
    const state=await db.read(), ticket=find(state,id);
    if (ticket?.status!=="open") return;
    const cfg=settings(state);
    const parentId=ticket.operatorParentId || cfg.operatorChannelId || config.operatorChannelId;
    if (!parentId) return;
    const parent=await client.channels.fetch(parentId);
    if (parent?.type!==ChannelType.GuildText || ((ticket.guildId || config.guildId) && parent.guildId!==(ticket.guildId || config.guildId)))
      throw Error("運営通知先のサーバー・テキストチャンネルを確認してください。");
    let thread = ticket.operatorThreadId && await fetchKnown(()=>client.channels.fetch(ticket.operatorThreadId,{force:true}));
    if (thread && thread.parentId!==parent.id) throw Error("受付のスレッドと運営通知先が一致しません。");
    if (thread && ticket.operatorNoticeId) return;
    if (!thread) {
      let starter=ticket.operatorStarterId && await fetchKnown(()=>parent.messages.fetch(ticket.operatorStarterId));
      // If a previously created thread was deleted, Discord may keep its starter.
      if (!starter || (ticket.operatorThreadId && !thread)) {
        starter=await parent.send({content:"運営確認 "+id,allowedMentions:{parse:[]},nonce:"open-"+id,enforceNonce:true});
        if (!await saveBinding(db,id,{operatorParentId:parent.id,operatorStarterId:starter.id,operatorThreadId:"",operatorNoticeId:""})) return;
      }
      thread=await fetchKnown(()=>client.channels.fetch(starter.id,{force:true}));
      if (!thread) thread=await starter.startThread({name:"運営確認 "+id});
      if (!await saveBinding(db,id,{operatorThreadId:thread.id})) return;
    }
    if (thread.archived) await thread.setArchived(false);
    // If posting succeeded just before a crash, recover the original first notice.
    const first=(await thread.messages.fetch({after:thread.id,limit:1})).first();
    const posted=first?.author?.id===client.user.id && first.content.includes("**運営確認 "+id+"**");
    const sent=posted ? first : await thread.send(threadNotice(ticket,cfg.operatorRoleId || config.operatorRoleIds[0],detail));
    await saveBinding(db,id,{operatorNoticeId:sent.id});
  });
}

const closedLimit = 20;
const finished = ticket => ["resolved","handled"].includes(ticket?.status);
function sameClosedTicket(live,ticket) {
  return finished(live) && live.operatorThreadId===ticket.operatorThreadId &&
    live.operatorStarterId===ticket.operatorThreadId && live.operatorParentId===ticket.operatorParentId &&
    live.resolvedAt===ticket.resolvedAt && !live.operatorThreadRemovedAt;
}

async function markThread(db,ticket,field) {
  await db.transact(["handoff",field,ticket.id,ticket.operatorThreadId].join(":"),draft=>{
    const live=find(draft,ticket.id);
    if (!sameClosedTicket(live,ticket) || live[field]) return {changed:false};
    live[field]=new Date().toISOString();
    return {changed:true};
  });
}

async function ownedThread(client,config,ticket) {
  const thread=await fetchKnown(()=>client.channels.fetch(ticket.operatorThreadId,{force:true}));
  if (!thread) return null;
  if (!thread.isThread?.() || thread.type!==ChannelType.PublicThread || thread.ownerId!==client.user.id ||
      thread.id!==ticket.operatorStarterId || thread.parentId!==ticket.operatorParentId ||
      (ticket.guildId && thread.guildId!==ticket.guildId) || (config.guildId && thread.guildId!==config.guildId))
    throw Error("受付記録とBotが作成した運営スレッドが一致しません。");
  const starter=await thread.parent.messages.fetch({message:thread.id,force:true});
  if (starter.author.id!==client.user.id || starter.content!=="運営確認 "+ticket.id)
    throw Error("受付番号と親チャンネルの開始メッセージが一致しません。");
  return thread;
}

// Count only existing, verified operator threads. Automatic Discord archival of an
// unanswered case must never count toward retention.
export function maintainClosedThreads(client,db,config,verifyExisting=false) {
  return runRoomSerial("closed-operator-threads",async()=>{
    const state=await db.read();
    const rows=(state.botHandoffs || []).filter(h=>finished(h) && h.operatorThreadId &&
      h.operatorStarterId===h.operatorThreadId && !h.operatorThreadRemovedAt &&
      Number.isFinite(Date.parse(h.resolvedAt)) && (!config.guildId || !h.guildId || h.guildId===config.guildId));
    if (!verifyExisting && rows.length<=closedLimit && rows.every(h=>h.operatorThreadClosedAt)) return;
    const byGuild=new Map();
    for (const ticket of rows) {
      try {
        const thread=await runRoomSerial("handoff-thread:"+ticket.id,async()=>{
          const thread=await ownedThread(client,config,ticket);
          if (!thread) { await markThread(db,ticket,"operatorThreadRemovedAt"); return null; }
          if (!thread.archived) await thread.setArchived(true,"運営対応完了");
          if (!ticket.operatorThreadClosedAt) await markThread(db,ticket,"operatorThreadClosedAt");
          return thread;
        });
        if (!thread) continue;
        if (!byGuild.has(thread.guildId)) byGuild.set(thread.guildId,[]);
        byGuild.get(thread.guildId).push(ticket);
      } catch(error) { await recordRuntimeError("完了スレッドを閉じられません",error,{id:ticket.id}); }
    }
    for (const tickets of byGuild.values()) {
      tickets.sort((a,b)=>Date.parse(a.resolvedAt)-Date.parse(b.resolvedAt) || a.id.localeCompare(b.id));
      const remaining=new Set(tickets.map(h=>h.operatorThreadId));
      for (const ticket of tickets) {
        if (remaining.size<=closedLimit) break;
        try {
          const fresh=await db.read();
          const closed=new Set((fresh.botHandoffs||[]).filter(h=>finished(h) && !h.operatorThreadRemovedAt).map(h=>h.operatorThreadId));
          for (const id of remaining) if (!closed.has(id)) remaining.delete(id);
          if (remaining.size<=closedLimit) break;
          if (!sameClosedTicket(find(fresh,ticket.id),ticket)) continue;
          const thread=await ownedThread(client,config,ticket);
          if (thread && !thread.archived) break;
          if (thread) await thread.delete("完了した運営スレッドを新しい20件まで保存");
          await markThread(db,ticket,"operatorThreadRemovedAt");
          remaining.delete(ticket.operatorThreadId);
        } catch(error) {
          await recordRuntimeError("完了スレッドを整理できません",error,{id:ticket.id});
          break;
        }
      }
    }
  });
}

export async function syncHandoffThreads(client,db,config,verifyExisting=false) {
  return runRoomSerial("sync-operator-threads",async()=>{
    const state=await db.read();
    await maintainClosedThreads(client,db,config,verifyExisting);
    if (!settings(state).operatorChannelId && !config.operatorChannelId) return;
    for (const h of state.botHandoffs || []) {
      if (h.status!=="open" || (!verifyExisting && h.operatorNoticeId)) continue;
      try { await ensureHandoffThread(client,db,config,h.id); }
      catch(error) { await recordRuntimeError("運営スレッドの作成",error,{id:h.id}); }
    }
  });
}
