// Prices are in units of 10,000 yen. Each open door draws independently.
export function nextDoorPrice(depth, random = Math.random) {
  const d = Math.max(0, Math.floor(Number(depth) || 0));
  const cheapChance = 0.55 * Math.max(0, 1 - d / 25);
  const highChance = d < 25 ? 0.08 + 0.32 * d / 25 : Math.min(1, 0.40 + 0.60 * (d - 25) / 50);
  const roll = random();
  const between = (low, high) => low + Math.floor(random() * (high - low + 1));
  if (roll < cheapChance) return between(50, 200);
  if (d < 75 && roll < 1 - highChance) return between(500, 1000);

  const low = 2000 + Math.floor(18000 * (d / (d + 100)));
  const high = Math.min(20000, low + 3000 + 100 * d);
  return between(low, high);
}
