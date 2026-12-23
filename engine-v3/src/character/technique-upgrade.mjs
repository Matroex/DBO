import {legacyTechniqueUpgrades,techniqueUpgradeSteps,meetsTechniqueKi} from './technique-upgrade-rules.mjs';
import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {techniqueAtLevel,loadOwnedTechniques} from './technique-catalog.mjs';
import {transformationForms} from './transformations.mjs';
import {characterParticles} from './particles.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {resolveTechniqueBonuses} from '../battle/technique-bonuses.mjs';
import {validateTechniqueRules,attackRules,techniqueAttack} from '../../dist/domain/techniques.js';

export {legacyTechniqueUpgrades};
export function techniqueUpgradeQuote(technique,hero){
 const step=techniqueUpgradeSteps(technique).find(s=>s.to===technique.level+1);
 if(!step)return null;
 const reason=typeof step.level!=='number'?'rebirth_required':hero.level<step.level?'required_level':!meetsTechniqueKi(hero.ki,step.kiStat)?'required_ki':!meetsTechniqueKi(hero.divineKi??0,step.divineKi??0)?'required_divine_ki':BigInt(hero.gold)<BigInt(step.gold)?'insufficient_gold':Object.entries(step.particles??{}).some(([id,n])=>BigInt(hero.particles?.[id]??0)<BigInt(n))?'insufficient_particles':null;
 return {...step,available:reason===null,reason};
}
export async function techniqueUpgradeService(pool,accountId,characterId,input=null){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  if(input)await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const {rows:[hero]}=await c.query('SELECT level FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!hero)throw Error('not_found');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  const {rows:kiRows}=await c.query("SELECT stat_id,value FROM character_stats WHERE character_id=$1 AND stat_id IN ('ki','divineKi')",[characterId]);
  const kiStats=Object.fromEntries(kiRows.map(r=>[r.stat_id,r.value]));
  const {rows:[gold]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  const {rows:owns}=await c.query('SELECT particle_id,amount::text AS amount FROM character_particles WHERE character_id=$1'+(input?' FOR UPDATE':''),[characterId]);
  const state={level:hero.level,ki:kiStats.ki??0,divineKi:kiStats.divineKi??0,gold:gold?.balance??0,particles:Object.fromEntries(owns.map(r=>[r.particle_id,r.amount]))};
  let owned=await loadOwnedTechniques(c,characterId,revision.id,{all:true});
  if(input){
   if(input.expectedRevisionId!==revision.id)throw Error('technique_revision_conflict');
   const technique=owned.find(t=>t.id===input.techniqueId);
   if(!technique)throw Error('technique_locked');
   if(technique.level!==input.expectedRank)throw Error('technique_rank_conflict');
   const quote=techniqueUpgradeQuote(technique,state);
   if(!quote)throw Error('technique_upgrade_unavailable');
   if(!quote.available)throw Error(quote.reason);
   const result=quote.gold>0?await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(quote.gold),operationId:randomUUID(),reason:'technique_upgrade:'+technique.id+':'+quote.to}):{balance:state.gold};
   const updated=await c.query('UPDATE character_techniques SET level=$3 WHERE character_id=$1 AND technique_id=$2 AND level=$4',[characterId,technique.id,quote.to,input.expectedRank]);
   if(updated.rowCount!==1)throw Error('technique_rank_conflict');
   state.gold=result.balance;
   // Koszt w cząsteczkach schodzi w tej samej transakcji co złoto.
   for(const [particleId,cost] of Object.entries(quote.particles??{})){
    const spent=await c.query('UPDATE character_particles SET amount=amount-$3 WHERE character_id=$1 AND particle_id=$2 AND amount>=$3 RETURNING amount::text AS amount',[characterId,particleId,cost]);
    if(spent.rowCount!==1)throw Error('insufficient_particles');
    state.particles[particleId]=spent.rows[0].amount;
   }
   owned=owned.map(t=>t.id!==technique.id?t:techniqueAtLevel({...t,level:quote.to}));
  }
  await c.query('COMMIT');
  // Obecne obrażenia techniki (PvM) z Twoimi statystykami i bonusami, do karty techniki.
  let damageOf=()=>null;
  try{
   const snapshot=await loadPlayerSnapshot(c,characterId,revision.id),bonus=resolveTechniqueBonuses(snapshot);
   const {rows:[rules]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='techniques'",[revision.id]);
   const parsed=validateTechniqueRules(rules?.data);
   damageOf=t=>Math.round(techniqueAttack(attackRules(parsed,t.id,t.kiAttackFactor),t.baseDamage*(t.shots?1+sumEquipment(snapshot.equipment,['techniqueBasePct'])/100:1),bonus.techniquePvm,snapshot.attributes.ki,bonus.techniqueValuePct,bonus.techniqueDamagePct));
  }catch{}
  // Przemiany to techniki pasywne: nie mają układu walki PvM; włącza się je przyciskiem (PvM) albo wstawia w układ PvP.
  const {rows:[active]}=await c.query('SELECT technique_id,active_until FROM character_transformation_state WHERE character_id=$1 AND active_until>now()',[characterId]);
  const view=t=>({...t,upgrade:techniqueUpgradeQuote(t,state)});
  const formOrder=t=>transformationForms.findIndex(f=>f.id===t.formId);
  const transformations=owned.filter(t=>t.kind==='transformation').sort((a,b)=>formOrder(a)-formOrder(b)).map(t=>({...view(t),active:active?.technique_id===t.id,activeUntil:active?.technique_id===t.id?active.active_until:null}));
  return {revisionId:revision.id,techniques:owned.filter(t=>t.kind!=='transformation').map(t=>({...view(t),effectiveDamage:damageOf(t)})),transformations,particles:await characterParticles(c,characterId,revision.id)};
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
