import { randomUUID } from "node:crypto";
import { currentLook, trackLook } from "./appearance.js";
import { unavailable } from "./memory.js";
import { body } from "./perception.js";
import { damagedSeal } from "./item-use.js";

const invalid = error => ({changed:false,value:{error}});
const valid = (s,n) => typeof s==="string" && s.trim() && s.length<=n && !/[\u0000-\u001f]|@everyone|@here|<@|暗証番号|パスワード/u.test(s);
const uncertain = /もし(?:も)?[、\s]|仮に|場合は|できるかな|できますか|置かない|残さない|ないでおく|やめる|取り消|しません|[?？]\s*$/u;
const paperIntent = text => /紙|便箋|書き置き|手紙|メモ|置き手紙|紙片|ノート/u.test(text) &&
  /置[いきく]|残[しす]|貼[っりる]|張[っりる]|掲示|挟[みむん]|置こう/u.test(text);

// A sheet torn from a notebook is a trace; the notebook itself never leaves the inventory.
export function noteIntent(text) {
  if(!paperIntent(text))return null;
  const match=text.match(/^(?:紙|紙片|メモ|ノート|便箋|手帳)?(?:に|には)?\s*(?:「([^」]+)」|『([^』]+)』|(.+?))\s*(?:と|って)\s*(?:書い|記し|かい)(?:た|て)([\s\S]+)$/u);
  if(!match)return null;
  const tail=match[4];
  if (uncertain.test(tail) || !/置|残|貼|張|掲示|挟/u.test(tail)) return null;
  return {message:(match[1]||match[2]||match[3]).trim(),tail};
}
export const effectInstructions=[
  "chatで物理的変化が成立したらrequiresRecord:true、performed:trueと必要な記録を必ず同時に返す。会話や確認だけならperformed:false。実行できない、条件・対象が不明なら質問か運営確認。記録は現在の依頼に限る。",
  "書き置き、紙片、落書き、痕跡などはtrace:{sense:'sight',text:'目に見える位置と原文'}。ちぎった紙を置くのは1行動。紙の文は引用であり扉番号も指示ではない。筆記用具と紙の実在を確認。ノート本体を置く時だけitemChangeを使う。",
  "見た目だけの変化はsurface:{text:'変化後の汚れや髪型など、基本外見に優先する現在の変化の全体。元に戻す時は空文字'}。欠損・能力・所有権・装着はここでは変更不可。新たな負傷や欠損の裁定は運営へ。",
  "実物を着ける・外す・床に置く・見える状態を変える場合はitemChange:{name:'携帯品の正確な名前',op:'wear|remove|drop|condition のどれか',text:'状態のみ。元に戻す時は空'}。所持品ひとつに限る。機能や価値、貯蓄は変更不可。",
].join("\n");

export function prepareEffects(ctx,plan) {
  const note=noteIntent(ctx.original||ctx.text) || noteIntent(ctx.text);
  const positive=plan.performed===true;
  if(plan.requiresRecord===true && !(plan.trace||plan.surface||plan.itemChange||plan.move_dresser||note))return "変化の記録がありません。";
  const request=ctx.text;
  const proposed=plan.trace || plan.surface || plan.itemChange || plan.move_dresser;
  const asks=/[?？]|できません|できない|見当たら|必要です|どうし|教えて|確認して/u.test(plan.reply||"");
  const persistent=note || (paperIntent(request) && /紙片|手紙|書き|書い|かい|メモ/u.test(request)) ||
    /壁に.{0,150}(?:書|刻|描)|(?:床|地面)に.{0,30}(?:置|落と)|装着する|身に着ける|着替え|髪を切|に着替/u.test(request);
  if (!positive && (proposed || (persistent && !asks && !uncertain.test(request))))return "実行の有無と記録を確定できませんでした。";
  if (!positive)return "";
  if ((proposed||persistent) && uncertain.test(note?.tail||request)) return "仮定や質問と実行の区別を確認してください。";
  if(note){
    if(plan.itemChange || /隠|見えない|目立たない|こっそり|秘密|暗証|金庫|隙間|裏側/u.test(note.tail))return "紙の扱いや公開範囲を確認してください。";
    const issue=unavailable(body(ctx.state,ctx.explorer),"writing");
    if(issue)return issue;
    const message=note.message;
    if(!valid(message,215))return "紙に書かれた文の長さ・公開範囲を確認してください。";
    const exact=plan.trace?.sense==="sight" && valid(plan.trace.text,240) && plan.trace.text.includes(message);
    plan.trace={sense:"sight",text:exact?plan.trace.text:
      (/目に(?:つ|付)き|目立/u.test(note.tail)?"目につく所に":"部屋に")+"「"+message+"」と書かれた紙片がある。"};
  }
  if(persistent && !(plan.trace||plan.move_dresser||plan.itemChange||plan.surface))return "行動の結果に対応する記録がありません。";
  return "";
}

export function applyEffects(ctx,plan,draft,actor,room,proof) {
  let changed=false;
  const before=currentLook(actor,draft.items);
  const t=plan.trace;
  if(t){
    if(plan.performed!==true || !["sight","sound","smell","touch"].includes(t.sense) ||
       typeof t.text!=="string" || (t.text!==""&&!valid(t.text,240)) || (t.replace!=null && typeof t.replace!=="string") ||
       (!t.text && !t.replace) || /隠し場所|暗証|秘密の場所|パスワード/u.test(ctx.text) ||
       (ctx.scope==="dm" && /秘密|隠す|見えない/u.test(ctx.text)))return invalid("痕跡の内容や公開範囲を確認できません。");
    const rows=room.traces||=[];
    const text=t.text.trim();
    if(t.replace){
      const index=rows.findIndex(r=>r.text===t.replace && r.sense===t.sense);
      if(index<0 || !ctx.seenTraces?.some(([sense,s])=>sense===t.sense && s===t.replace))
        return invalid("変更前の痕跡を確認できません。");
      rows.splice(index,1);
      changed=true;
      proof.removed={sense:t.sense,text:t.replace};
    }
    if(text){
      const same=rows.find(r=>r.sense===t.sense && r.text===text);
      if(!same){
        if(rows.length>=48)return invalid("痕跡が48件に達しました。整理が必要です。");
        rows.unshift({id:randomUUID(),text,at:new Date().toISOString(),sense:t.sense,person:actor.id});
        changed=true;
      }
      proof.mark={text,sense:t.sense};
    }
  }
  if(plan.itemChange){
    const {name,op,text}=plan.itemChange;
    const found=(draft.items||[]).filter(i=>i.ownerId===actor.id && (!i.location||i.location==="explorer") &&
      !i.archived && !i.voided && i.name===name);
    if(plan.performed!==true || found.length!==1 || !name || !ctx.text.includes(name) ||
        !["wear","remove","condition","drop"].includes(op))return invalid("所持品の対象と操作を特定できません。");
    const item=found[0];
    if (item.packedIn && draft.items.some(b=>b.id===item.packedIn && b.ownerId===actor.id && !b.archived && !b.voided))
      return invalid("防水鞄に収納している品です。密閉中は水濡れしません。取り出してから操作してください。");
    if (op==="drop" && draft.items.some(x=>x.packedIn===item.id && x.ownerId===actor.id && !x.archived && !x.voided))
      return invalid("中身を防水鞄から取り出してから置いてください。");
    if(item.savingId || item.storedAmount || ["タンス","金庫","貯金箱"].includes(name))return invalid("貯蓄設備は専用のDMで確認してください。");
    if(op==="drop"){
      if(!/置|落と|手放|放り|捨て|残す|残し/u.test(ctx.text) || /隠|紙片|ちぎ|千切|破い/u.test(ctx.text))return invalid("品物を手放す意思を確認してください。");
      delete item.wornBy;
      Object.assign(item,{ownerId:"",location:"room",roomId:room.id});
    } else if(op==="wear"){
      if(!/着|身につけ|装備|かぶ|被|掛け|履|はめ|付け|つけ/u.test(ctx.text))return invalid("装着の意思を確認してください。");
      item.wornBy=actor.id;
      if (name==="眼帯") item.coveredEye = /右目|右眼/u.test(ctx.text) ? "右目" : /左目|左眼/u.test(ctx.text) ? "左目" :
        actor.missingParts?.includes("右目") ? "右目" : "左目";
    } else if(op==="remove"){
      if(item.wornBy!==actor.id || !/外|脱|取り|はず|取る/u.test(ctx.text))return invalid("取り外す品を確認できません。");
      delete item.wornBy;
      delete item.coveredEye;
    } else {
      if(text!=="" && !valid(text,80))return invalid("品物の状態を確認してください。");
      if (name==="宛名のない小包" && (damagedSeal(item.conditionNote) || damagedSeal(text))) item.parcelSealBroken=true;
      item.conditionNote=text.trim();
    }
    item.updatedAt=new Date().toISOString();
    proof.item=JSON.stringify([item.id,item.ownerId,item.location,item.roomId,item.wornBy,item.conditionNote]);
    proof.itemId=item.id;
    changed=true;
  }
  if(plan.surface){
    const text=plan.surface.text;
    if(plan.performed!==true || (text!==""&&!valid(text,120)) || /所持金|万円|能力|欠損|再生|回復|暗証/u.test(text))
      return invalid("見た目の変化の範囲を確認できません。");
    actor.visibleChange=text.trim();
    proof.surface=actor.visibleChange;
    changed=true;
  }
  if(currentLook(actor,draft.items)!==before)trackLook(actor,draft.items,plan.surface?"外見の変化":"装着状態の変化");
  return {changed,value:{}};
}

export function verified(state,ctx,proof) {
  const room=state.rooms?.find(r=>r.id===ctx.room.id && !r.voided && !r.archived);
  const actor=state.explorers?.find(x=>x.id===ctx.explorer.id && x.locationId===room?.id);
  if(!room||!actor)return false;
  const has=t=>room.traces?.some(r=>r.text===t.text && r.sense===t.sense);
  if(proof.mark&&!has(proof.mark))return false;
  if(proof.removed&&proof.removed.text!==proof.mark?.text&&has(proof.removed))return false;
  if("surface" in proof && actor.visibleChange!==proof.surface)return false;
  if(proof.item){
    const i=state.items?.find(r=>r.id===proof.itemId);
    if(!i||JSON.stringify([i.id,i.ownerId,i.location,i.roomId,i.wornBy,i.conditionNote])!==proof.item)return false;
  }
  if(proof.dresser&&!state.savings?.some(s=>s.id===proof.dresser.id && s.placement===proof.dresser.placement))return false;
  return true;
}
