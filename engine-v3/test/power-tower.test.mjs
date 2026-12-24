import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {legacyPowerTowerRules,validatePowerTowerRules,groupsOnFloor,towerStats,techniqueSchedule} from '../src/content/power-tower-rules.mjs';
import {towerWave,nextTowerWave} from '../src/battle/power-tower.mjs';
import {advanceWorldBattle} from '../dist/domain/world-battle.js';

const rules=legacyPowerTowerRules();
test('migration inserts exactly the default tower rules',()=>{
 const sql=readFileSync(new URL('../migrations/190_power_tower.sql',import.meta.url),'utf8');
 // Migracja 190 jest sprzed limitu wspinaczki; walidator dokłada go jak migracja 217.
 assert.deepEqual(validatePowerTowerRules(JSON.parse(/rules:='(.*)'::jsonb;/.exec(sql)[1])),rules);
});
test('climb limit is editable and old revisions get 12 h',()=>{
 const {maxHours,...old}=legacyPowerTowerRules();
 assert.equal(validatePowerTowerRules(old).maxHours,12);
 assert.equal(validatePowerTowerRules({...old,maxHours:3}).maxHours,3);
 for(const bad of [0,25,1.5])assert.throws(()=>validatePowerTowerRules({...old,maxHours:bad}),/invalid_content_definition/);
});
test('floors add groups and scale as agreed',()=>{
 assert.deepEqual([1,10,11,21].map(f=>groupsOnFloor(rules,f)),[10,10,11,12]);
 assert.equal(towerStats(rules,1,0,false).hp,500);
 assert.equal(towerStats(rules,1,0,true).attack,20);
 assert.ok(Math.abs(towerStats(rules,3,2,false).attack-5*1.01**2*1.011**2)<1e-9);
 assert.equal(towerStats(rules,3,9,true).hp,Math.round(2000*1.01**2));
 assert.deepEqual([500,501,1001,1501].map(f=>techniqueSchedule(rules,f).everySeconds),[30,15,20,10]);
 assert.equal(techniqueSchedule(rules,1501).attacks.length,2);
});
test('the boss heals and casts on schedule, then the next floor starts',()=>{
 const state={started:0,processedThrough:0,status:'running',mode:'tower',guardian:false,generation:0,kills:0,dungeonStage:0,tower:{floor:1,group:10,groups:10},
  hero:{hp:1e9,maxHp:1e9,ki:0,maxKi:0,speed:0,attackSpeedPct:0,greenUntil:0,attack:1,stunPct:0,bleedPct:0,bossDamagePct:0,nextWaveAt:0,waveEnabled:false},
  nextHeroAttack:1e9,nextRegen:1e9,nextZenUse:1e9};
 state.enemies=towerWave(rules,state.tower,0,undefined??{normalBaseMs:3000,bossBaseMs:2000,minEnemyMs:1500,speedFactor:.01},[]);
 const [boss]=state.enemies;
 boss.hp=100;boss.nextAttack=1e9;
 const casts=[];
 const context={combat:null,techniques:null,beans:{},regen:{},monsterReductionPct:0,bossReductionPct:0,random:()=>.5,onKill:()=>{},outgoing:()=>null,
  enemyCast:(e,cast)=>{casts.push(cast.id);return {input:{},shots:[]};},nextDungeonWave:(_,at)=>nextTowerWave(rules,state,at,[])};
 state.clockRules={maxDurationMs:43200000,regenMs:5000,beanCheckMs:1000,normalBaseMs:3000,bossBaseMs:2000,minEnemyMs:1500,speedFactor:.01,minHeroMs:100,greenAttackSpeedPct:100};
 advanceWorldBattle(state,60000,context);
 assert.equal(boss.hp,100+3*400);
 assert.deepEqual(casts,['fala_uderzeniowa','fala_uderzeniowa']);
 assert.equal(nextTowerWave(rules,state,60000,[]).length,3);
 assert.deepEqual(state.tower,{floor:2,group:0,groups:10});
});
