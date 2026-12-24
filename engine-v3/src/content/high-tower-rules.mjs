// Wyzwanie Wysokiej Wieży [52a]: zasady z kreatora (combat_rules 'high_tower'). Bez definicji w rewizji obowiązują wartości domyślne.
import {revisionDefinitions} from './content-cache.mjs';

export const highTowerRuleId='high_tower';
export const towerChestId='high-tower-chest';
// waves: fale na 1. piętrze (ostatnia to dowódca), każde kolejne piętro ma ich o wavesPerFloor więcej.
const defaults={requiredLevel:50,entries:1,floors:5,waves:4,wavesPerFloor:1,autoChests:1,manualChests:2,contents:[]};
export const legacyHighTowerRules=()=>structuredClone(defaults);
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(v);

export function validateHighTowerRules(data){
 need(record(data)&&Object.keys(data).length===Object.keys(defaults).length&&Object.keys(defaults).every(k=>Object.hasOwn(data,k)));
 need(int(data.requiredLevel,1,1000000)&&int(data.entries,0,100)&&int(data.floors,1,10)&&int(data.waves,2,20)&&int(data.wavesPerFloor,0,5));
 need(int(data.autoChests,0,100)&&int(data.manualChests,0,100));
 need(Array.isArray(data.contents)&&data.contents.length<=200);
 const seen=new Set();
 for(const row of data.contents){
  need(record(row)&&Object.keys(row).every(k=>['itemId','quantity','weight','qualityId'].includes(k)));
  need(id(row.itemId)&&row.itemId!==towerChestId&&int(row.quantity,1,1000000)&&int(row.weight,1,1e9)&&(row.qualityId===undefined||id(row.qualityId)));
  const key=row.itemId+'|'+(row.qualityId??'');need(!seen.has(key));seen.add(key);
 }
 return structuredClone(data);
}
export function highTowerReferenceIssues(rules,items){
 return rules.contents.filter(row=>{const q=items.get(row.itemId)?.qualityIds;return !q||row.qualityId&&!q.includes(row.qualityId);})
  .map(row=>({code:'missing_chest_reward',target:row.itemId}));
}
export async function loadHighTowerRules(c,revisionId=null){
 const revision=revisionId??(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0]?.id;
 return (revision&&(await revisionDefinitions(c,revision,'combat_rules',[highTowerRuleId])).get(highTowerRuleId))||legacyHighTowerRules();
}
