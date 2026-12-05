const queues = new Map();

export async function runRoomSerial(roomId, action) {
  const prior = queues.get(roomId) || Promise.resolve();
  const next = prior.catch(() => {}).then(action);
  queues.set(roomId, next);
  try { return await next; }
  finally { if (queues.get(roomId) === next) queues.delete(roomId); }
}
