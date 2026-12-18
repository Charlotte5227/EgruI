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
export function priceBand(price,ranges=defaults,door) {
  if (door && door.bandPrice===Number(price) && ["cheap","normal","high"].includes(door.priceBand)) return door.priceBand;
  return price<=ranges.cheapMax ? "cheap" : price<=ranges.normalMax ? "normal" : "high";
}

const defaultDepths = {cheapEnd:24,normalEnd:74,highEnd:null,caps:[]};
const whole = n=>Number.isSafeInteger(n) && n>=0;
export function doorDepthRules(state) {
  const row=state?.operatorSettings?.find(s=>s.id==="door-depth-rules");
  if (!row) return defaultDepths;
  const ends=[row.cheapEnd,row.normalEnd,row.highEnd];
  if (!ends.includes(null) || !ends.every(n=>n===null || whole(n)) || !Array.isArray(row.caps) ||
      !row.caps.every((c,i)=>c && whole(c.through) && whole(c.max) && (!i || c.through>row.caps[i-1].through))) return defaultDepths;
  return row;
}
export function drawDoor(depth, random=Math.random, ranges=defaults, rules=defaultDepths, forceNormal=false) {
  const d = Math.max(0, Math.floor(Number(depth) || 0));
  const available = band=>rules[band+"End"]===null || d<=rules[band+"End"];
  const cheap = 0.55 * Math.max(0,1-d/25);
  const high = d<25 ? 0.08+0.32*d/25 : Math.min(1,0.4+0.6*(d-25)/50);
  const cheapWeight=available("cheap") ? Math.max(0.02,cheap) : 0;
  const normalWeight=available("normal") ? Math.max(0.01,1-cheap-high) : 0;
  const highWeight=available("high") ? high : 0;
  const roll=random()*(cheapWeight+normalWeight+highWeight);
  const band=forceNormal ? "normal" : roll<cheapWeight ? "cheap" : roll<cheapWeight+normalWeight ? "normal" : "high";
  let low=ranges[band+"Min"], upper=ranges[band+"Max"];
  if (band==="high") {
    const span=upper-low;
    low+=Math.floor(span*(d/(d+100)));
    upper=Math.min(upper,low+Math.floor(span*(30+d)/180));
  }
  const cap=rules.caps.find(c=>d<=c.through);
  if (cap) {low=Math.min(low,cap.max);upper=Math.min(upper,cap.max);}
  const price=between(low,upper,random);
  return {price,priceBand:band,bandPrice:price};
}

export const nextDoorPrice = (depth,random,ranges)=>drawDoor(depth,random,ranges).price;
