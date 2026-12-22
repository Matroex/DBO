// Aktywności → World Bossy: karty bossów z lokalizacją, podróżą i podglądem łupu.
import {artSource} from '/legacy-ui.mjs';
import {baseBonusLines} from '/bonus-labels.mjs';
const node=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const clock=ms=>{const s=Math.ceil(ms/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');};
const percent=new Intl.NumberFormat('pl-PL',{maximumFractionDigits:2});
const picture=src=>{const img=node('img');img.alt='';if(src)img.src=src;img.onerror=()=>img.remove();return img;};
const bossArt=path=>path.startsWith('assets/')?'/engine-art/'+path.slice(7):'';
export function initWorldBossPage({api,characterId,travel,openWorld}){
 const $=id=>document.getElementById(id),page=()=>document.querySelector('section[data-page="world-bosses"]');
 let bosses=[],route=null,loadedAt=0,timer=0,request=0,owner=null;
 const stop=()=>{clearInterval(timer);timer=0;};
 async function load(){
  const hero=characterId(),ticket=++request;if(!hero)return;
  try{
   const [board,state]=await Promise.all([api.worldBosses(hero),api.travel(hero)]);
   if(ticket!==request||hero!==characterId())return;
   bosses=board.bosses;route=state;owner=hero;loadedAt=Date.now();$('worldBossStatus').textContent=bosses.length?'':'Brak World Bossów.';render();
  }catch{if(ticket===request){loadedAt=Date.now();$('worldBossStatus').textContent='Nie udało się połączyć z serwerem.';}}
 }
 const left=boss=>Math.max(0,boss.respawnMs-(Date.now()-loadedAt));
 function travelButton(boss){
  const button=node('button','world-boss-go','Podróżuj do bossa');button.type='button';
  const here=boss.mapId&&boss.mapId===route?.current;
  const reason=!boss.mapId?'Boss jest teraz niedostępny':here?'':route?.travel?'Postać już leci':!route?.unlocked?'Potrzebujesz Magicznej lub Mrocznej Chmurki':!route.maps.some(m=>m.id===boss.mapId)?'Nie znasz jeszcze tej lokacji':'';
  if(here)button.textContent='Idź na mapę';
  // render() w play.mjs włącza wszystkie przyciski bez data-pending="1".
  button.disabled=!!reason;button.dataset.pending=reason?'1':'0';
  button.onclick=()=>here?openWorld():travel(boss.mapId);
  const box=node('div');box.append(button);if(reason&&boss.mapId)box.append(node('small','world-boss-reason',reason));
  return box;
 }
 const stateText=boss=>left(boss)?'Odradza się: '+clock(left(boss)):boss.mapId?'Żyje'+(boss.fighting?' (w walce)':''):'Niedostępny';
 function render(){
  $('worldBossCards').replaceChildren(...bosses.map(boss=>{
   const card=node('article','world-boss-card'),text=node('div','world-boss-info'),art=node('div','world-boss-art');
   const lens=node('button','world-boss-lens','🔍');lens.type='button';lens.title='Łup: '+boss.name;lens.setAttribute('aria-label','Łup: '+boss.name);lens.onclick=()=>showLoot(boss);
   art.append(picture(bossArt(boss.image)));
   const state=node('p','world-boss-state'+(left(boss)?' is-dead':''),'Boss aktualnie: '+stateText(boss));state.dataset.boss=boss.id;
   text.append(node('h3','',boss.name),node('p','','Lvl '+boss.level),node('p','','Aktualna lokalizacja: '+(boss.mapName??'—')),state,travelButton(boss));
   card.append(art,text,lens);return card;
  }));
 }
 function showLoot(boss){
  const dialog=node('dialog','market-dialog world-boss-loot'),close=node('button','','Zamknij');close.type='button';close.onclick=()=>dialog.close();
  dialog.setAttribute('aria-label','Łup: '+boss.name);dialog.onclose=()=>dialog.remove();
  const essence=node('div','world-boss-essence');essence.append(picture(artSource(boss.essence.image)),node('strong','',boss.essence.name));
  for(const line of baseBonusLines(boss.essence.base,value=>percent.format(value)))essence.append(node('small','',line));
  essence.append(node('small','','Wartości dla jakości Pospolitej. Jedna za każde pokonanie.'));
  const list=node('div','world-drop-items');
  for(const drop of boss.loot){
   const row=node('div','world-drop-item');
   row.append(picture(artSource(drop.image)),node('small','',drop.name+(drop.quantity>1?' ×'+drop.quantity:'')+' — '+percent.format(drop.chancePct)+'%'));
   list.append(row);
  }
  dialog.append(node('h3','',boss.name),essence,node('p','',boss.loot.length?'Losowań z listy: '+boss.lootRolls+'. Szansa dotyczy jednego losowania.':'Ten boss nie ma jeszcze innych przedmiotów.'),list,close);
  document.body.append(dialog);dialog.showModal();
 }
 function tick(){
  if(page().hidden||owner&&owner!==characterId())return stop();
  if(Date.now()-loadedAt>=10000||bosses.some(b=>b.respawnMs&&!left(b)&&Date.now()-loadedAt>=1000))return void load();
  for(const line of document.querySelectorAll('#worldBossCards .world-boss-state')){
   const boss=bosses.find(b=>b.id===line.dataset.boss);if(boss&&boss.respawnMs)line.textContent='Boss aktualnie: '+stateText(boss);
  }
 }
 for(const tab of document.querySelectorAll('[data-boss-tab]'))tab.onclick=()=>{
  for(const other of document.querySelectorAll('[data-boss-tab]'))other.setAttribute('aria-pressed',String(other===tab));
  for(const panel of document.querySelectorAll('[data-boss-panel]'))panel.hidden=panel.dataset.bossPanel!==tab.dataset.bossTab;
 };
 return {show(){stop();if(owner!==characterId()){bosses=[];$('worldBossCards').replaceChildren();}loadedAt=Date.now();void load();timer=setInterval(tick,1000);}};
}
