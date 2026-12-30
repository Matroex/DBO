import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {once} from 'node:events';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantItem} from '../src/inventory/repository.mjs';
import {setTransformation} from '../src/character/transformation-state.mjs';
import {createPlayerApi} from '../src/client/player-api.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {makeServer} from '../src/server.mjs';

// [M34] Szybkie sloty czytają jeden lekki endpoint. Ma mówić to samo co pełne GET /travel i GET /techniques,
// kosztować kilka zapytań i nie czekać na blokadę postaci.
test('quick slots match the full travel and technique reads for a fraction of the queries',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:12});t.after(()=>pool.end());
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 let queries=0;
 const counted={query:(...a)=>{queries++;return pool.query(...a);},connect:async()=>{
  const c=await pool.connect();
  return {release:(...a)=>c.release(...a),query:(...a)=>{queries++;return c.query(...a);}};
 }};
 const server=makeServer({pool:counted,worldRuntimeAdapters:(await createWorldRuntime(pool)).adapters});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const api=createPlayerApi({baseUrl:'http://127.0.0.1:'+server.address().port});
 const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
 const account=await auth.register('qs_'+suffix,'test-password'),other=await auth.register('qo_'+suffix,'test-password');
 const {id:hero}=await chars.create(account.id,{name:'Qs '+suffix,raceId:'saiyan'});
 const {id:foreign}=await chars.create(other.id,{name:'Qo '+suffix,raceId:'saiyan'});
 await api.login('qs_'+suffix,'test-password');
 await api.quickSlots(hero); // pierwsze żądanie postaci dolicza licznik czasu energii KI

 const measure=async read=>{queries=0;const value=await read();return [value,queries];};
 const same=async label=>{
  const [travel,travelQueries]=await measure(()=>api.travel(hero));
  const [full,fullQueries]=await measure(()=>api.techniques(hero));
  const [quick,quickQueries]=await measure(()=>api.quickSlots(hero));
  assert.deepEqual(quick,JSON.parse(JSON.stringify({travel:travel.unlocked,devilForm:full.devilForm,
   transformations:full.transformations.map(({id,formId,level,name,description,active})=>({id,formId,level,name,description,active}))})),label);
  t.diagnostic(`${label}: GET /travel ${travelQueries} + GET /techniques ${fullQueries} = ${travelQueries+fullQueries} zapytań, GET /quick-slots ${quickQueries}`);
  // 3 w tym sprawdzenie sesji i odczyt postaci; bez BEGIN/COMMIT, blokady i snapshotu.
  assert.ok(quickQueries<=3,label+': '+quickQueries);
  return quick;
 };

 const bare=await same('bez chmurki i przemian');
 assert.deepEqual([bare.travel,bare.transformations],[false,[]]);

 const [{id:revision}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 const c=await pool.connect();
 try{await c.query('BEGIN');await grantItem(c,{characterId:hero,revisionId:revision,definitionId:'magiczna-chmurka',qualityId:'common',quantity:1,capacity:100});await c.query('COMMIT');}
 finally{c.release();}
 const forms=(await sql("SELECT definition_id AS id FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND data->>'kind'='transformation' AND (data->'races' IS NULL OR data->'races' ? 'saiyan') AND data->'replaces' IS NULL ORDER BY definition_id DESC",[revision])).map(r=>r.id);
 assert.ok(forms.includes('kaioken')&&forms.length>1,forms.join());
 for(const id of forms)await sql('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,2)',[hero,id]);
 const owned=await same('z chmurką i przemianami');
 assert.equal(owned.travel,true);
 assert.deepEqual(owned.transformations.map(x=>x.active),forms.map(()=>false));

 await setTransformation(pool,account.id,hero,{techniqueId:'kaioken',action:'activate'});
 const on=await same('włączona przemiana');
 assert.deepEqual(on.transformations.filter(x=>x.active).map(x=>x.id),['kaioken']);
 await sql("UPDATE character_transformation_state SET active_until=now()-interval '1 second' WHERE character_id=$1",[hero]);
 assert.equal((await same('wygasła przemiana')).transformations.some(x=>x.active),false);

 await sql("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account.id]);
 await sql("INSERT INTO character_titles(character_id,title_id) VALUES($1,'title-zeno')",[hero]);
 assert.equal((await same('tytuł Zeno')).devilForm,false);
 await setTransformation(pool,account.id,hero,{techniqueId:'gm:devil-form',action:'activate'});
 assert.equal((await same('włączona Devil form')).devilForm,true);

 const holder=await pool.connect();
 try{
  await holder.query('BEGIN');await holder.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero]);
  let timer;
  await Promise.race([api.quickSlots(hero),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('odczyt czeka na blokadę postaci')),5000);})]).finally(()=>clearTimeout(timer));
 }finally{await holder.query('ROLLBACK');holder.release();}
 await assert.rejects(api.quickSlots(foreign),{message:'not_found'});
});
