import {createPlayerApi} from '/player-api.mjs';
const api=createPlayerApi(),$=id=>document.getElementById(id);
const labels={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',gold:'Złoto',zeni:'Zeni',dragon_coin:'Smocze monety'};
const quality={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny'};
const slots=['bron','opaska','kolczyki','naszyjnik','zbroja','rekawice','pas','pierscien','buty','chi','symbol','stroj','esencja','scouter'];
const options=(id,values)=>$(id).replaceChildren(...values.map(([value,label])=>new Option(label,value)));
options('attribute',Object.entries(labels).slice(0,5));options('hours',[1,2,3,4,5,6].map(n=>[n,n]));options('minutes',[1,5,30,60,120].map(n=>[n,n]));options('slot',slots.map(s=>[s,s]));
let busy=false,view=null;
const id=()=>$('character').value;
function lines(target,values){$(target).replaceChildren(...values.map(value=>{const p=document.createElement('p');p.textContent=value;return p;}));}
function render(){
 $('auth').hidden=api.authenticated();$('roster').hidden=!api.authenticated();$('game').hidden=!api.authenticated()||!view;
 for(const b of document.querySelectorAll('button'))b.disabled=busy;
 $('character').disabled=busy;
 if(!view)return;
 const {profile:p,inventory,training:t,spirit:s}=view;
 lines('profile',[p.name+' · poziom '+p.level,'EXP: '+p.experience,...Object.entries(p.stats).map(([k,v])=>(labels[k]??k)+': '+v),...Object.entries(p.baseVitals??{}).map(([k,v])=>k+': '+v),...Object.entries(p.wallets).map(([k,v])=>(labels[k]??k)+': '+v)]);
 const items=inventory.items??[],previous=$('item').value;
 const describe=i=>i.definition_id+' +'+i.upgrade_level+' · '+(quality[i.quality_id]??i.quality_id)+' ×'+i.quantity+' · '+(i.equipment_slot??'slot '+(i.bag_slot+1));
 options('item',items.filter(i=>i.bag_slot!==null).map(i=>[i.id,describe(i)]));if([...$('item').options].some(o=>o.value===previous))$('item').value=previous;
 lines('items',items.map(describe));$('move').disabled=$('equip').disabled=busy||!$('item').value;
 lines('training',t?[labels[t.parameters.attribute]??t.parameters.attribute,'Koniec: '+new Date(t.ends_at).toLocaleString('pl-PL'),'Nagroda: '+t.parameters.reward]:['Brak aktywnego treningu']);
 $('train').disabled=busy||!!t||s.session?.status==='active';$('claim').disabled=busy||!t?.ready;$('cancelTraining').disabled=busy||!t||t.ready;
 lines('spirit',['Poziom '+s.state.level+' · punkty: '+s.state.points,s.unlocked?'Odblokowany':'Wymagane zadanie Genialnego Żółwia',...Object.entries(s.state.bonuses).map(([k,v])=>k+': '+v+'/5'),...(s.session?.status==='active'?['Koniec: '+new Date(s.session.ends_at).toLocaleString('pl-PL')]:[])]);
 $('learn').disabled=busy||!s.unlocked||s.state.level>=36||s.session?.status==='active'||!!t;$('cancelSpirit').disabled=busy||s.session?.status!=='active';
}
async function refresh(){view=id()?await api.snapshot(id()):null;}
async function roster(){const previous=id(),characters=await api.characters();options('character',characters.map(c=>[c.id,c.name+' · '+c.level]));if(characters.some(c=>c.id===previous))$('character').value=previous;await refresh();}
async function run(fn){if(busy)return;busy=true;render();$('status').textContent='';try{await fn();}catch(e){$('status').textContent='Błąd: '+e.message;if(!api.authenticated()){view=null;options('character',[]);}}finally{busy=false;render();}}
$('login').onsubmit=e=>{e.preventDefault();const {login,password}=Object.fromEntries(new FormData(e.currentTarget)),register=e.submitter?.value==='register';e.currentTarget.reset();run(async()=>{if(register)await api.register(login,password);await api.login(login,password);await roster();});};
$('create').onsubmit=e=>{e.preventDefault();const {name,raceId}=Object.fromEntries(new FormData(e.currentTarget));run(async()=>{await api.create(name,raceId);await roster();});};
$('logout').onclick=()=>run(async()=>{try{await api.logout();}finally{view=null;options('character',[]);}});
$('character').onchange=()=>{view=null;run(refresh);};$('refresh').onclick=()=>run(refresh);
const command=fn=>()=>run(async()=>{await fn();await refresh();});
$('move').onclick=command(()=>api.move(id(),$('item').value,Number($('bagSlot').value)-1));
$('equip').onclick=command(()=>api.equip(id(),$('item').value,$('set').value,$('slot').value));
$('unequip').onclick=command(()=>api.unequip(id(),$('set').value,$('slot').value));
$('train').onclick=command(()=>api.startTraining(id(),$('attribute').value,Number($('hours').value)));
$('claim').onclick=command(()=>api.finishTraining(id(),view.training.id));
$('cancelTraining').onclick=command(()=>api.finishTraining(id(),view.training.id,true));
$('learn').onclick=command(()=>api.startSpirit(id(),Number($('minutes').value)));
$('cancelSpirit').onclick=command(()=>api.cancelSpirit(id()));
render();
