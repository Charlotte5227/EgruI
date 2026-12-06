import { randomUUID } from "node:crypto";

function normalized(value) {
  return String(value || "").trim().toLocaleUpperCase("en-US");
}

export function generateRoomCode(roomsOrCodes = []) {
  const taken = new Set(roomsOrCodes.map((entry) => normalized(typeof entry === "string" ? entry : entry?.code)).filter(Boolean));
  let code;
  do {
    code = "R-" + randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  } while (taken.has(normalized(code)));
  return code;
}

export function ensureUniqueRoomCode(preferredCode, roomsOrCodes = []) {
  const taken = new Set(roomsOrCodes.map((entry) => normalized(typeof entry === "string" ? entry : entry?.code)).filter(Boolean));
  const preferred = String(preferredCode || "").trim();
  if (preferred && !taken.has(normalized(preferred))) return preferred;
  return generateRoomCode([...taken]);
}

export async function backfillRoomCodes(stateClient) {
  const result = await stateClient.transact("room-codes-backfill:" + randomUUID(), (draft) => {
    draft.rooms ||= [];
    const used = new Set();
    let assigned = 0;
    for (const room of draft.rooms) {
      const current = String(room.code || "").trim();
      const key = normalized(current);
      if (key && !used.has(key)) {
        room.code = current;
        used.add(key);
        continue;
      }
      room.code = generateRoomCode([...used]);
      used.add(normalized(room.code));
      assigned++;
    }
    return { changed: assigned > 0, value: { assigned } };
  });
  return result.value || { assigned: 0 };
}

