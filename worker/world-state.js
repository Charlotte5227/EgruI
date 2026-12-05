export const worldCollections = [
  "explorers", "rooms", "items", "savings", "keepers", "events", "audit",
  "botReceipts", "botHandoffs", "operatorSettings", "aiRulings", "itemProposals",
];

export async function readWorldState(db) {
  const [rows, meta] = await db.batch([
    db.prepare("SELECT collection, id, data, version FROM world_records ORDER BY updated_at, id"),
    db.prepare("SELECT revision FROM world_meta WHERE id = 1"),
  ]);
  const state = Object.fromEntries(worldCollections.map((key) => [key, []]));
  for (const row of rows.results || []) {
    if (!state[row.collection]) continue;
    state[row.collection].push({ ...JSON.parse(row.data), _version: Number(row.version) });
  }
  state._revision = Number(meta?.results?.[0]?.revision || 0);
  return state;
}

const cleanRecord = (record) => {
  const copy = { ...record };
  delete copy._version;
  return copy;
};

const stable = (value) => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
};

const addVersionGuard = (statements) => {
  // Duplicate insert aborts the D1 batch when the conditional write changed 0 rows.
  statements.push(
    dbStatement("INSERT INTO write_assertion_guard (id) SELECT 1 WHERE changes() = 0")
  );
};

export async function saveWorldState(db, body) {
  const current = await readWorldState(db);
  const rows = await db.prepare("SELECT collection, id, data, version FROM world_records").all();
  const existing = new Map((rows.results || []).map((row) => [row.collection + "\u0000" + row.id, row]));
  const upserts = [];
  const seen = new Set();

  for (const collection of worldCollections) {
    const list = body[collection] ?? [];
    if (!Array.isArray(list)) throw new Error("Invalid record set: " + collection);
    for (const record of list) {
      if (!record || typeof record !== "object" || typeof record.id !== "string" || !record.id.trim()) {
        throw new Error("Each " + collection + " record must have a non-empty string id");
      }
      const key = collection + "\u0000" + record.id;
      if (seen.has(key)) throw new Error("Duplicate id in " + collection + ": " + record.id);
      seen.add(key);
      const previous = existing.get(key);
      const expectedVersion = Number(record._version || 0);
      const clean = cleanRecord(record);
      if (previous && JSON.stringify(stable(JSON.parse(previous.data))) === JSON.stringify(stable(clean))) continue;
      if (previous && expectedVersion !== Number(previous.version)) {
        return { conflict: { collection, id: record.id, currentVersion: Number(previous.version) } };
      }
      if (!previous && expectedVersion !== 0) {
        return { conflict: { collection, id: record.id, currentVersion: 0 } };
      }
      upserts.push({ collection, id: record.id, data: JSON.stringify(clean), expectedVersion });
    }
  }

  const deletions = Array.isArray(body.hardDelete) ? body.hardDelete : [];
  for (const item of deletions) {
    if (!item || !worldCollections.includes(item.collection) || typeof item.id !== "string") {
      throw new Error("Invalid hardDelete entry");
    }
    const previous = existing.get(item.collection + "\u0000" + item.id);
    if (!previous) continue;
    if (Number(item._version || 0) !== Number(previous.version)) {
      return { conflict: { collection: item.collection, id: item.id, currentVersion: Number(previous.version) } };
    }
  }

  if (!upserts.length && !deletions.length) return { state: current, changed: false };
  const now = new Date().toISOString();
  const statements = [];
  for (const item of upserts) {
    if (item.expectedVersion === 0) {
      statements.push(dbStatement(
        "INSERT INTO world_records (collection, id, data, version, updated_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT(collection, id) DO NOTHING",
        item.collection, item.id, item.data, now
      ));
    } else {
      statements.push(dbStatement(
        "UPDATE world_records SET data = ?, version = version + 1, updated_at = ? WHERE collection = ? AND id = ? AND version = ?",
        item.data, now, item.collection, item.id, item.expectedVersion
      ));
    }
    addVersionGuard(statements);
  }
  for (const item of deletions) {
    const previous = existing.get(item.collection + "\u0000" + item.id);
    if (!previous) continue;
    statements.push(dbStatement(
      "DELETE FROM world_records WHERE collection = ? AND id = ? AND version = ?",
      item.collection, item.id, Number(item._version || 0)
    ));
    addVersionGuard(statements);
  }
  statements.push(dbStatement("UPDATE world_meta SET revision = revision + 1, updated_at = ? WHERE id = 1", now));

  try {
    await db.batch(statements.map(({ sql, args }) => db.prepare(sql).bind(...args)));
  } catch (error) {
    if (/write_assertion_guard/i.test(String(error))) {
      const latest = await readWorldState(db);
      return { conflict: { collection: "world", id: "changed-during-save", currentRevision: latest._revision } };
    }
    throw error;
  }
  return { state: await readWorldState(db), changed: true };
}

function dbStatement(sql, ...args) {
  return { sql, args };
}
