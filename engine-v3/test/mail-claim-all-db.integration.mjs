import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {deliverMail,claimMailAttachment,claimAllMailAttachments,characterInbox} from '../src/character/mail.mjs';
import {mailHandler} from '../src/character/mail-http.mjs';
import {isMaterialItem} from '../src/client/inventory-view.mjs';

const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const defs=async()=>(await pool.query("SELECT d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND jsonb_array_length(d.data->'qualityIds')>0 ORDER BY d.definition_id")).rows;
async function items(){
 const all=await defs();
 const materials=all.filter(x=>x.data.stackable&&isMaterialItem(x.id,x.data));
 const gear=all.find(x=>x.data.stackable===false&&x.data.slot==='rekawice');
 assert.ok(materials.length>2&&gear);
 return {materials,gear};
}
async function hero(){
 const account=await new AuthService(pool).register('claim_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Claim '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);
 await pool.query('DELETE FROM character_mail WHERE recipient_id=$1',[id]);
 return {account:account.id,id};
}
const send=async(id,def,quantity=1)=>(await deliverMail(pool,{recipientId:id,senderLabel:'System',subject:'Załącznik',body:'x',keep:true,
 attachment:/** @type {any} */({definitionId:def.id,qualityId:def.data.qualityIds[0],quantity})})).id;
// Zajmuje pola jednej części plecaka osobnymi stosami, których nie da się scalić.
const fill=(id,def,from,to)=>pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) SELECT $1,$2,$3,1,n,jsonb_build_object('n',n) FROM generate_series($4::int,$5::int) n",[id,def.id,def.data.qualityIds[0],from,to]);
const total=async(id,def)=>Number((await pool.query("SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2 AND attributes->'n' IS NULL",[id,def.id])).rows[0].n);
const claimed=async id=>(await pool.query('SELECT claimed_at IS NOT NULL AS done FROM character_mail WHERE id=$1',[id])).rows[0].done;

test('pełna część plecaka i zepsuta przesyłka zostają nietknięte, reszta się odbiera',async()=>{
 const {materials:[ore],gear}=await items(),{id,account}=await hero();
 await fill(id,gear,0,179);
 const sword=await send(id,gear),broken=await send(id,{id:'nie-ma-takiego',data:{qualityIds:['common']}}),first=await send(id,ore,7),second=await send(id,ore,5);
 const expired=await send(id,ore,100);
 await pool.query("UPDATE character_mail SET expires_at=now()-interval '1 day' WHERE id=$1",[expired]);
 assert.equal((await characterInbox(pool,account,id)).claimable,4);
 assert.deepEqual(await claimAllMailAttachments(pool,account,id),{claimed:2,left:2});
 assert.equal(await total(id,ore),12);
 assert.equal(await total(id,gear),0);
 assert.deepEqual(await Promise.all([sword,broken,first,second,expired].map(claimed)),[false,false,true,true,false]);
 assert.equal((await characterInbox(pool,account,id)).claimable,2);
 await assert.rejects(claimAllMailAttachments(pool,(await hero()).account,id),/not_found/);
});

test('ten sam materiał w wielu przesyłkach nie zabiera pola innemu',async()=>{
 const {materials:[ore,wood,dense]}=await items(),{id,account}=await hero();
 await fill(id,dense,180,357);
 await send(id,ore,3);await send(id,ore,4);await send(id,wood,2);
 assert.deepEqual(await claimAllMailAttachments(pool,account,id),{claimed:3,left:0});
 assert.equal(await total(id,ore),7);
 assert.equal(await total(id,wood),2);
});

test('dwa „Odbierz wszystkie” naraz i pojedynczy odbiór nie dublują przedmiotów',async()=>{
 const {materials:[ore],gear}=await items(),{id,account}=await hero();
 const ids=[];for(let i=0;i<5;i++)ids.push(await send(id,ore,10),await send(id,gear));
 // Trzymana blokada postaci ustawia wszystkie odbiory w kolejce, zanim którykolwiek cokolwiek zapisze.
 const holder=await pool.connect();
 let running;
 try{
  await holder.query('BEGIN');await holder.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
  running=Promise.all([claimAllMailAttachments(pool,account,id),claimAllMailAttachments(pool,account,id),claimMailAttachment(pool,account,id,ids[0])]);
  for(let i=0;;i++){
   const {rows:[{n}]}=await pool.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");
   if(n>=3)break;
   assert.ok(i<200,'odbiory nie stanęły na blokadzie');
   await new Promise(r=>setTimeout(r,20));
  }
  await holder.query('COMMIT');
 }finally{holder.release();}
 const [a,b,single]=await running;
 assert.equal(a.claimed+b.claimed+(single.replayed?0:1),10);
 assert.equal(await total(id,ore),50);
 assert.equal(await total(id,gear),5);
 assert.equal((await claimAllMailAttachments(pool,account,id)).claimed,0);
});

test('trasa claim-all: tylko POST z sesją, zwraca podsumowanie',async()=>{
 const {materials:[ore]}=await items(),{id,account}=await hero();
 await send(id,ore,1);
 const handle=mailHandler({authenticate:async()=>({id:account})},pool),path='/api/v1/characters/'+id+'/mail/claim-all';
 const headers={authorization:'Bearer '+'a'.repeat(43)};
 assert.equal((await handle({method:'GET',headers},path)).status,405);
 assert.equal((await handle({method:'POST',headers:{}},path)).status,401);
 assert.deepEqual(await handle({method:'POST',headers},path),{status:200,body:{claimed:1,left:0}});
});
