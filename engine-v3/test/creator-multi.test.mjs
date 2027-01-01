import test from 'node:test';
import assert from 'node:assert/strict';
import {filterEntries,pickMany,setPickContext} from '../public/creator-multi.mjs';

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
 const node=tag=>({tag,children:[],dataset:{},value:'',listeners:{},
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
