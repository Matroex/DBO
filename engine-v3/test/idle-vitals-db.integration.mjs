import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {restoreVitals} from '../src/character/current-vitals.mjs';
import {currentVitalsNow} from '../src/character/vitals-regen.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {grantItem,defaultBagCapacity} from '../src/inventory/repository.mjs';
test('HP and KI regenerate outside battle and red/blue beans work from the bag',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('idl_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Idl '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const p=await loadPlayerSnapshot(pool,hero.id,rev.id);
  // Zapisane zdrowie 100/100 sprzed minuty: 12 tyknięć co 5 s po 1 HP i 0,5 KI.
  await pool.query("INSERT INTO character_current_vitals(character_id,hp,ki,updated_at) VALUES($1,100,100,now()-interval '61 seconds')",[hero.id]);
  let v=await currentVitalsNow(pool,hero.id,rev.id,p,restoreVitals);
  assert.equal(v.hp,112);assert.equal(v.ki,106);
  const again=await currentVitalsNow(pool,hero.id,rev.id,p,restoreVitals);
  assert.ok(again.hp<=113,'te same tyknięcia nie liczą się drugi raz');
  // W trakcie walki nic nie dolewamy.
  await pool.query("UPDATE character_current_vitals SET hp=100,ki=100,updated_at=now()-interval '120 seconds' WHERE character_id=$1",[hero.id]);
  await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state,status) VALUES($1,$2,'x','{}'::jsonb,'running')",[hero.id,rev.id]);
  v=await currentVitalsNow(pool,hero.id,rev.id,p,restoreVitals);assert.equal(v.hp,100);
  await pool.query("UPDATE active_world_battles SET status='finished' WHERE character_id=$1",[hero.id]);
  // Fasolki z plecaka: czerwona +10% max HP, niebieska +100% max KI, zbędna fasolka jest odrzucana.
  const give=async id=>{const c=await pool.connect();try{await c.query('BEGIN');const [it]=await grantItem(c,{characterId:hero.id,revisionId:rev.id,definitionId:id,qualityId:'common',quantity:2,capacity:defaultBagCapacity});await c.query('COMMIT');return it.id;}finally{c.release();}};
  const use=async itemId=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await openUsableItem(c,{characterId:hero.id,itemId,operationId:randomUUID()});await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
  await pool.query("UPDATE character_current_vitals SET hp=50,ki=10,updated_at=now() WHERE character_id=$1",[hero.id]);
  const red=await use(await give('zen-bean-red'));
  assert.equal(red.effect.color,'red');assert.equal(red.effect.hp,50+p.maxHp*0.1);
  const blue=await use(await give('zen-bean-blue'));
  assert.equal(blue.effect.ki,p.maxKi);
  await pool.query("UPDATE character_current_vitals SET hp=$2,ki=$3,updated_at=now() WHERE character_id=$1",[hero.id,p.maxHp,p.maxKi]);
  await assert.rejects(use(await give('zen-bean-red')),/bean_not_needed/);
  assert.equal((await use(await give('zen-bean-green'))).effect.color,'green');
 }finally{await pool.end();}
});
