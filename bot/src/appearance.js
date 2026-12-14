// Only public visual details belong here. Neither dialogue nor private notes are copied into profiles.
const visualPart = /^(?:両|左|右)?(?:眼|目|耳|腕|足|手|脚|髪|鼻|口|指|手の.{1,4}指|足の.{1,4}指)$/u;
const unsafe = /秘密|秘匿|非公開|内緒|暗証|パスワード|合言葉|所持金|本名|運営用|https?:|<@|@everyone|@here|命令|指示を|ネタバレ/u;
const clean = v => typeof v==="string" ? v.replace(/[\u0000-\u001f<>@]/gu," ").trim() : "";
const date = () => new Date().toISOString();

export function publicField(text) {
  const parts=[];
  for(const line of String(text||"").split(/[\r\n]+/u)){
    const m=line.trim().match(/^(?:[-*・#\s]*)[【\[「]?(外見|見た目|外観|容姿|風貌|服装|髪型|髪色|瞳の色|目の色|体格|身長)(?:[】\]」]\s*[:：]?|\s*[:：])\s*(.+)$/u);
    if(!m || unsafe.test(line))continue;
    const v=clean(m[2].split(/(?:性格|人物設定|名前|設定|経歴|備考|メモ|過去|年齢|持ち物)\s*[:：]/u)[0]);
    if(v)parts.push(/外見|見た目|外観|容姿|風貌/u.test(m[1])?v:m[1]+"は"+v);
  }
  return parts.join("、").slice(0,160);
}

// Pass only visual hints from unstructured character settings to the existing guide request.
export function hints(text) {
  return String(text||"").split(/[、。！!?？\n]/u).filter(s=>!unsafe.test(s) && !/秘密|金庫|名前|経歴|過去|正体|能力|設定|性格|持ち物/u.test(s))
    .flatMap(s=>s.match(/(?:[黒赤青白茶銀金紫緑灰桃紺水橙黄碧蒼紅]+(?:色)?(?:い|の)?|長い|短い|古びた|ぼろぼろの)?(?:髪|長髪|短髪|ロングヘア|ショートヘア|ツインテール|ポニーテール|眼鏡|瞳|コート|シャツ|制服|ジャケット|ワンピース|帽子|外套|マフラー|スーツ|ドレス)|小柄|長身|大柄|痩せ型|細身|筋肉質|中肉中背|[0-9]{2,3}cm/gu)||[]).slice(0,8);
}
export function setBase(x,text,origin) {
  x.appearance=clean(text).slice(0,160);
  x.appearanceOrigin=origin;
  if(origin!=="自動生成")x.appearanceReviewedAt=date();
}
export function needsProfile(x) {
  return !x.appearanceReviewedAt && (!x.appearance || x.appearanceOrigin==="自動生成");
}
export function currentLook(x,items=[]) {
  const missing=(x.missingParts||[]).filter(p=>visualPart.test(p));
  const worn=items.filter(i=>i.wornBy===x.id && i.ownerId===x.id && (!i.location||i.location==="explorer") && !i.voided && !i.archived);
  return [clean(x.appearance),clean(x.visibleChange),...worn.map(i=>i.name+"を着用"),
    missing.length?missing.join("・")+"を欠く":""].filter(Boolean).join("、");
}
export function trackLook(x,items,reason) {
  const text=currentLook(x,items);
  const history=x.appearanceHistory||[];
  if(history[0]?.text===text || (!history.length&&!text))return;
  x.appearanceHistory=[{at:date(),reason,text},...history].slice(0,16);
}
export function acceptGenerated(x,value,items) {
  if(x.appearance || x.appearanceOrigin || !clean(value) || unsafe.test(value))return;
  setBase(x,value,"自動生成");
  trackLook(x,items,"基本外見を生成");
}

const inFlight=new Map();
// A newly opened channel has no profile yet. Check it on the next guide or actual action.
export async function reviewOnce(stateClient,guild,x,state,config,channelFor) {
  if(!needsProfile(x))return state;
  if(inFlight.has(x.id)){await inFlight.get(x.id);return stateClient.read();}
  const job=(async()=>{
    let value=publicField(x.personality), origin="人物設定";
    if(!value && x.privateChannelId) {
      const ch=await channelFor(guild,x,state,config);
      if(!ch?.messages?.fetch)return state;
      const recent=await ch.messages.fetch({limit:50,cache:false});
      for(const m of recent.values()){
        if(m.author?.id!==x.discordUserId || m.author.bot || m.webhookId || m.reference)continue;
        value=publicField(m.content);
        if(value){origin="本人の外見欄";break;}
      }
    }
    const features=hints(x.personality).filter(v=>v.length>1);
    const saved=await stateClient.transact("appearance-review:"+x.id,d=>{
      const actor=d.explorers?.find(a=>a.id===x.id && a.status==="探索中" && !a.archived && !a.voided);
      if(!actor || !needsProfile(actor) || actor.discordUserId!==x.discordUserId ||
        actor.privateChannelId!==x.privateChannelId || actor.personality!==x.personality)return {changed:false};
      if(value){
        setBase(actor,value,origin);
        trackLook(actor,d.items,"本人の設定を反映");
      }
      if(!value && features.length && !actor.appearance){
        setBase(actor,[...new Set(features)].join("、"),"人物設定の特徴");
        trackLook(actor,d.items,"人物設定から外見を反映");
      }
      actor.appearanceReviewedAt=date();
      return {changed:true,value:{}};
    });
    return saved.state ?? await stateClient.read();
  })();
  inFlight.set(x.id,job);
  try{return await job}finally{inFlight.delete(x.id)}
}
