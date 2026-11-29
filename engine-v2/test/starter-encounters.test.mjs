import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyMapDefinitions} from '../src/battle/world-legacy-maps.mjs';
import {isNearWorldEncounter} from '../src/battle/world-encounter-geometry.mjs';
test('starter encounter markers match the original tent and training ground',()=>{
 const maps=legacyMapDefinitions();
 for(const [id,dx,dy] of [['laguna',35,34],['island',51,0]]){
  const m=maps.find(x=>x.id===id),p={mapId:id,x:m.mobs.x+dx,y:m.mobs.y+dy};
  assert.equal(isNearWorldEncounter(m,p,'mob'),true);
  assert.equal(isNearWorldEncounter(m,{...p,x:p.x+2},'mob'),false);
 }
});
