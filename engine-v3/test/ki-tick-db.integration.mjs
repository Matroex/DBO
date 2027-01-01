import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {sessionHash} from '../src/auth/credentials.mjs';
import {grantItem} from '../src/inventory/repository.mjs';
import {equipItem} from '../src/inventory/equipment.mjs';
import {kiInsert,tickKiEnergy} from '../src/inventory/ki-energy.mjs';
import {countingPool} from './helpers/item-cache-world.mjs';

// Sygnał „gracz jest w grze” idzie przed każdym routingiem, więc bez kuli nie może otwierać transakcji.
test('tickKi: bez kuli jeden odczyt bez transakcji, z kulą zapis pod blokadą wiersza',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const auth=new AuthService(pool),login='tick_'+randomUUID().slice(0,8);
 const account=await auth.register(login,'test-password'),token=await auth.login(login,'test-password');
 const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Tick '+randomUUID().slice(0,8),revisionId])).rows[0].id;
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const grant=(definitionId,qualityId)=>tx(c=>grantItem(c,{characterId:id,revisionId,definitionId,qualityId,quantity:1,capacity:6000}));

 // Zapytania jednego żądania na nieistniejącą ścieżkę postaci, przez prawdziwy serwer (świeży, więc bez limitu 30 s).
 const statements=async()=>{
  const counted=new pg.Pool({connectionString:process.env.DATABASE_URL}),log=[];
  counted.on('connect',client=>{const query=client.query.bind(client);client.query=(...args)=>{log.push(String(args[0]?.text??args[0]));return query(...args);};});
  const server=makeServer({pool:counted}).listen(0,'127.0.0.1');
  try{
   await once(server,'listening');
   const url='http://127.0.0.1:'+server.address().port+'/api/v1/characters/'+id+'/brak-takiej-sciezki';
   const request=async()=>{log.length=0;await (await fetch(url,{headers:{Authorization:'Bearer '+token}})).arrayBuffer();return [...log];};
   const first=await request(),throttled=await request();
   t.diagnostic('zapytania: z sygnałem '+first.length+', w oknie 30 s '+throttled.length);
   return {tick:first.slice(0,first.length-throttled.length),first,throttled};
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await counted.end();}
 };

 try{
  const without=await statements();
  assert.equal(without.tick.length,1,without.first.join('\n'));
  assert.doesNotMatch(without.first.join('\n'),/BEGIN|FOR UPDATE/);

  const [orb]=await grant('energia-ki-czerwona','common');
  await tx(c=>equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'main',slot:'energia'}));
  assert.equal((await statements()).tick.length,1,'kula bez koła też nie ma czego liczyć');

  for(const kind of ['ataku','mocy']){
   const [energy]=await grant('energia-ki-'+kind,'mythic');
   await tx(c=>kiInsert(c,{characterId:id,itemId:energy.id,orbId:orb.id}));
  }
  const wheel=async()=>(await pool.query('SELECT attributes FROM inventory_items WHERE id=$1',[orb.id])).rows[0].attributes.wheel;
  const start=(await wheel()).ataku.timeMs;
  await pool.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{wheelAt}','1000') WHERE id=$1",[orb.id]);
  const withOrb=(await statements()).tick;
  assert.match(withOrb.join('\n'),/BEGIN[\s\S]*FOR UPDATE[\s\S]*UPDATE inventory_items[\s\S]*COMMIT/);
  assert.equal((await wheel()).ataku.timeMs,start-60000);

  // Zmiana koła w trakcie (tu: wyjęcie energii) nie może zostać nadpisana starym odczytem.
  await pool.query("UPDATE inventory_items SET attributes=jsonb_set(attributes,'{wheelAt}','1000') WHERE id=$1",[orb.id]);
  const holder=await pool.connect();
  let ticking;
  try{
   await holder.query('BEGIN');
   await holder.query("UPDATE inventory_items SET attributes=attributes #- '{wheel,mocy}' WHERE id=$1",[orb.id]);
   ticking=tickKiEnergy(pool,id,sessionHash(token),31000);
   const waiting=async()=>(await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rowCount;
   for(let i=0;!await waiting();i++){assert.ok(i<200,'sygnał nie czeka na blokadę wiersza kuli');await sleep(25);}
   await holder.query('COMMIT');
  }finally{holder.release();}
  await ticking;
  assert.deepEqual(Object.keys(await wheel()),['ataku']);
  assert.equal((await wheel()).ataku.timeMs,start-90000);
 }finally{await pool.end();}
});

test('tickKi: koło bez energii na czas to jeden odczyt bez blokady i zapisu',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const auth=new AuthService(pool),login='still_'+randomUUID().slice(0,8);
 const account=await auth.register(login,'test-password'),token=await auth.login(login,'test-password');
 const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Still '+randomUUID().slice(0,8),revisionId])).rows[0].id;
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const grant=(definitionId,qualityId)=>tx(c=>grantItem(c,{characterId:id,revisionId,definitionId,qualityId,quantity:1,capacity:6000}));
 const tick=async()=>{const log=[];await tickKiEnergy(countingPool(pool,log),id,sessionHash(token),31000);return log.map(q=>q.sql);};
 try{
  const [orb]=await grant('energia-ki-czerwona','common');
  await tx(c=>equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'main',slot:'energia'}));
  const attributes=async()=>(await pool.query('SELECT attributes,xmin::text AS version FROM inventory_items WHERE id=$1',[orb.id])).rows[0];
  const insert=async(kind,quality,now)=>{const [energy]=await grant('energia-ki-'+kind,quality);await tx(c=>kiInsert(c,{characterId:id,itemId:energy.id,orbId:orb.id},()=>now));};
  const still=async name=>{
   const before=await attributes(),log=await tick();
   t.diagnostic(name+': zapytań '+log.length);
   assert.equal(log.length,1,log.join('\n'));
   assert.doesNotMatch(log[0],/FOR UPDATE/);
   assert.deepEqual(await attributes(),before);
  };
  await pool.query(`UPDATE inventory_items SET attributes=attributes||'{"wheel":{},"wheelAt":1000}'::jsonb WHERE id=$1`,[orb.id]);
  await still('puste koło');
  await insert('ataku','dormant',1000);
  await still('energia bez limitu czasu');
  // Energia na czas włożona po długim postoju liczy czas od włożenia, nie od ostatniego zapisu koła.
  await insert('mocy','mythic',31000);
  const start=(await attributes()).attributes.wheel.mocy.timeMs;
  const log=await tick();
  assert.match(log.join('\n'),/BEGIN[\s\S]*FOR UPDATE[\s\S]*UPDATE inventory_items[\s\S]*COMMIT/);
  assert.equal((await attributes()).attributes.wheel.mocy.timeMs,start);
 }finally{await pool.end();}
});
