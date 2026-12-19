import { randomUUID } from "node:crypto";
import { generateRoomCode } from "./room-codes.js";
import { matchesEvent, passesDoorRate, resolveEvent } from "./event-rules.js";
import { activeRow, itemKey, productList } from "./catalog.js";
import { trackLook } from "./appearance.js";
import { stationary } from "./savings.js";

export const eventEmptyWindow = 5 * 60_000;
const outcomeNames = { success: "成功", failure: "失敗", skipped: "見送り" };
export const eventOccupants = (state, room) => state.explorers.filter(x =>
  activeRow(x) && x.status === "探索中" && x.locationId === room.id);

// Operators can clarify a stalled scene. All mechanical effects stay pinned to entry.
export function eventClearRules(state, run) {
  const template = state.events?.find(e => e.id === run.templateId && e.isEventTemplate && activeRow(e));
  const rules = (template ? template.eventRules : run.rules) || {};
  return { clearCondition: rules.clearCondition || "", clearScene: rules.clearScene || "",
    failureScene: rules.failureScene || "", skipScene: rules.skipScene || "" };
}

// Discord membership includes former visitors. Only game positions count.
export function reusableEventRoom(state, sourceId, doorNumber, destinationId, templateId, time) {
  return state.rooms.find(room => {
    const run = room.eventRun;
    if (!activeRow(room) || !run || run.sourceId !== sourceId || run.doorNumber !== doorNumber ||
        run.destinationId !== destinationId || run.templateId !== templateId) return false;
    if (eventOccupants(state, room).length) return true;
    return run.emptySince != null && time - run.emptySince < eventEmptyWindow;
  });
}

export function enterRouteEvent(state, { source, door, doorNumber, destination, actor, companion, price, actionId }, time = Date.now()) {
  const route = door.routeEvent;
  if (!route || route.destinationId !== destination.id) return null;
  const template = state.events.find(e => e.id === route.templateId);
  if (!activeRow(template)) return null;
  let room = reusableEventRoom(state, source.id, doorNumber, destination.id, template.id, time);
  const depth = (source.isInitial ? 0 : Number(source.depth || 0)) + 1;
  if (!matchesEvent(state, actor, depth, price, template, room?.id) ||
      !passesDoorRate(state,template, source.id, doorNumber, price, Boolean(room),door)) return null;
  if (!room) {
    const opening = route.opening || "扉の先で行く手に異変が起きている。Botに何を確かめたいか伝えてください。";
    room = { id: randomUUID(), code: generateRoomCode(state.rooms), name: "イベント・" + template.title,
      layer: "イベント", depth, description: opening, doors: [], visitorIds: [], createdAt: new Date(time).toISOString(),
      eventRun: { sourceId: source.id, doorNumber, destinationId: destination.id, templateId: template.id,
        title: template.title, premise: template.description || template.title, rules: structuredClone(template.eventRules || {}),
        turns: [], emptySince: null, rewardKeys: [] } };
    state.rooms.unshift(room);
  }
  room.eventRun.emptySince = null;
  room.eventRun.lastEntryId = actionId;
  for (const person of [actor, companion].filter(Boolean)) {
    state.events.unshift({ id: "door-event-" + actionId + "-" + person.id, kind: "イベント", title: template.title,
      description: "扉を通ってイベントに参加", templateId: template.id, triggerDepth: depth, doorPrice: price,
      roomId: room.id, eventRoomId: room.id, explorerId: person.id, at: new Date(time).toISOString() });
  }
  // The template's version serializes once-only draws across different source rooms.
  if (["once", "person"].includes(template.eventRules?.frequency)) template.lastTriggerId = actionId;
  return room;
}

export function settleEventTurn(state, actor, room, turn, ctx, { baseItems, die, refreshPrices }, time = Date.now()) {
  const run = room.eventRun;
  if (!run || actor.locationId !== room.id || actor.arrivalId !== ctx.explorer.arrivalId ||
      JSON.stringify(run) !== JSON.stringify(ctx.room.eventRun) ||
      (ctx.clearRules && JSON.stringify(eventClearRules(state, run)) !== JSON.stringify(ctx.clearRules))) {
    return { changed: false, value: { error: "イベントの状況が変わりました。もう一度行動してください。" } };
  }
  const destination = state.rooms.find(r => r.id === run.destinationId && activeRow(r) && !r.eventRun);
  if (!destination) throw Error("イベントの移動予定先が見つかりません。運営による確認が必要です。");
  const outcome = turn.outcome;
  const success = outcome === "success";
  if (outcome !== "ongoing") {
    if (!Object.hasOwn(outcomeNames, outcome)) throw Error("イベントの成功・失敗・見送りを判別できません。");
    if (success && (typeof turn.evidence !== "string" || !turn.evidence.trim())) throw Error("クリア条件を満たした行動を確認できません。");
    if (!turn.effects || typeof turn.effects !== "object" || Array.isArray(turn.effects)) throw Error("決着時の効果を確認できません。");
  }
  const at = new Date(time).toISOString();
  if (ctx.scope === "room") {
    run.turns.push({ actorId: actor.id, action: ctx.text.slice(0, 600), reply: turn.reply.slice(0, 900) });
    run.turns = run.turns.slice(-12);
  }
  if (ctx.scope === "room" && turn.scene) room.description = turn.scene;
  room.updatedAt = at;
  if (outcome === "ongoing") return { changed: true, value: { reply: turn.reply } };

  // The destination (including any warp) was pinned when the door first opened.
  let resolved = { raw: {}, allowed: [] };
  if (!run.completedIds?.includes(actor.id)) {
    if (success) {
      resolved = resolveEvent(state, room, { eventRules: { ...run.rules, warp: "none" } }, turn.effects, productList(state, baseItems));
    } else if (outcome === "failure" || eventClearRules(state, run).skipScene) {
      // Only the consequences of this branch apply. Never import the success payout.
      const branch = { reward: "none", warp: "none" };
      if (outcome === "failure" && Number.isSafeInteger(run.rules?.failureLoss) && run.rules.failureLoss >= 0)
        branch.moneyDelta = -Math.min(run.rules.failureLoss, Math.max(0, Number(actor.money || 0)));
      if (run.rules?.death === "none") branch.death = "none";
      if (run.rules?.bodyMode === "none") branch.bodyMode = "none";
      resolved = resolveEvent(state, room, { eventRules: branch }, {
        ...turn.effects, money_delta: Math.min(0, turn.effects.money_delta ?? 0), restore_parts: [],
      }, []);
    }
  }
  const effects = normalizeEventEffects(resolved.raw, resolved.allowed);
  const grantedIds = [];
  state.items ||= [];
  run.rewardKeys ||= [];
  effects.itemRewards = effects.itemRewards.filter(product => !run.rewardKeys.includes(itemKey(product.name)));
  for (const product of effects.itemRewards) {
    const key = itemKey(product.name);
    const priced = state.items.find(x => activeRow(x) && itemKey(x.catalogKey || x.name) === key &&
      x.price != null && x.price !== "" && Number.isFinite(Number(x.price)));
    const id = randomUUID();
    state.items.unshift({ id, catalogKey: key, name: product.name, rank: product.rank, effect: product.effect,
      price: priced ? Number(priced.price) : "", location: "explorer", ownerId: actor.id,
      roomId: stationary(product) ? destination.id : "", ...(product.carrySize ? { carrySize: product.carrySize } : {}),
      sourceEventId: "event-result-" + ctx.id, createdAt: at });
    run.rewardKeys.push(key);
    grantedIds.push(id);
  }
  actor.money = Math.max(0, Number(actor.money || 0) + effects.moneyDelta);
  if (effects.addMissingParts.length || effects.restoreParts.length) {
    const parts = new Set([...(actor.missingParts || []), ...effects.addMissingParts]);
    for (const p of effects.restoreParts) parts.delete(p);
    actor.missingParts = [...parts];
    trackLook(actor, state.items, "イベントによる身体変化");
  }
  const members = success && turn.groupExit && ctx.scope === "room" && !effects.death ? eventOccupants(state, room) : [actor];
  const death = effects.death ? die(state, actor, room, run.title, ctx.user.id, ctx.id) : null;
  let pricesChanged = false;
  const moved = [];
  if (!death) for (const member of members) {
    member.locationId = destination.id;
    member.arrivalId = ctx.id + "-" + member.id;
    member.updatedAt = at;
    member.routeNotes = [member.routeNotes, room.name + " → " + destination.name].filter(Boolean).join("\n");
    moved.push(member.id);
    pricesChanged = refreshPrices(destination,false,state) || pricesChanged;
  }
  if (!eventOccupants(state, room).length) run.emptySince = time;
  if (success) run.completedIds = [...new Set([...(run.completedIds || []), actor.id, ...moved])];
  const resultText = eventEffectsText(effects, actor.name || "探索者");
  state.events.unshift({ id: "event-result-" + ctx.id, kind: "イベント", title: run.title + "・" + outcomeNames[outcome], outcome,
    eventRoomId: room.id, explorerId: actor.id, roomId: death ? room.id : destination.id, at,
    description: [ctx.scope === "dm" ? "非公開の行動で決着" : turn.reply, resultText].filter(Boolean).join("\n"), moved, effects: { ...effects, itemRewards: grantedIds } });
  return { changed: true, value: { reply: turn.reply, outcomeLabel: outcomeNames[outcome], resultText, grantedIds, moved, death, destinationId: destination.id, pricesChanged } };
}

function normalizeEventEffects(raw, approvedItems) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("イベント効果がJSONオブジェクトではありません。");
  const moneyDelta = raw.money_delta == null ? 0 : Number(raw.money_delta);
  if (!Number.isSafeInteger(moneyDelta) || Math.abs(moneyDelta) > 100000000) throw new Error("イベントの所持金変化が有効な整数ではありません。");
  const destinationDepth = raw.destination_depth == null ? null : Number(raw.destination_depth);
  if (destinationDepth != null && (!Number.isSafeInteger(destinationDepth) || destinationDepth < 0 || destinationDepth > 10000)) throw new Error("イベントの移動先深度が有効ではありません。");
  const parts = (value, label) => {
    if (value == null) return [];
    if (!Array.isArray(value) || value.length > 12 || value.some((x) => typeof x !== "string" || !x.trim() || x.length > 50)) throw new Error("イベントの身体状態「" + label + "」を読み取れません。");
    return [...new Set(value.map((x) => x.trim()))];
  };
  const requestedItems = raw.item_rewards == null ? [] : raw.item_rewards;
  if (!Array.isArray(requestedItems) || requestedItems.length > 4 || requestedItems.some((x) => typeof x !== "string" || !x.trim())) throw new Error("イベントのアイテム報酬を読み取れません。");
  const catalog = new Map(approvedItems.map((x) => [x.name.trim().toLocaleLowerCase("ja"), x]));
  const itemRewards = [...new Set(requestedItems.map((x) => x.trim().toLocaleLowerCase("ja")))].map((key) => {
    const item = catalog.get(key);
    if (!item) throw new Error("未採用のアイテムがイベント報酬に指定されました。");
    return item;
  });
  if (raw.death != null && typeof raw.death !== "boolean") throw new Error("イベントの死亡判定が真偽値ではありません。");
  return {
    moneyDelta,
    destinationDepth,
    addMissingParts: parts(raw.add_missing_parts, "欠損"),
    restoreParts: parts(raw.restore_parts, "回復"),
    itemRewards,
    death: raw.death === true,
  };
}

function eventEffectsText(effects, recipient) {
  const changes = [];
  if (effects.moneyDelta) changes.push("所持金 " + (effects.moneyDelta > 0 ? "+" : "") + effects.moneyDelta.toLocaleString("ja-JP") + "万円");
  if (effects.destinationDepth != null) changes.push("移動先深度 " + effects.destinationDepth);
  if (effects.warpSkipped) changes.push("条件に合う移動先がなく、ワープは発生しなかった");
  if (effects.addMissingParts.length) changes.push("欠損: " + effects.addMissingParts.join("、"));
  if (effects.restoreParts.length) changes.push("回復: " + effects.restoreParts.join("、"));
  if (effects.itemRewards.length) {
    const names = effects.itemRewards.map((x) => x.name).join("、");
    changes.push(recipient + "が受け取った品: " + names + (effects.death ? "（死亡時に店員が回収）" : ""));
  }
  if (effects.death) changes.push("死亡");
  return changes.length ? "イベント効果: " + changes.join(" / ") : "";
}

