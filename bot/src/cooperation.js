import { randomBytes } from "node:crypto";
import { setBase, trackLook } from "./appearance.js";
import { present, localKeeper, remember, sensesOf, short } from "./story.js";
import { body } from "./perception.js";
import { placementBlock } from "./savings.js";

const offers = new Map();
const key = (ctx,x) => [ctx.guild.id,ctx.room.id,x.id].join("/");
const signature = (state,x) => JSON.stringify([x.id,x.discordUserId,x.arrivalId,x.locationId,body(state,x)]);
const spoken = (s,x) => !x.missingParts?.includes("口") || body(s,x).carried.some(i=>/音声合成|代弁|発声でき/u.test(i.effect));
function valid(s,room,p) {
  const find = id => s.explorers.find(x=>x.id===id && present(x,room));
  const a=find(p.helper), b=find(p.target);
  return p.until>Date.now() && a && b && room.discordThreadId===p.thread &&
    signature(s,a)===p.a && signature(s,b)===p.b && a;
}
export function support(ctx) {
  const p = offers.get(key(ctx,ctx.explorer));
  return p?.accepted && valid(ctx.state,ctx.room,p) ? p.kind : "";
}
export function passageCost(s,room,actor,p,door,price) {
  if (!p) return {due:price};
  const helper = valid(s,room,p);
  const both = p.kind!=="肩代わり";
  const blocked = placementBlock(s,actor) || (both && placementBlock(s,helper,true));
  if (blocked) return {error:blocked};
  if (!helper || actor.id!==p.target || door!==p.door || price!==p.price || p.destination!==room.doors[door-1].destinationId ||
      !Number.isSafeInteger(price) || price<0 || !(Number(helper.money)>=price)) return {error:"協力者の状態か扉の条件が変わりました。もう一度合意してください。"};
  return {helper,both,due:both?price:0};
}
export function payAndFollow(cost,source,dest,n,id) {
  if (!cost.helper) return;
  const h=cost.helper;
  h.money = Number(h.money)-Number(source.doors[n-1].price);
  h.updatedAt = new Date().toISOString();
  if (!cost.both) return;
  h.locationId=dest.id;
  h.arrivalId=id+"-helper";
  h.passedDoorIds=[...new Set([...(h.passedDoorIds||[]),source.id+":"+n])];
  h.passedDoors=h.passedDoorIds.length;
  h.routeNotes=[h.routeNotes,"同行 "+source.name+" の扉 "+n+" → "+dest.name].filter(Boolean).join("\n");
}

// Consent is tied to both bodies, room visit, thread and the exact fee. Nothing is reserved.
export async function social(ctx,move) {
  const {state:s,room,explorer:x,text}=ctx;
  if (ctx.scope!=="room") return false;
  const answer=async t=>{await ctx.reply(t);return true};
  const appearance=text.match(/^(?:外見|見た目|容姿)[：:]\s*(.{1,160})$/u);
  if(appearance){
    const r=await ctx.commit((d,a)=>{setBase(a,appearance[1],"本人指定");trackLook(a,d.items,"本人が基本外見を変更");return {changed:true,value:{}}});
    return answer(r.value.error||"周囲に見える外見を記録しました。能力や持ち物は変わりません。");
  }
  const alias=text.match(/^(筆談で|声で)?[「『]?([^「」『』\n]{1,32}?)[」』]?と名乗(?:る|ります)[。!]?$/u);
  if (alias) {
    const name=short(alias[2],32),writing=alias[1]==="筆談で";
    if (!name || (!writing && !spoken(s,x))) return answer("声を使えないときは、筆談など伝え方も指定してください。");
    if (writing && (!body(s,x).carried.some(i=>/鉛筆|ペン|筆記/u.test(i.name+i.effect)) ||
        !body(s,x).carried.some(i=>/紙|ノート|手帳/u.test(i.name+i.effect)) || noArms(x)))
      return answer("紙と筆記具を使える状態か確認してください。");
    const r=await ctx.commit((d,a,current)=>{
      let count=0;
      for(const y of d.explorers){
        if(!present(y,current)||y.id===a.id||!sensesOf(d,y)[writing?"sight":"sound"])continue;
        y.contacts=[{person:a.id,text:name,at:new Date().toISOString()},...(y.contacts||[]).filter(c=>c.person!==a.id)].slice(0,100);
        count++;
      }
      const k=localKeeper(d,current);
      if(k)remember(k,a,"面識","本人が「"+name+"」と名乗った。");
      return {changed:!!k||count>0,value:{}};
    });
    return answer(r.value.error||"「"+name+"」と"+(writing?"書いて見せた。":"名乗った。"));
  }
  if (text==="協力解除" || text==="協力を断る"){
    for(const [k,p] of offers) if (p.thread===room.discordThreadId && [p.helper,p.target].includes(x.id)) offers.delete(k);
    return answer("自分が関わるこの部屋の協力を解除しました。");
  }
  const ok=text.match(/^協力承諾\s*([a-f0-9]{6})$/iu);
  if(ok){
    const k=key(ctx,x), p=offers.get(k);
    if(!p||p.code!==ok[1]||p.accepted||!valid(s,room,p))return answer("有効な協力の申し出を確認できません。");
    if(!p.door){p.accepted=true;return answer(p.kind+"での協力が成立しました。行動するときに伝え方を指定できます。");}
    offers.delete(k);
    await move(ctx,{action:"open",door:p.door,cooperation:p});
    return true;
  }
  const m=text.match(/^<@!?(\d+)>\s*(?:さん)?(?:を|の|に|と)?\s*(?:([1-3])番(?:の扉)?(?:で|から|へ|の)?\s*)?(手を引く|背負う|肩代わり|代弁|筆談)(?:する)?[。!]?$/u);
  if(!m) return false;
  const target=s.explorers.find(y=>present(y,room)&&y.discordUserId===m[1]&&y.id!==x.id);
  if(!target)return answer("相手が同じ部屋にいるか確認してください。");
  const kind=m[3],door=Number(m[2]||0);
  if (!!door !== ["手を引く","背負う","肩代わり"].includes(kind))return answer("移動の協力は「@相手 2番 手を引く」のように扉も指定してください。");
  const d=room.doors?.[door-1],price=Number(d?.price);
  if (door) {
    const blocked = placementBlock(s,target,true) || (kind!=="肩代わり" && placementBlock(s,x));
    if (blocked) return answer(blocked);
  }
  if(door && (!d || d.price==null || d.price==="" || !Number.isSafeInteger(price) || price<0 || ["閉鎖","closed"].includes(d.status)))
    return answer("今はその扉を選べません。/look で確認してください。");
  if(door && !(Number(x.money)>=price))return answer("支払いに必要な所持金がありません。");
  const can=sensesOf(s,x);
  if (door && kind!=="肩代わり" && (!can.sight||noArms(x)||noLegs(x)||(kind==="手を引く" && (noLegs(target)||noArms(target))))) {
    await ctx.handoff("同行時の移動方法・補助具を確認してください。","support");return true;
  }
  if(kind==="肩代わり" && (!sensesOf(s,target).sight||noLegs(target)))return answer("移動の補助も必要です。手引きや背負っての同行を検討してください。");
  if(kind==="代弁" && (!spoken(s,x)||!can.sight))return answer("相手の合図を読み取って声に出せる人が必要です。");
  if(kind==="筆談" && (!can.sight||!can.sound||!sensesOf(s,target).sight||noArms(x)||
    !body(s,x).carried.some(i=>/鉛筆|ペン|筆記/u.test(i.name+i.effect))||!body(s,x).carried.some(i=>/紙|ノート|手帳/u.test(i.name+i.effect))))
    return answer("聞き取った内容を書ける状態・道具と、相手が読めることが必要です。");
  const k=key(ctx,target), code=randomBytes(3).toString("hex");
  const p={code,thread:room.discordThreadId,helper:x.id,target:target.id,a:signature(s,x),b:signature(s,target),
    door,price,destination:d?.destinationId,kind,until:Date.now()+300000};
  offers.set(k,p);
  setTimeout(()=>{if(offers.get(k)===p)offers.delete(k);},300000).unref();
  const fee=!door?"":door+"番の扉。"+(kind==="肩代わり"?"申出者が"+price+"万円を払い、相手だけが移動。":
    "各自"+price+"万円を払い、2人で移動。途中でイベントが発生したら同じイベントスレッドに入ります。");
  return answer(kind+"の申し出。"+fee+"相手が5分以内にBot宛てに「協力承諾 "+code+"」と送ると実行します。「協力解除」で中止。");
}
const noArms=x=>x.missingParts?.includes("両腕")||["左腕","右腕"].every(v=>x.missingParts?.includes(v));
const noLegs=x=>x.missingParts?.includes("両足")||["左足","右足"].every(v=>x.missingParts?.includes(v));
