import test from 'node:test';
import assert from 'node:assert/strict';
import {combatStatsHandler} from '../src/character/combat-stats-http.mjs';
const id='11111111-1111-4111-8111-111111111111',path='/api/v1/characters/'+id+'/combat-stats';
const req={method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}};
test('combat stats expose authoritative derived values only to owner',async()=>{
 let loaded=0,released=0,owned=true,writes=true;const calls=[];
 const c={query:async(sql,args)=>{calls.push(sql);if(sql.startsWith('SELECT id,revision_id,parameters'))return {rows:[]};if(sql.startsWith('SELECT EXISTS'))return {rows:owned?[{writes}]:[]};if(sql.startsWith('SELECT id FROM characters')){assert.deepEqual(args,[id,'owner']);return {rowCount:Number(owned)};}if(sql.includes('content_revisions'))return {rows:[{id:'rev'}]};return {rows:[]};},release(){released++;}};
 const handler=combatStatsHandler({authenticate:async()=>({id:'owner'})},{connect:async()=>c},{idleRegen:async()=>{},loadSnapshot:async(_c,character,revision)=>{loaded++;assert.equal(character,id);assert.equal(revision,'rev');return {attributes:{strength:50},attack:{min:10,max:12},armor:5,maxHp:300,maxKi:500,secret:'private'};},restore:async(_c,_id,v)=>{v.hp=200;}});
 assert.equal((await handler({...req,headers:{}},path)).status,401);
 owned=false;assert.equal((await handler(req,path)).status,404);assert.equal(loaded,0);
 owned=true;const r=await handler(req,path);assert.equal(r.status,200);assert.deepEqual(r.body.timed.bonuses,[]);assert.ok(Number.isFinite(r.body.timed.serverTime));assert.deepEqual(r.body,{timed:r.body.timed,attributes:{strength:50},attack:{min:10,max:12},armor:5,vitals:{hp:200,ki:500,maxHp:300,maxKi:500},bonuses:{},extras:{power:50,attackSpeedPct:0,moveSpeedPct:0,techniqueAttack:null,averageAttackDamage:10,criticalDamageReduction:0,stunResistance:0,passive:{expBonusPct:0,doubleMobDropChance:0,particleDoubleChancePct:0,particleTripleChancePct:0,doubleBossRewardsChance:0,battleGoldBonusPct:0,monsterDamageReductionPct:0,trainingBaseBonusPercent:0,upgradeChancePct:0,spiritualPointChancePct:0}}});assert.equal(released,2);
 const settle=calls.findIndex(sql=>sql.startsWith('SELECT id,revision_id,parameters'));
 assert.ok(settle>calls.findLastIndex(sql=>sql.startsWith('SELECT id FROM characters')));
 assert.ok(settle<calls.findIndex(sql=>sql.includes('content_revisions')));
 assert.equal(calls.filter(sql=>sql.startsWith('SELECT id,revision_id,parameters')).length,1);
 // W walce bez sesji ducha nie ma czego zapisać: bez blokady postaci i bez rozliczania.
 writes=false;calls.length=0;
 assert.equal((await handler(req,path)).status,200);
 assert.ok(!calls.some(sql=>/FOR UPDATE|SELECT id,revision_id,parameters/.test(sql)));
 assert.equal(calls[0],'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
});
