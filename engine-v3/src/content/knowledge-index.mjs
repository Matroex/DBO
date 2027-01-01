// Indeks Bazy wiedzy z jednej rewizji treści i źródeł zapisanych w kodzie. Bez bazy i bez szans liczbowych w wyniku:
// gracz dostaje tylko słowa, a rzeczy ukryte w kreatorze w ogóle tu nie trafiają.
import {pvpDrops} from '../../dist/domain/pvp-sources.js';
import {upgradeRulesV1} from '../../dist/domain/upgrade-rules-v1.js';
import {worldTableKeys} from '../../dist/domain/world-loot.js';
import {itemCategories} from '../client/item-categories.mjs';
import {defaultFishingRules,shellId,bonesId,rodId} from './fishing-rules.mjs';
import {legacyUsableRules} from './usable-rules.mjs';
import {legacyDailyRules} from './daily-rules.mjs';
import {cardItemId,cardItemIds} from './card-rules.mjs';
import {legacyHighTowerRules,highTowerRuleId,towerChestId} from './high-tower-rules.mjs';
import {packs} from '../character/dragon-shop.mjs';
import {kiKinds} from '../inventory/ki-energy.mjs';
import {orbAttributes} from '../inventory/ki-orb.mjs';
import {markBagId,markRemnantsId,markCleanerId,markSiphonId,markItemId} from '../client/marks.mjs';
import {knowledgeRuleId,defaultKnowledgeRules,commonLayers,chanceWord} from './knowledge-rules.mjs';
import {buildBonuses} from './knowledge-bonus-index.mjs';
import {upgradesOf} from './knowledge-upgrades.mjs';
import {ownValue} from '../../dist/domain/own.js';

export const slotLabels={bron:'Broń',zbroja:'Zbroja',rekawice:'Rękawice',pas:'Pas',opaska:'Opaska',buty:'Buty',kolczyki:'Kolczyki',naszyjnik:'Naszyjnik',pierscien:'Pierścień','materiał':'Materiały',particle:'Cząsteczki',
 energia:'Kula Energii KI','energia-ki':'Energia KI',chi:'Chi',symbol:'Symbol',stroj:'Strój',esencja:'Esencja',scouter:'Scouter',tytul:'Tytuły',wedka:'Wędka',uzytkowy:'Użytkowe',quest:'Fabularne','pozostałe':'Pozostałe'};

const departments={bron:'bronie',zbroja:'zbroje',rekawice:'zbroje',pas:'zbroje',opaska:'zbroje',buty:'zbroje',kolczyki:'bizuteria',naszyjnik:'bizuteria',pierscien:'bizuteria','materiał':'materialy',particle:'materialy'};
const qualityNames={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',mythic:'Mityczny',dormant:'Uśpiony'};
const kiColours={biala:'biała',ciemnofioletowa:'ciemnofioletowa',czerwona:'czerwona',niebieska:'niebieska',zielona:'zielona'};
const qualityOf=d=>d.defaultQualityId??d.qualityIds?.[0]??'common';
// Czym różnią się przedmioty o tej samej nazwie: tylko pierwsza cecha, która je rozdziela.
function nameHint(id,d,same){
 if(d.slot==='quest')return 'fabularny';
 const colour=d.slot==='energia'&&kiColours[id.split('-').pop()];
 if(colour)return colour;
 if(new Set(same.map(x=>x.requiredLevel??1)).size>1)return 'poz. '+(d.requiredLevel??1);
 if(new Set(same.map(qualityOf)).size>1)return qualityNames[qualityOf(d)];
 return d.category==='pvp'?'PvP':'';
}
const amount=n=>Number(n).toLocaleString('pl-PL');
/** @param {any} a @param {any} b */
const combine=(a,b)=>a===null?b:b===null?a:a*b/100;
// Szansa, że przedmiot wypadnie z jednego losowania z wagami (ten sam przedmiot może mieć kilka wierszy).
function weights(rows){
 const total=rows.reduce((n,r)=>n+r.weight,0),out=new Map();
 for(const r of rows)if(r.itemId&&total){const old=out.get(r.itemId);out.set(r.itemId,{weight:(old?.weight??0)+r.weight,quantity:Math.max(old?.quantity??1,r.quantity??1)});}
 return [...out].map(([itemId,x])=>({itemId,share:x.weight/total,quantity:x.quantity}));
}

/** @param {any[]} definitions @param {{enemyInfo?:(data:any)=>any}} [options] */
// definitions: [{kind,id,data}] jednej rewizji; enemyInfo(data) zwraca liczby potwora do pokazania.
export function buildKnowledge(definitions,{enemyInfo=()=>({})}={}){
 const of=kind=>definitions.filter(d=>d.kind===kind);
 const rule=new Map(of('combat_rules').map(d=>[d.id,d.data]));
 const settings=rule.get(knowledgeRuleId)??defaultKnowledgeRules();
 /** @type {Map<string,any>} */
 const tables=new Map(of('loot_table').map(d=>[d.id,d.data]));
 /** @type {Map<string,any>} */
 const items=new Map(of('item').filter(d=>typeof d.data?.name==='string').map(d=>[d.id,d.data]));
 const particles=rule.get('particles')?.particles??[];
 for(const p of particles)items.set('particle:'+p.id,{name:p.name,image:p.image,slot:'particle'});

 // Ten sam przedmiot pod dwoma id (nazwa, statystyki i grafika identyczne) to w bazie jeden wpis; danych gry nie zmieniamy.
 const twins=new Map(),originals=new Map();
 for(const [id,d] of [...items].sort(([a],[b])=>Number(a.startsWith('quest-'))-Number(b.startsWith('quest-'))||a.localeCompare(b))){
  if(!d.image||d.retired===true)continue;
  const same=JSON.stringify([d.name,d.image,d.base??{},d.slot,d.category??null,d.requiredLevel??1,d.requiredRace??null,d.requiredRaces??null,d.qualityIds??[]]);
  if(originals.has(same))twins.set(id,originals.get(same));else originals.set(same,id);
 }
 /** @param {any} id */
 const canon=id=>twins.get(id)??id;
 const base=/** @type {Map<string,any[]>} */(new Map()),edges=/** @type {Map<string,any[]>} */(new Map()),enemies=/** @type {Map<string,any>} */(new Map());
 /** @type {(map:Map<string,any[]>,id:string,value:any)=>void} */
 const push=(map,id,value)=>{if(!map.has(id))map.set(id,[]);map.get(id)?.push(value);};
 /** @type {(item:any,options:any)=>void} */
 const source=(item,{key,path,pct=null,conditions=[],needs=[],quantity=1})=>{
  item=canon(item);
  if(items.has(item)&&(pct===null||pct>0))push(base,item,{keys:[key].flat(),path,pct,conditions,needs,quantity});
 };
 /** @type {(from:any,to:any,options:any)=>void} */
 const edge=(from,to,{key,pct=null,conditions=[],needs=[],quantity=1})=>{
  from=canon(from);to=canon(to);
  if(items.has(from)&&items.has(to)&&(pct===null||pct>0))push(edges,to,{from,key,pct,conditions,needs,quantity});
 };
 /** @type {(enemy:any,item:any,pct:number,options?:any)=>void} */
 const drop=(enemy,item,pct,{keys=[],conditions=[],quantity=1}={})=>{
  item=canon(item);
  if(!items.has(item)||!(pct>0))return;
  const all=[enemy.id,...keys];
  enemy.drops.push({item,keys:all,pct,conditions,quantity,needs:[],path:[]});
  source(item,{key:all,path:[{label:enemy.name,kind:'enemy',id:enemy.id}],pct,conditions,quantity});
 };
 /** @type {(id:string,data:any)=>any} */
 const addEnemy=(id,data)=>{const enemy={id,maps:[],level:null,drops:[],layers:[],...data};enemies.set(id,enemy);return enemy;};

 // Zwykłe potwory i bossowie map.
 const customMobs=of('enemy').some(d=>d.data.mode==='mob'&&d.data.drops!==undefined);
 for(const {id,data:e} of of('enemy')){
  if(!['mob','boss'].includes(e.mode)||typeof e.name!=='string')continue;
  const enemy=addEnemy('enemy:'+id,{name:e.name,mode:e.mode,level:e.level,maps:[e.mapId],playerLevel:e.mapId==='kwatera'&&e.mode==='mob',...enemyInfo(e)});
  for(const row of e.drops??[])drop(enemy,row.itemId,row.chancePct,{quantity:row.quantity});
  if(e.mode==='mob'){
   // Wspólna tabela „common” ma osobny dział; tabele map są wypisane przy potworze.
   if(e.drops===undefined){
    for(const key of worldTableKeys(e.mapId,e.name).filter(k=>k!=='common'))for(const row of tables.get('world_'+key)?.rows??[])drop(enemy,row.itemId,row.chancePct,{quantity:row.quantity});
    enemy.layers.push('world');
   }
   for(const row of pvpDrops(e.mapId,id,e.level))drop(enemy,row.itemId,row.chancePct,{quantity:row.quantity});
   enemy.layers.push('hidden','miniature');
   if(e.mapId!=='kwatera')enemy.layers.push('particles');
  }
  enemy.layers.push('chests','cards');
 }
 // World Bossy: losowania z wagami i zawsze jedna esencja.
 const world=rule.get('world_bosses');
 for(const b of world?.bosses??[]){
  const enemy=addEnemy('worldboss:'+b.id,{name:b.name,mode:'worldboss',level:b.level??null,maps:b.maps,image:b.image,layers:['chests','cards']});
  for(const row of weights(b.loot))drop(enemy,row.itemId,100*(1-(1-row.share)**world.lootRolls),{quantity:row.quantity});
  drop(enemy,b.essence,100,{conditions:['Zawsze jedna, o losowej jakości']});
 }
 for(const b of rule.get('group_bosses')?.bosses??[]){
  const enemy=addEnemy('groupboss:'+b.id,{name:b.name,mode:'groupboss',level:b.level,maps:b.maps,image:b.image,hp:b.stats.hp,attack:b.stats.attack,defense:b.stats.defense,layers:['chests','cards']});
  for(const row of weights(b.loot))drop(enemy,row.itemId,100*row.share,{quantity:row.quantity,conditions:['Im większy udział w obrażeniach, tym więcej losowań']});
 }

 // Łup wspólny.
 /** @type {Map<string,any>} */
 const layers=new Map(Object.entries(commonLayers).map(([id,name])=>[id,{id,name,label:'Wypada z każdego potwora',conditions:[],drops:[]}]));
 /** @type {(id:string,item:any,pct:number,options?:any)=>void} */
 const layer=(id,item,pct,{quantity=1,conditions=[]}={})=>{
  item=canon(item);
  if(!items.has(item)||!(pct>0))return;
  const l=layers.get(id),all=[...l.conditions,...conditions];
  l.drops.push({item,keys:['common:'+id],pct,conditions,quantity,needs:[],path:[]});
  source(item,{key:'common:'+id,path:[{label:l.label,kind:'common',id}],pct,conditions:all,quantity});
 };
 const hidden=tables.get('world_hidden');
 Object.assign(layers.get('world'),{conditions:customMobs?['Zwykłe potwory, poza tymi z własną listą łupów']:['Tylko zwykłe potwory, bez bossów']});
 layers.get('hidden').conditions=['Tylko zwykłe potwory, od '+amount(hidden?.minimumPlayerLevel??100)+'. poziomu postaci'];
 layers.get('particles').conditions=['Tylko zwykłe potwory, poza kwaterą gildii','Wypadają postaci z techniką, która ich wymaga'];
 layers.get('miniature').conditions=['Tylko zwykłe potwory, bez bossów'];
 for(const id of ['chests','cards'])Object.assign(layers.get(id),{label:'Wypada z każdego potwora i bossa',conditions:['Potwory, bossowie i World Bossy']});
 for(const [id,table] of [['world','world_common'],['hidden','world_hidden'],['particles','world_particles'],['miniature','world_miniature']])
  for(const row of tables.get(table)?.rows??[])layer(id,row.itemId,row.chancePct,{quantity:row.quantity,conditions:row.itemId==='ki-particle'?['Najwyżej 150 dziennie']:[]});
 const chests=rule.get('chest_rules');
 for(const c of chests?.chests??[]){
  layer('chests',c.chestId,c.chestChancePct);
  layer('chests',c.keyId,c.keyChancePct);
  for(const row of weights(c.pool))edge(c.chestId,row.itemId,{key:'chest:'+c.chestId,pct:100*row.share,needs:[{id:c.keyId,count:1}],quantity:row.quantity});
 }
 for(const c of chests?.bossChests??[]){
  for(const enemy of enemies.values())if(enemy.mode!=='mob'&&c.bosses.includes(enemy.id.slice(enemy.id.indexOf(':')+1)))drop(enemy,c.chestId,c.chancePct);
  for(const row of weights(c.pool))edge(c.chestId,row.itemId,{key:'chest:'+c.chestId,pct:100*row.share,quantity:row.quantity});
 }
 const cards=rule.get('card_rules');
 const cardsOn=cards?.enabled===true;
 if(cardsOn&&cards.cards.length)layer('cards',cardItemId,cards.dropPct);

 // Skrzynie z gwarantowaną zawartością.
 for(const [from,rows] of Object.entries({...(rule.get('usable_items')??legacyUsableRules()).containers,...packs}))
  for(const row of rows)edge(from,row.itemId,{key:'container:'+from,quantity:row.quantity});
 for(const row of weights((rule.get(highTowerRuleId)??legacyHighTowerRules()).contents))edge(towerChestId,row.itemId,{key:'chest:'+towerChestId,pct:100*row.share,quantity:row.quantity});
 const kinds=Object.keys(kiKinds);
 for(const kind of kinds)edge('ki-particle','energia-ki-'+kind,{key:'container:ki-particle',pct:100/kinds.length});

 // Znaki: Sakwa i narzędzia od Mistrza Znaków, szczątki ze zniszczonego znaku.
 const marks=rule.get('mark_rules');
 if(marks){
  const total=list=>list.reduce((n,w)=>n+w,0),types=total(Object.values(marks.typeWeights)),levels=total(marks.levelWeights);
  for(const [type,weight] of Object.entries(marks.typeWeights))marks.levelWeights.forEach((w,level)=>
   edge(markBagId,markItemId(type,level),{key:'container:'+markBagId,pct:100*weight/types*w/levels}));
  for(const keeper of marks.keepers){
   const trader={key:'shop:marks',path:[{label:'Sklep: '+keeper.name}]};
   source(markBagId,{...trader,needs:[{id:markRemnantsId,count:marks.bagRemnants}]});
   source(markCleanerId,{...trader,conditions:[amount(marks.cleanerPrice)+' złota']});
   source(markSiphonId,{...trader,conditions:[amount(marks.siphonPrice)+' złota']});
  }
  source(markRemnantsId,{key:'marks:destroy',path:[{label:'Zniszczenie znaku z plecaka'}]});
 }
 for(const {id,data:p} of of('pickup'))source(p.itemId,{key:'pickup:'+id,path:[{label:'Leży na mapie'}],quantity:p.amount});

 // Łowienie: ryby i małże z wody, potem zabicie, smażenie i otwarcie.
 const fishing=rule.get('fishing')??defaultFishingRules();
 const water={key:'fishing',path:[{label:'Łowienie'}]};
 // Szansa na rzadki połów: wędka bez ulepszeń i najlepsza przynęta.
 const shellPct=Math.min(100,fishing.rarePct[0]+fishing.baits[0].rarePct);
 source(shellId,{...water,pct:shellPct});
 const killTotal=fishing.kill.fish+fishing.kill.bones+fishing.kill.shell,fishTotal=fishing.fish.reduce((n,f)=>n+f.weight,0);
 for(const f of fishing.fish){
  source(f.rawId,{...water,pct:(100-shellPct)*f.weight/fishTotal});
  for(const [to,weight] of [[f.deadId,fishing.kill.fish],[bonesId,fishing.kill.bones],[shellId,fishing.kill.shell]])edge(f.rawId,to,{key:'fishing',pct:100*weight/killTotal,conditions:['Po zabiciu ryby']});
  edge(f.deadId,f.friedId,{key:'fishing',conditions:['Po usmażeniu']});
 }
 for(const row of weights(fishing.shell))edge(shellId,row.itemId,{key:'container:'+shellId,pct:100*row.share});
 const fishingShop={key:'shop:fishing',path:[{label:'Sklep: Łowiectwo'}]};
 source(rodId,{...fishingShop,conditions:[amount(fishing.rodPrice)+' złota','Pierwszą wędkę daje Rybak']});
 for(const b of fishing.baits)source(b.itemId,{...fishingShop,conditions:[amount(b.price)+' złota']});

 // Sklepy, kowale i receptury.
 for(const t of rule.get('shops')?.traders??[])for(const row of t.stock)source(row.itemId,{key:'shop:'+t.id,path:[{label:'Sklep: '+t.name}],conditions:[amount(row.price)+' złota']});
 const forge=rule.get('blacksmiths');
 if(forge?.smiths.length)for(const [i,tier] of forge.tiers.entries())if(i)source(tier.itemId,{key:'forge',path:[{label:'Kowal: wymiana pyłu'}],needs:[{id:forge.tiers[i-1].itemId,count:tier.rate}],conditions:tier.gold?[amount(tier.gold)+' złota']:[]});
 const currencies={gold:'złota',dragon_coin:'Smoczych Monet',zeni:'Zeni'};
 for(const [id,r] of Object.entries(of('recipe').find(d=>d.id==='smith-crafting')?.data??{}))for(const output of r.outputs??[])
  source(output,{key:'recipe:'+id,path:[{label:'Kowalstwo: '+r.name}],needs:(r.materials??[]).map(m=>({id:m.id,count:m.count})),
   conditions:[...(r.gold?[amount(r.gold)+' '+currencies[r.currency??'gold']]:[]),...(r.minSmithLevel>1?['Poziom kowalstwa '+r.minSmithLevel]:[]),'Wytworzenie może się nie udać']});

 // Przekucie u kowala: cel na +10 jak w quoteUpgrade (ustawienia z kreatora mają pierwszeństwo).
 const upgrades=of('recipe').find(d=>d.id==='equipment-upgrades')?.data??{},reforged=new Set();
 for(const [race,recipes] of Object.entries(upgradeRulesV1.recipes))for(const [from,fallback] of Object.entries(recipes)){
  const own=upgrades.upgradeRecipes?.[race+':'+from+':10'],evolution=upgrades.evolutions?.[race+':'+from];
  const to=own&&Object.hasOwn(own,'target')?own.target:evolution&&Object.hasOwn(evolution,'target')?evolution.target:fallback;
  const pair=canon(from)+'>'+to;
  if(!to||reforged.has(pair)||!items.has(canon(from)))continue;
  reforged.add(pair);
  source(to,{key:'reforge',path:[{label:'Kowal: przekucie na +10'}],needs:[{id:from,count:1}]});
 }

 // Zadania, łowcy głów i aktywności dzienne.
 for(const {id,data:q} of of('quest')){
  const name='„'+(q.name??id)+'”';
  for(const step of q.steps??[]){
   for(const r of step.rewards??[{type:step.rewardType,item:step.rewardItem,amount:step.rewardAmount}])
    if(r.type==='item')source(r.item,{key:'quest:'+id,path:[{label:'Zadanie '+name}],quantity:r.amount});
    else if(r.type==='random-orb')for(const orb of Object.keys(orbAttributes))
     source(orb,{key:'quest:'+id,path:[{label:'Zadanie '+name}],pct:100/Object.keys(orbAttributes).length,conditions:['Losowa kula']});
   // Przedmiot fabularny z dropu nie jest wpisem bazy; zwykły przedmiot z dropu zadania jest.
   const enemy=step.drop&&enemies.get('enemy:'+step.drop.enemyId);
   if(enemy&&enemy.maps[0]===step.drop.mapId&&items.get(canon(step.target))?.slot!=='quest')drop(enemy,step.target,step.drop.chancePct,{keys:['quest:'+id],conditions:['Tylko w czasie zadania '+name]});
  }
 }
 for(const q of rule.get('headhunters')?.quests??[])for(const r of q.rewards)if(r.type==='item')source(r.item,{key:'hunter:'+q.id,path:[{label:'Łowca głów: '+q.button}],quantity:r.amount});
 for(const task of (rule.get('daily_activities')??legacyDailyRules()).tasks)for(const r of task.reward.items)source(r.itemId,{key:'daily',path:[{label:'Aktywności dzienne: '+task.title}],quantity:r.quantity});

 // Widoczność i słowa.
 const hiddenItems=new Set(settings.hiddenItems.map(canon)),hiddenEnemies=new Set(settings.hiddenEnemies);
 const containers=new Set([...edges.values()].flat().map(e=>e.from));
 const listed=new Set([...items].filter(([id,d])=>!twins.has(id)&&!hiddenItems.has(id)&&d.retired!==true&&(cardsOn||!cardItemIds.includes(id))&&
  (d.slot!=='quest'||containers.has(id)||(base.get(id)??[]).some(s=>/^(enemy|worldboss|groupboss|common):/.test(s.keys[0])))).map(([id])=>id));
 const blocked=(s,item)=>s.keys.some(k=>hiddenEnemies.has(k)||settings.hiddenSources.some(h=>h.source===k&&(!h.item||canon(h.item)===item)))||
  s.needs.some(n=>!listed.has(canon(n.id)))||s.path.some(p=>p.kind==='item'&&!listed.has(p.id));
 const word=(s,item)=>settings.overrides.find(o=>canon(o.item)===item&&s.keys.includes(o.source))?.word??(s.pct===null?null:chanceWord(settings.words,s.pct));
 const byName=new Map();
 for(const id of listed){const d=items.get(id);if(!byName.has(d.name))byName.set(d.name,[]);byName.get(d.name).push(d);}
 /** @param {string} id */
 const name=id=>{
  const d=items.get(id),same=byName.get(d.name)??[],hint=same.length>1?nameHint(id,d,same):'';
  return hint?d.name+' ('+hint+')':d.name;
 };
 const reveal=(s,item)=>({word:word(s,item),path:s.path,conditions:[...new Set(s.conditions)],needs:s.needs.map(n=>({id:canon(n.id),name:name(canon(n.id)),count:n.count})),quantity:s.quantity});
 const best=(rows,keyOf)=>{
  const out=new Map();
  for(const row of rows){const key=keyOf(row),old=out.get(key);if(!old||(row.pct??101)>(old.pct??101))out.set(key,row);}
  return [...out.values()];
 };
 // Droga przez pojemniki: źródła pojemnika × zawartość.
 /** @returns {any[]} */
 function sourcesOf(item,seen){
  const rows=[...base.get(item)??[]];
  for(const e of edges.get(item)??[]){
   if(seen.has(e.from)||!listed.has(e.from))continue;
   const step={label:name(e.from),kind:'item',id:e.from},origins=sourcesOf(e.from,new Set([...seen,item]));
   const via=(origins.length?origins:[{keys:[],path:[],pct:null,conditions:[],needs:[]}]).filter(s=>!blocked(s,e.from)).map(s=>({
    keys:[...s.keys,e.key],path:[...s.path,step],pct:combine(s.pct,e.pct),conditions:[...s.conditions,...e.conditions],needs:[...s.needs,...e.needs],quantity:e.quantity
   }));
   rows.push(...best(via,s=>s.keys[0]));
  }
  return rows;
 }
 const rows=(drops)=>best(drops.filter(d=>listed.has(d.item)&&!blocked(d,d.item)),d=>d.item+'|'+d.conditions.join())
  .map(d=>({id:d.item,name:name(d.item),image:items.get(d.item).image??null,word:word(d,d.item),conditions:d.conditions,quantity:d.quantity}))
  .sort((a,b)=>a.name.localeCompare(b.name,'pl'));
 const contents=new Map();
 for(const [to,list] of edges)for(const e of list)push(contents,e.from,{item:to,keys:[e.key],pct:e.pct,conditions:e.conditions,needs:e.needs,quantity:e.quantity,path:[]});

 const outLayers=[...layers.values()].map(l=>({id:l.id,name:l.name,conditions:l.conditions,drops:rows(l.drops)})).filter(l=>l.drops.length);
 const shown=new Set(outLayers.map(l=>l.id));
 const outItems=[...listed].map(id=>{
  const d=items.get(id);
  return {id,name:name(id),image:d.image??null,slot:d.slot,dept:ownValue(departments,d.slot)??'inne',quality:qualityOf(d),category:d.slot==='particle'?'particle':itemCategories(id,d)[0]??'other',
   requiredLevel:d.requiredLevel??1,requiredRace:d.requiredRace??null,...(d.requiredRaces?{requiredRaces:d.requiredRaces}:{}),
   qualities:d.qualityIds??[],stats:d.base??{},
   // Szansa nałożenia znaku jest w opisie z treści; w bazie gracz nie widzi żadnej szansy liczbowej.
   description:typeof d.description==='string'?d.description.replace(/\s*Szansa \d+%\./g,''):'',
   sources:sourcesOf(id,new Set()).filter(s=>!blocked(s,id)).map(s=>reveal(s,id)),contents:rows(contents.get(id)??[])};
 }).sort((a,b)=>a.name.localeCompare(b.name,'pl'));
 const outEnemies=[...enemies.values()].filter(e=>!hiddenEnemies.has(e.id)).map(e=>({...e,drops:rows(e.drops),layers:e.layers.filter(l=>shown.has(l))}))
  .sort((a,b)=>(a.level??0)-(b.level??0)||a.name.localeCompare(b.name,'pl'));
 const named=kind=>of(kind).filter(d=>typeof d.data.name==='string').map(d=>({id:d.id,name:d.data.name,...(kind==='race'?{creationEnabled:d.data.creationEnabled===true}:{})})).sort((a,b)=>a.name.localeCompare(b.name,'pl'));
 const bonuses=buildBonuses({items,listed,rule,settings,nameOf:name,slotLabel:slot=>ownValue(slotLabels,slot)??slot,
  planRules:of('plan_rules').find(d=>d.id==='equipment-plans')?.data});
 const view=id=>{
  const key=canon(id);
  // Rzecz ukryta w kreatorze nie zdradza nazwy nawet jako materiał.
  return hiddenItems.has(key)||!items.has(key)?{name:'Nieznany przedmiot'}:{name:name(key),image:items.get(key).image??null,...(listed.has(key)?{id:key}:{})};
 };
 const upgrade=id=>upgradesOf({id,items,view,races:of('race').map(d=>({id:d.id,name:d.data.name??d.id})),
  rules:rule.get('upgrade_rules'),overrides:of('recipe').find(d=>d.id==='equipment-upgrades')?.data});
 return {bonuses:bonuses.entries,undescribed:bonuses.undescribed,upgrade,aliases:twins,texts:settings.texts,items:new Map(outItems.map(i=>[i.id,i])),enemies:new Map(outEnemies.map(e=>[e.id,e])),layers:outLayers,race:named('race'),technique:named('technique')};
}
