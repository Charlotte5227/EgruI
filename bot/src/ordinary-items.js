import { consumeItem } from "./item-use.js";
import { isSmallItem } from "./carrying.js";

const bagName = "潜り屋の防水鞄";
const held = (items, actor) => items.filter(i=>i.ownerId===actor.id && !i.archived && !i.voided && (!i.location || i.location==="explorer") && !i.savingId);

export function ordinaryRequest(input) {
  const text = input.normalize("NFKC").trim().replace(/^\(([^()]*)\)$/u,"$1").replace(/[。!]+$/u,"");
  const meal = /^(乾パン|干し肉)を(全部|最後まで|一口|少し|半分)?(?:食べる|食べます|食べ切る|食べきる|かじる)$/u.exec(text);
  if (meal) return {op:"eat",name:meal[1],partial:/一口|少し|半分|かじる/u.test(text)};
  if (/^(?:マッチ(?:を一本|を1本|を|で)?(?:擦って|すって)?(?:火をつける|火を点ける|擦る|する|点ける|灯す)|マッチを(?:1本|一本)(?:使う|擦る|する))$/u.test(text)) return {op:"strike",name:"マッチ"};
  if (/^(?:マッチで)?紙巻きタバコを(?:マッチで)?(?:火をつけて|点けて)?(?:最後まで|一本|1本|少し|一口)?(?:吸う|吸います|吸い切る)$/u.test(text)) return {op:"smoke",name:"紙巻きタバコ",partial:/少し|一口/u.test(text),useMatch:text.includes("マッチ")};
  const pack = /^(.{1,50}?)を(?:潜り屋の)?防水鞄に(?:入れる|しまう|収納する|入れて(?:口を)?(?:二度|2度)折り返す|入れて密閉する)$/u.exec(text) ||
    /^(?:潜り屋の)?防水鞄に(.{1,50}?)を(?:入れる|しまう|収納する|入れて(?:口を)?(?:二度|2度)折り返す|入れて密閉する)$/u.exec(text);
  if (pack) return {op:"pack", name:pack[1]};
  const unpack = /^(?:潜り屋の)?防水鞄から(.{1,50}?)を(?:出す|取り出す)$/u.exec(text);
  if (unpack) return {op:"unpack",name:unpack[1]};
  const mark = /^折り目の道標を((?:[1-3一二三]番の)?扉|棚|入口)(?:の端)?に(?:掛ける|かける|置く)$/u.exec(text);
  if (mark) return {op:"mark",name:"折り目の道標",spot:mark[1]};
}

export function applyOrdinary(state,actor,room,use) {
  const inventory = held(state.items,actor);
  const at = new Date().toISOString();
  const bag = inventory.find(i=>i.name===bagName && (use.op!=="unpack" || inventory.some(x=>x.name===use.name && x.packedIn===i.id)));
  const item = inventory.find(i=>i.name===use.name && (use.op==="unpack" ? bag && i.packedIn===bag.id : !inventory.some(b=>b.id===i.packedIn)));
  if (!item) return {error:"取り出して使える「"+use.name+"」が見つかりません。収納中の品は鞄から取り出してください。"};
  if (use.op==="pack" || use.op==="unpack") {
    if (!bag) return {error:"所持品に対応する防水鞄がありません。"};
    if (use.op==="unpack") {
      delete item.packedIn;
      return {text:bagName+"から"+item.name+"を取り出しました。"};
    }
    if (item.name===bagName || item.wornBy || !isSmallItem(item)) return {error:"装着中の品やこの大きさの品は防水鞄にしまえません。"};
    if (inventory.some(i=>i.packedIn===bag.id && (i.name==="ノート")===(item.name==="ノート")))
      return {error:"この鞄にはノート1冊と小物1点まで入ります。"};
    item.packedIn=bag.id;
    return {text:item.name+"を防水鞄に入れ、口を二度折って密閉しました。中身と重さはそのままです。"};
  }
  if (use.op==="mark") {
    const door=/^([1-3一二三])番/u.exec(use.spot);
    if (door && !room.doors?.[(({一:1,二:2,三:3})[door[1]] || Number(door[1]))-1]) return {error:"その番号の扉がありません。"};
    if (use.spot==="棚" && !JSON.stringify([room.description,room.narrationTemplate,room.objects,room.visibleObjects]).includes("棚")) return {error:"道標を掛けられる棚が見つかりません。"};
    Object.assign(item,{ownerId:"",location:"room",roomId:room.id,conditionNote:use.spot+"の端に掛かり、矢印は来た向きを指している。"});
    return {text:item.name+"を"+use.spot+"に掛けました。部屋に現物が残ります。"};
  }
  if (["eat","smoke"].includes(use.op) && (actor.missingParts?.some(p=>["口","顎","下顎",...(use.op==="eat"?["歯","全部の歯"]:[])].includes(p)) ||
      use.op==="eat" && /咀嚼不能|噛めない|飲食不可|嚥下不能/u.test(actor.bodyNotes||"")))
    return {error:"今の身体ではその方法は使えません。品物は残っています。"};
  if (use.op==="strike" || use.op==="smoke" && !item.lit) {
    if (use.op==="smoke" && !use.useMatch) return {error:"火がついていません。マッチを1本使うなら「マッチで紙巻きタバコを吸う」と伝えてください。"};
    const match = use.op==="strike" ? item : inventory.find(i=>i.name==="マッチ" && !i.packedIn);
    if (!match || /水濡れ|濡れて|使用不能/u.test(match.conditionNote||"")) return {error:"使えるマッチが手元にありません。"};
    const remaining = match.remainingSticks ?? 10;
    if (!Number.isSafeInteger(remaining) || remaining<1) return {error:"使える軸木が残っていません。"};
    match.remainingSticks=remaining-1;
    match.conditionNote="残り"+match.remainingSticks+"本";
    if (!match.remainingSticks) consumeItem(match,actor,at);
    if (use.op==="strike") return {text:"マッチを1本擦りました。"+match.conditionNote+"です。"};
    item.lit=true;
  }
  if (use.partial && !item.partUsed) {
    item.partUsed=true;
    item.conditionNote=use.op==="eat"?"食べかけ":"火のついた吸いかけ";
    return {text:item.name+"は"+item.conditionNote+"になりました。"};
  }
  consumeItem(item,actor,at);
  return {text:use.op==="eat"?item.name+"を食べ終えました。喉が渇きます。":"タバコを吸い終え、灰だけが残りました。"};
}
