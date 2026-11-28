import test from 'node:test';
import assert from 'node:assert/strict';
import {requireEncounterAccess} from '../src/battle/world-access.mjs';
test('trusted stored coordinates authorize encounters independently of stale zone',async()=>{
 let location={map_id:'forest',encounter_zone:null,position_x:100,position_y:100};
 const c={query:async(_sql,args)=>{assert.deepEqual(args,['hero']);return {rows:[location]};}};
 const enemy={mapId:'forest',mode:'mob'};
 const loadMap=async(db,id)=>{assert.equal(db,c);assert.equal(id,'forest');return {id,mobs:{x:100,y:100}};};
 await requireEncounterAccess(c,'hero',enemy,{loadMap});
 location={...location,encounter_zone:'mob',position_x:210};
 await assert.rejects(requireEncounterAccess(c,'hero',enemy,{loadMap}),/encounter_access_denied/);
 location={...location,position_x:null};
 await assert.rejects(requireEncounterAccess(c,'hero',enemy,{loadMap}),/encounter_access_denied/);
 location={...location,position_x:100,map_id:'other'};
 await assert.rejects(requireEncounterAccess(c,'hero',enemy,{loadMap}),/encounter_access_denied/);
 location={...location,map_id:'forest'};
 await assert.rejects(requireEncounterAccess(c,'hero',enemy,{loadMap:async()=>null}),/encounter_access_denied/);
});
