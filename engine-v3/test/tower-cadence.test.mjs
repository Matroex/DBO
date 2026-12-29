import test from 'node:test';
import assert from 'node:assert/strict';
import {manualTowerBatch,createTowerAnimator,heroX} from '../public/manual-tower-view.mjs';
import {TowerSession} from '../src/client/tower-session.mjs';

test('[M13] wieża ręczna: bez zmiany klawiszy paczka idzie co 250 ms, po zmianie już po 125 ms',()=>{
 assert.equal(manualTowerBatch(225,1,1),null);
 assert.deepEqual(manualTowerBatch(250,1,1),Array(10).fill(1));
 assert.equal(manualTowerBatch(100,5,1),null);
 assert.deepEqual(manualTowerBatch(125,5,1),Array(5).fill(5));
 // Pierwsza paczka walki nie czeka dłużej niż dotąd.
 assert.deepEqual(manualTowerBatch(125,1,null),Array(5).fill(1));
});

test('[M13] nowe klawisze nie cofają się dalej niż o 125 ms, a przerwa w sieci nie jest doganiana',()=>{
 assert.deepEqual(manualTowerBatch(225,5,1),[1,1,1,1,5,5,5,5,5]);
 assert.equal(manualTowerBatch(5000,1,1).length,16);
});

test('[M13] krok przy stanach co 250 ms jest równy i nie gubi animacji chodu',()=>{
 const animator=createTowerAnimator(),state=position=>({floor:1,position,heroMs:0,dodgeMs:0,charge:null,form:null,slots:null,foes:[]});
 const steps=[];
 let last=null;
 for(let now=0;now<=2000;now+=25){
  // 112 px/s, czyli 28 px na paczkę; stan przychodzi co 250 ms z lekkim opóźnieniem sieci.
  if(now%250===0)animator.update(state(now/250*28),100,now+(now%500?30:0));
  const {hero}=animator.frame(now+30);
  if(now>600){steps.push(hero.x-last);assert.notEqual(hero.walk,null,'chód przerwany w '+now);}
  last=hero.x;
 }
 assert.ok(Math.max(...steps)<=4&&Math.min(...steps)>=1.5,'kroki: '+Math.min(...steps).toFixed(2)+' do '+Math.max(...steps).toFixed(2));
 assert.ok(last<=heroX(224));
});

test('[M13] szczyt osiągnięty w trakcie żądania jest wysyłany zaraz po nim',async()=>{
 const sent=[];let release,session;
 const api={
  climbStart:async()=>({session:{sessionId:'s',state:{tick:0,cleared:false}}}),
  climbTick:async(c,q,e,s,tick,inputs)=>{
   sent.push(inputs.length);
   if(sent.length===1)await new Promise(resolve=>{release=resolve;});
   return {session:{sessionId:'s',state:{tick:tick+inputs.length,cleared:sent.length===2}}};
  }
 };
 session=new TowerSession(api,{characterId:'c',questId:'q',expectedStep:0});
 await session.start();
 let atTop=false;
 session.enqueue(1);
 const first=session.send(()=>atTop);
 session.enqueue(1);session.enqueue(1);atTop=true;
 assert.equal(await session.send(()=>atTop),null);
 release();
 assert.equal((await first).cleared,true);
 assert.deepEqual(sent,[1,2]);
});
