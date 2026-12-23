import test from 'node:test';
import assert from 'node:assert/strict';
import {applyUnread,refreshUnread} from '../public/chat.mjs';
const answer=(channels,inGuild=false)=>({inGuild,channels});

test('first visit takes the start point from the server, later answers keep it',()=>{
 const seen=new Map(),unread=new Map();
 applyUnread(seen,unread,new Map(),answer({general:{unread:0,seen:'41'}}));
 assert.deepEqual([seen.get('general'),unread.get('general')],[41,0]);
 applyUnread(seen,unread,new Map(seen),answer({general:{unread:3,seen:'41'}}));
 assert.deepEqual([seen.get('general'),unread.get('general')],[41,3]);
});

test('a late answer does not restore the count of a channel opened meanwhile',()=>{
 const seen=new Map([['general',41],['trade',7]]),unread=new Map(),sent=new Map(seen);
 seen.set('general',50);unread.set('general',0);
 applyUnread(seen,unread,sent,answer({general:{unread:9,seen:'41'},trade:{unread:2,seen:'7'}}));
 assert.deepEqual([seen.get('general'),unread.get('general'),unread.get('trade')],[50,0,2]);
});

test('leaving the guild drops its count',()=>{
 const unread=new Map([['guild',4]]);
 applyUnread(new Map(),unread,new Map(),answer({}));
 assert.equal(unread.has('guild'),false);
});

// Serwer odpowiada dopiero po „meanwhile”, czyli po tym, co gracz zrobił w trakcie zapytania.
const poll=(counter,channels,meanwhile=()=>{},current=()=>true)=>refreshUnread(()=>counter,async()=>{meanwhile();return answer(channels);},current);

test('the request carries the seen ids and a channel opened while it runs stays zeroed',async()=>{
 const counter={seen:new Map([['general',41]]),unread:new Map()};
 let sent;
 await refreshUnread(()=>counter,async since=>{sent=since;counter.seen.set('general',50);counter.unread.set('general',0);return answer({general:{unread:9,seen:'41'}});},()=>true);
 assert.deepEqual(sent,{general:41});
 assert.deepEqual([counter.seen.get('general'),counter.unread.get('general')],[50,0]);
});

test('an answer for a replaced counter or another character is thrown away',async()=>{
 // Zmiana postaci albo wyłączenie czatu: nowe, puste mapy przed odpowiedzią.
 const counter={seen:new Map(),unread:new Map()};
 await poll(counter,{general:{unread:5,seen:'41'}},()=>{counter.seen=new Map();counter.unread=new Map();});
 assert.deepEqual([counter.seen.size,counter.unread.size],[0,0]);
 await poll(counter,{general:{unread:5,seen:'41'}},()=>{},()=>false);
 assert.deepEqual([counter.seen.size,counter.unread.size],[0,0]);
});
