export const activeRow=x=>x&&!x.archived&&!x.voided;
export const itemKey=value=>String(value||"").normalize("NFKC").trim().toLocaleLowerCase("ja");

export function catalogItems(state) {
  return (state.items||[]).filter(x=>activeRow(x)&&x.location==="catalog"&&itemKey(x.name));
}
export function limitedKeys(state) {
  return new Set(catalogItems(state).filter(x=>x.eventOnly===true).flatMap(x=>[itemKey(x.name),itemKey(x.catalogKey)]).filter(Boolean));
}
export const isLimited=(keys,x)=>keys.has(itemKey(x.name))||keys.has(itemKey(x.catalogKey));
// Physical resale units are never templates, including loot recovered on death.
export const physical=x=>Boolean(x.resale || x.recoveredBy || x.sourceEventId);
export const forSale=(keys,x)=>physical(x)||!isLimited(keys,x);
export function productList(state,base) {
  const keys=limitedKeys(state);
  const products=new Map();
  for(const row of [...base.filter(x=>x.status==="採用済み"),...(state.items||[]).filter(x=>activeRow(x)&&
    (x.location==="catalog"||(!x.location&&(x.approvedAt||x.status==="approved"))))]){
    const name=String(row.name||"").trim();
    if(!name || isLimited(keys,row))continue;
    products.set(itemKey(name),{name,rank:String(row.rank||""),effect:String(row.effect||""),status:"採用済み"});
  }
  return [...products.values()];
}
