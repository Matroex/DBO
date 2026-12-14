import test from 'node:test';
import assert from 'node:assert/strict';
import {TravelService} from '../src/character/travel.mjs';
import {legacyTravelRules,validateTravelRules,travelOrder,travelSeconds} from '../src/content/travel-rules.mjs';

const rules=validateTravelRules(legacyTravelRules());
const order=travelOrder(rules,['laguna','island','forest','mountain','new-map']);
test('travel order starts at the island, skips the lagoon and appends new maps',()=>{
 assert.deepEqual(order.map(r=>r.mapId),['island','forest','mountain','new-map']);
});
test('travel time grows by a minute per further location and shrinks with move speed',()=>{
 assert.equal(travelSeconds(rules,order,'island','forest'),30);
 assert.equal(travelSeconds(rules,order,'island','mountain'),90);
 assert.equal(travelSeconds(rules,order,'new-map','island'),150);
 assert.equal(travelSeconds(rules,order,'island','new-map',100),75);
 assert.equal(travelSeconds(rules,order,'laguna','forest'),30);
});
test('travel rules reject duplicates and unknown categories',()=>{
 assert.throws(()=>validateTravelRules({...rules,maps:[rules.maps[0],rules.maps[0]]}));
 assert.throws(()=>validateTravelRules({...rules,maps:[{mapId:'x',category:'inne'}]}));
});
test('the travel list holds only visited maps, with time counted over the full order',async()=>{
 const c={query:async sql=>({rowCount:0,rows:/character_visited_maps/.test(sql)?[{map_id:'island'},{map_id:'mountain'}]:/character_world_location/.test(sql)?[{map_id:'island'}]:[]})};
 const loadMaps=async()=>['island','forest','mountain'].map(id=>({id,name:id}));
 const view=await new TravelService(null,{loadMaps}).view(c,'hero');
 assert.deepEqual(view.maps.map(m=>[m.id,m.seconds]),[['island',30],['mountain',90]]);
});
test('owning a cloud adds West City and the castle grounds without a visit',async()=>{
 const loadMaps=async()=>['island','west-city','nowa-mapa-8','forest'].map(id=>({id,name:id}));
 const list=async cloud=>{
  const c={query:async sql=>({rowCount:cloud&&/inventory_items/.test(sql)?1:0,rows:/character_visited_maps|character_world_location/.test(sql)?[{map_id:'island'}]:[]})};
  return (await new TravelService(null,{loadMaps,moveSpeedPct:async()=>0}).view(c,'hero')).maps.map(m=>m.id);
 };
 assert.deepEqual(await list(false),['island']);
 assert.deepEqual((await list(true)).sort(),['island','nowa-mapa-8','west-city']);
});
