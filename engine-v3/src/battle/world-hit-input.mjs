import {stackedBonus,sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {kiFoe,kiLead,kiBonus} from '../../dist/domain/ki-tree.js';
const base={technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
export function sampleAttack(range,random){
 const {min,max}=range;
 if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min)throw Error('Invalid attack range');
 if(min===max)return min;
 const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random sample');
 return min+n*(max-min);
}
export const raceKey=value=>({saiyan:'saiyan',sayan:'saiyan',ziemianin:'earthling',earthling:'earthling',człowiek:'earthling',nameczanin:'namekian',namekian:'namekian','demon mrozu':'frostDemon',frostdemon:'frostDemon',majin:'majin'})[String(value??'').trim().toLowerCase()];
// Osłabienie przeciwników ze sprzętu (enemyStatFactor w main).
export const enemyStatFactor=equipment=>1-stackedBonus(equipment,'enemyStatsReductionPct')/100;
// Redukcje statystyk z energii KI: siła wroga to jego atak, wytrzymałość to obrona (mobki nie mają KI).
export const enemyStatFactors=equipment=>{
 const all=enemyStatFactor(equipment);
 const one=key=>all*(1-stackedBonus(equipment,key)/100);
 return {attack:one('enemyStrengthReductionPct'),defense:one('enemyEnduranceReductionPct'),speed:one('enemySpeedReductionPct'),intelligence:one('enemyIntelligenceReductionPct'),ki:one('enemyKiReductionPct')};
};
export function worldHitInputs(player,enemy,random){
 const b=player.bonuses;
 const gear=(...keys)=>sumEquipment(player.equipment,keys);
 // [T-016] Redukcje mnożą źródła jak w PvP; przebicie i redukcję krytyków mnoży już combatBonuses.
 const less=(...keys)=>stackedBonus(player.equipment,...keys);
 const e={...enemy.stats},factors=enemyStatFactors(player.equipment);
 for(const [key,factor] of Object.entries(factors))if(e[key]!==undefined)e[key]*=factor;
 const enemyRace=raceKey(e.race??enemy.race),playerRace=raceKey(player.character?.race_id);
 const raceBonus=(prefix,key)=>key?gear(prefix+key):0;
 // [T-009] Bierne Energii KI przeciw temu wrogowi (siła to jego atak, wytrzymałość to obrona).
 const tree=player.kiTree,foe=tree?kiFoe(tree,player.kiFight,e,player.endFight,player.fight):null;
 // [T-013] Węzeł 11: bonusy przeciwnika (statystyki robią to niżej przez `foe`).
 const tempo=foe?.tempo??1;
 // [T-014] Węzły 6 i 11 Inteligencji: punkty do moich bonusów i z bonusów wroga (11 tylko sam na sam: wyżej go nie ma).
 const buff=tree?.intBonus?.value??0,cut=tree?.intDuel?.value??0,mine=n=>kiBonus(n,buff);
 if(tempo<1||cut)for(const key of Object.keys(e))if(/^(?:critChance|critDamage|armorPenetration|criticalDamageReduction|techniqueReductionPct|raceDamage_|raceReduction_)/.test(key)&&e[key]>0)e[key]=kiBonus(e[key]*tempo,0,cut);
 if(foe){
  for(const [key,factor] of Object.entries({attack:foe.strength,defense:foe.endurance,speed:foe.speed,endurance:foe.endurance}))if(e[key]!==undefined)e[key]*=factor;
 }
 // Węzeł 12: statystyki zabrane temu wrogowi dostaje postać (na czas ciosów w niego i od niego).
 const gain=foe?.gain;
 // [T-011] Obrona przeciw temu wrogowi (węzły 9 i 11); z niej liczy się też Ostatni Szturm.
 const armor=(player.armor+(gain?.armor??0))*(1+(foe?.tough??0)/100);
 const endShot=foe&&{heroArmor:armor,heroEndurance:player.attributes.endurance+foe.gain.endurance};
 const kiShot=foe&&{heroIntelligenceBonus:foe.gain.intelligence,heroKiBonus:foe.gain.ki,enemyIntelligenceFactor:foe.intelligence,techniqueBaseBonus:foe.techniqueBase,techniqueIgnorePct:tree.kiIgnore?.value??0};
 // [T-012] Węzły 5 i 11: siła wroga osłabiona jak jego atak, wytrzymałość jak obrona.
 const lead=kiLead(tree,player.strFight??0,{strength:(e.strength??0)*factors.attack,endurance:(e.endurance??0)*factors.defense,intelligence:e.intelligence??0},player.fight?.intelligence??0);
 return {
 outgoing(wave){return {...base,...wave&&kiShot,...factors.ki<1&&{foeKiFactor:factors.ki},...endShot,endurance:(e.endurance??0)*factors.defense,attack:wave?0:sampleAttack(player.attack,random)+(gain?.attack??0),armor:e.defense,attackerSpeed:player.attributes.speed+(gain?.speed??0),defenderSpeed:e.speed,technique:wave,penetrationPct:mine(b.armorPenetration),criticalChancePct:mine(wave?b.techniqueCritChance:b.critChance),criticalBonusPct:mine(wave?b.techniqueCritDamage:b.critDamage)+lead.crit,...foe&&{mindPct:foe.mindPct},criticalReductionPct:e.criticalDamageReduction??0,averageDamagePct:mine(gear(wave?'averageTechniqueDamagePct':'averageDamagePct'))+(foe?.firstPct??0),techniqueReductionPct:e.techniqueReductionPct??0,outgoingRacePct:mine(raceBonus('raceDamage_',enemyRace)),incomingRacePct:playerRace?e['raceReduction_'+playerRace]??0:0};},
 incoming(){return {...base,attack:e.attack*(1-less('enemyAttackReductionPct')/100),armor,...foe?.tough&&{tough:foe.tough},...lead.extraHp&&{extraHp:lead.extraHp},...(tree?.spdCounter||tree?.spdReply)&&{foeArmor:e.defense},...tempo<1&&{enemyKiFactor:tempo},attackerSpeed:e.speed,defenderSpeed:player.attributes.speed+(gain?.speed??0),penetrationPct:Math.max(0,(e.armorPenetration??0)-gear('armorBoostPct')),criticalChancePct:Math.max(0,(e.critChance??0)-gear('critChanceReduction')),criticalBonusPct:e.critDamage??0,criticalReductionPct:mine(b.criticalDamageReduction),outgoingRacePct:playerRace?e['raceDamage_'+playerRace]??0:0,incomingRacePct:mine(less(...enemyRace?['raceReduction_'+enemyRace]:[],'damageReductionPct'))};}
 };
}
