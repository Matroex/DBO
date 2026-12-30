import test from 'node:test';
import assert from 'node:assert/strict';
import {movementTarget,nearbyPortals,mapMarkers,questMapMarkers,isQuestShortcut,movementDistance,worldInteraction,questsInRange,talkAnchor,presencePace,presencePoll} from '../src/client/movement-input.mjs';
import {PRESENCE_REFRESH_SECONDS,PRESENCE_TTL_SECONDS} from '../src/battle/world-presence.mjs';
const map={id:'a',width:100,height:100,geometryApproved:true},p={mapId:'a',x:50,y:50};
test('diagonal input has the same travel distance as straight movement',()=>{
 const target=movementTarget(p,map,new Set(['right','up']));
 assert.ok(Math.abs(Math.hypot(target.x-p.x,target.y-p.y)-8)<1e-9);
 assert.deepEqual(movementTarget(p,map,new Set(['left','right'])),null);
});
test('input cannot cross map boundaries or unapproved geometry',()=>{
 assert.deepEqual(movementTarget({...p,x:1},map,new Set(['left'])),{x:0,y:50});
 assert.equal(movementTarget(p,{...map,geometryApproved:false},new Set(['left'])),null);
 assert.equal(movementTarget({...p,mapId:'b'},map,new Set(['left'])),null);
});

test('portal range matches strict server boundary and current map',()=>{
 const portals=[{id:'near',x:50,y:99},{id:'edge',x:108,y:50}];
 assert.deepEqual(nearbyPortals(p,{...map,portals}),[portals[0]]);
 assert.deepEqual(nearbyPortals({...p,mapId:'b'},{...map,portals}),[]);
});
test('map markers exclude off-map pickups and invalid coordinates',()=>{
 const world={map:{...map,portals:[{x:10,y:10,to:'b'},{x:100,y:0}]},position:p,pickups:[{mapId:'b',x:20,y:20},{mapId:'a',x:20,y:20,name:'Stone'}]};
 assert.deepEqual(mapMarkers(world).map(p=>p.kind),['portal','pickup','player']);
});

test('movement distance follows published speed and elapsed cap with safety margin',()=>{
 assert.equal(movementDistance({pixelsPerSecond:200,maxElapsedMs:100},1000),18);
 assert.equal(movementDistance({pixelsPerSecond:50,maxElapsedMs:100},1000),4.5);
 assert.equal(movementDistance({pixelsPerSecond:200,maxElapsedMs:100},50),9);
 assert.equal(movementDistance({pixelsPerSecond:0,maxElapsedMs:100},50),0);
 assert.equal(movementDistance(null,100),8);
});

test('quest markers follow available stages, fall back to linked NPCs and reject invalid positions',()=>{
 const world={map:{...map,markers:[{kind:'npc',questId:'legacy',x:10,y:15,label:'Master'},{kind:'npc',questId:'edited',x:12,y:15}]},catalog:[
  {id:'edited',name:'Quest',mapId:'a',point:{x:40,y:50,label:'New NPC'},started:true,requirementReady:true},
  {id:'legacy',name:'Old',mapId:'a'},
  {id:'far',mapId:'b',point:{x:20,y:20}},
  {id:'outside',mapId:'a',point:{x:100,y:0}},
  {id:'absent',mapId:'a'}]};
 assert.deepEqual(questMapMarkers(world),[
  {kind:'quest',questId:'edited',x:40,y:50,label:'New NPC',started:true,ready:true},
  {kind:'quest',questId:'legacy',x:10,y:15,label:'Master',started:false,ready:false}]);
 assert.equal(mapMarkers(world).length,2);
});

test('E opens quest journal without intercepting text entry, dialogs or modified keys',()=>{
 assert.equal(isQuestShortcut({key:'e'}),true);
 assert.equal(isQuestShortcut({key:'E'}),true);
 for(const event of [{key:'w'},{key:'e',repeat:true},{key:'e',ctrlKey:true},{key:'e',altKey:true},{key:'e',metaKey:true},{key:'e',shiftKey:true},{key:'e',target:{closest:()=>({})}}])assert.equal(isQuestShortcut(event),false);
});

test('map E follows the original interaction order and Shift+E skips ground items',()=>{
 const portal={id:'road'},pickup={id:'ball'},quest={questId:'guardian'},marked={questId:'tower',targetKind:'dungeon'};
 const station={kind:'dungeon'};
 const all={portals:[portal],pickups:[pickup],quests:[marked,quest],station};
 assert.deepEqual(worldInteraction(all),{kind:'quest',target:marked});
 assert.deepEqual(worldInteraction({...all,quests:[quest]}),{kind:'portal',target:portal});
 assert.deepEqual(worldInteraction({...all,quests:[quest],portals:[]}),{kind:'dungeon',target:station});
 assert.deepEqual(worldInteraction({pickups:[pickup],quests:[quest]}),{kind:'pickup',target:pickup});
 assert.deepEqual(worldInteraction({pickups:[pickup],quests:[quest]},true),{kind:'quest',target:quest});
 assert.equal(isQuestShortcut({key:'E',shiftKey:true},{allowShift:true}),true);
});

test('quest talk range matches main and the open dialog closes outside it',()=>{
 const at=(x,mapId='laguna',point=null)=>({position:{mapId,x,y:100},map:{id:mapId,width:1000,height:1000,markers:[{kind:'npc',questId:'q',x:200,y:100}]},catalog:[{id:'q',name:'Q',point}]});
 assert.equal(questsInRange(at(131)).length,1);
 assert.equal(questsInRange(at(130)).length,0);
 assert.equal(questsInRange(at(145,'forest')).length,0);
 assert.equal(questsInRange(at(146,'forest')).length,1);
 const editor={x:200,y:100};
 assert.equal(questsInRange(at(141,'forest',editor)).length,1);
 assert.equal(questsInRange(at(140,'forest',editor)).length,0);
 const anchor=questsInRange(at(190))[0];
 assert.ok(talkAnchor(at(150),anchor));
 assert.equal(talkAnchor(at(130),anchor),null);
 assert.equal(talkAnchor(at(190,'forest'),{...anchor,questId:'gone'}),null);
 // Wykrzyknik uciekł na inny koniec mapy: okno się zamyka, trzeba do niego dojść.
 const moved=at(190);moved.map.markers[0].x=900;
 assert.equal(talkAnchor(moved,anchor),null);
 // Bez żadnego znacznika (np. po ostatnim etapie) liczy się miejsce rozmowy.
 const unmarked=at(190);unmarked.map.markers=[];
 assert.equal(talkAnchor(unmarked,anchor),anchor);
});

import {trackPeers,peerPosition} from '../src/client/movement-input.mjs';
test('other players glide between presence samples and jump only through portals',()=>{
 let tracks=trackPeers(new Map(),[{id:'a',x:100,y:100}],1000);
 assert.deepEqual([peerPosition(tracks.get('a'),1000).x,peerPosition(tracks.get('a'),1500).moving],[100,false]);
 tracks=trackPeers(tracks,[{id:'a',x:160,y:100}],1500);
 const mid=peerPosition(tracks.get('a'),1750);
 assert.deepEqual([mid.x,mid.moving,mid.facing],[130,true,tracks.get('a').facing]);
 assert.equal(peerPosition(tracks.get('a'),3000).x,160);
 tracks=trackPeers(tracks,[{id:'a',x:900,y:900}],3000);
 assert.equal(peerPosition(tracks.get('a'),3000).x,900);
});

const still=(x=100)=>({peers:[{id:'p',x,y:50}],registry:[{id:'p',online:true,war:false}],bosses:[],groupBosses:[]});
const at=(x=0)=>({mapId:'laguna',x,y:0});
// Pyta co 100 ms jak gra i zwraca odstępy między kolejnymi odczytami.
function gaps(pace,{reads,data=()=>still(),position=()=>at(),near=true,start=0}){
 const sent=[];
 for(let now=start;sent.length<=reads;now+=100){
  if(!pace.due(position(now),now,near))continue;
  pace.sent(now);pace.read(data(sent.length));sent.push(now);
 }
 return sent.slice(1).map((t,i)=>t-sent[i]);
}

test('presence polling slows down only after several reads with nobody moving',()=>{
 assert.deepEqual(gaps(presencePace(),{reads:8}),[1000,1000,1000,1000,1000,4000,4000,4000]);
 assert.deepEqual(gaps(presencePace(),{reads:7,data:()=>({peers:[],registry:[]}),near:false}),[2500,2500,2500,2500,2500,4000,4000]);
});
test('presence polling stays fast while others move, arrive, or a world boss is on the map',()=>{
 const fast=data=>assert.deepEqual(gaps(presencePace(),{reads:8,data}),Array(8).fill(1000));
 fast(read=>still(100+read));
 fast(read=>({...still(),registry:read%2?[{id:'p',online:true},{id:'q',online:false}]:[{id:'p',online:true}]}));
 fast(()=>({...still(),bosses:[{id:'b'}]}));
 fast(()=>({...still(),groupBosses:[{id:'g',hp:5}]}));
 fast(()=>null);
});
test('presence polling returns to the fast rhythm on a move seen or made',()=>{
 assert.deepEqual(gaps(presencePace(),{reads:8,data:read=>still(read<6?100:120)}).slice(5),[4000,1000,1000]);
 const pace=presencePace();
 gaps(pace,{reads:8});
 const sentAt=(()=>{for(let now=100000;;now+=100)if(pace.due(at(),now,true)){pace.sent(now);pace.read(still());return now;}})();
 assert.equal(pace.due(at(),sentAt+1500,true),false);
 assert.equal(pace.due(at(22),sentAt+1500,true),true);
});
test('the slowest presence rhythm keeps a standing player online on the server',()=>{
 // Najstarszy możliwy wpis: tuż przed odświeżeniem plus jedna najdłuższa przerwa; zapas na opóźnienia sieci.
 assert.ok(PRESENCE_REFRESH_SECONDS+presencePoll.idle/1000<=PRESENCE_TTL_SECONDS-5);
});
test('a player who walked through a long quiet gap glides instead of jumping',()=>{
 let tracks=trackPeers(new Map(),[{id:'a',x:0,y:0}],0);
 tracks=trackPeers(tracks,[{id:'a',x:0,y:0}],4000);
 // 4 s marszu z bazową prędkością 145 px/s to 580 px: nadal płynnie.
 tracks=trackPeers(tracks,[{id:'a',x:580,y:0}],8000);
 assert.equal(peerPosition(tracks.get('a'),8000).x,0);
});
