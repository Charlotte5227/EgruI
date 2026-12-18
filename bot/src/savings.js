import { createHash, randomUUID } from "node:crypto";

export const kinds = ["貯金箱", "タンス", "金庫"];
function storageName(value) {
  const name = String(value ?? "").normalize("NFKC").trim();
  return ["箪笥","たんす"].includes(name) ? "タンス" : name;
}
export function kindOf(item) {
  const keys = [storageName(item?.catalogKey), storageName(item?.name)];
  return ["タンス", "金庫", "貯金箱"].find(k => keys.includes(k));
}
export const stationary = item => ["タンス","金庫"].includes(kindOf(item));
export function placementNote(item) {
  return stationary(item) ? "\n" + kindOf(item) + "はこの部屋でのみ一時所持できます。移動前にBotのDMで「" + kindOf(item) + "を設置」と伝えてください。入金は0万円でも構いません。" : "";
}
const active = x => x && !x.archived && !x.voided;
const valid = n => n !== "" && n != null && Number.isSafeInteger(Number(n)) && Number(n) >= 0;
const digest = (salt, code) => createHash("sha256").update(salt + "\n" + code).digest("hex");
const fail = error => ({ changed: false, value: { error } });
export const changedMessage = "現在地・所持品・貯蓄の状態が変わりました。もう一度、行動を伝えてください。";

export function originOf(state, item) {
  // A new purchase, including a resale, supersedes the item's old pickup history.
  if (stationary(item) && item.roomId) return item.roomId;
  const seller = item.obtainedFromKeeperId || item.shopKeeperId;
  return item.pickedUpFromRoomId || state.events?.find(e => active(e) && e.itemId === item.id && e.roomId && ["取引","拾得"].includes(e.kind))?.roomId ||
    (seller && state.keepers?.find(k => k.id === seller)?.roomId) || item.roomId;
}

// Temporary possession lets the buyer choose a placement in DM. It never grants portability.
export function pendingFurniture(state, actor) {
  if (!actor) return [];
  return (state.items || []).filter(item => active(item) && item.ownerId === actor.id &&
    (!item.location || item.location === "explorer") && stationary(item));
}

export function placementBlock(state, actor, companion = false) {
  const items = pendingFurniture(state, actor);
  if (!items.length) return "";
  if (companion) return "同行者に未設置の設備があります。設置を済ませてから協力を申し込んでください。";
  const outside = items.some(item => {
    const room = originOf(state, item);
    return room && room !== actor.locationId;
  });
  if (outside) return "未設置のタンス・金庫の記録に、現在地と異なる部屋が含まれます。運営に所在の確認を依頼してください。";
  return "未設置のタンス・金庫は持ち出せません。BotのDMで「タンスを設置」または「金庫を設置」と伝え、すべて設置してから移動してください。入金は0万円でも構いません。";
}

export function containers(state, actor, room) {
  const savings = (state.savings || []).filter(active);
  const linked = new Set(savings.map(s => s.itemId).filter(Boolean));
  const items = new Map((state.items || []).filter(active).map(x => [x.id,x]));
  const list = [];
  for (const item of items.values()) {
    const kind = kindOf(item);
    if (!kind || item.ownerId !== actor.id || (item.location && item.location !== "explorer") || item.savingId || linked.has(item.id)) continue;
    const origin = kind === "貯金箱" ? "" : originOf(state, item);
    if (origin && origin !== room.id) continue;
    list.push({ item, kind, balance: item.storedAmount ?? 0 });
  }
  for (const s of savings) {
    if (s.roomId !== room.id || !kinds.includes(s.kind) || !["保管中","回収済み"].includes(s.status)) continue;
    if (s.status === "回収済み" ? (!s.itemId || Number(s.amount) !== 0) : !!s.recoveredBy) continue;
    const item = items.get(s.itemId);
    if (s.itemId && (!item || item.savingId !== s.id || item.location !== "saving" || item.roomId !== room.id ||
        item.ownerId || kindOf(item) !== s.kind || item.storedAmount)) continue;
    list.push({ item, saving: s, kind: s.kind, balance: s.amount });
  }
  return list;
}

// The same object must still be in the same place after the modal, AI call and any 409 retry.
export function stamp(target, mode) {
  const {item, saving} = target;
  if (mode !== "deposit" || !saving) return digest("storage", JSON.stringify([item, saving]));
  // A deposit adds the agreed amount to the live balance. Moving or reconfiguring the container still invalidates it.
  const {amount, updatedAt, _version, recoveredBy, ...terms} = saving;
  return digest("deposit", JSON.stringify([item && {...item, _version:undefined, updatedAt:undefined}, terms, recoveredBy || ""]));
}
export function fingerprint(actor, room, body) {
  return digest("actor", JSON.stringify([actor.id, actor.arrivalId, room.id,
    room.discordThreadId, room.description, room.objects, room.visibleObjects, body]));
}

function record(draft, actor, room, target, action, amount, at) {
  const { item, saving, kind } = target;
  const description = actor.name + " ／ " + kind + " ／ " + action + (amount == null ? "" : " " + amount + "万円");
  (draft.events ||= []).unshift({ id: randomUUID(), at, kind: "取引", title: action, description,
    explorerId: actor.id, roomId: room.id, itemId: item?.id, savingId: saving?.id, amount });
  (draft.audit ||= []).unshift({ id: randomUUID(), at, type: "貯蓄・残留物", action, label: kind,
    actor: actor.discordUserId, details: description });
  draft.audit = draft.audit.slice(0, 500);
}

// Caller checks the actor, room and disclosure/physical ruling before entering the transaction.
export function settle(draft, actor, room, key, op) {
  const target = containers(draft, actor, room).find(x => stamp(x,op.mode) === key);
  if (!target) return fail(changedMessage);
  const { item, saving: s, kind, balance } = target;
  if (!valid(balance) || !valid(actor.money)) return fail("金額の記録を運営に確認してください。");
  const before = Number(balance), cash = Number(actor.money), at = new Date().toISOString();
  const success = (action, amount, text) => {
    record(draft, actor, room, target, action, amount, at);
    return { changed: true, value: { text } };
  };
  if (op.mode === "collect") {
    if (!before || (!s && kind !== "貯金箱") || !valid(cash + before)) return fail("回収できるお金がありません。");
    if (kind === "金庫") {
      if (!s.safeHash || !s.safeSalt) return fail("暗証番号が未設定です。運営に確認してください。");
      if (!op.code) return fail("暗証番号を入力してください。");
      const tried = Number(s.attempts?.[actor.id] ?? 0);
      if (!valid(tried) || tried >= 3) return fail("この探索者はこの金庫の入力上限に達しました。");
      s.attempts = { ...s.attempts, [actor.id]: tried + 1 };
      s.updatedAt = at;
      if (digest(s.safeSalt, op.code) !== s.safeHash) {
        return success("金庫の照合不一致", null, "番号が違います。この探索者は残り" + (2 - tried) + "回です。");
      }
    }
    if (s) Object.assign(s, { amount: 0, status: "回収済み", recoveredBy: actor.id, recoveredAmount: before, recoveredAt: at, updatedAt: at });
    else { delete item.storedAmount; item.updatedAt = at; }
    actor.money = cash + before; actor.updatedAt = at;
    return success("貯蓄を回収", before, kind + "から" + before + "万円を回収しました。所持金は" + actor.money + "万円です。");
  }
  if (op.mode === "pickup") {
    if (kind !== "貯金箱" || !s || !item) return fail("この品は持ち出せません。");
    Object.assign(item, { location: "explorer", ownerId: actor.id, roomId: "", storedAmount: before, updatedAt: at });
    delete item.savingId;
    delete s.itemId;
    Object.assign(s, { status: "回収済み", carriedBy: actor.id, recoveredBy: actor.id, recoveredAmount: before, amount: 0, recoveredAt: at, updatedAt: at });
    return success("貯金箱を携帯", before, "貯金箱を中身ごと持ち出しました。所持金は変わりません。");
  }
  if (!["carry","place","deposit"].includes(op.mode) || (op.mode === "deposit") !== !!s ||
      (op.mode === "carry" && kind !== "貯金箱")) return fail("対象と操作を確認してください。");
  const n = op.amount;
  if (!Number.isSafeInteger(n) || n < 0 || !valid(before + n) || (!n && op.mode !== "place")) return fail("金額を万円単位の整数で指定してください。");
  if (n > cash) return fail("所持金が足りません。");
  if (op.mode === "carry") {
    item.storedAmount = before + n; item.updatedAt = at;
  } else if (s) {
    if (kind === "金庫" && (!s.safeHash || !s.safeSalt)) return fail("暗証番号が未設定です。運営に確認してください。");
    Object.assign(s, { amount: before + n, status: "保管中", updatedAt: at, recoveredBy: "" });
    delete s.recoveredAmount; delete s.recoveredAt;
  } else {
    if (kind === "金庫" && !op.code?.trim()) return fail("金庫の暗証番号を入力してください。");
    const row = { id: randomUUID(), kind, name: item.name, itemId: item.id, placedBy: actor.id, roomId: room.id,
      status: "保管中", amount: before + n, attempts: {}, hidden: !!op.hidden, placement: op.placement || "",
      recovery: op.recovery || "", createdAt: at, updatedAt: at };
    if (kind === "金庫") {
      row.safeSalt = randomUUID();
      row.safeHash = digest(row.safeSalt, op.code);
    }
    Object.assign(item, { ownerId: "", location: "saving", roomId: room.id, savingId: row.id, updatedAt: at });
    delete item.storedAmount;
    (draft.savings ||= []).unshift(row);
    target.saving = row;
  }
  actor.money = cash - n; actor.updatedAt = at;
  const action = op.mode === "carry" ? "貯金箱に入れて携帯" : s ? "追加入金" : kind + "を設置";
  return success(action, n, action + "しました。今回の入金は" + n + "万円、所持金は" + actor.money + "万円です。" +
    (s ? "" : "\n" + kind + "の中身は合計" + (before + n) + "万円です。"));
}
