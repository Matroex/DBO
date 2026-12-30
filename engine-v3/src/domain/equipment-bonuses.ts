export type BonusMap=Readonly<Record<string,number>>;
export function validateBonusMap(input:unknown):BonusMap{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid bonus map');
 const entries=Object.entries(input);
 if(entries.length>512)throw Error('Too many bonuses');
 for(const [key,value] of entries)if(!/^[a-zA-Z][a-zA-Z0-9_]{0,79}$/.test(key)||['constructor','prototype'].includes(key)||typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e15)throw Error('Invalid bonus '+key);
 return Object.fromEntries(entries);
}
// Input maps must already contain resolved quality, upgrade, plan and chip values.
export function readBonus(map:BonusMap,aliases:readonly string[]):number|undefined{
 for(const key of aliases)if(Object.hasOwn(map,key)){const value=map[key];if(typeof value==='number'&&Number.isFinite(value))return value;}
 return undefined;
}
export function sumEquipment(items:readonly BonusMap[],aliases:readonly string[]):number{
 const n=items.reduce((total,item)=>total+(readBonus(item,aliases)??0),0);
 if(!Number.isFinite(n))throw Error('Bonus overflow');return n;
}
// [46b][T-016] Redukcje i przebicie, we wszystkich trybach: każde źródło tnie to, co zostało po poprzednich,
// zostaje (1−a)×(1−b). Dodawane do reszty, żeby jedno źródło wyszło co do joty. Wynik to procent 0–100.
export function stackedBonus(sources:readonly BonusMap[],...keys:string[]):number{
 return sources.reduce((total,source)=>keys.reduce((n,key)=>n+(100-n)*Math.min(100,Math.max(0,readBonus(source,[key])??0))/100,total),0);
}
// Przebicie ma dwie nazwy tego samego bonusu; w jednym źródle liczy się raz.
export function stackedPenetration(sources:readonly BonusMap[]):number{
 return stackedBonus(sources.map(source=>({pct:readBonus(source,['armorPenetration','enemyArmorReduction'])??0})),'pct');
}
export function characterBonus(sources:readonly BonusMap[],items:readonly BonusMap[],aliases:readonly string[]):number{
 const base=sources.map(source=>readBonus(source,aliases)).find(n=>n!==undefined)??0;
 return base+sumEquipment(items,aliases);
}
export function planAttributeMultiplier(items:readonly BonusMap[],key:'strength'|'speed'|'endurance'|'intelligence'|'ki'){
 return 1+(sumEquipment(items,['allStatsPct'])+sumEquipment(items,[key+'Pct'])+(key==='ki'?sumEquipment(items,['mythKiPct']):0))/100;
}
export function combatBonuses(sources:readonly BonusMap[],items:readonly BonusMap[],skills:{critDamage:number;techCritChance:number;techCritDamage:number}){
 const value=(...keys:string[])=>characterBonus(sources,items,keys);
 return {bleedChance:value('bleedChance'),stunChance:value('stunChance'),stunResistance:value('stunResistance','faintResistance'),criticalDamageReduction:stackedBonus([...sources,...items],'criticalDamageReduction'),critChance:value('critChance','criticalChance'),critDamage:value('critDamage','criticalDamage')+skills.critDamage,techniqueCritChance:value('techniqueCritChance','techCritChance')+skills.techCritChance,techniqueCritDamage:value('techniqueCritDamage','techCritDamage')+skills.techCritDamage,armorPenetration:stackedPenetration([...sources,...items])};
}
