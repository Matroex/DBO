// [57c] Partie kart na żywo: kolejka, zaproszenia, ruchy, ranking i nagrody. Zasady gry: src/cards/game.mjs.
import {randomInt,randomUUID} from 'node:crypto';
import {publishedCardRules,deckLegal} from '../content/card-rules.mjs';
import {compileCard} from '../cards/abilities.mjs';
import {createGame,act,tick,view,forfeit,deadline} from '../cards/game.mjs';
import {deliverMail} from './mail.mjs';

export const absenceMs=180000,queueStaleMs=15000,inviteMs=120000;
// [57m] Punkty za wygraną maleją z przewagą zwycięzcy przed partią, żeby nie opłacało się ogrywać własnych postaci.
export const lossPoints=-1,winPoints=lead=>lead>100?0:lead>50?1:3;
export const rewards={
 week:{top:[['booster-dbo',3],['booster-dbo',2],['booster-dbo',1]],rest:['karta-dbo',5],minGames:5,label:'tygodnia'},
 month:{top:[['booster-holo-dbo',1],['booster-dbo',10],['booster-dbo',5]],rest:['booster-dbo',1],minGames:20,label:'miesiąca'},
};
const rnd=n=>randomInt(n);
// Początek tygodnia (poniedziałek) albo miesiąca w czasie polskim, dla chwili z parametru $1.
const periodStart=kind=>`date_trunc('${kind}',$1::timestamptz AT TIME ZONE 'Europe/Warsaw')::date`;

async function transaction(pool,run){
 const c=await pool.connect();
 try{await c.query('BEGIN');const result=await run(c);await c.query('COMMIT');return result;}
 catch(e){await c.query('ROLLBACK');throw e;}
 finally{c.release();}
}
async function ownCharacter(c,accountId,characterId){
 const {rows:[row]}=await c.query('SELECT id,name FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL',[characterId,accountId]);
 if(!row)throw Error('not_found');
 return row;
}
// Kopia talii z chwili dołączenia: tylko gotowa (40–50 kart), z kart, które postać ma i które silnik rozumie.
async function playableDeck(c,rules,characterId,deckId){
 const {rows:[deck]}=await c.query('SELECT cards FROM character_card_decks WHERE id=$1 AND character_id=$2',[deckId,characterId]);
 const {rows}=await c.query('SELECT card_id,normal+holo AS n FROM character_cards WHERE character_id=$1',[characterId]);
 const list=new Map(rules.cards.map(card=>[card.id,card]));
 if(!deck||!deckLegal(deck.cards,new Map(rows.filter(r=>list.has(r.card_id)).map(r=>[r.card_id,r.n]))))throw Error('deck_invalid');
 if(!Object.keys(deck.cards).every(id=>compileCard(list.get(id),rules.cards)))throw Error('card_unsupported');
 return deck.cards;
}
const activeGame=async(c,characterId)=>(await c.query("SELECT id FROM card_games WHERE status='active' AND (a_id=$1 OR b_id=$1)",[characterId])).rows[0];
const nextAt=(state,seen)=>new Date(Math.min(deadline(state),Math.min(...seen.map(d=>d.getTime()))+absenceMs));
// Liczba wierszy musi się zgadzać: postać spakowana do skrzyni albo usunięta w trakcie czekania na blokadę nie gra.
async function lockCharacters(c,ids,gone='not_found'){
 const {rowCount}=await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) AND deleted_at IS NULL ORDER BY id FOR NO KEY UPDATE',[ids]);
 if(rowCount!==ids.length)throw Error(gone);
}

// Obie postacie muszą być zablokowane przez wywołującego, żeby nie weszły w dwie partie naraz.
async function startGame(c,rules,players,ranked,now){
 if(await activeGame(c,players[0].id)||await activeGame(c,players[1].id))throw Error('already_playing');
 const used=new Set(players.flatMap(p=>Object.keys(p.deck)));
 // Karta „dwa z efektów…” czyta opis karty źródłowej, więc źródło jedzie z partią.
 const defs=Object.fromEntries(rules.cards.filter(card=>used.has(card.id)||card.text.includes('wybierz jedno: ')).map(card=>[card.id,card]));
 // Holo tylko dla wyglądu stołu [57g]: karta jest Holo, gdy gracz ma choć jedną taką sztukę.
 const {rows:holo}=await c.query('SELECT character_id,card_id FROM character_cards WHERE character_id=ANY($1::uuid[]) AND holo>0',[players.map(p=>p.id)]);
 const state=createGame({players:players.map(p=>({id:p.id,name:p.name,holo:holo.filter(r=>r.character_id===p.id).map(r=>r.card_id),deck:Object.entries(p.deck).flatMap(([id,n])=>Array(n).fill(id))})),defs,rnd,now:now.getTime()});
 await c.query('INSERT INTO card_games(id,a_id,b_id,ranked,state,a_seen,b_seen,next_at,started_at) VALUES($1,$2,$3,$4,$5::jsonb,$6,$6,$7,$6)',
  [randomUUID(),players[0].id,players[1].id,ranked,JSON.stringify(state),now,nextAt(state,[now])]);
 const ids=players.map(p=>p.id);
 await c.query('DELETE FROM card_queue WHERE character_id=ANY($1::uuid[])',[ids]);
 await c.query('DELETE FROM card_invites WHERE from_id=ANY($1::uuid[]) OR to_id=ANY($1::uuid[])',[ids]);
}

async function score(c,row,winner,now){
 if(!row.ranked)return;
 // Stała kolejność zapisu, żeby dwie równoległe partie tych samych graczy się nie zakleszczyły.
 // Zapis blokuje wiersz i oddaje punkty sprzed partii (zwycięzcy dochodzi na razie 0), więc przewaga liczy się z nich.
 const before={week:{},month:{}};
 for(const id of [row.a_id,row.b_id].sort())for(const kind of ['week','month']){
  const won=id===winner,change=won?0:lossPoints;
  const {rows:[saved]}=await c.query(`INSERT INTO card_ranking(kind,period,character_id,points,wins,games,reached_at) VALUES($2,${periodStart(kind)},$3,$4,$5,1,$1)
   ON CONFLICT(kind,period,character_id) DO UPDATE SET points=card_ranking.points+EXCLUDED.points,wins=card_ranking.wins+EXCLUDED.wins,games=card_ranking.games+1,reached_at=EXCLUDED.reached_at
   RETURNING points`,[now,kind,id,change,won?1:0]);
  before[kind][id]=saved.points-change;
 }
 if(!winner)return;
 const loser=winner===row.a_id?row.b_id:row.a_id;
 for(const kind of ['week','month'])await c.query(`UPDATE card_ranking SET points=points+$4 WHERE kind=$2 AND period=${periodStart(kind)} AND character_id=$3`,
  [now,kind,winner,winPoints(before[kind][winner]-before[kind][loser])]);
}
// Zapis partii po zmianie. Partia kończy się tylko raz (wiersz zablokowany i 'active'), więc punkty też.
async function save(c,row,now,changed){
 const {state}=row,finished=state.winner!==null;
 await c.query('UPDATE card_games SET state=$2::jsonb,version=version+$3,a_seen=$4,b_seen=$5,next_at=$6,status=$7,finished_at=$8 WHERE id=$1',
  [row.id,JSON.stringify(state),changed?1:0,row.a_seen,row.b_seen,nextAt(state,[row.a_seen,row.b_seen]),finished?'finished':'active',finished?now:null]);
 if(finished)await score(c,row,[row.a_id,row.b_id][state.winner],now);
 row.version+=changed?1:0;
}
// Najpierw nieobecność (gdy nie ma obu, jest remis), potem upływ czasu. `row` jest zablokowany.
function advance(row,now){
 const absent=[row.a_seen,row.b_seen].flatMap((seen,p)=>now.getTime()-seen.getTime()>=absenceMs?[p]:[]);
 if(absent.length){forfeit(row.state,absent.length>1?null:absent[0],absent.length>1?' nie wracają od 3 minut.':' nie wraca od 3 minut.');return true;}
 return tick(row.state,rnd,now.getTime());
}
export async function advanceCardGames(pool,now=new Date(),onError=error=>{throw error;}){
 const enabled=(await publishedCardRules(pool))?.enabled;
 // Wyłączenie systemu przerywa partie bez wyniku.
 if(!enabled)await pool.query("UPDATE card_games SET status='cancelled',finished_at=$1 WHERE status='active'",[now]);
 await pool.query('DELETE FROM card_queue WHERE seen_at<$1',[new Date(now.getTime()-queueStaleMs)]);
 await pool.query('DELETE FROM card_invites WHERE created_at<$1',[new Date(now.getTime()-inviteMs)]);
 if(!enabled)return;
 const {rows}=await pool.query("SELECT id FROM card_games WHERE status='active' AND next_at<=$1 LIMIT 100",[now]);
 // Jedna zepsuta partia nie zatrzymuje pozostałych.
 for(const {id} of rows)await transaction(pool,async c=>{
  const {rows:[row]}=await c.query("SELECT * FROM card_games WHERE id=$1 AND status='active' FOR UPDATE SKIP LOCKED",[id]);
  if(row)await save(c,row,now,advance(row,now));
 }).catch(onError);
}

// Jedna odpowiedź dla klienta: partia (albo ostatnio zakończona), kolejka i zaproszenia.
async function playView(c,characterId,now){
 const {rows:[row]}=await c.query(`SELECT * FROM card_games WHERE (a_id=$1 AND NOT a_closed OR b_id=$1 AND NOT b_closed)
  AND (status='active' OR status='finished' AND finished_at>$2) ORDER BY started_at DESC LIMIT 1`,[characterId,new Date(now.getTime()-600000)]);
 const {rows:[queued]}=await c.query('SELECT joined_at FROM card_queue WHERE character_id=$1',[characterId]);
 const since=new Date(now.getTime()-inviteMs);
 const {rows:invites}=await c.query('SELECT i.id,ch.name FROM card_invites i JOIN characters ch ON ch.id=i.from_id WHERE i.to_id=$1 AND i.created_at>$2 ORDER BY i.created_at',[characterId,since]);
 const {rows:[sent]}=await c.query('SELECT ch.name FROM card_invites i JOIN characters ch ON ch.id=i.to_id WHERE i.from_id=$1 AND i.created_at>$2',[characterId,since]);
 let game=null;
 if(row){
  const {deadline:until,...shown}=view(row.state,row.a_id===characterId?0:1);
  game={id:row.id,version:row.version,ranked:row.ranked,remainingMs:Math.max(0,until-now.getTime()),...shown};
 }
 return {enabled:true,game,queued:!!queued,queuedMs:queued?Math.max(0,now.getTime()-queued.joined_at.getTime()):0,invites,sent:sent?.name??null};
}

export async function cardPlayView(pool,accountId,characterId,now=new Date()){
 return transaction(pool,async c=>{
  // Identyfikator z bazy: adres przyjmuje też wielkie litery, a porównania z a_id/b_id są tekstowe.
  const {id}=await ownCharacter(c,accountId,characterId);
  if(!(await publishedCardRules(c))?.enabled)return {enabled:false};
  // Odświeżenie widoku to znak obecności.
  await c.query('UPDATE card_queue SET seen_at=$2 WHERE character_id=$1',[id,now]);
  const {rows:[row]}=await c.query("SELECT * FROM card_games WHERE status='active' AND (a_id=$1 OR b_id=$1) FOR UPDATE",[id]);
  if(row){
   const changed=advance(row,now);
   if(row.state.winner===null)row[row.a_id===id?'a_seen':'b_seen']=now;
   await save(c,row,now,changed);
  }
  return playView(c,id,now);
 });
}

// Parowanie po kolei: inaczej dwóch szukających naraz nie widzi się nawzajem, a wzajemne przyjęcia się zakleszczają.
const matchLock=c=>c.query("SELECT pg_advisory_xact_lock(hashtext('card_match'))");

const actions={
 async queue(c,{rules,me,input,now}){
  await matchLock(c);
  await lockCharacters(c,[me.id]);
  if(await activeGame(c,me.id))throw Error('already_playing');
  const deck=await playableDeck(c,rules,me.id,input.deckId);
  // Dwie postacie jednego konta nie grają ze sobą.
  const {rows:[found]}=await c.query(`SELECT q.character_id,q.deck,ch.name FROM card_queue q JOIN characters ch ON ch.id=q.character_id
   WHERE q.seen_at>$2 AND ch.deleted_at IS NULL AND ch.account_id<>(SELECT account_id FROM characters WHERE id=$1) ORDER BY q.joined_at LIMIT 1 FOR UPDATE OF q`,[me.id,new Date(now.getTime()-queueStaleMs)]);
  if(!found){
   await c.query('INSERT INTO card_queue(character_id,deck,joined_at,seen_at) VALUES($1,$2::jsonb,$3,$3) ON CONFLICT(character_id) DO UPDATE SET deck=EXCLUDED.deck,seen_at=EXCLUDED.seen_at',[me.id,JSON.stringify(deck),now]);
   return;
  }
  await lockCharacters(c,[found.character_id]);
  await startGame(c,rules,[{id:found.character_id,name:found.name,deck:found.deck},{...me,deck}],true,now);
 },
 async leaveQueue(c,{me}){await c.query('DELETE FROM card_queue WHERE character_id=$1',[me.id]);},
 async invite(c,{rules,me,input,now}){
  // Jak w queue: zaproszenie też blokuje dwie postacie, bez tego zakleszcza się z parowaniem.
  await matchLock(c);
  const {rows:[target]}=await c.query('SELECT id FROM characters WHERE lower(name)=lower($1) AND deleted_at IS NULL',[input.name]);
  if(!target||target.id===me.id)throw Error('player_not_found');
  // Adresat też zablokowany: inaczej zaproszenie mogłoby powstać po pakowaniu, które je właśnie usunęło.
  await lockCharacters(c,[me.id,target.id],'player_not_found');
  if(await activeGame(c,me.id))throw Error('already_playing');
  const deck=await playableDeck(c,rules,me.id,input.deckId);
  await c.query('DELETE FROM card_queue WHERE character_id=$1',[me.id]);
  await c.query(`INSERT INTO card_invites(from_id,id,to_id,deck,created_at) VALUES($1,$2,$3,$4::jsonb,$5)
   ON CONFLICT(from_id) DO UPDATE SET id=EXCLUDED.id,to_id=EXCLUDED.to_id,deck=EXCLUDED.deck,created_at=EXCLUDED.created_at`,[me.id,randomUUID(),target.id,JSON.stringify(deck),now]);
 },
 async cancelInvite(c,{me}){await c.query('DELETE FROM card_invites WHERE from_id=$1',[me.id]);},
 async decline(c,{me,input}){await c.query('DELETE FROM card_invites WHERE id=$1 AND to_id=$2',[input.inviteId,me.id]);},
 async accept(c,{rules,me,input,now}){
  await matchLock(c);
  const find=async(lock='')=>{
   const {rows:[row]}=await c.query('SELECT i.from_id,i.deck,ch.name FROM card_invites i JOIN characters ch ON ch.id=i.from_id WHERE i.id=$1 AND i.to_id=$2 AND i.created_at>$3 AND ch.deleted_at IS NULL'+lock,[input.inviteId,me.id,new Date(now.getTime()-inviteMs)]);
   if(!row)throw Error('invite_gone');
   return row;
  };
  // Postacie przed zaproszeniem, w tej kolejności blokuje też pakowanie (inaczej zakleszczenie).
  await lockCharacters(c,[me.id,(await find()).from_id],'invite_gone');
  const invite=await find(' FOR UPDATE OF i');
  const deck=await playableDeck(c,rules,me.id,input.deckId);
  await startGame(c,rules,[{id:invite.from_id,name:invite.name,deck:invite.deck},{...me,deck}],false,now);
 },
 async move(c,{me,input,now}){
  const {rows:[row]}=await c.query("SELECT * FROM card_games WHERE id=$1 AND (a_id=$2 OR b_id=$2) AND status='active' FOR UPDATE",[input.gameId,me.id]);
  if(!row)throw Error('game_over');
  const p=row.a_id===me.id?0:1,timedOut=advance(row,now);
  if(row.state.winner===null){
   row[p?'b_seen':'a_seen']=now;
   const before=JSON.stringify(row.state);
   try{act(row.state,p,input.move,rnd,now.getTime());}
   catch(e){
    if(!['invalid_move','mana_short','mana_color','must_attack','game_over'].includes(e.message))throw e;
    // Ruch spóźniony albo niedozwolony przepada, ale upływ czasu zostaje zapisany.
    row.state=JSON.parse(before);
    // Odrzucony atak kończy też celowanie, inaczej strzałka wisi u przeciwnika.
    if(row.state.turn===p)row.state.aim=null;
    await save(c,row,now,timedOut);
    return {rejected:e.message};
   }
  }
  // Celowanie nie podnosi wersji: stół atakującego nie może przez nie zgubić zaznaczenia.
  await save(c,row,now,input.move?.type!=='aim'||timedOut);
 },
 async close(c,{me,input}){
  await c.query("UPDATE card_games SET a_closed=a_closed OR a_id=$2,b_closed=b_closed OR b_id=$2 WHERE id=$1 AND status<>'active' AND (a_id=$2 OR b_id=$2)",[input.gameId,me.id]);
 },
};

export async function playCards(pool,accountId,characterId,input,now=new Date()){
 return transaction(pool,async c=>{
  const me=await ownCharacter(c,accountId,characterId);
  const rules=await publishedCardRules(c);
  if(!rules?.enabled)throw Error('cards_disabled');
  const outcome=await actions[input.action](c,{rules,me,input,now});
  return {...await playView(c,me.id,now),...outcome};
 });
}

// ---------- Ranking i nagrody ----------
// Przy równych punktach: więcej wygranych, potem mniej gier, potem kto wcześniej.
const order='r.points DESC,r.wins DESC,r.games,r.reached_at,r.character_id';
export async function cardRanking(pool,accountId,characterId,now=new Date()){
 return transaction(pool,async c=>{
  const {id}=await ownCharacter(c,accountId,characterId);
  if(!(await publishedCardRules(c))?.enabled)return {enabled:false};
  const result={enabled:true};
  for(const kind of ['week','month']){
   const {rows}=await c.query(`WITH ranked AS (SELECT r.character_id,ch.name,r.points,r.wins,r.games,row_number() OVER (ORDER BY ${order})::int AS place
    FROM card_ranking r JOIN characters ch ON ch.id=r.character_id AND ch.deleted_at IS NULL WHERE r.kind=$2 AND r.period=${periodStart(kind)})
    SELECT place,name,points,wins,games,character_id=$3 AS me FROM ranked WHERE place<=20 OR character_id=$3 ORDER BY place`,[now,kind,id]);
   result[kind]={minGames:rewards[kind].minGames,rows};
  }
  return result;
 });
}
// Rozsyła nagrody za zakończone okresy. Wpis w card_reward_periods i listy powstają razem, więc tylko raz.
export async function settleCardRewards(pool,now=new Date()){
 // Przy wyłączonym systemie nic nie wychodzi; zaległe okresy rozliczą się po włączeniu.
 if(!(await publishedCardRules(pool))?.enabled)return 0;
 let sent=0;
 for(const [kind,plan] of Object.entries(rewards)){
  const {rows}=await pool.query(`SELECT DISTINCT r.period::text AS period FROM card_ranking r WHERE r.kind=$2 AND r.period<${periodStart(kind)}
   AND NOT EXISTS(SELECT 1 FROM card_reward_periods s WHERE s.kind=r.kind AND s.period=r.period) ORDER BY 1`,[now,kind]);
  for(const {period} of rows)sent+=await transaction(pool,async c=>{
   if(!(await c.query('INSERT INTO card_reward_periods(kind,period) VALUES($1,$2) ON CONFLICT DO NOTHING',[kind,period])).rowCount)return 0;
   const {rows:ranked}=await c.query(`SELECT r.character_id,r.games FROM card_ranking r JOIN characters ch ON ch.id=r.character_id AND ch.deleted_at IS NULL
    WHERE r.kind=$1 AND r.period=$2 ORDER BY ${order}`,[kind,period]);
   let letters=0;
   for(const [index,{character_id:recipientId,games}] of ranked.entries()){
    const reward=plan.top[index]??(games>=plan.minGames?plan.rest:null);
    if(!reward)continue;
    const [definitionId,quantity]=reward;
    await deliverMail(c,{recipientId,senderLabel:'Karty DBOIdle',subject:'Nagroda za ranking '+plan.label,
     body:'Miejsce '+(index+1)+' w rankingu kart za okres od '+period+'. Odbierz załącznik.',attachment:/** @type {any} */({definitionId,qualityId:'common',quantity})});
    letters++;
   }
   return letters;
  });
 }
 return sent;
}
export function startCardWorker(pool,{onError}){
 let running=false,pass=0;
 const timer=setInterval(()=>{
  if(running)return;running=true;
  void (async()=>{
   await advanceCardGames(pool,new Date(),onError).catch(onError);
   if(pass++%12===0)await settleCardRewards(pool);
  })().catch(onError).finally(()=>{running=false;});
 },5000);
 timer.unref();
 return ()=>clearInterval(timer);
}
