import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeCards,cardsView} from '../src/character/cards.mjs';
import {playCards,cardRanking} from '../src/character/card-play.mjs';
import {packCharacter,openCharacterBox,packBlockers,describeBoxes} from '../src/character/character-box.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

const cards=Array.from({length:15},(_,i)=>({id:'p'+i,name:'p'+i,kind:'warrior',color:'yellow',cost:1,power:1000,rarity:i<12?'common':'rare',text:''}));

test('character box and cards: transfer, blockers, invites and packing racing a game start',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const open=[];
 const begin=async()=>{const c=await pool.connect();open.push(c);await c.query('BEGIN');return c;};
 const end=async(c,how='COMMIT')=>{open.splice(open.indexOf(c),1);await c.query(how);c.release();};
 const tx=async run=>{const c=await begin();try{const r=await run(c);await end(c);return r;}catch(e){await end(c,'ROLLBACK');throw e;}};
 const publishCards=async patch=>{
  const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[live.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[live.id,next.id]);
  await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify(patch)]);
  await publishRevision(pool,live.id,next.id);
 };
 // Czeka, aż tyle zapytań stanie na blokadzie w bazie.
 const waiting=async n=>{
  for(let i=0;i<200;i++){
   const {rows:[r]}=await pool.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'");
   if(r.n>=n)return;
   await sleep(25);
  }
  assert.fail('nothing waits for a lock');
 };
 try{
  await publishCards({enabled:true,cards});
  const auth=new AuthService(pool),characters=new CharacterService(pool);
  const account=async()=>(await auth.register('cbx_'+randomUUID().slice(0,8),'test-password')).id;
  const hero=async owner=>{const name='Kb '+randomUUID().slice(0,10);return {account:owner,name,id:(await characters.create(owner,{name,raceId:'saiyan'})).id};};
  const seller=await account(),buyer=await account();
  const user=await hero(seller),shopper=await hero(buyer),friend=await hero(await account());

  const send=(who,input)=>playCards(pool,who.account,who.id,input);
  const deckOf=async who=>{
   await tx(c=>changeCards(c,who.account,who.id,{action:'starter'}));
   return (await pool.query('SELECT id FROM character_card_decks WHERE character_id=$1',[who.id])).rows[0].id;
  };
  let slot=0;
  const newBox=async()=>(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'skrzynia-postaci','common',1,$2) RETURNING id",[user.id,slot++])).rows[0].id;
  // Te same blokady co w trasie plecaka; wywołujący decyduje, kiedy zatwierdzić.
  const pack=async(c,target,itemId)=>{
   await c.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[user.account]);
   await c.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[user.id]);
   return packCharacter(c,{accountId:user.account,characterId:user.id,itemId,targetId:target.id,name:target.name,operationId:randomUUID()});
  };
  const packNow=async target=>{const itemId=await newBox();await tx(c=>pack(c,target,itemId));return itemId;};
  const boxOf=async itemId=>{
   const {rows}=await pool.query('SELECT definition_id,attributes FROM inventory_items WHERE id=$1',[itemId]);
   return tx(async c=>(await describeBoxes(c,rows))[0].box);
  };
  const invites=async who=>(await pool.query('SELECT count(*)::int AS n FROM card_invites WHERE from_id=$1 OR to_id=$1',[who.id])).rows[0].n;
  const blockers=who=>tx(c=>packBlockers(c,who.id));
  const friendDeck=await deckOf(friend),userDeck=await deckOf(user);

  // Album, talie, Pył i ranking przechodzą na drugie konto razem z postacią.
  const packed=await hero(seller),deck=await deckOf(packed);
  await pool.query("INSERT INTO character_cards(character_id,card_id,normal) VALUES($1,'spoza-katalogu',1)",[packed.id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'card_dust',321) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=321",[packed.id]);
  for(const kind of ['week','month'])await pool.query("INSERT INTO card_ranking(kind,period,character_id,points,wins,games,reached_at) VALUES($1,date_trunc($3,now() AT TIME ZONE 'Europe/Warsaw')::date,$2,9,3,3,now())",[kind,packed.id,kind]);
  const album=()=>tx(c=>cardsView(c,packed.account,packed.id));
  const before=await album();
  const box=await packNow(packed);
  assert.deepEqual((await boxOf(box)).cards,{total:15,owned:12});
  await pool.query('UPDATE inventory_items SET character_id=$2 WHERE id=$1',[box,shopper.id]);
  await tx(c=>openCharacterBox(c,{accountId:buyer,characterId:shopper.id,itemId:box,operationId:randomUUID()}));
  await assert.rejects(album(),/not_found/);
  packed.account=buyer;
  assert.deepEqual(await album(),before);
  assert.equal(before.dust,'321');assert.equal(before.decks[0].id,deck);
  const ranking=await cardRanking(pool,buyer,packed.id);
  for(const kind of ['week','month'])assert.deepEqual(ranking[kind].rows.filter(r=>r.me).map(r=>[r.points,r.wins,r.games]),[[9,3,3]]);

  // Szukanie przeciwnika i trwająca partia blokują pakowanie.
  const player=await hero(seller),playerDeck=await deckOf(player);
  await send(player,{action:'queue',deckId:playerDeck});
  assert.match((await blockers(player)).join(' '),/szukać przeciwnika/);
  await assert.rejects(packNow(player),/box_blocked/);
  const {game}=await send(friend,{action:'queue',deckId:friendDeck});
  assert.match((await blockers(player)).join(' '),/grę w karty/);
  await assert.rejects(packNow(player),/box_blocked/);
  await send(player,{action:'move',gameId:game.id,move:{type:'surrender'}});
  assert.deepEqual(await blockers(player),[]);

  // Pakowanie usuwa zaproszenia wysłane i otrzymane.
  await send(player,{action:'invite',name:friend.name,deckId:playerDeck});
  await send(user,{action:'invite',name:player.name,deckId:userDeck});
  assert.equal(await invites(player),2);
  await packNow(player);
  assert.equal(await invites(player),0);

  // Pakowanie w toku, równolegle start szukania i zaproszenie do pakowanej: po pakowaniu nic nie powstaje.
  const racing=await hero(seller),racingDeck=await deckOf(racing);
  let item=await newBox(),c=await begin();
  await pack(c,racing,item);
  const late=[assert.rejects(send(racing,{action:'queue',deckId:racingDeck}),/not_found/),
   assert.rejects(send(friend,{action:'invite',name:racing.name,deckId:friendDeck}),/player_not_found/)];
  await waiting(2);await end(c);await Promise.all(late);
  assert.equal((await pool.query('SELECT 1 FROM card_queue WHERE character_id=$1',[racing.id])).rowCount,0);
  assert.equal(await invites(racing),0);

  // Przyjęcie zaproszenia w trakcie pakowania zapraszającego: bez partii i bez zakleszczenia.
  const inviter=await hero(seller),inviterDeck=await deckOf(inviter);
  await send(inviter,{action:'invite',name:friend.name,deckId:inviterDeck});
  const {rows:[invite]}=await pool.query('SELECT id FROM card_invites WHERE from_id=$1',[inviter.id]);
  item=await newBox();c=await begin();
  await c.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[inviter.id]);
  const accepted=assert.rejects(send(friend,{action:'accept',inviteId:invite.id,deckId:friendDeck}),/invite_gone/);
  await waiting(1);await pack(c,inviter,item);await end(c);await accepted;

  // Odwrotna kolejność: szukanie zaczęło się pierwsze, pakowanie czeka i widzi wpis w kolejce.
  const early=await hero(seller),earlyDeck=await deckOf(early);
  item=await newBox();
  const gate=await begin();
  await gate.query('LOCK TABLE card_queue IN SHARE MODE');
  const queued=send(early,{action:'queue',deckId:earlyDeck});
  await waiting(1);
  const refused=assert.rejects(tx(db=>pack(db,early,item)),/box_blocked/);
  await waiting(2);await end(gate);await queued;await refused;
  await send(early,{action:'leaveQueue'});

  // Zaproszenie od czekającego w kolejce do tego, kto właśnie zaczyna szukać: partia, bez zakleszczenia.
  // Czekający ma mniejszy identyfikator, więc zaproszenie zablokowałoby go przed szukającym.
  const [waiter,seeker]=[await hero(await account()),await hero(await account())].sort((a,b)=>a.id<b.id?-1:1);
  const waiterDeck=await deckOf(waiter),seekerDeck=await deckOf(seeker);
  await send(waiter,{action:'queue',deckId:waiterDeck});
  const held=await begin();
  await held.query('SELECT 1 FROM card_queue WHERE character_id=$1 FOR UPDATE',[waiter.id]);
  const found=send(seeker,{action:'queue',deckId:seekerDeck});
  await waiting(1);
  const invited=assert.rejects(send(waiter,{action:'invite',name:seeker.name,deckId:waiterDeck}),/already_playing/);
  await waiting(2);await end(held);
  assert.ok((await found).game);await invited;

  // Przy wyłączonym systemie kart dymek o nich milczy.
  const quiet=await packNow(early);
  await publishCards({enabled:false});
  assert.equal((await boxOf(quiet)).cards,undefined);
 }finally{
  for(const c of open){await c.query('ROLLBACK');c.release();}
  await pool.end();
 }
});
