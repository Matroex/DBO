import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateHunterRules,emptyHunterRules} from '../src/content/hunter-rules.mjs';
import {hunterTargets,parseHunter,HunterService} from '../src/character/hunter.mjs';
import {tradersInRange} from '../src/client/movement-input.mjs';

test('default rules hold the five dailies and match the migration',async()=>{
 const rules=emptyHunterRules();
 assert.deepEqual(validateHunterRules(rules),rules);
 assert.deepEqual(rules.quests.map(q=>q.type),['kills','boss','deliver','training','pvp']);
 const sql=await readFile(new URL('../migrations/120_headhunter_dailies.sql',import.meta.url),'utf8');
 const seeded=JSON.parse(sql.match(/'headhunters','(\{.*\})'\)/)[1]);
 // Migracja 123 skraca napisy do samych nazw.
 for(const q of seeded.quests)q.button=q.button.split(':')[0].trim();
 assert.deepEqual(seeded,rules);
 const fix=await readFile(new URL('../migrations/123_headhunter_names.sql',import.meta.url),'utf8');
 assert.deepEqual(JSON.parse(fix.match(/'(\[\{.*\}\])'::jsonb/)[1]),rules.quests.slice(0,2));
});

test('broken quests and rewards are rejected',()=>{
 const broken=change=>{const rules=emptyHunterRules();change(rules.quests);assert.throws(()=>validateHunterRules(rules),/invalid_hunter_rules/);};
 broken(q=>q[0].type='fishing');
 broken(q=>q[0].count=0);
 broken(q=>q[1].id=q[0].id);
 broken(q=>q[0].rewards.push({type:'item',item:null,amount:1}));
 broken(q=>q[0].rewards.push({type:'gold',item:null,amount:0}));
 broken(q=>q[2].pool.push({...q[2].pool[0]}));
});

test('only monsters standing on visited maps are drawn, variants count as one target',()=>{
 const maps=[{id:'forest',name:'Las',mobs:{x:1,y:1}},{id:'town',boss:{x:1,y:1,encounterIds:['town:boss']}}];
 const enemies=[
  {id:'forest:mob:0',mode:'mob',mapId:'forest',variant:1,name:'Wilk'},
  {id:'forest:mob:1',mode:'mob',mapId:'forest',variant:2,name:'Wilk (Silny)'},
  {id:'island:mob:0',mode:'mob',mapId:'island',variant:1,name:'Uczeń'},
  {id:'town:boss',mode:'boss',mapId:'town',name:'Szef'},
  {id:'town:old',mode:'boss',mapId:'town',name:'Niestawiany'}];
 assert.deepEqual(hunterTargets('mob',maps,enemies),[{target:'forest:mob:0',targetName:'Wilk',mapName:'Las'}]);
 assert.deepEqual(hunterTargets('boss',maps,enemies),[{target:'town:boss',targetName:'Szef',mapName:'town'}]);
 assert.deepEqual(hunterTargets('mob',[],enemies),[]);
});

test('accept and claim take only a quest id and a day',()=>{
 assert.ok(parseHunter('accept',{questId:'lowca-glow',day:'2026-12-13'}));
 for(const input of [{questId:'lowca-glow'},{questId:'x y',day:'2026-12-13'},{questId:'a',day:'dziś'},{questId:'a',day:'2026-12-13',progress:99}])assert.equal(parseHunter('claim',input),null);
});

test('a nearby hunter can be talked to',()=>{
 const world={position:{mapId:'m',x:100,y:100},map:{id:'m',markers:[{kind:'npc',x:120,y:100,hunterId:'l-1'}]}};
 assert.equal(tradersInRange(world)[0].hunterId,'l-1');
});

test('the mark is lit only while something is left for today',async()=>{
 const rules=emptyHunterRules();rules.hunters.push({id:'lowca',name:'Łowca',greeting:''});
 rules.quests=rules.quests.filter(q=>q.type==='training'||q.type==='boss');
 const lit=async rows=>{
  const query=async sql=>sql.includes('FROM characters')?{rowCount:1,rows:[{}]}
   :sql.includes("'headhunters'")?{rows:[{data:rules}]}
   :sql.includes('clock_timestamp')?{rows:[{day:'2026-12-13'}]}
   :sql.includes('character_hunter_quests')?{rows}:{rows:[]};
  return new HunterService({connect:async()=>({query,release(){}})},{loadMap:async()=>null}).pending('a','c');
 };
 const done=id=>({quest_id:id,claimed:true});
 assert.equal(await lit([]),true);
 assert.equal(await lit([done('mistrz-treningu'),{quest_id:'lowca-przygod',claimed:false}]),true);
 // Boss bez żadnego dostępnego celu nie świeci.
 assert.equal(await lit([done('mistrz-treningu')]),false);
 assert.equal(await lit([done('mistrz-treningu'),done('lowca-przygod')]),false);
});
