import { appendFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const logPath = join(dirname(fileURLToPath(import.meta.url)), "..", "logs", "runtime-errors.log");
const maxBytes = 512 * 1024;

export async function recordRuntimeError(context, error, metadata = {}) {
  try {
    await mkdir(dirname(logPath), { recursive: true });
    const entry = {
      at: new Date().toISOString(),
      context: String(context).slice(0, 80),
      ...metadata,
      error: String(error?.stack || error?.message || error).slice(0, 5000),
    };
    const current = await stat(logPath).catch(() => null);
    if (current?.size > maxBytes) {
      const previous = await readFile(logPath, "utf8").catch(() => "");
      await writeFile(logPath, previous.slice(-Math.floor(maxBytes / 2)), "utf8");
    }
    await appendFile(logPath, JSON.stringify(entry) + "\n", "utf8");
  } catch (logError) {
    console.error("Could not write runtime error log", logError);
  }
}

export async function readRuntimeErrors(limit = 12) {
  const text = await readFile(logPath, "utf8").catch(() => "");
  return text.split(/\r?\n/).filter(Boolean).slice(-limit).map((line) => {
    try {
      const row = JSON.parse(line);
      return [row.at, row.context, row.interactionId ? "interaction=" + row.interactionId : "", row.error].filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 700);
    } catch {
      return line.slice(0, 700);
    }
  });
}

