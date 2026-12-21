// Górny pasek: co robi postać oraz guziki Discord, czat i poczta.
const $=id=>document.getElementById(id);
const clock=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),p=n=>String(n).padStart(2,'0');return p(Math.floor(s/3600))+':'+p(Math.floor(s/60)%60)+':'+p(s%60);};
const share=(job,now)=>{const start=Date.parse(job.starts_at),end=Date.parse(job.ends_at);return end>start?Math.max(0,Math.min(1,(now-start)/(end-start))):0;};

// Jedna aktywność naraz, w tej kolejności: trening, rozwój duchowy, podróż, walka.
export function currentActivity(view,world,now=Date.now(),labels={},travel=null){
 const t=view?.training,s=view?.spirit?.session,b=world?.battle;
 if(t){
  const done=t.ready||Date.parse(t.ends_at)<=now;
  return {kind:'training',text:'Trening: '+(labels[t.parameters?.attribute]??t.parameters?.attribute??''),time:done?'zakończony':clock(Date.parse(t.ends_at)-now),progress:done?1:share(t,now),button:done?'Odbierz':'Zakończ'};
 }
 if(s?.status==='active'){
  const done=Date.parse(s.ends_at)<=now;
  return {kind:'spirit',text:'Rozwój duchowy',time:done?'zakończony':clock(Date.parse(s.ends_at)-now),progress:done?1:share(s,now),button:done?'Odbierz':'Zakończ'};
 }
 if(travel){
  const left=Math.max(0,travel.arrivesAt-now);
  return {kind:'travel',text:'Podróż: '+travel.name,time:clock(left),progress:Math.max(0,Math.min(1,1-left/travel.totalMs)),button:'Anuluj'};
 }
 if(b?.status==='running'){
  // Walka ma limit (domyślnie 12 h) liczony od startu; wieża ręczna nie ma go w danych.
  const left=b.maxDurationMs&&!b.manualTower?b.started+b.maxDurationMs-now:null;
  return {kind:'battle',text:'Walka',time:left===null?'trwa':clock(left),progress:left===null?0:Math.max(0,Math.min(1,1-left/b.maxDurationMs)),button:'Zakończ'};
 }
 if(b?.status==='finished'&&!b.lootClaimed&&b.pendingLoot?.length)return {kind:'loot',text:'Walka zakończona',time:'łup czeka',progress:1,button:'Odbierz'};
 return {kind:'idle',text:'Postać odpoczywa',time:'',progress:0,button:''};
}

export function initHud({api,characterId,view,world,labels,travel=()=>null,onActivity,showPage}){
 setInterval(()=>{
  if(!characterId())return;
  const a=currentActivity(view(),world(),Date.now(),labels,travel());
  $('hudActivity').dataset.kind=a.kind;$('hudActivity').hidden=a.kind==='idle';
  $('hudActivityText').textContent=a.text;$('hudActivityTime').textContent=a.time;
  $('hudActivityFill').style.width=Math.round(a.progress*100)+'%';
  const button=$('hudActivityButton');button.hidden=!a.button;
  // Tekst zmieniany tylko przy zmianie stanu, żeby nie kasować „Na pewno?”.
  if(button.dataset.label!==a.button){button.dataset.label=a.button;button.textContent=a.button;}
  // render() gry wygasza przyciski podczas akcji; te mają zostać klikalne.
  button.disabled=false;$('hudChat').disabled=false;$('hudMail').disabled=false;
 },500);
 $('hudActivityButton').onclick=()=>onActivity(currentActivity(view(),world(),Date.now(),labels,travel()).kind,view()?.training);

 // Poczta: nieprzeczytane listy i zaproszenia czekające na odpowiedź.
 let counts={mail:0,friends:0,guild:0},loadedAt=0,loading=false,shownFor='';
 function draw(){
  const total=counts.mail+counts.friends+counts.guild,badge=$('hudMailCount');
  badge.hidden=!total;badge.textContent=total>99?'99+':String(total);
  $('hudMail').title='Poczta: '+counts.mail+' nieprzeczytanych · zaproszenia: '+(counts.friends+counts.guild);
 }
 async function load(){
  const character=characterId();if(!character||loading)return;
  loading=true;loadedAt=Date.now();
  try{
   const [inbox,friends,invites]=await Promise.all([api.inbox(character,1),api.friends(character),api.guildInvites(character)]);
   if(character===characterId()){counts={mail:Number(inbox.unread)||0,friends:friends.incoming.length,guild:invites.invites.length};draw();}
  }catch{/* liczniki poczekają na następną próbę */}
  finally{loading=false;}
 }
 setInterval(()=>{
  const character=characterId();
  if(character!==shownFor){shownFor=character;counts={mail:0,friends:0,guild:0};loadedAt=0;draw();}
  if(character&&!document.hidden&&Date.now()-loadedAt>=30000)void load();
 },1000);
 $('hudMail').onclick=()=>{
  if(!counts.mail&&counts.friends)showPage('profile','Profil Postaci');
  else if(!counts.mail&&counts.guild)showPage('guild','GILDIA');
  else showPage('mail','POCZTA');
  // Po wejściu w pocztę licznik odświeża się po kilku sekundach.
  loadedAt=Date.now()-25000;
 };
}
