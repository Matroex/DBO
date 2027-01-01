import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {settleStaleWorldBattles} from '../src/battle/world-worker.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {loadOwnedTechniques} from '../src/character/technique-catalog.mjs';
import {loadDuelTechniqueMoves} from '../src/battle/duel-techniques.mjs';

// Walka trzyma wersję treści ze startu, a postać może w jej trakcie dostać rzeczy dodane później.
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const service=new WorldService(pool,{buildStart:buildWorldStart,buildContext:buildWorldContext,calculateKill:calculateWorldKill});
const rows=async(sql,args)=>(await pool.query(sql,args)).rows;

// Nowa opublikowana rewizja: kopia bieżącej ze zmianami.
async function publish(change){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[old]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[next]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old.id]);
  await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old.id,next.id]);
  await change(c,next.id);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[old.id]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[next.id]);
  await c.query('COMMIT');
  return next.id;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
const published=async()=>(await rows("SELECT id FROM content_revisions WHERE status='published'"))[0].id;
const definition=async(kind,id,revisionId)=>(await rows('SELECT data FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=$3',[revisionId,kind,id]))[0].data;
const define=(c,revisionId,kind,id,data)=>c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(revision_id,kind,definition_id) DO UPDATE SET data=excluded.data',[revisionId,kind,id,JSON.stringify(data)]);
const weapon=async(category='pvm')=>{
 const [{data}]=await rows("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'='bron' AND data->>'stackable'='false' AND data->'qualityIds' ? 'common' AND coalesce(data->>'category','pvm')=$2 AND data->>'requiredRace' IS NULL AND data->'requiredRaces' IS NULL ORDER BY definition_id LIMIT 1",[await published(),category]);
 return {...data,base:{...data.base,attack:50000000},qualityIds:['common']};
};
const newId=prefix=>prefix+'_'+randomUUID().slice(0,8);
async function addItem(data){
 const id=newId('nowy');
 await publish((c,rev)=>define(c,rev,'item',id,data));
 return id;
}
async function addTechnique(){
 const data=await definition('technique','fala_uderzeniowa',await published()),id=newId('technika');
 await publish((c,rev)=>define(c,rev,'technique',id,{...data,id,name:'Nowa technika',races:undefined}));
 return id;
}
async function hero(){
 const [account]=await rows('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['tresc_'+randomUUID(),'test']);
 const [character]=await rows("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account.id,'T'+randomUUID().slice(0,10)]);
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100000)',[character.id,stat]);
 return {account:account.id,id:character.id};
}
const wear=(h,definitionId,{slot='main:bron',quality='common',attributes={}}={})=>pool.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot,attributes) VALUES($1,$2,$3,1,$4,$5::jsonb)',[h.id,definitionId,quality,slot,JSON.stringify(attributes)]);
const learn=(h,id)=>pool.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,1)',[h.id,id]);
// Cofamy start o minutę, żeby rozliczenie miało co policzyć.
const ageBattle=battleId=>pool.query(`UPDATE active_world_battles SET state=state
 ||jsonb_build_object('started',(state->>'started')::numeric-60000,'processedThrough',(state->>'processedThrough')::numeric-60000) WHERE id=$1`,[battleId]);
async function fight(h,encounterId='forest:mob:0'){
 const battle=await service.start(h.account,h.id,encounterId);
 await ageBattle(battle.id);
 return battle;
}
async function settles(h,battle){
 const settled=await service.settle(h.account,h.id,battle.id);
 const stopped=await service.stop(h.account,h.id,battle.id);
 assert.equal(stopped.status,'finished');
 return settled;
}

test('item added after the battle started',async()=>{
 const h=await hero(),battle=await fight(h);
 await wear(h,await addItem(await weapon()));
 const {state}=await settles(h,battle);
 assert.ok(state.hero.attack>battle.state.hero.attack*2,'the worn item counts in the battle');
});

test('item quality added after the battle started',async()=>{
 const data=await weapon(),id=await addItem(data);
 const h=await hero(),battle=await fight(h);
 await publish((c,rev)=>define(c,rev,'item',id,{...data,qualityIds:['common','rare']}));
 await wear(h,id,{quality:'rare'});
 const {state}=await settles(h,battle);
 assert.ok(state.hero.attack>battle.state.hero.attack*2);
});

test('technique added after the battle started',async()=>{
 const h=await hero(),battle=await fight(h),id=await addTechnique();
 await learn(h,id);
 await settles(h,battle);
 assert.ok((await loadOwnedTechniques(pool,h.id,battle.revision_id??battle.revisionId)).some(t=>t.id===id));
});

test('battle is settled by the worker',async()=>{
 const h=await hero(),battle=await fight(h);
 await wear(h,await addItem(await weapon()));
 await learn(h,await addTechnique());
 await pool.query("UPDATE characters SET last_seen_at=now() WHERE id=$1",[h.id]);
 const errors=[];
 await settleStaleWorldBattles(pool,service,{onError:e=>errors.push(e.message)});
 assert.deepEqual(errors,[]);
 const [row]=await rows("SELECT (state->>'processedThrough')::numeric::float8 AS at FROM active_world_battles WHERE id=$1",[battle.id]);
 assert.ok(row.at>battle.state.processedThrough-60000,'the worker moved the battle forward');
 await service.stop(h.account,h.id,battle.id);
});

test('world boss battle ends and frees the boss',async()=>{
 const h=await hero(),since=Date.now()+3600000;
 await pool.query("INSERT INTO world_boss_state(boss_id,map_id,path,since) VALUES('buu','forest','[[100,100],[140,100]]',$1) ON CONFLICT(boss_id) DO UPDATE SET map_id=excluded.map_id,path=excluded.path,since=excluded.since,battle_id=NULL,available_at=0",[since]);
 await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'forest',100,100,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='forest',position_x=100,position_y=100",[h.id]);
 const battle=await fight(h,'worldboss:buu');
 await wear(h,await addItem(await weapon()));
 const stopped=await service.stop(h.account,h.id,battle.id);
 assert.equal(stopped.status,'finished');
 const [boss]=await rows("SELECT battle_id FROM world_boss_state WHERE boss_id='buu'");
 assert.equal(boss.battle_id,null);
});

test('new item with marks, set slot and title loads in an older revision',async()=>{
 const h=await hero(),old=await published();
 const plain=await loadPlayerSnapshot(pool,h.id,old);
 const marked=await addItem(await weapon()),set=await addItem(await weapon('pvp'));
 const title=await addItem({name:'Nowy tytuł',slot:'tytul',base:{critChance:7},qualityIds:['common']});
 await wear(h,marked,{attributes:{marks:[{type:'zolw',level:0}]}});
 await wear(h,set,{slot:'pvp:bron',attributes:{plans:[['hpRegenPct',9,0]]}});
 await pool.query('INSERT INTO character_titles(character_id,title_id,active) VALUES($1,$2,true)',[h.id,title]);
 const pvm=await loadPlayerSnapshot(pool,h.id,old),pvp=await loadPlayerSnapshot(pool,h.id,old,{mode:'pvp'});
 assert.ok(pvm.attack.max>plain.attack.max);
 assert.ok(pvm.equipment.some(e=>e.attackValuePct>0&&e.attack===undefined),'the mark has its own bonus map');
 assert.equal(pvm.bonuses.critChance,plain.bonuses.critChance+7);
 assert.ok(pvm.equipment.some(e=>e.hpRegenPct===9),'rolled bonus of the other set works outside duels');
 assert.ok(pvp.competitiveAttack>plain.competitiveAttack);
});

test('active transformation added later still counts',async()=>{
 const h=await hero(),old=await published();
 const plain=await loadPlayerSnapshot(pool,h.id,old);
 const [{data,definition_id:source}]=await rows("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND data->>'kind'='transformation' AND data->>'poolCurrency' IS NULL AND (data->'races' IS NULL OR data->'races' ? 'saiyan') ORDER BY definition_id LIMIT 1",[old]);
 assert.ok(source);
 const id=newId('forma');
 await publish((c,rev)=>define(c,rev,'technique',id,{...data,id}));
 await learn(h,id);
 await pool.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,$2,now()+interval '1 hour')",[h.id,id]);
 const snapshot=await loadPlayerSnapshot(pool,h.id,old);
 assert.equal(snapshot.transformation.techniqueId,id);
 assert.ok(snapshot.attributes.strength>plain.attributes.strength);
});

test('tournament style snapshot reads new item and technique with an older revision',async()=>{
 const h=await hero(),old=await published();
 await wear(h,await addItem(await weapon()),{slot:'pvp:bron'});
 const technique=await addTechnique();
 await learn(h,technique);
 await loadPlayerSnapshot(pool,h.id,old,{mode:'pvp'});
 const moves=await loadDuelTechniqueMoves(pool,h.id,old,[{kind:'technique',id:technique}]);
 assert.equal(moves[0].id,technique);
});

test('an item unknown to both revisions still fails',async()=>{
 const h=await hero();
 await wear(h,'nie_ma_takiego');
 await assert.rejects(loadPlayerSnapshot(pool,h.id,await published()),/Missing equipped item definition/);
});
