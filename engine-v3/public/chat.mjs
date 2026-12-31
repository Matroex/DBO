// Okno czatu w rogu ekranu i narzędzia moderatora. Treści od graczy trafiają wyłącznie przez textContent.
// Czat (też narzędzia moderatora) nie pyta „Na pewno?”: potwierdzenia zostają tylko w kreatorze.
const confirmClick=()=>true;
const channels=[['general','Ogólny'],['trade','Handel'],['help','Pomoc'],['guild','Gildia']];
const errors={rate_limited:'Piszesz za szybko. Poczekaj chwilę.',invalid_request:'Wiadomość może mieć od 1 do 200 znaków.',chat_no_guild:'Nie należysz do gildii.',chat_muted:'Masz wyciszony czat.',unauthorized:'Sesja wygasła. Zaloguj się ponownie.'};
const text=error=>errors[error.message]??'Błąd: '+error.message;
const moderationErrors={forbidden:'Nie masz uprawnień wobec tego konta.',invalid_name:'Niepoprawna nazwa, skrót albo powód.',invalid_request:'Sprawdź wpisane dane.',name_taken:'Taka nazwa jest już zajęta.',not_found:'Nie znaleziono (postać nie ma gildii albo wiadomość już usunięto).'};
const make=(tag,props={},...children)=>{const node=Object.assign(document.createElement(tag),props);node.append(...children);return node;};
const field=(label,props)=>{const node=make('input',props);node.setAttribute('aria-label',label);node.placeholder=label;return node;};

function moderationDialog(api,changed){
 let target=null,busy=false;
 const search=field('Nazwa postaci (min. 2 znaki)',{maxLength:64}),results=make('div',{className:'moderation-results'});
 const info=make('p'),status=make('p',{className:'chat-status'});status.setAttribute('role','status');
 const minutes=make('select',{},...[[10,'10 minut'],[60,'1 godzina'],[1440,'24 godziny'],[10080,'7 dni'],[0,'zdejmij wyciszenie']].map(([value,label])=>make('option',{value,textContent:label})));
 minutes.setAttribute('aria-label','Czas wyciszenia');
 const reason=field('Powód blokady',{maxLength:200}),name=field('Nowa nazwa postaci',{maxLength:20}),guildName=field('Nowa nazwa gildii',{maxLength:30}),guildTag=field('Skrót',{maxLength:5,size:5});
 const show=state=>{
  target=state.characterId;
  info.textContent=[state.name,state.guild?'gildia: '+state.guild.name+' ['+state.guild.tag+']':'bez gildii',state.bannedAt?'ZABLOKOWANE: '+state.banReason:'konto aktywne',state.mutedUntil?'wyciszone do '+new Date(state.mutedUntil).toLocaleString('pl-PL'):'czat włączony',state.hasAvatar?'ma avatar':'bez avatara'].join(' · ');
  actions.hidden=false;
 };
 const run=async(input,done)=>{
  if(busy)return;busy=true;status.textContent='';
  try{show(await api.moderate(input));status.textContent=done;changed();}
  catch(error){status.textContent=moderationErrors[error.message]??text(error);}
  finally{busy=false;}
 };
 const act=(label,work,question)=>make('button',{type:'button',textContent:label,onclick:()=>{if(!question||confirmClick(question))work();}});
 const send=(action,extra,done)=>run({action,characterId:target,...extra},done);
 const actions=make('div',{hidden:true,className:'moderation-actions'},
  make('div',{},minutes,act('Wycisz',()=>send('mute',{minutes:Number(minutes.value)},'Zapisano wyciszenie.'))),
  make('div',{},reason,act('Zablokuj konto',()=>send('ban',{reason:reason.value},'Konto zablokowane i wylogowane.'),'Zablokować to konto?'),act('Odblokuj',()=>send('unban',{},'Konto odblokowane.'))),
  make('div',{},act('Usuń avatar',()=>send('remove_avatar',{},'Avatar usunięty.'),'Usunąć avatar?')),
  make('div',{},name,act('Zmień nazwę postaci',()=>send('rename_character',{name:name.value},'Nazwa zmieniona.'),'Zmienić nazwę postaci?')),
  make('div',{},guildName,guildTag,act('Zmień nazwę gildii',()=>send('rename_guild',{name:guildName.value,tag:guildTag.value},'Nazwa gildii zmieniona.'),'Zmienić nazwę gildii?')));
 const find=async()=>{
  const query=search.value.trim();if(query.length<2)return;
  status.textContent='';
  try{
   const found=(await api.searchGmMail('characters',query)).results;
   results.replaceChildren(...found.map(row=>make('button',{type:'button',textContent:row.name+' (poz. '+row.level+')',onclick:()=>open(row.id)})));
   if(!found.length)status.textContent='Brak takiej postaci.';
  }catch(error){status.textContent=text(error);}
 };
 search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void find();}});
 const dialog=make('dialog',{id:'moderationDialog'},make('h2',{textContent:'Moderacja'}),make('div',{},search,make('button',{type:'button',textContent:'Szukaj',onclick:find})),results,info,actions,status,make('button',{type:'button',textContent:'Zamknij',onclick:()=>dialog.close()}));
 dialog.setAttribute('aria-label','Moderacja');
 dialog.addEventListener('keydown',event=>event.stopPropagation());
 document.body.append(dialog);
 function open(characterId){
  target=null;actions.hidden=true;info.textContent='';status.textContent='';
  for(const input of [reason,name,guildName,guildTag])input.value='';
  if(!dialog.open){search.value='';results.replaceChildren();dialog.showModal();}
  if(characterId)void run({action:'status',characterId},'');
 }
 // Moderator czatu widzi tylko wyciszenie: bez wyszukiwania i bez blokad oraz zmian nazw.
 const finder=search.parentElement,extras=[...actions.children].slice(1);
 const setLimited=limited=>{finder.hidden=limited;results.hidden=limited;for(const node of extras)node.hidden=limited;};
 return {dialog,open,setLimited};
}

// Wynik licznika z serwera. „sent” to kopia ID z chwili zapytania.
export function applyUnread(seen,unread,sent,{inGuild,channels}){
 if(!inGuild)unread.delete('guild');
 for(const [key,counted] of Object.entries(channels)){
  // Kanał otwarty w międzyczasie zostaje wyzerowany.
  if(seen.get(key)!==sent.get(key))continue;
  // Pierwsze wejście: serwer podaje punkt startu.
  if(!seen.has(key))seen.set(key,Number(counted.seen));
  unread.set(key,counted.unread);
 }
}

// Jedno zapytanie licznika. „state” oddaje bieżące mapy: zmiana postaci i wyłączenie czatu je podmieniają,
// a wtedy odpowiedź jest do wyrzucenia.
export async function refreshUnread(state,request,current){
 const {seen}=state(),sent=new Map(seen);
 const data=await request(Object.fromEntries(sent));
 const now=state();
 if(now.seen!==seen||!current())return;
 applyUnread(now.seen,now.unread,sent,data);
}

export function initChat(api,characterId,openGuild){
 let channel='general',shownFor='',loadedAt=0,loading=false,version=0,last='',enabled=true;
 // Nieprzeczytane od zalogowania: ostatnio widziane ID na kanał i licznik nowszych cudzych wiadomości.
 let seen=new Map(),unread=new Map(),countedAt=0,counting=false;
 const toggle=make('button',{type:'button',id:'chatToggle',textContent:'CZAT',hidden:true});
 // Ikona dymka jako SVG w elemencie (obrazek data: w CSS blokuje polityka bezpieczeństwa strony).
 {const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d','M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z');svg.append(path);toggle.prepend(svg);}
 const tabs=make('div',{className:'chat-tabs'});tabs.setAttribute('role','tablist');
 const log=make('ol',{id:'chatLog'});log.setAttribute('aria-live','polite');
 const input=field('Napisz wiadomość...',{maxLength:200,autocomplete:'off'});
 const status=make('p',{className:'chat-status'});status.setAttribute('role','status');
 const form=make('form',{},input,make('button',{type:'submit',textContent:'Wyślij'}));
 const close=make('button',{type:'button',className:'chat-close',textContent:'×'});close.setAttribute('aria-label','Zamknij czat');
 const badge=make('span',{className:'hud-badge',hidden:true});toggle.append(badge);
 function drawUnread(){const total=[...unread.values()].reduce((a,b)=>a+b,0);badge.hidden=!total;badge.textContent=total>99?'99+':String(total);}
 function markSeen(key,messages){seen.set(key,Math.max(seen.get(key)??0,...messages.map(m=>Number(m.id))));unread.set(key,0);drawUnread();}
 async function count(){
  const character=characterId();if(!character||counting||!enabled)return;
  counting=true;countedAt=Date.now();
  try{
   await refreshUnread(()=>({seen,unread}),since=>api.chatUnread(character,since),()=>character===characterId()&&enabled);
   drawUnread();
  }catch{/* licznik poczeka na następną próbę */}
  finally{counting=false;}
 }
 const moderation=moderationDialog(api,()=>{last='';loadedAt=0;});
 const moderate=make('button',{type:'button',textContent:'Moderacja',hidden:true,onclick:()=>moderation.open()});
 // Górny pasek z kategoriami służy też do przesuwania okna.
 const head=make('header',{title:'Przeciągnij za pasek, aby przesunąć czat'},tabs,make('div',{className:'chat-tools'},moderate,close));
 const panel=make('section',{id:'chatPanel',hidden:true},head,log,form,status);panel.setAttribute('aria-label','Czat');
 // Okno można chwycić za górny pasek i przesunąć w dowolne miejsce ekranu; pozycja i rozmiar są pamiętane.
 const boxKey='dbo.chat.box2';
 const clampBox=()=>{
  if(!panel.style.left)return;
  const rect=panel.getBoundingClientRect();
  panel.style.left=Math.max(0,Math.min(innerWidth-Math.min(rect.width,innerWidth),rect.left))+'px';
  panel.style.top=Math.max(0,Math.min(innerHeight-40,rect.top))+'px';
 };
 const saveBox=()=>{
  const rect=panel.getBoundingClientRect();
  if(panel.hidden||!rect.width)return;
  const box={w:Math.round(rect.width),h:Math.round(rect.height)};
  if(panel.style.left){box.x=Math.round(rect.left);box.y=Math.round(rect.top);}
  try{localStorage.setItem(boxKey,JSON.stringify(box));}catch{/* pamięć przeglądarki wyłączona: pozycja nie będzie zapamiętana */}
 };
 try{
  const box=JSON.parse(localStorage.getItem(boxKey)??'null');
  if(box&&Number.isFinite(box.w)&&Number.isFinite(box.h)){panel.style.width=Math.max(380,Math.min(box.w,innerWidth-8))+'px';panel.style.height=Math.max(320,Math.min(box.h,innerHeight-8))+'px';}
  if(box&&Number.isFinite(box.x)&&Number.isFinite(box.y)){panel.style.left=box.x+'px';panel.style.top=box.y+'px';panel.style.right=panel.style.bottom='auto';}
 }catch{/* uszkodzony zapis: zostaje pozycja domyślna */}
 let dragging=null;
 for(const handle of [head])handle.addEventListener('pointerdown',event=>{
  if(event.button!==0||event.target.closest('button,input,select'))return;
  const rect=panel.getBoundingClientRect();
  dragging={dx:event.clientX-rect.left,dy:event.clientY-rect.top};
  panel.style.left=rect.left+'px';panel.style.top=rect.top+'px';panel.style.right=panel.style.bottom='auto';
  handle.setPointerCapture(event.pointerId);panel.classList.add('dragging');event.preventDefault();
 });
 for(const handle of [head]){
  handle.addEventListener('pointermove',event=>{
   if(!dragging)return;
   const rect=panel.getBoundingClientRect();
   panel.style.left=Math.max(0,Math.min(innerWidth-rect.width,event.clientX-dragging.dx))+'px';
   panel.style.top=Math.max(0,Math.min(innerHeight-40,event.clientY-dragging.dy))+'px';
  });
  const stop=()=>{if(!dragging)return;dragging=null;panel.classList.remove('dragging');saveBox();};
  handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);
 }
 addEventListener('resize',clampBox);
 let resizeTimer=0;
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(saveBox,300);}).observe(panel);
 const buttons=new Map(channels.map(([key,label])=>{
  const button=make('button',{type:'button',textContent:label,hidden:key==='guild'});button.setAttribute('role','tab');
  button.onclick=()=>select(key);tabs.append(button);return [key,button];
 }));
 const mark=()=>{for(const [key,button] of buttons)button.setAttribute('aria-selected',String(key===channel));};
 const clear=()=>{version++;last='';loadedAt=0;log.replaceChildren();status.textContent='';};
 function select(key){channel=key;mark();clear();void load();}
 async function remove(messageId){
  try{await api.moderate({action:'delete_message',messageId});last='';loadedAt=0;await load();}
  catch(error){status.textContent=moderationErrors[error.message]??text(error);}
 }
 // Wiadomość jako osobna karta: avatar po lewej, po prawej nick [skrót gildii] i czas, niżej treść.
 const timeLabel=value=>{
  const when=new Date(value),now=new Date(),day=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  const at=when.toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'});
  const start=new Date(when.getFullYear(),when.getMonth(),when.getDate()).getTime();
  if(start===day)return 'Dziś o '+at;
  if(start===day-86400000)return 'Wczoraj o '+at;
  return when.toLocaleDateString('pl-PL')+' o '+at;
 };
 function row(message,canModerate){
  const avatar=make('span',{className:'chat-avatar'});
  if(message.avatar){const img=make('img',{src:'/avatars/'+encodeURIComponent(message.avatar)+'.png',alt:'',loading:'lazy'});avatar.append(img);}
  else avatar.textContent=Array.from(message.name)[0]?.toUpperCase()??'';
  const author=canModerate
   ?make('button',{type:'button',className:'chat-author',textContent:message.name,onclick:()=>moderation.open(message.characterId)})
   :make('b',{className:'chat-author',textContent:message.name});
  if(canModerate)author.setAttribute('aria-label','Moderuj gracza '+message.name);
  const who=make('div',{className:'chat-who'});
  if(message.gm)who.append(make('span',{className:'chat-gm',textContent:'GM'}));
  who.append(author);
  if(message.guildTag)who.append(message.guildId
   ?make('button',{type:'button',className:'chat-guild',title:'Profil gildii',textContent:'['+message.guildTag+']',onclick:()=>openGuild(message.guildId)})
   :make('span',{className:'chat-guild',textContent:'['+message.guildTag+']'}));
  if(message.level)who.append(make('span',{className:'chat-level',textContent:'Poz. '+message.level}));
  const meta=make('div',{className:'chat-meta'},who,make('time',{textContent:timeLabel(message.createdAt),dateTime:message.createdAt}));
  const item=make('li',{className:'chat-row'+(message.mine?' mine':'')+(message.rank?' rank-'+message.rank:'')},avatar,make('div',{className:'chat-content'},meta,make('p',{className:'chat-text',textContent:message.body})));
  if(canModerate){
   const erase=make('button',{type:'button',className:'chat-delete',textContent:'×',onclick:()=>{if(confirmClick('Usunąć tę wiadomość?'))void remove(message.id);}});
   erase.setAttribute('aria-label','Usuń wiadomość');meta.append(erase);
  }
  return item;
 }
 function draw({messages,canModerate}){
  const state=JSON.stringify([canModerate,messages.map(message=>[message.id,message.name,message.level,message.avatar,message.guildTag,message.guildId,message.gm])]);
  if(state===last)return;
  last=state;
  const bottom=log.scrollHeight-log.scrollTop-log.clientHeight<40;
  log.replaceChildren(...messages.map(message=>row(message,canModerate)));
  if(bottom)log.scrollTop=log.scrollHeight;
 }
 async function load(){
  const character=characterId(),requested=version;
  if(!character||panel.hidden||loading)return;
  loading=true;loadedAt=Date.now();
  try{
   const data=await api.chat(character,channel);
   if(requested!==version||character!==characterId())return;
   buttons.get('guild').hidden=!data.inGuild;
   moderate.hidden=!data.fullModeration;moderation.setLimited(!data.fullModeration);
   draw(data);markSeen(channel,data.messages);
  }catch(error){
   if(requested!==version)return;
   if(error.message==='chat_no_guild'){buttons.get('guild').hidden=true;channel='general';mark();clear();}
   status.textContent=text(error);
  }finally{loading=false;}
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const body=input.value.trim(),character=characterId();
  if(!body||!character)return;
  input.value='';status.textContent='';
  try{await api.sendChat(character,channel,body);loadedAt=0;await load();}
  catch(error){input.value=body;status.textContent=text(error);}
 };
 const show=open=>{panel.hidden=!open;toggle.hidden=open||!shownFor||!enabled;if(open){loadedAt=0;void load();input.focus();}};
 // Schowany czat to mały przycisk, który też można przesunąć (przeciągnięcie nie otwiera czatu); pozycja jest pamiętana.
 const toggleKey='dbo.chat.toggle';
 const placeToggle=(x,y)=>{
  const w=toggle.offsetWidth||80,h=toggle.offsetHeight||40;
  toggle.style.left=Math.max(0,Math.min(innerWidth-w,x))+'px';toggle.style.top=Math.max(0,Math.min(innerHeight-h,y))+'px';toggle.style.right=toggle.style.bottom='auto';
 };
 try{
  const saved=JSON.parse(localStorage.getItem(toggleKey)??'null');
  if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y))placeToggle(saved.x,saved.y);
 }catch{/* uszkodzony zapis: zostaje pozycja domyślna */}
 let pull=null,pulled=false,swallowClick=false;
 toggle.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const rect=toggle.getBoundingClientRect();
  pull={dx:event.clientX-rect.left,dy:event.clientY-rect.top,sx:event.clientX,sy:event.clientY};pulled=false;
  toggle.setPointerCapture(event.pointerId);
 });
 toggle.addEventListener('pointermove',event=>{
  if(!pull)return;
  if(!pulled&&Math.hypot(event.clientX-pull.sx,event.clientY-pull.sy)<5)return;
  pulled=true;toggle.classList.add('dragging');placeToggle(event.clientX-pull.dx,event.clientY-pull.dy);
 });
 const dropToggle=()=>{
  if(!pull)return;
  pull=null;toggle.classList.remove('dragging');swallowClick=pulled;
  if(pulled){const rect=toggle.getBoundingClientRect();try{localStorage.setItem(toggleKey,JSON.stringify({x:Math.round(rect.left),y:Math.round(rect.top)}));}catch{/* bez pamięci pozycja nie zostanie zapamiętana */}}
  setTimeout(()=>{swallowClick=false;},0);
 };
 toggle.addEventListener('pointerup',dropToggle);toggle.addEventListener('pointercancel',dropToggle);
 addEventListener('resize',()=>{if(toggle.style.left)placeToggle(parseFloat(toggle.style.left),parseFloat(toggle.style.top));});
 toggle.onclick=()=>{if(swallowClick){swallowClick=false;return;}show(true);};close.onclick=()=>{show(false);toggle.focus();};
 // Pisanie nie może uruchamiać skrótów gry.
 panel.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape')close.click();});
 mark();document.body.append(toggle,panel);
 setInterval(()=>{
  const character=characterId();
  if(character!==shownFor){seen=new Map();unread=new Map();countedAt=0;drawUnread();shownFor=character;channel='general';mark();clear();buttons.get('guild').hidden=true;moderate.hidden=true;panel.hidden=true;if(moderation.dialog.open)moderation.dialog.close();}
  toggle.hidden=!character||!panel.hidden||!enabled;
  // render() gry wygasza wszystkie przyciski na stronie podczas akcji; czat ma działać dalej.
  for(const button of [toggle,...panel.querySelectorAll('button'),...moderation.dialog.querySelectorAll('button')])button.disabled=false;
  if(!enabled||document.hidden)return;
  if(Date.now()-loadedAt>=4000)void load();
  // Zwinięty czat tylko liczy nowe wiadomości, rzadziej niż odświeża otwarty.
  if(panel.hidden&&Date.now()-countedAt>=15000)void count();
 },1000);
 return {setEnabled(value){
  enabled=value;
  if(!value){panel.hidden=true;toggle.hidden=true;version++;seen=new Map();unread=new Map();countedAt=0;drawUnread();}
  else{toggle.hidden=!shownFor;countedAt=0;}
 }};
}
