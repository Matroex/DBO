// Skrzynia Postaci: pakowanie postaci w przedmiot i przenoszenie jej na konto otwierającego.
// Skrzynia trzyma tylko klucz (attributes.characterBox); wszystkie dane zostają przy character_id.
import {randomUUID} from 'node:crypto';
import {once} from '../inventory/usable-items.mjs';
import {nextBagCell,defaultBagCapacity} from '../inventory/repository.mjs';
import {bagOccupancy} from '../client/inventory-view.mjs';
import {publishedRevisionId,revisionItems} from '../content/content-cache.mjs';
import {itemDefinitionView,itemTooltipView,loadItemViewRules} from '../inventory/item-view.mjs';
import {orbView} from '../inventory/ki-orb.mjs';
import {publishedCardRules} from '../content/card-rules.mjs';
import {boxItemId} from './character-box-id.mjs';
import {staffTitles} from './staff-titles.mjs';
import {openPaymentSql} from './payment-pending.mjs';

export {boxItemId};
const roleTitles=['title-tworca',...Object.values(staffTitles).map(t=>t.id)];

// Wszystko, co trzeba zakończyć przed spakowaniem.
const blockers=[
 ['SELECT 1 FROM guild_members WHERE character_id=$1','Opuść gildię.'],
 ["SELECT 1 FROM market_offers WHERE seller_id=$1 AND status='open'",'Wycofaj oferty z targu.'],
 ["SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active' AND ends_at>clock_timestamp() UNION ALL SELECT 1 FROM training_queue WHERE character_id=$1",'Zakończ trening.'],
 ['SELECT 1 FROM fishing_sessions WHERE character_id=$1','Zakończ łowienie i odbierz połów.'],
 ['SELECT 1 FROM character_travel WHERE character_id=$1 AND arrives_at>clock_timestamp()','Zakończ podróż.'],
 ["SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",'Zakończ walkę.'],
 ['SELECT 1 FROM tournament_entrants e JOIN tournaments t ON t.id=e.tournament_id WHERE e.character_id=$1 AND t.finished_at IS NULL','Poczekaj na koniec turnieju, na który postać jest zapisana.'],
 ['SELECT 1 FROM character_mail WHERE recipient_id=$1 AND attachment IS NOT NULL AND claimed_at IS NULL AND expires_at>now()','Odbierz załączniki z poczty.'],
 ['SELECT 1 FROM dragon_balls WHERE holder_id=$1','Postać ma Smocze Kule — wypowiedz życzenie albo poczekaj, aż ktoś je odbierze.'],
 ["SELECT 1 FROM card_games WHERE status='active' AND (a_id=$1 OR b_id=$1)",'Dokończ albo poddaj grę w karty.'],
 ['SELECT 1 FROM card_queue WHERE character_id=$1','Przestań szukać przeciwnika w grze w karty.'],
 [openPaymentSql,'Trwa płatność za Zeni. Poczekaj na jej zakończenie (porzucona wygasa najpóźniej po godzinie).']
];
export async function packBlockers(c,characterId){
 const found=[];
 for(const [sql,text] of blockers)if((await c.query(sql,[characterId])).rowCount)found.push(text);
 return found;
}

// Te same warunki jako kolumny, żeby lista sprawdziła wszystkie postacie jednym zapytaniem.
const blockerColumns=blockers.map(([sql],i)=>'EXISTS('+sql.replaceAll('$1','p.id')+') AS b'+i).join(',');

// Postacie, które można spakować: wszystkie z konta poza używającą skrzyni.
export async function boxCandidates(c,{accountId,characterId}){
 const {rows}=await c.query('SELECT p.id,p.name,p.level,'+blockerColumns+' FROM characters p WHERE p.account_id=$1 AND p.id<>$2 ORDER BY p.slot',[accountId,characterId]);
 return {candidates:rows.map(({id,name,level,...hit})=>({id,name,level,blockers:blockers.filter((_,i)=>hit['b'+i]).map(([,text])=>text)}))};
}

async function boxInBag(c,characterId,itemId){
 const {rows:[item]}=await c.query('SELECT id,quantity,quality_id,attributes FROM inventory_items WHERE id=$1 AND character_id=$2 AND definition_id=$3 AND bag_slot IS NOT NULL FOR UPDATE',[itemId,characterId,boxItemId]);
 if(!item)throw Error('Item not available');
 return item;
}

// Wywołujący ma transakcję z blokadą konta i postaci używającej.
export async function packCharacter(c,{accountId,characterId,itemId,targetId,name,operationId}){
 return once(c,{characterId,operationId,action:'box_pack',target:itemId},async()=>{
  const item=await boxInBag(c,characterId,itemId);
  if(item.attributes.characterBox)throw Error('box_full');
  const {rows:[target]}=await c.query('SELECT name FROM characters WHERE id=$1 AND account_id=$2 AND id<>$3 FOR UPDATE',[targetId,accountId,characterId]);
  if(!target)throw Error('box_character');
  if(target.name!==name)throw Error('box_name_mismatch');
  if((await packBlockers(c,targetId)).length)throw Error('box_blocked');
  const token=randomUUID();
  await c.query('DELETE FROM guild_invites WHERE character_id=$1',[targetId]);
  await c.query('DELETE FROM guild_join_requests WHERE character_id=$1',[targetId]);
  await c.query('DELETE FROM card_invites WHERE from_id=$1 OR to_id=$1',[targetId]);
  // Kupujący nie dostaje korespondencji ani znajomych sprzedającego. Nieodebranego załącznika nie kasujemy nigdy.
  await c.query("DELETE FROM character_mail WHERE recipient_id=$1::uuid AND (attachment IS NULL OR claimed_at IS NOT NULL) OR action->>'type'='friend_invite' AND action->>'fromId'=$1::uuid::text",[targetId]);
  // Wysłane zostają u adresatów, ale bez powiązania, żeby nowy właściciel nie zobaczył ich w wątku.
  await c.query('UPDATE character_mail SET sender_id=NULL WHERE sender_id=$1',[targetId]);
  await c.query('DELETE FROM character_friends WHERE requester_id=$1 OR addressee_id=$1',[targetId]);
  await c.query('UPDATE arena_selections SET opponents=array_remove(opponents,$1::uuid) WHERE $1::uuid=ANY(opponents)',[targetId]);
  await c.query('DELETE FROM character_world_presence WHERE character_id=$1',[targetId]);
  // Tytuły administracji wynikają z roli konta, więc nie jadą w skrzyni.
  await c.query('DELETE FROM character_titles WHERE character_id=$1 AND title_id=ANY($2::text[])',[targetId,roleTitles]);
  await c.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now(),packed_box=$3 WHERE id=$1',[targetId,accountId,token]);
  const attributes=JSON.stringify({characterBox:token});
  if(BigInt(item.quantity)===1n)await c.query('UPDATE inventory_items SET attributes=$2::jsonb WHERE id=$1',[item.id,attributes]);
  else{
   const slot=await nextBagCell(c,{characterId,definitionId:boxItemId,slot:'uzytkowy'});
   await c.query('UPDATE inventory_items SET quantity=quantity-1 WHERE id=$1',[item.id]);
   await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,$2,$3,1,$4,$5::jsonb)',[characterId,boxItemId,item.quality_id,slot,attributes]);
  }
  return {packed:target.name};
 });
}

export async function openCharacterBox(c,{accountId,characterId,itemId,operationId}){
 return once(c,{characterId,operationId,action:'box_open',target:itemId},async()=>{
  const item=await boxInBag(c,characterId,itemId),token=item.attributes.characterBox;
  if(!token)throw Error('box_empty');
  const {rows:[hero]}=await c.query('SELECT id,name FROM characters WHERE packed_box=$1 FOR UPDATE',[token]);
  if(!hero)throw Error('box_empty');
  const {rows:[account]}=await c.query('SELECT character_limit FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
  const {rows}=await c.query('SELECT slot,lower(name)=lower($2) AS same FROM characters WHERE account_id=$1',[accountId,hero.name]);
  if(rows.length>=account.character_limit)throw Error('box_slot_limit');
  if(rows.some(r=>r.same))throw Error('box_name_taken');
  const used=new Set(rows.map(r=>r.slot));
  let slot=0;while(used.has(slot))slot++;
  await c.query('UPDATE characters SET account_id=$2,slot=$3,deleted_at=NULL,deleted_account_id=NULL,packed_box=NULL,last_seen_at=NULL WHERE id=$1',[hero.id,accountId,slot]);
  // Magazyn należy do konta: na nowym trzeba go wykupić od nowa.
  await c.query('UPDATE character_storage SET warehouse=false WHERE character_id=$1',[hero.id]);
  if((await c.query("SELECT 1 FROM account_roles WHERE account_id=$1 AND role='admin'",[accountId])).rowCount)await c.query('SELECT grant_creator_title($1)',[hero.id]);
  await c.query('DELETE FROM inventory_items WHERE id=$1',[item.id]);
  return {opened:hero.name};
 });
}

// Czy postać trzyma zapakowaną skrzynię (usunięcie postaci zniszczyłoby tę w środku).
export async function holdsPackedBox(c,characterId){
 return (await c.query(`SELECT 1 FROM inventory_items WHERE character_id=$1 AND attributes ? 'characterBox'
  UNION ALL SELECT 1 FROM stored_items WHERE character_id=$1 AND attributes ? 'characterBox'
  UNION ALL SELECT 1 FROM market_offers WHERE seller_id=$1 AND status='open' AND attributes ? 'characterBox'
  UNION ALL SELECT 1 FROM character_mail WHERE recipient_id=$1 AND claimed_at IS NULL AND attachment->'attributes' ? 'characterBox' LIMIT 1`,[characterId])).rowCount>0;
}

const itemColumns='id,definition_id,quality_id,upgrade_level,quantity,attributes,equipment_slot,bag_slot,character_id';
// Stała liczba zapytań niezależnie od liczby skrzyń: wszystko zbiorczo po wszystkich zamkniętych postaciach.
async function summaries(c,tokens,viewRules,revisionId){
 const {rows:heroes}=await c.query(`SELECT h.packed_box,h.id,h.name,h.race_id,h.level,coalesce(d.data->>'name',h.race_id) AS race
  FROM characters h LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='race' AND d.definition_id=h.race_id WHERE h.packed_box=ANY($1::uuid[])`,[tokens,revisionId]);
 const found=new Map();
 if(!heroes.length)return found;
 const ids=heroes.map(h=>h.id);
 const byHero=rows=>{
  const map=new Map();
  for(const row of rows)map.get(row.character_id)?.push(row)??map.set(row.character_id,[row]);
  return map;
 };
 const stats=byHero((await c.query('SELECT character_id,stat_id,value::text FROM character_stats WHERE character_id=ANY($1::uuid[])',[ids])).rows);
 const wallets=byHero((await c.query('SELECT character_id,currency_id,balance::text FROM wallets WHERE character_id=ANY($1::uuid[])',[ids])).rows);
 const items=byHero((await c.query('SELECT '+itemColumns+' FROM inventory_items WHERE character_id=ANY($1::uuid[])',[ids])).rows);
 const titles=new Map((await c.query('SELECT character_id,count(*)::int AS n FROM character_titles WHERE character_id=ANY($1::uuid[]) GROUP BY character_id',[ids])).rows.map(r=>[r.character_id,r.n]));
 // Różne karty z katalogu; przy wyłączonym systemie kart dymek o nich milczy.
 const rules=await publishedCardRules(c);
 const owned=rules?.enabled&&new Map((await c.query('SELECT character_id,count(*)::int AS n FROM character_cards WHERE character_id=ANY($1::uuid[]) AND card_id=ANY($2::text[]) GROUP BY character_id',[ids,rules.cards.map(card=>card.id)])).rows.map(r=>[r.character_id,r.n]));
 const definitions=await revisionItems(c,revisionId);
 for(const hero of heroes){
  const own=items.get(hero.id)??[];
  const worn=own.filter(i=>i.equipment_slot!==null).map(({attributes,bag_slot,character_id,...item})=>{
   const d=definitions.get(item.definition_id)??{},row={...item,attributes,quantity:String(item.quantity),definition:itemDefinitionView(d,{name:d.name??item.definition_id},{...item,attributes})};
   const view=d.slot?itemTooltipView(viewRules,row,d):null;if(view)row.view=view;
   return row;
  });
  const bag=own.filter(i=>i.bag_slot!==null).sort((a,b)=>a.bag_slot-b.bag_slot).map(i=>({id:i.id,bag_slot:i.bag_slot,definition:{slot:definitions.get(i.definition_id)?.slot}}));
  const orbs=own.filter(i=>definitions.get(i.definition_id)?.slot==='energia').map(i=>orbView(i,0).level);
  found.set(hero.packed_box,{name:hero.name,race:hero.race,level:hero.level,stats:Object.fromEntries((stats.get(hero.id)??[]).filter(s=>s.stat_id!=='divineKi'||Number(s.value)).map(s=>[s.stat_id,s.value])),
   wallets:Object.fromEntries((wallets.get(hero.id)??[]).map(w=>[w.currency_id,w.balance])),
   worn,bagCells:bagOccupancy(bag,defaultBagCapacity).used.size,bagCapacity:defaultBagCapacity,
   orbLevel:orbs.length?Math.max(...orbs):null,titles:titles.get(hero.id)??0,...owned&&{cards:{total:rules.cards.length,owned:owned.get(hero.id)??0}}});
 }
 return found;
}
const packedImage='assets/items/skrzynia-postaci-zapakowana.png';
// Dokleja opis postaci (i ikonę „zapakowana”) do zapakowanych skrzyń w dowolnej liście przedmiotów (plecak, targ, magazyn).
export async function describeBoxes(c,rows,revisionId,viewRules){
 const boxes=rows.filter(r=>r.definition_id===boxItemId&&r.attributes?.characterBox);
 if(!boxes.length)return rows;
 revisionId??=await publishedRevisionId(c);
 viewRules??=await loadItemViewRules(c,revisionId);
 const found=await summaries(c,[...new Set(boxes.map(r=>r.attributes.characterBox))],viewRules,revisionId);
 for(const row of boxes){const box=found.get(row.attributes.characterBox);if(!box)continue;row.box=box;if(row.definition)row.definition={...row.definition,image:packedImage};}
 return rows;
}
