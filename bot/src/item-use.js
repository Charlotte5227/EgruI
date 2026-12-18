import { localKeeper } from "./story.js";
import { inSealedBag } from "./carrying.js";

const ticket = "白紙の切符";
const parcel = "宛名のない小包";
export const couponName = "銀色の優待券";
export const couponPrice = price => Math.round(price * 0.8);
export function heldCoupon(state, actor, id) {
  return held(state,actor,couponName).find(i=>id===undefined || i.id===id);
}
const held = (state, actor, name) => (state.items || []).filter(i => i.name === name && i.ownerId === actor.id &&
  !i.voided && !i.archived && (!i.location || i.location === "explorer") && !i.savingId && !inSealedBag(state.items,i));
const numbers = {一:1, 二:2, 三:3};
const doorNumber = s => numbers[s] || Number(s);
const ticketMove = /^(?:手持ちの|持っている|所持している)?白紙の切符(?:で|を(?:使って|使用して|出して|渡して|かざして|使い|使用し|使うので))[、,\s]*(?:第?([1-3一二三])番(?:目)?(?:の)?)?(?:扉|ドア)?(?:を|から|に|へ)?(?:通る|通ります|通過する|くぐる|進む|進みます|入る|開く|開ける|開けます)$/u;
const ticketAtDoor = /^第?([1-3一二三])番(?:目)?(?:の)?(?:扉|ドア)?(?:で|に)白紙の切符を(?:使う|使います|使用する|使用します)$/u;
const doorWithTicket = /^第?([1-3一二三])番(?:目)?(?:の)?(?:扉|ドア)?(?:を|へ|に)白紙の切符(?:で|を使って|を使用して)(?:通る|くぐる|開ける|進む|進みます|通ります|開けます)$/u;
const parcelDelivery = /^(?:(?:(?:宛名のない)?小包を)?(?:始まりの部屋の|はじまりの部屋の|入り?口の)?(?:店員|受取箱)(?:さん)?に(?:(?:宛名のない)?小包を)?|(?:宛名のない)?小包を)(?:手渡す|手渡します|受け渡す|渡す|渡します|届ける|届けます|納める|納品する)$/u;

// Only treat an abbreviated ticket name as this item when the inventory resolves it uniquely.
export function ticketText(ctx) {
  let text = ctx.text.normalize("NFKC").trim().replace(/^\(([^()]*)\)$/u,"$1").replace(/[。！!]+$/u,"");
  if (!text.includes(ticket) && /切符|きっぷ/u.test(text)) {
    const candidates = new Set((ctx.state.items || []).filter(i=>i.ownerId===ctx.explorer.id && !i.archived && !i.voided &&
      (!i.location || i.location==="explorer") && !i.savingId && /切符|きっぷ/u.test(i.name)).map(i=>i.name));
    if (candidates.size===1 && candidates.has(ticket) && /(?:^|この|その|の|に|で|を|へ|から|[、,\s])[「『]?(?:切符|きっぷ)[」』]?(?:を|で)/u.test(text))
      text = text.replace(/切符|きっぷ/u,ticket);
  }
  return text.replace(/[「『]白紙の切符[」』]/gu,ticket);
}

// A shorthand such as "この券" needs an unambiguous physical ticket in hand.
export function refersToCoupon(ctx, text) {
  if (/優待券/u.test(text)) return true;
  if (!/(?:この|その)券/u.test(text)) return false;
  const tickets = ctx.state.items.filter(i=>i.ownerId===ctx.explorer.id && !i.archived && !i.voided &&
    (!i.location || i.location==="explorer") && !i.savingId && !inSealedBag(ctx.state.items,i) && /券|切符/u.test(i.name));
  return tickets.length>0 && tickets.every(i=>i.name===couponName);
}

const couponQuestion = /使える|使えます|使ったら|使うと|いくら|幾ら|何割|使えたら|利用でき|使っても(?:いい|良い)|使っていい/u;
const couponExcluded = /もし|仮に|場合|ならば|たら|せず|ずに|しない|使わ(?:ず|な)|使いません|使用しな|出さ(?:ず|な)|渡さ(?:ず|な)|ていな|見せただけ|買わな|買いません|現金で|自腹で|使いますか|使うか|とは|例文|と(?:書|聞|仮定)|と言われ|と言っていた|キャンセル|やめ/u;
function couponOffer(text, evidence) {
  if (couponQuestion.test(text) || couponExcluded.test(text)) return false;
  if (/(?:優待券|この券|その券)[」』]?(?:で|を[^。、！？!?「」]{0,24}(?:使[っいう]|使用|適用|出[しす]|渡[しす]|かざ|提示|差し出|滑らせ|すべらせ)|[^。、！？!?]{0,12}支払)/u.test(text)) return true;
  // The model may quote a different payment gesture. Check it against this turn.
  return typeof evidence==="string" && text.includes(evidence) && /(?:優待券|この券|その券)/u.test(evidence) &&
    /代金|支払|勘定|会計|引き換え|割り?引|これでお願い|これで払/u.test(evidence);
}

export function resolveCouponPlan(ctx, plan, goods) {
  const text = ticketText(ctx);
  if (!refersToCoupon(ctx,text) || !["open","buy"].includes(plan.action)) return;
  if (plan.action==="buy" && plan.target===couponName && !couponOffer(text)) return;
  const item = heldCoupon(ctx.state,ctx.explorer);
  const target = plan.target;
  const statedDoor = text.match(/([1-3一二三])番(?:目)?(?:の)?(?:扉|ドア)/gu) || [];
  const shopTarget = plan.action==="buy" && typeof target==="string" && text.includes(target) &&
    goods.some(i=>i.name===target);
  const doorTarget = plan.action==="open" && statedDoor.length===1 && doorNumber(statedDoor[0][0])===plan.door &&
    /通[るりっ]|くぐ|進[むみ]|開け|開く/u.test(text);
  if (!couponOffer(text,plan.couponEvidence) || !(shopTarget || doorTarget) || plan.couponUse!==true)
    return {action:"chat",reply:"優待券は商品1点か扉1枚の支払いに使うと2割引きです。使いたいときは、券を差し出して商品か扉を教えてください。"};
  if (!item) return {action:"chat",reply:"使える銀色の優待券が手元にありません。"};
  return shopTarget ? {action:"buy",target,couponId:item.id} : {action:"open",door:plan.door,couponId:item.id};
}

export function itemIntent(ctx, goods = []) {
  const text = ticketText(ctx);
  if (refersToCoupon(ctx,text)) {
    const named = [...new Set(goods.filter(i=>text.includes(i.name)).map(i=>i.name))];
    if (couponQuestion.test(text)) {
      const price = named.length===1 ? goods.find(i=>i.name===named[0])?.price : undefined;
      const amount = price!=null && price!=="" && Number.isFinite(Number(price))
        ? named[0]+"はこの券で"+couponPrice(Number(price))+"万円です。" : "";
      return {action:"chat",reply:"銀色の優待券は商品1点か扉1枚の支払いが2割引きになります。"+amount};
    }
    // A quoted order and a physical handover can be a single role-play action.
    if (named.length===1 && couponOffer(text) && !/[?？]|と(?:言う例|いう例|書く|尋ねる)|(?:二|[2-9]|十|複数)(?:本|個|枚|つ|点)/u.test(text)) {
      const tail = text.split(named[0]).at(-1);
      if (/^[」』]?を?(?:ひとつ|一つ|1つ|(?:1|一)(?:本|個|枚|点))?(?:ください|下さい|ちょうだい|お願いします)[」』。！!]*$/u.test(tail)) {
        const coupon = heldCoupon(ctx.state,ctx.explorer);
        return coupon ? {action:"buy",target:named[0],couponId:coupon.id} : {action:"chat",reply:"使える銀色の優待券が手元にありません。"};
      }
    }
  }
  const voucher = text.match(/^(?:銀色の)?優待券(?:を(?:1枚|一枚)?(?:使って|使用して|使い|使用し)|で)[、,\s]*(.+)$/u);
  const buyWith = text.match(/^[「『]?([^「」『』?？]+?)[」』]?を(?:銀色の)?優待券(?:で|を使って)(?:買う|買います|購入する|購入します)$/u);
  const atDoor = text.match(/^([1-3一二三])番(?:の)?(?:扉|ドア)(?:で|に)(?:銀色の)?優待券を(?:使う|使用する|使います)$/u);
  const doorWith = text.match(/^([1-3一二三])番(?:の)?(?:扉|ドア)を(?:銀色の)?優待券(?:で|を使って)(?:通る|開ける|通ります|開けます)$/u);
  const afterQuote = /^(?:銀色の)?優待券を(?:使う|使います|使用する|適用する)$/u.test(text);
  if ((voucher || atDoor || afterQuote || buyWith || doorWith) && !couponExcluded.test(text)) {
    const coupon = heldCoupon(ctx.state,ctx.explorer);
    if (!coupon) return {action:"chat",reply:"所持品に銀色の優待券がありません。"};
    const targetDoor = atDoor || doorWith || voucher?.[1].match(/^(?:第)?([1-3一二三])番(?:の?(?:扉|ドア))?(?:を|に|へ|から)?(?:開ける|開けます|通る|通ります|進む|進みます|くぐる)$/u);
    if (targetDoor) return {action:"open",door:doorNumber(targetDoor[1]),couponId:coupon.id};
    const buy = buyWith || voucher?.[1].match(/^[「『]?([^「」『』?？]+?)[」』]?を(?:買う|買います|購入する|購入します)$/u);
    if (buy && (!goods.length || goods.some(i=>i.name===buy[1]))) return {action:"buy",target:buy[1],couponId:coupon.id};
    if (afterQuote) return {action:"applyCoupon",couponId:coupon.id};
    return null; // Let the dialogue interpreter resolve a free-form order.
  }
  if (ctx.dialogue?.pending?.action === "ticketDoor" && /^(?:キャンセル|取り消し|やめる)$/u.test(text))
    return {action:"chat",reply:"切符の使用を取りやめました。"};
  let door = ticketMove.exec(text) || ticketAtDoor.exec(text) || doorWithTicket.exec(text) || /^白紙の切符を(?:使う|使います|使いたい|使いたいです|使用する|使用します|使用したい)$/u.exec(text);
  if (!door && ctx.dialogue?.pending?.action === "ticketDoor") door = /^(?:第)?([1-3一二三])(?:番(?:目)?(?:の?(?:扉|ドア))?)?(?:でお願いします|をお願いします|を開け(?:る|ます|てください)|を通(?:る|ります)|に進(?:む|みます)|にします|で|です)?$/u.exec(text);
  if (door) {
    const item = held(ctx.state,ctx.explorer,ticket)[0];
    if (!item) return {action:"chat",reply:"所持品に白紙の切符がありません。"};
    if (!door[1]) {
      const open = (ctx.room.doors || []).map((d,i)=>d && !["閉鎖","closed"].includes(d.status) ? i+1 : 0).filter(Boolean);
      if (!open.length) return {action:"chat",reply:"今は通れる扉がありません。切符は手元に残っています。"};
      if (open.length === 1) return {action:"open",door:open[0],ticketId:item.id};
      ctx.pending = {action:"ticketDoor"};
      return {action:"chat",reply:"白紙の切符をどの扉に使いますか？　扉の番号を教えてください。"};
    }
    return {action:"open",door:doorNumber(door[1]),ticketId:item.id};
  }
  if (parcelDelivery.test(text)) {
    if (!text.includes("小包")) return {action:"chat",reply:"店員に何を渡しますか？　品名を教えてください。"};
    return {action:"deliverParcel"};
  }
  if (/^(?:宛名のない)?小包(?:の封(?:蝋)?|の紐)?を(?:開ける|開けます|開封する|破る|切る)$/u.test(text)) return {action:"openParcel"};
  return null;
}

// Resolve the model’s free-form interpretation against the current request and a real held unit.
export function resolveTicketPlan(ctx, plan) {
  const {state,explorer,text} = ctx;
  const ticketFollowup = ctx.dialogue.pending?.action === "ticketDoor" && /番|扉|ドア/u.test(text) && !/現金|所持金で|自腹/u.test(text);
  if ((ticketText(ctx).includes("白紙の切符") || ticketFollowup) &&
      (plan.action === "open" || plan.ticketUse === true ||
      (plan.needs_operator || plan.action==="chat") && /扉|ドア|[一二三1-3]番/u.test(text) && /使|使用|かざ|通|進|開け/u.test(text))) {
    const declaration = !/[?？]|もし|仮に|場合|使わず|使わな|使いたくな|使いません|使用しな|ずに|しない|ません|ですか|ますか|たら|なら|とは|教えて|と言|と書|と聞|と尋|と仮定|やめ|キャンセル|ないで/u.test(text);
    if (declaration) {
      const unit = heldTicket(state,explorer);
      if (!unit) return {action:"chat",reply:"所持品に白紙の切符がありません。"};
      const numbers = [...text.matchAll(/(\d+|[一二三])\s*番(?!高|安)/gu)].map(m=>({一:1,二:2,三:3})[m[1]] || Number(m[1]));
      const explicitUse = /白紙の切符(?:を(?:一枚|1枚)?(?:使って|使用し|使い[、,]|かざし|差し出し)|で)/u.test(ticketText(ctx));
      if (plan.allowed === true && !plan.needs_operator && plan.action==="open" && (plan.ticketUse===true && explicitUse || ticketFollowup) &&
          numbers.length===1 && numbers[0]===plan.door && /(?:進む|通る|開ける|くぐる|進みます|通ります|開けます|通りたい|進みたい|開けたい)[。！!)]*$/u.test(text)) {
        plan.ticketId = unit.id;
      } else {
        ctx.pending = {action:"ticketDoor"};
        return {action:"chat",reply:"白紙の切符を1枚使って通りますか？　使う場合は通る扉の番号を、取りやめる場合は「キャンセル」と返してください。"};
      }
    } else if (plan.action==="open" || plan.ticketUse) return {action:"chat",reply:"白紙の切符を使うと、扉代が1回免除されます。移動する場合は使う品と扉を指定してください。現金なら「2番の扉を通る」のように指定できます。"};
  }
  if (plan.action==="open" && !plan.ticketId && (/切符|きっぷ/u.test(text) || plan.ticketUse===true))
    return {action:"chat",reply:"使う品を確認します。品名と、通る扉を教えてください。"};
}

export function consumeItem(item, actor, at) {
  Object.assign(item,{location:"consumed",archived:true,ownerId:"",roomId:"",consumedAt:at,consumedBy:actor.id,updatedAt:at});
  delete item.wornBy;
}

export function heldTicket(state, actor, id) {
  return held(state,actor,ticket).find(i=>id === undefined || i.id===id);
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
