import test from 'node:test';
import assert from 'node:assert/strict';
import {CharacterService} from '../src/character/service.mjs';
import {legacyExperienceRules} from '../dist/domain/progression.js';
const id='11111111-1111-4111-8111-111111111111';
const account='22222222-2222-4222-8222-222222222222';
function fixture({owned=true,counts={boss_wins:'3',pvp_wins:'2',tournament_battle_wins:'7'}}={}){
 const calls=[];
 const client={release(){calls.push({sql:'release'});},query:async(sql,args)=>{
  calls.push({sql,args});
  if(sql.startsWith('BEGIN')||sql==='COMMIT'||sql==='ROLLBACK')return {rows:[]};
  if(sql.includes('FROM characters WHERE account_id'))return {rows:owned?[{id,name:'Test',level:1,experience:'0'}]:[]};
  if(sql.includes('FROM character_stats'))return {rows:[{stat_id:'endurance',value:'10'},{stat_id:'intelligence',value:'10'}]};
  if(sql.includes("definition_id='vitals'"))return {rows:[{data:{baseHp:300,baseKi:500,hpPerEndurance:.1,kiPerIntelligence:.01}}]};
  if(sql.includes("definition_id='experience'"))return {rows:[{data:legacyExperienceRules}]};
  if(sql.includes('FROM wallets'))return {rows:[]};
  if(sql.includes('FROM battle_records'))return {rows:[counts]};
  if(sql.includes('FROM character_dashboard_metrics')){assert.deepEqual(args,[id]);return {rows:[]};}
  throw Error('Unexpected query: '+sql);
 }};
 return {service:new CharacterService({connect:async()=>client}),calls};
}
test('profile exposes owned server-recorded victories without conflating tournament matches and tournaments',async()=>{
 const {service,calls}=fixture();
 const result=await service.get(account,id);
 assert.deepEqual(result.battleStats,{bossWins:'3',pvpWins:'2',tournamentBattleWins:'7'});
 assert.equal(calls[0].sql,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 assert.deepEqual(calls.slice(-2).map(x=>x.sql),['COMMIT','release']);
 const query=calls.find(x=>x.sql.includes('FROM battle_records'));
 assert.deepEqual(query.args,[id]);
 assert.match(query.sql,/WHERE character_id=\$1/);
 for(const mode of ['boss','pvp','tournament'])assert.ok(query.sql.includes("mode='"+mode+"' AND outcome='win'"));
 assert.equal(Object.hasOwn(result.battleStats,'tournamentWins'),false);
});
test('unowned profile does not read battle records',async()=>{
 const {service,calls}=fixture({owned:false});
 assert.equal(await service.get(account,id),null);
 assert.deepEqual(calls.map(x=>x.sql),['BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY','SELECT id,name,race_id,slot,level,experience,(SELECT sha256 FROM character_avatars WHERE character_id=characters.id) AS avatar FROM characters WHERE account_id=$1 AND id=$2','COMMIT','release']);
 assert.deepEqual(calls[1].args,[account,id]);
});
test('zero victories are preserved as exact database counts',async()=>{
 const {service}=fixture({counts:{boss_wins:'0',pvp_wins:'0',tournament_battle_wins:'0'}});
 assert.deepEqual((await service.get(account,id)).battleStats,{bossWins:'0',pvpWins:'0',tournamentBattleWins:'0'});
});
