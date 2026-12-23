import {streak} from './streak.mjs';
import {previewName} from './technique-books.mjs';
import {parseFishEffect} from '../content/fishing-rules.mjs';
import {guildBoostId,guildBoost,queueEffect} from './premium-effects.mjs';
export const titleId='kolekcjoner-gwiazd',shieldId='tarcza-serii';
export const boosts={
 'podreczny-smoczy-radar':[24,'mini',100,'+100% do szansy na Miniaturowe Smocze Kule'],
 'esencja-zenkai':[2,'xp',20,'+20% doświadczenia z potworów'],
 'sakiewka-mr-satana':[2,'gold',25,'+25% złota z potworów'],
 'kadzidlo-mistrza-roshi':[2,'training',10,'+10% do wyniku rozpoczynanych treningów'],
 'wzmocniony-radar':[2,'drop',20,'+20% do szansy na zwykły łup, bez ukrytych nagród']
};
export function shopTooltip(key){
 if(Object.hasOwn(boosts,key))return boosts[key][3]+' przez '+boosts[key][0]+' godz. Kolejne użycie wydłuża czas działania.';
 return ({
  'sakiewka-pylu':'50 żółtych, 40 szarych, 30 zielonych i 20 czarnych pyłów.',
  'zapas-kowala':'Ruda kowalstwa i Przekuwacz.',
  'szkatulka-wojownika':'Torebka Fasolek Senzu, Sakiewka Pyłu i Podręczny Smoczy Radar 24h.',
  'warsztat-bulmy':'Po 4 sztuki Planów wzmocnień, Zwoju Zmiany, Czipu dodania i Czipu aktualizującego.',
  'legendarna-szkatulka':'Po jednej sztuce z 13 ofert sklepu Smoczych Monet. Bez tytułu i tarczy.',
  'kolekcjoner-gwiazd':'Odblokuj i ustaw tytuł, aby zyskać +50% szybkości ruchu.'
 })[key];
}
const regular=[
 ['senzu-bean-bag',1],['sakiewka-pylu',3,'week',3],['zapas-kowala',3,'week',3],
 ['szkatulka-wojownika',30,'week',1],['change-scroll',45,'month',2],['updating-chip',45,'month',2],
 ['smocze-zyczenie',20,'month',1],['warsztat-bulmy',129,'month',1],
 ['podreczny-smoczy-radar',25],['esencja-zenkai',15],['sakiewka-mr-satana',15],
 ['kadzidlo-mistrza-roshi',30],['wzmocniony-radar',35]
];
const pack=entries=>entries.map(([itemId,quantity=1])=>({itemId,quantity}));
export const packs={
 'sakiewka-pylu':pack([['dragon-ball-dust',50],['dragon-ball-dust-common',40],['dragon-ball-dust-rare',30],['dragon-ball-dust-epic',20]]),
 'zapas-kowala':pack([['smith-ore'],['upgrade-reforger']]),
 'szkatulka-wojownika':pack([['senzu-bean-bag'],['sakiewka-pylu'],['podreczny-smoczy-radar']]),
 'warsztat-bulmy':pack(['reinforcement-plans','change-scroll','addition-chip','updating-chip'].map(id=>[id,4])),
 'legendarna-szkatulka':pack(regular.map(([id])=>[id]))
};
export async function shopState(c,id,day,rules){
 const state=await streak(c,id,day);
 const {rows}=await c.query(`SELECT target,count(*)::int AS total,
 count(*) FILTER(WHERE created_at>=date_trunc('week',$2::date::timestamp) AT TIME ZONE 'Europe/Warsaw')::int AS week,
 count(*) FILTER(WHERE created_at>=date_trunc('month',$2::date::timestamp) AT TIME ZONE 'Europe/Warsaw')::int AS month
 FROM character_item_operation_receipts WHERE character_id=$1 AND action='shop_buy' AND target LIKE 'dragon:%' GROUP BY target`,[id,day]);
 const owned=(await c.query('SELECT 1 FROM character_titles WHERE character_id=$1 AND title_id=$2 UNION ALL SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,titleId])).rowCount>0;
 const {rows:items}=await c.query(`SELECT definition_id,data->>'name' AS name,data->>'image' AS image FROM content_definitions d JOIN content_revisions r ON d.revision_id=r.id WHERE r.status='published' AND kind='item' AND definition_id=ANY($1::text[])`,
 [[...regular.map(([k])=>k),...Object.keys(packs),shieldId,titleId,...Object.values({...rules.containers,...packs}).flat().map(x=>x.itemId)]]);
 const defs=new Map(items.map(d=>[d.definition_id,d]));
 const offers=[...regular,['legendarna-szkatulka',349,'week',1],[shieldId,10,'stock',2],[titleId,90,'total',1]].map(([key,price,period,limit])=>{
  const used=period==='stock'?state.shields:key===titleId&&owned?1:rows.find(r=>r.target==='dragon:'+key)?.[period]??0;
  const contents=packs[key]??rules.containers[key]??[];
  const open=key==='senzu-bean-bag'?'Otwórz torebkę w ekwipunku, aby otrzymać fasolki.':'Otwórz w ekwipunku, aby otrzymać zawartość.';
  const description=key==='smocze-zyczenie'?'Przeciągnij na przedmiot PvP, aby ochronić go przed spaleniem podczas ulepszania.':key==='sakiewka-pylu'?shopTooltip(key):boosts[key]?boosts[key][3]+' · '+boosts[key][0]+' godz.':key===titleId?'Odblokuj w plecaku. Ustawiony tytuł daje +50% szybkości ruchu.':key===shieldId?'Automatycznie chroni serię przez jeden opuszczony dzień.':contents.length?open:'';
  return {key,name:defs.get(key)?.name??key,image:defs.get(key)?.image??(key==='smocze-zyczenie'?'assets/items/smocze-zyczenie.png':null),price:key==='senzu-bean-bag'?rules.shop.price:price,period,limit,remaining:limit?Math.max(0,limit-used):null,description,contents:contents.map(x=>({name:previewName(x.itemId,defs.get(x.itemId)?.name??x.itemId),image:defs.get(x.itemId)?.image??null,quantity:x.quantity})),available:defs.has(key)&&contents.every(x=>defs.has(x.itemId))};
 });
 const effects=await loadEffects(c,id);
 return {offers,streak:state,effects:effects.filter(e=>Object.hasOwn(boosts,e.item_id)).map(e=>({name:defs.get(e.item_id)?.name,end:e.ends_at}))};
}
export async function activate(c,id,key){
 return {end:(await queueEffect(c,id,key,boosts[key][0])).toISOString()};
}
// Także wzmocnienie gildii kupione w Sklepie Premium: działa jak efekt każdego członka.
export async function loadEffects(c,id,at=null){
 return (await c.query(`SELECT item_id,starts_at,ends_at FROM character_shop_effects WHERE character_id=$1 AND ends_at>COALESCE($2::timestamptz,now())
 UNION ALL SELECT $3::text,g.premium_from,g.premium_until FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1 AND g.premium_until>COALESCE($2::timestamptz,now())`,[id,at==null?null:new Date(at),guildBoostId])).rows;
}
export function effectsAt(rows,at){
 const t=new Date(at).getTime(),out={mini:0,drop:0,xp:0,gold:0,training:0,premiumXp:0,premiumDrop:0,guildXp:0,guildGold:0,guildPointsPct:0};
 for(const r of rows)if(new Date(r.starts_at)<=t&&t<new Date(r.ends_at)){
  const meal=parseFishEffect(r.item_id);
  if(meal)out[meal.stat]+=meal.value;
  else if(Object.hasOwn(boosts,r.item_id)){const [,key,value]=boosts[r.item_id];out[key]+=value;}
  else if(r.item_id==='kula-doswiadczenia')out.premiumXp=100;
  else if(r.item_id==='smoczy-radar-precyzyjny')out.premiumDrop=100;
  else if(r.item_id===guildBoostId){out.guildXp=guildBoost.xp;out.guildGold=guildBoost.gold;out.guildPointsPct=guildBoost.guildPointsPct;}
 }
 return out;
}
