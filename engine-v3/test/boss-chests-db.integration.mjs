import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {inventoryHandler} from '../src/inventory/inventory-http.mjs';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {loadChestRules,validateChestRules} from '../src/content/chest-rules.mjs';

// Publikuje kopię obecnej treści ze zmianami (jak kreator).
async function publish(pool,from,changes){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[{id}]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[from]);
  await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[id,from]);
  for(const [definitionId,data] of changes)await c.query("UPDATE content_definitions SET data=$3::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id=$2",[id,definitionId,JSON.stringify(data)]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE status='published'");
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
  await c.query('COMMIT');return id;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

test('boss chests drop on victory within the daily limit and open only with a filled pool',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let original,changed=false;
 try{
  original=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const rules=validateChestRules(await loadChestRules(pool,original));
  assert.equal(rules.bossChests.length,31);
  assert.ok(rules.bossChests.every(c=>c.chancePct===100&&c.pool.length===0));
  const bosses=name=>rules.bossChests.find(c=>c.chestId==='skrzynia-boss-'+name).bosses;
  // Istniejący World Bossowie o tej samej nazwie są przypięci od razu; reszta czeka na właściciela.
  for(const name of ['szatan-serduszko','vegeta','freezer','komorczak'])assert.deepEqual(bosses(name),[name]);
  for(const name of ['piccolo','fat-buu','goku'])assert.deepEqual(bosses(name),[]);
  const {rows:[{n}]}=await pool.query("SELECT count(*)::int AS n FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id LIKE 'skrzynia-boss-%'",[original]);
  assert.equal(n,31);

  const account=await new AuthService(pool).register('boss_'+randomUUID().slice(0,8),'test-password');
  const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,150,0,$3) RETURNING id",[account.id,'Boss '+randomUUID().slice(0,8),original]);
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100000)',[id,stat]);
  const count=async definitionId=>Number((await pool.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definitionId])).rows[0].n);
  const handle=inventoryHandler({authenticate:async()=>account},pool);
  const open=(itemId,quantity)=>handle({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({action:'open',itemId,...quantity>1&&{quantity},operationId:randomUUID()}));}},'/api/v1/characters/'+id+'/inventory');

  // World Boss: przypięta skrzynia wypada ze zwycięstwa.
  const essenceChances={uncommon:0,rare:0,epic:0,legendary:0,mythic:0};
  const world=await calculateWorldKill(pool,{character_id:id,revision_id:original,state:{worldBoss:{id:'freezer',loot:[],lootRolls:1,essence:'esencja-boss-freezer',essenceChances}}},{at:Date.now(),enemy:{},playerLevel:150},()=>.99);
  assert.deepEqual(world.items.map(i=>i.definitionId),['skrzynia-boss-freezer','esencja-boss-freezer']);

  // Pusta pula: nie otwiera się i nie zużywa.
  const {rows:[{id:stack}]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'skrzynia-boss-piccolo','common',6,100) RETURNING id",[id]);
  for(const quantity of [1,5])assert.equal((await open(stack,quantity)).body.error,'chest_empty');
  assert.equal(await count('skrzynia-boss-piccolo'),6);

  // Właściciel przypina bossa z mapy i wypełnia pulę. Odrodzenie 0, żeby walczyć raz za razem.
  const {rows:[daily]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='boss_daily'",[original]);
  const boss='centralforest:boss';
  changed=true;
  await publish(pool,original,[['boss_daily',{...daily.data,respawnMinutes:0}],['chest_rules',{...rules,bossChests:rules.bossChests.map(c=>c.chestId==='skrzynia-boss-piccolo'?{...c,bosses:[boss],pool:[{itemId:'george',quantity:1,weight:1}]}:c)}]]);

  // Bez klucza, po kilka.
  const opened=(await open(stack,5)).body;
  assert.equal(opened.receipt.opened,5);
  assert.equal(await count('skrzynia-boss-piccolo'),1);assert.equal(await count('george'),5);

  const service=new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now()-30000),buildContext:(c,s,r)=>buildWorldContext(c,s,r,()=>.99),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,()=>.99)});
  const fight=async()=>{const battle=await service.start(account.id,id,boss);return service.settle(account.id,id,battle.id);};
  const chests=row=>row.state.pendingLoot.filter(i=>i.definitionId==='skrzynia-boss-piccolo');
  for(let i=0;i<daily.data.maxWins-1;i++){
   const row=await fight();
   assert.equal(row.state.outcome,'win');assert.deepEqual(chests(row).map(x=>x.quantity),[1]);
   await service.claim(account.id,id,row.id);
  }
  assert.equal(await count('skrzynia-boss-piccolo'),1+daily.data.maxWins-1);
  // Limit wyczerpany już w trakcie walki: rozliczenie cofnięte, skrzynia nie wypada.
  const last=await service.start(account.id,id,boss);
  await pool.query("INSERT INTO legacy_boss_daily_usage(character_id,boss_id,victory_day,used) VALUES($1,$2,(now() AT TIME ZONE 'Europe/Warsaw')::date,1)",[id,boss]);
  await assert.rejects(service.settle(account.id,id,last.id),/Daily boss victory limit/);
  const {rows:[left]}=await pool.query('SELECT state FROM active_world_battles WHERE id=$1',[last.id]);
  assert.deepEqual(left.state.pendingLoot??[],[]);
  await pool.query("UPDATE active_world_battles SET status='finished' WHERE id=$1",[last.id]);
  await assert.rejects(service.start(account.id,id,boss),/Daily boss victory limit/);
  assert.equal(await count('skrzynia-boss-piccolo'),1+daily.data.maxWins-1);
 }finally{
  if(changed)await publish(pool,original,[]);
  await pool.end();
 }
});
