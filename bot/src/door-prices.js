// Prices are in units of 10,000 yen.
const defaults = {cheapMin:50, cheapMax:200, normalMin:500, normalMax:1000, highMin:2000, highMax:20000};
export function doorPriceRanges(state) {
  const row = state?.operatorSettings?.find(s=>s.id==="door-price-ranges");
  if (!row || !Object.keys(defaults).every(k=>Number.isSafeInteger(row[k]) && row[k]>=0) ||
      row.cheapMin>row.cheapMax || row.cheapMax>=row.normalMin || row.normalMin>row.normalMax ||
      row.normalMax>=row.highMin || row.highMin>row.highMax) return defaults;
  return row;
}

const between = (low, high, random) => low + Math.floor(random() * (high - low + 1));
export const ordinaryPrice = (price,ranges=defaults) => Number(price)>=ranges.normalMin && Number(price)<=ranges.normalMax;
export const drawOrdinaryPrice = (random=Math.random,ranges=defaults) => between(ranges.normalMin,ranges.normalMax,random);
export function priceBand(price,ranges=defaults) {
  return price<=ranges.cheapMax ? "cheap" : price<=ranges.normalMax ? "normal" : "high";
}

export function nextDoorPrice(depth, random = Math.random, ranges=defaults) {
  const d = Math.max(0, Math.floor(Number(depth) || 0));
  const cheapChance = 0.55 * Math.max(0, 1 - d / 25);
  const highChance = d < 25 ? 0.08 + 0.32 * d / 25 : Math.min(1, 0.40 + 0.60 * (d - 25) / 50);
  const roll = random();
  if (roll < cheapChance) return between(ranges.cheapMin,ranges.cheapMax,random);
  if (d < 75 && roll < 1 - highChance) return drawOrdinaryPrice(random,ranges);

  const span = ranges.highMax-ranges.highMin;
  const low = ranges.highMin + Math.floor(span * (d / (d + 100)));
  const high = Math.min(ranges.highMax, low + Math.floor(span * (30+d) / 180));
  return between(low,high,random);
}
