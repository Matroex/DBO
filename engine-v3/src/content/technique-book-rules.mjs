// Kreator → Parametry gry → Księgi technik: szansa pierwszego i ostatniego udanego czytania.
export const defaultTechniqueBookRules=Object.freeze({firstChancePct:90,lastChancePct:40});
export function validateTechniqueBookRules(data){
 const chance=v=>typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=100;
 if(!data||Object.keys(data).length!==2||!chance(data.firstChancePct)||!chance(data.lastChancePct))throw Error('invalid_content_definition');
 return {firstChancePct:data.firstChancePct,lastChancePct:data.lastChancePct};
}
