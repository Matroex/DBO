import {rolledBonuses,loadSetBonuses} from '../battle/player-snapshot.mjs';
import {rebirthBonuses} from '../character/rebirth-counters.mjs';
import {bootUtilities} from './pvp-boots.mjs';
import {streak} from '../character/streak.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {effectiveInheritance,nextLineage} from './lineage.mjs';
import {loadSpiritBonuses,spiritRewardModifiers} from '../character/spirit.mjs';
import {loadGuildBonuses} from '../character/guild-bonuses.mjs';
import {passiveSkillBonuses} from '../battle/passive-skills.mjs';
import {createHash,randomInt} from 'node:crypto';
import {quoteUpgrade,resolveUpgrade} from '../../dist/domain/upgrade.js';
import {validateItemScalingRules,scaleItem,isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {resolveSmithBonuses} from '../../dist/domain/smith-bonuses.js';
import {smithProfessionProgress} from '../../dist/domain/smith-profession.js';
import {quoteQuality,qualityRecipeTier,validateQualityRecipes,defaultQualityRecipes} from '../../dist/domain/quality-upgrade.js';
import {recordSmithExperience,loadSmithRules,smithCheckpoints} from './smith-experience.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {capsuleItemId} from '../content/storage-rules.mjs';
import {travelItemIds} from '../content/travel-rules.mjs';
// Kapsuła CC i chmurki (przedmioty podróży) mają własny sposób rozwoju, więc nie wchodzą do ulepszania ani podnoszenia jakości.
export const notSmithable=id=>id===capsuleItemId||travelItemIds.includes(id);
import {validateUpgradeTuning} from '../content/upgrade-definition.mjs';
import {catalogContent,publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {publishedCeiling} from '../content/upgrade-limit.mjs';

function readCatalog(definitions){
 const catalog=new Map();
 for(const [id,data] of definitions){
  const {slot,name=id,qualityIds,defaultQualityId=qualityIds?.[0],requiredRace,base={}}=data;
  // qualityIds are ordered by the scaling rules, from lowest to highest.
  const quality=Array.isArray(qualityIds)?qualityIds.includes(defaultQualityId)?qualityRecipeTier(defaultQualityId):-1:-1;
  catalog.set(id,{id,category:data.category,slot,name,quality,requiredRace,requiredRaces:data.requiredRaces,base,...(data.growth?{growth:data.growth}:{})});
 }
 return catalog;
}
// Treść gry potrzebna kowalowi: sparsowana raz na rewizję, wspólna i zamrożona.
async function readSmithContent(db,revisionId){
 const definitions=await revisionItems(db,revisionId);
 const {rows}=await db.query(
  "SELECT kind,definition_id,data FROM content_definitions WHERE revision_id=$1 AND ((kind='combat_rules' AND definition_id IN ('item_scaling','sign_bonuses','passive_skills','upgrade_rules')) OR (kind='recipe' AND definition_id='equipment-upgrades') OR (kind='quality_rules' AND definition_id='equipment-quality'))",[revisionId]);
 const combat=id=>rows.find(row=>row.kind==='combat_rules'&&row.definition_id===id)?.data;
 const qualityRules=rows.find(row=>row.kind==='quality_rules')?.data;
 const tuning=combat('upgrade_rules');
 return {definitions,catalog:readCatalog(definitions),scaling:validateItemScalingRules(combat('item_scaling')),signs:combat('sign_bonuses')??{},passiveSkills:combat('passive_skills'),
  overrides:rows.find(row=>row.kind==='recipe')?.data,
  qualityRecipes:qualityRules?validateQualityRecipes(qualityRules.recipes):defaultQualityRecipes,
  ...(tuning?{rules:validateUpgradeTuning(tuning)}:{})};
}

export async function walletBalances(db,characterId){
 const {rows}=await db.query('SELECT currency_id,balance FROM wallets WHERE character_id=$1',[characterId]);
 return {gold:'0',dragon_coin:'0',zeni:'0',...Object.fromEntries(rows.map(r=>[r.currency_id,r.balance]))};
}

export async function consumeMaterials(db,characterId,itemId,materials){
 const costs=new Map();
 for(const {id,count} of materials)costs.set(id,(costs.get(id)??0n)+BigInt(count));
 if(!costs.size)return false;
 const {rows}=await db.query(
  "SELECT id,definition_id,quantity,attributes FROM inventory_items WHERE character_id=$1 AND id IS DISTINCT FROM $2 AND bag_slot IS NOT NULL AND definition_id=ANY($3::text[]) ORDER BY attributes ? 'dragonBound',bag_slot DESC FOR UPDATE",
  [characterId,itemId,[...costs.keys()]]);
 const deductions=[];
 let bound=false;
 for(const row of rows){
  const remaining=costs.get(row.definition_id);
  const quantity=BigInt(row.quantity);
  const consumed=remaining<quantity?remaining:quantity;
  if(!consumed)continue;
  deductions.push([row.id,quantity-consumed]);
  bound||=!!row.attributes?.dragonBound;
  costs.set(row.definition_id,remaining-consumed);
 }
 if([...costs.values()].some(count=>count>0n))throw Error('Insufficient upgrade materials');
 for(const [id,left] of deductions){
  if(left)await db.query('UPDATE inventory_items SET quantity=$2 WHERE id=$1',[id,left.toString()]);
  else await db.query('DELETE FROM inventory_items WHERE id=$1',[id]);
 }
 // Czy zeszła jakaś przypisana sztuka: wytworzony z niej przedmiot też jest przypisany.
 return bound;
}

async function loadContext(db,characterId,race,bonuses){
 const revisionId=await publishedRevisionId(db);
 if(!revisionId)throw Error('Missing published content');
 const revision={id:revisionId};
 const {definitions,catalog,scaling,signs,passiveSkills,overrides,qualityRecipes,rules}=await catalogContent(revisionId,'smith',()=>readSmithContent(db,revisionId));
 const smithRules=await loadSmithRules(db,revision.id);
 let profession;
 if(!bonuses){
  const {rows:[progress]}=await db.query(
   "SELECT COALESCE(s.level,0) AS rank,COALESCE(q.level,0) AS quality_rank,COALESCE(p.experience,0) AS experience FROM characters c LEFT JOIN character_skills s ON s.character_id=c.id AND s.skill_id='kowalstwo' LEFT JOIN character_skills q ON q.character_id=c.id AND q.skill_id='kowalstwo2' LEFT JOIN character_smith_progress p ON p.character_id=c.id WHERE c.id=$1",
   [characterId]);
  profession=smithProfessionProgress(progress.experience,smithRules);
  const {rows:stats}=await db.query("SELECT stat_id,value FROM character_stats WHERE character_id=$1 AND stat_id IN ('upgradeChancePct','upgradeMaterialDiscount','qualityChancePct')",[characterId]);
  const {rows:worn}=await db.query(
   "SELECT definition_id,upgrade_level,attributes FROM inventory_items WHERE character_id=$1 AND equipment_slot LIKE 'main:%'",[characterId]);
  const equipment=worn.filter(item=>definitions.get(item.definition_id)?.stackable===false).map(item=>({
   id:item.definition_id,category:definitions.get(item.definition_id).category,level:item.upgrade_level,base:definitions.get(item.definition_id).base??{},
   plans:item.attributes.plans,lost:item.attributes.lost,reinforced:item.attributes.reinforced===true
  }));
  // Aktywny tytuł daje premie kowalskie tak jak założony przedmiot.
  const {rows:titles}=await db.query('SELECT title_id FROM character_titles WHERE character_id=$1 AND active',[characterId]);
  for(const {title_id} of titles)if(definitions.has(title_id))equipment.push({id:title_id,level:0,base:definitions.get(title_id).base??{},plans:undefined,reinforced:false});
  const smithStats=Object.fromEntries(stats.map(row=>[row.stat_id,Number(row.value)]));
  if((await streak(db,characterId)).days>=14)smithStats.upgradeChancePct=(smithStats.upgradeChancePct??0)+1;
  const boots=await bootUtilities(db,characterId,revision.id);
  if(boots.smith)smithStats.upgradeChancePct=(smithStats.upgradeChancePct??0)+boots.smith;
  const reborn=await rebirthBonuses(db,characterId);
  if(reborn.plus9)smithStats.upgradeChancePct=(smithStats.upgradeChancePct??0)+Number(reborn.plus9);
  const pvp=await rolledBonuses(db,characterId,revision.id,'pvp',['upgradeChancePct']);
  if(pvp.upgradeChancePct)smithStats.upgradeChancePct=(smithStats.upgradeChancePct??0)+pvp.upgradeChancePct;
  for(const bonus of await loadSetBonuses(db,characterId,revision.id,'pvm'))for(const key of ['upgradeChancePct','upgradeMaterialDiscount','qualityChancePct'])if(bonus[key])smithStats[key]=(smithStats[key]??0)+bonus[key];
  const equipmentBonuses=resolveSmithBonuses(scaling,signs,smithStats,equipment);
  const checkpoint=smithRules.qualityCheckpoint;
  const skill=passiveSkillBonuses({kowalstwo:progress.rank,kowalstwo2:progress.quality_rank},passiveSkills);
  const qualityBonus=skill.quality+equipmentBonuses.qualityChance+
   (profession.level>=checkpoint.level?checkpoint.chance:0);
  const spiritual=spiritRewardModifiers(await loadSpiritBonuses(db,characterId)).upgradePct;
  const guild=(await loadGuildBonuses(db,characterId)).smith;
  bonuses={smithRank:progress.rank,smithChanceBonus:skill.upgrade,smithMaterialDiscount:skill.materialDiscount,smithCheckpoint:profession.upgradeBonus,...equipmentBonuses,qualityBonus,spiritual,guild,...(reborn.crafted&&{rebirthDiscountPct:Number(reborn.crafted)})};
 }
 return {revision,definitions,scaling,profession,context:{race,catalog,bonuses,overrides,qualityRecipes,smithRules,...(rules?{rules}:{})}};
}

// Podgląd parametrów bazowych (teraz / po operacji) dla panelu jak w głównej wersji gry. Tylko do wyświetlania.
function previewStats(scaling,source,row,quality,kind,quote,definitions){
 try{
  const endless=source.category==='pvp'||isEndlessEquipment(row.definition_id),inheritance=effectiveInheritance(scaling,definitions,row),base=source.base??{},growth=source.growth;
  const current=scaleItem(scaling,base,quality,row.upgrade_level,true,true,inheritance,endless,growth,row.definition_id);
  let next=null;
  if(kind==='quality'&&quote.qualityId)next=scaleItem(scaling,base,qualityRecipeTier(quote.qualityId),row.upgrade_level,true,true,inheritance,endless,growth,row.definition_id);
  else if(kind!=='quality'&&!quote.requiresReforge)next=scaleItem(scaling,base,quality,row.upgrade_level+1,true,true,inheritance,endless,growth,row.definition_id);
  return {current,next};
 }catch{return null;}
}
function itemQuality(source,row,scaling){
 if(source?.stackable!==false||typeof source.slot!=='string'||!Array.isArray(source.qualityIds))return -1;
 const quality=source.qualityIds.includes(row.quality_id)?qualityRecipeTier(row.quality_id):-1;
 return (quality<scaling.qualityMultipliers.length||(quality===5&&source.category==='pvp'))?quality:-1;
}
// Zwykłe ulepszenie nie przechodzi ponad limit; przekucie i jakość nie podnoszą poziomu.
const atLimit=(ceiling,kind,row,source,quote)=>kind==='upgrade'&&!quote.requiresReforge&&row.upgrade_level>=ceiling(row.definition_id,source);
const quoteKey=(revision,row,quote)=>createHash('sha256')
 .update(JSON.stringify([revision.id,row.definition_id,row.quality_id,row.upgrade_level,quote])).digest('hex');

export async function listBagUpgrades(pool,{accountId,characterId,kind='upgrade'}){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const {rows:[character]}=await db.query('SELECT race_id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!character)throw Error('Character missing');
  await settleSpiritJob(db,characterId);
  const {revision,definitions,scaling,profession,context}=await loadContext(db,characterId,character.race_id);
  const {rows}=await db.query('SELECT id,definition_id,upgrade_level,quality_id,quantity,attributes FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL ORDER BY bag_slot',[characterId]);
  const balances=await walletBalances(db,characterId);
  const quantityById=new Map();
  for(const row of rows)quantityById.set(row.definition_id,(quantityById.get(row.definition_id)??0n)+BigInt(row.quantity));
  const items=[],ceiling=await publishedCeiling(db);
  for(const row of rows){
   const source=definitions.get(row.definition_id);
   const quality=itemQuality(source,row,scaling);
   if(BigInt(row.quantity)!==1n||quality<0||notSmithable(row.definition_id))continue;
   const quote=kind==='quality'?quoteQuality(source,source.qualityIds.indexOf(row.quality_id),context.bonuses.qualityBonus,context.qualityRecipes,context.rules?.blockedSlots):
    quoteUpgrade(row.definition_id,row.upgrade_level,context);
   if(!quote||quote.requiresReforge&&!quote.targetId||atLimit(ceiling,kind,row,source,quote))continue;
   items.push({id:row.id,pvp:source.category==='pvp'&&kind==='upgrade'&&!quote.requiresReforge,name:source.name??row.definition_id,image:source.image??null,level:row.upgrade_level,qualityId:row.quality_id,quote,quoteKey:quoteKey(revision,row,quote),
    targetName:quote.targetId?(definitions.get(quote.targetId)?.name??quote.targetId):null,
    targetImage:quote.targetId?(definitions.get(quote.targetId)?.image??null):null,
    preview:previewStats(scaling,source,row,quality,kind,quote,definitions),
    materials:quote.materials.map(entry=>({...entry,name:definitions.get(entry.id)?.name??entry.id,image:definitions.get(entry.id)?.image??null,
     available:((quantityById.get(entry.id)??0n)-(entry.id===row.definition_id?BigInt(row.quantity):0n)).toString()}))});
  }
  await db.query('COMMIT');
  return {wishes:(quantityById.get(wishId)??0n).toString(),smithRank:context.bonuses.smithRank,profession,checkpoints:smithCheckpoints(context.smithRules),gold:balances.gold,balances,items};
 }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}

// Internal service. Bonuses come from server-side character state, never request data.
export const wishId='smocze-zyczenie';
export async function upgradeBagItem(pool,{accountId,characterId,itemId,operationId,expectedQuote,bonuses,kind='upgrade',useWish=false}){
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const {rows:[character]}=await db.query(
   'SELECT race_id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!character)throw Error('Character missing');
  const {rows:[previous]}=await db.query(
   'SELECT item_id,kind,result FROM upgrade_attempts WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
  if(previous){
   if(previous.item_id!==itemId.toLowerCase()||previous.kind!==kind)throw Error('Upgrade operation conflict');
   await db.query('COMMIT');
   return previous.result;
  }
  const {rows:[row]}=await db.query(
   'SELECT * FROM inventory_items WHERE character_id=$1 AND id=$2 AND bag_slot IS NOT NULL AND quantity=1 FOR UPDATE',[characterId,itemId]);
  if(!row)throw Error('Upgrade item unavailable');
  await settleSpiritJob(db,characterId);
  const {revision,definitions,scaling,context}=await loadContext(db,characterId,character.race_id,bonuses);
  const source=definitions.get(row.definition_id);
  const quality=itemQuality(source,row,scaling);
  if(quality<0||notSmithable(row.definition_id))throw Error('Invalid upgrade item');
  const instance={id:row.id,definitionId:row.definition_id,quality,level:row.upgrade_level,bagSlot:row.bag_slot,
   attributes:row.attributes,inheritance:effectiveInheritance(scaling,definitions,row)};
  const roll=randomInt(1_000_000_000)/1_000_000_000;
  const outcome=kind==='quality'?resolveQuality(source,instance,context.bonuses.qualityBonus??0,roll,context.qualityRecipes,context.rules?.blockedSlots):
   resolveUpgrade(instance,context,scaling,roll);
  if(!outcome||atLimit(await publishedCeiling(db),kind,row,source,outcome.quote))throw Error('Upgrade unavailable');
  const {quote,success,item}=outcome;
  if(expectedQuote!==undefined&&expectedQuote!==quoteKey(revision,row,quote))throw Error('Upgrade item changed');
  const target=definitions.get(item.definitionId);
  const qualityId=['common','uncommon','rare','epic','legendary','mythic'][item.quality];
  if(target?.stackable!==false||!target.qualityIds?.includes(qualityId)||item.level>2147483647)throw Error('Invalid upgrade result');
  if(quote.gold){
   const debit=await changeWallet(db,{characterId,currencyId:quote.currency??'gold',delta:-BigInt(quote.gold),operationId,
    reason:kind==='quality'?'equipment_quality':'equipment_upgrade'});
   if(debit.replayed)throw Error('Upgrade operation conflict');
  }
  await consumeMaterials(db,characterId,row.id,quote.materials);
  // Przedmiot PvP spala się przy nieudanym ulepszeniu u kowala; Smocze Życzenie (zawsze zużywane) go chroni.
  const pvp=source.category==='pvp'&&kind==='upgrade'&&!quote.requiresReforge;
  if(useWish){
   if(!pvp)throw Error('Wish not needed');
   await consumeMaterials(db,characterId,row.id,[{id:wishId,count:1}]);
  }
  const burned=pvp&&!success&&!useWish;
  if(burned)await db.query('DELETE FROM inventory_items WHERE id=$1',[row.id]);
  if(success){
   // Przekucie zapisuje historię (lineage), z której odziedziczone bonusy są liczone na bieżąco, oraz ich kopię jako zapas.
   const attributes=quote.requiresReforge?{...item.attributes,inheritance:item.inheritance,lineage:nextLineage(row.attributes,row.definition_id,quality,row.attributes?.inheritance)}:item.attributes;
   await db.query('UPDATE inventory_items SET definition_id=$2,quality_id=$3,upgrade_level=$4,attributes=$5 WHERE id=$1',
    [row.id,item.definitionId,qualityId,item.level,JSON.stringify(attributes)]);
  }
  const result={success,quote,itemId:row.id,definitionId:item.definitionId,qualityId,level:item.level,bagSlot:item.bagSlot,...(burned?{burned:true}:{}),...(useWish?{wishUsed:true}:{})};
  if(kind==='quality'){
   const award=await recordSmithExperience(db,{characterId,operationId,kind,tier:qualityRecipeTier(row.quality_id),success,revisionId:revision.id,rules:context.smithRules});
   if(award.replayed)throw Error('Upgrade operation conflict');
   result.experienceGained=award.gained;
  }
  await db.query('INSERT INTO upgrade_attempts(character_id,operation_id,item_id,revision_id,result,kind) VALUES($1,$2,$3,$4,$5,$6)',
   [characterId,operationId,row.id,revision.id,JSON.stringify(result),kind]);
  await db.query('COMMIT');
  return result;
 }catch(error){
  await db.query('ROLLBACK');
  throw error;
 }finally{db.release();}
}

function resolveQuality(source,instance,bonus,roll,recipes,blockedSlots){
 const current=source.qualityIds.findIndex(id=>qualityRecipeTier(id)===instance.quality);
 const quote=quoteQuality(source,current,bonus,recipes,blockedSlots);
 if(!quote)return null;
 const success=roll*100<quote.chance;
 return {quote,success,item:success?{...instance,quality:instance.quality+1}:instance};
}
