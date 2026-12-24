// Album kart i Pył kart [57a]. Funkcje `addCards`/`takeCards` wymagają otwartej transakcji i zablokowanej postaci.
import {publishedCardRules} from '../content/card-rules.mjs';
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
// W albumie zawsze zostaje co najmniej jedna sztuka zdobytej karty.
// Na targ idą tylko kopie nieprzypisane; niszczenie zużywa najpierw przypisane.
export async function takeCards(c,characterId,cardId,holo,quantity,{trade=false}={}){
 const col=column(holo);
 const {rowCount}=await c.query(`UPDATE character_cards SET ${col}=${col}-$3${trade?'':`,bound_${col}=GREATEST(bound_${col}-$3,0)`}
  WHERE character_id=$1 AND card_id=$2 AND ${col}${trade?`-bound_${col}`:''}>=$3 AND normal+holo>$3`,[characterId,cardId,quantity]);
 if(!rowCount)throw Error('card_unavailable');
}

export async function cardsView(c,accountId,characterId){
 if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
 const rules=await publishedCardRules(c);
 if(!rules?.enabled)return {enabled:false};
 const {rows}=await c.query('SELECT card_id,normal,holo,bound_normal,bound_holo FROM character_cards WHERE character_id=$1',[characterId]);
 const {rows:[wallet]}=await c.query('SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id=$2',[characterId,dustCurrency]);
 const owned=new Map(rows.map(r=>[r.card_id,r]));
 return {enabled:true,dust:wallet?.balance??'0',dustValues:rules.dust,holoMultiplier:rules.holoMultiplier,
  cards:rules.cards.map(card=>({...card,normal:owned.get(card.id)?.normal??0,holo:owned.get(card.id)?.holo??0,boundNormal:owned.get(card.id)?.bound_normal??0,boundHolo:owned.get(card.id)?.bound_holo??0}))};
}

// action: 'holo' (ulepsza jedną zwykłą sztukę) albo 'destroy' (niszczy nadmiar za Pył).
export async function changeCards(c,accountId,characterId,{action,cardId,holo=false,quantity=1,operationId}){
 if(!(await c.query('SELECT 1 FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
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
