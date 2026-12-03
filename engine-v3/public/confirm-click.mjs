// Zamiast okienek przeglądarki: czynność, której nie da się cofnąć, potwierdza drugie kliknięcie.
// Użycie jak confirm(): if(!confirmClick('Usunąć?'))return;
// W jednej obsłudze zdarzenia wolno wywołać ją tylko raz, inaczej dwa pytania kasują się nawzajem.
// Windows liczy dwuklik do 500 ms, więc próg musi być wyższy.
const WAIT_MS=6000,DOUBLE_CLICK_MS=700;
let armed=null,last=null;
if(typeof document!=='undefined'){
 const remember=e=>{last=(e.type==='submit'?e.submitter:e.target.closest?.('button,select,input'))??e.target;};
 for(const type of ['click','change','submit'])document.addEventListener(type,remember,true);
 // Przytrzymany Enter powtarza kliknięcia i sam by potwierdził.
 document.addEventListener('keydown',e=>{if(armed&&e.repeat&&e.key==='Enter')e.preventDefault();},true);
 // Zmiana innego pola (liczby, mapy, postaci) zmienia sens pytania, więc trzeba zapytać od nowa.
 // Przerysowany cel się nie liczy; syntetyczne zdarzenia galerii też nie.
 const changed=e=>{if(armed&&e.isTrusted&&e.target!==armed.target&&armed.target?.isConnected)disarm();};
 for(const type of ['input','change'])document.addEventListener(type,changed,true);
}

function disarm(){
 if(!armed)return;
 clearTimeout(armed.timer);armed.notice.remove();
 if(armed.label!==null&&armed.target.textContent==='Na pewno?')armed.target.textContent=armed.label;
 if(armed.target?.style)armed.target.style.outline='';
 armed=null;
}

export function confirmClick(message){
 if(typeof document==='undefined')return false;
 const now=Date.now(),same=armed!==null&&armed.message===message&&(!armed.target?.isConnected||armed.target===last);
 // Zwykły dwuklik nie może potwierdzić czegoś nieodwracalnego.
 if(same&&now-armed.at<DOUBLE_CLICK_MS)return false;
 if(same&&now-armed.at<=WAIT_MS){disarm();return true;}
 disarm();
 const target=last,notice=document.createElement('div');
 notice.id='confirmNotice';notice.setAttribute('role','alert');
 notice.textContent='⚠️ '+message+' Kliknij jeszcze raz to samo, żeby potwierdzić.';
 notice.style.cssText='position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:2147483647;max-width:min(640px,92vw);padding:12px 16px;border-radius:9px;border:2px solid #ffb14d;background:#3a2412;color:#ffe9c1;font:600 15px system-ui;pointer-events:none';
 // W otwartym oknie modalnym komunikat musi leżeć w nim, inaczej byłby pod spodem.
 (target?.closest?.('dialog[open]')??document.body).append(notice);
 let label=null;
 if(target?.tagName==='BUTTON'&&!target.childElementCount){label=target.textContent;target.textContent='Na pewno?';}
 if(target?.style)target.style.outline='3px solid #ffb14d';
 armed={message,target,label,notice,at:now,timer:setTimeout(disarm,WAIT_MS)};
 return false;
}
