import { appendFile, mkdir, readdir } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { homedir } from "node:os";
import { join } from "node:path";
import { recordRuntimeError } from "./runtime-log.js";

const directory = join(process.env.EGRUI_LOG_DIR || join(homedir(), ".local", "state", "egrui-bot"), "conversations");
const jst = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 19).replace("T", " ");
const day = (ms) => jst(ms).slice(0, 10);

export async function logTurn({ guild, room, explorer, scope, id }, speaker, text, timestamp = Date.now()) {
  try {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const entry = {
      at: jst(timestamp), timestamp, messageId: id, guildId: guild.id, roomId: room.id,
      roomCode: room.code, threadId: room.discordThreadId, explorerId: explorer.id,
      name: explorer.name, userId: explorer.discordUserId, scope, speaker, text,
    };
    await appendFile(join(directory, day(timestamp) + ".jsonl"), JSON.stringify(entry) + "\n", { mode: 0o600 });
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

export async function exportConversation(i, from, to) {
  const start = boundary(from, false), end = boundary(to, true);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
    return i.editReply("開始と終了を日本時間で入力してください。例 2026-12-13 または 2026-12-13 18:30");
  }
  const files = await readdir(directory).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const conversations = [];
  let size = 0;
  for (const name of files.sort()) {
    if (!/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name) || name.slice(0, 10) < day(start) || name.slice(0, 10) > day(end)) continue;
    const input = createReadStream(join(directory, name), { encoding: "utf8" });
    try {
      for await (const line of createInterface({ input, crlfDelay: Infinity })) {
        if (!line) continue;
        const entry = JSON.parse(line);
        if (entry.guildId !== i.guildId || entry.timestamp < start || entry.timestamp > end) continue;
        size += Buffer.byteLength(line) + 1;
        if (size > 7500000) return i.editReply("添付できる容量を超えました。時刻も指定して期間を短くしてください。");
        conversations.push(entry);
      }
    } finally { input.destroy(); }
  }
  conversations.sort((a, b) => a.timestamp - b.timestamp);
  const attachment = Buffer.from(JSON.stringify({ from, to, timezone: "Asia/Tokyo", conversations }));
  return i.editReply({ content: "会話ログ " + conversations.length + "件（日本時間、指定した終了分を含みます）",
    files: [{ attachment, name: "egrui-" + day(start) + "-" + day(end) + ".json" }] });
}
