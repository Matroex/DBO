import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createTowerAnimator,createTowerScene,createTowerHud,tileState,foeArt,floorArt} from '../public/manual-tower-view.mjs';
import {spriteDirection} from '../src/client/movement-input.mjs';

const tower=(patch={},foe={})=>({floor:1,floors:5,position:0,heroMs:0,dodgeMs:0,charge:null,form:null,slots:[{readyMs:0}],
 foes:[{name:'Rycerz wieży',z:115,hp:100,max:100,boss:false,windupMs:null,...foe}],...patch});

test('[52e] zapowiedź, atak i śmierć wroga idą w kolejności klatek z LISTA.md',()=>{
 const a=createTowerAnimator();
 a.update(tower(),500,0);
 assert.equal(a.frame(0).foes[0].frame,0);
 a.update(tower({},{windupMs:800}),500,10);
 assert.equal(a.frame(10).foes[0].frame,8);
 assert.equal(a.frame(760).foes[0].frame,23);
 a.update(tower(),400,810);
 const hit=a.frame(810);
 assert.equal(hit.foes[0].frame,24);
 assert.equal(hit.hero.frame,33);
 a.update(tower({heroMs:900},{hp:0}),400,2000);
 assert.equal(a.frame(2000).hero.frame,0);
 assert.equal(a.frame(2150).foes[0].frame,36);
 assert.equal(a.frame(2800).foes[0].frame,47);
 assert.equal(a.frame(3100).foes.length,0);
});

test('[52e] technika ładuje, wypuszcza pocisk od klatki 20 i rozbłyskuje na celu',()=>{
 const a=createTowerAnimator();
 a.update(tower(),500,0);
 a.update(tower({heroMs:900,slots:[{readyMs:4000}]}),500,100);
 assert.equal(a.frame(100).hero.frame,8);
 assert.equal(a.frame(100).shots.length,0);
 assert.equal(a.frame(700).hero.frame,20);
 assert.equal(a.frame(750).shots.length,1);
 assert.equal(a.frame(950).impacts.length,1);
});

test('[52d] odnowienie ma pierwszeństwo przed brakiem KI',()=>{
 assert.deepEqual(tileState(6000,3000,500,100),{state:'cooldown',share:.5,seconds:3});
 assert.equal(tileState(undefined,0,500,100).state,'noki');
 assert.equal(tileState(undefined,0,100,100).state,'ready');
});

test('[52b][52c] każde tło i przeciwnik pięter 1–5 ma plik',()=>{
 for(let floor=1;floor<=6;floor++){
  assert.ok(existsSync(new URL('../../assets/ui/wieza/tlo/pietro-'+floorArt(floor)+'.png',import.meta.url)));
  for(const [i,foe] of [{name:'Rycerz wieży'},{name:'Rycerz elity'},{name:'Strażnik wieży'},{boss:true}].entries())
   for(const folder of ['animacje','przeciwnicy'])assert.ok(existsSync(new URL('../../assets/ui/wieza/'+folder+'/'+foeArt(foe,i,floor)+'.png',import.meta.url)));
 }
});

function fakeHud(){
 const node=()=>({textContent:'',title:'',hidden:false,attrs:{},dataset:{},style:{values:{},setProperty(k,v){this.values[k]=v;}},
  classList:{toggle(){}},setAttribute(k,v){this.attrs[k]=v;},replaceChildren(...c){this.children=c;}});
 const named=new Map(),get=(map,key)=>map.get(key)??map.set(key,node()).get(key);
 const q=name=>{const el=get(named,name);el.parentElement??=node();return el;};
 const controls=node();
 const buttons=['walk','attack','dodge','s0','form'].map(action=>{
  const button=node(),parts=new Map(),art=['s0','form'].includes(action)?node():null;
  button.dataset.tower=action;button.parts=parts;button.art=art;
  button.querySelector=selector=>selector==='[data-technique]'?art:get(parts,selector);
  return button;
 });
 return {q,controls,button:action=>buttons.find(b=>b.dataset.tower===action),
  root:{querySelector:selector=>selector==='.tower-controls'?controls:q(/data-hud="([^"]+)"/.exec(selector)[1]),querySelectorAll:()=>buttons}};
}

test('[52d] panel pokazuje sloty, odnowienie, brak KI, cel i po walce chowa przyciski',()=>{
 const dom=fakeHud(),drawn=[];
 const hud=createTowerHud(dom.root,{format:String,techniqueImage:t=>{drawn.push(t.id);return t.id;}});
 const state={floor:2,floors:5,heroMs:0,dodgeMs:1000,form:{id:'ssj',name:'Super Saiyan',cost:900,turns:0,readyMs:0},
  slots:[{id:'kame',name:'Kamehameha',cost:50,readyMs:4000}],foes:[{name:'Dowódca',hp:40,max:80,boss:true}]};
 const hero={hp:70,maxHp:100,ki:100,maxKi:200};
 hud.update({tower:state,hero,name:'Goku',running:true,known:[]});
 assert.equal(dom.button('s0').dataset.state,'cooldown');
 assert.equal(dom.button('s0').title,'Kamehameha · 50 KI');
 assert.equal(dom.button('s0').parts.get('.tk-seconds').textContent,'4 s');
 assert.equal(dom.button('form').dataset.state,'noki');
 assert.equal(dom.button('walk').disabled,false);
 assert.equal(dom.q('target').textContent,'Cel: Dowódca, boss');
 assert.equal(dom.q('foe').textContent,'HP  40 / 80');
 assert.deepEqual(drawn,['kame','ssj']);
 hud.update({tower:{...state,foes:[{...state.foes[0],hp:0}]},hero,name:'Goku',running:false,known:[]});
 assert.equal(dom.controls.hidden,true);
 assert.equal(dom.q('foe').parentElement.hidden,true);
 assert.deepEqual(drawn,['kame','ssj'],'ikona nie jest budowana przy każdym stanie');
});

test('[52] przy „Naprzód” postać idzie przodem: wiersz arkusza chodu „w prawo”',t=>{
 const drawn=[],walk={complete:true,naturalWidth:320};
 const ctx=new Proxy({drawImage:(...args)=>drawn.push(args)},{get:(o,k)=>o[k]??(()=>{}),set:()=>true});
 const saved={Image:globalThis.Image,ResizeObserver:globalThis.ResizeObserver};
 globalThis.Image=class{};globalThis.ResizeObserver=class{observe(){}};
 t.after(()=>Object.assign(globalThis,saved));
 const scene=createTowerScene({getContext:()=>ctx,offsetParent:null},{walkSprite:()=>walk,format:String});
 scene.update(tower(),500,'majin',true);
 scene.update(tower({position:10}),500,'majin',true);
 const right=spriteDirection({mapId:1,x:0,y:0},{mapId:1,x:1,y:0});
 assert.equal(drawn.length,2);
 for(const args of drawn)assert.equal(args[2],right*96);
});
