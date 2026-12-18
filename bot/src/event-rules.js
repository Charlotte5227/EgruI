import { createHash } from "node:crypto";
import { activeRow,catalogItems,itemKey } from "./catalog.js";

import { doorPriceRanges, priceBand } from "./door-prices.js";

const depth=r=>r.isInitial?0:Number(r.depth);
const within=(value,lo,hi)=>value>=(lo??0)&&value<=(hi??Infinity);
const names=s=>String(s||"").split(/[,、\n]/u).map(x=>x.trim()).filter(Boolean);
const choose=list=>list[Math.floor(Math.random()*list.length)];

export function matchesEvent(state,actor,at,price,event,joiningRunId){
  const r=event.eventRules||{};
  if(!activeRow(event)||!event.isEventTemplate)return false;
  if(r.trigger==="fixed" && r.fixedDepth!==at)return false;
  if(!within(at,r.minDepth,r.maxDepth)||!within(price,r.minPrice,r.maxPrice)||
     !within(Number(actor.money||0),r.minMoney,r.maxMoney))return false;
  if(r.frequency==="once" || r.frequency==="person"){
    if(state.events.some(x=>activeRow(x)&&x.templateId===event.id&&!(joiningRunId && r.frequency==="once" && x.eventRoomId===joiningRunId)&&(r.frequency==="once"||x.explorerId===actor.id)))return false;
  }
  const missing=new Set(actor.missingParts||[]);
  if(names(r.missing).some(p=>!missing.has(p))||names(r.intact).some(p=>missing.has(p)))return false;
  if(r.hasItems||r.noItems){
    const items=new Set((state.items||[]).filter(x=>activeRow(x)&&x.ownerId===actor.id&&(!x.location||x.location==="explorer")).map(x=>itemKey(x.name)));
    if(names(r.hasItems).some(p=>!items.has(itemKey(p)))||names(r.noItems).some(p=>items.has(itemKey(p))))return false;
  }
  return true;
}

// Eligibility uses the prospective floor before any warp, and the balance before paying.
export const rateKeyForDoor = (price, ranges, door) => priceBand(price,ranges,door) + "Chance";

// Revalidation and retries must reproduce the original door's draws.
function doorRoll(roomId, doorNumber, eventId, purpose) {
  const seed = JSON.stringify([roomId,doorNumber,eventId,purpose]);
  return createHash("sha256").update(seed).digest().readUInt32BE() / 2**32;
}

function defaultEventSlot(state, sourceId, doorNumber) {
  const percent = state.operatorSettings?.find(row => row.id === "event-frequency")?.percent;
  const rate = Number.isFinite(percent) && percent >= 0 && percent <= 100 ? percent : 20;
  return doorRoll(sourceId, doorNumber, null, "optional-slot") < rate / 100;
}

function eventWeight(event, price, ranges, door) {
  const value = event.eventRules?.[rateKeyForDoor(price,ranges,door)];
  if (value == null || value === "") return null;
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw Error("イベント「"+event.title+"」の選択の重みを確認してください。");
  return value;
}

export function passesDoorRate(state, event, sourceId, doorNumber, price, joining = false, door) {
  // An assigned route keeps its event. Joining an existing session is not a new encounter.
  return joining || event.eventRules?.trigger === "fixed" ||
    (defaultEventSlot(state, sourceId, doorNumber) && eventWeight(event,price,doorPriceRanges(state),door) !== 0);
}

function optionalChoices(state, actor, source, price, doorNumber, candidates){
  if (!defaultEventSlot(state,source.id,doorNumber)) return [];
  const ranges=doorPriceRanges(state);
  let pool=candidates.map(event=>({event,weight:eventWeight(event,price,ranges,source.doors?.[doorNumber-1])})).filter(row=>row.weight!==0);
  if (pool.length>1){
    const last=(state.events||[]).reduce((latest,row)=>
      activeRow(row)&&row.explorerId===actor.id&&row.templateId&&row.eventRoomId&&
      (!latest||row.at>latest.at)?row:latest,null);
    if(last)pool=pool.filter(row=>row.event.id!==last.templateId);
  }
  // Retain the narrator's choice when the operator hasn't weighted any eligible candidate.
  if (pool.every(row=>row.weight===null)) return pool.map(row=>row.event);
  pool.sort((a,b)=>a.event.id<b.event.id?-1:a.event.id>b.event.id?1:0);
  const total=pool.reduce((sum,row)=>sum+(row.weight??10),0);
  let ticket=doorRoll(source.id,doorNumber,null,"event-choice")*total;
  for(const row of pool){
    ticket-=row.weight??10;
    if(ticket<0)return [row.event];
  }
  return [pool[pool.length-1].event];
}

export function eventsForDoor(state,actor,source,price,doorNumber=1){
  const at=depth(source)+1;
  const candidates=(state.events||[]).filter(e=>matchesEvent(state,actor,at,price,e));
  const fixed=candidates.filter(e=>e.eventRules?.trigger==="fixed");
  if(fixed.length>1)throw Error("同じ深度で固定イベントの条件が重複しています。");
  const choices=fixed.length?fixed:optionalChoices(state,actor,source,price,doorNumber,candidates);
  const required=choices.length===1?choices[0]:undefined;
  const items=new Map(catalogItems(state).map(i=>[i.id,i]));
  const catalog=choices.map(e=>{
    const r=e.eventRules||{};
    return {id:e.id,title:e.title,description:e.description||"",priceGuidance:e.priceGuidance||"価格の目安なし",
      fixed:!!fixed.length, drawn:!fixed.length&&e===required, reward:r.reward==="items"?(r.rewardIds||[]).map(id=>items.get(id)?.name||"設定要確認"):r.reward||"ai",
      money:r.moneyDelta,body:r.bodyMode,lose:r.lose,restore:r.restore,warp:r.warp||"ai",death:r.death||"ai"};
  });
  return {choices,fixed:fixed[0],required,catalog,at};
}

function warpTarget(state,source,at,r,suggested){
  if(!r.warp||r.warp==="ai")return {depth:suggested??null};
  if(r.warp==="none")return {depth:null};
  const lo=Math.max(0,r.warpMin??0,at-(r.distance??10000),r.direction==="deep"?at+1:0);
  const hi=Math.min(10000,r.warpMax??10000,at+(r.distance??10000),r.direction==="shallow"?at-1:10000);
  if(r.warp==="existing"){
    const pool=state.rooms.filter(x=>activeRow(x)&&!x.eventRun&&x.id!==source.id&&Number.isSafeInteger(depth(x))&&within(depth(x),lo,hi));
    if(pool.length){
      const preferred=pool.filter(x=>depth(x)===suggested);
      const room=choose(preferred.length?preferred:pool);
      return {depth:depth(room),id:room.id};
    }
  }else if(r.warp==="new"){
    const pool=[];
    for(let n=lo;n<=hi;n++)if(n!==at)pool.push(n);
    if(pool.length)return {depth:pool.includes(suggested)?suggested:choose(pool)};
  }
  if(r.noTarget==="operator")throw Error("条件に合うワープ先がありません。");
  return {depth:null,skipped:true};
}

export function resolveEvent(state,source,event,proposed,ordinary){
  const r=event.eventRules||{};
  const raw={...proposed};
  const approved=catalogItems(state);
  let allowed=ordinary;
  if(r.reward==="items"){
    const selected=(r.rewardIds||[]).map(id=>approved.find(i=>i.id===id));
    if(!selected.length||selected.length>4||selected.some(x=>!x)||new Set(selected.map(x=>itemKey(x.name))).size!==selected.length)
      throw Error("指定報酬の採用状態・重複を確認してください。");
    allowed=selected;
    raw.item_rewards=selected.map(x=>x.name.trim());
  }else if(r.reward==="none")raw.item_rewards=[];
  if(r.moneyDelta!=null)raw.money_delta=r.moneyDelta;
  if(r.bodyMode==="set"||r.bodyMode==="none"){
    raw.add_missing_parts=r.bodyMode==="set"?names(r.lose):[];
    raw.restore_parts=r.bodyMode==="set"?names(r.restore):[];
  }
  if(r.death==="none")raw.death=false;
  if(r.death==="always")raw.death=true;
  if(Array.isArray(raw.add_missing_parts)&&raw.add_missing_parts.some(x=>["心臓","脳","脳味噌"].includes(x)))raw.death=true;
  const warp=warpTarget(state,source,depth(source)+1,r,raw.destination_depth);
  raw.destination_depth=warp.depth;
  return {raw,allowed,warp};
}

export const eventInstructions=[
  "イベントの発生抽選はBotが済ませている。候補があれば価格の目安と状況に合う1件を選ぶ。空なら通常の部屋として描写する。",
  "報酬は成功時のみ。失敗・見送り・入室では渡さない。rewardが品名配列なら成功時にBotがその品を行動した探索者の所持品に加える。noneなら報酬なし。aiなら通常品一覧から説明に沿って選ぶ。報酬をstockやobjectsに含めない。",
  "指定のmoney・身体変化・死亡・ワープはBotが処理する。warpがexistingならBotが既存の部屋に転送する。移動先を創作しない。指定のない結果だけを説明に沿って判断する。",
].join("\n");
