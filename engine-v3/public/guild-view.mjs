// Widoki zakładek gildii o układzie i tekstach z głównej wersji (js/guild.js). Teksty graczy wchodzą tylko jako węzły tekstowe.
import {displayNumber} from './display-number.mjs';
const art='/engine-art/ui/';
export function h(tag,props={},...children){
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(props)){
  if(value===undefined||value===null||value===false)continue;
  if(key.startsWith('on')||key==='checked'||key==='disabled'||key==='value'||key==='readOnly')node[key]=value;
  else node.setAttribute(key,value===true?'':value);
 }
 node.append(...children.flat(3).filter(c=>c!==undefined&&c!==null&&c!==false));
 return node;
}
const num=value=>displayNumber(BigInt(value??0));
const decimal=value=>Number(value??0).toLocaleString('pl-PL',{maximumFractionDigits:2});
const zeni=()=>h('img',{class:'dbi-zeni-icon',src:art+'zeni.png',alt:''});
const icon=name=>h('img',{src:art+'guild/deposit/'+name,alt:''});
const initial=name=>String(name??'?').slice(0,1).toLocaleUpperCase('pl');
export const planetNames={ziemia:'Ziemia',vegeta:'Vegeta',namek:'Namek','mrozny-przyladek':'Mroźny Przylądek','demoniczny-krag':'Demoniczny Krąg'};
export const buildings={
 hq:['Kwatera główna','miejsc w gildii'],command:['Centrum Dowodzenia','% do przekazanego EXP'],wars:['Kwatera wojenna','do limitu wojen'],
 training:['Sala Treningowa','% do rezultatu treningu'],education:['Centrum edukacji','% zdobywanego EXP'],smith:['Kowal','% do szansy ulepszenia'],
 pantry:['Spiżarnia','% maks. HP'],spirit:['Sala ducha','% maks. KI'],beds:['Sypialnie','HP na cykl regeneracji'],arena:['Arena walki','% do wszystkich statystyk'],capsule:['Kapsuła teleportacyjna','do limitu wysłanych naraz']
};
export const rights={grant:'Nadawanie uprawnień',notes:'Edytowanie notatki',upgrade:'Ulepszanie',group:'Wysyłanie wiadomości grupowej',war:'Wypowiadanie wojen',recruit:'Rekrutacja graczy',manage:'Zarządzanie i wypraszanie graczy',teleport:'Teleportacja',kwatera:'Kwatera',boss:'Boss i dungeon'};
export const leaderName=({guild,members})=>members.find(m=>m.id===guild.leaderId)?.name??'Nieznana postać';
const can=({guild},self,key)=>guild.leaderId===self||(guild.permissions??[]).includes(key);
const text=(title,line)=>[h('h3',{},title),h('p',{},line)];

export function activityText({action,actor,target,details}){
 const d=details??{},who=target??'nieznanej postaci';
 return ({
  create:actor+' założył(a) gildię.',invite_cancel:actor+' anulował(a) zaproszenie dla '+(target??'nieznanej postaci')+'.',invite:'Wysłano zaproszenie do '+who+'.',join:actor+' dołączył(a) do gildii.',leave:actor+' opuścił(a) gildię.',
  promote:'Przekazano przywództwo postaci '+who+'.',kick:'Usunięto członka '+who+'.',permissions:actor+' zmienił(a) uprawnienia: '+who+'.',
  update_notes:actor+' zmienił(a) notatki.',update_description:actor+' zmienił(a) publiczny opis gildii.',update_art:actor+(d.removed?' usunął(ęła) ':' ustawił(a) ')+'grafikę gildii: '+(guildArtSpecs[d.kind]?.label??d.kind)+'.',update_message:actor+' zmienił(a) ogłoszenie.',
  deposit_zeni:actor+' wpłacił(a) '+d.amount+' Zeni.',deposit_exp:actor+' przekazał(a) '+d.amount+' EXP.',deposit_dragon_coin:actor+' wpłacił(a) '+d.amount+' Smoczych Monet.',
  level_up:actor+' podniósł(a) poziom gildii na '+d.level+'.',
  hq_upgrade:actor+' ulepszył(a) w kwaterze: '+d.name+' · poziom '+d.level+'.',
  hq_boss:actor+(d.success?' pokonał(a) z gildią bossa gildyjnego!':' przegrał(a) walkę z bossem gildyjnym.'),
  hq_dungeon:actor+(d.success?' wrócił(a) z udanej wyprawy do dungeonu!':' wrócił(a) z dungeonu z niczym.'),
  buy_planet:actor+' kupił(a) planetę '+(planetNames[d.planet]??d.planet)+'.',
  upgrade_building:actor+' rozbudował(a): '+(buildings[d.building]?.[0]??d.building)+' · poziom '+d.level+'.',
  group_mail:actor+' wysłał(a) wiadomość grupową. Odbiorcy: '+d.recipientCount+'.',
  planet_attack:'Twój atak na planetę '+d.planet+(d.success?' zakończył się sukcesem!':' zakończył się niepowodzeniem!'),
  planet_lost:'Planeta '+d.planet+' została przejęta'+(d.by?' przez gildię ['+d.by+'].':'.'),
  planet_payout:'Gratulacje! Twoja planeta '+d.planet+' zarobiła dzisiaj '+d.amount+' Zeni!'
 })[action]??actor+' · '+action;
}

function home(data){
 const {guild,members,notes,activity}=data,leader=leaderName(data);
 const fact=(value,label)=>h('span',{},h('b',{},value),' '+label);
 const title=(symbol,label,extra)=>h('h3',{},h('span',{'aria-hidden':'true'},symbol),' '+label,extra);
 const stat=(label,value)=>h('div',{class:'dbi-guild-stat'},h('span',{},label),h('b',{},String(value)));
 return h('div',{class:'dbi-guild-home'},
  h('section',{class:'dbi-guild-feature','aria-label':'Centrum gildii'},title('✦','Centrum gildii',h('em',{class:'dbi-guild-feature-name'},guild.name)),
   h('div',{class:'dbi-guild-feature-body'},
    h('div',{class:'dbi-guild-world-image',role:'img','aria-label':'Grafika gildii',style:guild.images?.art?"background-image:url('/guild-art/"+guild.images.art+".png')":null}),
    h('div',{class:'dbi-guild-feature-info'},
     h('div',{class:'dbi-guild-stats'},stat('Poziom gildii',guild.stats?.guildLevel??1),stat('Wygrane wojny',guild.stats?.warsWon??0),stat('Przegrane wojny',guild.stats?.warsLost??0),stat('Poziom planety',guild.stats?.planetLevel??1),stat('Poziom ulepszeń',guild.stats?.upgradeLevels??0)),
     h('div',{class:'dbi-guild-feature-facts'},fact(String(members.length),'członków'),fact(guild.tag??'—','skrót gildii'),fact(leader,'przywódca'))))),
  h('div',{class:'dbi-guild-home-aside'},
   h('section',{class:'dbi-guild-message'},title('✉','Ogłoszenie gildii'),h('p',{},notes.message??'')),
   h('aside',{class:'dbi-guild-journal'},title('◷','Dziennik aktywności'),h('div',{class:'dbi-guild-journal-entries'},
    activity.length?activity.map(a=>h('p',{},h('small',{},new Date(a.created_at).toLocaleString('pl-PL')),h('span',{},activityText(a)))):h('p',{},'Brak wpisów.')))),
  h('section',{class:'dbi-guild-roster'},title('♟','Członkowie gildii ',h('strong',{},'('+members.length+')')),
   h('div',{class:'dbi-guild-roster-items'},members.map(m=>h('div',{class:'dbi-guild-roster-person'},
    h('span',{class:'dbi-guild-roster-avatar'},initial(m.name)),h('b',{},m.name),h('small',{},m.id===guild.leaderId?'Przywódca':'Członek'))))));
}

const statuses={online:'Aktywny',offline:'Nieaktywny',away:'Nieaktywny dłużej niż 7 dni',ban:'Zbanowany'};
function memberDialog(data,m,self,act){
 const leader=data.guild.leaderId===self,grant=can(data,self,'grant');
 const boxes=Object.entries(rights).map(([key,label])=>[label,key,h('input',{type:'checkbox',checked:(m.permissions??[]).includes(key),disabled:!grant||!can(data,self,key)})]);
 const dialog=h('dialog',{class:'guild-member-dialog','aria-label':'Uprawnienia · '+m.name});
 const reset=()=>boxes.forEach(([,key,box])=>{box.checked=(m.permissions??[]).includes(key);});
 const done=(question,run)=>()=>{if(act.ask(question)){dialog.close();run();}};
 // Serwer porównuje pełny zestaw uprawnień, więc zaznaczone pola wyłączone też muszą zostać wysłane.
 const form=h('form',{class:'guild-right-form',onsubmit:e=>{e.preventDefault();const next=boxes.filter(([,,box])=>box.checked).map(([,key])=>key);dialog.close();act.member('permissions',m.id,next);}},
  h('fieldset',{},h('legend',{},'Uprawnienia · '+m.name),boxes.map(([label,,box])=>h('label',{},box,label))),
  h('div',{},
   grant&&h('button',{type:'submit'},'Zapisz uprawnienia'),
   can(data,self,'manage')&&h('button',{type:'button',class:'guild-kick',onclick:done('Wyrzucić '+m.name+' z gildii?',()=>act.member('kick',m.id))},'Wyrzuć'),
   leader&&h('button',{type:'button',onclick:done('Przekazać przywództwo postaci '+m.name+'?',()=>act.member('promote',m.id))},'Przekaż przywództwo')));
 dialog.onclose=reset;
 dialog.append(h('button',{type:'button',class:'guild-dialog-close','aria-label':'Zamknij okno',onclick:()=>dialog.close()},'×'),form);
 return dialog;
}
function members(data,self,act){
 const {guild,members:list}=data,total=Object.keys(rights).length;
 const rows=list.map((m,index)=>{
  const count=m.id===guild.leaderId?total:(m.permissions??[]).length;
  const editable=m.id!==self&&m.id!==guild.leaderId&&(can(data,self,'grant')||can(data,self,'manage'));
  const dialog=editable?memberDialog(data,m,self,act):null;
  return h('tr',{},
   h('td',{},h('span',{class:'guild-member-name'},h('i',{class:'guild-member-number'},(index+1)+'.'),h('b',{class:'guild-member-avatar'},m.avatar?h('img',{src:'/avatars/'+m.avatar+'.png',alt:''}):initial(m.name)),m.name)),
   h('td',{},String(m.level)),h('td',{},m.id===guild.leaderId?'Przywódca':'Członek'),
   // Gra nie przyjmuje wpłat w złocie, więc kolumna pokazuje 0 tak jak w main.
   h('td',{},'0'),h('td',{},zeni(),num(m.contributed_zeni)),
   // Fragi: wygrane pojedynki PvP z mapy w bieżącym dniu (licznik zeruje się codziennie o północy czasu polskiego).
   h('td',{class:'guild-member-frags'},String(m.frags_today??0)),
   h('td',{},h('span',{class:'guild-right-count',title:count+' z '+total,'aria-label':'Uprawnienia: '+count+' z '+total},Array.from({length:count},()=>h('i')),h('small',{},count+'/'+total))),
   h('td',{},h('span',{class:'guild-status-dot',role:'img','data-state':m.status,'aria-label':statuses[m.status],title:statuses[m.status]})),
   h('td',{},dialog&&[h('button',{type:'button','aria-haspopup':'dialog',onclick:()=>dialog.showModal()},'Edytuj'),dialog]));
 });
 return [h('h3',{},'Członkowie ('+list.length+')'),h('p',{class:'guild-member-count'},'Liczba członków '+list.length+'/'+guild.capacity),
  h('div',{class:'guild-member-scroll'},h('table',{class:'guild-member-table'},
   h('thead',{},h('tr',{},['Postać','Poziom','Ranga w gildii','Wkład w złocie','Wkład w Zeni','Fragi','Uprawnienia','Status',''].map(label=>h('th',{},label)))),
   h('tbody',{},rows)))];
}

function planet(data,self,act){
 const {economy}=data;
 const picture=key=>h('img',{class:'gp-orb',src:art+'planets/'+key+'.webp',alt:planetNames[key]});
 if(!economy.planet){
  let image=picture('ziemia');
  const choice=h('select',{'data-gp-choice':true,onchange:()=>{const next=picture(choice.value);image.replaceWith(next);image=next;}},Object.entries(planetNames).map(([key,name])=>h('option',{value:key},name)));
  return h('section',{class:'gp gp-shop'},h('div',{class:'gp-card gp-picker'},image,h('label',{},'Planety możliwe do zakupu',choice)),
   h('div',{class:'gp-offer'},h('strong',{},'Gildia aktualnie nie posiada żadnej planety'),
    h('div',{},'Koszt planety: ',h('b',{},zeni(),economy.planetCost+' Zeni'),
     h('button',{type:'button',onclick:()=>act.buyPlanet(choice.value,economy.planetCost)},'Kup'))));
 }
 const {level}=economy;
 const bonusCard=next=>{
  const tier=Math.min(50,level+(next?1:0)),b=next?economy.nextBonuses:economy.levelBonuses,percent=tier>=economy.percentFrom;
  const rows=[['Maksymalne HP',b.hp||b.hpPct],['Wszystkie statystyki',b.stats||b.statsPct],[percent?'Średnie obrażenia':'Wartość ataku',b.attack||b.damagePct],['Maksymalne KI',b.ki||b.kiPct],['Obrona',b.defensePct],['Poziomy potworów na mapie',b.mobLevel]];
  const value=(label,v)=>label==='Wartość ataku'?decimal(v)+'–'+decimal(v):decimal(v)+(percent&&label!=='Poziomy potworów na mapie'?'%':'');
  const maxed=next&&level>=50;
  return h('section',{class:'gp-card gp-bonus'},h('header',{},maxed?'Poziom maksymalny':next?'Następny poziom · '+tier:'Aktualne bonusy · '+tier),
   h('ul',{},!maxed&&rows.filter(([,v])=>v).map(([label,v])=>h('li',{},label+' ',h('strong',{},'+'+value(label,v))))));
 };
 const objects=(label,keys)=>h('section',{class:'gp-objects gp-card'},h('header',{},label),h('div',{},h('table',{},
  h('thead',{},h('tr',{},['Nazwa obiektu','Poziom obiektu','','Koszt Zeni','Aktualny bonus'].map(t=>h('th',{},t)))),
  h('tbody',{},keys.map(key=>{
   const lvl=economy.buildings[key],config=economy.buildingRules[key],maxed=lvl>=config.maxLevel,[name,unit]=buildings[key];
   return h('tr',{},h('td',{},name),h('td',{},lvl+'/'+config.maxLevel),
    // data-pending: ogólne odrysowanie ekranu inaczej włączyłoby ten przycisk z powrotem.
    h('td',{},h('button',{type:'button',disabled:maxed||!economy.canUpgrade,'data-pending':(maxed||!economy.canUpgrade)&&'1',onclick:()=>act.upgrade(key,name,lvl,config.cost)},maxed?'Maks.':lvl?'Ulepsz':'Kup')),
    h('td',{},zeni(),config.cost+' Zeni'),h('td',{},'+'+decimal(lvl*config.bonus)+' '+unit));
  })))));
 const keys=Object.keys(economy.buildings);
 return h('section',{class:'gp'},h('div',{class:'gp-overview'},h('div',{class:'gp-card gp-picture'},picture(economy.planet)),
  h('div',{class:'gp-detail'},h('div',{class:'gp-level'},h('b',{},'Poziom '+level),h('div',{},'Rozwój planety',h('div',{class:'gp-track'}))),
   h('p',{},'Planeta Gildyjna – Zaplecze badawcze każdej gildii. Rozwijaj i zdobywaj coraz to lepsze i silniejsze wzmocnienia dla gildii jak i jej wszystkich członków.'),
   h('div',{class:'gp-bonuses'},bonusCard(false),bonusCard(true)))),
  objects('Obiekty Gildyjne',keys.slice(0,4)),objects('Obiekty Członkowskie',keys.slice(4)));
}

function deposit({economy},self,act){
 const badge=()=>icon('exp-badge.svg'),coin=()=>h('img',{class:'dbi-zeni-icon',src:'/engine-art/ui/dragon-coin.png',alt:''});
 const row=(label,...value)=>h('div',{class:'dbi-guild-deposit-ledger-row'},h('span',{class:'dbi-guild-deposit-ledger-label'},label),h('strong',{class:'dbi-guild-deposit-amount'},value));
 const form=(currency,label,aria)=>{
  const input=h('input',{name:'amount',inputmode:'numeric',pattern:'[1-9][0-9]{0,998}',maxlength:'999',placeholder:'Ilość do wpisania','aria-label':aria,required:true});
  return h('form',{class:'dbi-guild-deposit-form','data-deposit':currency,onsubmit:e=>{e.preventDefault();act.deposit(currency,input.value.trim());}},
   h('label',{class:'dbi-guild-deposit-form-label'},label),input,h('button',{type:'submit'},icon('icon-deposit.svg'),'Wpłać'));
 };
 return h('div',{class:'dbi-guild-deposit'},
  h('aside',{class:'dbi-guild-deposit-sidebar','aria-label':'Sekcja bankowa gildii'},
   h('div',{class:'dbi-guild-deposit-side-title'},icon('icon-bank.svg'),h('span',{},'Bank klanu')),
   h('div',{class:'dbi-guild-deposit-side-current','aria-current':'page'},icon('icon-deposit.svg'),h('span',{},'Depozyt gildii'))),
  h('section',{class:'dbi-guild-deposit-main','aria-labelledby':'dbiGuildDepositHeading'},
   h('h3',{id:'dbiGuildDepositHeading',class:'dbi-guild-deposit-title'},icon('icon-deposit.svg'),'Aktualny Depozyt Gildii'),
   h('div',{class:'dbi-guild-deposit-scene'},h('div',{class:'dbi-guild-deposit-ledger'},
    row('Saldo:',zeni(),h('span',{},num(economy.zeni)),h('small',{},'(Zeni)')),
    row('Smocze Monety:',coin(),h('span',{},num(economy.coins))),
    row('Doświadczenie Gildii:',badge(),h('span',{},num(economy.exp))))),
   h('section',{class:'dbi-guild-deposit-personal'},h('h4',{},'Twoje wpłaty (łącznie)'),h('div',{class:'dbi-guild-deposit-personal-rows'},
    h('div',{},h('span',{},zeni(),' Zeni'),h('strong',{},num(economy.personalZeni))),
    h('div',{},h('span',{},coin(),' Smocze Monety'),h('strong',{},num(economy.personalCoins))),
    h('div',{},h('span',{},badge(),' Punkty doświadczenia'),h('strong',{},num(economy.personalExp))))),
   h('div',{class:'dbi-guild-deposit-contributions'},
    form('zeni',['Przekaż ',zeni(),h('span',{},'Zeni')],'Ilość Zeni do wpłaty'),
    form('dragon_coin',['Przekaż ',coin(),h('span',{},'Smocze Monety')],'Ilość Smoczych Monet do wpłaty'),
    form('exp',['Przekaż doświadczenie ',badge()],'Ilość EXP do przekazania'))));
}

function invites(data,self,act){
 const input=h('input',{maxlength:'64',required:true});
 // Nazwę postaci wpisuje się ręcznie: lista wszystkich graczy z loginami (jak w main) ujawniałaby konta.
 return [h('h3',{},'Zaproszenia'),
  data.guild.canRecruit?h('form',{class:'dbi-guild-invite',onsubmit:e=>{e.preventDefault();act.invite(input.value.trim());}},h('label',{},'Nazwa postaci do zaproszenia',input),h('button',{type:'submit'},'Wyślij zaproszenie'))
   :h('p',{},'Do wysyłania zaproszeń potrzebujesz uprawnienia do rekrutacji.'),
  ...(data.guild.canRecruit?[h('h4',{},'Prośby o dołączenie'),data.requests.length?h('div',{class:'guild-member-scroll dbi-guild-requests'},h('table',{class:'guild-member-table'},
   h('thead',{},h('tr',{},['Postać','Poziom',''].map(label=>h('th',{},label)))),
   h('tbody',{},data.requests.map(r=>h('tr',{},
    h('td',{},h('button',{type:'button',class:'guild-link',onclick:()=>act.profile(r.character_id)},r.name)),h('td',{},String(r.level)),
    h('td',{},h('button',{type:'button',onclick:()=>act.answerRequest('approve',r.character_id)},'Przyjmij'),' ',
     h('button',{type:'button',onclick:()=>act.answerRequest('reject',r.character_id)},'Odrzuć'))))))):h('p',{},'Brak próśb o dołączenie.')]:[]),
  h('h4',{},'Oczekujące zaproszenia'),data.outgoing.length?data.outgoing.map(i=>h('p',{class:'dbi-guild-invited'},
   // Nick otwiera profil postaci, a X obok anuluje zaproszenie (dla przywódcy i członków z prawem rekrutacji).
   h('button',{type:'button',class:'guild-link',onclick:()=>act.profile(i.character_id)},i.name),
   data.guild.canRecruit&&h('button',{type:'button',class:'dbi-guild-invite-x','aria-label':'Anuluj zaproszenie dla '+i.name,title:'Anuluj zaproszenie',onclick:()=>act.cancelInvite(i.character_id)},'✕'))):h('p',{},'Brak oczekujących zaproszeń.')];
}

function textForm(data,field,value,label,button,rows,act,max=2000){
 const area=h('textarea',{rows:String(rows),maxlength:String(max),'aria-label':label,readOnly:!data.notes.editable});
 area.value=value;
 return h('form',{onsubmit:e=>{e.preventDefault();if(data.notes.editable)act.saveText(field,area.value);}},
  field==='notes'?area:h('label',{},label,area),data.notes.editable&&h('button',{type:'submit'},button));
}
const notes=(data,self,act)=>[h('h3',{},'Notatki gildii'),textForm(data,'notes',data.notes.notes||data.notes.message||'','Notatki gildii','Zapisz notatki',6,act)];
// Wymagane rozmiary grafik (PNG); te same stałe są w src/character/guild-art.mjs.
export const guildArtSpecs={logo:{width:256,height:256,label:'Logo gildii',hint:'Pokazywane przy nazwie gildii, w profilach postaci i w rankingu.'},background:{width:1980,height:792,label:'Tło gildii',hint:'Tło nagłówka gildii; środek obrazu jest widoczny, brzegi mogą być przycięte.'},art:{width:730,height:602,label:'Grafika gildyjna',hint:'Obraz w Centrum gildii obok informacji.'}};
function artSettings(data,self,act){
 if(!can(data,self,'manage'))return h('p',{},'Grafiki gildii zmienia przywódca albo członek z uprawnieniem „Zarządzanie”.');
 return h('div',{class:'dbi-guild-art-settings'},h('h4',{},'Grafiki gildii'),Object.entries(guildArtSpecs).map(([kind,spec])=>{
  const current=data.guild.images?.[kind],file=h('input',{type:'file',accept:'image/png','aria-label':spec.label});
  return h('div',{class:'dbi-guild-art-row'},
   h('div',{class:'dbi-guild-art-preview dbi-guild-art-'+kind},current?h('img',{src:'/guild-art/'+current+'.png',alt:''}):h('small',{},'Brak grafiki')),
   h('div',{class:'dbi-guild-art-form'},h('strong',{},spec.label),h('p',{},spec.hint),h('small',{},'Wymagany plik PNG '+spec.width+' × '+spec.height+' px, do 3 MB.'),
    file,h('div',{class:'dbi-guild-art-buttons'},h('button',{type:'button',onclick:()=>act.uploadArt(kind,file.files?.[0])},'Wgraj'),current&&h('button',{type:'button',class:'dbi-guild-art-remove',onclick:()=>act.removeArt(kind)},'Usuń'))));
 }));
}
const settings=(data,self,act)=>[h('h3',{},'Ustawienia'),h('p',{},'Tag: ['+(data.guild.tag??'—')+'] · Przywódca: '+leaderName(data)),
 data.notes.editable?[textForm(data,'description',data.notes.description??'','Publiczny opis gildii (widzi go każdy gracz, do 1000 znaków)','Zapisz opis',6,act,1000),
  textForm(data,'message',data.notes.message??'','Wiadomość wewnętrzna','Zapisz wiadomość',4,act)]:h('p',{},'Do edycji potrzebujesz uprawnienia do notatek.'),
 artSettings(data,self,act)];

// Wiadomość grupowa działa w tej wersji (w main to zapowiedź), więc zostaje.
function group(data,self,act){
 if(!can(data,self,'group'))return text('Grupowa','Nie masz uprawnień do wysyłania wiadomości grupowych.');
 const subject=h('input',{maxlength:'200',required:true}),body=h('textarea',{rows:'6',maxlength:'10000',required:true});
 return [...text('Grupowa','Wiadomość otrzymają pozostali członkowie gildii w swojej poczcie.'),
  h('form',{class:'dbi-guild-invite',onsubmit:e=>{e.preventDefault();act.groupMail(subject.value.trim(),body.value);}},h('label',{},'Temat',subject),h('label',{},'Treść',body),h('button',{type:'submit'},'Wyślij do członków gildii'))];
}

// Wojny: po lewej wypowiedzenie (wpisujesz skrót gildii) i statystyki, po prawej trwające wojny z logo obu gildii, licznikiem do końca i fragami.
// Pozostały czas odlicza play.mjs (elementy z data-ends-at); po zerze serwer kończy wojnę i dolicza wynik.
function wars(data,self,act){
 const w=data.wars;
 if(!w)return text('Wojny','Ładowanie wojen…');
 const tag=h('input',{maxlength:'5',required:true,placeholder:'Skrót gildii, np. ABC',autocomplete:'off'});
 const logo=sha=>h('span',{class:'dbi-war-logo'},sha?h('img',{src:'/guild-art/'+sha+'.png',alt:''}):null);
 const row=(label,value)=>h('div',{class:'dbi-war-stat'},h('span',{},label),h('b',{},String(value)));
 const card=war=>h('article',{class:'dbi-war-card'},
  h('div',{class:'dbi-war-side'},logo(war.mine.logo),h('strong',{},'['+war.mine.tag+']')),
  h('div',{class:'dbi-war-mid'},h('span',{class:'dbi-war-left','data-ends-at':war.endsAt},''),h('b',{class:'dbi-war-frags'},war.frags.mine+':'+war.frags.theirs)),
  h('div',{class:'dbi-war-side dbi-war-side-right'},h('strong',{},'['+war.opponent.tag+']'),logo(war.opponent.logo)));
 return [h('h3',{},'Wojny'),h('div',{class:'dbi-wars-layout'},
  h('div',{class:'dbi-wars-left'},
   w.canDeclare?h('form',{class:'dbi-guild-invite',onsubmit:e=>{e.preventDefault();act.declareWar(tag.value.trim());tag.value='';}},h('label',{},'Skrót gildii przeciwnika',tag),h('button',{type:'submit'},'Wypowiedz wojnę'))
    :h('p',{},'Do wypowiadania wojen potrzebujesz uprawnienia „Wypowiadanie wojen”.'),
   h('div',{class:'dbi-war-stats'},row('Wygrane wojny:',w.stats.won),row('Przegrane wojny:',w.stats.lost),row('Remisy:',w.stats.draws),row('Fragi wojenne:',w.stats.frags),row('Punkty wojenne:',w.stats.points))),
  h('section',{class:'dbi-wars-active','aria-label':'Aktualnie trwające wojny'},h('header',{},'Aktualnie trwające wojny'),
   w.active.length?w.active.map(card):h('p',{class:'dbi-wars-empty'},'Brak trwających wojen.')))];
}
// Ekonomia: panel planet do podboju. Zaznaczona planeta i skład kapsuły żyją w tym module, bo widok jest przerysowywany po każdym odświeżeniu danych.
const eco={planet:null,capsule:[]};
// Zegar z aktualnym czasem polskim (nie odliczanie), żeby każdy widział, ile zostało do 20:00. Tabelaryczna czcionka, żeby cyfry nie skakały.
const clockFormat=new Intl.DateTimeFormat('pl-PL',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const clockNow=()=>clockFormat.format(new Date());
setInterval(()=>{for(const el of document.querySelectorAll('.dbi-clock'))el.textContent=clockNow();},1000);
// Odpytywanie w tle: nic w ukrytej karcie i nic, póki trwa poprzednie żądanie; po powrocie do karty od razu.
export function pollWhileVisible(poll,ms){
 let pending=false;
 const tick=async()=>{if(document.hidden||pending)return;pending=true;try{await poll();}finally{pending=false;}};
 setInterval(()=>void tick(),ms);
 document.addEventListener('visibilitychange',()=>void tick());
}
function ecoView(data,self,act){
 const t=data.teleport;
 if(!t?.guild)return text('Ekonomia','Ładowanie danych ekonomii…');
 const byId=new Map(t.planets.map(p=>[p.id,p]));
 if(eco.planet&&!byId.has(eco.planet))eco.planet=null;
 const ready=new Set(t.candidates.map(c=>c.id));
 eco.capsule=eco.capsule.filter(id=>ready.has(id)).slice(0,t.limit);
 const selected=eco.planet?byId.get(eco.planet):null;
 const tag=value=>value?' ['+value+']':'';
 const locked=!t.voyages; // bez „Podróży planetarnych” w kwaterze nie wybieramy planet ani nie wysyłamy wojowników
 const pick=slug=>{if(locked)return;eco.planet=slug;act.rerender();};
 const panel=(title,right,...body)=>h('section',{class:'dbi-eco-panel'},h('header',{},h('b',{},title),right),h('div',{class:'dbi-eco-body'},body));
 const map=h('div',{class:'dbi-eco-map'},t.planets.map(p=>{
  // Dymek jest doklejony do planety: nazwa, wartość i (po prawej od wartości) logo gildii, która kontroluje planetę, ze skrótem; bez kontrolera [----].
  const owner=h('span',{class:'dbi-eco-owner'},p.controller?.logo&&h('img',{src:'/guild-art/'+p.controller.logo+'.png',alt:''}),p.controller?.tag?'['+p.controller.tag+']':'[----]');
  const button=h('button',{type:'button',class:'dbi-eco-planet'+(p.id===eco.planet?' selected':''),onclick:()=>pick(p.id),disabled:locked,'aria-label':p.name+', wartość '+p.value+' Zeni'},
   h('img',{class:'dbi-eco-orb',src:'/engine-art/world/planets/icon-'+p.id+'.png',alt:''}),
   h('span',{class:'dbi-eco-value'},h('b',{},p.name),h('span',{class:'dbi-eco-line'},h('span',{class:'dbi-eco-gain'},zeni(),String(p.value)),owner)));
  button.style.left=(p.x*100)+'%';button.style.top=(p.y*100)+'%';
  return button;
 }));
 const chosen=eco.capsule.map(id=>t.candidates.find(c=>c.id===id)).filter(Boolean);
 const pool=t.candidates.filter(c=>!eco.capsule.includes(c.id));
 const send=h('button',{type:'button',class:'dbi-eco-send',disabled:locked||!t.canTeleport||!selected||!chosen.length,'data-pending':(locked||!t.canTeleport||!selected||!chosen.length)&&'1',onclick:()=>{
  const ids=[...eco.capsule];
  Promise.resolve(act.teleportSend(eco.planet,ids)).then(ok=>{if(ok){eco.capsule=[];act.rerender();}});
 }},'Wyślij');
 return [h('section',{class:'dbi-eco'},
  h('div',{class:'dbi-eco-bar'},
   h('span',{class:'dbi-eco-mode'},'Tryb gotowości:',h('button',{type:'button',class:'dbi-eco-toggle'+(t.ready?' on':''),'aria-pressed':String(t.ready),onclick:()=>act.teleportReady(!t.ready)},t.ready?'Aktywny':'Nieaktywny')),
   t.canTeleport&&h('span',{class:'dbi-eco-mode'},'Wyślij wszystkich wojowników z powrotem:',h('button',{type:'button',class:'dbi-eco-send',onclick:()=>act.teleportRecall()},'Wyślij'))),
  h('div',{class:'dbi-eco-grid'},
   panel('Planety',h('span',{class:'dbi-clock','aria-label':'Aktualny czas'},clockNow()),h('small',{},'Limit posiadanych planet '+t.planetsOwned+'/'+t.planetLimit),locked&&h('small',{class:'dbi-eco-locked'},'Planety są zablokowane: kupcie w kwaterze „Podróże planetarne”.'),map),
   panel('Spis planet',null,...t.planets.map(p=>h('div',{class:'dbi-eco-row'+(p.id===eco.planet?' selected':'')},
    h('span',{class:'dbi-eco-name'},p.name,h('span',{class:'dbi-eco-gain'},zeni(),String(p.value))),h('span',{class:'dbi-eco-actions'},h('button',{type:'button',disabled:locked,onclick:()=>pick(p.id)},'Wybierz'),
     // Atakuj widać tylko tam, gdzie stoją członkowie naszej gildii, a planeta nie jest jeszcze nasza.
     p.attackable&&t.canTeleport&&h('button',{type:'button',class:'dbi-eco-attack',disabled:locked,onclick:()=>act.attackPlanet(p.id)},'Atakuj'))))),
   panel('Wojownicy na planecie',null,!selected?h('p',{class:'dbi-eco-empty'},'Wybierz planetę.'):(t.occupants[selected.id]??[]).length?(t.occupants[selected.id]).map(o=>h('div',{class:'dbi-eco-row'+(o.mine?' mine':'')},h('button',{type:'button',class:'guild-link',onclick:()=>act.profile(o.id)},o.name+tag(o.tag)))):h('p',{class:'dbi-eco-empty'},'Na tej planecie nikogo nie ma.')),
   panel('Członkowie Gildi do wysłania',null,pool.length?pool.map(c=>h('div',{class:'dbi-eco-row'},h('button',{type:'button',class:'guild-link',onclick:()=>{
    if(eco.capsule.length>=t.limit){act.notice('Kapsuła teleportacyjna jest pełna ('+t.limit+').',true);return;}
    eco.capsule.push(c.id);act.rerender();
   }},c.name+tag(c.tag)+(c.planetId?' ['+(byId.get(c.planetId)?.name??c.planetId)+']':'')))):h('p',{class:'dbi-eco-empty'},ready.size?'Wszyscy gotowi są już w kapsule.':'Nikt nie włączył trybu gotowości.')),
   panel('Kapsuła teleportacyjna',h('span',{class:'dbi-eco-count'},chosen.length+'/'+t.limit),chosen.map(c=>h('div',{class:'dbi-eco-row'},h('button',{type:'button',class:'guild-link',onclick:()=>{eco.capsule=eco.capsule.filter(id=>id!==c.id);act.rerender();}},c.name+tag(c.tag)))),
    h('div',{class:'dbi-eco-send-box'},send,selected&&h('small',{},'Cel: '+selected.name)))))];
}
// Kwatera: poziom gildii (procent wymaganego EXP, bez dokładnej liczby progu), punkty i podróż na mapę gildii.
function hq({hq:state},self,act){
 if(!state?.guild)return text('Kwatera','Nie udało się pobrać danych kwatery.');
 const point=(label,value)=>h('div',{},h('span',{},label),h('strong',{},num(value)));
 const travel=state.inside?h('button',{type:'button',onclick:act.hqReturn},'Wróć'):h('button',{type:'button',onclick:act.hqTravel},'Podróżuj');
 const bank=h('div',{class:'dbi-hq-main'},
  h('div',{class:'dbi-hq-head'},h('h3',{},'Aktualny Poziom Gildii '+state.level),h('div',{class:'dbi-hq-travel'},h('strong',{},'Kwatera Gildii'),travel)),
  h('div',{class:'dbi-hq-bar',role:'progressbar','aria-label':'Doświadczenie do następnego poziomu','aria-valuenow':String(state.progress),'aria-valuemin':'0','aria-valuemax':'100'},h('i',{style:'width:'+state.progress+'%'}),h('b',{},state.progress+'%')),
  h('button',{type:'button',disabled:!state.canLevelUp,'data-pending':!state.canLevelUp&&'1',onclick:()=>act.hqLevelUp(state.level)},'Ulepsz'),
  state.ready&&!state.canLevelUp&&h('p',{},'Poziom może podnieść osoba z uprawnieniem „Kwatera”.'),
  h('div',{class:'dbi-hq-points'},point('Punkty Gildyjne',state.points.guild),point('Doświadczenie',state.exp),point('Punkty Bossa',state.points.boss),point('Punkty Rozwoju Kwatery',state.points.quarters),point('Punkty Rozwoju Planety',state.points.planet)));

 // Boss gildyjny i dungeon: raz dziennie na gildię; po próbie przycisk szarzeje do północy.
 const {boss,dungeon}=state;
 const venture=(title,note,label,enabled,run)=>h('div',{class:'dbi-hq-venture'},h('div',{},h('strong',{},title),h('small',{},note)),
  h('button',{type:'button',disabled:!enabled,'data-pending':!enabled&&'1',onclick:run},label));
 const ventures=h('div',{class:'dbi-hq-ventures'},
  venture('Gildyjny BOSS',!boss.unlocked?'Wymaga ulepszenia „Wyzwanie”.':boss.used?(boss.won?'Dziś pokonany.':'Dziś przegrana. Wróćcie jutro.'):'Nagroda: '+num(boss.reward.points)+' punktów gildyjnych i '+boss.reward.zeni+' Zeni.','Walcz',boss.canFight,()=>act.hqVenture('boss')),
  venture('Gildyjny DUNGEON',!dungeon.unlocked?'Wymaga ulepszenia „Dungeon”.':dungeon.used?(dungeon.won?'Dziś udana wyprawa.':'Dziś nieudana wyprawa.'):'Szansa '+dungeon.chance+'%: '+num(dungeon.reward.quarters)+' pkt kwatery i '+dungeon.reward.planet+' pkt planety.','Wyrusz',dungeon.canGo,()=>act.hqVenture('dungeon')));

 // Bonusy włącza się po kolei; działają dla całej gildii do północy.
 const active=state.buffs.filter(b=>b.active).length;
 const buffs=h('div',{class:'dbi-hq-box'},h('h4',{},'Bonusy do północy'),
  h('ul',{class:'dbi-hq-buffs'},state.buffs.map((b,index)=>h('li',{class:b.active?'is-active':''},h('span',{},b.label),
   b.active?h('b',{},'Aktywny'):index===active?h('button',{type:'button',disabled:!b.canActivate,'data-pending':!b.canActivate&&'1',onclick:()=>act.hqBuff(active,b.cost)},'Aktywuj ('+num(b.cost)+')'):h('small',{},num(b.cost)+' pkt kwatery')))));

 const costText=cost=>[num(cost.points)+' PG',cost.quarters>0&&' + '+num(cost.quarters)+' PRK',cost.guildLevel>state.level&&h('small',{},'od poziomu gildii '+cost.guildLevel)];
 const upgrades=h('div',{class:'dbi-hq-box dbi-hq-upgrades'},h('h4',{},'Zasoby Gildyjne'),
  h('table',{},h('tbody',{},state.upgrades.map(u=>h('tr',{},h('th',{scope:'row'},u.name,u.level>0&&h('small',{},'poziom '+u.level)),h('td',{},u.text),h('td',{},u.maxed?'—':costText(u.cost)),
   h('td',{},h('button',{type:'button',disabled:!u.canBuy,'data-pending':!u.canBuy&&'1',onclick:()=>act.hqBuy(u.key,u.name,u.level,u.cost)},u.maxed?'Max':u.level?'Ulepsz':'Kup')))))),
  h('small',{},'PG: punkty gildyjne, PRK: punkty rozwoju kwatery.'));
 return h('div',{class:'dbi-hq'},h('div',{class:'dbi-hq-column'},bank,ventures,buffs),upgrades);
}
// Trening: kto z gildii właśnie ćwiczy; każdy może raz wesprzeć każdy trwający trening.
const attributeNames={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
const timeLeft=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
// Licznik treningów liczy czas serwera: ostatnia odpowiedź plus zegar monotoniczny, więc przestawiony zegar gracza go nie rusza.
let serverAhead=0;
export const serverNow=()=>serverAhead+performance.now();
// serverTime zmienia się przy każdym pobraniu, więc nie może trafić do danych porównywanych przed przerysowaniem.
export function trainingClock(state){
 if(!state)return state;
 const {serverTime,...rest}=state;
 if(serverTime)serverAhead=Date.parse(serverTime)-performance.now();
 return rest;
}
export const trainingLeft=endsAt=>timeLeft(Math.max(0,Math.ceil((Date.parse(endsAt)-serverNow())/1000)));
function training({training:state},self,act){
 if(!state?.guild)return text('Trening','Nie udało się pobrać listy treningów.');
 const waiting=state.trainings.filter(t=>t.canSupport).length;
 return h('div',{class:'dbi-training-list'},h('h3',{},'Treningi'),
  h('p',{},'Wesprzyj trening członka gildii: jego wynik wzrośnie o '+state.supportPct.toLocaleString('pl-PL')+'%. Każdy może wesprzeć dany trening raz.'),
  h('div',{class:'dbi-training-all'},h('button',{type:'button',disabled:!waiting,'data-pending':!waiting&&'1',onclick:()=>act.trainingSupportAll(state.supportAllCost)},'Wesprzyj wszystkich'),h('span',{},'Koszt: '+state.supportAllCost+' Smocza Moneta')),
  state.trainings.length?h('div',{class:'dbi-training-scroll'},h('table',{},h('thead',{},h('tr',{},['Imię postaci','Pozostało','Aktualna akcja','Wsparcie','Wspierający'].map(label=>h('th',{scope:'col'},label)))),
   h('tbody',{},state.trainings.map(t=>h('tr',{},
    h('td',{},h('button',{type:'button',class:'guild-link',onclick:()=>act.profile(t.characterId)},t.name)),
    h('td',{class:'dbi-train-left','data-ends-at':t.endsAt},trainingLeft(t.endsAt)),
    h('td',{},'Trening ',h('b',{},attributeNames[t.attribute]??t.attribute),' + '+num(t.reward),t.bonus>0&&h('span',{class:'dbi-training-bonus'},' (+'+num(t.bonus)+')')),
    h('td',{},t.canSupport&&h('button',{type:'button',onclick:()=>act.trainingSupport(t.jobId)},'Wesprzyj')),
    h('td',{class:'dbi-training-helpers'},t.supporters.join(', '))))))):h('p',{},'Nikt z gildii teraz nie trenuje.'));
}
const views={home,members,hq,training,planet,invites,deposit,group,notes,settings,wars,
 economy:ecoView};
// Dane karty poza gildią i listą członków: te dwie są potrzebne zawsze, bo nagłówek pokazuje nazwę przywódcy.
const tabParts={home:['notes','activity'],members:[],hq:['hq'],planet:['economy'],training:['training'],wars:['wars'],invites:['invites'],deposit:['economy'],group:[],notes:['notes'],economy:['teleport'],settings:['notes']};
const partLoaders={
 notes:async(api,c)=>({notes:await api.guildNotes(c)}),
 activity:async(api,c)=>({activity:(await api.guildActivity(c)).activity}),
 economy:async(api,c)=>({economy:(await api.guildEconomy(c)).economy}),
 invites:async(api,c)=>{const {invites,outgoing,requests}=await api.guildInvites(c);return {invites:invites??[],outgoing:outgoing??[],requests:requests??[]};},
 wars:async(api,c)=>({wars:await api.guildWars(c).catch(()=>null)}),
 teleport:async(api,c)=>({teleport:await api.guildTeleport(c).catch(()=>null)}),
 hq:async(api,c)=>({hq:await api.guildHq(c).catch(()=>null)}),
 training:async(api,c)=>({training:trainingClock(await api.guildTraining(c).catch(()=>null))})
};
// Pobiera tylko to, co pokazuje otwarta karta. Bez gildii potrzebne są jeszcze otrzymane zaproszenia.
export async function loadGuildData(api,character,tab){
 const {guild,creationCosts}=await api.guild(character);
 const parts=guild?[(async()=>({members:(await api.guildMembers(character)).members}))(),...tabParts[tab].map(part=>partLoaders[part](api,character))]:[partLoaders.invites(api,character)];
 return Object.assign({guild,creationCosts},...await Promise.all(parts));
}
// Dane odwiedzonych kart tej samej gildii zostają, żeby powrót na kartę nie pokazywał pustego okna.
export const mergeGuildData=(previous,fresh)=>fresh.guild&&previous?.guild?.id===fresh.guild.id?{...previous,...fresh}:fresh;
// Skład i uprawnienia: ich zmiana dotyczy też nagłówka i przycisków, nie samej listy.
export const guildRoster=members=>members.map(m=>m.id+':'+[...m.permissions??[]].sort()).sort().join();
// Licznik stoi na 00:00, dopóki serwer nie zamknie wojny (wolna odpowiedź, zegar klienta przed serwerem). Na każde minione
// endsAt odświeżamy raz, ponawiamy po odstępie i nigdy w trakcie poprzedniego, bo nowe pobranie unieważniłoby tamto.
export function warEndRefresh(refresh,retryMs=10000,now=Date.now){
 const asked=new Map();let running=false;
 return async ends=>{
  // Dopiero po czasie końca: licznik pokazuje 00:00 już sekundę wcześniej, a wtedy wojna jeszcze trwa.
  const time=now(),ended=ends.filter(endsAt=>Date.parse(endsAt)<=time);
  if(running||!ended.some(endsAt=>!(time-asked.get(endsAt)<retryMs)))return;
  for(const endsAt of ended)asked.set(endsAt,time);
  running=true;
  try{await refresh();}finally{running=false;}
 };
}
export function guildTabView(tab,data,self,act){
 if(!tabParts[tab].every(part=>part in data))return [h('p',{role:'status'},'Pobieranie danych gildii…')];
 return [views[tab](data,self,act)].flat(2);
}

// Publiczny profil gildii (układ: nazwa, grafika i statystyki, opis, członkowie; obiekty w prawej kolumnie).
export function guildProfile(guild,{openMember,join}){
 const picture=guild.art??guild.logo;
 // Ramki, nagłówki, wiersze i tabele są te same co w profilu postaci i w zakładce „Członkowie”.
 const card=(variant,title,...children)=>h('section',{class:'character-profile-card '+variant,'aria-label':title},h('h2',{},title),...children);
 const table=(labels,rows)=>h('div',{class:'guild-member-scroll'},h('table',{class:'guild-member-table'},h('thead',{},h('tr',{},labels.map(label=>h('th',{scope:'col'},label)))),h('tbody',{},rows)));
 return h('div',{class:'gprof'},
  h('div',{class:'gprof-main'},
   h('section',{class:'character-profile-card profile-details gprof-head'},h('h2',{},guild.name+' ['+(guild.tag??'—')+']'),join),
   h('section',{class:'character-profile-card profile-portrait gprof-art','aria-label':'Grafika gildii'},h('div',{class:'character-portrait-frame'},
    picture?h('img',{src:'/guild-art/'+picture+'.png',alt:'Grafika gildii'}):[h('img',{src:art+'guild/planet-badge.png',alt:''}),h('p',{},'Brak grafiki')])),
   card('profile-details gprof-stats','Statystyki gildii',h('div',{class:'profile-attributes'},[['Poziom gildii',guild.guild_level],['Poziom planety gildii',guild.planet_level],['Wygrane wojny',guild.wars_won],['Przegrane wojny',guild.wars_lost],['Remisy',guild.wars_draws],['Ranking gildii',guild.rank]].map(([label,value])=>h('div',{class:'profile-attribute'},h('span',{},label),h('strong',{},String(value)))))),
   card('profile-details gprof-about','Opis gildii',h('p',{},guild.description||'Ta gildia nie dodała jeszcze opisu.')),
   card('profile-details gprof-members','Członkowie gildii',table(['Postać','Poziom'],guild.members.map((m,index)=>h('tr',{},
    h('td',{},h('span',{class:'guild-member-name'},h('i',{class:'guild-member-number'},(index+1)+'.'),h('b',{class:'guild-member-avatar'},m.avatar?h('img',{src:'/avatars/'+m.avatar+'.png',alt:''}):initial(m.name)),
     h('button',{type:'button',class:m.id===guild.leader_id?'guild-link gprof-leader':'guild-link',onclick:()=>openMember(m.id)},m.name),m.id===guild.leader_id&&h('em',{},'(przywódca)'))),
    h('td',{},String(m.level))))))),
  card('profile-details gprof-objects','Obiekty gildii',table(['Nazwa obiektu','Poziom'],Object.entries(buildings).map(([key,[name]])=>h('tr',{},h('td',{},name),h('td',{},String(guild.buildings[key]??0)))))));
}

export function leaveDialog(leader,onConfirm,onCancel){
 return h('div',{class:'dbi-guild-dialog'},h('div',{role:'alertdialog','aria-label':'Opuścić gildię?'},h('h3',{},'Opuścić gildię?'),
  h('p',{},leader?'Gildia zostanie rozwiązana, jeśli jesteś jej jedynym członkiem.':'Utracisz członkostwo w gildii.'),
  h('button',{type:'button',id:'dbiGuildLeaveYes',onclick:onConfirm},'Potwierdź'),h('button',{type:'button',id:'dbiGuildLeaveNo',onclick:onCancel},'Anuluj')));
}
