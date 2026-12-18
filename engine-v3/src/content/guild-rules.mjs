const defaults={"creation":{"gold":10000000,"zeni":30},"planetCost":200,"baseCapacity":50,"buildings":{"hq":{"cost":20,"maxLevel":50,"bonus":2},"command":{"cost":20,"maxLevel":50,"bonus":1},"wars":{"cost":20,"maxLevel":5,"bonus":1},"capsule":{"cost":20,"maxLevel":50,"bonus":1},"training":{"cost":20,"maxLevel":50,"bonus":1},"education":{"cost":20,"maxLevel":50,"bonus":10},"smith":{"cost":20,"maxLevel":50,"bonus":1},"pantry":{"cost":20,"maxLevel":50,"bonus":0.1},"spirit":{"cost":20,"maxLevel":50,"bonus":0.1},"beds":{"cost":20,"maxLevel":50,"bonus":1},"arena":{"cost":20,"maxLevel":50,"bonus":0.1}}};
const levelDefaults={"percentFrom":40,"hpStart":10,"hpPerLevel":20,"statsAfter":10,"statsPerLevel":10,"attackAfter":20,"attackPerLevel":1,"kiFrom":31,"kiStart":100,"kiPerLevel":50,"hpPctStart":1,"hpPctPerLevel":1,"kiPctStart":1,"kiPctPerLevel":1,"statsPctStart":1,"statsPctPerLevel":0.5,"damagePctStart":1,"damagePctPerLevel":0.5,"defensePctStart":1,"defensePctPerLevel":0.5,"mobLevelAt50":120};
export const legacyGuildLevelRules=()=>structuredClone(levelDefaults);
export const guildBuildingKeys=Object.freeze(Object.keys(defaults.buildings));
export const legacyGuildRules=()=>({...structuredClone(defaults),levelBonuses:legacyGuildLevelRules()});
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const need=x=>{if(!x)throw Error('invalid_content_definition');};
export function validateGuildRules(data){
 // Zasady opublikowane przed dodaniem Kapsuły teleportacyjnej nie mają tego obiektu: dostaje wartości domyślne.
 if(record(data)&&record(data.buildings)&&!Object.hasOwn(data.buildings,'capsule'))data={...data,buildings:{...data.buildings,capsule:structuredClone(defaults.buildings.capsule)}};
 need(record(data)&&(Object.keys(data).length===4&&!Object.hasOwn(data,'levelBonuses')||Object.keys(data).length===5&&Object.hasOwn(data,'levelBonuses'))&&record(data.creation)&&Object.keys(data.creation).length===2&&int(data.creation.gold,0,Number.MAX_SAFE_INTEGER)&&int(data.creation.zeni,0,Number.MAX_SAFE_INTEGER)&&int(data.planetCost,0,Number.MAX_SAFE_INTEGER)&&int(data.baseCapacity,1,1000)&&record(data.buildings)&&Object.keys(data.buildings).length===guildBuildingKeys.length);
 for(const key of guildBuildingKeys){
  const b=data.buildings[key];
  need(record(b)&&Object.keys(b).length===3&&int(b.cost,0,Number.MAX_SAFE_INTEGER)&&int(b.maxLevel,0,key==='wars'?5:50)&&typeof b.bonus==='number'&&Number.isFinite(b.bonus)&&b.bonus>=0&&b.bonus<=1000);
  if(['hq','command','wars'].includes(key))need(Number.isSafeInteger(b.bonus));
 }
 const levelBonuses=data.levelBonuses??legacyGuildLevelRules();
 need(record(levelBonuses)&&Object.keys(levelBonuses).length===Object.keys(levelDefaults).length);
 for(const key of Object.keys(levelDefaults)){
  const value=levelBonuses[key];
  need(['percentFrom','kiFrom'].includes(key)?int(value,1,50):['statsAfter','attackAfter'].includes(key)?int(value,0,50):key==='mobLevelAt50'?int(value,0,1000000):typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1000000);
 }
 return {...structuredClone(data),levelBonuses:structuredClone(levelBonuses)};
}
export async function loadGuildRules(c,revisionId=null){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='combat_rules' AND d.definition_id='guild_rules' AND (($1::uuid IS NULL AND r.status='published') OR r.id=$1)",[revisionId]);
 return validateGuildRules(row?.data??legacyGuildRules());
}
export function guildBuildingLevel(buildings,key){return Math.max(0,Math.min(key==='wars'?5:50,Math.trunc(Number(buildings?.[key])||0)));}
export function guildCapacity(buildings,rules=defaults){return rules.baseCapacity+guildBuildingLevel(buildings,'hq')*rules.buildings.hq.bonus;}
