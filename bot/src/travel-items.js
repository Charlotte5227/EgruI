import { consumeItem } from "./item-use.js";
import { placementBlock } from "./savings.js";
import { inSealedBag } from "./carrying.js";

const bell = "ただいまの呼び鈴";
const button = "迷子係のボタン";

export function travelRequest(input) {
  const text = input.normalize("NFKC").trim().replace(/^\(([^()]*)\)$/u,"$1").replace(/[。!]+$/u,"");
  const name = [bell,button].find(n => text.includes(n));
  if (!name) return;
  const action = text.replace("「"+name+"」",name).replace("『"+name+"』",name);
  const verb = name === bell ? "鳴らす|鳴らします" : "押す|押します";
  if (new RegExp("^(?:手持ちの|所持している)?"+name+"を(?:使う|使います|使用する|使用します|"+verb+")$","u").test(action))
    return {action:"travelItem",name};
  if (/(?:戻|帰|転移|テレポート|使|鳴ら|押)/u.test(text) && !/買|売|拾|置く|書[いく]|メモ/u.test(text))
    return {reply:"転移を実行するときは「"+name+"を使う」と伝えてください。成功時に1個消費します。"};
}

function destination(state,actor,source,name) {
  const active = state.rooms.filter(r=>!r.eventRun && !r.voided && !r.archived);
  if (name === bell) return active.find(r=>r.isInitial && r.id!==source.id);
  if (name !== button) return;
  const visits = new Set((actor.passedDoorIds || []).map(key=>key.slice(0,key.lastIndexOf(":"))));
  for (const event of state.events || []) {
    if (event.voided || event.archived) continue;
    if ((event.kind==="移動" && event.explorerId===actor.id) || event.moved?.includes(actor.id)) visits.add(event.roomId);
  }
  const depths = new Set(state.rooms.filter(r=>!r.eventRun && (visits.has(r.id) || r.visitorIds?.includes(actor.id))).map(r=>Number(r.depth)));
  const pool = active.filter(r=>!r.isInitial && Number(r.depth)>0 && Number(r.depth)<Number(source.depth) && depths.has(Number(r.depth)));
  return pool[Math.floor(Math.random()*pool.length)];
}

export function settleTravel(draft,actor,source,name,actionId,refresh) {
  const reject = error=>({changed:false,value:{error}});
  if (source.eventRun) return reject("イベントを終えて通常の部屋に到着してから使えます。");
  const block = placementBlock(draft,actor);
  if (block) return reject(block);
  const item = draft.items.find(x=>x.name===name && x.ownerId===actor.id && (!x.location || x.location==="explorer") && !x.savingId && !x.voided && !x.archived && !inSealedBag(draft.items,x));
  if (!item) return reject("所持品に「"+name+"」がありません。");
  const target = destination(draft,actor,source,name);
  if (!target) return reject("今は転移できる行き先がありません。道具は手元に残りました。");
  const at = new Date().toISOString(), detail = name+"を1個使い「"+source.name+"」から「"+target.name+"」へ転移";
  const pricesChanged = refresh(target);
  consumeItem(item,actor,at);
  Object.assign(actor,{locationId:target.id,arrivalId:actionId,updatedAt:at});
  actor.routeNotes = [actor.routeNotes,detail].filter(Boolean).join("\n");
  draft.events.unshift({id:"travel-"+actionId,kind:"移動",title:"道具で転移",description:detail,itemId:item.id,explorerId:actor.id,sourceRoomId:source.id,roomId:target.id,at});
  return {changed:true,value:{entranceId:target.id,pricesChanged}};
}
