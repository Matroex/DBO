import {boosts} from './dragon-shop.mjs';
import {purpleMoveSpeedPct} from './zen-effects.mjs';
import {transformationForms} from './transformations.mjs';
import {legacyWorldClockRules} from '../../dist/domain/world-clock.js';

const labels={
 xp:'Doświadczenie z potworów',gold:'Złoto z potworów',training:'Wynik treningu',
 mini:'Szansa na Miniaturowe Smocze Kule',drop:'Szansa na zwykły łup',
 attack:'Szybkość ataku',move:'Szybkość ruchu',form:'Statystyki w PvM'
};

export async function timedBonuses(c,id,revision,form){
 // Repeated uses queue adjacent intervals. Only count a chain already in progress.
 const {rows}=await c.query(`
 SELECT e.item_id AS key,d.data->>'name' AS name,e.expiry,NULL::int AS amount
 FROM (SELECT item_id,max(ends_at) AS expiry FROM character_shop_effects
 WHERE character_id=$1 AND ends_at>now() GROUP BY item_id HAVING min(starts_at)<=now()) e
 JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=e.item_id
 UNION ALL
 SELECT color,NULL,expires_at,(SELECT (data->>'greenAttackSpeedPct')::numeric FROM content_definitions
 WHERE revision_id=$2 AND kind='combat_rules' AND definition_id='world_clock')
 FROM character_zen_effects WHERE character_id=$1 AND expires_at>now()
`,[id,revision]);
 const bonuses=[],serverTime=Date.now();
 function add(name,image,key,value,until){
  const expiresAt=new Date(until).getTime();
  if(expiresAt>serverTime)bonuses.push({name,image:'/engine-art/'+image,key,label:labels[key],value,expiresAt});
 }
 for(const {key,name,expiry,amount} of rows){
  if(key==='green')add('Zielona Fasolka Zen','items/fasolka-zen-green.png','attack',Number(amount??legacyWorldClockRules.greenAttackSpeedPct),expiry);
  else if(key==='purple')add('Fioletowa Fasolka Zen','items/fasolka-zen-purple.png','move',purpleMoveSpeedPct,expiry);
  else if(Object.hasOwn(boosts,key)){
   const [,stat,value]=boosts[key];
   add(name,'items/'+key+'.png',stat,value,expiry);
  }
 }
 if(form)add(transformationForms.find(f=>f.id===form.formId)?.name??form.formId,'techniques/form-'+form.formId+'.jpg','form',Math.round((form.statMultiplier-1)*10000)/100,form.activeUntil);
 return {serverTime,bonuses:bonuses.sort((a,b)=>a.expiresAt-b.expiresAt||a.name.localeCompare(b.name,'pl'))};
}
