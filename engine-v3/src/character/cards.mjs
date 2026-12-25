// Album kart i Pył kart [57a]. Funkcje `addCards`/`takeCards` wymagają otwartej transakcji i zablokowanej postaci.
import {randomUUID} from 'node:crypto';
import {publishedCardRules,deckLegal,starterDeck,raceColors,deckMin,deckMax,copyLimit,deckLimit} from '../content/card-rules.mjs';
import {changeWallet} from '../economy/wallet.mjs';
import {once} from '../inventory/usable-items.mjs';

export const dustCurrency='card_dust';
const column=holo=>holo?'holo':'normal';
export {publishedCardRules};

export const addCards=(c,characterId,cardId,holo,quantity=1,bound=false)=>{
 const col=column(holo);
 return c.query(`INSERT INTO character_cards(character_id,card_id,${col},bound_${col}) VALUES($1,$2,$3,$4)
  ON CONFLICT(character_id,card_id) DO UPDATE SET ${col}=character_cards.${col}+EXCLUDED.${col},bound_${col}=character_cards.bound_${col}+EXCLUDED.bound_${col}`,[characterId,cardId,quantity,bound?quantity:0]);
};
// W albumie zawsze zostaje co najmniej jedna sztuka zdobytej karty i wszystkie sztuki z talii startowej.
// Na targ idą tylko kopie nieprzypisane ponad liczbę z talii startowej; niszczenie zużywa najpierw przypisane.
export async function takeCards(c,characterId,cardId,holo,quantity,{trade=false}={}){
 const col=column(holo);
 const {rowCount}=await c.query(`UPDATE character_cards SET ${col}=${col}-$3${trade?'':`,bound_${col}=GREATEST(bound_${col}-$3,0)`}
  WHERE character_id=$1 AND card_id=$2 AND ${col}${trade?`-bound_${col}`:''}>=$3 AND normal+holo-$3>=GREATEST(starter,1)${trade?' AND normal+holo-bound_normal-bound_holo-$3>=starter':''}`,[characterId,cardId,quantity]);
 if(!rowCount)throw Error('card_unavailable');
}

const ownCharacter=async(c,accountId,characterId,lock='')=>{
 const {rows:[row]}=await c.query('SELECT race_id FROM characters WHERE id=$1 AND account_id=$2'+lock,[characterId,accountId]);
 if(!row)throw Error('not_found');
 return row;
};

export async function cardsView(c,accountId,characterId){
 const {race_id:race}=await ownCharacter(c,accountId,characterId);
 const rules=await publishedCardRules(c);
 if(!rules?.enabled)return {enabled:false};
 const {rows}=await c.query('SELECT card_id,normal,holo,bound_normal,bound_holo,starter FROM character_cards WHERE character_id=$1',[characterId]);
 const {rows:[wallet]}=await c.query('SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id=$2',[characterId,dustCurrency]);
 const owned=new Map(rows.map(r=>[r.card_id,r]));
 const known=new Set(rules.cards.map(card=>card.id));
 const count=new Map(rows.filter(r=>known.has(r.card_id)).map(r=>[r.card_id,r.normal+r.holo]));
 const {rows:decks}=await c.query('SELECT id,name,cards FROM character_card_decks WHERE character_id=$1 ORDER BY created_at,id',[characterId]);
 const color=raceColors[race]??null;
 return {enabled:true,deckMin,deckMax,copyLimit,deckLimit,decks:decks.map(d=>({...d,legal:deckLegal(d.cards,count)})),
  starter:{color,claimed:rows.some(r=>r.starter>0),available:!!starterDeck(rules,color)},dust:wallet?.balance??'0',dustValues:rules.dust,holoMultiplier:rules.holoMultiplier,
  cards:rules.cards.map(card=>({...card,normal:owned.get(card.id)?.normal??0,holo:owned.get(card.id)?.holo??0,boundNormal:owned.get(card.id)?.bound_normal??0,boundHolo:owned.get(card.id)?.bound_holo??0,starter:owned.get(card.id)?.starter??0}))};
}

// Zablokowana postać szereguje równoległe żądania: talia startowa i limit talii liczą się raz.
async function changeDecks(c,accountId,characterId,{action,deckId,name,cards}){
 const {race_id:race}=await ownCharacter(c,accountId,characterId,' FOR NO KEY UPDATE');
 const rules=await publishedCardRules(c);
 if(!rules?.enabled)throw Error('cards_disabled');
 const insert=(id,title,deck)=>c.query(`INSERT INTO character_card_decks(id,character_id,name,cards) VALUES($1,$2,$3,$4::jsonb)
  ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,cards=EXCLUDED.cards WHERE character_card_decks.character_id=EXCLUDED.character_id`,[id,characterId,title,JSON.stringify(deck)]);
 if(action==='starter'){
  // Sztuk startowych nie da się usunąć, więc ich obecność oznacza, że talia została już odebrana.
  if((await c.query('SELECT 1 FROM character_cards WHERE character_id=$1 AND starter>0 LIMIT 1',[characterId])).rowCount)throw Error('starter_claimed');
  if((await c.query('SELECT count(*)::int AS n FROM character_card_decks WHERE character_id=$1',[characterId])).rows[0].n>=deckLimit)throw Error('deck_limit');
  const deck=starterDeck(rules,raceColors[race]);
  if(!deck)throw Error('starter_unavailable');
  for(const [cardId,quantity] of Object.entries(deck))
   await c.query(`INSERT INTO character_cards(character_id,card_id,normal,starter) VALUES($1,$2,$3,$3)
    ON CONFLICT(character_id,card_id) DO UPDATE SET normal=character_cards.normal+EXCLUDED.normal,starter=EXCLUDED.starter`,[characterId,cardId,quantity]);
  await insert(randomUUID(),'Talia startowa',deck);
 }else if(action==='deleteDeck'){
  await c.query('DELETE FROM character_card_decks WHERE id=$1 AND character_id=$2',[deckId,characterId]);
 }else{
  // Zapis niepełnej talii jest dozwolony; do gry nadaje się dopiero od 40 kart (`legal`).
  const {rows}=await c.query('SELECT card_id,normal+holo AS n FROM character_cards WHERE character_id=$1',[characterId]);
  const owned=new Map(rows.map(r=>[r.card_id,r.n])),entries=Object.entries(cards);
  if(entries.reduce((sum,[,n])=>sum+n,0)>deckMax||!entries.every(([id,n])=>n<=copyLimit&&n<=(owned.get(id)??0)&&rules.cards.some(x=>x.id===id)))throw Error('deck_invalid');
  const {rows:decks}=await c.query('SELECT id FROM character_card_decks WHERE character_id=$1',[characterId]);
  if(decks.length>=deckLimit&&!decks.some(d=>d.id===deckId))throw Error('deck_limit');
  if(!(await insert(deckId,name,cards)).rowCount)throw Error('not_found');
 }
 return {};
}

// Niszczy wszystko ponad `copyLimit` kopii każdej karty: najpierw zwykłe, Holo tylko gdy zwykłych nie starczy.
// Liczba z talii startowej nie przekracza limitu, więc zostaje w albumie.
async function destroyExcess(c,characterId,operationId){
 return once(c,{characterId,operationId,action:'card_destroy',target:'excess'},async()=>{
  const rules=await publishedCardRules(c);
  if(!rules?.enabled)throw Error('cards_disabled');
  const rarity=new Map(rules.cards.map(card=>[card.id,card.rarity]));
  const {rows}=await c.query('SELECT card_id,normal,holo FROM character_cards WHERE character_id=$1 AND normal+holo>$2',[characterId,copyLimit]);
  let destroyed=0,delta=0n;
  // Karta zdjęta z listy nie ma wartości w Pyle, więc zostaje.
  for(const row of rows.filter(r=>rarity.has(r.card_id))){
   const extra=row.normal+row.holo-copyLimit,normal=Math.min(extra,row.normal);
   if(normal)await takeCards(c,characterId,row.card_id,false,normal);
   if(extra>normal)await takeCards(c,characterId,row.card_id,true,extra-normal);
   destroyed+=extra;delta+=BigInt(rules.dust[rarity.get(row.card_id)])*BigInt(extra);
  }
  if(delta)await changeWallet(c,{characterId,currencyId:dustCurrency,delta,operationId,reason:'card_destroy:excess'});
  return {destroyed};
 });
}

// action: 'holo' (ulepsza jedną zwykłą sztukę), 'destroy' (niszczy wybrane sztuki za Pył) albo 'destroyExcess'.
export async function changeCards(c,accountId,characterId,input){
 const {action,cardId,holo=false,quantity=1,operationId}=input;
 if(['starter','saveDeck','deleteDeck'].includes(action))return changeDecks(c,accountId,characterId,input);
 await ownCharacter(c,accountId,characterId);
 if(action==='destroyExcess')return destroyExcess(c,characterId,operationId);
 const target=cardId+':'+(holo?'holo':'normal')+':'+quantity;
 return once(c,{characterId,operationId,action:'card_'+action,target},async()=>{
  const rules=await publishedCardRules(c);
  if(!rules?.enabled)throw Error('cards_disabled');
  const card=rules.cards.find(x=>x.id===cardId);
  if(!card)throw Error('card_unavailable');
  let delta;
  if(action==='holo'){
   const {rowCount}=await c.query('UPDATE character_cards SET normal=normal-1,holo=holo+1,bound_normal=bound_normal-(bound_normal>0)::int,bound_holo=bound_holo+(bound_normal>0)::int WHERE character_id=$1 AND card_id=$2 AND normal>=1',[characterId,cardId]);
   if(!rowCount)throw Error('card_unavailable');
   delta=-BigInt(rules.dust[card.rarity])*BigInt(rules.holoMultiplier);
  }else{
   await takeCards(c,characterId,cardId,holo,quantity);
   delta=BigInt(rules.dust[card.rarity])*BigInt(quantity);
  }
  const {balance}=await changeWallet(c,{characterId,currencyId:dustCurrency,delta,operationId,reason:'card_'+action+':'+cardId});
  return {dust:balance};
 });
}
