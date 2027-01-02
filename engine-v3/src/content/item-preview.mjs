import {validateItemDefinition,isEquipmentSlot} from './item-definition.mjs';
import {qualityRecipeTier} from '../../dist/domain/quality-upgrade.js';
import {validateItemScalingRules,scaleItem,isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {resolveSignBonuses} from '../../dist/domain/signs.js';
export function previewItem(definitions,{id,data,qualityId,level}){
 validateItemDefinition(data);
 if(typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||!data.qualityIds.includes(qualityId)||!Number.isInteger(level)||level<0)throw Error('invalid_content_definition');
 const rules=validateItemScalingRules(definitions.find(d=>d.kind==='combat_rules'&&d.id==='item_scaling')?.data);
 const signs=definitions.find(d=>d.kind==='combat_rules'&&d.id==='sign_bonuses')?.data??{};
 const equippable=data.stackable===false&&isEquipmentSlot(data.slot);
 if(!equippable&&level!==0||level>(data.category==='pvp'||isEndlessEquipment(id)?2147483647:rules.maxUpgrade))throw Error('invalid_content_definition');
 const scaled=scaleItem(rules,data.base??{},data.slot==='energia-ki'?0:qualityRecipeTier(qualityId),level,equippable,equippable,{},data.category==='pvp'||isEndlessEquipment(id),data.growth,id);
 const sign=Object.hasOwn(signs,id)?resolveSignBonuses(rules,signs[id],level,{id,category:data.category}):{};
 return {base:data.base??{},resolved:{...scaled,...sign},qualityId,level};
}
