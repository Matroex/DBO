// Aktywności → World Bossy: karty bossów z lokalizacją, podróżą i podglądem łupu.
import {artSource} from '/legacy-ui.mjs';
import {baseBonusLines} from '/bonus-labels.mjs';
const node=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const clock=ms=>{const s=Math.ceil(ms/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':');};
const percent=new Intl.NumberFormat('pl-PL',{maximumFractionDigits:2});
const picture=src=>{const img=node('img');img.alt='';if(src)img.src=src;img.onerror=()=>img.remove();return img;};
const bossArt=path=>path.startsWith('assets/')?'/engine-art/'+path.slice(7):'';
export function initWorldBossPage({api,characterId,travel,openWorld,claimed}){
 const $=id=>document.getElementById(id),page=()=>document.querySelector('section[data-page="world-bosses"]');
 let bosses=[],group={bosses:[],rewards:[]},route=null,loadedAt=0,timer=0,request=0,owner=null;
 const stop=()=>{clearInterval(timer);timer=0;};
 async function load(){
  const hero=characterId(),ticket=++request;if(!hero)return;
  try{
   const [board,state,giants]=await Promise.all([api.worldBosses(hero),api.travel(hero),api.groupBosses(hero)]);
   if(ticket!==request||hero!==characterId())return;
   bosses=board.bosses;group=giants;route=state;owner=hero;loadedAt=Date.now();$('worldBossStatus').textContent=bosses.length?'':'Brak World Bossów.';render();
  }catch{if(ticket===request){loadedAt=Date.now();$('worldBossStatus').textContent=$('groupBossStatus').textContent='Nie udało się połączyć z serwerem.';}}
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
 const lasts=boss=>Math.max(0,boss.leavesMs-(Date.now()-loadedAt));
 const stateText=boss=>left(boss)?'Odradza się: '+clock(left(boss)):!boss.mapId?'Niedostępny':boss.maxHp?'Żyje · HP '+percent.format(100*boss.hp/boss.maxHp)+'% · zniknie za '+clock(lasts(boss)):'Żyje'+(boss.fighting?' (w walce)':'');
 function render(){
  $('groupBossStatus').textContent=group.bosses.length||group.rewards.length?'':'Brak Światowych World Bossów.';
  $('groupBossRewards').replaceChildren(...group.rewards.map(rewardRow));
  $('groupBossCards').replaceChildren(...group.bosses.map(card));
  $('worldBossCards').replaceChildren(...bosses.map(card));
 }
 function rewardRow(reward){
  const row=node('div','group-boss-reward'),button=node('button','','Odbierz');button.type='button';
  row.append(node('strong','',reward.name+' — '+percent.format(reward.damagePct)+'% obrażeń'));
  for(const item of reward.items){const entry=node('span');entry.append(picture(artSource(item.image)),item.name+' ×'+item.quantity);row.append(entry);}
  button.onclick=async()=>{
   const hero=characterId();button.disabled=true;
   try{group=await api.claimGroupBoss(hero,reward.bossId,reward.cycle);if(hero!==characterId())return;render();claimed();}
   catch(error){button.disabled=false;$('groupBossStatus').textContent=error.message==='inventory_full'?'Brak miejsca w plecaku.':error.message==='group_boss_no_reward'?'Ta nagroda została już odebrana.':'Nie udało się odebrać nagrody.';}
  };
  row.append(button);return row;
 }
 function card(boss){
   const card=node('article','world-boss-card'),text=node('div','world-boss-info'),art=node('div','world-boss-art');
   const lens=node('button','world-boss-lens','🔍');lens.type='button';lens.title='Łup: '+boss.name;lens.setAttribute('aria-label','Łup: '+boss.name);lens.onclick=()=>showLoot(boss);
   art.append(picture(bossArt(boss.image)));
   const state=node('p','world-boss-state'+(left(boss)?' is-dead':''),'Boss aktualnie: '+stateText(boss));state.dataset.boss=boss.id;
   text.append(node('h3','',boss.name),node('p','','Lvl '+boss.level),node('p','','Aktualna lokalizacja: '+(boss.mapName??'—')),state);
   if(boss.damagePct>0)text.append(node('p','','Twoje obrażenia: '+percent.format(boss.damagePct)+'%'));
   text.append(travelButton(boss));
   card.append(art,text,lens);return card;
 }
 function showLoot(boss){
  const dialog=node('dialog','market-dialog world-boss-loot'),close=node('button','','Zamknij');close.type='button';close.onclick=()=>dialog.close();
  dialog.setAttribute('aria-label','Łup: '+boss.name);dialog.onclose=()=>dialog.remove();
  const essence=node('div','world-boss-essence');
  if(boss.essence){
   essence.append(picture(artSource(boss.essence.image)),node('strong','',boss.essence.name));
   for(const line of baseBonusLines(boss.essence.base,value=>percent.format(value)))essence.append(node('small','',line));
   essence.append(node('small','','Wartości dla jakości Pospolitej. Jedna za każde pokonanie.'));
  }
  const note=!boss.loot.length?'Ten boss nie ma jeszcze '+(boss.essence?'innych ':'')+'przedmiotów.':(boss.pool?'Pula: '+boss.pool+' losowań, dzielona według obrażeń (od 1% co najmniej jedno). Szansa dotyczy jednego losowania.':'Losowań z listy: '+boss.lootRolls+'. Szansa dotyczy całego pokonania.');
  const list=node('div','world-drop-items');
  for(const drop of boss.loot){
   const row=node('div','world-drop-item');
   row.append(picture(artSource(drop.image)),node('small','',drop.name+(drop.quantity>1?' ×'+drop.quantity:'')+' — '+drop.word));
   list.append(row);
  }
  dialog.append(node('h3','',boss.name),essence,node('p','',note),list,close);
  document.body.append(dialog);dialog.showModal();
 }
 function tick(){
  if(page().hidden||owner&&owner!==characterId())return stop();
  if(Date.now()-loadedAt>=10000||[...bosses,...group.bosses].some(b=>b.respawnMs&&!left(b)&&Date.now()-loadedAt>=1000))return void load();
  for(const [host,list] of [['worldBossCards',bosses],['groupBossCards',group.bosses]])for(const line of $(host).querySelectorAll('.world-boss-state')){
   const boss=list.find(b=>b.id===line.dataset.boss);if(boss&&(boss.respawnMs||boss.leavesMs))line.textContent='Boss aktualnie: '+stateText(boss);
  }
 }
 for(const tab of document.querySelectorAll('[data-boss-tab]'))tab.onclick=()=>{
  for(const other of document.querySelectorAll('[data-boss-tab]'))other.setAttribute('aria-pressed',String(other===tab));
  for(const panel of document.querySelectorAll('[data-boss-panel]'))panel.hidden=panel.dataset.bossPanel!==tab.dataset.bossTab;
 };
 return {show(){stop();if(owner!==characterId()){bosses=[];group={bosses:[],rewards:[]};for(const host of ['worldBossCards','groupBossCards','groupBossRewards'])$(host).replaceChildren();}loadedAt=Date.now();void load();timer=setInterval(tick,1000);}};
}
