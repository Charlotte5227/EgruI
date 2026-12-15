import { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from "discord.js";
import { appendFile, mkdir, readdir } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { homedir } from "node:os";
import { join } from "node:path";
import { recordRuntimeError } from "./runtime-log.js";

const directory = join(process.env.EGRUI_LOG_DIR || join(homedir(), ".local", "state", "egrui-bot"), "conversations");
const jst = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 19).replace("T", " ");
const day = (ms) => jst(ms).slice(0, 10);

const guildFolder = (id) => join(directory, "guild-" + encodeURIComponent(id));
const explorerFolder = (guildId, id) => join(guildFolder(guildId), "explorer-" + encodeURIComponent(id));
const fileLimit = 7_500_000;
const searches = new Map();
const pageSize = 25;

// One bounded, lazy cache per dialogue. Raw logs remain the source after a restart.
const dialogues = new Map();
const dialogueKey = (x) => JSON.stringify([x.guildId, x.explorerId, x.userId, x.roomId, x.threadId, x.scope]);
const identity = ({ guild, explorer, room, scope }) => ({
  guildId: guild.id, explorerId: explorer.id, userId: explorer.discordUserId,
  roomId: room.id, threadId: room.discordThreadId, scope,
});

export async function dialogue(ctx) {
  const target = identity(ctx), key = dialogueKey(target);
  let rows = dialogues.get(key);
  if (!rows) {
    rows = [];
    // Read newest days first, including legacy shared files. Never mix private and thread replies.
    const files = [];
    for (const folder of [explorerFolder(target.guildId, target.explorerId), directory]) {
      for (const f of await list(folder)) {
        if (f.isFile() && /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f.name)) files.push({ folder, name: f.name });
      }
    }
    for (const { folder, name } of files.sort((a,b) => b.name.localeCompare(a.name))) {
      const input = createReadStream(join(folder, name), { encoding: "utf8" });
      const dayRows = [];
      try {
        for await (const line of createInterface({ input, crlfDelay: Infinity })) {
          let row;
          try { row = JSON.parse(line); } catch { continue; }
          if (dialogueKey(row) !== key || typeof row.text !== "string" || !Number.isFinite(row.timestamp)) continue;
          dayRows.push(row);
          if (dayRows.length > 64) dayRows.shift();
        }
      } finally { input.destroy(); }
      rows.unshift(...dayRows);
      if (rows.length >= 64) break;
    }
    rows = rows.sort((a,b) => a.timestamp - b.timestamp).slice(-64);
    if (dialogues.size >= 256) dialogues.delete(dialogues.keys().next().value);
    dialogues.set(key, rows);
  }
  const prior = rows.filter((r) => r.messageId !== ctx.id && !r.memoryCommand && r.speaker !== "運営");
  const last = prior.at(-1);
  const summary = prior.findLast((r) => r.speaker === "Bot" && r.summary)?.summary || "";
  const history = prior.slice(-20).map(({ speaker, text }) => ({ speaker, text: text.slice(0, 480) }));
  const pending = last?.speaker === "Bot" && last.arrivalId === ctx.explorer.arrivalId ? last.pending : null;
  return { history, summary, pending };
}

export const logScopes = [
  { value: "individual", label: "探索者を指定", description: "名前・探索者ID・DiscordユーザーIDで検索。空欄なら一覧から選択" },
  { value: "living", label: "生存者", description: "現在、探索中または生還している探索者" },
  { value: "all", label: "すべての探索者", description: "死亡・登録削除済みを含む、期間内に記録がある全員" },
  { value: "acted", label: "その日に行動したすべての探索者", description: "対象日ごとに本人がBotへ発言した探索者。Botからの案内だけの日は除外" },
];

export async function logTurn(ctx, speaker, text, timestamp = Date.now()) {
  const { guild, room, explorer, scope, id } = ctx;
  try {
    const folder = explorerFolder(guild.id, explorer.id);
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const entry = {
      at: jst(timestamp), timestamp, messageId: id, guildId: guild.id, roomId: room.id,
      roomCode: room.code, threadId: room.discordThreadId, explorerId: explorer.id,
      name: explorer.name, userId: explorer.discordUserId, scope, speaker, text,
      arrivalId: explorer.arrivalId, memoryCommand: ctx.memoryCommand || undefined,
      ...(speaker === "Bot" ? { summary: ctx.summary, pending: ctx.pending } : {}),
    };
    await appendFile(join(folder, day(timestamp) + ".jsonl"), JSON.stringify(entry) + "\n", { mode: 0o600 });
    const rows = dialogues.get(dialogueKey(entry));
    if (rows) {
      rows.push(entry);
      if (rows.length > 64) rows.shift();
    }
  } catch (error) {
    await recordRuntimeError("Conversation log failed", error, { messageId: id });
  }
}

function boundary(value, end) {
  const parts = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?$/.exec(value.trim());
  if (!parts) return NaN;
  const stamp = parts[1] + " " + (parts[2] || (end ? "23:59" : "00:00"));
  const ms = Date.parse(stamp.replace(" ", "T") + ":00+09:00");
  if (!Number.isFinite(ms) || jst(ms).slice(0, 16) !== stamp) return NaN;
  return ms + (end ? 59999 : 0);
}

async function list(folder) {
  try { return await readdir(folder, { withFileTypes: true }); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// Pre-upgrade files contain every guild and explorer. Always filter the rows too.
async function* readDays(folder, range, guildId, explorerId) {
  for (const file of await list(folder)) {
    const date = file.name.slice(0, 10);
    if (!file.isFile() || !/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(file.name) || date < range.first || date > range.last) continue;
    const input = createReadStream(join(folder, file.name), { encoding: "utf8" });
    try {
      for await (const line of createInterface({ input, crlfDelay: Infinity })) {
        if (!line.trim()) continue;
        const entry = JSON.parse(line);
        if (entry.guildId !== guildId || !entry.explorerId || (explorerId && entry.explorerId !== explorerId)) continue;
        if (!Number.isFinite(entry.timestamp) || day(entry.timestamp) !== date) continue;
        yield entry;
      }
    } finally { input.destroy(); }
  }
}

async function* entries(guildId, range, explorerId) {
  yield* readDays(directory, range, guildId, explorerId);
  if (explorerId) {
    yield* readDays(explorerFolder(guildId, explorerId), range, guildId, explorerId);
    return;
  }
  const root = guildFolder(guildId);
  for (const folder of await list(root)) {
    if (!folder.isDirectory() || !folder.name.startsWith("explorer-")) continue;
    const id = decodeURIComponent(folder.name.slice("explorer-".length));
    if (id) yield* readDays(join(root, folder.name), range, guildId, id);
  }
}

const inRange = (row, range) => row.timestamp >= range.start && row.timestamp <= range.end;
const normalize = (s) => String(s || "").normalize("NFKC").toLocaleLowerCase("ja").trim();
const stamp = (ms) => jst(ms).slice(0, 16).replace(/[-:]/g, "").replace(" ", "-");

async function sendFile(i, state, scope, range, selectedId) {
  const roster = new Map((state.explorers || []).map((x) => [x.id, x]));
  const acted = new Map();
  if (scope === "acted") {
    // A day is selected by a player turn. Keep replies that preceded it that day, too.
    for await (const row of entries(i.guildId, range)) {
      if (row.speaker !== "探索者") continue;
      if (!acted.has(row.explorerId)) acted.set(row.explorerId, new Set());
      acted.get(row.explorerId).add(day(row.timestamp));
    }
  }
  const groups = new Map();
  let count = 0, size = 0;
  const tooLarge = () => i.editReply("1つのJSONに添付できる容量を超えました。探索者か期間を絞ってください。");
  for await (const row of entries(i.guildId, range, selectedId)) {
    if (!inRange(row, range)) continue;
    const x = roster.get(row.explorerId);
    if (scope === "living" && (!x || x.archived || x.voided || !["探索中", "生還"].includes(x.status))) continue;
    if (scope === "acted" && !acted.get(row.explorerId)?.has(day(row.timestamp))) continue;
    size += Buffer.byteLength(JSON.stringify(row));
    if (size > fileLimit) return tooLarge();
    if (!groups.has(row.explorerId)) groups.set(row.explorerId, {
      explorerId: row.explorerId, name: x?.name || row.name, userId: row.userId,
      currentStatus: x?.status || "記録なし", conversations: [],
    });
    groups.get(row.explorerId).conversations.push(row);
    count++;
  }
  const explorers = [...groups.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), "ja"));
  for (const x of explorers) x.conversations.sort((a, b) => a.timestamp - b.timestamp);
  const label = logScopes.find((x) => x.value === scope).label;
  const payload = { scope: label, from: jst(range.start), to: jst(range.end), timezone: "Asia/Tokyo",
    explorerCount: explorers.length, count, explorers };
  const attachment = Buffer.from(JSON.stringify(payload));
  if (attachment.length > fileLimit) return tooLarge();
  const suffix = selectedId ? "-" + Buffer.from(selectedId).toString("base64url").slice(0, 50) : "";
  const name = "egrui-" + scope + suffix + "-" + stamp(range.start) + "-" + stamp(range.end) + ".json";
  return i.editReply({
    content: (selectedId ? explorers[0]?.name || label : label) + "｜" + explorers.length + "人・" + count + "件\n" +
      jst(range.start).slice(0, 16) + " ～ " + jst(range.end).slice(0, 16) + "（日本時間）",
    files: [{ attachment, name }], allowedMentions: { parse: [] },
  });
}

function showChoices(i, key, search, page) {
  const { choices, range } = search;
  const pages = Math.ceil(choices.length / pageSize);
  const start = page * pageSize;
  const options = choices.slice(start, start + pageSize).map((x, index) => ({
    label: (x.name + "（" + x.status + "）").slice(0, 100),
    description: ("ID " + x.id + " / Discord " + (x.userId || "未設定") + " / " + x.date).slice(0, 100),
    value: String(start + index),
  }));
  const select = new StringSelectMenuBuilder().setCustomId("er:logs:pick:" + key)
    .setPlaceholder("取得する探索者を1人選択").addOptions(options);
  const components = [new ActionRowBuilder().addComponents(select)];
  if (pages > 1) components.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("er:logs:page:" + key + ":" + (page - 1)).setLabel("前へ").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId("er:logs:page:" + key + ":" + (page + 1)).setLabel("次へ").setStyle(ButtonStyle.Secondary).setDisabled(page + 1 === pages),
  ));
  return i.editReply({ content: "会話記録のある探索者 " + choices.length + "人（" + (page + 1) + "/" + pages + "）\n" +
    jst(range.start).slice(0, 16) + " ～ " + jst(range.end).slice(0, 16) + "（日本時間）\n同名の場合は探索者IDを確認してください。", components });
}

export async function selectConversation(i, state) {
  const [, , action, key, page] = i.customId.split(":");
  const search = searches.get(key);
  if (!search || search.userId !== i.user.id || search.guildId !== i.guildId) {
    return i.editReply({ content: "検索の有効期限が切れました。運営メニューからもう一度検索してください。", components: [] });
  }
  if (action === "page" && i.isButton() && /^\d+$/.test(page) && Number(page) * pageSize < search.choices.length) {
    return showChoices(i, key, search, Number(page));
  }
  const selected = action === "pick" && i.isStringSelectMenu() && search.choices[Number(i.values[0])];
  if (!selected) return i.editReply("探索者を選び直してください。");
  return sendFile(i, state, "individual", search.range, selected.id);
}

export async function exportConversation(i, state, scope, from, to, filter = "") {
  if (!logScopes.some((x) => x.value === scope)) return i.editReply("運営メニューで取得対象を選び直してください。");
  const start = boundary(from, false), end = boundary(to || from.slice(0, 10), true);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
    return i.editReply("開始と終了を日本時間で入力してください。例 2026-12-13 または 2026-12-13 18:30");
  }
  const range = { start, end, first: day(start), last: day(end) };
  if (scope !== "individual") return sendFile(i, state, scope, range);

  const query = normalize(filter);
  const roster = new Map((state.explorers || []).map((x) => [x.id, x]));
  const matches = new Map();
  for await (const row of entries(i.guildId, range)) {
    if (!inRange(row, range) || matches.has(row.explorerId)) continue;
    const x = roster.get(row.explorerId);
    if (query && ![x?.name, row.name].some((name) => normalize(name).includes(query)) &&
      ![row.explorerId, row.userId, x?.discordUserId].some((id) => normalize(id) === query)) continue;
    matches.set(row.explorerId, { id: row.explorerId, name: x?.name || row.name || "名称未設定",
      status: x?.status || "過去の記録", userId: row.userId, date: day(row.timestamp) });
  }
  if (!matches.size) return i.editReply("指定した条件に一致する会話記録がありません。探索者名と期間を確認してください。");
  const choices = [...matches.values()].sort((a, b) => a.name.localeCompare(b.name, "ja") || a.id.localeCompare(b.id));
  const search = { guildId: i.guildId, userId: i.user.id, range, choices };
  searches.set(i.id, search);
  setTimeout(() => searches.delete(i.id), 10 * 60 * 1000).unref();
  return showChoices(i, i.id, search, 0);
}
