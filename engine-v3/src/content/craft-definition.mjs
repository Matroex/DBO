import {fitsItemRace} from '../client/item-categories.mjs';
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_-]{0,127}$/.test(v);
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const need=v=>{if(!v)throw Error('invalid_content_definition');};
export function validateCraftRecipe(recipe){
 need(record(recipe)&&typeof recipe.name==='string'&&recipe.name.trim()&&recipe.name.length<=200);
 need([1,100,250,500].includes(recipe.level));
 need(Number.isSafeInteger(recipe.gold)&&recipe.gold>=0);
 need(recipe.currency===undefined||['gold','dragon_coin','zeni'].includes(recipe.currency));
 need(recipe.minSmithLevel===undefined||Number.isSafeInteger(recipe.minSmithLevel)&&recipe.minSmithLevel>=1&&recipe.minSmithLevel<=100);
 need(typeof recipe.chance==='number'&&Number.isFinite(recipe.chance)&&recipe.chance>0&&recipe.chance<=100);
 need(recipe.race==null||id(recipe.race));
 need(Array.isArray(recipe.outputs)&&recipe.outputs.length>=1&&recipe.outputs.length<=100&&recipe.outputs.every(id)&&new Set(recipe.outputs).size===recipe.outputs.length);
 need(Array.isArray(recipe.materials)&&recipe.materials.length<=30);
 need(recipe.materials.every(m=>record(m)&&id(m.id)&&!recipe.outputs.includes(m.id)&&Number.isSafeInteger(m.count)&&m.count>=1&&m.count<=4000));
 need(new Set(recipe.materials.map(m=>m.id)).size===recipe.materials.length);
 return structuredClone(recipe);
}
export function validateCraftCatalog(data){
 need(record(data)&&Object.keys(data).length<=1000);
 for(const [key,recipe] of Object.entries(data)){need(id(key));validateCraftRecipe(recipe);}
 return structuredClone(data);
}
export function craftReferenceIssues(recipe,items,races){
 const issues=[];
 if(recipe.race&&!races.has(recipe.race))issues.push({code:'missing_recipe_race',target:recipe.race});
 for(const material of recipe.materials)if(!items.has(material.id))issues.push({code:'missing_recipe_material',target:material.id});
 for(const id of recipe.outputs){
  const item=items.get(id);
  if(!item)issues.push({code:'missing_recipe_output',target:id});
  else if(item.stackable!==false||item.requiredLevel!==recipe.level||!item.qualityIds?.includes('common')||!fitsItemRace(item,recipe.race))issues.push({code:'incompatible_recipe_output',target:id});
 }
 return issues;
}
