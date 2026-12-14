import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const count = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
const jstDay = now => new Date(now + 32400000).toISOString().slice(0, 10);
const isCount = v => Number.isSafeInteger(v) && v >= 0;

// Normalize to total input (including cache reads) and billable output (including thinking).
// Gemini Interactions reports thought tokens separately. OpenAI already includes them.
export function tokenCounts(provider, u = {}) {
  u ||= {};
  let input, output, cached = 0, thoughts = 0, written = 0;
  if (provider === "gemini") {
    input = u.total_input_tokens;
    output = u.total_output_tokens;
    cached = count(u.total_cached_tokens);
    thoughts = count(u.total_thought_tokens);
    if (isCount(output)) output += thoughts;
    else if (isCount(input) && isCount(u.total_tokens) && !u.total_tool_use_tokens) output = u.total_tokens - input;
  } else if (provider === "claude") {
    cached = count(u.cache_read_input_tokens);
    written = count(u.cache_creation_input_tokens);
    if (isCount(u.input_tokens)) input = u.input_tokens + cached + written;
    output = u.output_tokens;
  } else {
    input = u.input_tokens ?? u.prompt_tokens;
    output = u.output_tokens ?? u.completion_tokens;
    cached = count(u.input_tokens_details?.cached_tokens ?? u.prompt_tokens_details?.cached_tokens);
    thoughts = count(u.output_tokens_details?.reasoning_tokens);
  }
  if (!isCount(input) || !isCount(output) || cached + written > input || thoughts > output || input + output === 0) return null;
  return { input, output, cached, thoughts, written };
}

// One cumulative monthly record per VM. Retrying the same snapshot cannot add usage twice.
// The shared state endpoint upserts only the submitted rows. Never send a stale game world.
export function createMeter(base, {
  directory = join(process.env.EGRUI_LOG_DIR || join(homedir(), ".local", "state", "egrui-bot"), "usage"),
  clock = Date.now, request = fetch, background = true,
} = {}) {
  const endpoint = base + "/api/state";
  const months = new Map();
  const path = month => join(directory, month + ".json");
  let writes = Promise.resolve(), sending;
  const warn = () => console.warn("AI利用量を保存できませんでした。保存先と共有APIを確認してください。");
  function save(month, entry) {
    const json = JSON.stringify(entry);
    writes = writes.then(async () => {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(path(month) + ".tmp", json, { mode: 0o600 });
      await rename(path(month) + ".tmp", path(month));
    }).catch(warn);
  }
  const ready = (async () => {
    const files = await readdir(directory).catch(err => {
      if (err.code !== "ENOENT") warn();
      return [];
    });
    for (const file of files.filter(f => /^\d{4}-\d{2}\.json$/.test(f))) {
      try {
        const entry = JSON.parse(await readFile(join(directory, file), "utf8"));
        if (entry.row?.kind !== "aiUsageV1" || !Array.isArray(entry.row.rows) || entry.row.month + ".json" !== file) throw Error();
        if (entry.dirty || entry.row.month === jstDay(clock()).slice(0,7)) months.set(entry.row.month, entry);
      } catch { warn(); }
    }
  })();

  function record({ provider, model, category, usage, failed }) {
    const now = clock(), date = jstDay(now), month = date.slice(0,7);
    const counts = tokenCounts(provider, usage);
    return ready.then(() => {
      let entry = months.get(month);
      if (!entry) {
        entry = { row: { id: "ai-usage-" + month + "-" + randomUUID(), kind: "aiUsageV1", month, rows: [] } };
        months.set(month, entry);
      }
      const { row } = entry;
      const day = Number(date.slice(-2));
      const name = String(model).replace(/^models\//, "").slice(0,120);
      let line = row.rows.find(x => x[0] === day && x[1] === provider && x[2] === name && x[3] === category);
      // Compact columns keep the state small even after months of play.
      // [day, provider, model, category, calls, input, cached, output, thoughts, unknown, failed, cacheWrites]
      if (!line) {
        line = [day, provider, name, category, 0,0,0,0,0,0,0,0];
        row.rows.push(line);
      }
      line[4]++;
      if (counts) {
        line[5] += counts.input; line[6] += counts.cached; line[7] += counts.output;
        line[8] += counts.thoughts; line[11] += counts.written;
      } else line[9]++;
      if (failed) line[10]++;
      row.updatedAt = new Date(now).toISOString();
      entry.dirty = true;
      save(month, entry);
    }).catch(warn);
  }

  async function sync() {
    await ready;
    await writes;
    const dirty = [...months.values()].filter(x => x.dirty);
    if (!dirty.length) return;
    const rows = dirty.map(e => structuredClone(e.row));
    const res = await request(endpoint, { method:"GET", signal:AbortSignal.timeout(12000) });
    if (!res.ok) throw Error();
    const current = (await res.json()).operatorSettings || [];
    const pending = [];
    for (const row of rows) {
      const old = current.find(x => x.id === row.id);
      if (old && JSON.stringify(old.rows) === JSON.stringify(row.rows)) continue;
      if (old && old.updatedAt > row.updatedAt) throw Error();
      pending.push({ ...row, _version:old?._version || 0 });
    }
    if (pending.length) {
      const result = await request(endpoint, { method:"POST", headers:{"content-type":"application/json"},
        body:JSON.stringify({ operatorSettings:pending }), signal:AbortSignal.timeout(15000) });
      if (!result.ok || !(await result.json()).ok) throw Error();
    }
    for (const row of rows) {
      const entry = months.get(row.month);
      if (JSON.stringify(entry.row.rows) !== JSON.stringify(row.rows)) continue;
      entry.dirty = false;
      save(row.month, entry);
    }
    await writes;
  }
  function flush() {
    if (!sending) sending = sync().catch(warn).finally(() => { sending = null; });
    return sending;
  }
  if (background) setInterval(flush, 30000).unref();
  return { record, flush };
}
