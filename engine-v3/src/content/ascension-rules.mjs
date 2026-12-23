// Kreator → Parametry gry → Wyniesienie technik. Bez definicji (stara wersja zawartości) działa wartość domyślna.
export const defaultAscensionRules=Object.freeze({divinePctPerPoint:0.00001});
export function validateAscensionRules(data){
 const pct=data?.divinePctPerPoint;
 if(!data||Object.keys(data).length!==1||typeof pct!=='number'||!Number.isFinite(pct)||pct<0||pct>100)throw Error('invalid_content_definition');
 return {divinePctPerPoint:pct};
}
