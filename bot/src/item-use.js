import { localKeeper } from "./story.js";

const ticket = "白紙の切符";
const parcel = "宛名のない小包";
const held = (state, actor, name) => (state.items || []).filter(i => i.name === name && i.ownerId === actor.id &&
  !i.voided && !i.archived && (!i.location || i.location === "explorer") && !i.savingId);
const numbers = {一:1, 二:2, 三:3};
const doorNumber = s => numbers[s] || Number(s);
const ticketMove = /^(?:手持ちの|持っている)?白紙の切符(?:で|を(?:使って|使用して|出して|渡して|かざして|使い|使うので))[、\s]*(?:第?([1-3一二三])番(?:目)?(?:の)?)?(?:扉|ドア)(?:を|から|に|へ)?(?:通る|通ります|通過する|くぐる|進む|開く|開ける|開けます)$/u;
const ticketAtDoor = /^第?([1-3一二三])番(?:目)?(?:の)?(?:扉|ドア)(?:で|に)白紙の切符を(?:使う|使います|使用する)$/u;
const doorWithTicket = /^第?([1-3一二三])番(?:目)?(?:の)?(?:扉|ドア)を白紙の切符(?:で|を使って)(?:通る|くぐる|開ける|通ります|開けます)$/u;
const parcelDelivery = /^(?:(?:(?:宛名のない)?小包を)?(?:始まりの部屋の|はじまりの部屋の|入り?口の)?(?:店員|受取箱)(?:さん)?に(?:(?:宛名のない)?小包を)?|(?:宛名のない)?小包を)(?:手渡す|手渡します|受け渡す|渡す|渡します|届ける|届けます|納める|納品する)$/u;

export function itemIntent(ctx) {
  const text = ctx.text.normalize("NFKC").trim().replace(/[。！!]+$/u,"");
  let door = ticketMove.exec(text) || ticketAtDoor.exec(text) || doorWithTicket.exec(text) || /^白紙の切符を(?:使う|使います|使用する)$/u.exec(text);
  if (!door && ctx.dialogue?.pending?.action === "ticketDoor") door = /^(?:第)?([1-3一二三])番(?:の扉)?(?:でお願いします|で|です)?$/u.exec(text);
  if (door) {
    const item = held(ctx.state,ctx.explorer,ticket)[0];
    if (!item) return {action:"chat",reply:"所持品に白紙の切符がありません。"};
    if (!door[1]) {
      const open = (ctx.room.doors || []).map((d,i)=>d && !["閉鎖","closed"].includes(d.status) ? i+1 : 0).filter(Boolean);
      if (open.length === 1) return {action:"open",door:open[0],ticketId:item.id};
      ctx.pending = {action:"ticketDoor"};
      return {action:"chat",reply:"白紙の切符をどの扉に使いますか？　扉の番号を教えてください。"};
    }
    return {action:"open",door:doorNumber(door[1]),ticketId:item.id};
  }
  if (parcelDelivery.test(text)) {
    // When the player omits the object, only resolve an unambiguous delivery.
    if (!text.includes("小包") && (!held(ctx.state,ctx.explorer,parcel).length ||
        !/始まりの部屋|はじまりの部屋|入り?口/u.test(text))) return {action:"chat",reply:"店員に何を渡しますか？　品名を教えてください。"};
    return {action:"deliverParcel"};
  }
  if (/^(?:宛名のない)?小包(?:の封(?:蝋)?|の紐)?を(?:開ける|開けます|開封する|破る|切る)$/u.test(text)) return {action:"openParcel"};
  return null;
}

export function consumeItem(item, actor, at) {
  Object.assign(item,{location:"consumed",archived:true,ownerId:"",roomId:"",consumedAt:at,consumedBy:actor.id,updatedAt:at});
  delete item.wornBy;
}

export function heldTicket(state, actor, id) {
  return held(state,actor,ticket).find(i=>i.id===id);
}

export function damagedSeal(note) {
  return String(note || "").split(/[。；;\n]/u).some(sentence => {
    if (/もし|かもしれ|恐れ|おそれ|可能性|場合|[たな]ら|[れけ]ば|[？?]/u.test(sentence)) return false;
    const text = sentence.replace(/未開封|開封していない|(?:破損|損壊|欠落|紛失)(?:は|が|も)?(?:なし|無し|ない|ありません|していない)|(?:破れ|切れ|壊れ|解け|ほどけ|剥がれ|開い|失われ|抜かれ)て(?:は)?(?:いない|いません)/gu,"");
    return /開封済|開封した|封が開いた|封を(?:開けた|切った|破った)|封[がをは](?:保てて|保たれて)いない|(?:封蝋|封印|封|紐)[はがをも、\s]*(?:破損|損壊|破れ|壊れ|切れ|解け|ほどけ|剥がれ)|(?:中身|内容物|受取札)(?:は|が|を)?(?:空|ない|無い|なくな|欠落|紛失|抜かれ|失われ|取り出)|(?:^|箱|小包|荷物|本体)(?:が|は)?(?:損壊|全壊|大破|粉々)|空箱/u.test(text);
  });
}

export async function handleParcel(ctx, open) {
  const result = await ctx.commit((draft,actor,room)=>{
    const refuse = error => ({changed:false,value:{error}});
    const packages = held(draft,actor,parcel);
    if (!packages.length) return refuse("所持品に宛名のない小包がありません。");
    if (!open && (!room.isInitial || !localKeeper(draft,room))) return refuse("配達先は始まりの部屋の店員です。小包はそのまま持っています。");
    const item = packages.find(i=>!i.parcelSealBroken && !damagedSeal(i.conditionNote));
    if (!item) {
      const note = packages[0].conditionNote || "封が失われています";
      return refuse(open ? "この小包はすでに封を保っていません。" : "店員は小包を受理しません。記録された状態は「"+note+"」。小包は手元に残り、配達料は発生しません。");
    }
    const at = new Date().toISOString();
    let text;
    if (open) {
      item.parcelSealBroken=true; item.conditionNote="開封済み"; item.updatedAt=at;
      text="小包の封を開けました。この小包は配達報酬の対象外です。";
    } else {
      const balance = Number(actor.money || 0) + 100;
      if (!Number.isSafeInteger(balance)) return refuse("所持金を確認できません。小包は手元に残っています。");
      actor.money=balance; actor.updatedAt=at;
      consumeItem(item,actor,at);
      text="入口の店員が封を確かめ、小包を受け取って配達料100万円を渡しました。所持金は"+balance+"万円です。";
    }
    draft.events ||= [];
    draft.events.unshift({id:"parcel-"+ctx.id,kind:open?"イベント":"取引",title:open?"小包の開封":"入口への配達",description:text,
      roomId:room.id,explorerId:actor.id,itemId:item.id,amount:open?0:100,at});
    return {changed:true,value:{text}};
  });
  return ctx.reply(result.value.error || result.value.text);
}
