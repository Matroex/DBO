import {boosts} from './dragon-shop.mjs';
import {parseFishEffect} from '../content/fishing-rules.mjs';
import {upgrades,warehouseExtraId,guildBoostId,guildBoost,bootsTravelPct} from './premium-effects.mjs';
import {purpleMoveSpeedPct} from './zen-effects.mjs';
import {transformationForms} from './transformations.mjs';
import {legacyWorldClockRules} from '../../dist/domain/world-clock.js';

const labels={
 xp:'Doświadczenie z potworów',gold:'Złoto z potworów',training:'Wynik treningu',
 mini:'Szansa na Miniaturowe Smocze Kule',drop:'Szansa na zwykły łup',
 attack:'Szybkość ataku',move:'Szybkość ruchu',form:'Statystyki w PvM',
 guild:'Doświadczenie z potworów (gildia)',premium:'Aktywne',commission:'Niższa prowizja na targu'
};
// id efektu z Premium → [nazwa, grafika, etykieta, wartość]
const premium={
 'buty-odrzutowe':['Buty z napędem odrzutowym','items/buty-odrzutowe.png','move',bootsTravelPct],
 'kula-doswiadczenia':['Smocza Kula Doświadczenia','items/kula-doswiadczenia.png','xp',100],
 'smoczy-radar-precyzyjny':['Precyzyjny Smoczy Radar','items/smoczy-radar-precyzyjny.png','drop',100],
 'umowa-handlarza':['Umowa z Handlarzem','items/umowa-handlarza.png','commission',50],
 [guildBoostId]:['Wzmocnienie Gildii','items/wzmocnienie-gildii.png','guild',guildBoost.xp],
 [warehouseExtraId]:['Rozszerzenie magazynu','items/rozszerzenie-magazynu.png','premium',null],
 ...Object.fromEntries(Object.entries(upgrades).map(([key,name])=>[key,[name,'items/'+key+'.png','premium',null]]))
};

export async function timedBonuses(c,id,revision,form){
 // Repeated uses queue adjacent intervals. Only count a chain already in progress.
 const {rows}=await c.query(`
 SELECT e.item_id AS key,d.data->>'name' AS name,e.expiry,NULL::int AS amount
 FROM (SELECT item_id,max(ends_at) AS expiry FROM character_shop_effects
 WHERE character_id=$1 AND ends_at>now() GROUP BY item_id HAVING min(starts_at)<=now()) e
 LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=e.item_id
 UNION ALL
 SELECT color,NULL,expires_at,(SELECT (data->>'greenAttackSpeedPct')::numeric FROM content_definitions
 WHERE revision_id=$2 AND kind='combat_rules' AND definition_id='world_clock')
 FROM character_zen_effects WHERE character_id=$1 AND expires_at>now()
 UNION ALL
 SELECT $3::text,NULL,g.premium_until,NULL FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=$1 AND g.premium_until>now()
`,[id,revision,guildBoostId]);
 const bonuses=[],serverTime=Date.now();
 function add(name,image,key,value,until,effect){
  const expiresAt=new Date(until).getTime();
  if(expiresAt>serverTime)bonuses.push({name,image:'/engine-art/'+image,key,label:labels[key],value,expiresAt,...effect&&{effect}});
 }
 for(const {key,name,expiry,amount} of rows){
  const meal=parseFishEffect(key);
  if(meal){
   const {rows:[item]=[]}=await c.query("SELECT data->>'name' AS name,data->>'image' AS image FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revision,meal.itemId]);
   add(item?.name??meal.itemId,item?.image?.replace(/^assets\//,'')??'items/fasolka-zen-green.png',meal.stat,meal.value,expiry);
  }else if(key==='green')add('Zielona Fasolka Zen','items/fasolka-zen-green.png','attack',Number(amount??legacyWorldClockRules.greenAttackSpeedPct),expiry);
  else if(key==='purple')add('Fioletowa Fasolka Zen','items/fasolka-zen-purple.png','move',purpleMoveSpeedPct,expiry);
  else if(Object.hasOwn(boosts,key)){
   const [,stat,value]=boosts[key];
   add(name,'items/'+key+'.png',stat,value,expiry);
  }else if(Object.hasOwn(premium,key))add(...premium[key],expiry,key);
 }
 if(form){
  // Poziom tylko dla ikony: obiekt przemiany trafia do snapshotu postaci, więc go tam nie dokładamy.
  const {rows:[t]=[]}=await c.query('SELECT level FROM character_techniques WHERE character_id=$1 AND technique_id=$2',[id,form.techniqueId]);
  add(transformationForms.find(f=>f.id===form.formId)?.name??form.formId,'techniques/'+form.formId+'_'+Math.min(5,Math.max(1,t?.level??1))+'.png','form',Math.round((form.statMultiplier-1)*10000)/100,form.activeUntil);
 }
 return {serverTime,bonuses:bonuses.sort((a,b)=>a.expiresAt-b.expiresAt||a.name.localeCompare(b.name,'pl'))};
}
