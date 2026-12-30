// Kolejność blokad publikacji treści: zapisy graczy idą aż do LOCK TABLE, a audyt ich danych jest atomowy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {ContentStudioRepository} from '../src/content/studio-repository.mjs';
import {StudioPublication} from '../src/content/studio-publication.mjs';

test('publication lets players write until its table locks and still audits that write',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),suffix=randomUUID().replaceAll('-','').slice(0,10),password='test-'+randomUUID();
  await auth.register('adm'+suffix,password);
  const account=await auth.authenticate(await auth.login('adm'+suffix,password));
  const hero=(await new CharacterService(pool).create(account.id,{name:'Gracz '+suffix.slice(0,6),raceId:'saiyan'})).id;
  const maps=(await (await createWorldRuntime(pool)).initialSnapshot()).maps;
  const repository=new ContentStudioRepository(pool);
  const published=async()=>(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const base=await published(),draft=(await repository.createDraft(base)).id;
  const {rows:[{quest}]}=await pool.query("SELECT definition_id AS quest FROM content_definitions WHERE revision_id=$1 AND kind='quest' ORDER BY definition_id LIMIT 1",[base]);
  // Zapis gracza z osobnego połączenia; publikacja trzymająca tabelę skończyłaby go błędem 55P03.
  const playerWrite=async(sql,args)=>{
   const c=await pool.connect();
   try{await c.query('BEGIN');await c.query("SET LOCAL lock_timeout='500ms'");await c.query(sql,args);await c.query('COMMIT');}
   catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
  };
  let beforeTableLock=async()=>{};
  const hooked={query:(...a)=>pool.query(...a),connect:async()=>{
   const c=await pool.connect();
   return {query:async(sql,args)=>{if(String(sql).startsWith('LOCK TABLE active_world_battles'))await beforeTableLock();return c.query(sql,args);},release:()=>c.release()};
  }};
  const studio=new StudioPublication(hooked);
  const review=await studio.review(draft,async()=>maps);
  assert.equal(review.ok,true,JSON.stringify([review.issues,review.runtimeIssues]).slice(0,2000));
  let writtenDuringMapRead=false,reachedLock=false;
  const activate=(loadMaps=async()=>maps)=>studio.activate({revisionId:draft,expectedPublishedId:base,expectedFingerprint:review.fingerprint,actorAccountId:account.id,loadMaps});
  beforeTableLock=async()=>{
   reachedLock=true;
   // Treść i świat, na których liczył się audyt, są już zamrożone.
   await assert.rejects(playerWrite('SELECT 1 FROM content_revisions WHERE id=$1 FOR UPDATE',[draft]),{code:'55P03'});
   assert.equal((await pool.query('SELECT pg_try_advisory_lock_shared(21472038) AS free')).rows[0].free,false);
   // Gracz zdobywa przedmiot, którego wydanie nie zna, po audycie statycznym a przed blokadą.
   await playerWrite("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'lock-test-unknown','common',1,40)",[hero]);
  };
  await assert.rejects(activate(async()=>{
   await playerWrite('UPDATE characters SET name=name WHERE id=$1',[hero]);
   // Przyjęcie misji: FK do opublikowanej rewizji nie może czekać na publikację z zajętą tabelą.
   await playerWrite('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,quest,base]);
   writtenDuringMapRead=true;return maps;
  }),/content_runtime_conflict/);
  assert.equal(writtenDuringMapRead,true);
  assert.equal(reachedLock,true);
  assert.equal(await published(),base,'odrzucona publikacja nic nie zmienia');

  await playerWrite("DELETE FROM inventory_items WHERE character_id=$1 AND definition_id='lock-test-unknown'",[hero]);
  beforeTableLock=async()=>{};
  assert.equal((await activate()).revisionId,draft);
  assert.equal(await published(),draft);
 }finally{await pool.end();}
});

test('players write rows that reference the published revision while a draft is being created from it',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),suffix=randomUUID().replaceAll('-','').slice(0,10),password='test-'+randomUUID();
  await auth.register('szk'+suffix,password);
  const account=await auth.authenticate(await auth.login('szk'+suffix,password));
  const hero=(await new CharacterService(pool).create(account.id,{name:'Szkic '+suffix.slice(0,6),raceId:'saiyan'})).id;
  const base=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const {rows:[{quest}]}=await pool.query("SELECT definition_id AS quest FROM content_definitions WHERE revision_id=$1 AND kind='quest' ORDER BY definition_id LIMIT 1",[base]);
  let written=false;
  const hooked={query:(...a)=>pool.query(...a),connect:async()=>{
   const c=await pool.connect();
   return {query:async(sql,args)=>{
    if(String(sql).startsWith('INSERT INTO content_revisions')){
     const player=await pool.connect();
     try{
      await player.query('BEGIN');await player.query("SET LOCAL lock_timeout='500ms'");
      await player.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,quest,base]);
      await player.query('COMMIT');written=true;
     }catch(e){await player.query('ROLLBACK');throw e;}finally{player.release();}
    }
    return c.query(sql,args);
   },release:()=>c.release()};
  }};
  await new ContentStudioRepository(hooked).createDraft(base);
  assert.equal(written,true);
 }finally{await pool.end();}
});
