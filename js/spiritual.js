/* DBO Idle — Rozwój Duchowy, zapis lokalny per postać */
(()=>{'use strict';
const bonuses=[
['stats','Wszystkie statystyki','+1%'],['training','Bazowa wartość treningu','+1%'],['exp','Zdobywane doświadczenie','+20%'],['upgrade','Szansa ulepszenia przedmiotu','+1 %'],['battlePoints','Punkty walki','+1'],['adventure','Pozytywne ukończenie przygody','+5 %'],['drop','Szansa na drop','+1 %'],['progress','Punkty postępu duchowego','+0,5'],['gold','Złoto z walk','+20%'],['boss','Czas odrodzenia bossa','−1 min'],['dungeon','Limit wejść do dungeonu','+1'],['attack','Wartość ataku','+0,5%'],['combine','Połączenie przedmiotów','+1 %'],['rune','Osadzenie runy','+1 %'],['merchant','Ceny u handlarzy','−10%']];
const requirements=[5,8,12,16,20,25,30,35,40,45,50,55,60,65,70];while(requirements.length<35)requirements.push(requirements.at(-1)+5);
let id='test',ticker=null;
const key=()=>`dboidle_spiritual_v1_${id}`;
const fresh=()=>({level:1,points:0,bonuses:Object.fromEntries(bonuses.map(b=>[b[0],0])),session:null,log:[]});
function read(){
 let s;try{s=JSON.parse(localStorage.getItem(key())||'null')}catch{}
 if(!s||typeof s!=='object'||Array.isArray(s))s=fresh();
 const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
 s.level=Math.max(1,Math.min(36,Math.floor(finite(s.level,1))));
 s.points=Math.max(0,finite(s.points));
 if(!s.bonuses||typeof s.bonuses!=='object'||Array.isArray(s.bonuses))s.bonuses={};
 for(const b of bonuses)s.bonuses[b[0]]=Math.max(0,Math.min(5,Math.floor(finite(s.bonuses[b[0]]))));
 if(!Array.isArray(s.log))s.log=[];
 const a=s.session;
 if(!a||![1,5,30,60,120].includes(a.minutes)||!Number.isFinite(a.start)||!Number.isFinite(a.end)||a.end!==a.start+a.minutes*60000)s.session=null;
 else a.processed=Math.max(0,Math.min(a.minutes,Math.floor(finite(a.processed))));
 return s;
}
function save(s){localStorage.setItem(key(),JSON.stringify(s))}
const chance=lv=>Math.min(1,Math.max(.3,1-(lv-1)*.05)+((Number(window.DBIMasterSignBonus?.('spiritualPointChancePct'))||0)+(Number(window.DBIWorldInventory?.bonus?.('spiritualEarnChancePct'))||0))/100),needed=lv=>lv>=36?0:requirements[lv-1];
function settle(){const s=read(),a=s.session;if(!a)return s;const until=Math.min(Date.now(),a.end);const complete=Math.max(0,Math.min(a.minutes,Math.floor((until-a.start)/60000)));let done=a.processed;if(done>=complete&&until<a.end)return s;while(done<complete){done++;if(s.level<36&&Math.random()<chance(s.level)){s.points+=1+.5*s.bonuses.progress;const extraChance=Number(window.DBIWorldInventory?.bonus?.('spiritualPointChancePct'))||0;if(extraChance>0&&Math.random()*100<extraChance)s.points+=1;while(s.level<36&&s.points>=needed(s.level)){s.points-=needed(s.level);s.level++;const pool=s.level===2&&s.bonuses.stats<5?['stats']:bonuses.map(b=>b[0]).filter(k=>s.bonuses[k]<5);const pick=pool[Math.floor(Math.random()*pool.length)];if(pick){s.bonuses[pick]++;s.log.unshift(`LV ${s.level}: ${bonuses.find(b=>b[0]===pick)[1]} +1`)}}if(s.level===36)s.points=0}}a.processed=done;if(until>=a.end){s.session=null;s.log.unshift(`Zakończono naukę ${a.minutes} min.`)}s.log=s.log.slice(0,15);save(s);return s}
function isActive(){const s=settle();return !!s.session&&s.session.end>Date.now()}
function hasEarnedPoint(){
 const state=settle();
 return state.points>=1||state.level>1||Object.values(state.bonuses).some(rank=>rank>0);
}
function learningUnlocked(){
 try{
  const quest=JSON.parse(localStorage.getItem('dboidle_forest_roshi_v1_'+id)||'null');
  return Number(quest?.stage)>=1;
 }catch{return false}
}
function currentBonuses(){return {...settle().bonuses}}
const mobBattleRunning=()=>window.DBIWorld?.isMobBattleRunning?.(id)===true;
function otherTraining(){let v={};try{v=JSON.parse(localStorage.getItem('dboidle_training_v1_'+id)||'{}')}catch{}return Object.values(v&&typeof v==='object'?v:{}).some(a=>a?.endsAt>Date.now())}
function clock(ms){const t=Math.max(0,Math.ceil(ms/1000));return [Math.floor(t/3600),Math.floor(t%3600/60),t%60].map(n=>String(n).padStart(2,'0')).join(':')}
function render(){clearInterval(ticker);const host=document.querySelector('#pageBody');document.querySelector('#breadcrumb').textContent='AKTYWNOŚCI / ROZWÓJ DUCHOWY';host.innerHTML=`<section class="dbi-spiritual"><header class="dbi-sp-top"><div class="dbi-sp-art"><span class="dbi-sp-orb">✧</span><small>DUCH WOJOWNIKA</small></div><div class="dbi-sp-main"><h2>Rozwój Duchowy</h2><p>Rozwijaj swojego ducha, aby twoje predyspozycje do walki były jeszcze lepsze.</p><div class="dbi-sp-actions"><select id="spDuration" aria-label="Czas treningu">${[1,5,30,60,120].map(n=>`<option value="${n}" ${n===60?'selected':''}>${n===60?'1 godzina':n===120?'2 godziny':n+' minut'}</option>`).join('')}</select><button id="spAction">Ucz się</button></div><p id="spStatus" role="status"></p></div><strong id="spLevel" class="dbi-sp-level">LV 1</strong></header><div class="dbi-sp-track-label"><span id="spClock">Pozostały czas: —</span><span>Pasek postępu</span><strong id="spCount">0 / 5</strong></div><div class="dbi-sp-track"><div id="spFill"></div></div><section class="dbi-sp-stats"><h3>Aktualne statystyki</h3><div class="dbi-sp-grid">${bonuses.map(([k,label,value])=>`<div class="dbi-sp-stat"><span>${label}<small>${value} za punkt</small></span><strong data-sp-bonus="${k}">0/5</strong></div>`).join('')}</div></section><section class="dbi-sp-history"><h3>Historia awansów</h3><p id="spHistory">Brak awansów</p></section></section>`;
const btn=document.getElementById('spAction');btn.onclick=()=>{const s=settle();if(s.session&&s.session.end>Date.now()){s.session=null;s.log.unshift('Przerwano naukę.');save(s);paint();return}if(!learningUnlocked()||mobBattleRunning()){paint();return}if(otherTraining()){document.getElementById('spStatus').textContent='Najpierw zakończ trening Ciała lub Duszy.';return}if(window.DBISpiritualExtraBusy?.()){document.getElementById('spStatus').textContent='Inna aktywność jest w toku.';return}if(s.level>=36)return;const minutes=Number(document.getElementById('spDuration').value),now=Date.now();if(![1,5,30,60,120].includes(minutes))return;s.session={start:now,end:now+minutes*60000,minutes,processed:0};save(s);paint()};
function paint(){const s=settle(),running=!!s.session&&s.session.end>Date.now(),done=s.level>=36,need=needed(s.level),inBattle=mobBattleRunning(),unlocked=learningUnlocked();document.getElementById('spLevel').textContent=`LV ${s.level} / 36`;document.getElementById('spClock').textContent=running?'Pozostały czas: '+clock(s.session.end-Date.now()):'Pozostały czas: —';document.getElementById('spCount').textContent=done?'MAX':`${Number(s.points.toFixed(2)).toLocaleString('pl-PL')} / ${need}`;document.getElementById('spFill').style.width=done?'100%':`${Math.min(100,s.points/need*100)}%`;btn.textContent=running?'Przerwij naukę':done?'Maksymalny poziom':'Ucz się';btn.disabled=done||(!running&&(!unlocked||inBattle||otherTraining()));document.getElementById('spDuration').disabled=running;document.getElementById('spStatus').textContent=running?`Trening trwa · szansa ${Math.round(chance(s.level)*100)}% · ruch zablokowany`:done?'Osiągnięto maksymalny poziom kuli.':!unlocked?'Ucz się odblokuje się, gdy Genialny Żółw w Dzikim Lesie poprosi o zdobycie punktu rozwoju ducha.':inBattle?'Najpierw zakończ walkę z potworami.':otherTraining()?'Najpierw zakończ inny trening.':`Gotowy · szansa na punkt: ${Math.round(chance(s.level)*100)}%`;for(const b of bonuses)document.querySelector(`[data-sp-bonus="${b[0]}"]`).textContent=`${s.bonuses[b[0]]}/5`;document.getElementById('spHistory').textContent=s.log.length?s.log.join(' • '):'Brak awansów'}
paint();ticker=setInterval(()=>{if(!document.querySelector('.dbi-spiritual')){clearInterval(ticker);ticker=null}else paint()},1000)}
function setCharacter(characterId){id=String(characterId||'test');settle()}
window.DBISpiritual={setCharacter,render,settle,isActive,currentBonuses,hasEarnedPoint,bonuses};
})();
