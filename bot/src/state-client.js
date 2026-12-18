import { isDeepStrictEqual } from "node:util";

const RECEIPT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 7;
const RECEIPT_CLEANUP_LIMIT = 50;

function changedRecords(state, draft) {
  const patch = {};
  for (const [collection, rows] of Object.entries(draft)) {
    if (!Array.isArray(rows) || collection === "hardDelete") continue;
    const previous = new Map((state[collection] || []).map(row => [row.id, row]));
    const changes = rows.filter(row => {
      if (collection === "operatorSettings" && row.kind === "aiUsageV1") return false;
      return !isDeepStrictEqual(previous.get(row.id), row);
    });
    if (changes.length) patch[collection] = changes;
  }
  if (draft.hardDelete?.length) patch.hardDelete = draft.hardDelete;
  return patch;
}

export class StateClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.pendingWrite = Promise.resolve();
  }

  async read() {
    const response = await fetch(`${this.baseUrl}/api/state`, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`State API GET failed (${response.status})`);
    return response.json();
  }

  transact(actionId, mutate) {
    // Serialize DB transactions only. Narration and other rooms' AI can run concurrently.
    const result = this.pendingWrite.then(() => this.save(actionId, mutate));
    this.pendingWrite = result.catch(() => {});
    return result;
  }

  async save(actionId, mutate) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, Math.min(1000, 60 * 2 ** (attempt - 1)) + Math.random() * 80));
      const state = await this.read();
      state.botReceipts = Array.isArray(state.botReceipts) ? state.botReceipts : [];
      const receipt = state.botReceipts.find((item) => item.actionId === actionId);
      if (receipt) return { state, value: receipt.value, duplicate: true };

      const draft = structuredClone(state);
      const change = await mutate(draft);
      if (!change?.changed) return { state, value: change?.value, duplicate: false };

      const now = Date.now();
      const expiredReceipts = draft.botReceipts.filter((item) => Number.isFinite(item.createdAt) && now - item.createdAt >= RECEIPT_TTL_MS).slice(0, RECEIPT_CLEANUP_LIMIT);
      draft.botReceipts = draft.botReceipts
        .filter((item) => Number.isFinite(item.createdAt) && now - item.createdAt < RECEIPT_TTL_MS);
      draft.botReceipts.push({ id: actionId, actionId, createdAt: now, value: change.value ?? null });
      draft.hardDelete = expiredReceipts
        .filter((item) => item.id)
        .map((item) => ({ collection: "botReceipts", id: item.id, _version: item._version || 0 }));

      try {
        const response = await fetch(`${this.baseUrl}/api/state`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(changedRecords(state, draft)),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status === 409) continue;
        if (response.status === 413) throw Object.assign(new Error("State API POST failed (413): 今回の変更だけでも保存サイズの上限を超えています。"), { status: 413 });
        if (!response.ok) throw new Error(`State API POST failed (${response.status})`);
        const latest = await this.read();
        const committed = (latest.botReceipts || []).find((item) => item.actionId === actionId);
        return { state: latest, value: committed?.value ?? change.value, duplicate: false };
      } catch (error) {
        if (error.status === 413) throw error;
        // A timeout can happen after the server committed. Read before retrying so
        // one Discord interaction can never debit or create the same record twice.
        const latest = await this.read();
        const committed = (latest.botReceipts || []).find((item) => item.actionId === actionId);
        if (committed) return { state: latest, value: committed.value, duplicate: true };
        if (attempt === MAX_ATTEMPTS - 1) throw error;
      }
    }

    throw new Error("ほかの更新が続き、今回の操作を確定できませんでした。");
  }
}
