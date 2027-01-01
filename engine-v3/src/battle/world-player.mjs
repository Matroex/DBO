import {resolveTechniqueBonuses} from './technique-bonuses.mjs';
import {ownedTechniques} from '../character/technique-catalog.mjs';
import {loadPlayerState} from './player-snapshot.mjs';
import {revisionContent,revisionDefinitions,characterDefinitions} from '../content/content-cache.mjs';
import {stackedBonus,sumEquipment,characterBonus} from '../../dist/domain/equipment-bonuses.js';
import {kiSelf,kiWakes,kiBonus} from '../../dist/domain/ki-tree.js';
import {startEffects} from '../../dist/domain/turn.js';
import {regeneration,legacyRegenRules,validateRegenRules} from '../../dist/domain/world-effects.js';
// [40c] Efekty włączonej przemiany w PvM działają przez całą walkę. Tarcza dostaje pulę tylko raz na walkę.
export function applyPassive(h,transformation){
 const fx=transformation?.effects,id=fx?transformation.techniqueId:undefined;
 // Wyłączona albo zmieniona przemiana zabiera swoją tarczę i kumulację.
 if(h.passive&&h.passiveId!==id){h.shield=0;if(h.counter?.every)delete h.counter;}
 if(!fx){delete h.passive;delete h.passiveId;return;}
 h.passive=fx;h.passiveId=id;
 if(h.passiveStarted?.includes(transformation.techniqueId))return;
 h.passiveStarted=[...h.passiveStarted??[],transformation.techniqueId];
 startEffects(h,fx);
}
// Technika postaci w kształcie, którego używa heroWorldAttack (koszt i obrażenia już z bonusami).
export function waveDefinitionFor(wave,p){
 return {level:wave.level,...(wave.shots?{shots:wave.shots}:{}),singleTarget:wave.singleTarget,...(wave.kiAttackFactor===undefined?{}:{kiAttackFactor:wave.kiAttackFactor}),
  cost:wave.costKiPct?Math.round(p.maxKi*wave.costKiPct/100):wave.cost,baseDamage:wave.baseDamage*(1+sumEquipment(p.equipment,['techniqueBasePct'])/100)*(wave.divine?1+(p.divinePct??0)/100:1),...(wave.divine?{divine:true}:{}),cooldownMs:wave.cooldownMs,...(wave.effects?{effects:wave.effects,durationRounds:wave.durationRounds}:{})};
}
// Apply authoritative character state without resetting damage, cooldowns or consumed KI.
// [T-009] Bierne Energii KI: wszystkie od KI z początku walki; rzut na podwojenie jest jeden na walkę.
export function applyKiTree(h,p,random){
 h.kiTree=p.kiTree;
 if(!p.kiTree){delete h.kiTree;return;}
 // Rzuty na starcie są jedne na walkę, więc ich wynik zostaje na postaci (kiAwake, frenzy, surge, twin).
 const a=p.attributes,start={...a};
 for(const {flag,node,stats} of kiWakes(p.kiTree)){
  h[flag]??=random()*100<node.value;
  if(!h[flag])continue;
  for(const stat of stats){
   const added=a[stat]*node.extra/100;
   start[stat]+=added;
   if(stat==='endurance')p.armor+=added*p.kiTree.perEndurance;
   if(stat==='strength')p.attack={...p.attack,min:p.attack.min+added*p.kiTree.perStrength,max:p.attack.max+added*p.kiTree.perStrength};
  }
 }
 if(p.kiTree.strTwin)h.twin??=random()*100<p.kiTree.strTwin.value;
 const add=kiSelf(p.kiTree,start);
 p.kiFight=start.ki;p.endFight=start.endurance;p.strFight=start.strength;p.fight=start;
 for(const key of ['strength','speed','endurance','intelligence','ki'])a[key]=Math.max(0,start[key]+add[key]);
 p.attack={...p.attack,min:p.attack.min+add.attack,max:p.attack.max+add.attack};
 p.armor+=add.armor;
}
export async function refreshWorldPlayer(c,state,row,{pve=true,random=Math.random}={}){
 const {snapshot:p,techniques}=await loadPlayerState(c,row.character_id,row.revision_id,{pve});
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const h=state.hero;
 const definitions=await characterDefinitions(c,row.revision_id,'technique',techniques.map(t=>t.technique_id));
 const owned=ownedTechniques(techniques.map(t=>({...t,data:definitions.get(t.technique_id)})),{raceId:p.character.race_id});
 const wave=owned.find(t=>t.id===(h.techniqueId??'fala_uderzeniowa'));
 // [T-014] „Sam na sam”: w walce ze wspólnym przeciwnikiem (boss grupowy) Pojedynek Umysłów nie działa.
 if(state.shared&&p.kiTree)p.kiTree={...p.kiTree,intDuel:undefined};
 applyKiTree(h,p,random);
 const buffed=n=>kiBonus(n,p.kiTree?.intBonus?.value);
 h.waveDefinition=wave?waveDefinitionFor(wave,p):null;
 Object.assign(h,{maxHp:p.maxHp,maxKi:p.maxKi,speed:p.attributes.speed,strength:p.attributes.strength,attack:p.attack.min,attackMax:p.attack.max,
  attackSpeedPct:characterBonus([p.stats],p.equipment,['attackSpeedPct','attackSpeed'])+p.questBonuses.attackSpeedPct,techniqueKi:p.attributes.ki,techniqueIntelligence:p.attributes.intelligence,
  ...resolveTechniqueBonuses(p),
  stunPct:buffed(p.bonuses.stunChance),bleedPct:buffed(p.bonuses.bleedChance),bossDamagePct:buffed(gear('bossDamageBonusPct','bossDamagePct')+Number(p.rebirth?.worldBosses??0))});
 applyPassive(h,p.transformation);
 h.hp=Math.max(0,Math.min(h.hp,h.maxHp));h.ki=Math.max(0,Math.min(h.ki,h.maxKi));
 const regenRules=await revisionContent(c,row.revision_id,'regen-rules',async()=>validateRegenRules((await revisionDefinitions(c,row.revision_id,'combat_rules',['world_regeneration'])).get('world_regeneration')??legacyRegenRules));
 return {snapshot:p,regen:regeneration(p.character.level,p.guild.regen,gear('hpRegenPct'),gear('kiRegenPct'),regenRules),
  monsterReductionPct:stackedBonus(p.equipment,'monsterDamageReductionPct'),bossReductionPct:stackedBonus(p.equipment,'bossDamageReductionPct')};
}
