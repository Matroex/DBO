import {standardUpgradeAllowed} from './upgrade-policy.js';

export interface QualityRecipe {chance:number;gold:number;currency?:string;materials:readonly {id:string;count:number}[]}
export const defaultQualityRecipes:readonly QualityRecipe[] = [
  {chance:90,gold:10000,materials:[{id:'smith-upgrade-1',count:5},{id:'smith-upgrade-2',count:5},{id:'smith-quality-common',count:1}]},
  {chance:70,gold:30000,materials:[{id:'smith-upgrade-1',count:15},{id:'smith-upgrade-2',count:15},{id:'smith-quality-rare',count:1}]},
  {chance:40,gold:100000,materials:[{id:'smith-upgrade-1',count:30},{id:'smith-upgrade-2',count:30},{id:'smith-quality-epic',count:2}]},
  {chance:10,gold:1000000,materials:[{id:'smith-upgrade-1',count:100},{id:'smith-upgrade-2',count:100},{id:'smith-quality-legendary',count:5}]}
];
export function validateQualityRecipes(value:unknown):readonly QualityRecipe[]{
 if(!Array.isArray(value)||value.length!==4||!value.every(r=>r&&typeof r==='object'&&Number.isFinite(r.chance)&&r.chance>=0&&r.chance<=100&&Number.isSafeInteger(r.gold)&&r.gold>=0&&(r.currency===undefined||['gold','dragon_coin','zeni'].includes(r.currency))&&Array.isArray(r.materials)&&r.materials.length<=30&&r.materials.every((m:{id:string;count:number})=>m&&typeof m.id==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(m.id)&&Number.isSafeInteger(m.count)&&m.count>=1&&m.count<=4000)&&new Set(r.materials.map((m:{id:string})=>m.id)).size===r.materials.length))throw Error('invalid_content_definition');
 return value as QualityRecipe[];
}
const slots=new Set(['opaska','bron','naszyjnik','kolczyki','zbroja','pierscien','pas','rekawice','buty']);
export function qualityRecipeTier(qualityId:string):number{return ['common','uncommon','rare','epic','legendary','mythic'].indexOf(qualityId);}
export function quoteQuality(definition:{slot:string;qualityIds:readonly string[]},quality:number,bonus:number,recipes=defaultQualityRecipes,blockedSlots:readonly string[]=[]) {
 if (!slots.has(definition.slot) || !standardUpgradeAllowed(definition.slot,'',blockedSlots)) return null;
 const tiers=['common','uncommon','rare','epic','legendary','mythic'];
 const current=qualityRecipeTier(definition.qualityIds[quality]??'');
 const qualityId=definition.qualityIds[quality+1];
 // A restricted quality list must not turn an uncommon or rare item into a cheap common-tier upgrade.
 if(current<0||tiers[current+1]!==qualityId)return null;
 const recipe=recipes[current];
 if(!recipe||!qualityId)return null;
 return {version:1,qualityId,...(recipe.currency&&recipe.currency!=='gold'?{currency:recipe.currency}:{}),gold:recipe.gold,chance:Math.max(0,Math.min(100,recipe.chance+bonus)),materials:recipe.materials.map(m=>({...m}))};
}
