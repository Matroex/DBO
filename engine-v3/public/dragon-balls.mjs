// Karta „Smocze kule”: 7 wspólnych kul (walki, życzenie, historia) i miniaturowe kule.
import {h} from '/guild-view.mjs';
import {confirmClick} from '/confirm-click.mjs';
import {artSource} from '/legacy-ui.mjs';

const errors={attack_cooldown:'Musisz odczekać przed kolejnym atakiem.',ball_not_held:'Tej kuli nikt już nie posiada.',ball_moved:'Kula zmieniła właściciela.',ball_own:'To Twoja kula.',balls_missing:'Nie masz już wszystkich potrzebnych kul.'};
const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map((n,i)=>String(n).padStart(i?2:1,'0')).join(':');
const art=name=>artSource('assets/items/'+name+'.png');
const loadError='Nie udało się wczytać Smoczych Kul.';

export function initDragonBalls({root,api,characterId,visible,changed}){
 let data=null,tab='real',busy=false,message='',failed=false,loadedAt=0,history=false,request=0,shownFor=null,loading=false,retryAt=0;
 const left=seconds=>Math.max(0,Math.ceil(seconds-(Date.now()-loadedAt)/1000));

 async function refresh(){
  const id=characterId(),mine=++request;
  if(!id)return;
  loading=true;
  if(id!==shownFor){data=null;message='';retryAt=0;shownFor=id;render();}
  try{
   const next=await api.dragonBalls(id);
   if(mine!==request||id!==characterId())return;
   data=next;loadedAt=Date.now();retryAt=0;
   if(message===loadError)message='';
  }catch{
   if(mine===request){
    retryAt=Date.now()+5000;
    // Kolejna nieudana próba nic nie zmienia na ekranie, więc nie kasujemy zaznaczonego życzenia.
    if(message===loadError)return;
    message=loadError;failed=true;
   }
  }
  finally{if(mine===request)loading=false;}
  render();
 }
 async function send(input,success){
  if(busy)return;
  busy=true;const id=characterId();
  try{const result=await api.dragonBallsAction(id,input);message=success(result);failed=false;changed();}
  catch(e){message=errors[e.message]??'Nie udało się wykonać akcji.';failed=true;}
  finally{busy=false;}
  if(id===characterId())await refresh();
 }

 function wishForm(wishes,submit,amountRow){
  const group='dragonWish-'+tab;
  return h('form',{class:'dbi-dragon-wishes',onsubmit:e=>{e.preventDefault();const chosen=e.target.querySelector('input[type=radio]:checked');if(chosen)submit(chosen.value);else{message='Zaznacz życzenie.';failed=true;render();}}},
   h('p',{},'Poproś o:'),
   h('div',{class:'dbi-dragon-wish-list'},wishes.map(w=>h('label',{},h('input',{type:'radio',name:group,value:w.key}),h('span',{},w.label+' '),h('strong',{},'+'+w.amount.toLocaleString('pl-PL')+w.unit)))),
   h('div',{class:'dbi-dragon-wish-actions'},amountRow,h('button',{type:'submit',class:'dbi-dragon-button'},'Wypowiedz życzenie')));
 }

 function realView(){
  const dormant=left(data.dormantSeconds),cooldown=left(data.cooldownSeconds);
  return [
   h('p',{class:'dbi-dragon-state'},dormant?['Smocze kule straciły swoją moc i właśnie się odnawiają: ',h('strong',{'data-dragon-clock':'dormant'},clock(dormant))]:'Smocze kule odzyskały swoją moc! Zbierz je rozrzucone po świecie gry!'),
   h('button',{type:'button',class:'dbi-dragon-button dbi-dragon-history-toggle','aria-expanded':String(history),onclick:()=>{history=!history;render();}},'Historia'),
   history&&h('ul',{class:'dbi-dragon-history'},data.history.length?data.history.map(w=>h('li',{},h('small',{},new Date(w.at).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'})),' ',h('strong',{},w.name),' – '+w.wish)):h('li',{},'Smok nie spełnił jeszcze żadnego życzenia.')),
   h('ul',{class:'dbi-dragon-balls'},data.balls.map(ball=>h('li',{},
    h('img',{src:art('smocza-kula-'+ball.star),alt:'Smocza Kula '+ball.star}),
    ball.holder?h('div',{},h('p',{},h('strong',{},ball.holder),' zdobył(a) smoczą kulę!'),
      ball.mine?h('small',{},'To Twoja kula.'):h('button',{type:'button',class:'dbi-dragon-button','data-attack':String(ball.star),disabled:cooldown>0,onclick:()=>{if(confirmClick('Zaatakować postać '+ball.holder+'?'))void send({action:'attack',star:ball.star},r=>r.won?'Wygrana! Przejmujesz Smoczą Kulę '+r.star+'.':r.outcome==='draw'?'Remis. Kula zostaje u posiadacza.':'Porażka. Kula zostaje u posiadacza.');}},'Atakuj'))
     :h('p',{class:'dbi-dragon-missing'},'Smocza kula jeszcze nie została odnaleziona')))),
   cooldown>0&&h('p',{class:'dbi-dragon-cooldown'},'Kolejny atak za ',h('strong',{'data-dragon-clock':'cooldown'},clock(cooldown))),
   data.canWish&&h('section',{class:'dbi-dragon-summon'},h('p',{},'Masz wszystkie 7 Smoczych Kul! Smok czeka na Twoje życzenie.'),
    wishForm(data.wishes,wish=>{if(confirmClick('Wypowiedzieć życzenie? Kule stracą moc na 168 godzin.'))void send({action:'wish',wish},r=>'Smok spełnił życzenie: '+r.wish);}))
  ];
 }

 function miniView(){
  const {quantity,sets,wishes}=data.mini;
  const amount=h('input',{type:'number',min:'1',max:String(Math.max(1,sets)),value:'1','aria-label':'Ilość zestawów',required:true});
  return [
   h('div',{class:'dbi-dragon-mini-intro'},h('img',{src:art('miniaturowe-smocze-kule'),alt:'Miniaturowe Smocze Kule'}),
    h('div',{},h('p',{},'Miniaturowe smocze kule można zdobyć w walce PvM. Szansa na ich znalezienie jest niewielka, a ich moc jest mniejsza od prawdziwych smoczych kul, ale nie mają czasu odnowienia!'),
     h('p',{},'Aktualnie posiadasz: ',h('strong',{},quantity.toLocaleString('pl-PL'))))),
   sets>0?h('section',{class:'dbi-dragon-summon'},h('p',{},'Gratulacje, zebrałeś(aś) '+sets+' zestaw(ów) miniaturowych smoczych kul! Możesz prosić smoka o spełnienie swojego życzenia.'),
     wishForm(wishes,wish=>{const count=Number(amount.value);if(!Number.isInteger(count)||count<1||count>sets){message='Podaj liczbę zestawów od 1 do '+sets+'.';failed=true;render();return;}
       if(confirmClick('Zużyć '+count*7+' miniaturowych kul?'))void send({action:'mini_wish',wish,sets:count},r=>'Smok spełnił życzenie: '+r.wish);},
      h('span',{class:'dbi-dragon-amount'},h('label',{},'Ilość zestawów ',amount),h('button',{type:'button',class:'dbi-dragon-button',onclick:()=>{amount.value=String(sets);}},'Max'))),
     h('small',{},'Wartości przy życzeniach są za jeden zestaw.'))
    :h('p',{class:'dbi-dragon-missing'},'Do życzenia potrzebujesz 7 miniaturowych kul.')
  ];
 }

 function render(){
  const tabButton=(key,label)=>h('button',{type:'button',role:'tab','aria-selected':String(tab===key),onclick:()=>{tab=key;message='';render();}},label);
  root.replaceChildren(h('div',{class:'dbi-dragon'},
   h('div',{class:'dbi-dragon-tabs',role:'tablist'},tabButton('real','Smocze kule'),tabButton('mini','Miniaturowe smocze kule')),
   h('h2',{},tab==='real'?'Smocze Kule':'Miniaturowe Smocze Kule'),
   message&&h('p',{class:failed?'dbi-dragon-message is-error':'dbi-dragon-message',role:'status'},message),
   ...(data?(tab==='real'?realView():miniView()):[h('p',{},'Wczytywanie…')]).filter(Boolean)));
 }

 // Liczniki zmieniają sam tekst, żeby nie kasować zaznaczonego życzenia; po zerze pobieramy stan od nowa.
 // Timer czeka na trwający odczyt, bo nowy unieważnia poprzedni. Po błędzie próbuje znowu po 5 s:
 // przerysowanie usuwa licznik, który doszedł do zera, więc sam by już nie zapytał [L39].
 setInterval(()=>{
  if(!data||!visible())return;
  let due=retryAt>0;
  for(const node of root.querySelectorAll('[data-dragon-clock]')){
   const seconds=left(node.dataset.dragonClock==='dormant'?data.dormantSeconds:data.cooldownSeconds);
   node.textContent=clock(seconds);
   due||=!seconds;
  }
  if(due&&!loading&&Date.now()>=retryAt)void refresh();
 },1000);
 return {refresh,showMini(){tab='mini';message='';render();}};
}
