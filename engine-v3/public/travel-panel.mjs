// Panel Aktywności → Szybka podróż: punkty kategorii na mapie, lista lokacji i odliczanie lotu.
const categories={fabularne:'Fabularne',gildyjne:'Gildyjne',miasta:'Miasta',treningowe:'Treningowe',expowiska:'Expowiska'};
const errors={travel_active:'Postać już leci.',travel_busy:'Najpierw zakończ walkę lub trening.',travel_locked:'Potrzebujesz Magicznej lub Mrocznej Chmurki.',travel_destination_unavailable:'Ta lokacja jest teraz niedostępna.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
export const travelTime=seconds=>seconds<60?seconds+' s':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' min';
export function initTravelPanel({api,characterId,onArrive}){
 const $=id=>document.getElementById(id);
 let state=null,owner=null,category=null,selected=null,arrivesAt=0,timer=0,request=0,pending=false;
 const node=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
 const stop=()=>{clearInterval(timer);timer=0;};
 // render() w play.mjs włącza wszystkie przyciski bez data-pending="1".
 const lock=(button,off)=>{button.disabled=off;button.dataset.pending=off?'1':'0';};
 function apply(next){
  const flew=state?.travel;
  state=next;stop();
  if(next.travel){arrivesAt=Date.now()+next.travel.remainingMs;timer=setInterval(tick,1000);}
  render();
  return Boolean(flew&&!next.travel&&next.current===flew.mapId);
 }
 async function call(send){
  const hero=characterId(),ticket=++request;if(!hero)return;
  try{const next=await send(hero);if(ticket===request&&hero===characterId()){owner=hero;$('travelStatus').textContent='';if(apply(next))onArrive(true);}}
  catch(e){if(ticket===request)$('travelStatus').textContent=errors[e.message]??'Nie udało się połączyć z serwerem.';}
 }
 // onArrive(settled): settled=true, gdy to zapytanie już rozliczyło lot. Rozliczenie dotarcia na prośbę onArrive: błąd leci dalej (ponawia go wołający); true, gdy postać już wylądowała.
 async function settle(){
  const hero=characterId(),ticket=++request;if(!hero)return false;
  try{const next=await api.travel(hero);if(ticket!==request||hero!==characterId())return false;owner=hero;$('travelStatus').textContent='';apply(next);return !next.travel;}
  catch(e){if(ticket===request)$('travelStatus').textContent=errors[e.message]??'Nie udało się połączyć z serwerem.';throw e;}
 }
 const load=()=>call(hero=>api.travel(hero));
 async function act(send){if(pending)return;pending=true;render();try{await call(send);}finally{pending=false;render();}}
 function tick(){
  if(owner!==characterId())return stop();
  if(Date.now()>=arrivesAt){stop();onArrive(false);}else renderDetail();
 }
 function renderDetail(){
  const name=$('travelTargetName'),info=$('travelTargetInfo'),go=$('travelStart');
  if(state?.travel){
   name.textContent=state.travel.name;info.textContent='Lecisz… zostało '+travelTime(Math.max(0,Math.ceil((arrivesAt-Date.now())/1000)));
   go.textContent='Anuluj podróż';lock(go,pending);return;
  }
  const target=state?.maps.find(m=>m.id===selected);
  name.textContent=target?.name??'Wybierz lokację';
  info.textContent=!state?'':!state.unlocked?'Szybką podróż odblokuje Magiczna Chmurka lub Mroczna Chmurka.':!target?'Kliknij punkt na mapie, a potem lokację z listy.':target.id===state.current?'Tu jesteś.':'Czas lotu: '+travelTime(target.seconds);
  go.textContent='✦ Rozpocznij podróż';lock(go,pending||!state?.unlocked||!target||target.id===state.current);
 }
 function render(){
  const here=state?.maps.find(m=>m.id===state.current)?.category;
  category??=here??'miasta';
  for(const point of document.querySelectorAll('#travelPoints [data-category]')){
   const key=point.dataset.category,list=state?.maps.filter(m=>m.category===key)??[];
   point.classList.toggle('is-here',key===here);point.classList.toggle('is-selected',key===category);
   point.setAttribute('aria-pressed',String(key===category));
   point.querySelector('.dbi-ft-alert').hidden=!list.some(m=>m.quest);
  }
  $('travelHere').textContent=state?.currentName?'✦ Jesteś w: '+state.currentName:'';
  $('travelListTitle').textContent=categories[category];
  // Serwer podaje od najstarszej; na liście najnowsza jest na górze.
  const list=(state?.maps.filter(m=>m.category===category)??[]).reverse();
  $('travelList').replaceChildren(...list.map(m=>{
   const row=node('button','dbi-ft-destination'+(m.id===selected?' is-preview':'')+(m.id===state.current?' is-current':''));row.type='button';
   const text=node('div');text.append(node('strong','',m.name),node('small','',m.id===state.current?'Tu jesteś':travelTime(m.seconds)));
   row.append(node('span','dbi-ft-location-icon',m.id===state.current?'◆':'◇'),text);
   if(m.quest){const mark=node('span','dbi-ft-alert','!');mark.title='Aktywny quest';row.append(mark);}
   row.onclick=()=>{selected=m.id;render();};return row;
  }));
  if(state&&!list.length)$('travelList').append(node('p','dbi-ft-side-info','Nie znasz jeszcze żadnej lokacji w tej kategorii.'));
  renderDetail();
 }
 $('travelPoints').onclick=e=>{const point=e.target.closest('[data-category]');if(point){category=point.dataset.category;selected=null;render();}};
 $('travelStart').onclick=()=>{
  if(state?.travel)void act(hero=>api.cancelTravel(hero));
  else if(selected)void act(hero=>api.startTravel(hero,selected));
 };
 const reset=()=>{request++;stop();state=null;owner=null;category=null;selected=null;};
 return {
  settle,
  // Podróż zlecona spoza panelu (strona World Bossów): te same warunki i ten sam lot.
  start(mapId){category=null;selected=mapId;void act(hero=>api.startTravel(hero,mapId));},
  // Dla górnego paska: lot w toku; czas całkowity to czas lotu do celu z listy lokacji. Po czasie przylotu null.
  activity(){
   const flight=state?.travel;
   if(!flight||owner!==characterId()||Date.now()>=arrivesAt)return null;
   const total=(state.maps.find(m=>m.id===flight.mapId)?.seconds??0)*1000;
   return {name:flight.name,arrivesAt,totalMs:Math.max(total,flight.remainingMs)};
  },
  cancel(){if(state?.travel)void act(hero=>api.cancelTravel(hero));},
  show(){category=null;selected=null;void load();},
  // Po wybraniu postaci: wznawia odliczanie lotu rozpoczętego przed odświeżeniem strony.
  ensure(){if(characterId()&&owner!==characterId()){reset();owner=characterId();void load();}}
 };
}
