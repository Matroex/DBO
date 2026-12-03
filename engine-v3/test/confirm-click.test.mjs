import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';

const publicDir=new URL('../public/',import.meta.url);

test('strona nie używa okienek przeglądarki',async()=>{
 for(const name of (await readdir(publicDir)).filter(n=>/\.(mjs|html)$/.test(n)&&n!=='confirm-click.mjs'))
  assert.doesNotMatch(await readFile(new URL(name,publicDir),'utf8'),/(^|[^A-Za-z])(confirm|alert|prompt)\(/m,name);
});

test('dopiero drugie kliknięcie w to samo potwierdza',async t=>{
 const listeners={},element=()=>({style:{},isConnected:true,textContent:'Usuń',tagName:'BUTTON',childElementCount:0,closest(){return null;}});
 const notice=()=>({style:{},setAttribute(){},remove(){}});
 globalThis.document={addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn);},createElement:notice,body:{append(){}}};
 const emit=(type,event)=>{for(const fn of listeners[type])fn({type,...event});};
 t.mock.timers.enable({apis:['Date','setTimeout']});
 t.after(()=>{delete globalThis.document;});
 const {confirmClick}=await import('../public/confirm-click.mjs');
 const first=element(),other=element();
 const click=target=>{target.closest=selector=>selector.startsWith('button')?target:null;emit('click',{target});};
 click(first);assert.equal(confirmClick('Usunąć?'),false);
 assert.equal(first.textContent,'Na pewno?');
 t.mock.timers.tick(500);
 click(first);assert.equal(confirmClick('Usunąć?'),false,'dwuklik systemowy (do 500 ms) nie potwierdza');
 let blocked=false;
 emit('keydown',{key:'Enter',repeat:true,preventDefault(){blocked=true;}});
 assert.equal(blocked,true,'przytrzymany Enter nie klika');
 emit('input',{target:element(),isTrusted:false});
 assert.equal(first.textContent,'Na pewno?','zdarzenie z kodu nie kasuje pytania');
 emit('input',{target:element(),isTrusted:true});
 assert.equal(first.textContent,'Usuń','zmiana innego pola kasuje pytanie');
 t.mock.timers.tick(800);
 click(first);assert.equal(confirmClick('Usunąć?'),false,'po zmianie pola trzeba zacząć od nowa');
 t.mock.timers.tick(800);
 click(other);assert.equal(confirmClick('Usunąć?'),false,'inny przycisk zaczyna od nowa');
 t.mock.timers.tick(800);
 click(other);assert.equal(confirmClick('Usunąć?'),true);
 assert.equal(other.textContent,'Usuń');
 click(other);assert.equal(confirmClick('Usunąć?'),false);
 t.mock.timers.tick(7000);
 click(other);assert.equal(confirmClick('Usunąć?'),false,'po czasie trzeba zacząć od nowa');
});
