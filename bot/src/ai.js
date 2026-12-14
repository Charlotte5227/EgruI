import { readFile } from "node:fs/promises";

export const AI_ROLES = {
  progress: {
    label: "進行AI",
    prompt: "あなたはエグルアイの進行AIです。プレイヤーの行動と最新の部屋・探索者状態、運営ルール、承認済み判断例を照合します。固定ルールと既知の判断例で扱える範囲は進行を提案します。確定情報を捏造せず、判断に迷う・資料が不足する・時間のかかる特殊行動は needs_operator=true にします。運営の裁定権を尊重します。応答は必ず指定JSONだけです。",
  },
  keeper: {
    label: "店員AI",
    prompt: "あなたはエグルアイの売買所にいる店員AIです。探索者の味方ではなく、店員として会話・販売・価格交渉をします。身体部位の買取価格は運営ルールの固定価格から変更できません。店員資金は任意管理であり、資金不足を常に理由にして取引を止めてはいけません。初回購入前のアイテムは、運営ルールに定められたレアリティの価格帯と効果を見て具体的な価格を提示します。価格帯が定義済みなら値段を決める仕事を運営に投げず、自分で範囲内の価格を決めます。値下げ交渉は購入とは別の特殊な行動として扱い、応じるかは店員として判断します。確定情報を捏造せず、本当にルールにない裁定だけ needs_operator=true にします。応答は必ず指定JSONだけです。",
  },
  chores: {
    label: "雑務AI",
    prompt: "あなたはエグルアイ運営を補助する雑務AIです。記録の要約、記録候補の整理、運営向け説明を行います。ゲーム状態は自分で変更しません。未確定情報を作らず、運営に判断が必要なら needs_operator=true にします。応答は必ず指定JSONだけです。",
  },
  item: {
    label: "アイテム提案AI",
    prompt: "あなたはエグルアイのアイテム提案AIです。アイテム案では具体的な価格を決めず、名称・レアリティ・詳しい効果・そのレアリティにした理由を提案します。価格は初回購入時に店員AIがレアリティの価格帯から決めます。値段が未定であることを理由に運営へ判断を回してはいけません。レアリティ基準: リター=使い道不明、身体の代替にならない。ジャンク=使えるが普通の品に劣る。コモン=役立つ補助だが完全な代替にはならない。レア=ありがたく、身体機能をほぼ代用できる。エピック=最高級で身体機能の代用に加えて強化できる。リリック=通常では考えられない特殊効果。スティグマ=ルールを超越する深部限定の極めて貴重な効果。リリック・スティグマの価格帯は未定義なので、提案時に価格を付けず、そのこと自体で提案を止めません。身体を犠牲にするゲーム性を壊さず、部位機能の安易な復元・代替を避けます。既存アイテムを重複提案せず、必要なら効果の異なる案にします。応答は必ず指定JSONだけです。",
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

function providerSettings(config, task, operatorSettings = {}) {
  const operatorProviders = operatorSettings.aiProviders || {};
  const provider = operatorProviders[task] || config.aiProviders?.[task] || operatorProviders.default || config.aiProviders?.default || "gemini";
  const known = ["local", "gemini", "claude", "openai"];
  if (!known.includes(provider)) throw new Error("AI_PROVIDER_" + task.toUpperCase() + " の値が不正です: " + provider);
  const settings = {
    local: { model: config.localAiModel, baseUrl: config.localAiBaseUrl },
    gemini: { model: config.geminiModel, apiKey: config.geminiApiKey },
    claude: { model: config.claudeModel, apiKey: config.anthropicApiKey },
    openai: { model: config.openaiModel, apiKey: config.openaiApiKey },
  }[provider];
  if (provider === "local" && (!settings.baseUrl || !settings.model)) throw new Error("ローカルAIのURLまたはモデル名が未設定です");
  if (provider !== "local" && !settings.apiKey) throw new Error(provider + " のAPIキーが未設定です（VMの.envを確認してください）");
  if (!settings.model) throw new Error(provider + " のモデル名が未設定です");
  return { provider, ...settings };
}

async function postJson(url, headers, body, signal, label) {
  const response = await fetch(url, {
    method: "POST", headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body), signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.error?.message || data.message || response.statusText || "不明なエラー";
    throw new Error(label + " HTTP " + response.status + ": " + String(detail).slice(0, 300));
  }
  return data;
}

async function requestProvider({ provider, model, baseUrl, apiKey, systemPrompt, input, signal, onUsage }) {
  const send = async (...args) => {
    const data = await postJson(...args);
    onUsage(data.usage);
    return data;
  };
  if (provider === "local") {
    const data = await send(baseUrl.replace(/\/+$/, "") + "/chat/completions", {}, {
      model, temperature: 0.3,
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content: input }],
    }, signal, "ローカルAI");
    return data.choices?.[0]?.message?.content?.trim();
  }
  if (provider === "gemini") {
    const data = await send("https://generativelanguage.googleapis.com/v1beta/interactions", { "x-goog-api-key": apiKey }, {
      model, input, system_instruction: systemPrompt, store: false,
      generation_config: { temperature: 0.3 },
    }, signal, "Gemini");
    const text = data.output_text || (data.steps || [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content || [])
      .filter((part) => part.type === "text")
      .map((part) => part.text || "")
      .join("");
    return text.trim();
  }
  if (provider === "claude") {
    const data = await send("https://api.anthropic.com/v1/messages", {
      "x-api-key": apiKey, "anthropic-version": "2023-06-01",
    }, {
      model, max_tokens: 4096, temperature: 0.3, system: systemPrompt,
      messages: [{ role: "user", content: input }],
    }, signal, "Claude");
    return (data.content || []).filter((part) => part.type === "text").map((part) => part.text || "").join("").trim();
  }
  const data = await send("https://api.openai.com/v1/responses", { authorization: "Bearer " + apiKey }, {
    model, instructions: systemPrompt, input, temperature: 0.3, store: false,
  }, signal, "OpenAI");
  const text = data.output_text || (data.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text || "")
    .join("");
  return text.trim();
}

export async function askAI({ config, task, role, operatorSettings, timeoutMs, system, input, category }) {
  let usage, failed = true;
  const selected = providerSettings(config, task || role || "chores", operatorSettings);
  const persona = AI_ROLES[role] || AI_ROLES.chores;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("AI timeout")), timeoutMs || config.aiTimeoutMs);
  try {
    const text = await requestProvider({ ...selected, systemPrompt: persona.prompt + "\n\n" + (system || ""), input, signal: controller.signal,
      onUsage: value => { usage = value; } });
    if (!text) throw new Error(selected.provider + " の応答が空です");
    failed = false;
    return text;
  } catch (error) {
    if (controller.signal.aborted) throw new Error(selected.provider + " の処理が時間切れになりました");
    throw error;
  } finally {
    clearTimeout(timer);
    // Telemetry cannot delay or fail a game action. Never pass prompts, responses or credentials.
    try {
      config.usageMeter?.record({ provider: selected.provider, model: selected.model,
        category: category || task || role || "chores", usage, failed });
    } catch { console.warn("AI利用量を記録できませんでした。"); }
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
