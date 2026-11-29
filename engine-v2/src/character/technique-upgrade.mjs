import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {loadOwnedTechniques} from './technique-catalog.mjs';

// Original DBO costs and requirements. Rebirth gates remain locked until implemented.
export const legacyTechniqueUpgrades=Object.freeze({
 fala_uderzeniowa:Object.freeze([
  Object.freeze({to:2,gold:5000,kiStat:200,level:250}),
  Object.freeze({to:3,gold:15000,kiStat:10000,level:500}),
  Object.freeze({to:4,gold:50000,kiStat:1000000,level:'G200'}),
  Object.freeze({to:5,gold:1000000,kiStat:100000000,level:'B50'})
 ])
});
export function techniqueUpgradeQuote(technique,hero){
 const step=legacyTechniqueUpgrades[technique.id]?.find(s=>s.to===technique.level+1);
 if(!step)return null;
 const reason=typeof step.level!=='number'?'rebirth_required':hero.level<step.level?'required_level':BigInt(hero.ki)<BigInt(step.kiStat)?'required_ki':BigInt(hero.gold)<BigInt(step.gold)?'insufficient_gold':null;
 return {...step,available:reason===null,reason};
}
export async function techniqueUpgradeService(pool,accountId,characterId,input=null){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[hero]}=await c.query('SELECT level FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
  if(!hero)throw Error('not_found');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  const {rows:[ki]}=await c.query("SELECT value FROM character_stats WHERE character_id=$1 AND stat_id='ki'",[characterId]);
  const {rows:[gold]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[characterId]);
  const state={level:hero.level,ki:ki?.value??0,gold:gold?.balance??0};
  let owned=await loadOwnedTechniques(c,characterId,revision.id);
  if(input){
   const technique=owned.find(t=>t.id===input.techniqueId);
   if(!technique)throw Error('technique_locked');
   if(technique.level!==input.expectedRank)throw Error('technique_rank_conflict');
   const quote=techniqueUpgradeQuote(technique,state);
   if(!quote)throw Error('technique_upgrade_unavailable');
   if(!quote.available)throw Error(quote.reason);
   const result=await changeWallet(c,{characterId,currencyId:'gold',delta:-BigInt(quote.gold),operationId:randomUUID(),reason:'technique_upgrade:'+technique.id+':'+quote.to});
   const updated=await c.query('UPDATE character_techniques SET level=$3 WHERE character_id=$1 AND technique_id=$2 AND level=$4',[characterId,technique.id,quote.to,input.expectedRank]);
   if(updated.rowCount!==1)throw Error('technique_rank_conflict');
   state.gold=result.balance;
   owned=owned.map(t=>t.id===technique.id?{...t,level:quote.to}:t);
  }
  await c.query('COMMIT');
  return {techniques:owned.map(t=>({...t,upgrade:techniqueUpgradeQuote(t,state)}))};
 }catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
}
