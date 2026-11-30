const defaults={"commissionBps":1000,"maxQuantity":4000,"maxPrice":999999999999};
export const legacyMarketRules=()=>({...defaults});
export function validateMarketRules(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==3||!Number.isSafeInteger(x.commissionBps)||x.commissionBps<0||x.commissionBps>10000||!Number.isSafeInteger(x.maxQuantity)||x.maxQuantity<1||x.maxQuantity>4000||!Number.isSafeInteger(x.maxPrice)||x.maxPrice<1||x.maxPrice>999999999999)throw Error('invalid_content_definition');
 return {...x};
}
export async function loadMarketRules(c){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_revisions r LEFT JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='market_rules' WHERE r.status='published'");
 return validateMarketRules(row?.data??legacyMarketRules());
}
export function marketCommission(price,bps){
 if(typeof price!=='bigint'||price<0n||!Number.isSafeInteger(bps)||bps<0||bps>10000)throw Error('invalid_market_commission');
 return (price*BigInt(bps)+9999n)/10000n;
}
