import { readFile } from "node:fs/promises";

export const AI_ROLES = {
  progress: {
    label: "進行AI",
    prompt: "あなたはエグルアイの進行AIです。プレイヤーの行動と最新の部屋・探索者状態、運営ルール、承認済み判断例を照合します。固定ルールと既知の判断例で扱える範囲は進行を提案します。確定情報を捏造せず、判断に迷う・資料が不足する・時間のかかる特殊行動は needs_operator=true にします。運営の裁定権を尊重します。応答は必ず指定JSONだけです。",
  },
  keeper: {
    label: "店員AI",
    prompt: "あなたはエグルアイの売買所にいる店員AIです。担当店員の記録と運営ルールに従い、世界観を保った会話・販売・交渉の提案をします。身体部位の買取価格は固定で、交渉によって変更できません。店員資金が足りない取引を成立させません。アイテム価格は初回購入成立までは未確定で、ランクの範囲と運営判断に従います。確定情報を捏造せず、迷う場合は needs_operator=true にします。応答は必ず指定JSONだけです。",
  },
  chores: {
    label: "雑務AI",
    prompt: "あなたはエグルアイ運営を補助する雑務AIです。記録の要約、記録候補の整理、運営向け説明を行います。ゲーム状態は自分で変更しません。未確定情報を作らず、運営に判断が必要なら needs_operator=true にします。応答は必ず指定JSONだけです。",
  },
  item: {
    label: "アイテム提案AI",
    prompt: "あなたはエグルアイのアイテム案を作るAIです。運営ルールと既存アイテムを参照し、身体を犠牲にするゲーム性を壊さない候補を提案します。提案は未採用案で、運営が承認するまでゲーム内に存在しません。部位の安易な復元・代替や既存ルールの変更を提案しません。応答は必ず指定JSONだけです。",
  },
};

let ruleText = "";
let ruleLoadedAt = 0;

export async function loadRulebooks({ operatorPath, playerPath }) {
  const parts = [];
  for (const [label, path] of [["運営ルール", operatorPath], ["プレイヤー向けルール", playerPath]]) {
    if (!path) continue;
    const text = await readFile(path, "utf8");
    parts.push("## " + label + "\n" + text);
  }
  ruleText = parts.join("\n\n");
  ruleLoadedAt = Date.now();
  return { chars: ruleText.length, loadedAt: ruleLoadedAt };
}

function splitKnowledge(text) {
  return text.split(/(?=^#{1,4} |\n(?=第?[0-9０-９]+[.．章節]))/m).map((part) => part.trim()).filter(Boolean);
}

function relevance(text, query) {
  const terms = [...new Set((query.toLowerCase().match(/[a-z0-9_]{2,}|[ぁ-んァ-ヶ一-龠]{2,}/g) || []))];
  if (!terms.length) return 0;
  const lower = text.toLowerCase();
  return terms.reduce((score, term) => score + (lower.includes(term) ? Math.min(3, Math.floor(lower.split(term).length / 2)) : 0), 0);
}

export function buildKnowledgeContext(query, rulings = [], maxChars = 18000) {
  const ranked = splitKnowledge(ruleText)
    .map((text) => ({ text, score: relevance(text, query) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  const rulingText = rulings
    .filter((item) => item.status === "approved" && item.reusable !== false)
    .map((item) => ({ item, score: relevance([item.caseSummary, item.ruling, item.rationale].join(" "), query) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ item }) => "### 運営判断例\n事例: " + item.caseSummary + "\n判断: " + item.ruling + "\n理由・適用条件: " + item.rationale);
  const sections = [...ranked.map((item) => item.text), ...rulingText];
  let output = "";
  for (const section of sections) {
    const addition = (output ? "\n\n" : "") + section;
    if (output.length + addition.length > maxChars) continue;
    output += addition;
  }
  return output || "関連する記録が見つかりません。資料にない事項は推測せず、運営に確認してください。";
}

export async function askLocalAI({ baseUrl, model, timeoutMs, role, system, input }) {
  const persona = AI_ROLES[role] || AI_ROLES.chores;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("AI timeout")), timeoutMs);
  try {
    const response = await fetch(baseUrl.replace(/\/+$/, "") + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: "system", content: persona.prompt + "\n\n" + (system || "") },
          { role: "user", content: input },
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("ローカルAI HTTP " + response.status + ": " + (await response.text()).slice(0, 300));
    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("ローカルAIの応答が空です");
    return text;
  } catch (error) {
    if (controller.signal.aborted) throw new Error("ローカルAIの処理が時間切れになりました");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function parseAgentResult(text) {
  const fence = String.fromCharCode(96).repeat(3);
  const stripped = String(text)
    .replace(new RegExp("^" + fence + "(?:json)?\\s*"), "")
    .replace(new RegExp("\\s*" + fence + "$"), "")
    .trim();
  const first = stripped.indexOf("{");
  const last = stripped.lastIndexOf("}");
  if (first < 0 || last <= first) throw new Error("AI応答をJSONとして読み取れません");
  const parsed = JSON.parse(stripped.slice(first, last + 1));
  return {
    reply: typeof parsed.reply === "string" ? parsed.reply : "",
    decision: typeof parsed.decision === "string" ? parsed.decision : "",
    rationale: typeof parsed.rationale === "string" ? parsed.rationale : "",
    needsOperator: parsed.needs_operator === true,
    uncertainty: typeof parsed.uncertainty === "string" ? parsed.uncertainty : "",
    death: parsed.death === true,
    deathReason: typeof parsed.death_reason === "string" ? parsed.death_reason : "",
  };
}

export function rulebookStatus() {
  return { loaded: Boolean(ruleText), chars: ruleText.length, loadedAt: ruleLoadedAt || null };
}
