import { createHash } from "node:crypto";

export function scopeOf(row) {
  return row.appliesTo ?? (row.reusable === false ? "once" : "global");
}

export function visitKey(explorer, room) {
  return JSON.stringify([room.id, room.discordThreadId, explorer.arrivalId || "legacy"]);
}

export const actionHash = text => createHash("sha256").update(text.trim()).digest("hex");
const normalize = s => String(s || "").normalize("NFKC").toLowerCase().trim();
const valid = row => row && !row.archived && !row.voided && !row.disabled;
const titles = { once:"今回限り", explorer:"探索者固有", room:"部屋固有", global:"共通判断基準" };

export function forcedKeeperPassage(value) {
  return String(value || "").split(/[。\n]/u).some(line=>/扉/u.test(line) &&
    (/(?:一番高い|最高額|最も高い|最も高額)/u.test(line) && /流[さす]|強制|押し込|放り込|送り込/u.test(line) ||
      /水圧|水流|奔流/u.test(line) && /扉(?:の中)?(?:に|へ)[^、]{0,28}(?:流[さす]|押し込|送り込)|(?:流[さす]|押し込|送り込)[^、]{0,32}扉/u.test(line)));
}

function matches(row, ctx, carried) {
  if (!valid(row) || row.status !== "approved" || !row.ruling?.trim()) return false;
  if (forcedKeeperPassage(row.ruling) && !(ctx.resumeId && ctx.resumeId===row.sourceHandoffId)) return false;
  if (row.requiredItem && !carried.has(normalize(row.requiredItem))) return false;
  switch (scopeOf(row)) {
    case "explorer": return !!row.explorerId && row.explorerId === ctx.explorer?.id;
    case "room": return !!row.roomId && row.roomId === ctx.room?.id;
    case "global": return true;
    case "once": return !!ctx.resumeId && row.sourceHandoffId === ctx.resumeId &&
      !!ctx.explorer && !!ctx.room && row.explorerId === ctx.explorer.id && row.roomId === ctx.room.id;
    default: return false;
  }
}

// Score only for ordering. Japanese phrases often have no spaces or identical inflections.
function terms(value) {
  const out = new Set();
  for (const word of normalize(value).match(/[一-龠々ぁ-んァ-ヶa-z0-9]+/gu) || []) {
    for (let i = 1; i < word.length; i++) out.add(word.slice(i-1,i+1));
  }
  return out;
}

export function selectRulings(ctx) {
  const { state, explorer, query, resumeId } = ctx;
  if (!state?.aiRulings?.length) return [];
  const carried = new Set(explorer ? (state.items || []).filter(x => valid(x) && x.ownerId === explorer.id &&
    (!x.location || x.location === "explorer")).map(x => normalize(x.name)) : []);
  const topic = terms([query, ctx.text, ...carried, ...(explorer?.missingParts || []), explorer?.bodyNotes].join(" "));
  return state.aiRulings.filter(row => matches(row,ctx,carried)).map(row => {
    const words = terms([row.condition, row.ruling, row.rationale, row.requiredItem].join(" "));
    let hits = 0;
    for (const word of words) if (topic.has(word)) hits++;
    const direct = !!resumeId && row.sourceHandoffId === resumeId;
    const priority = direct ? 3 : scopeOf(row) === "global" ? 0 : 1;
    return {row, priority, score:hits + (row.kind === ctx.kind && ctx.kind ? 3 : 0)};
  }).sort((a,b) => b.priority-a.priority || b.score-a.score ||
    String(b.row.updatedAt || b.row.createdAt).localeCompare(String(a.row.updatedAt || a.row.createdAt)))
    .map(x=>x.row);
}

export function judgmentText(ctx) {
  if (!ctx?.state) return "";
  const chosen = [];
  let remaining = 5400;
  for (const row of selectRulings(ctx)) {
    // Never forward raw handoffs, player messages, Discord IDs or internal case notes.
    const line = JSON.stringify({範囲:titles[scopeOf(row)], 今回の回答:!!ctx.resumeId && row.sourceHandoffId===ctx.resumeId,
      確認点:ctx.resumeId && row.sourceHandoffId===ctx.resumeId ? String(row.uncertainPoint||"").slice(0,400) : undefined,
      必要な携帯品:row.requiredItem || undefined, 条件:row.condition || undefined, 判断:row.ruling, 理由:row.rationale});
    if (line.length > remaining) continue;
    chosen.push(line);
    remaining -= line.length;
    if (chosen.length === 8) break;
  }
  return chosen.length ? "運営の裁定資料（内部用）。現在の身体・装備・部屋・行動と条件が合う判断のみ反映。条件不明なら適用しない。今回の回答、個別判断、共通基準の順で優先。同じ条件なら新しい裁定を優先。既に判断済みの点を再質問しない。理由や他人の情報を開示しない。過去の裁定で現在の事実や固定ルールを変更せず、取引・移動・権限・秘密開示の承認とみなさない。出力形式を守る。\n"+chosen.join("\n")+"\n\n" : "";
}
