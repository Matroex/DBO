// Baza wiedzy → Bonusy i efekty: na czym dany bonus może być i w jakim zakresie, liczone z opublikowanej treści
// i z pul zapisanych w kodzie. Nowe źródło bonusów dopisuje się tutaj.
import {knowledgeEntries,bonusIdOf,beanIds,boostIds,premiumIds,effectName} from './knowledge-bonuses.mjs';
import {defaultFishingRules} from './fishing-rules.mjs';
import {bonusName} from '../client/bonus-labels.mjs';
import {markTypes} from '../client/marks.mjs';
import {itemSets} from '../client/item-sets.mjs';
import {defaultPlanConfig} from '../inventory/plan-rules.mjs';
import {planRollBounds,hasFixedAverages} from '../battle/stored-plans.mjs';
import {pvpPools,lostPool,lostSlots} from '../battle/plan-pools.mjs';
import {kiKinds,kiBonuses,kiValue,kiDefinitionId} from '../inventory/ki-energy.mjs';
import {boosts} from '../character/dragon-shop.mjs';
import {bootsTravelPct,guildBoost,itemDays} from '../character/premium-effects.mjs';
import {purpleDurationMs,purpleMoveSpeedPct} from '../character/zen-effects.mjs';
import {legacyBeanRules} from '../../dist/domain/world-effects.js';
import {legacyWorldClockRules} from '../../dist/domain/world-clock.js';
import {ownValue} from '../../dist/domain/own.js';

const averages=['averageDamagePct','averageTechniqueDamagePct'];
const unitOf=key=>bonusName(key)?.includes('(%)')||/Pct$/.test(key)?'%':key==='bossRespawnMinutes'?' min':'';
const number=n=>Number(n).toLocaleString('pl-PL');
const range=(min,max,unit)=>(min===max?number(min):number(min)+(min<0?' do ':'–')+number(max))+unit;
const minutes=ms=>number(Math.round(ms/60000))+' min';

/**
 * @param {{items:Map<string,any>,listed:Set<string>,rule:Map<string,any>,planRules:any,settings:any,nameOf:(id:string)=>string,slotLabel:(slot:string)=>string}} input
 * @returns {{entries:Map<string,any>,undescribed:string[]}}
 */
export function buildBonuses({items,listed,rule,planRules,settings,nameOf,slotLabel}){
 const fishing=rule.get('fishing')??defaultFishingRules();
 const entries=knowledgeEntries(settings,fishing.fish.map(f=>f.friedId));
 const known=new Set(entries.map(e=>e.id)),undescribed=new Set();
 /** @type {Map<string,Map<string,{label:string,place:string,unit:string,min:number,max:number}>>} */
 const found=new Map();
 const add=(key,min,max,label,place)=>{
  const id=bonusIdOf(key);
  if(!known.has(id)){if(bonusName(key))undescribed.add(key);return;}
  const rows=found.get(id)??new Map();found.set(id,rows);
  const unit=unitOf(key),slot=label+'|'+place+'|'+unit,old=rows.get(slot);
  rows.set(slot,old?{...old,min:Math.min(old.min,min),max:Math.max(old.max,max)}:{label,place,unit,min,max});
 };

 // Statystyki zapisane na przedmiotach (także przedmiotach-znakach).
 for(const id of listed){
  const d=items.get(id),place=slotLabel(d.slot);
  // To liczby bazowe (zwykła jakość, +0); attackMin to wartość w PvM, attackMax w PvP.
  for(const [key,value] of Object.entries(d.base??{}).sort(([x],[y])=>Number(x.endsWith('Max'))-Number(y.endsWith('Max'))))if(Number(value))add(key==='ki'&&d.slot!=='tytul'?'maxKi':key,Number(value),Number(value),
   'Na przedmiocie'+(/AttackMin$|^attackMin$/.test(key)?' w PvM':/AttackMax$|^attackMax$/.test(key)?' w PvP':'')+' (wartość bazowa, rośnie z jakością i ulepszeniem)',place);
  for(const b of ownValue(rule.get('sign_bonuses'),id)??[])add(b.key,b.base,b.base,'Przedmiot-znak (rośnie z ulepszeniem)',place);
  if(d.slot==='bron'&&hasFixedAverages(id))for(const key of averages)add(key,-30,60,'Na broni uniwersalnej',place);
 }
 // Zwoje, czipy i Zagubiony Zwój: pule i zakresy z kreatora, a bez wpisu z kodu.
 const plans=planRules??defaultPlanConfig();
 const bounds=key=>{try{return {...planRollBounds(key),...plans.ranges?.[key]};}catch{return null;}};
 const roll=(key,label,place)=>{const b=bounds(key);if(b)add(key,b.min,b.max,label,place);};
 for(const [slot,keys] of Object.entries(plans.plans??{}))for(const key of keys)roll(key,'Plany wzmocnień i Zwój Zmiany',slotLabel(slot));
 for(const [slot,keys] of Object.entries(plans.chips??{})){
  const place=items.has(slot)?listed.has(slot)?nameOf(slot):null:slotLabel(slot);
  if(place)for(const key of keys)roll(key,'Czipy',place);
  if(slot==='esencja')for(const key of averages)roll(key,'Czipy',place??slotLabel(slot));
 }
 for(const slot of Object.keys(pvpPools))for(const [key,min,max] of plans.pvp?.[slot]??pvpPools[slot])add(key,min,max,'Zwoje na przedmiotach PvP',slotLabel(slot));
 for(const b of plans.lost??lostPool)for(const slot of lostSlots)add(b.key,b.min,b.max,'Zagubiony Zwój wzmocnienia (bonusy 5–7'+(b.pvmOnly?', tylko PvM':'')+')',slotLabel(slot));
 // Znaki, energie KI i sety PvP.
 const marks=rule.get('mark_rules');
 if(marks?.percents)for(const type of Object.values(markTypes))for(const key of type.stats)for(const slot of type.slots)
  add(key,Math.min(...marks.percents),Math.max(...marks.percents),'Znaki (według poziomu znaku)',slotLabel(slot));
 for(const [kind,{label,main,pool}] of Object.entries(kiKinds)){
  if(!items.has(kiDefinitionId(kind)))continue;
  for(const bonus of [main,...pool].flat())for(const key of kiBonuses[bonus].keys??[bonus])
   add(key,kiValue(bonus,'dormant',0),kiValue(bonus,'mythic',7),'Energia KI (według jakości i poziomu)','Energia '+label);
 }
 const setRules=rule.get('item_sets')??{};
 for(const id of itemSets.flatMap(s=>s.items)){
  const b=setRules[id];
  if(b&&listed.has(id))add(b.key,b.value,b.value,'Set PvP (od 2 elementów'+(b.where==='all'?'':', tylko '+(b.where==='pvp'?'PvP':'PvM'))+')',slotLabel(items.get(id).slot));
 }

 const effects=effectValues(rule,fishing);
 const out=new Map();
 for(const e of entries){
  if(e.hidden)continue;
  if(e.dept==='efekty'){
   // Fasolki są przedmiotami „fabularnymi” z Torebki Senzu, więc nie mają własnej strony w dziale Przedmioty.
   const id=[e.item,e.item+'-14',e.item+'-30'].find(x=>listed.has(x))
    ??(beanIds.includes(e.item)&&items.has(e.item)&&items.get(e.item).retired!==true&&!settings.hiddenItems?.includes(e.item)?e.item:null);
   if(id)out.set(e.id,{id:e.id,dept:e.dept,name:e.name||effectName(nameOf(id)),text:e.text,...(listed.has(id)?{itemId:id}:{}),image:items.get(id).image??null,rows:effects.get(e.item)??[]});
   continue;
  }
  const rows=found.get(e.id);
  if(!rows)continue;
  // Miejsca z tym samym źródłem i zakresem idą w jeden wiersz.
  const grouped=new Map();
  for(const r of rows.values()){
   const value=range(r.min,r.max,r.unit),key=r.label+'|'+value;
   if(!grouped.has(key))grouped.set(key,{label:r.label,value,places:[]});
   if(!grouped.get(key).places.includes(r.place))grouped.get(key).places.push(r.place);
  }
  out.set(e.id,{id:e.id,dept:e.dept,name:e.name,text:e.text,rows:[...grouped.values()]});
 }
 return {entries:out,undescribed:[...undescribed]};
}

// Działanie mikstur, ryb i przedmiotów czasowych: liczby z treści, a tam, gdzie gra ma je w kodzie, z tego samego kodu.
function effectValues(rule,fishing){
 const beans=rule.get('world_beans')??legacyBeanRules,clock=rule.get('world_clock');
 const effect=(value,time)=>[{label:'Działanie',value},...(time?[{label:'Czas',value:time}]:[])];
 const out=new Map([
  ['zen-bean-red',effect('+'+number(beans.redRestorePct)+'% HP')],
  ['zen-bean-blue',effect('+'+number(beans.blueRestorePct)+'% KI')],
  ['zen-bean-green',effect('+'+number(clock?.greenAttackSpeedPct??legacyWorldClockRules.greenAttackSpeedPct)+'% szybkości ataku',minutes(beans.greenDurationMs))],
  ['zen-bean-purple',effect('+'+number(purpleMoveSpeedPct)+'% szybkości ruchu',minutes(purpleDurationMs))]
 ]);
 const fishStat={xp:'doświadczenia z potworów',gold:'złota z potworów',training:'wyniku treningu',drop:'szansy na zwykły łup',mini:'szansy na Miniaturowe Smocze Kule'};
 for(const f of fishing.fish)out.set(f.friedId,effect('+'+number(f.value)+'% '+fishStat[f.stat],number(f.minutes)+' min'));
 for(const id of boostIds){const [hours,stat,value]=boosts[id];out.set(id,effect('+'+number(value)+'% '+fishStat[stat],number(hours)+' godz.'));}
 const premium={'buty-odrzutowe':'+'+bootsTravelPct+'% szybkości ruchu','kula-doswiadczenia':'+100% doświadczenia z potworów','smoczy-radar-precyzyjny':'+100% szansy na zwykły łup',
  'umowa-handlarza':'o połowę niższa prowizja na targu','wzmocnienie-gildii':'+'+guildBoost.xp+'% doświadczenia, +'+guildBoost.gold+'% złota i +'+guildBoost.guildPointsPct+'% punktów gildii'};
 for(const id of premiumIds)out.set(id,effect(premium[id],itemDays.join(', ')+' dni'));
 return out;
}
