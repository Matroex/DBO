import {collectOrbProgress} from '../inventory/ki-orb.mjs';
import {loadGuildRules,guildBuildingLevel} from '../content/guild-rules.mjs';
import {settleSpiritJob} from './spirit-session.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
import {guildBonuses} from './guild-bonuses.mjs';
import {changeWallet} from '../economy/wallet.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const planets=['ziemia','vegeta','namek','mrozny-przyladek','demoniczny-krag'];
const buildings=['hq','command','wars','capsule','training','education','smith','pantry','spirit','beds','arena'];
const level=(g,key)=>guildBuildingLevel(g.buildings,key);
export async function guildEconomy(pool,accountId,id){
 const {rows:[r]}=await pool.query("SELECT c.id,g.id AS guild_id,g.level,g.zeni_balance,g.guild_exp::text AS guild_exp,g.dragon_coin_balance,g.planet_key,g.buildings,g.leader_id,m.permissions,(SELECT COALESCE(sum(amount),0)::text FROM guild_deposit_ledger d WHERE d.guild_id=g.id AND d.character_id=c.id AND currency='zeni') AS personal_zeni,(SELECT COALESCE(sum(amount),0)::text FROM guild_deposit_ledger d WHERE d.guild_id=g.id AND d.character_id=c.id AND currency='exp') AS personal_exp,(SELECT COALESCE(sum(amount),0)::text FROM guild_deposit_ledger d WHERE d.guild_id=g.id AND d.character_id=c.id AND currency='dragon_coin') AS personal_coins FROM characters c LEFT JOIN guild_members m ON m.character_id=c.id LEFT JOIN guilds g ON g.id=m.guild_id WHERE c.id=$1 AND c.account_id=$2",[id,accountId]);
 if(!r)throw Error('not_found');
 const rules=await loadGuildRules(pool);
 return {economy:r.guild_id?{zeni:r.zeni_balance,exp:r.guild_exp,personalZeni:r.personal_zeni,personalExp:r.personal_exp,coins:r.dragon_coin_balance,personalCoins:r.personal_coins,planet:r.planet_key,buildings:Object.fromEntries(buildings.map(k=>[k,level(r,k)])),planetCost:rules.planetCost,buildingRules:rules.buildings,canUpgrade:r.leader_id===r.id||r.permissions.includes('upgrade'),
  // Karty „Aktualne bonusy” i „Następny poziom” pokazują sam poziom gildii, bez budynków.
  level:r.level,levelBonuses:guildBonuses(r.level,{},rules),nextBonuses:guildBonuses(Math.min(50,r.level+1),{},rules),percentFrom:rules.levelBonuses.percentFrom}:null};
}
export async function changeGuildEconomy(pool,accountId,id,input){
 if(typeof id!=='string'||!uuid.test(id)||!input||!['deposit_zeni','deposit_exp','deposit_dragon_coin','buy_planet','upgrade_building'].includes(input.action))throw Error('invalid_request');
 if(['deposit_zeni','deposit_exp','deposit_dragon_coin'].includes(input.action)&&(typeof input.amount!=='string'||!(input.action==='deposit_exp'?/^[1-9][0-9]{0,998}$/:/^[1-9][0-9]{0,39}$/).test(input.amount)||typeof input.operationId!=='string'||!uuid.test(input.operationId)))throw Error('invalid_request');
 if(input.action==='buy_planet'&&!planets.includes(input.planet))throw Error('invalid_request');
 if(input.action==='upgrade_building'&&(!buildings.includes(input.building)||!Number.isInteger(input.expectedLevel)||input.expectedLevel<0||input.expectedLevel>= (input.building==='wars'?5:50)))throw Error('invalid_request');
 id=id.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const rules=await loadGuildRules(c);
  let affected=[id],result={ok:true};
  if(input.action==='upgrade_building'&&input.building==='education'){
   if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
   const {rows}=await c.query('SELECT m.character_id FROM guild_members own JOIN guild_members m ON m.guild_id=own.guild_id WHERE own.character_id=$1',[id]);
   affected=[...new Set([id,...rows.map(r=>r.character_id)])];
   await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[affected]);
  }
  const own=await c.query('SELECT id,experience FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const {rows:[g]}=await c.query('SELECT g.*,m.permissions FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1 FOR UPDATE OF g,m',[id]);
  if(!g)throw Error('guild_forbidden');
  if(input.action==='deposit_exp'){
   const amount=BigInt(input.amount);
   const {rows:[old]}=await c.query('SELECT guild_id,currency,amount,credited FROM guild_deposit_receipts WHERE character_id=$1 AND operation_id=$2',[id,input.operationId]);
   if(old){if(old.guild_id!==g.id||old.currency!=='exp'||BigInt(old.amount)!==amount)throw Error('operation_conflict');await c.query('COMMIT');return {ok:true,replayed:true,credited:old.credited};}
   if(BigInt(own.rows[0].experience)<amount)throw Error('insufficient_exp');
   const credited=amount+amount*BigInt(level(g,'command')*rules.buildings.command.bonus)/100n;
   if((BigInt(g.guild_exp)+credited).toString().length>999)throw Error('wallet_overflow');
   result={ok:true,credited:credited.toString()};
   await c.query('UPDATE characters SET experience=experience-$2,state_version=state_version+1 WHERE id=$1',[id,amount.toString()]);
   await c.query('UPDATE guilds SET guild_exp=guild_exp+$2 WHERE id=$1',[g.id,credited.toString()]);
   await collectOrbProgress(c,id,{guild:Number(credited)});
   await c.query("INSERT INTO guild_deposit_ledger(guild_id,character_id,operation_id,currency,amount,credited) VALUES($1,$2,$3,'exp',$4,$5)",[g.id,id,input.operationId,amount.toString(),credited.toString()]);
  }else if(input.action==='deposit_zeni'||input.action==='deposit_dragon_coin'){
   // Zeni i Smocze Monety: ta sama wpłata z portfela postaci, inna kolumna salda.
   const currency=input.action.slice(8),column=currency==='zeni'?'zeni_balance':'dragon_coin_balance';
   const amount=BigInt(input.amount);
   const {rows:[old]}=await c.query('SELECT guild_id,currency,amount FROM guild_deposit_receipts WHERE character_id=$1 AND operation_id=$2',[id,input.operationId]);
   if(old){if(old.guild_id!==g.id||old.currency!==currency||BigInt(old.amount)!==amount)throw Error('operation_conflict');await c.query('COMMIT');return {ok:true,replayed:true};}
   if((BigInt(g[column])+amount).toString().length>40)throw Error('wallet_overflow');
   const debit=await changeWallet(c,{characterId:id,currencyId:currency,delta:-amount,operationId:input.operationId,reason:'guild_deposit'});
   if(debit.replayed)throw Error('operation_conflict');
   await c.query('UPDATE guilds SET '+column+'='+column+'+$2 WHERE id=$1',[g.id,amount.toString()]);
   await c.query("INSERT INTO guild_deposit_ledger(guild_id,character_id,operation_id,currency,amount,credited) VALUES($1,$2,$3,$5,$4,$4)",[g.id,id,input.operationId,amount.toString(),currency]);
  }else{
   if(g.leader_id!==id&&!g.permissions.includes('upgrade'))throw Error('guild_forbidden');
   if(input.action==='buy_planet'){
    if(g.planet_key)throw Error('guild_planet_owned');
    if(input.expectedCost!==undefined&&input.expectedCost!==rules.planetCost)throw Error('guild_price_conflict');
    if(BigInt(g.zeni_balance)<BigInt(rules.planetCost))throw Error('insufficient_funds');
    await c.query('UPDATE guilds SET planet_key=$2,zeni_balance=zeni_balance-$3 WHERE id=$1',[g.id,input.planet,rules.planetCost]);
   }else{
    if(!g.planet_key)throw Error('guild_planet_required');
    if(level(g,input.building)!==input.expectedLevel)throw Error('guild_level_conflict');
    const config=rules.buildings[input.building];
    if(input.expectedLevel>=config.maxLevel)throw Error('guild_building_max');
    if(input.expectedCost!==undefined&&input.expectedCost!==config.cost)throw Error('guild_price_conflict');
    if(BigInt(g.zeni_balance)<BigInt(config.cost))throw Error('insufficient_funds');
    if(input.building==='education'){
     const {rows}=await c.query('SELECT character_id FROM guild_members WHERE guild_id=$1 ORDER BY character_id',[g.id]);
     if(rows.some(r=>!affected.includes(r.character_id)))throw Error('guild_members_changed');
     for(const row of rows)await settleSpiritJob(c,row.character_id);
    }
    await c.query('UPDATE guilds SET buildings=jsonb_set(buildings,ARRAY[$2::text],to_jsonb($3::integer),true),zeni_balance=zeni_balance-$4 WHERE id=$1',[g.id,input.building,input.expectedLevel+1,config.cost]);
   }
  }
  if(input.action.startsWith('deposit_'))await c.query('INSERT INTO guild_deposit_receipts(character_id,operation_id,guild_id,currency,amount,credited) SELECT character_id,operation_id,guild_id,currency,amount,credited FROM guild_deposit_ledger WHERE character_id=$1 AND operation_id=$2',[id,input.operationId]);
  await recordGuildActivity(c,g.id,id,input.action,input.action.startsWith('deposit_')?{amount:input.amount}:input.action==='buy_planet'?{planet:input.planet}:{building:input.building,level:input.expectedLevel+1});
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
