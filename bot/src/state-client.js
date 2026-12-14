const RECEIPT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export class StateClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  async read() {
    const response = await fetch(`${this.baseUrl}/api/state`, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`State API GET failed (${response.status})`);
    return response.json();
  }

  async transact(actionId, mutate) {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const state = await this.read();
      state.botReceipts = Array.isArray(state.botReceipts) ? state.botReceipts : [];
      const receipt = state.botReceipts.find((item) => item.actionId === actionId);
      if (receipt) return { state, value: receipt.value, duplicate: true };

      const draft = structuredClone(state);
      const change = await mutate(draft);
      if (!change?.changed) return { state, value: change?.value, duplicate: false };

      const now = Date.now();
      const expiredReceipts = draft.botReceipts.filter((item) => Number.isFinite(item.createdAt) && now - item.createdAt >= RECEIPT_TTL_MS);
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
          body: JSON.stringify({ ...draft, operatorSettings: draft.operatorSettings?.filter(x => x.kind !== "aiUsageV1") }),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status === 409) continue;
        if (!response.ok) throw new Error(`State API POST failed (${response.status})`);
        const latest = await this.read();
        const committed = (latest.botReceipts || []).find((item) => item.actionId === actionId);
        return { state: latest, value: committed?.value ?? change.value, duplicate: false };
      } catch (error) {
        // A timeout can happen after the server committed. Read before retrying so
        // one Discord interaction can never debit or create the same record twice.
        const latest = await this.read();
        const committed = (latest.botReceipts || []).find((item) => item.actionId === actionId);
        if (committed) return { state: latest, value: committed.value, duplicate: true };
        if (attempt === MAX_ATTEMPTS - 1) throw error;
      }
    }

    throw new Error("State changed too often; retry the action once the latest record is visible.");
  }
}
