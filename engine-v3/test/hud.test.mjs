import test from 'node:test';
import assert from 'node:assert/strict';
import {currentActivity} from '../public/hud.mjs';
test('the header bar shows one activity with its remaining time and button',()=>{
 const now=Date.parse('2026-12-16T12:00:00Z'),job={starts_at:'2026-12-16T11:00:00Z',ends_at:'2026-12-16T13:00:00Z'};
 assert.equal(currentActivity({},{},now).kind,'idle');
 const training=currentActivity({training:{...job,parameters:{attribute:'ki'}},spirit:{session:{...job,status:'active'}}},{},now,{ki:'KI'});
 assert.deepEqual([training.kind,training.text,training.time,training.progress,training.button],['training','Trening: KI','01:00:00',0.5,'Zakończ']);
 assert.equal(currentActivity({training:{...job,ready:true,parameters:{}}},{},now).button,'Odbierz');
 assert.equal(currentActivity({spirit:{session:{...job,status:'active'}}},{},now).kind,'spirit');
 assert.equal(currentActivity({},{battle:{status:'running'}},now).button,'Zakończ');
 const fight=currentActivity({},{battle:{status:'running',started:now-3*3600000,maxDurationMs:12*3600000}},now);
 assert.deepEqual([fight.time,fight.progress],['09:00:00',0.25]);
 assert.equal(currentActivity({},{battle:{status:'finished',lootClaimed:false,pendingLoot:[1]}},now).kind,'loot');
 assert.equal(currentActivity({},{battle:{status:'finished',lootClaimed:true,pendingLoot:[1]}},now).kind,'idle');
});

test('a flight shows its own bar with the time left and a cancel button',()=>{
 const now=Date.parse('2026-01-01T12:00:00Z');
 const flight=currentActivity({},{},now,{},{name:'Las',arrivesAt:now+30000,totalMs:120000});
 assert.deepEqual([flight.kind,flight.text,flight.time,flight.progress,flight.button],['travel','Podróż: Las','00:00:30',0.75,'Anuluj']);
 assert.equal(currentActivity({},{},now,{},null).kind,'idle');
});
