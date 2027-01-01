// Sklep Premium za Zeni: oferta, ceny i zakup. Ceny liczy serwer; zakup płaci Zeni postaci.
import {changeWallet} from '../economy/wallet.mjs';
import {once,add,operationPattern} from '../inventory/usable-items.mjs';
import {npcHandler,published} from './shop.mjs';
import {boxItemId} from './character-box-id.mjs';
import {itemDays,timedItem,upgrades,guildBoostId,warehouseExtraId,queueEffect} from './premium-effects.mjs';

export const zeniPerItem={'reinforcement-plans':35,'change-scroll':29,'smocze-zyczenie':129,'magiczna-fasolka':5,
 'punkty-transmisji':5,'lost-enhancement-scroll':150,'lost-change-stone':75};
export const zeniPerWeek={'rozszerzenie-magazynu':45,'buty-odrzutowe':75,'kula-doswiadczenia':75,
 'smoczy-radar-precyzyjny':75,'umowa-handlarza':75};
export const singles={'skrzynia-postaci':999,'wzmocnienie-gildii':75,'mroczna-chmurka':400,'strona-kapsuly':150};
export const upgradeDays={1:1,3:3,7:5,14:10,30:15,90:45};
export const upgradeLimitDays=90,allUpgradesId='wszystkie-ulepszenia';
export const starterId='pakiet-startowy',starterPrice=200,starterOriginalPrice=1000;
export const starterContents=[['kula-doswiadczenia',1],['smoczy-radar-precyzyjny',1],['buty-odrzutowe',1],['smocze-zyczenie',5],
 ['warsztat-bulmy',1],['senzu-bean-bag',1],['mroczna-chmurka',1],['fragmenty-chmurki',1]];

export const quantityOptions=price=>[[1,0],[5,10],[10,15]].map(([count,discount])=>({id:count,discount,
 original:price*count,price:Math.ceil(price*count*(100-discount)/100)}));
export const dayOptions=price=>itemDays.map((days,i)=>({id:days,price:price*(i+1),original:price*(i+1),discount:0}));
export const upgradeOptions=all=>Object.entries(upgradeDays).map(([days,price])=>{
 const original=price*(all?Object.keys(upgrades).length:1);
 return {id:Number(days),original,price:all?Math.ceil(original*80/100):price,discount:all?20:0};
});

const texts={
 'skrzynia-postaci':['Skrzynia Postaci','Zapakuj inną postać z konta i przenieś ją albo sprzedaj na targu.'],
 'punkty-transmisji':['Punkty Błyskawicznej Transmisji','Jeden teleport to jeden punkt. Liczbę zobaczysz po poznaniu techniki.'],
 'rozszerzenie-magazynu':['Rozszerzenie magazynu','Zakładki V i VI w magazynie Bulmy. Po czasie są zablokowane.'],
 'wzmocnienie-gildii':['Wzmocnienie Gildii','Dla całej gildii przez 3 godziny (maks. 24): +50% doświadczenia, +10% złota, +100% punktów gildyjnych z potworów.'],
 'mroczna-chmurka':['Mroczna Chmurka','Odblokowuje Szybką podróż.'],
 'strona-kapsuly':['Rozszerzenie Kapsuły CC','Kolejna strona 60 slotów w Twojej kapsule, na stałe. Maksymalnie 5.']
};
const images=Object.fromEntries([...Object.keys(zeniPerWeek),guildBoostId,'strona-kapsuly','magiczna-fasolka',
 'punkty-transmisji',...Object.keys(upgrades)].map(key=>[key,'assets/items/'+key+'.png']));
images[boxItemId]='assets/items/skrzynia-postaci-pusta.png';
images[allUpgradesId]='assets/items/smocza-kula-4.png';
images[starterId]='assets/items/turniej-skrzynka-duza.png';
const order=['reinforcement-plans','change-scroll','smocze-zyczenie','rozszerzenie-magazynu','buty-odrzutowe','kula-doswiadczenia',
 'wzmocnienie-gildii','smoczy-radar-precyzyjny','umowa-handlarza','magiczna-fasolka','punkty-transmisji','mroczna-chmurka',
 'lost-enhancement-scroll','lost-change-stone','strona-kapsuly',boxItemId];

async function definitions(c,ids){
 return new Map((await c.query(published+"d.kind='item' AND d.definition_id=ANY($1::text[])",[ids])).rows.map(r=>[r.definition_id,r.data]));
}
const bought=async(c,id,target)=>(await c.query("SELECT 1 FROM character_item_operation_receipts WHERE character_id=$1 AND action='premium_buy' AND target=$2 LIMIT 1",[id,target])).rowCount>0;
const owns=async(c,id,definitionId)=>(await c.query('SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=$2 LIMIT 1',[id,definitionId])).rowCount>0;
// Końce kolejek efektów, jednym zapytaniem dla wszystkich kluczy.
const effectEnds=async(c,id,keys)=>new Map((await c.query('SELECT item_id,max(ends_at) AS until FROM character_shop_effects WHERE character_id=$1 AND item_id=ANY($2::text[]) AND ends_at>now() GROUP BY item_id',[id,keys])).rows.map(r=>[r.item_id,r.until]));
const remaining=async(c,id,key)=>(await effectEnds(c,id,[key])).get(key)??null;

// Oferty z cenami i blokadami: tyle zakup czyta przed płatnością.
async function catalog(c,characterId){
 const ids=[...order,...starterContents.map(([id])=>id),...Object.keys(zeniPerWeek).flatMap(k=>[k+'-14',k+'-30'])];
 const defs=await definitions(c,ids);
 const {rows:[storage]}=await c.query('SELECT warehouse,capsule_level,capsule_pages FROM character_storage WHERE character_id=$1',[characterId]);
 const {rows:[guild]}=await c.query('SELECT g.premium_until FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1',[characterId]);
 const hasCloud=await owns(c,characterId,'mroczna-chmurka');
 const blocked=key=>key==='wzmocnienie-gildii'&&!guild?'Musisz należeć do gildii.'
  :key==='mroczna-chmurka'&&hasCloud?'Masz już Mroczną Chmurkę.'
  :key==='strona-kapsuly'&&storage?.capsule_level==null?'Najpierw zdobądź Kapsułę CC u Bulmy.'
  :key==='strona-kapsuly'&&storage.capsule_pages>=5?'Masz już wszystkie strony.':null;
 const offers=[];
 for(const key of order){
  const def=defs.get(key);
  // Przedmiot z jeszcze nieopublikowaną definicją (np. Zagubiony Zwój) nie wchodzi do oferty.
  if(!texts[key]&&!def&&!timedItem(key))continue;
  if(key==='mroczna-chmurka'&&!def)continue;
  const options=Object.hasOwn(zeniPerItem,key)?quantityOptions(zeniPerItem[key])
   :Object.hasOwn(zeniPerWeek,key)?dayOptions(zeniPerWeek[key])
   :[{id:1,price:singles[key],original:singles[key],discount:0}];
  offers.push({key,kind:Object.hasOwn(zeniPerItem,key)?'count':Object.hasOwn(zeniPerWeek,key)?'days':'single',
   name:texts[key]?.[0]??def.name.replace(/ \(7 dni\)$/,''),description:texts[key]?.[1]??def.description??'',
   image:images[key]??def?.image??null,options,blocked:blocked(key)});
 }
 return {defs,guild,offers};
}
const allOffer=()=>({key:allUpgradesId,image:images[allUpgradesId],options:upgradeOptions(true)});

export async function premiumState(c,characterId){
 const {defs,guild,offers}=await catalog(c,characterId);
 const {rows:[wallet]}=await c.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[characterId]);
 const ends=await effectEnds(c,characterId,[warehouseExtraId,...Object.keys(upgrades)]);
 const guildUntil=guild?.premium_until>new Date()?guild.premium_until:null;
 const {rows:history}=await c.query("SELECT result,created_at FROM character_item_operation_receipts WHERE character_id=$1 AND action='premium_buy' ORDER BY created_at DESC LIMIT 100",[characterId]);
 return {zeni:String(wallet?.balance??0),
  offers:offers.map(o=>({...o,until:o.key===warehouseExtraId?ends.get(o.key)??null:o.key===guildBoostId?guildUntil:null})),
  upgrades:Object.entries(upgrades).map(([key,name])=>({key,name,image:images[key],until:ends.get(key)??null,options:upgradeOptions(false)})),
  all:allOffer(),
  starter:{key:starterId,image:images[starterId],price:starterPrice,original:starterOriginalPrice,bought:await bought(c,characterId,'premium:'+starterId),
   contents:starterContents.map(([id,quantity])=>({name:defs.get(id)?.name??id,quantity}))},
  history:history.map(r=>({name:r.result.name,price:r.result.price,at:r.created_at}))};
}

// Kupowana pozycja: pakiet i ulepszenia mają stałe ceny, reszta pochodzi z oferty.
async function findOffer(c,characterId,key){
 if(key===starterId)return {key,options:[{id:1,price:starterPrice}]};
 if(key===allUpgradesId)return allOffer();
 if(Object.hasOwn(upgrades,key))return {key,options:upgradeOptions(false)};
 return (await catalog(c,characterId)).offers.find(o=>o.key===key);
}

// Przedłuża ulepszenie; łącznie najwyżej 90 dni w przód.
async function extendUpgrade(c,characterId,key,days){
 const until=await remaining(c,characterId,key);
 if((until?until-Date.now():0)+days*86400000>upgradeLimitDays*86400000)throw Error('premium_limit');
 await queueEffect(c,characterId,key,days*24);
}

async function grant(c,characterId,definitionId,quantity,bound=true){
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 await add(c,characterId,revision.id,definitionId,quantity,null,bound);
}

// Wykonuje zakup i zwraca jego nazwę do historii. Cena sprawdzona przed wywołaniem.
async function deliver(c,characterId,offer,option){
 const {key}=offer;
 if(key===starterId){
  if(await bought(c,characterId,'premium:'+starterId))throw Error('premium_owned');
  for(const [id,quantity] of starterContents)if(id!=='mroczna-chmurka'||!await owns(c,characterId,id))await grant(c,characterId,id,quantity);
  return 'Pakiet Startowy';
 }
 if(key===allUpgradesId){
  for(const id of Object.keys(upgrades))await extendUpgrade(c,characterId,id,option);
  return 'Wszystkie ulepszenia ('+option+' dni)';
 }
 if(Object.hasOwn(upgrades,key)){await extendUpgrade(c,characterId,key,option);return upgrades[key]+' ('+option+' dni)';}
 if(offer.blocked)throw Error(offer.key==='mroczna-chmurka'?'premium_owned':'premium_unavailable');
 if(key===warehouseExtraId){await queueEffect(c,characterId,key,option*24);return offer.name+' ('+option+' dni)';}
 if(key===guildBoostId){
  // Blokada wiersza gildii: dwóch członków kupujących naraz nie przekroczy 24 h.
  const done=await c.query(`UPDATE guilds g SET
    premium_from=CASE WHEN g.premium_until>now() THEN g.premium_from ELSE now() END,
    premium_until=greatest(g.premium_until,now())+interval '3 hours'
    FROM guild_members m WHERE m.character_id=$1 AND g.id=m.guild_id AND greatest(g.premium_until,now())+interval '3 hours'<=now()+interval '24 hours'`,[characterId]);
  if(!done.rowCount)throw Error('premium_limit');
  return offer.name;
 }
 if(key==='punkty-transmisji'){
  await c.query('UPDATE characters SET transmission_points=transmission_points+$2 WHERE id=$1',[characterId,option]);
  return offer.name+' ×'+option;
 }
 if(key==='strona-kapsuly'){
  const done=await c.query('UPDATE character_storage SET capsule_pages=capsule_pages+1 WHERE character_id=$1 AND capsule_level IS NOT NULL AND capsule_pages<5',[characterId]);
  if(!done.rowCount)throw Error('premium_unavailable');
  return offer.name;
 }
 if(offer.kind==='days'){await grant(c,characterId,option===7?key:key+'-'+option,1);return offer.name+' ('+option+' dni)';}
 const quantity=key==='mroczna-chmurka'?1:option;
 // Skrzynia ma być handlowa, więc jako jedyna nie jest przypisana do postaci.
 await grant(c,characterId,key,quantity,key!==boxItemId);
 return offer.name+(quantity>1?' ×'+quantity:'');
}

export class PremiumShopService{
 constructor(pool){this.pool=pool;}
 async locked(accountId,characterId,fn){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!own.rowCount)throw Error('not_found');
   const result=await fn(c);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 read(accountId,characterId){return this.locked(accountId,characterId,c=>premiumState(c,characterId));}
 buy(accountId,characterId,_,{operationId,key,option,expectedPrice}){
  return this.locked(accountId,characterId,async c=>{
   await once(c,{characterId,operationId,action:'premium_buy',target:'premium:'+key},async()=>{
    const offer=await findOffer(c,characterId,key);
    const chosen=offer?.options.find(o=>o.id===option);
    if(!chosen)throw Error('premium_unavailable');
    if(chosen.price!==expectedPrice)throw Error('price_changed');
    await changeWallet(c,{characterId,currencyId:'zeni',delta:-BigInt(chosen.price),operationId,reason:'premium:'+key});
    return {name:await deliver(c,characterId,offer,option),price:chosen.price};
   });
   return premiumState(c,characterId);
  });
 }
}

export function parsePremium(_,input){
 return input&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).length===4
  &&typeof input.operationId==='string'&&operationPattern.test(input.operationId)
  &&typeof input.key==='string'&&/^[a-z0-9-]{1,64}$/.test(input.key)
  &&Number.isSafeInteger(input.option)&&input.option>=1&&input.option<=90
  &&Number.isSafeInteger(input.expectedPrice)&&input.expectedPrice>=1?input:null;
}
// Ścieżka /premium/own, żeby użyć tej samej obsługi co rozmowy z NPC.
export const premiumHandler=(auth,service)=>npcHandler(auth,service,{segment:'premium',actions:['buy'],parse:parsePremium});
