import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {changeCards} from '../src/character/cards.mjs';
import {cardPlayHandler} from '../src/character/cards-http.mjs';
import {playCards,cardPlayView,cardRanking,advanceCardGames,settleCardRewards} from '../src/character/card-play.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

const cards=Array.from({length:12},(_,i)=>({id:'p'+i,name:'p'+i,kind:'warrior',color:'yellow',cost:1,power:1000,rarity:'common',text:''}));

test('live card games: matchmaking, hidden cards, clocks, absence, ranking and one-time rewards',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const publishCards=async patch=>{
  const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[live.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[live.id,next.id]);
  await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify(patch)]);
  await publishRevision(pool,live.id,next.id);
 };
 try{
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const character=async(account,slot)=>{
   const name='Gra '+randomUUID().slice(0,10);
   const {rows:[row]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',$3,1,0,$4) RETURNING id",[account,name,slot,revision.id]);
   return {account,id:row.id,name};
  };
  const hero=async()=>character((await new AuthService(pool).register('play_'+randomUUID().slice(0,8),'test-password')).id,0);
  const a=await hero(),b=await hero(),alt=await character(a.account,1);
  const start=new Date();
  const at=seconds=>new Date(start.getTime()+seconds*1000);
  const send=(who,input,seconds=0)=>playCards(pool,who.account,who.id,input,at(seconds));
  const view=(who,seconds=0)=>cardPlayView(pool,who.account,who.id,at(seconds));

  assert.deepEqual(await view(a),{enabled:false});
  await assert.rejects(send(a,{action:'leaveQueue'}),/cards_disabled/);
  await publishCards({enabled:true,cards});
  const deckOf=async who=>{
   await tx(c=>changeCards(c,who.account,who.id,{action:'starter'}));
   const {rows:[deck]}=await pool.query('SELECT id FROM character_card_decks WHERE character_id=$1',[who.id]);
   return deck.id;
  };
  const deckA=await deckOf(a),deckB=await deckOf(b),deckAlt=await deckOf(alt);
  await assert.rejects(send(a,{action:'queue',deckId:deckB}),/deck_invalid/);
  await assert.rejects(playCards(pool,a.account,b.id,{action:'leaveQueue'}),/not_found/);

  // Kolejka: druga postać tego samego konta nie jest przeciwnikiem.
  assert.equal((await send(a,{action:'queue',deckId:deckA})).queued,true);
  assert.equal((await send(alt,{action:'queue',deckId:deckAlt})).game,null);
  await send(alt,{action:'leaveQueue'});
  const joined=await send(b,{action:'queue',deckId:deckB});
  assert.equal(joined.game.ranked,true);
  await assert.rejects(send(b,{action:'queue',deckId:deckB}),/already_playing/);

  // Przeciwnik: liczba kart w ręce i talii, tarcze bez treści.
  const seenByA=(await view(a)).game;
  assert.equal(typeof seenByA.opponent.hand,'number');
  assert.equal(typeof seenByA.opponent.deck,'number');
  assert.ok(seenByA.opponent.shields.every(s=>Object.keys(s).join()==='u'));
  assert.ok(seenByA.me.shields.every(s=>Object.keys(s).join()==='u'));
  assert.equal(seenByA.state,undefined);

  // Wielkie litery w adresie to nadal ta sama postać: nie widok przeciwnika.
  const upper=(await cardPlayView(pool,a.account,a.id.toUpperCase(),at(1))).game;
  assert.deepEqual(upper.me,seenByA.me);assert.equal(typeof upper.opponent.hand,'number');
  const {rows:[seen]}=await pool.query('SELECT CASE WHEN a_id=$1 THEN a_seen ELSE b_seen END AS mine FROM card_games WHERE id=$2',[a.id,upper.id]);
  assert.equal(seen.mine.getTime(),at(1).getTime());

  const [mover,waiter]=seenByA.myTurn?[a,b]:[b,a];
  // [57f] Wymiana kart startowych: przed nią nie ma ruchów; każdy wymienia raz, przeciwnik zna tylko liczbę.
  const swap=(who,cards)=>send(who,{action:'move',gameId:seenByA.id,move:{type:'mulligan',cards}});
  assert.equal((await send(mover,{action:'move',gameId:seenByA.id,move:{type:'end'}})).rejected,'invalid_move');
  const before57f=seenByA.me.hand.map(c=>c.u),swapped=(await swap(a,before57f.slice(0,3))).game;
  assert.deepEqual(swapped.me.hand.slice(0,2).map(c=>c.u),before57f.slice(3));
  assert.equal(swapped.me.hand.length,5);assert.ok(swapped.me.hand.every(c=>!before57f.slice(0,3).includes(c.u)));
  assert.equal((await swap(a,[])).rejected,'invalid_move');
  const other=(await view(b)).game;
  assert.deepEqual(other.mulligan,{done:false,opponentDone:true});
  assert.equal(other.events.find(e=>e.type==='mulligan').count,3);
  assert.ok(other.events.filter(e=>e.type==='draw').every(e=>!('u' in e)&&!('card' in e)));
  assert.equal((await swap(b,[])).game.mulligan,null);
  const started=(await view(waiter)).game;
  const rejected=await send(waiter,{action:'move',gameId:seenByA.id,move:{type:'end'}});
  assert.equal(rejected.rejected,'invalid_move');
  assert.equal(rejected.game.version,started.version);
  // [57i] Zagranie bez wybranej many: odpowiedź z powodem, partia bez zmian.
  const [dear]=(await view(mover)).game.me.hand,unpaid=await send(mover,{action:'move',gameId:seenByA.id,move:{type:'play',card:dear.u,mana:[]}});
  assert.equal(unpaid.rejected,'mana_short');assert.ok(unpaid.game.me.hand.some(c=>c.u===dear.u));
  // [57j] Celowanie zapisuje się dla przeciwnika, ale nie podnosi wersji partii.
  const aimedAt=(await view(mover)).game,aim=await send(mover,{action:'move',gameId:seenByA.id,move:{type:'aim'}});
  assert.equal(aim.rejected,undefined);assert.equal(aim.game.version,aimedAt.version);
  // Odrzucony ruch atakującego zdejmuje strzałkę u przeciwnika.
  await pool.query(`UPDATE card_games SET state=jsonb_set(state,'{aim}','{"u":1,"target":"player","shields":[]}') WHERE id=$1`,[seenByA.id]);
  assert.ok((await view(waiter)).game.aim);
  assert.equal((await send(mover,{action:'move',gameId:seenByA.id,move:{type:'attack',attacker:999999,target:'player'}})).rejected,'invalid_move');
  assert.equal((await view(waiter)).game.aim,null);
  // 90 sekund na turę: po czasie tura przechodzi także wtedy, gdy liczy to sam serwer w tle.
  await advanceCardGames(pool,at(91));
  assert.equal((await view(waiter,92)).game.myTurn,true);
  assert.equal((await view(mover,93)).game.myTurn,false);

  // 3 minuty nieobecności to przegrana; obecny gracz dostaje +3, nieobecny −1.
  await view(b,200);
  const ended=(await view(b,274)).game;
  assert.equal(ended.winner,'me');
  await advanceCardGames(pool,at(400));
  const points=async()=>(await cardRanking(pool,a.account,a.id,at(274))).week.rows.map(r=>[r.name,r.points,r.wins,r.games]);
  assert.deepEqual(await points(),[[b.name,3,1,1],[a.name,-1,0,1]]);
  assert.equal((await send(b,{action:'close',gameId:ended.id},275)).game,null);
  await assert.rejects(send(b,{action:'move',gameId:ended.id,move:{type:'surrender'}},276),/game_over/);

  // Zaproszenie: gra towarzyska nie zmienia rankingu.
  await assert.rejects(send(a,{action:'invite',name:a.name,deckId:deckA},300),/player_not_found/);
  assert.equal((await send(a,{action:'invite',name:b.name.toUpperCase(),deckId:deckA},300)).sent,b.name);
  const [invite]=(await view(b,301)).invites;
  assert.equal(invite.name,a.name);
  await assert.rejects(send(alt,{action:'accept',inviteId:invite.id,deckId:deckAlt},302),/invite_gone/);
  await assert.rejects(send(b,{action:'accept',inviteId:invite.id,deckId:deckB},421),/invite_gone/);
  const friendly=(await send(b,{action:'accept',inviteId:invite.id,deckId:deckB},302)).game;
  assert.equal(friendly.ranked,false);
  const surrendered=await send(b,{action:'move',gameId:friendly.id,move:{type:'surrender'}},303);
  assert.equal(surrendered.game.winner,'opponent');
  assert.deepEqual(await points(),[[b.name,3,1,1],[a.name,-1,0,1]]);

  // Nagrody: raz na okres, także przy dwóch równoległych rozliczeniach; od 4. miejsca tylko z minimum gier.
  const players=[await hero(),await hero(),await hero(),await hero(),await hero()];
  for(const [i,p] of players.entries())await pool.query("INSERT INTO card_ranking(kind,period,character_id,points,wins,games,reached_at) VALUES('week','2026-01-05',$1,$2,$2,$3,now())",[p.id,10-i,i===4?4:5]);
  const settled=await Promise.all([settleCardRewards(pool,at(400)),settleCardRewards(pool,at(400))]);
  assert.equal(settled[0]+settled[1],4);
  assert.equal(await settleCardRewards(pool,at(400)),0);
  const mail=await Promise.all(players.map(async p=>(await pool.query('SELECT attachment FROM character_mail WHERE recipient_id=$1',[p.id])).rows.map(r=>[r.attachment.definitionId,r.attachment.quantity])));
  assert.deepEqual(mail,[[['booster-dbo',3]],[['booster-dbo',2]],[['booster-dbo',1]],[['karta-dbo',5]],[]]);
  // Bieżący okres czeka na swój koniec.
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM card_reward_periods WHERE period>'2026-01-05'")).rows[0].n,0);

  const handle=cardPlayHandler({authenticate:async()=>({id:a.account})},pool),path='/api/v1/characters/'+a.id+'/card-game';
  const post=body=>handle({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async*[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}},path);
  for(const body of [{action:'queue'},{action:'move',gameId:'x',move:{type:'end'}},{action:'move',gameId:friendly.id,move:{type:'win'}},{action:'invite',name:'A\0B',deckId:deckA}])
   assert.equal((await post(body)).status,400,JSON.stringify(body));
  assert.equal((await post({action:'cancelInvite'})).status,200);

  // Dwóch szukających w tej samej chwili trafia na siebie.
  const active=async()=>(await pool.query("SELECT id FROM card_games WHERE status='active'")).rows;
  for(let i=0;i<5;i++){
   await Promise.all([send(a,{action:'queue',deckId:deckA},500),send(b,{action:'queue',deckId:deckB},500)]);
   const [game,...rest]=await active();assert.ok(game&&!rest.length);
   await send(a,{action:'move',gameId:game.id,move:{type:'surrender'}},500);
  }
  // Wzajemne zaproszenia przyjęte naraz: jedna partia, bez zakleszczenia.
  await send(a,{action:'invite',name:b.name,deckId:deckA},501);
  await send(b,{action:'invite',name:a.name,deckId:deckB},501);
  const [toA]=(await view(a,501)).invites,[toB]=(await view(b,501)).invites;
  const accepted=await Promise.allSettled([send(a,{action:'accept',inviteId:toA.id,deckId:deckA},501),send(b,{action:'accept',inviteId:toB.id,deckId:deckB},501)]);
  assert.deepEqual(accepted.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.equal(accepted.find(r=>r.status==='rejected').reason.message,'invite_gone');
  assert.equal((await active()).length,1);

  // Obu nie ma od 3 minut: remis, w rankingowej obaj tracą punkt.
  await send(a,{action:'move',gameId:(await active())[0].id,move:{type:'surrender'}},501);
  const before=await points();
  await send(a,{action:'queue',deckId:deckA},502);await send(b,{action:'queue',deckId:deckB},502);
  // [57f] Po 30 s bez decyzji ręka zostaje, a pierwsza tura rusza także bez żadnego gracza przy stole.
  const hand=(await view(a,503)).game.me.hand.map(c=>c.u);
  await advanceCardGames(pool,at(540));
  const kept=(await view(a,541)).game;
  assert.equal(kept.mulligan,null);assert.deepEqual(kept.me.hand.map(c=>c.u).slice(0,5),hand);
  await advanceCardGames(pool,at(741));
  assert.equal((await view(a,741)).game.winner,'draw');
  assert.deepEqual((await points()).map(([name,p,w,g])=>[name,p,w,g]).sort(),before.map(([name,p,w,g])=>[name,p-1,w,g+1]).sort());
  // [57m] Punkty za wygraną zależą od przewagi przed partią, w tygodniu i miesiącu osobno.
  // Przed partią: [wygrywający, przegrywający] w tygodniu i miesiącu (null = brak wiersza); domyślnie wygrywa a.
  const beat=async(week,month,loser=b)=>{
   await pool.query('DELETE FROM card_ranking WHERE character_id=ANY($1::uuid[])',[[a.id,b.id]]);
   for(const [kind,pair] of [['week',week],['month',month]])for(const [i,p] of [a,b].entries())if(pair[i]!==null)
    await pool.query("INSERT INTO card_ranking(kind,period,character_id,points,wins,games,reached_at) VALUES($1::text,date_trunc($1::text,$2::timestamptz AT TIME ZONE 'Europe/Warsaw')::date,$3,$4,0,0,$2)",[kind,at(742),p.id,pair[i]]);
   await send(a,{action:'queue',deckId:deckA},742);await send(b,{action:'queue',deckId:deckB},742);
   await send(loser,{action:'move',gameId:(await active())[0].id,move:{type:'surrender'}},742);
   const result=await cardRanking(pool,a.account,a.id,at(742));
   return ['week','month'].map(kind=>[a,b].map(p=>{const r=result[kind].rows.find(r=>r.name===p.name);return [r.points,r.wins,r.games];}));
  };
  assert.deepEqual(await beat([50,0],[51,0]),[[[53,1,1],[-1,0,1]],[[52,1,1],[-1,0,1]]]);
  assert.deepEqual(await beat([100,0],[101,0]),[[[101,1,1],[-1,0,1]],[[101,1,1],[-1,0,1]]]);
  // Słabszy ogrywający silniejszego i brak obu wierszy: +3.
  assert.deepEqual(await beat([0,200],[null,null]),[[[3,1,1],[199,0,1]],[[3,1,1],[-1,0,1]]]);
  // Brak wiersza to 0 punktów, po obu stronach.
  assert.deepEqual(await beat([51,null],[null,-101]),[[[52,1,1],[-1,0,1]],[[0,1,1],[-102,0,1]]]);
  // Wygrywa b: przy przewadze 101 nie dostaje punktów, a jako słabszy dostaje +3.
  assert.deepEqual(await beat([0,101],[101,0],a),[[[-1,0,1],[101,1,1]],[[100,0,1],[3,1,1]]]);
  await send(a,{action:'queue',deckId:deckA},742);await send(b,{action:'queue',deckId:deckB},742);

  // Wyłączenie systemu przerywa trwającą partię bez punktów i wstrzymuje nagrody.
  await pool.query("INSERT INTO card_ranking(kind,period,character_id,points,wins,games,reached_at) VALUES('week','2026-01-12',$1,3,1,1,now())",[a.id]);
  await publishCards({enabled:false});
  await advanceCardGames(pool,at(743));
  assert.equal((await active()).length,0);
  assert.equal(await settleCardRewards(pool,at(744)),0);
 }finally{await pool.end();}
});
