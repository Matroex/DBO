import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgeHandler} from '../src/content/knowledge-http.mjs';
import {buildKnowledge} from '../src/content/knowledge-index.mjs';
import {chanceWord,defaultKnowledgeRules,validateKnowledgeRules} from '../src/content/knowledge-rules.mjs';
import {bonusDefaults,bonusIdOf} from '../src/content/knowledge-bonuses.mjs';
import {creatorBonuses} from '../src/client/bonus-labels.mjs';
import {markTypes} from '../src/client/marks.mjs';
import {planBonusCatalog} from '../src/battle/stored-plans.mjs';
import {pvpPools,lostPool} from '../src/battle/plan-pools.mjs';
import {kiBonuses} from '../src/inventory/ki-energy.mjs';

const item=(id,extra={})=>({kind:'item',id,data:{name:'N-'+id,slot:'materiał',stackable:true,qualityIds:['common'],...extra}});
const rule=(id,data)=>({kind:'combat_rules',id,data});
const table=(id,rows,extra={})=>({kind:'loot_table',id,data:{rows,...extra}});
const rows=(...list)=>list.map(([itemId,chancePct,quantity=1])=>({itemId,chancePct,quantity}));
const enemy=(id,data)=>({kind:'enemy',id,data:{name:'E-'+id,mode:'mob',level:3,mapId:'forest',...data}});
// Jedna treść ze wszystkimi warstwami dropu i rodzajami źródeł.
const content=()=>[
 ...['common','leaf','hid','mini','key','prize','boxed','shellprize','bossbox','bossprize','own','esence','wb','gb','sold','dust-a','dust-b','made','mat','rewarded','hunted','daily','questdrop',
  'skrzynia','malz','osci','wedka','ryba-karp','zabita-karp','smazona-karp','pvp-saiyan-1-rekawice','karta-dbo','roza-z-aury-rose-plus'].map(id=>item(id)),
 item('story',{slot:'quest'}),item('old',{retired:true}),
 rule('particles',{particles:[{id:'zenkai',name:'Zenkai',visible:true}]}),
 table('world_common',rows(['common',5])),table('world_forest',rows(['leaf',0.5])),table('world_hidden',rows(['hid',0.001]),{minimumPlayerLevel:100}),
 table('world_particles',rows(['particle:zenkai',0.0001])),table('world_miniature',rows(['mini',0.02])),
 enemy('forest:mob:0',{level:5}),enemy('own:boss',{mode:'boss',drops:rows(['own',100,2],['skrzynia',50])}),enemy('story:1',{mode:'story'}),
 rule('chest_rules',{chests:[{chestId:'prize',keyId:'key',chestChancePct:1,keyChancePct:2,pool:[{itemId:'boxed',quantity:3,weight:1},{itemId:'common',quantity:1,weight:99}]}],
  bossChests:[{chestId:'bossbox',chancePct:10,bosses:['own:boss','wb1'],pool:[{itemId:'bossprize',quantity:1,weight:1}]}]}),
 rule('card_rules',{enabled:true,dropPct:0.01,cards:[{id:'c'}]}),
 rule('world_bosses',{lootRolls:2,bosses:[{id:'wb1',name:'WB',maps:[],essence:'esence',loot:[{itemId:'wb',weight:1,quantity:1}]}]}),
 rule('group_bosses',{bosses:[{id:'gb1',name:'GB',level:9,maps:['forest'],stats:{hp:10,attack:2,defense:1},loot:[{itemId:'gb',weight:1,quantity:1}]}]}),
 rule('usable_items',{containers:{skrzynia:[{itemId:'shellprize',quantity:1}]},shop:{enabled:false,price:1}}),
 rule('shops',{traders:[{id:'t',name:'Handlarz',stock:[{itemId:'sold',price:5}]}],sale:{}}),
 rule('blacksmiths',{smiths:[{id:'k'}],tiers:[{itemId:'dust-a',rate:1,gold:0},{itemId:'dust-b',rate:100,gold:7}]}),
 {kind:'recipe',id:'smith-crafting',data:{r:{name:'Kucie',gold:10,outputs:['made'],materials:[{id:'mat',count:3}]}}},
 {kind:'quest',id:'q',data:{name:'Misja',steps:[{rewards:[{type:'item',item:'rewarded',amount:1},{type:'item',item:'story',amount:1}]},
  {target:'questdrop',drop:{mapId:'forest',enemyId:'forest:mob:0',chancePct:20}}]}},
 rule('headhunters',{quests:[{id:'h',button:'Łowca',rewards:[{type:'item',item:'hunted',amount:1}]}]}),
 ...['ki-particle','energia-ki-ataku','sakwa-znakow','mark-kruk-0','szczatki-znakow','ground','energia-ki-biala'].map(id=>item(id)),
 item('opis',{description:'Atak. Szansa 50%. Dalej.'}),
 rule('mark_rules',{keepers:[{id:'m',name:'Mistrz'}],typeWeights:{kruk:1},levelWeights:[1,0,0,0,0,0],bagRemnants:5,cleanerPrice:1,siphonPrice:1}),
 {kind:'pickup',id:'p',data:{itemId:'ground',amount:1,mapId:'forest'}},
 {kind:'quest',id:'orb',data:{name:'Kula',steps:[{rewardType:'random-orb',rewardAmount:1}]}},
 rule('daily_activities',{tasks:[{title:'Dzień',reward:{items:[{itemId:'daily',quantity:1}]}}]})
];
const build=(settings={})=>buildKnowledge([...content(),rule('knowledge',{...defaultKnowledgeRules(),...settings})]);
const paths=(index,id)=>index.items.get(id).sources.map(s=>s.path.map(p=>p.label).join('>')+'='+s.word);

test('every drop layer and item source is included, with the whole way through containers',()=>{
 const index=build();
 const expected={
  common:['Wypada z każdego potwora=często','Wypada z każdego potwora i bossa>N-prize=rzadko'],
  leaf:['E-forest:mob:0=rzadko'],hid:['Wypada z każdego potwora=bardzo rzadko'],'particle:zenkai':['Wypada z każdego potwora=mega rzadko'],
  mini:['Wypada z każdego potwora=rzadko'],prize:['Wypada z każdego potwora i bossa=często'],key:['Wypada z każdego potwora i bossa=często'],
  // 1% szkatułka × 1% z puli = 0,01%: granica „rzadko”.
  boxed:['Wypada z każdego potwora i bossa>N-prize=rzadko'],
  'karta-dbo':['Wypada z każdego potwora i bossa=rzadko'],own:['E-own:boss=często'],
  bossprize:['E-own:boss>N-bossbox=często','WB>N-bossbox=często'],
  esence:['WB=często'],wb:['WB=często'],gb:['GB=często'],shellprize:['E-own:boss>N-skrzynia=często'],
  sold:['Sklep: Handlarz=null'],'sakwa-znakow':['Sklep: Mistrz=null'],'mark-kruk-0':['Sklep: Mistrz>N-sakwa-znakow=często'],'energia-ki-ataku':['N-ki-particle=często'],
  'szczatki-znakow':['Zniszczenie znaku z plecaka=null'],ground:['Leży na mapie=null'],'energia-ki-biala':['Zadanie „Kula”=często'],'dust-b':['Kowal: wymiana pyłu=null'],made:['Kowalstwo: Kucie=null'],rewarded:['Zadanie „Misja”=null'],
  hunted:['Łowca głów: Łowca=null'],daily:['Aktywności dzienne: Dzień=null'],questdrop:['E-forest:mob:0=często'],
  'pvp-saiyan-1-rekawice':['E-forest:mob:0=rzadko'],'ryba-karp':['Łowienie=często'],'zabita-karp':['Łowienie>N-ryba-karp=często'],
  'smazona-karp':['Łowienie>N-ryba-karp>N-zabita-karp=często'],wedka:['Sklep: Łowiectwo=null']
 };
 for(const [id,list] of Object.entries(expected))assert.deepEqual(paths(index,id).sort(),[...list].sort(),id);
 assert.equal(index.items.get('opis').description,'Atak. Dalej.');
 assert.ok(paths(index,'malz').includes('Łowienie>N-ryba-karp=rzadko')||paths(index,'malz').includes('Łowienie>N-ryba-karp=często'));
 const mob=index.enemies.get('enemy:forest:mob:0');
 assert.deepEqual(mob.drops.map(d=>d.id).sort(),['leaf','pvp-saiyan-1-rekawice','questdrop','roza-z-aury-rose-plus']);
 assert.deepEqual(mob.layers,['world','hidden','miniature','particles','chests','cards']);
 assert.match(index.items.get('hid').sources[0].conditions.join(),/od 100\. poziomu/);
 assert.equal(index.items.has('story'),false);assert.equal(index.items.has('old'),false);assert.equal(index.enemies.has('enemy:story:1'),false);
 // Żadnej liczbowej szansy ani procentu w tym, co idzie do gracza.
 const json=JSON.stringify([...index.items.values(),...index.enemies.values(),...index.layers].map(({stats,...x})=>x));
 assert.doesNotMatch(json,/pct|chance|weight|%/i);
});

test('word thresholds, manual override and everything hidden in the creator',()=>{
 const words=defaultKnowledgeRules().words;
 for(const [pct,word] of [[100,'często'],[1,'często'],[0.999,'rzadko'],[0.01,'rzadko'],[0.0099,'bardzo rzadko'],[0.001,'bardzo rzadko'],[0.00099,'mega rzadko'],[10*0.1,'często']])assert.equal(chanceWord(words,pct),word,String(pct));
 const index=build({
  hiddenItems:['key','prize','mat','own'],hiddenEnemies:['worldboss:wb1'],
  hiddenSources:[{source:'common:miniature',item:''},{source:'enemy:forest:mob:0',item:'leaf'}],
  overrides:[{source:'common:hidden',item:'hid',word:'często'}]
 });
 for(const id of ['key','prize','mat','own'])assert.equal(index.items.has(id),false,id);
 assert.equal(index.enemies.has('worldboss:wb1'),false);
 assert.deepEqual(paths(index,'boxed'),[]);assert.deepEqual(paths(index,'made'),[]);assert.deepEqual(paths(index,'mini'),[]);assert.deepEqual(paths(index,'leaf'),[]);
 assert.deepEqual(paths(index,'bossprize'),['E-own:boss>N-bossbox=często']);assert.deepEqual(paths(index,'hid'),['Wypada z każdego potwora=często']);
 const json=JSON.stringify([...index.items.values(),...index.enemies.values(),...index.layers]);
 for(const secret of ['"N-key"','"N-prize"','"N-mat"','"N-own"','"WB"'])assert.equal(json.includes(secret),false,secret);
});

test('knowledge settings are validated',()=>{
 const ok=defaultKnowledgeRules();assert.deepEqual(validateKnowledgeRules(ok),ok);
 for(const change of [{words:[]},{words:[{name:'a',min:1}]},{words:[{name:'a',min:0},{name:'b',min:0}]},{overrides:[{source:'daily',item:'x',word:'nie ma'}]},{extra:1},{texts:{inne:''}}])
  assert.throws(()=>validateKnowledgeRules({...ok,...change}),/invalid_content_definition/,JSON.stringify(change));
});

const token='a'.repeat(43);
const auth={authenticate:async t=>t===token?{id:'account'}:null};
test('knowledge validates authorization, method and filters and lists a published revision',async()=>{
 let revisionReads=0;
 const pool={query:async sql=>{
  if(/SELECT id FROM content_revisions/.test(sql))return {rows:[{id:'rev-knowledge-unit'}]};
  if(/kind IN \('item'/.test(sql)){revisionReads++;return {rows:Array.from({length:31},(_,i)=>item('i'+String(i).padStart(2,'0'),{requiredLevel:i+1}))};}
  return {rows:[]};
 }};
 const h=knowledgeHandler(auth,pool);
 const call=(url,authorization='Bearer '+token,method='GET')=>h({url,method,headers:{authorization}},url.split('?')[0]);
 assert.equal(await call('/other'),null);
 assert.equal((await call('/api/v1/knowledge','bad')).status,401);
 assert.equal((await call('/api/v1/knowledge','Bearer '+token,'POST')).status,405);
 for(const q of ['kind=quest','kind=__proto__','page=0','page=1.5','from=x','q='+'a'.repeat(101)])assert.equal((await call('/api/v1/knowledge?'+q)).status,400,q);
 assert.equal(revisionReads,0);
 const list=(await call('/api/v1/knowledge')).body;
 assert.equal(list.entries.length,30);assert.equal(list.hasNext,true);assert.equal(list.entries[0].sources,undefined);
 assert.deepEqual((await call('/api/v1/knowledge?from=30')).body.entries.map(e=>e.requiredLevel),[30,31]);
 assert.equal((await call('/api/v1/knowledge?id=i00')).body.entry.name,'N-i00');
 assert.equal((await call('/api/v1/knowledge?id=nope')).status,404);
 assert.equal(revisionReads,1);
});

test('identical twins are one entry with every source; other namesakes get a distinguishing hint; departments split by set and slot',async()=>{
 const gear=(id,extra)=>item(id,{name:'Opaska',slot:'opaska',image:'assets/items/a.png',stackable:false,...extra});
 const definitions=[gear('band',{}),gear('quest-band',{}),gear('band-500',{requiredLevel:500}),gear('band-pvp',{requiredLevel:7,category:'pvp',image:'assets/items/b.png'}),item('dust',{}),
  enemy('forest:mob:0',{drops:rows(['band',5])}),enemy('forest:mob:1',{drops:rows(['quest-band',5])}),rule('knowledge',defaultKnowledgeRules())];
 const index=buildKnowledge(definitions);
 assert.equal(index.items.has('quest-band'),false);assert.equal(index.aliases.get('quest-band'),'band');
 assert.deepEqual(index.items.get('band').sources.map(s=>s.path[0].id).sort(),['enemy:forest:mob:0','enemy:forest:mob:1']);
 assert.equal(index.enemies.get('enemy:forest:mob:1').drops[0].id,'band');
 assert.deepEqual(['band','band-500','band-pvp'].map(id=>index.items.get(id).name),['Opaska (poz. 1)','Opaska (poz. 500)','Opaska (poz. 7)']);
 assert.equal(buildKnowledge([...definitions.slice(0,-1),rule('knowledge',{...defaultKnowledgeRules(),hiddenItems:['quest-band']})]).items.has('band'),false);

 const pool={query:async sql=>/SELECT id FROM content_revisions/.test(sql)?{rows:[{id:'rev-knowledge-departments'}]}:{rows:/kind IN \('item'/.test(sql)?definitions:[]}};
 const call=async query=>(await knowledgeHandler(auth,pool)({url:'/api/v1/knowledge?'+query,method:'GET',headers:{authorization:'Bearer '+token}},'/api/v1/knowledge'));
 const bands=(await call('dept=zbroje&slot=nope')).body;
 assert.deepEqual([bands.set,bands.sets,bands.slot,bands.entries.map(e=>e.id)],['pvm',['pvm','pvp'],'opaska',['band','band-500']]);
 assert.deepEqual((await call('dept=zbroje&set=pvp')).body.entries.map(e=>e.id),['band-pvp']);
 assert.deepEqual((await call('dept=materialy')).body.entries.map(e=>e.id),['dust']);
 assert.equal((await call('id=quest-band')).body.entry.id,'band');
 assert.equal((await call('dept=inny')).status,400);
});

test('all four Zen beans are listed even without a drop; item values are marked as base, PvM and PvP apart',()=>{
 const beans=['zen-bean-red','zen-bean-blue','zen-bean-green','zen-bean-purple'];
 const definitions=[...beans.map(id=>item(id,{slot:'quest'})),item('rod',{slot:'bron',stackable:false,base:{attackMax:6,attackMin:5}}),rule('knowledge',defaultKnowledgeRules())];
 const index=buildKnowledge(definitions);
 assert.deepEqual(beans.filter(id=>!index.bonuses.has('effect:'+id)),[]);
 assert.equal(index.bonuses.get('effect:zen-bean-green').itemId,undefined);
 assert.deepEqual(index.bonuses.get('attackRange').rows.map(r=>[r.label.split(' (')[0],r.value]),[['Na przedmiocie w PvM','5'],['Na przedmiocie w PvP','6']]);
});

test('every bonus the game can put on an item has a Polish description',()=>{
 const keys=[...Object.keys(creatorBonuses()),
  ...Object.keys(planBonusCatalog()),...Object.values(pvpPools).flat().map(b=>b[0]),...lostPool.map(b=>b.key),
  ...Object.entries(kiBonuses).flatMap(([k,b])=>b.keys??[k]),...Object.values(markTypes).flatMap(t=>t.stats)];
 const described=new Set(bonusDefaults.filter(e=>e.name&&e.text).map(e=>e.id));
 assert.deepEqual([...new Set(keys.filter(k=>!described.has(bonusIdOf(k))))],[]);
});

test('bonus entries show where and how much, follow creator settings; upgrades list smith levels',()=>{
 const definitions=[{kind:'race',id:'saiyan',data:{name:'Saiyan'}},item('band',{slot:'opaska',stackable:false,base:{critChance:5}}),item('band2',{slot:'bron',stackable:false,base:{critChance:9}}),item('zen-bean-red'),
  enemy('forest:mob:0',{drops:rows(['band',5])})];
 const make=settings=>buildKnowledge([...definitions,rule('knowledge',{...defaultKnowledgeRules(),...settings})]);
 const index=make({});
 assert.deepEqual(index.undescribed,[]);
 const crit=index.bonuses.get('critChance');
 assert.ok(crit.rows.some(r=>r.value==='5–9%'||r.value==='5%'),JSON.stringify(crit.rows));
 assert.equal(index.bonuses.get('effect:zen-bean-red').name,'N-zen-bean-red');
 const {groups:[{steps}]}=index.upgrade('band');
 assert.equal(steps[0].level,1);assert.equal(typeof steps[0].chance,'number');
 assert.equal(index.upgrade('zen-bean-red'),null);
 const changed=make({bonuses:{critChance:{name:'Kryt',text:'Własny opis.'},'effect:zen-bean-red':{hidden:true}},order:['critDamage','critChance']});
 assert.deepEqual([changed.bonuses.get('critChance').name,changed.bonuses.get('critChance').text],['Kryt','Własny opis.']);
 assert.equal(changed.bonuses.has('effect:zen-bean-red'),false);
 const ok={...defaultKnowledgeRules(),bonuses:{critChance:{name:'Kryt'}},order:['critChance']};
 assert.deepEqual(validateKnowledgeRules(ok),ok);
 for(const change of [{bonuses:{x:{inne:1}}},{bonuses:{x:{hidden:'tak'}}},{order:'x'}])
  assert.throws(()=>validateKnowledgeRules({...ok,...change}),/invalid_content_definition/,JSON.stringify(change));
});
