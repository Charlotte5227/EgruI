// Prices are in units of 10,000 yen.
export const ordinaryPrice = price => Number(price) >= 500 && Number(price) <= 1000;
export const drawOrdinaryPrice = (random = Math.random) => 500 + Math.floor(random() * 501);

export function nextDoorPrice(depth, random = Math.random) {
  const d = Math.max(0, Math.floor(Number(depth) || 0));
  const cheapChance = 0.55 * Math.max(0, 1 - d / 25);
  const highChance = d < 25 ? 0.08 + 0.32 * d / 25 : Math.min(1, 0.40 + 0.60 * (d - 25) / 50);
  const roll = random();
  const between = (low, high) => low + Math.floor(random() * (high - low + 1));
  if (roll < cheapChance) return between(50, 200);
  if (d < 75 && roll < 1 - highChance) return drawOrdinaryPrice(random);

  const low = 2000 + Math.floor(18000 * (d / (d + 100)));
  const high = Math.min(20000, low + 3000 + 100 * d);
  return between(low, high);
}
