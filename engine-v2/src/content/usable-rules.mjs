import {defaultItemQuality} from './item-definition.mjs';
export const usableRuleId='usable_items';
const defaults={"containers":{"quest-starter-gift":[{"itemId":"starter-blue-kimono","quantity":1},{"itemId":"starter-red-staff","quantity":1},{"itemId":"starter-white-belt","quantity":1},{"itemId":"starter-black-boots","quantity":1},{"itemId":"senzu-bean-bag","quantity":2}],"senzu-bean-bag":[{"itemId":"zen-bean-red","quantity":600},{"itemId":"zen-bean-blue","quantity":100},{"itemId":"zen-bean-purple","quantity":50},{"itemId":"zen-bean-green","quantity":50}],"skrzynia-lesnego-wojownika":[{"itemId":"george","quantity":1}]},"shop":{"enabled":true,"price":1}};
export const legacyUsableRules=()=>structuredClone(defaults);
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
export function validateUsableRules(data){
 need(record(data)&&Object.keys(data).length===2&&record(data.containers)&&record(data.shop));
 need(Object.keys(data.shop).length===2&&typeof data.shop.enabled==='boolean'&&Number.isSafeInteger(data.shop.price)&&data.shop.price>=1&&data.shop.price<=1000000);
 need(Object.keys(data.containers).length<=500);
 for(const [source,rows] of Object.entries(data.containers)){
  need(id(source)&&!source.startsWith('zen-bean-')&&Array.isArray(rows)&&rows.length>=1&&rows.length<=100);
  let total=0;const seen=new Set();
  for(const row of rows){
   need(record(row)&&Object.keys(row).length===2&&id(row.itemId)&&Number.isSafeInteger(row.quantity)&&row.quantity>=1&&row.quantity<=1000000&&!seen.has(row.itemId));
   seen.add(row.itemId);total+=row.quantity;
  }
  need(total<=1000000);
 }
 const visiting=new Set(),done=new Set();
 function visit(source){
  need(!visiting.has(source));if(done.has(source))return;
  visiting.add(source);for(const row of data.containers[source])if(Object.hasOwn(data.containers,row.itemId))visit(row.itemId);
  visiting.delete(source);done.add(source);
 }
 for(const source of Object.keys(data.containers))visit(source);
 return structuredClone(data);
}
export function usableReferenceIssues(rules,items){
 const issues=[],add=(code,target)=>issues.push({code,target});
 for(const [source,rows] of Object.entries(rules.containers)){
  const item=items.get(source);
  if(!item||!['quest','uzytkowy'].includes(item.slot)||!defaultItemQuality(item))add('invalid_container_source',source);
  for(const row of rows)if(!defaultItemQuality(items.get(row.itemId)))add('missing_container_reward',row.itemId);
 }
 if(rules.shop.enabled&&(!Object.hasOwn(rules.containers,'senzu-bean-bag')||!defaultItemQuality(items.get('senzu-bean-bag'))))add('invalid_shop_item','senzu-bean-bag');
 return issues;
}
export async function loadUsableRules(c,revisionId=null){
 const {rows:[row]}=await c.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='combat_rules' AND d.definition_id='usable_items' AND (($1::uuid IS NULL AND r.status='published') OR r.id=$1)",[revisionId]);
 return validateUsableRules(row?.data??legacyUsableRules());
}
