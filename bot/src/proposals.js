import { randomUUID } from "node:crypto";
import { ChannelType } from "discord.js";
import { askAI, buildKnowledgeContext } from "./ai.js";
import { catalogItems, itemKey } from "./catalog.js";
import { BASE_ITEMS, createAiHandoff, isOperator, proposalChannels, settingsOf, writeAudit } from "./commands.js";
import { runRoomSerial } from "./room-queue.js";
import { recordRuntimeError } from "./runtime-log.js";

const ranks = ["リター", "ジャンク", "コモン", "レア", "エピック", "リリック", "スティグマ"];
const instruction = "この投稿に「採用　理由」または「不採用　理由」と返信してください。";
const payload = content => ({ content, allowedMentions: { parse: [], repliedUser: false } });
const pending = row => row.status === "pending" && !row.voided && !row.archived;
const unchanged = error => ({ changed: false, value: { error } });
const label = proposal => proposal.title || proposal.name;

function channelKind(message, state, config) {
  if (!isOperator(message, state, config.operatorRoleIds)) return;
  const settings = settingsOf(state);
  if (message.channel.id === settings[proposalChannels["item-channel"].key]) return "item";
  if (message.channel.id === settings[proposalChannels["event-channel"].key]) return "event";
}

function proposals(state, kind) {
  return kind === "item" ? state.itemProposals || [] :
    (state.operatorSettings || []).filter(row => row.kind === "イベント案");
}

function itemPrompt(state) {
  const existing = [...BASE_ITEMS, ...catalogItems(state)].map(x => x.name + "（" + x.rank + "）" + x.effect);
  return [
    "運営の要望に沿ったアイテム案を1つ作成。既存品との重複を避け、名称・ランク・具体的な効果・制約・ランクの理由を返す。価格は設定しない。価格未定でも提案する。",
    "身体機能の補助と復元を区別。耐久値などは要望がある場合に限る。イベント限定獲得の指定がある場合だけeventOnlyをtrueにする。",
    "使えるランク " + ranks.join("、"),
    "リター0〜5、ジャンク3〜50、コモン50〜500、レア500〜1000、エピック1000〜100000万円がランクの目安。リリック・スティグマは価格帯未定。提案文には金額を入れない。",
    "採用済みと候補の品\n" + existing.join("\n"),
    'JSONのみ {"name":"","rank":"","effect":"","rationale":"","eventOnly":false,"needs_operator":false,"uncertainty":""}',
  ].join("\n");
}

// The preview and the accepted event use the same validated values.
const chanceNames = {cheapChance:"最安の重み", normalChance:"普通の重み", highChance:"最高の重み"};
const numbers = {
  fixedDepth: "固定深度", minDepth: "最低深度", maxDepth: "最高深度",
  minPrice: "扉の最低額（万円）", maxPrice: "扉の最高額（万円）",
  minMoney: "最低所持金（万円）", maxMoney: "最高所持金（万円）", moneyDelta: "所持金の増減（万円）",
  distance: "移動幅（層以内）", warpMin: "移動先の最低深度", warpMax: "移動先の最高深度",
};
const lists = { hasItems: "所持", noItems: "未所持", missing: "欠損中", intact: "残存", lose: "失う部位", restore: "回復する部位" };
const clearFields = {clearCondition: "クリア条件", clearScene: "クリア時", failureScene: "失敗時", skipScene: "見送り時"};
const options = {
  trigger: { optional: "任意発生", fixed: "固定発生" },
  frequency: { every: "条件に合うたび", once: "セカイで1回", person: "探索者ごとに1回" },
  warp: { ai: "ワープはAI判断", none: "ワープなし", existing: "既存の部屋へ", new: "新しい部屋へ" },
  direction: { both: "両方向", deep: "深い方へ", shallow: "浅い方へ" },
  noTarget: { skip: "候補なしでワープ省略", operator: "候補なしで運営に確認" },
  reward: { none: "アイテムなし", ai: "報酬はAI判断", items: "指定報酬" },
  bodyMode: { none: "身体変化なし", ai: "身体変化はAI判断", set: "部位を指定" },
  death: { always: "必ず死亡", none: "死亡効果なし", ai: "死亡はAI判断" },
};

function eventPrompt(state) {
  return [
    "運営の要望に沿ったダンジョンのイベント候補を1件作成。基本は任意発生。出来事、起こりうる影響と雰囲気を短く描く。扉価格は目安。既存案との重複を避ける。",
    "eventRulesには運営が明示した設定だけを入れる。指定がなければ {}。通常イベントの当選後に使う相対的な選択の重みはcheapChance（最安）、normalChance（普通・中央）、highChance（最高）に0〜100の数値で指定。小数可。全価格帯を指定する要望なら3欄すべてに入れる。0は候補外。省略時は標準の重み10、候補がすべて未指定ならAIが選ぶ。固定と重みは併用不可。その他の数値は整数。文字列の一覧は読点区切り。固定ならtrigger=fixedとfixedDepthを指定。",
    "各案には例外としてeventRules.clearCondition（何を成し遂げれば終わるか）とclearScene（達成した瞬間の変化・出口）を必ず提案する。それぞれ1文で、短く具体的に。解法を一つに限定しない。条件設定のない通過イベントに謎解きを追加しない。報酬指定時はreward=items、rewardNamesに採用済みの品名を配列で最大4種類。未採用品は要確認。部位を指定する時はbodyMode=set。ワープの制約はwarp=existingかnewと併用。",
    "挑戦に失敗した場合はfailureScene、無視・断念して通過した場合はskipSceneに、運営が指定した条件と結果を書く。成功報酬は成功時だけ。失敗・見送りの損失はそれぞれの欄に書き、成功時のmoneyDeltaやloseに混ぜない。成功条件が満たされなければ原則報酬なし。起きていない例外の扱いや手渡しの所作まで網羅するために運営へ質問しない。",
    "宛名のない小包の入口配達は実装済み。受託時は指定品として小包1個を付与し、moneyDelta=0。始まりの部屋の店員が未開封の現物を受け取り100万円を一度だけ支払う。外箱の擦れは受理、開封・封の破損・中身の欠落は不受理。仮定の破損、手渡しの方法、支払手順は未確定事項にしない。拾うだけのイベントは拾うこと自体がクリア条件。謎や罰を足さない。",
    JSON.stringify({ 数値: numbers, 一覧: lists, 選択肢: options }),
    "報酬に使える品名 " + JSON.stringify(catalogItems(state).map(item => item.name)),
    "既存の候補 " + JSON.stringify((state.events || []).filter(e => e.isEventTemplate && !e.archived && !e.voided).map(e => e.title)),
    'JSONのみ {"title":"","description":"","priceGuidance":"","rationale":"","eventRules":{},"needs_operator":false,"uncertainty":""}',
  ].join("\n");
}

function readRules(input, state) {
  const rules = {};
  const invalid = () => { throw new Error("イベントの指定条件を確認してください。"); };
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid();
  for (const [key, value] of Object.entries(input)) {
    if (value == null || value === "") continue;
    if (Object.hasOwn(chanceNames, key)) {
      if (!Number.isFinite(value) || value < 0 || value > 100) invalid();
    } else if (Object.hasOwn(numbers, key)) {
      const max = /depth|distance|warp/i.test(key) ? 10000 : 100000000;
      if (!Number.isSafeInteger(value) || Math.abs(value) > max || (key !== "moneyDelta" && value < 0)) invalid();
    } else if (Object.hasOwn(clearFields, key)) {
      rules[key] = requiredField(value, 300);
      continue;
    } else if (Object.hasOwn(lists, key)) {
      if (typeof value !== "string" || value.length > 240 || !value.trim()) invalid();
      if (value.split(/[,、\n]/u).length > 12 || value.split(/[,、\n]/u).some(s => s.trim().length > 50)) invalid();
    } else if (Object.hasOwn(options, key)) {
      if (typeof value !== "string" || !Object.hasOwn(options[key], value)) invalid();
    } else if (key === "rewardNames") continue;
    else invalid();
    rules[key] = value;
  }
  if (rules.fixedDepth != null) rules.trigger = "fixed";
  rules.trigger ||= "optional";
  if (rules.trigger === "fixed" && Object.keys(chanceNames).some(k=>rules[k]!=null)) invalid();
  if (rules.trigger === "fixed" && (!rules.fixedDepth || rules.minDepth != null || rules.maxDepth != null)) invalid();
  for (const [lo, hi] of [["minDepth","maxDepth"],["minPrice","maxPrice"],["minMoney","maxMoney"],["warpMin","warpMax"]]) {
    if (rules[lo] > rules[hi]) invalid();
  }
  if ((rules.distance != null || rules.warpMin != null || rules.warpMax != null || rules.direction || rules.noTarget)
      && !["new","existing"].includes(rules.warp)) invalid();
  if ((rules.lose || rules.restore) && rules.bodyMode !== "set") invalid();
  const rewards = input.rewardNames || [];
  if (!Array.isArray(rewards) || rewards.length > 4 || (rules.reward === "items") !== Boolean(rewards.length)) invalid();
  if (rewards.length) {
    const products = catalogItems(state);
    rules.rewardIds = rewards.map(name => {
      const matches = products.filter(item => itemKey(item.name) === itemKey(name));
      if (matches.length !== 1) invalid();
      return matches[0].id;
    });
    if (new Set(rules.rewardIds).size !== rewards.length) invalid();
  }
  return rules;
}

function ruleSummary(rules, state) {
  const fields = [];
  for (const [key, value] of Object.entries(rules)) {
    if (key === "rewardIds") {
      const products = catalogItems(state);
      fields.push("報酬　" + value.map(id => products.find(item => item.id === id)?.name || "要確認").join("、"));
    } else if (Object.hasOwn(chanceNames,key)) fields.push(chanceNames[key]+" "+value);
    else if (options[key]) fields.push(options[key][value]);
    else fields.push((numbers[key] || lists[key] || clearFields[key]) + " " + value);
  }
  return fields.join(" ／ ");
}

function requiredField(value, limit) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) throw new Error("提案の形式または長さを確認してください。");
  return value.trim();
}

async function generate(kind, request, state, config) {
  const item = kind === "item";
  const task = item ? "item" : "chores";
  const input = [item ? itemPrompt(state) : eventPrompt(state),
    "運営資料\n" + buildKnowledgeContext(request),
    "運営の要望\n" + request].join("\n");
  const raw = await askAI({ judgment: { state, query:request, kind }, config, task, role: task, category: kind, operatorSettings: settingsOf(state), timeoutMs: config.aiTimeoutMs, input });
  const row = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  if (row.needs_operator === true) throw new Error(String(row.uncertainty || "AIが判断に迷いました。").slice(0, 350));
  const rationale = String(row.rationale || "").slice(0, 800);
  if (item) {
    const rank = ranks.find(rank => String(row.rank).includes(rank));
    if (!rank) throw new Error("レアリティが不明です。");
    return { name: requiredField(row.name, 80), rank, effect: requiredField(row.effect, 1000), eventOnly: row.eventOnly === true, rationale };
  }
  const eventRules = readRules(row.eventRules ?? {}, state);
  if (!eventRules.clearCondition || !eventRules.clearScene) throw new Error("新規イベント案のクリア条件・達成時の内容が不足しています。");
  return { kind: "イベント案", title: requiredField(row.title, 100), description: requiredField(row.description, 1200),
    priceGuidance: String(row.priceGuidance || "").slice(0, 180), eventRules, rulesText: ruleSummary(eventRules, state), rationale };
}

function proposalText(row) {
  const isItem = Boolean(row.name);
  const lines = [
    "**" + (isItem ? "アイテム案" : "イベント案") + "　" + label(row) + "**",
    isItem ? row.rank + " ／ " + (row.eventOnly ? "イベント限定獲得" : "通常入荷可") : row.rulesText || "任意発生",
    row.effect || row.description,
  ];
  if (row.priceGuidance) lines.push("扉価格の目安　" + row.priceGuidance);
  const footer = row.status === "pending" ? instruction :
    (row.status === "approved" ? "採用済み" : "不採用") + "　<@" + row.reviewedByDiscordId + ">";
  const body = lines.join("\n");
  if (body.length + footer.length > 1950) throw new Error("提案が長すぎます。要望を絞ってください。");
  const rationale = row.rationale ? ("\n提案理由　" + row.rationale).slice(0, 1950 - body.length - footer.length) : "";
  return body + rationale + "\n\n" + footer;
}

function parseDecision(text) {
  const verdict = /^(?:(?:結論|判断|判定)[：:\s]+)?(不採用|却下|採用)(?:にします|とします|します|です|でお願いします)?(?:$|[、。！!：:\s]+([\s\S]*))$/u;
  const lines = text.split(/\r?\n/u);
  const first = text.match(verdict);
  const last = lines.length > 1 && lines.at(-1).trim().match(verdict);
  if (first && last) return null;
  const match = first || last;
  if (!match) return null;
  const explanation = first ? match[2] || "" : [...lines.slice(0, -1), match[2] || ""].join("\n");
  const reason = explanation.trim().replace(/^理由[：:\s]+/u, "");
  if (/^(?:しない|しません|できない|できません|せず|ではな|を保留|保留|[?？])|(?:^|\n)(?:採用|不採用|却下)($|[。！：:\s])/u.test(reason)) return null;
  return { decision: match[1] === "採用" ? "approved" : "rejected", reason };
}

function approve(state, row, reviewer, time) {
  if (row.name) {
    if (catalogItems(state).some(item => itemKey(item.name) === itemKey(row.name))) return "同名の採用済みアイテムがあります。";
    state.items ||= [];
    state.items.unshift({
      id: randomUUID(), name: row.name, rank: row.rank, effect: row.effect, eventOnly: row.eventOnly === true,
      price: "", location: "catalog", ownerId: "", roomId: "", catalogKey: row.name.toLocaleLowerCase("ja"),
      createdBy: "AI提案:" + row.id, approvedAt: time, approvedByDiscordId: reviewer,
    });
    return;
  }
  const rules = row.eventRules || { trigger: "optional" };
  if (row.rulesText && ruleSummary(rules, state) !== row.rulesText) return "報酬や条件が変わりました。提案を作り直してください。";
  state.events ||= [];
  const existing = state.events.filter(e => e.isEventTemplate && !e.voided && !e.archived);
  if (existing.some(e => e.title === row.title)) return "同名のイベント候補があります。";
  if (rules.trigger === "fixed" && existing.some(e => e.eventRules?.trigger === "fixed" && e.eventRules.fixedDepth === rules.fixedDepth)) {
    return "同じ深度に固定イベントがあります。運営サイトで設定を確認してください。";
  }
  state.events.unshift({
    id: randomUUID(), kind: "イベント", title: row.title, description: row.description, priceGuidance: row.priceGuidance,
    isEventTemplate: true, eventRules: rules, createdFromProposalId: row.id, approvedByDiscordId: reviewer, at: time, createdAt: time,
  });
}

function referencedProposal(state, kind, message) {
  return proposals(state, kind).find(row => row.proposalMessageId === message.reference?.messageId &&
    row.channelId === message.channel.id && row.guildId === message.guild.id && !row.voided && !row.archived);
}

async function review(message, client, config, kind, text, original) {
  const answer = parseDecision(text);
  if (!answer) return message.reply(payload(instruction.replace("この投稿", "Botの提案")));
  if (!pending(original)) {
    return message.reply(payload(original.status === "approved" ? "この案は採用済みです。" : "この案は不採用になりました。"));
  }
  const post = await message.fetchReference();
  if (post.author.id !== message.client.user.id || post.id !== original.proposalMessageId ||
      post.content !== proposalText(original)) {
    return message.reply(payload("審査待ちの提案本文を確認できません。作成完了を待つか「@Bot 再掲 " + original.id + "」で再掲してください。"));
  }
  const result = await client.transact("proposal-review:" + message.id, draft => {
    if (channelKind(message, draft, config) !== kind) return unchanged("受付先か運営権限が変わりました。");
    const row = referencedProposal(draft, kind, message);
    if (!row || row.id !== original.id) return unchanged("最新の提案投稿に返信してください。");
    if (!pending(row)) return unchanged(row.status === "approved" ? "この案は採用済みです。" : "この案は不採用になりました。");
    if (proposalText(row) !== proposalText(original)) return unchanged("提案の内容が変わりました。再掲してから確認してください。");
    const time = new Date().toISOString();
    if (answer.decision === "approved") {
      const error = approve(draft, row, message.author.id, time);
      if (error) return unchanged(error);
    }
    Object.assign(row, {
      status: answer.decision, reviewedAt: time, reviewedByDiscordId: message.author.id,
      reviewReason: answer.reason, reviewMessageId: message.id,
    });
    const type = row.name ? "アイテム案" : "イベント案";
    writeAudit(draft, type + (row.status === "approved" ? "採用" : "不採用"), type, label(row), answer.reason, message.author.id);
    return { changed: true, value: { id: row.id } };
  });
  if (result.duplicate) return;
  if (result.value?.error) return message.reply(payload(result.value.error));
  const saved = referencedProposal(result.state, kind, message);
  if (!saved || saved.reviewMessageId !== message.id) return message.reply(payload("審査結果の保存を確認できません。運営サイトの履歴をご確認ください。"));
  try {
    await post.edit(payload(proposalText(saved)));
  } catch (error) {
    await recordRuntimeError("提案の審査結果表示", error, { messageId: saved.proposalMessageId });
  }
  const outcome = saved.status === "rejected" ? "不採用として記録しました。" :
    kind === "item" ? "採用済みアイテムに登録しました。" : "イベント候補に登録しました。";
  return message.reply(payload("「" + label(saved) + "」を" + outcome));
}

async function submit(message, client, config, state, kind, request) {
  const rows = proposals(state, kind);
  if (rows.some(row => row.requestMessageId === message.id || row.repostMessageId === message.id)) return;
  const waiting = rows.filter(row => pending(row) && (!row.guildId || row.guildId === message.guild.id));
  const pageRequest = request.match(/^審査待ち(?:\s+(\d+))?$/u);
  if (pageRequest) {
    if (!waiting.length) return message.reply(payload("審査待ちの案はありません。"));
    const pages = Math.ceil(waiting.length / 12);
    const page = Math.max(1, Math.min(pages, Number(pageRequest[1] || 1)));
    const list = waiting.slice((page - 1) * 12, page * 12).map(row => row.id + "　" + label(row).slice(0, 80));
    const next = page < pages ? "\n続きは「@Bot 審査待ち " + (page + 1) + "」" : "";
    return message.reply(payload("審査待ち " + waiting.length + "件　「@Bot 再掲 番号」で呼び出せます。\n" + list.join("\n") + next));
  }
  const repost = request.match(/^再掲\s+(\S+)$/u);
  const old = repost && waiting.find(row => row.id === repost[1]);
  if (repost && !old) return message.reply(payload("その番号の審査待ち案が見つかりません。"));
  if (!request || parseDecision(request)) return message.reply(payload("新規案はBotへのメンションに要望を添えて送ってください。採否は提案投稿への返信で受け付けます。"));

  const post = await message.reply(payload(old ? "審査待ちの案を読み込んでいます…" : "要望を受け取りました。提案を作成しています…"));
  let proposal = old;
  if (!proposal) {
    try {
      const fields = await generate(kind, request, state, config);
      proposal = {
        ...fields, id: message.id, requestMessageId: message.id, request, status: "pending",
        createdAt: new Date().toISOString(), createdByDiscordId: message.author.id,
      };
      proposalText(proposal);
    } catch (error) {
      await post.edit(payload("案を作成できませんでした。要望や設定を確認して、もう一度メンションしてください。"));
      await createAiHandoff({ id: message.id, client: message.client, user: message.author }, client, config, {
        kind: kind + "-proposal", caseSummary: request.slice(0, 650), uncertainPoint: "追加チャンネルで案を作成できませんでした。",
        aiReason: error instanceof SyntaxError ? "AIの回答形式を確認してください。" : error.message,
      });
      return;
    }
  }
  const saved = await client.transact("proposal-submit:" + message.id, draft => {
    if (channelKind(message, draft, config) !== kind) return unchanged("受付先か運営権限が変わりました。");
    let row;
    if (old) {
      row = proposals(draft, kind).find(candidate => candidate.id === old.id && pending(candidate));
      if (!row || row.proposalMessageId !== old.proposalMessageId) return unchanged("審査状況が変わりました。審査待ち一覧をご確認ください。");
      row.repostMessageId = message.id;
    } else {
      row = { ...proposal };
      if (kind === "item") (draft.itemProposals ||= []).unshift(row);
      else (draft.operatorSettings ||= []).push(row);
    }
    Object.assign(row, { guildId: message.guild.id, channelId: message.channel.id, proposalMessageId: post.id });
    writeAudit(draft, old ? "審査待ち案を再掲" : "AIが提案を作成", kind === "item" ? "アイテム提案" : "イベント提案",
      label(row), "審査待ち", message.author.id);
    return { changed: true, value: { id: row.id } };
  });
  if (saved.value?.error) return post.edit(payload(saved.value.error));
  const row = proposals(saved.state, kind).find(candidate => candidate.proposalMessageId === post.id);
  if (!row) return post.edit(payload("保存状況を「@Bot 審査待ち」で確認してください。"));
  await post.edit(payload(proposalText(row)));
}

export async function processProposalMessage(message, client, config) {
  if (!message.guild || message.channel.type !== ChannelType.GuildText || message.author.bot || message.webhookId ||
      (config.guildId && config.guildId !== message.guild.id) || !message.client.user || message.reference?.type === 1) return false;
  const mention = new RegExp("<@!?" + message.client.user.id + ">", "g");
  const direct = message.content.match(mention);
  if (!direct && !message.reference?.messageId) return false;
  if (!direct && !/採用|却下/u.test(message.content) && message.mentions?.repliedUser?.id !== message.client.user.id) return false;
  const key = "proposal:" + (message.reference?.messageId || message.id);
  return runRoomSerial(key, async () => {
    const state = await client.read();
    const kind = channelKind(message, state, config);
    if (!kind) return false;
    const text = message.content.replace(mention, "").trim();
    const referenced = message.reference?.messageId && referencedProposal(state, kind, message);
    if (!referenced && !direct) return true;
    try {
      if (referenced) await review(message, client, config, kind, text, referenced);
      else await submit(message, client, config, state, kind, text);
    } catch (error) {
      await recordRuntimeError("運営の提案・審査", error, { messageId: message.id });
      await message.reply(payload("処理結果を確認できません。「@Bot 審査待ち」と運営サイトの履歴を確認してください。"));
    }
    return true;
  });
}
