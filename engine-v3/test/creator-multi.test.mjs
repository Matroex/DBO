import test from 'node:test';
import assert from 'node:assert/strict';
import {filterEntries,pickMany,setPickContext,listLimits} from '../public/creator-multi.mjs';
import {chestForm} from '../public/chest-form.mjs';
import {jsonForm} from '../public/json-form.mjs';
import {knowledgeForm} from '../public/knowledge-form.mjs';
import {emptyShopRules,validateShopRules} from '../src/content/shop-rules.mjs';
import {emptyHunterRules,validateHunterRules} from '../src/content/hunter-rules.mjs';
import {legacyPowerTowerRules,validatePowerTowerRules} from '../src/content/power-tower-rules.mjs';
import {legacyDailyRules,validateDailyRules} from '../src/content/daily-rules.mjs';
import {legacyUsableRules,validateUsableRules} from '../src/content/usable-rules.mjs';
import {legacyHighTowerRules,validateHighTowerRules} from '../src/content/high-tower-rules.mjs';
import {defaultFishingRules,validateFishingRules} from '../src/content/fishing-rules.mjs';
import {validateChestRules} from '../src/content/chest-rules.mjs';
import {defaultKnowledgeRules,validateKnowledgeRules} from '../src/content/knowledge-rules.mjs';

test('wyszukiwanie, dział i poziom zawężają listę wyboru',()=>{
 const entries=[{id:'luk',name:'Łuk',categories:['pvm'],level:100},{id:'miecz',name:'Miecz',categories:['pvm']},{id:'ruda',name:'Ruda',categories:['materials'],level:1}];
 const ids=filter=>filterEntries(entries,filter).map(e=>e.id);
 assert.deepEqual(ids({query:'łuk'}),['luk']);
 assert.deepEqual(ids({query:'luk'}),['luk']);
 assert.deepEqual(ids({category:'pvm'}),['luk','miecz']);
 assert.deepEqual(ids({min:'2'}),['luk']);
 assert.deepEqual(ids({max:'1'}),['miecz','ruda']);
});

// Tyle DOM, ile używa okno wyboru.
function fakeDocument(){
 const node=tag=>({tag,children:[],querySelector(name){return this.children.find(c=>c.tag===name);},prepend(item){this.children.unshift(item);},dataset:{},value:'',listeners:{},
  append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
  setAttribute(){},addEventListener(type,listener){this.listeners[type]=listener;},showModal(){},close(){this.closed=true;},remove(){},focus(){},
  get valueAsNumber(){return this.value===''?NaN:Number(this.value);},
  checkValidity(){const n=Number(this.value);return this.value===''?!this.required:!(this.min!==undefined&&n<Number(this.min));}});
 const document={body:node('body'),createElement:node};
 globalThis.document=document;globalThis.Option=function(text,value){return Object.assign(node('option'),{text,value});};
 return document;
}
const all=node=>[node,...(node.children??[]).flatMap(all)];

test('zaznacz widoczne pomija pozycje z listy i pilnuje limitu, a wartości idą do wszystkich dodanych',t=>{
 const document=fakeDocument();t.after(()=>{delete globalThis.document;delete globalThis.Option;});
 setPickContext({});
 const calls=[];
 pickMany({options:[['a','A [a]'],['b','B [b]'],['c','C [c]'],['d','D [d]']],taken:['a'],limit:2,
  fields:[{key:'chancePct',label:'Szansa (%)',value:1,min:0},{key:'price',label:'Cena',min:1,optional:true}],
  add:(ids,values)=>calls.push([ids,values])});
 const dialog=document.body.children[0],nodes=all(dialog),button=text=>nodes.find(n=>n.tag==='button'&&n.textContent?.startsWith(text));
 const [chance]=nodes.filter(n=>n.tag==='input'&&n.required!==undefined);
 assert.equal(nodes.find(n=>n.dataset.value==='a').disabled,true);
 button('Zaznacz wszystkie widoczne').onclick();
 chance.value='-1';button('Dodaj zaznaczone').onclick();
 assert.deepEqual(calls,[]);
 chance.value='2.5';button('Dodaj zaznaczone').onclick();
 assert.deepEqual(calls,[[['b','c'],{chancePct:2.5}]]);
 assert.equal(dialog.closed,true);
});

const ids=n=>Array.from({length:n},(_,i)=>'item-'+i);
const defaultChestRules=()=>({chests:[{chestId:'skrzynia',keyId:'klucz',chestChancePct:1,keyChancePct:1,pool:[{itemId:'x',quantity:1,weight:1}]}],bossChests:[]});

test('limity okna to dokładnie tyle pozycji, ile przyjmują walidatory',()=>{
 const drop=itemId=>({itemId,quantity:1,chancePct:1}),stack=itemId=>({itemId,quantity:1}),bait=itemId=>({itemId,price:1,catchPct:1,rarePct:1});
 const cases={
  shopStock:[validateShopRules,emptyShopRules,(d,rows)=>{d.traders=[{id:'t',name:'T',greeting:'',stock:rows}];},itemId=>({itemId,price:1})],
  hunterRewards:[validateHunterRules,emptyHunterRules,(d,rows)=>{d.quests[0].rewards=rows;},item=>({type:'item',item,amount:1})],
  hunterPool:[validateHunterRules,emptyHunterRules,(d,rows)=>{d.quests.find(q=>q.type==='deliver').pool=rows;},stack],
  towerDrops:[validatePowerTowerRules,legacyPowerTowerRules,(d,rows)=>{d.drops=[{fromFloor:1,toFloor:2,mob:rows,boss:[]}];},drop],
  towerRewardItems:[validatePowerTowerRules,legacyPowerTowerRules,(d,rows)=>{d.rewards=[{floor:1,gold:0,zeni:0,items:rows}];},stack],
  dailyRewardItems:[validateDailyRules,legacyDailyRules,(d,rows)=>{d.tasks[0].reward.items=rows;},stack],
  container:[validateUsableRules,legacyUsableRules,(d,rows)=>{d.containers['quest-starter-gift']=rows;},stack],
  highTower:[validateHighTowerRules,legacyHighTowerRules,(d,rows)=>{d.contents=rows;},itemId=>({itemId,quantity:1,weight:1})],
  fishingShell:[validateFishingRules,defaultFishingRules,(d,rows)=>{d.shell=rows;},itemId=>({itemId,weight:1})],
  fishingBaits:[validateFishingRules,defaultFishingRules,(d,rows)=>{d.baits=rows;},bait],
  chestPool:[validateChestRules,defaultChestRules,(d,rows)=>{d.chests[0].pool=rows;},itemId=>({itemId,quantity:1,weight:1})],
  knowledgeHidden:[validateKnowledgeRules,defaultKnowledgeRules,(d,rows)=>{d.hiddenItems=rows;},id=>id]
 };
 for(const [name,[validate,defaults,put,row]] of Object.entries(cases)){
  const data=length=>{const d=structuredClone(defaults());put(d,ids(length).map(row));return d;};
  assert.doesNotThrow(()=>validate(data(listLimits[name])),name);
  assert.throws(()=>validate(data(listLimits[name]+1)),name);
 }
});

// Klika „+ Dodaj wiele…”, zaznacza wszystko i dodaje z domyślnymi wartościami.
function addAll(document,button){
 button.onclick();
 const dialog=document.body.children.at(-1),nodes=all(dialog),by=text=>nodes.find(n=>n.tag==='button'&&n.textContent?.startsWith(text));
 by('Zaznacz wszystkie widoczne').onclick();by('Dodaj zaznaczone').onclick();
 return nodes.filter(n=>n.tag==='input'&&n.required!==undefined);
}
const multi=host=>all(host).filter(n=>n.className==='multi-add');
function setup(t){
 const document=fakeDocument();t.after(()=>{delete globalThis.document;delete globalThis.Option;});
 setPickContext({});return document;
}

test('formularze reguł dopisują wpisy w swoim formacie, do limitu, z liczbami odrzucającymi 0 i ułamki',t=>{
 const document=setup(t),items=ids(25).map(id=>[id,id]);
 let data={tasks:[{reward:{items:[{itemId:'item-0',quantity:3}]}}]};
 const host=document.createElement('div');jsonForm(host,data,{items});
 const [quantity]=addAll(document,multi(host)[0]);
 const rows=data.tasks[0].reward.items;
 assert.equal(rows.length,listLimits.dailyRewardItems);
 assert.deepEqual(rows.slice(0,2),[{itemId:'item-0',quantity:3},{itemId:'item-1',quantity:1}]);
 assert.deepEqual([quantity.min,quantity.step],['1','1']);
});

test('szkatułka i Baza wiedzy dopisują wpisy, które przechodzą walidator',t=>{
 const document=setup(t),items=ids(3).map(id=>({id,data:{name:id}}));
 const chests=structuredClone(defaultChestRules());chests.chests=[chests.chests[0]];chests.chests[0].pool=[];chests.bossChests=[];
 const chestHost=document.createElement('div');chestForm(chestHost,chests,{items});
 addAll(document,multi(chestHost)[0]);
 assert.deepEqual(chests.chests[0].pool,ids(3).map(itemId=>({itemId,quantity:1,weight:1})));
 validateChestRules(chests);
 const knowledge=structuredClone(defaultKnowledgeRules()),host=document.createElement('div');
 knowledgeForm(host,knowledge,{items:items.map(d=>[d.id,d.id])});
 addAll(document,multi(host)[0]);
 assert.deepEqual(knowledge.hiddenItems,ids(3));
 validateKnowledgeRules(knowledge);
});
