import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {cardsView,changeCards} from '../src/character/cards.mjs';
import {cardsHandler} from '../src/character/cards-http.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

const card=(id,color,rarity)=>({id,name:id,kind:'warrior',color,cost:1,power:1000,rarity,text:''});
const cards=[...Array.from({length:12},(_,i)=>card('y'+i,'yellow','common')),
 card('r0','red','common'),...['uncommon','rare','very_rare','super_rare'].map(r=>card('x-'+r.replace('_','-'),'blue',r))];

test('decks: starter deck once and locked, limits, and a deck stops being playable when its card leaves the album',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 try{
  const {rows:[old]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const hero=async race=>{
   const account=await new AuthService(pool).register('decks_'+randomUUID().slice(0,8),'test-password');
   const {rows:[row]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,0,1,0,$4) RETURNING id",[account.id,'Decks '+randomUUID().slice(0,8),race,old.id]);
   return {account:account.id,id:row.id};
  };
  const me=await hero('saiyan'),majin=await hero('majin');
  const publishCards=async patch=>{
   const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
   const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[live.id]);
   await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[live.id,next.id]);
   await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify(patch)]);
   await publishRevision(pool,live.id,next.id);
  };
  const view=(who=me)=>tx(c=>cardsView(c,who.account,who.id));
  const change=(input,who=me)=>tx(c=>changeCards(c,who.account,who.id,input));
  await assert.rejects(change({action:'starter'}),/cards_disabled/);

  await publishCards({enabled:true,cards});

  // Za mało kart w kolorze rasy: nic nie dostaje.
  await assert.rejects(change({action:'starter'},majin),/starter_unavailable/);
  assert.equal((await view(majin)).starter.claimed,false);

  const claims=await Promise.allSettled([change({action:'starter'}),change({action:'starter'})]);
  assert.deepEqual(claims.map(r=>r.status).sort(),['fulfilled','rejected']);
  let state=await view();
  assert.equal(state.starter.claimed,true);
  assert.equal(state.decks.length,1);assert.equal(state.decks[0].legal,true);
  assert.equal(state.cards.reduce((n,c)=>n+c.starter,0),40);
  assert.ok(state.cards.every(c=>c.normal===c.starter&&(!c.starter||c.color==='yellow')));
  // Usunięcie talii nie pozwala odebrać startowej drugi raz.
  await change({action:'deleteDeck',deckId:state.decks[0].id});
  await assert.rejects(change({action:'starter'}),/starter_claimed/);

  // Kart startowych nie da się zniszczyć ani wystawić, także po Holo; nadwyżkę ponad nie tak.
  const destroy=(quantity,holo=false)=>change({action:'destroy',cardId:'y0',holo,quantity,operationId:randomUUID()});
  const list=(holo=false)=>changeMarket(pool,me.account,me.id,{action:'listCard',operationId:randomUUID(),cardId:'y0',holo,quantity:1,price:100});
  await assert.rejects(destroy(1),/card_unavailable/);
  await assert.rejects(list(),/card_unavailable/);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'card_dust',1000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000",[me.id]);
  await change({action:'holo',cardId:'y0',operationId:randomUUID()});
  await assert.rejects(list(true),/card_unavailable/);
  await assert.rejects(destroy(1,true),/card_unavailable/);

  // Przypisana kopia nie wychodzi na targ kosztem sztuki startowej; nieprzypisana ponad startowe już tak.
  const offer=()=>changeMarket(pool,me.account,me.id,{action:'listCard',operationId:randomUUID(),cardId:'y1',holo:false,quantity:1,price:100});
  await pool.query("UPDATE character_cards SET normal=starter+1,bound_normal=1 WHERE character_id=$1 AND card_id='y1'",[me.id]);
  await assert.rejects(offer(),/card_unavailable/);
  await pool.query("UPDATE character_cards SET normal=starter+2 WHERE character_id=$1 AND card_id='y1'",[me.id]);
  await offer();
  await assert.rejects(offer(),/card_unavailable/);

  // Talia startowa też mieści się w limicie talii.
  const full5=await hero('saiyan');
  for(let i=0;i<5;i++)await change({action:'saveDeck',deckId:randomUUID(),name:'Pusta',cards:{}},full5);
  await assert.rejects(change({action:'starter'},full5),/deck_limit/);
  assert.equal((await view(full5)).starter.claimed,false);

  // [57e] Niszczenie nadmiaru: z każdej karty zostają 4 sztuki, najpierw idą zwykłe; równoległe kliknięcia płacą raz.
  const hoarder=await hero('saiyan');
  await pool.query(`INSERT INTO character_cards(character_id,card_id,normal,holo,bound_normal,starter)
   VALUES($1,'y0',6,1,2,4),($1,'y1',1,6,0,0),($1,'y2',4,0,0,0)`,[hoarder.id]);
  const clear=(operationId=randomUUID())=>change({action:'destroyExcess',operationId},hoarder);
  const operationId=randomUUID();
  const clicks=await Promise.all([clear(operationId),clear(operationId),clear(),clear()]);
  assert.equal(clicks.reduce((sum,r)=>sum+(r.replayed?0:r.destroyed),0),6);
  const after=await view(hoarder),kept=Object.fromEntries(after.cards.filter(c=>c.normal+c.holo).map(c=>[c.id,[c.normal,c.holo]]));
  assert.deepEqual(kept,{y0:[3,1],y1:[0,4],y2:[4,0]});
  assert.equal(after.dust,'30');

  // Limity talii.
  const deckId=randomUUID(),save=(deck,id=deckId)=>change({action:'saveDeck',deckId:id,name:'Test',cards:deck});
  const full=Object.fromEntries(Array.from({length:10},(_,i)=>['y'+i,4]));
  await pool.query('UPDATE character_cards SET normal=5-holo WHERE character_id=$1',[me.id]);
  await assert.rejects(save({...full,y0:5,y1:3}),/deck_invalid/);
  await assert.rejects(save({r0:1}),/deck_invalid/);
  await save({y0:1});
  assert.equal((await view()).decks[0].legal,false);
  await save(full);
  state=await view();
  assert.equal(state.decks.length,1);assert.equal(state.decks[0].legal,true);
  // [57o] Od 40 do 50 kart: 39 się zapisze, ale nie zagra; 51 serwer odrzuca i zostaje poprzednia talia.
  assert.deepEqual([state.deckMin,state.deckMax],[40,50]);
  await pool.query("INSERT INTO character_cards(character_id,card_id,normal) VALUES($1,'r0',4)",[me.id]);
  const ids=[...Array.from({length:12},(_,i)=>'y'+i),'r0'];
  const sized=n=>Object.fromEntries(ids.map((id,i)=>[id,Math.max(0,Math.min(4,n-4*i))]).filter(([,quantity])=>quantity));
  for(const [size,legal] of [[39,false],[40,true],[50,true]]){
   await save(sized(size));
   assert.equal((await view()).decks[0].legal,legal,String(size));
  }
  await assert.rejects(save(sized(51)),/deck_invalid/);
  assert.equal(Object.values((await view()).decks[0].cards).reduce((a,b)=>a+b),50);
  await save(full);
  await assert.rejects(change({action:'saveDeck',deckId,name:'Cudza',cards:{}},majin),/not_found/);
  await change({action:'deleteDeck',deckId},majin);
  assert.equal((await view()).decks.length,1);
  for(let i=1;i<5;i++)await save({},randomUUID());
  await assert.rejects(save({},randomUUID()),/deck_limit/);
  // Talie ponad limit (sprzed jego obniżenia) da się edytować, nowej dodać nie można.
  await pool.query("INSERT INTO character_card_decks(id,character_id,name,cards) VALUES($1,$2,'Szósta','{}')",[randomUUID(),me.id]);
  await save(full);
  await assert.rejects(save({},randomUUID()),/deck_limit/);
  assert.equal((await view()).decks.length,6);

  // Karta znika z albumu (sprzedaż/zniszczenie nadmiaru): talia przestaje być gotowa do gry.
  await change({action:'destroy',cardId:'y4',holo:false,quantity:2,operationId:randomUUID()});
  assert.equal((await view()).decks[0].legal,false);

  // Żądania przez HTTP: zła postać danych odrzucona.
  const handle=cardsHandler({authenticate:async()=>({id:me.account})},pool),path='/api/v1/characters/'+me.id+'/cards';
  const post=body=>handle({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async*[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}},path);
  for(const body of [{action:'saveDeck',deckId,name:' ',cards:{}},{action:'saveDeck',deckId,name:'A',cards:{y0:0}},{action:'saveDeck',deckId:'x',name:'A',cards:{}},{action:'starter',cardId:'y0'},{action:'saveDeck',deckId,name:'A\0B',cards:{}},{action:'destroyExcess'}])
   assert.equal((await post(body)).status,400);
  assert.equal((await post({action:'saveDeck',deckId,name:'Po HTTP',cards:{y1:2}})).status,200);
  assert.equal((await post({action:'destroyExcess',operationId:randomUUID()})).status,200);
  // Kolejne kroki CI zastają system kart wyłączony.
  await publishCards({enabled:false});
 }finally{await pool.end();}
});
